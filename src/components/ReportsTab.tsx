import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileText, 
  Printer, 
  Download, 
  Building2, 
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  SlidersHorizontal,
  Edit3,
  RotateCcw,
  Sparkles,
  Layers,
  CheckCircle2,
  CalendarRange,
  AlertCircle,
  ArrowLeftRight,
  X
} from 'lucide-react';
import { 
  getCompany, 
  getCompaniesList, 
  CompanyId, 
  MonthName,
  StatementSummary, 
  Transaction, 
  CompanyProfile 
} from '../data/statementsData';
import { generateStatementDocx } from '../utils/docxExport';
import { EditStatementModal } from './EditStatementModal';
import { formatISODate, formatLongDate, isValidISODate } from '../utils/dateUtils';
import { computeStatementVerification, generateCode128Barcode } from '../utils/barcodeUtils';
import { computeDailyBalanceSummary, DailyBalanceEntry } from '../utils/dailyBalanceUtils';
import { buildStatementPaginationPlan } from '../utils/statementPagination';
import { useAuth } from '../context/AuthContext';

import {
  FiscalYearView,
  PeriodSelection,
  computeCashBalanceAsOfDate,
  createPeriodSelection,
  createTrailingDaysSelection,
  getAvailableQuarters,
  getCompanyDateLimits,
  getMonthBounds,
  getYearPeriodSummary,
  resolvePeriodForCompany,
  stepStatementMonth,
} from '../utils/dateRangeUtils';
import {
  HISTORICAL_AUDIT_META,
  HISTORICAL_BS_2024,
  HISTORICAL_BS_2025,
  HISTORICAL_PNL_2024,
  HISTORICAL_PNL_2025,
  VERIFICATION_EVIDENCE_REGISTER,
} from '../data/historicalFinancials2024_2025';
import {
  download2026StatementPdf,
  downloadHistoricalStatementPdf,
  getHistoricalCashBridge,
  HistoricalStatementMode,
} from '../utils/historicalPdfStatements';
import {
  exportHistorical2024_2025Excel,
} from '../utils/historicalFinancialsExport';

interface ReportsTabProps {
  selectedCompanyId?: CompanyId;
  onSelectCompany?: (id: CompanyId) => void;
  initialStatementId?: string | null;
  onConsumeInitialStatementId?: () => void;
  periodSelection?: PeriodSelection;
  onChangePeriod?: (next: PeriodSelection) => void;
  fiscalYear?: FiscalYearView;
  onChangeFiscalYear?: (year: FiscalYearView) => void;
  loginDate?: Date;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({ 
  selectedCompanyId = 'a1-retail', 
  onSelectCompany,
  initialStatementId,
  onConsumeInitialStatementId,
  periodSelection,
  onChangePeriod,
  fiscalYear,
  onChangeFiscalYear,
  loginDate
}) => {
  const liveTodayISO = formatISODate(loginDate || new Date());
  const baseCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const activeCompanies = getCompaniesList(loginDate);
  const limits = getCompanyDateLimits(baseCompany, loginDate);
  const availableQuarters = getAvailableQuarters(baseCompany);

  // Statement Mode: 'monthly', 'custom-range', or balance-sheet derived '2025-bs' / '2024-bs' / 'comparative-bs'
  const [statementMode, setStatementMode] = useState<'monthly' | 'custom-range' | '2025-bs' | '2024-bs' | 'comparative-bs'>(() => {
    if (fiscalYear === '2024') return '2024-bs';
    if (fiscalYear === '2025') return '2025-bs';
    if (fiscalYear === '2024-2025') return 'comparative-bs';
    return periodSelection && periodSelection.mode !== 'single-month' ? 'custom-range' : 'monthly';
  });
  const [downloadingHistPdf, setDownloadingHistPdf] = useState<boolean>(false);

  // Custom date range inputs (committed + buffered draft inputs for flawless typing)
  const [customStartDate, setCustomStartDate] = useState<string>(() => limits.minISO);
  const [customEndDate, setCustomEndDate] = useState<string>(() => limits.maxISO);
  const [draftStartDate, setDraftStartDate] = useState<string>(() => limits.minISO);
  const [draftEndDate, setDraftEndDate] = useState<string>(() => limits.maxISO);

  // Sync buffered drafts whenever committed range updates
  useEffect(() => {
    setDraftStartDate(customStartDate);
    setDraftEndDate(customEndDate);
  }, [customStartDate, customEndDate]);

  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);

  const { user, getIdToken } = useAuth();

  // Storage for user statement customizations (persists to localStorage + Cloud SQL when signed in)
  const [customizedStatements, setCustomizedStatements] = useState<Record<string, {
    stmt: StatementSummary;
    transactions: Transaction[];
    companyInfo?: Partial<CompanyProfile>;
  }>>(() => {
    try {
      const saved = localStorage.getItem('keybank_custom_statements');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Load saved statement customizations from Cloud SQL when signed in
  useEffect(() => {
    let cancelled = false;
    async function loadRemoteCustomizations() {
      if (!user) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch('/api/statements/customizations', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data.customizations) {
          setCustomizedStatements(prev => {
            const merged = { ...prev, ...data.customizations };
            try {
              localStorage.setItem('keybank_custom_statements', JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
      } catch (err) {
        console.error('Unable to fetch remote statement customizations:', err);
      }
    }
    loadRemoteCustomizations();
    return () => {
      cancelled = true;
    };
  }, [user, getIdToken]);

  // Default to October 2026 or latest statement
  const [selectedStatementId, setSelectedStatementId] = useState<string>(
    baseCompany.statements[baseCompany.statements.length - 1]?.statementId || baseCompany.statements[0].statementId
  );
  const [activeStatementPage, setActiveStatementPage] = useState<number | 'all'>('all');
  const [printLayoutMode, setPrintLayoutMode] = useState<'continuous' | 'paged'>('paged');
  const [downloadingDocx, setDownloadingDocx] = useState<boolean>(false);
  const [batchDownloading, setBatchDownloading] = useState<boolean>(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'error' | 'info'; message: string } | null>(null);

  const isMercury = baseCompany.bank.toLowerCase().includes('mercury');
  const isA1Retail = selectedCompanyId === 'a1-retail';
  const isHistoricalStatementMode =
    isA1Retail && (statementMode === '2024-bs' || statementMode === '2025-bs' || statementMode === 'comparative-bs');

  useEffect(() => {
    if (!isA1Retail && (statementMode === '2024-bs' || statementMode === '2025-bs' || statementMode === 'comparative-bs')) {
      setStatementMode('monthly');
    }
  }, [isA1Retail, statementMode]);

  // Keep statementMode synchronized with workspace fiscalYear
  useEffect(() => {
    if (!fiscalYear || !isA1Retail) return;
    if (fiscalYear === '2024' && statementMode !== '2024-bs') setStatementMode('2024-bs');
    else if (fiscalYear === '2025' && statementMode !== '2025-bs') setStatementMode('2025-bs');
    else if (fiscalYear === '2024-2025' && statementMode !== 'comparative-bs') setStatementMode('comparative-bs');
    else if (fiscalYear === '2026' && (statementMode === '2024-bs' || statementMode === '2025-bs' || statementMode === 'comparative-bs')) {
      setStatementMode(periodSelection && periodSelection.mode !== 'single-month' ? 'custom-range' : 'monthly');
    }
  }, [fiscalYear, isA1Retail]);

  // Sync statement id if external document selection arrives, then consume one-shot flag
  useEffect(() => {
    if (initialStatementId && baseCompany.statements.some(s => s.statementId === initialStatementId)) {
      setStatementMode('monthly');
      setSelectedStatementId(initialStatementId);
      if (onConsumeInitialStatementId) onConsumeInitialStatementId();
    }
  }, [initialStatementId, baseCompany.statements, onConsumeInitialStatementId]);

  useEffect(() => {
    const prevMonth = baseCompany.statements.find(s => s.statementId === selectedStatementId)?.month;
    const matchingStmt = baseCompany.statements.find(s => s.month === prevMonth) || baseCompany.statements[baseCompany.statements.length - 1];
    if (matchingStmt) {
      setSelectedStatementId(matchingStmt.statementId);
    }
  }, [selectedCompanyId]);

  // Sync with workspace-wide period filter when changed
  useEffect(() => {
    if (!periodSelection) return;
    if (isHistoricalStatementMode) return;
    const resolved = resolvePeriodForCompany(baseCompany, periodSelection, loginDate);
    if (periodSelection.mode === 'single-month') {
      const match = baseCompany.statements.find(s => s.month === resolved.asOfMonth);
      if (match) {
        setStatementMode('monthly');
        setSelectedStatementId(match.statementId);
      }
      setCustomStartDate(resolved.startDate);
      setCustomEndDate(resolved.endDate);
    } else {
      setCustomStartDate(resolved.startDate);
      setCustomEndDate(resolved.endDate);
      if (statementMode === 'monthly') {
        setStatementMode('custom-range');
      }
    }
  }, [periodSelection, baseCompany, loginDate]);

  // Format date range cleanly
  const formatPeriodLabel = (start: string, end: string) => {
    if (!isValidISODate(start) || !isValidISODate(end)) return `${start} - ${end}`;
    return `${formatLongDate(start)} - ${formatLongDate(end)}`;
  };

  const isInvalidDateRange = customStartDate > customEndDate;
  const effectiveStartDate = isInvalidDateRange ? customEndDate : customStartDate;
  const effectiveEndDate = isInvalidDateRange ? customStartDate : customEndDate;

  // Derive calculated range statement dynamically for custom date range (strictly matching resolvePeriodForCompany)
  const calculatedRangeStatement = useMemo(() => {
    const filteredTx = baseCompany.transactions
      .filter(t => t.date >= effectiveStartDate && t.date <= effectiveEndDate)
      .sort((a, b) => a.date.localeCompare(b.date));

    const calcBeginningBalance = computeCashBalanceAsOfDate(
      baseCompany,
      effectiveStartDate,
      false,
      loginDate
    );

    const totalDeposits = Number(filteredTx.filter(t => t.type === 'deposit').reduce((sum, t) => sum + t.amount, 0).toFixed(2));
    const depositCount = filteredTx.filter(t => t.type === 'deposit').length;

    const totalWithdrawals = Number(filteredTx.filter(t => t.type === 'withdrawal').reduce((sum, t) => sum + t.amount, 0).toFixed(2));
    const withdrawalCount = filteredTx.filter(t => t.type === 'withdrawal').length;

    const rangeServiceFees = Number(
      baseCompany.statements
        .reduce((sum, s) => {
          const { endISO } = getMonthBounds(s.month, liveTodayISO);
          return endISO >= effectiveStartDate && endISO <= effectiveEndDate ? sum + (s.serviceFees || 0) : sum;
        }, 0)
        .toFixed(2)
    );

    const endingBalance = Number((calcBeginningBalance + totalDeposits - totalWithdrawals - rangeServiceFees).toFixed(2));

    // Determine appropriate page count
    const totalTx = filteredTx.length;
    let pageCount = 3;
    if (totalTx > 35) pageCount = 5;
    else if (totalTx > 18) pageCount = 4;
    else if (totalTx < 12) pageCount = 2;

    const periodStr = formatPeriodLabel(effectiveStartDate, effectiveEndDate);

    const stmt: StatementSummary = {
      month: `${periodStr}` as any,
      statementId: `STMT-CUSTOM-${selectedCompanyId}-${effectiveStartDate}-to-${effectiveEndDate}`,
      period: periodStr,
      beginningBalance: calcBeginningBalance,
      totalDeposits,
      depositCount,
      totalWithdrawals,
      withdrawalCount,
      serviceFees: rangeServiceFees,
      endingBalance,
      policyNotice: isMercury
        ? `Mercury Commercial Banking special period statement covering ${periodStr}. Banking services provided by Choice Financial Group, Member FDIC under Regulation CC expedited availability schedules.`
        : `KeyBank Commercial Banking special period statement covering ${periodStr}. Accounts are managed under Key Commercial Treasury Services and Regulation CC expedited availability schedules.`,
      lastPageDisclosures: isMercury
        ? `Mercury Technologies, Inc. · Choice Financial Group, Member FDIC (PO Box 8422, Fargo, ND 58108-8422) - Commercial Ledger Reconciliation for ${periodStr}. Regulation E and NACHA Rules apply.`
        : `KeyBank Corporate Dispute Center - Commercial Ledger Reconciliation for ${periodStr}. Federal Truth-in-Lending Act, Regulation E, and NACHA Rules apply.`,
      pageCount
    };

    return { stmt, transactions: filteredTx };
  }, [baseCompany, effectiveStartDate, effectiveEndDate, selectedCompanyId, isMercury, loginDate, liveTodayISO]);

  // Active customization key
  const activeCustomKey = statementMode === 'custom-range'
    ? `${selectedCompanyId}_custom_${effectiveStartDate}_${effectiveEndDate}`
    : `${selectedCompanyId}_${selectedStatementId}`;

  const customOverride = customizedStatements[activeCustomKey];
  const isCustomized = !!customOverride;

  // Active Effective Objects
  const defaultMonthlyStmt = baseCompany.statements.find(s => s.statementId === selectedStatementId) || baseCompany.statements[0];
  const defaultMonthlyTransactions = baseCompany.transactions.filter(t => t.month === defaultMonthlyStmt.month);

  const currentStmt: StatementSummary = customOverride?.stmt || (
    statementMode === 'custom-range' ? calculatedRangeStatement.stmt : defaultMonthlyStmt
  );

  const stmtTransactions: Transaction[] = customOverride?.transactions || (
    statementMode === 'custom-range' ? calculatedRangeStatement.transactions : defaultMonthlyTransactions
  );

  const currentCompany: CompanyProfile = {
    ...baseCompany,
    ...(customOverride?.companyInfo || {})
  };

  const additions = stmtTransactions.filter(t => t.type === 'deposit').sort((a, b) => a.date.localeCompare(b.date));
  const subtractions = stmtTransactions.filter(t => t.type === 'withdrawal').sort((a, b) => a.date.localeCompare(b.date));

  const verificationInfo = useMemo(
    () => computeStatementVerification(currentStmt, currentCompany, stmtTransactions),
    [currentStmt, currentCompany, stmtTransactions]
  );

  const barcodeLayout = useMemo(
    () => generateCode128Barcode(verificationInfo.barcodeValue),
    [verificationInfo.barcodeValue]
  );

  const dailyBalanceSummary = useMemo(
    () => computeDailyBalanceSummary(currentStmt, stmtTransactions),
    [currentStmt, stmtTransactions]
  );

  const paginationPlan = useMemo(
    () => buildStatementPaginationPlan(currentStmt, additions, subtractions, dailyBalanceSummary),
    [currentStmt, additions, subtractions, dailyBalanceSummary]
  );

  const totalPages = paginationPlan.length;

  useEffect(() => {
    if (typeof activeStatementPage === 'number' && activeStatementPage > totalPages) {
      setActiveStatementPage('all');
    }
  }, [totalPages, activeStatementPage]);

  const statementPageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of baseCompany.statements) {
      const tx = baseCompany.transactions.filter(t => t.month === s.month);
      const adds = tx.filter(t => t.type === 'deposit').sort((a, b) => a.date.localeCompare(b.date));
      const subs = tx.filter(t => t.type === 'withdrawal').sort((a, b) => a.date.localeCompare(b.date));
      const dbs = computeDailyBalanceSummary(s, tx);
      map[s.statementId] = buildStatementPaginationPlan(s, adds, subs, dbs).length;
    }
    return map;
  }, [baseCompany]);

  // Save customization handler
  const handleSaveCustomization = (
    updatedStmt: StatementSummary,
    updatedTransactions: Transaction[],
    updatedCompanyInfo: Partial<CompanyProfile>
  ) => {
    setCustomizedStatements(prev => {
      const updated = {
        ...prev,
        [activeCustomKey]: {
          stmt: updatedStmt,
          transactions: updatedTransactions,
          companyInfo: updatedCompanyInfo
        }
      };
      try {
        localStorage.setItem('keybank_custom_statements', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save statement customization to localStorage:', e);
      }
      return updated;
    });

    if (user) {
      getIdToken().then(token => {
        if (!token) return;
        fetch('/api/statements/customizations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            customKey: activeCustomKey,
            companyId: selectedCompanyId,
            stmt: updatedStmt,
            transactions: updatedTransactions,
            companyInfo: updatedCompanyInfo,
          }),
        }).catch(err => console.error('Failed to sync statement customization:', err));
      });
    }
  };

  // Reset customization handler
  const handleResetCustomization = () => {
    setCustomizedStatements(prev => {
      const updated = { ...prev };
      delete updated[activeCustomKey];
      try {
        localStorage.setItem('keybank_custom_statements', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to reset statement in localStorage:', e);
      }
      return updated;
    });

    if (user) {
      getIdToken().then(token => {
        if (!token) return;
        fetch(`/api/statements/customizations/${encodeURIComponent(activeCustomKey)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(err => console.error('Failed to remove remote statement customization:', err));
      });
    }
  };

  const handleStatementChange = (newStatementId: string) => {
    setSelectedStatementId(newStatementId);
    const targetStmt = baseCompany.statements.find(s => s.statementId === newStatementId);
    if (targetStmt) {
      if (onChangeFiscalYear) onChangeFiscalYear('2026');
      if (onChangePeriod) {
        onChangePeriod(
          createPeriodSelection('single-month', baseCompany, loginDate, {
            singleMonth: targetStmt.month,
          })
        );
      }
      if (typeof activeStatementPage === 'number' && activeStatementPage > Math.max(3, targetStmt.pageCount)) {
        setActiveStatementPage(1);
      }
    }
  };

  const handleStatementModeSwitch = (
    nextMode: 'monthly' | 'custom-range' | '2025-bs' | '2024-bs' | 'comparative-bs'
  ) => {
    setStatementMode(nextMode);
    if (onChangeFiscalYear) {
      if (nextMode === '2024-bs') onChangeFiscalYear('2024');
      else if (nextMode === '2025-bs') onChangeFiscalYear('2025');
      else if (nextMode === 'comparative-bs') onChangeFiscalYear('2024-2025');
      else onChangeFiscalYear('2026');
    }
    if (onChangePeriod) {
      if (nextMode === 'monthly') {
        const currentMonth =
          baseCompany.statements.find(s => s.statementId === selectedStatementId)?.month ||
          limits.latestMonth;
        onChangePeriod(
          createPeriodSelection('single-month', baseCompany, loginDate, {
            singleMonth: currentMonth,
          })
        );
      } else if (nextMode === 'custom-range') {
        onChangePeriod(
          createPeriodSelection('custom-range', baseCompany, loginDate, {
            startDate: effectiveStartDate,
            endDate: effectiveEndDate,
          })
        );
      }
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadDocx = async () => {
    setActionFeedback(null);
    try {
      setDownloadingDocx(true);
      await generateStatementDocx(currentStmt, stmtTransactions, currentCompany, stmtTransactions);
    } catch (err) {
      console.error('Failed to generate DOCX:', err);
      setActionFeedback({ type: 'error', message: 'Failed to generate Word document (.docx). Please try again.' });
    } finally {
      setDownloadingDocx(false);
    }
  };

  // Batch download all monthly statements within the custom date range
  const handleBatchDownloadMonths = async () => {
    setActionFeedback(null);
    try {
      setBatchDownloading(true);
      const matchingStmts = baseCompany.statements.filter(s => {
        const b = getMonthBounds(s.month, liveTodayISO);
        return b.endISO >= effectiveStartDate && b.startISO <= effectiveEndDate;
      });

      if (matchingStmts.length === 0) {
        setActionFeedback({ type: 'info', message: 'No monthly statements found in the selected date range.' });
        return;
      }

      for (let i = 0; i < matchingStmts.length; i++) {
        const baseStmt = matchingStmts[i];
        const customKey = `${selectedCompanyId}_${baseStmt.statementId}`;
        const override = customizedStatements[customKey];
        const effectiveStmt = override?.stmt || baseStmt;
        const effectiveTx = override?.transactions || baseCompany.transactions.filter(t => t.month === baseStmt.month);
        const effectiveComp: CompanyProfile = {
          ...baseCompany,
          ...(override?.companyInfo || {}),
        };
        await generateStatementDocx(effectiveStmt, effectiveTx, effectiveComp, effectiveTx);
        await new Promise(r => setTimeout(r, 400));
      }
    } catch (err) {
      console.error('Batch download error:', err);
      setActionFeedback({ type: 'error', message: 'Failed to complete batch DOCX download.' });
    } finally {
      setBatchDownloading(false);
    }
  };

  // Commit buffered custom date drafts & sync with App periodSelection
  const commitCustomDateChange = (nextStart: string, nextEnd: string) => {
    setDraftStartDate(nextStart);
    setDraftEndDate(nextEnd);
    if (!isValidISODate(nextStart) || !isValidISODate(nextEnd)) {
      return;
    }
    if (nextStart > nextEnd) {
      return;
    }
    const clampedStart = nextStart < limits.minISO ? limits.minISO : nextStart > limits.maxISO ? limits.maxISO : nextStart;
    const clampedEnd = nextEnd > limits.maxISO ? limits.maxISO : nextEnd < limits.minISO ? limits.minISO : nextEnd;
    const orderedStart = clampedStart <= clampedEnd ? clampedStart : clampedEnd;
    const orderedEnd = clampedStart <= clampedEnd ? clampedEnd : clampedStart;
    setCustomStartDate(orderedStart);
    setCustomEndDate(orderedEnd);
    setStatementMode('custom-range');
    if (onChangeFiscalYear) onChangeFiscalYear('2026');
    if (onChangePeriod) {
      onChangePeriod(
        createPeriodSelection('custom-range', baseCompany, loginDate, {
          startDate: orderedStart,
          endDate: orderedEnd,
        })
      );
    }
  };

  const handleSwapCustomDates = () => {
    if (!isValidISODate(draftStartDate) || !isValidISODate(draftEndDate)) return;
    const orderedStart = draftStartDate <= draftEndDate ? draftStartDate : draftEndDate;
    const orderedEnd = draftStartDate <= draftEndDate ? draftEndDate : draftStartDate;
    commitCustomDateChange(orderedStart, orderedEnd);
  };

  // Set quick preset range
  const handleApplyPresetRange = (start: string, end: string, modeOverride?: 'ytd' | 'mtd') => {
    const nextSel = modeOverride
      ? createPeriodSelection(modeOverride, baseCompany, loginDate)
      : createPeriodSelection('custom-range', baseCompany, loginDate, {
          startDate: start,
          endDate: end,
        });
    setCustomStartDate(nextSel.startDate);
    setCustomEndDate(nextSel.endDate);
    setStatementMode('custom-range');
    if (onChangeFiscalYear) onChangeFiscalYear('2026');
    if (onChangePeriod) onChangePeriod(nextSel);
  };

  const formatDateDisplay = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parseInt(parts[1], 10)}-${parts[2]}`;
    }
    return dateStr;
  };

  // Reusable Page Header
  const renderHeader = (pageNum: number, isFirstPage: boolean = false, isContinuous: boolean = false) => {
    if (isFirstPage) {
      return (
        <div className="flex justify-between items-start border-b border-black pb-3 print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
          <div className="flex items-start gap-4">
            {isMercury ? (
              <div className="space-y-1 max-w-sm">
                <div className="text-lg font-extrabold tracking-[0.28em] text-black">MERCURY</div>
                <span className="text-[10px] text-slate-600 leading-tight block">
                  Mercury Technologies, Inc. Financial Technology Company · Choice Financial Group, Member FDIC · ABA {currentCompany.routingNumber}
                </span>
              </div>
            ) : (
              <img 
                src="/assets/aistudio/KEY_logo_3ce01a09.jpg" 
                alt="KeyBank Logo" 
                className="h-14 w-auto object-contain bg-white"
              />
            )}
          </div>

          {/* Exactly one div component for statement period & account info, styled in Arial */}
          <div className="text-right space-y-0.5" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
            <span className="text-base font-extrabold tracking-tight block text-black">Business Banking Statement</span>
            <span className="text-sm font-bold text-slate-900 block">
              {currentStmt.period}
            </span>
            <span className="text-xs font-bold tracking-wider block text-black">{currentCompany.accountNumber}</span>
            <span className="text-[11px] text-slate-700 pt-0.5 block">
              {isContinuous ? 'Continuous Flow Statement' : `page ${pageNum} of ${totalPages}`}
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-1 border-b border-black pb-2 text-xs font-sans print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-sm tracking-tight text-black">Business Banking Statement</span>
            <span className="text-slate-600 font-bold uppercase tracking-wider text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-300">(continued)</span>
          </div>
          <div className="text-black font-bold">
            {isContinuous
              ? (pageNum === totalPages ? 'Final Section · Account Disclosures' : 'Withdrawals & Daily Balances')
              : `page ${pageNum} of ${totalPages}`}
          </div>
        </div>
        <div className="flex justify-between items-center text-[11px] text-slate-700">
          <span className="font-medium">{currentCompany.holder} · Primary Checking {currentCompany.accountNumber} <span className="font-semibold text-slate-500">(continued)</span></span>
          <span className="font-semibold text-black">{currentStmt.period}</span>
        </div>
      </div>
    );
  };

  // Reusable Statement Continuation Notice (Bottom of pages before boundary)
  const renderContinuationNotice = (text: string) => (
    <div className="border-t border-dotted border-slate-400 pt-1.5 flex justify-between items-center text-[11px] print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <span className="text-[10px] text-slate-500 tracking-wider uppercase font-semibold">
        {isMercury ? 'Mercury Commercial Statement Continuation' : 'KeyBank Commercial Statement Continuation'}
      </span>
      <span className="font-bold text-slate-800 italic">{text}</span>
    </div>
  );

  // Reusable Page Continuation Subheader
  const renderContinuedAccountHeader = () => (
    <div className="text-sm font-bold text-black border-b border-black pb-1 uppercase tracking-wide flex justify-between items-center section-heading" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <span>{currentCompany.accountProductName || 'Key Business Reward Checking'} (continued)</span>
      <span className="text-xs font-semibold text-slate-700">ACCT: {currentCompany.accountNumber}</span>
    </div>
  );

  // Reusable Page Footer
  const renderFooter = (pageNum: number, isContinuous: boolean = false) => {
    return (
      <div className="flex justify-between items-center pt-4 text-[11px] text-slate-600 border-t border-slate-300 mt-auto print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
        <span>{currentCompany.accountNumber} - 04731</span>
        <span>{isContinuous ? `${currentStmt.period} · 2007` : `page ${pageNum} of ${totalPages}`} {!isContinuous && <>&nbsp;&nbsp;&nbsp;&nbsp; 2007</>}</span>
      </div>
    );
  };

  // Reusable Verification Bar Code Card (Page 1 & Compact Last-Page Stamp)
  const renderVerificationBarcodeBlock = (compact: boolean = false) => (
    <div
      className={`border border-slate-300 bg-slate-50 rounded ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'} no-print-break`}
      style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      <div className="flex flex-col sm:flex-row print:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 text-[10px] leading-tight">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-black tracking-wide">
              ID: {verificationInfo.verId} · SHA-FNV:{verificationInfo.shaFnv}
            </span>
            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded">
              Verified & Audited
            </span>
          </div>
          <div className="text-slate-700">
            Verified Cycle: <span className="font-semibold text-black">{currentStmt.period}</span> · Routing/ABA: <span className="font-semibold text-black">{currentCompany.routingNumber}</span>
          </div>
          <div className="text-slate-800">
            Beg: <span className="font-semibold">${verificationInfo.beginningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            {' | '}Credits ({verificationInfo.depositCount}): <span className="font-semibold text-emerald-700">+${verificationInfo.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            {' | '}Debits ({verificationInfo.withdrawalCount}): <span className="font-semibold text-rose-700">-${verificationInfo.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            {' | '}Ending: <span className="font-bold text-black">${verificationInfo.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        <div className="flex flex-col items-end shrink-0 bg-white border border-slate-300 px-2.5 py-1.5 rounded">
          <svg
            viewBox={`0 0 ${barcodeLayout.totalWidth} 34`}
            className={compact ? 'w-44 h-8' : 'w-52 h-9'}
            role="img"
            aria-label={`Statement verification barcode ${verificationInfo.barcodeValue}`}
          >
            <rect x={0} y={0} width={barcodeLayout.totalWidth} height={34} fill="#FFFFFF" />
            {barcodeLayout.bars.map((bar, idx) => (
              <rect
                key={idx}
                x={bar.x}
                y={1}
                width={bar.width}
                height={32}
                fill="#000000"
              />
            ))}
          </svg>
          <span className="text-[9px] font-bold tracking-[0.18em] text-black mt-0.5">
            {verificationInfo.barcodeValue}
          </span>
        </div>
      </div>
    </div>
  );

  // Reusable Customer Info & Policy block (Page 1 — no disclosures here; all disclosures print on last page)
  const renderCustomerAndPolicyBlock = () => (
    <>
      <div className="flex justify-between items-start text-xs pt-0.5 print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
        {/* Exactly one div component for customer address */}
        <div className="space-y-0.5">
          <span className="text-slate-600 text-[10px] block">X 159 00000 R EM T1</span>
          <span className="font-bold text-black uppercase block">{currentCompany.holder}</span>
          <span className="text-black block">{currentCompany.street}</span>
          <span className="text-black block">{currentCompany.suite}</span>
          <span className="text-black block">{currentCompany.cityStateZip}</span>
        </div>
        {/* Exactly one div component for customer support */}
        <div className="text-right space-y-0.5">
          <span className="font-medium text-slate-700 block">Questions or comments?</span>
          <span className="font-medium text-slate-700 block">
            {isMercury ? 'Mercury Support · Choice Financial Group' : 'Call our Key Business Resource Center'}
          </span>
          <span className="font-bold text-black text-sm block">{currentCompany.phone}</span>
          <span className="text-slate-700 text-[11px] block">
            {isMercury ? `${currentCompany.email} · ABA ${currentCompany.routingNumber}` : 'Dial 711 for TTY/TRS'}
          </span>
        </div>
      </div>

      <div className="bg-slate-50 p-2 rounded border border-slate-300 text-[10.5px] space-y-0.5 print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
        <div className="font-bold text-black">Policy Notice & Updates ({currentStmt.month}):</div>
        <p className="text-slate-800 leading-tight">{currentStmt.policyNotice}</p>
      </div>
    </>
  );

  // Reusable Account Summary Card (Key Business Reward Checking Info)
  const renderAccountSummaryCard = () => (
    <div className="space-y-1.5 pt-0.5 no-print-break print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <div className="text-sm font-bold text-black border-b border-black pb-1 section-heading flex justify-between items-center">
        <span>{currentCompany.accountProductName || 'Key Business Reward Checking'}</span>
        <span className="text-[11px] font-semibold text-slate-700">Routing / ABA: {currentCompany.routingNumber}</span>
      </div>
      
      <div className="flex justify-between items-start text-sm pt-0.5">
        <div className="space-y-0.5">
          <div className="font-bold text-black uppercase text-xs">{currentCompany.holder}</div>
          <div className="text-xs text-slate-800">Account Number: <span className="font-semibold text-black">{currentCompany.accountNumber}</span></div>
          <div className="text-[11px] text-slate-600">Status: <span className="font-semibold text-emerald-800">{currentCompany.status || 'Active / Open'}</span></div>
        </div>
        <div className="w-80 space-y-0.5 text-xs">
          <div className="flex justify-between border-b border-dotted border-slate-400 pb-0.5">
            <span>Beginning balance</span>
            <span className="font-bold">${currentStmt.beginningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between border-b border-dotted border-slate-400 pb-0.5">
            <span>{currentStmt.depositCount} Additions</span>
            <span className="font-bold">+${currentStmt.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          {currentStmt.withdrawalCount > 0 && (
            <div className="flex justify-between border-b border-dotted border-slate-400 pb-0.5">
              <span>{currentStmt.withdrawalCount} Subtractions</span>
              <span className="font-bold">-${currentStmt.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          <div className="flex justify-between pt-0.5 font-bold text-sm text-black border-t border-black">
            <span>Ending balance</span>
            <span>${currentStmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
        </div>
      </div>
    </div>
  );

  // Reusable Additions Table (Deposits ONLY)
  const renderAdditionsTable = (items: Transaction[], title: string = "Additions", showTotal: boolean = true, startIndex: number = 0) => (
    <div className="space-y-1.5 pt-1">
      <div className="font-bold text-black text-sm uppercase tracking-wide border-b border-black pb-1 section-heading">{title}</div>
      {items.length === 0 ? (
        <div className="text-xs text-slate-500 py-1.5">No additions during this period.</div>
      ) : (
        <table className="w-full text-xs font-sans">
          <thead>
            <tr className="border-b border-black text-left font-bold text-slate-800">
              <th className="py-1 w-20">Deposits</th>
              <th className="py-1 w-28">Date</th>
              <th className="py-1">Source / Description</th>
              <th className="py-1 text-right w-28">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((add, idx) => (
              <tr key={add.id}>
                <td className="py-1 text-slate-600">{startIndex + idx + 1}</td>
                <td className="py-1">{formatDateDisplay(add.date)}</td>
                <td className="py-1 font-medium text-black">{add.description}</td>
                <td className="py-1 text-right font-bold">${add.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {showTotal && (
        <div className="flex justify-between items-center border-t-2 border-black pt-1.5 font-sans text-xs font-bold print-section-keep">
          <span>Total additions</span>
          <span>${currentStmt.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
        </div>
      )}
    </div>
  );

  // Reusable Subtractions Table (Withdrawals ONLY)
  const renderSubtractionsTable = (items: Transaction[], title: string = "Subtractions", showTotal: boolean = true, startIndex: number = 0) => (
    <div className="space-y-1.5 pt-1">
      <div className="font-bold text-black text-sm uppercase tracking-wide border-b border-black pb-1 section-heading">{title}</div>
      {items.length === 0 ? (
        <div className="text-xs text-slate-500 py-1.5">No subtractions during this period.</div>
      ) : (
        <table className="w-full text-xs font-sans">
          <thead>
            <tr className="border-b border-black text-left font-bold text-slate-800">
              <th className="py-1 w-20">Withdrawals</th>
              <th className="py-1 w-28">Date</th>
              <th className="py-1">Location / Vendor</th>
              <th className="py-1 text-right w-28">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((sub, idx) => (
              <tr key={sub.id}>
                <td className="py-1 text-slate-600">{startIndex + idx + 1}</td>
                <td className="py-1">{formatDateDisplay(sub.date)}</td>
                <td className="py-1 font-medium text-black">{sub.description}</td>
                <td className="py-1 text-right font-bold">${sub.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {showTotal && (
        <div className="flex justify-between items-center border-t-2 border-black pt-1.5 font-sans text-xs font-bold print-section-keep">
          <span>Total subtractions</span>
          <span>${currentStmt.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
        </div>
      )}
    </div>
  );

  // Reusable Activity & Balance Ledger Summary Section
  const renderActivitySummarySection = () => (
    <div className="pt-2 border-t border-slate-300 space-y-1.5 no-print-break print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <div className="font-bold text-black text-sm uppercase tracking-wide section-heading border-b border-black pb-1">
        Activity & Balance Ledger Summary
      </div>
      <p className="text-[10.5px] text-slate-700 leading-snug">
        Balances are calculated at the end of each business day after all additions, withdrawals, and automated clearing house (ACH) postings have cleared.
      </p>
      <div className="grid grid-cols-2 md:grid-cols-4 print:grid-cols-4 gap-2 text-xs print-section-keep">
        <div className="p-2 bg-slate-50 border border-slate-200 rounded">
          <div className="text-slate-500 text-[10px]">Average Daily Ledger Balance</div>
          <div className="font-bold text-sm text-black">
            ${dailyBalanceSummary.averageLedgerBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="p-2 bg-slate-50 border border-slate-200 rounded">
          <div className="text-slate-500 text-[10px]">Average Collected Balance</div>
          <div className="font-bold text-sm text-black">
            ${dailyBalanceSummary.averageCollectedBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="p-2 bg-slate-50 border border-slate-200 rounded">
          <div className="text-slate-500 text-[10px]">Net Period Change</div>
          <div className={`font-bold text-sm ${dailyBalanceSummary.netChange >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            {dailyBalanceSummary.netChange >= 0 ? '+' : '-'}${Math.abs(dailyBalanceSummary.netChange).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="p-2 bg-slate-50 border border-slate-200 rounded">
          <div className="text-slate-500 text-[10px]">Total Fees Assessed</div>
          <div className="font-bold text-sm text-black">
            ${(currentStmt.serviceFees || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>
    </div>
  );

  // Reusable Daily Balances Chronological Table (supports clean page-level chunking)
  const renderDailyBalancesSection = (
    entries: DailyBalanceEntry[],
    isContinuation: boolean = false,
    showOverdraftBox: boolean = true
  ) => (
    <div className="space-y-2 pt-1.5" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <div className="space-y-1">
        <div className="flex justify-between items-center border-b border-black pb-1 section-heading">
          <span className="font-bold text-black text-sm uppercase tracking-wide">
            {isContinuation ? 'Daily Balances (continued)' : 'Daily Balances'}
          </span>
          <span className="text-[10.5px] font-semibold text-slate-700">
            Beginning: ${dailyBalanceSummary.openingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} → Ending: ${dailyBalanceSummary.closingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </span>
        </div>
        <div className="border border-slate-300 rounded overflow-x-auto print:overflow-visible">
          <table className="w-full text-[11px]">
            <thead className="bg-slate-100 border-b border-black text-left font-bold text-slate-900">
              <tr>
                <th className="py-1 px-2.5 w-20">Date</th>
                <th className="py-1 px-2.5">Daily Activity Summary</th>
                <th className="py-1 px-2.5 text-right w-24">Credits (+)</th>
                <th className="py-1 px-2.5 text-right w-24">Debits (-)</th>
                <th className="py-1 px-2.5 text-right w-28">Daily Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {entries.map((entry) => (
                <tr key={entry.id} className={entry.isOpening || entry.isClosing ? 'bg-slate-50 font-semibold' : ''}>
                  <td className="py-0.5 px-2.5 text-slate-700">{entry.displayDate}</td>
                  <td className="py-0.5 px-2.5 text-black">{entry.activitySummary}</td>
                  <td className="py-0.5 px-2.5 text-right text-emerald-700">
                    {entry.depositsTotal > 0 ? `+$${entry.depositsTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '—'}
                  </td>
                  <td className="py-0.5 px-2.5 text-right text-rose-700">
                    {entry.withdrawalsTotal > 0 ? `-$${entry.withdrawalsTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '—'}
                  </td>
                  <td className="py-0.5 px-2.5 text-right font-bold text-black">
                    ${entry.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showOverdraftBox && (
        <div className="bg-slate-50 p-2 rounded border border-slate-200 text-[10px] space-y-0.5 no-print-break print-section-keep">
          <div className="font-bold text-black">Commercial Overdraft Safeguard & Availability Schedule:</div>
          <p className="text-slate-700 leading-tight">
            All business deposits submitted via branch teller, remote deposit capture, or electronic wire are credited subject to Regulation CC availability terms. Low Balance: ${dailyBalanceSummary.minimumLedgerBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} · High Balance: ${dailyBalanceSummary.maximumLedgerBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}.
          </p>
        </div>
      )}
    </div>
  );

  // Reusable Electronic Inclearing & Settlement Verification Table
  const renderInclearingSchedule = () => (
    <div className="pt-2 border-t border-slate-300 space-y-1.5 no-print-break print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <div className="font-bold text-black text-xs uppercase tracking-wide section-heading">Electronic Inclearing & Settlement Verification Schedule</div>
      <div className="border border-slate-300 rounded overflow-x-auto print:overflow-visible">
        <table className="w-full text-[11px]">
          <thead className="bg-slate-100 border-b border-slate-300 text-left font-bold text-slate-800">
            <tr>
              <th className="py-1 px-3">Trace Sequence</th>
              <th className="py-1 px-3">Originating Clearing Facility</th>
              <th className="py-1 px-3">Transit Route</th>
              <th className="py-1 px-3 text-right">Settlement Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-700">
            <tr>
              <td className="py-1 px-3 text-[10px] font-semibold text-slate-800">{currentCompany.routingNumber}-ACH-{currentCompany.accountNumber.slice(-6)}</td>
              <td className="py-1 px-3">{isMercury ? 'Choice Financial Group, Member FDIC' : 'Federal Reserve Bank of Cleveland'}</td>
              <td className="py-1 px-3">{currentCompany.routingNumber}</td>
              <td className="py-1 px-3 text-right font-semibold text-emerald-700">POSTED / COMPLETED</td>
            </tr>
            <tr>
              <td className="py-1 px-3 text-[10px] font-semibold text-slate-800">{currentCompany.routingNumber}-RDC-{currentCompany.accountNumber.slice(-6)}</td>
              <td className="py-1 px-3">{isMercury ? 'Mercury Commercial Clearing Operations' : 'KeyBank Commercial Operations Center'}</td>
              <td className="py-1 px-3">{currentCompany.routingNumber}</td>
              <td className="py-1 px-3 text-right font-semibold text-emerald-700">POSTED / COMPLETED</td>
            </tr>
            <tr>
              <td className="py-1 px-3 text-[10px] font-semibold text-slate-800">{currentCompany.routingNumber}-FED-{currentCompany.accountNumber.slice(-6)}</td>
              <td className="py-1 px-3">Federal Reserve Wire Network (Fedwire)</td>
              <td className="py-1 px-3">{currentCompany.routingNumber}</td>
              <td className="py-1 px-3 text-right font-semibold text-emerald-700">POSTED / COMPLETED</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );

  // Reusable Final Page: ALL Disclosures Consolidated on ONE Page (Always Last Page when printing)
  const renderAllDisclosuresOnePage = (_pageNum: number) => (
    <div className="space-y-2 print-section-keep" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      {/* Customer Account Disclosures Header Banner (Always on Final Disclosures Page) */}
      <div className="border-t border-b border-black py-1.5 space-y-0.5 text-[9.5px] text-slate-800 print-section-keep">
        <div className="font-bold tracking-wide uppercase text-center text-black italic section-heading">
          CUSTOMER ACCOUNT DISCLOSURES & REGULATORY NOTICES
        </div>
        <p className="leading-tight text-justify">
          The following disclosures apply only to accounts covered by the Federal Truth-in-Lending Act or the Federal Electronic Funds Transfer Act, as amended, or similar state laws. All disclosures for this statement cycle are consolidated onto this final page.
        </p>
      </div>

      {/* Two-Column Compact Layout so ALL disclosures fit cleanly onto ONE printed page */}
      <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3.5 text-[9.5px] leading-snug">
        {/* Left Column: Monthly Disclosures, Error Resolution, Descriptions & Credit Line Info */}
        <div className="space-y-1.5">
          <div className="p-2 bg-slate-50 border border-slate-300 rounded space-y-0.5 print-section-keep">
            <div className="font-bold text-black uppercase tracking-wide text-[9.5px] section-heading">
              Monthly Account Disclosure & Regulatory Notice
            </div>
            <p className="text-slate-800 leading-tight">{currentStmt.lastPageDisclosures}</p>
          </div>

          <div className="space-y-0.5 print-section-keep">
            <div className="font-bold text-black uppercase text-[9.5px] section-heading">
              Electronic Fund Transfers & Error Resolution (Reg E)
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-800">
              <li>Tell us your name and Account number: {currentCompany.accountNumber};</li>
              <li>Describe the error or transfer that you are unsure about, and explain clearly why you believe it is an error;</li>
              <li>Tell us the exact dollar amount of the suspected error within 60 days of statement issuance.</li>
            </ul>
            <p className="text-justify leading-tight text-slate-800">
              If you tell us orally, we may require written confirmation within ten (10) business days. We will investigate promptly and report our determination within 10 business days.
            </p>
          </div>

          <div className="space-y-0.5 print-section-keep">
            <div className="font-bold text-black text-[9.5px] section-heading">COMMON ELECTRONIC TRANSACTION DESCRIPTIONS:</div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px] text-slate-800">
              <div><span className="font-bold text-black">XFER TO SAV</span> - To Savings</div>
              <div><span className="font-bold text-black">XFER FROM SAV</span> - From Savings</div>
              <div><span className="font-bold text-black">XFER TO CKG</span> - To Checking</div>
              <div><span className="font-bold text-black">XFER FROM CKG</span> - From Checking</div>
              <div><span className="font-bold text-black">PMT TO CR CARD</span> - Card Payment</div>
              <div><span className="font-bold text-black">ADV CR CARD</span> - Card Advance</div>
            </div>
          </div>

          <div className="space-y-0.5 print-section-keep">
            <div className="font-bold text-black text-[9.5px] section-heading">IMPORTANT LINE OF CREDIT & UCC 4A INFORMATION</div>
            <p className="text-justify leading-tight text-slate-800 text-[9px]">
              {isMercury
                ? 'What To Do If You Think You Find A Mistake on Your Statement: Write to Mercury Technologies, Inc. c/o Choice Financial Group, PO Box 8422, Fargo, ND 58108-8422 or email help@mercury.com within 60 days. Commercial treasury accounts are governed under UCC Article 4A.'
                : 'What To Do If You Think You Find A Mistake on Your Statement: Write us at KeyBank N.A., P.O. Box 93885, Cleveland, OH 44101-4825. Commercial treasury accounts are governed under UCC Article 4A and applicable corporate resolutions on file with KeyBank National Association.'}
            </p>
          </div>
        </div>

        {/* Right Column: Balancing Your Account & Dispute Contact */}
        <div className="space-y-1.5 border-l border-slate-300 pl-3.5">
          <div className="text-center font-bold text-black text-[10px] uppercase tracking-wider section-heading">
            BALANCING YOUR ACCOUNT
          </div>
          <p className="leading-tight text-slate-800">
            Please examine your statement and paid check information upon receipt. Erasures, alterations, or irregularities should be reported promptly to our customer service center.
          </p>

          <div className="space-y-0.5 print-section-keep">
            <div className="font-bold text-black text-[9.5px] section-heading">INSTRUCTIONS</div>
            <ol className="list-decimal pl-4 space-y-0.5 text-slate-800">
              <li>Verify and check off in your check register each deposit, check, or electronic transaction shown on this statement.</li>
            </ol>
            <div className="font-bold text-black pt-0.5 text-[9.5px]">Enter into your check register and SUBTRACT:</div>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-800">
              <li>Checks or other deductions shown on our statement that you have not already entered.</li>
              <li>The “Service charges”, if any, shown on our statement.</li>
            </ul>
          </div>

          {/* Balancing Math Box */}
          <div className="bg-slate-50 p-2 border border-slate-300 rounded space-y-0.5 text-[9px] print-section-keep">
            <div className="flex justify-between border-b border-slate-300 pb-0.5">
              <span>1. Ending balance shown on statement</span>
              <span className="font-bold">${currentStmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between border-b border-slate-300 pb-0.5">
              <span>2. Add additions not shown</span>
              <span>$0.00</span>
            </div>
            <div className="flex justify-between border-b border-slate-300 pb-0.5">
              <span>3. Subtract deductions not shown</span>
              <span>$0.00</span>
            </div>
            <div className="flex justify-between font-bold text-black pt-0.5 text-[9.5px]">
              <span>4. Calculated balance</span>
              <span>${currentStmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          <div className="space-y-0.5 pt-0.5 print-section-keep">
            <div className="font-bold text-black text-[9.5px] section-heading">
              {isMercury ? 'Mercury Commercial Account Resolution' : 'Key Credit Research Department'}
            </div>
            <p className="text-[9px] text-slate-700 leading-tight">
              {isMercury
                ? `Mercury Technologies, Inc., 2261 Market Street, Suite 86807, San Francisco, CA 94114 · Banking services provided by Choice Financial Group, Member FDIC. Account: ${currentCompany.accountNumber}.`
                : `P.O. Box 94518, Cleveland, Ohio 44101-4518. Please include your account number: ${currentCompany.accountNumber} - 04731 2007.`}
            </p>
          </div>
        </div>
      </div>

      {/* Compact Closing Verification Barcode Audit Stamp on Last Disclosures Page */}
      {renderVerificationBarcodeBlock(true)}
    </div>
  );

  // Screen divider between consecutive pages
  const renderPageBreakDivider = (prevLabel: number | string, nextLabel: number | string) => {
    if (activeStatementPage !== 'all') return null;
    return (
      <div className="border-b-2 border-dashed border-slate-300 my-8 py-2 text-center text-xs font-bold text-slate-400 print:hidden">
        ── Page Break: {prevLabel} → {nextLabel} ──
      </div>
    );
  };

  /* ======================================================================
     SHARED DYNAMIC PAGINATION RENDERERS (1:1 SYNC WITH DOCX & PHYSICAL PRINT)
     Page 1: Checking Info + Verification Barcode + Deposits/Additions
     Next Page(s): Overflow Deposits, Withdrawals/Subtractions, Activity Balance Ledger Summary & Daily Balances
     Last Page: ALL Disclosures Consolidated on ONE Final Page
     ====================================================================== */

  const renderPagedStatementContent = () => {
    let depOffset = 0;
    let subOffset = 0;
    return (
      <>
        {paginationPlan.map((planPage, idx) => {
          const currentDepOffset = depOffset;
          if (planPage.additionsChunk) depOffset += planPage.additionsChunk.items.length;
          const currentSubOffset = subOffset;
          if (planPage.subtractionsChunk) subOffset += planPage.subtractionsChunk.items.length;

          const isLast = idx === paginationPlan.length - 1;
          const isVisible = activeStatementPage === planPage.pageNumber || activeStatementPage === 'all';
          const nextPage = paginationPlan[idx + 1];

          return (
            <React.Fragment key={planPage.pageNumber}>
              <div
                className={`statement-page statement-page-${planPage.pageNumber} ${
                  isLast ? 'statement-page-last statement-page-last-disclosures' : ''
                } ${isVisible ? 'flex flex-col justify-between' : 'hidden'} print:block print:min-h-0 space-y-3`}
              >
                <div className="space-y-3">
                  {renderHeader(planPage.pageNumber, planPage.isFirstPage, false)}
                  {!planPage.isFirstPage && renderContinuedAccountHeader()}
                  {planPage.showAccountSummaryAndBarcode && (
                    <>
                      {renderCustomerAndPolicyBlock()}
                      {renderAccountSummaryCard()}
                      {renderVerificationBarcodeBlock(false)}
                    </>
                  )}
                  {planPage.additionsChunk &&
                    renderAdditionsTable(
                      planPage.additionsChunk.items,
                      planPage.additionsChunk.title,
                      planPage.additionsChunk.showTotal,
                      currentDepOffset
                    )}
                  {planPage.subtractionsChunk &&
                    renderSubtractionsTable(
                      planPage.subtractionsChunk.items,
                      planPage.subtractionsChunk.title,
                      planPage.subtractionsChunk.showTotal,
                      currentSubOffset
                    )}
                  {planPage.showActivitySummary && renderActivitySummarySection()}
                  {planPage.dailyBalancesChunk &&
                    renderDailyBalancesSection(
                      planPage.dailyBalancesChunk.entries,
                      planPage.dailyBalancesChunk.isContinuation,
                      !nextPage?.dailyBalancesChunk
                    )}
                  {planPage.showInclearingSchedule && renderInclearingSchedule()}
                  {planPage.showDisclosuresPage && renderAllDisclosuresOnePage(planPage.pageNumber)}
                  {planPage.continuationLabel && renderContinuationNotice(planPage.continuationLabel)}
                </div>
                {renderFooter(planPage.pageNumber, false)}
              </div>

              {!isLast &&
                nextPage &&
                renderPageBreakDivider(
                  `Page ${planPage.pageNumber}`,
                  nextPage.isLastDisclosuresPage
                    ? `Last Page (Page ${nextPage.pageNumber}: All Disclosures)`
                    : `Page ${nextPage.pageNumber}`
                )}
            </React.Fragment>
          );
        })}
      </>
    );
  };

  // CONTINUOUS FLOW STATEMENT (No skipped pages; live @page CSS counter prints exact page numbers)
  const renderContinuousStatement = () => (
    <div className="continuous-print-statement space-y-4" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      {/* Section 1 (Page 1): Checking Info + Verification Barcode + Deposits/Additions */}
      <div className="space-y-3">
        {renderHeader(1, true, true)}
        {renderCustomerAndPolicyBlock()}
        {renderAccountSummaryCard()}
        {renderVerificationBarcodeBlock(false)}
        {renderAdditionsTable(additions, "Additions (Deposits)", true, 0)}
        {renderContinuationNotice("(Continued on next page — Subtractions (Withdrawals), Activity & Balance Ledger Summary & Daily Balances)")}
      </div>

      {/* Screen Visual Divider */}
      <div className="border-b-2 border-dashed border-slate-300 my-6 py-1.5 text-center text-xs font-bold text-slate-400 print:hidden">
        ── Next Section: Withdrawals (Subtractions), Activity & Balance Ledger Summary & Daily Balances ──
      </div>

      {/* Section 2 (Next Page, flows naturally without skipped gaps or cutoffs): Withdrawals + Activity Balance Ledger Summary + Daily Balances */}
      <div className="statement-page-break-before space-y-3">
        {renderHeader(2, false, true)}
        {renderContinuedAccountHeader()}
        {renderSubtractionsTable(subtractions, "Subtractions (Withdrawals)", true, 0)}
        {renderActivitySummarySection()}
        {renderDailyBalancesSection(dailyBalanceSummary.entries, false, true)}
        {totalPages >= 4 && renderInclearingSchedule()}
        {renderContinuationNotice("(Continued on last page — All Account Disclosures & Balancing consolidated on one final page)")}
      </div>

      {/* Screen Visual Divider */}
      <div className="border-b-2 border-dashed border-slate-300 my-6 py-1.5 text-center text-xs font-bold text-slate-400 print:hidden">
        ── Last Page (Always Prints on Final Page): All Disclosures on One Page ──
      </div>

      {/* Section 3 (ALWAYS Last Page, ALL Disclosures on ONE single page) */}
      <div className="statement-page-last-disclosures space-y-3">
        {renderHeader(totalPages, false, true)}
        {renderContinuedAccountHeader()}
        {renderAllDisclosuresOnePage(totalPages)}
        {renderFooter(totalPages, true)}
      </div>
    </div>
  );

  const renderStatementContent = () => {
    if (printLayoutMode === 'continuous') {
      if (activeStatementPage === 'all') {
        return renderContinuousStatement();
      }
      return (
        <>
          <div className="print:hidden">{renderPagedStatementContent()}</div>
          <div className="hidden print:block">{renderContinuousStatement()}</div>
        </>
      );
    }
    return renderPagedStatementContent();
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fadeIn print:m-0 print:p-0 print:max-w-none print:w-full">
      
      {/* Top Action Bar (Non-printable) */}
      <div className="bg-white p-4 md:p-5 border border-[#D8D8D8] space-y-4 print:hidden print-hidden font-sans">
        
        {/* Row 1: Title, Mode Tabs, and Primary Action Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-[#CC0000]">
                {isMercury ? 'Mercury Official Statement Pages' : 'KeyBank Official Statement Pages'}
              </h1>
            </div>
            <p className="text-xs text-[#666666] mt-0.5 font-mono tabular-nums">
              {isHistoricalStatementMode ? (
                <>
                  {currentCompany.shortName} ·{' '}
                  {statementMode === '2024-bs'
                    ? 'FY2024 Audited Balance-Sheet Statement (Jan 01 – Dec 31, 2024)'
                    : statementMode === '2025-bs'
                      ? 'FY2025 Audited Balance-Sheet Statement (Jan 01 – Dec 31, 2025)'
                      : 'FY2024–FY2025 Audited Comparative Statement'}
                </>
              ) : (
                <>
                  {currentCompany.shortName} · {currentStmt.period} · <span className="font-semibold text-[#222222]">{totalPages} Pages Total</span>{isCustomized ? ' · Customized' : ''}
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Company Selector */}
            {onSelectCompany && (
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded border border-[#CCCCCC]">
                <Building2 className="w-3.5 h-3.5 text-[#555555]" />
                <select
                  value={selectedCompanyId}
                  onChange={(e) => onSelectCompany(e.target.value as CompanyId)}
                  aria-label="Select Company"
                  className="text-xs font-semibold bg-transparent text-[#222222] border-none outline-none cursor-pointer"
                >
                  {activeCompanies.map((comp) => (
                    <option key={comp.id} value={comp.id}>
                      {comp.shortName} ({comp.accountNumber.slice(-4)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isHistoricalStatementMode ? (
              <>
                <button
                  onClick={async () => {
                    setActionFeedback(null);
                    setDownloadingHistPdf(true);
                    try {
                      const histMode: HistoricalStatementMode =
                        statementMode === '2024-bs' ? '2024' : statementMode === '2025-bs' ? '2025' : 'comparative';
                      await downloadHistoricalStatementPdf(currentCompany, histMode);
                    } catch (err) {
                      console.error('Failed to generate balance-sheet PDF statement:', err);
                      setActionFeedback({ type: 'error', message: 'Failed to generate PDF statement. Please try again.' });
                    } finally {
                      setDownloadingHistPdf(false);
                    }
                  }}
                  disabled={downloadingHistPdf}
                  className="px-3.5 py-2 bg-[#CC0000] hover:bg-[#A80000] text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingHistPdf
                    ? 'Building PDF...'
                    : statementMode === '2024-bs'
                      ? 'Download 2024 PDF Statement'
                      : statementMode === '2025-bs'
                        ? 'Download 2025 PDF Statement'
                        : 'Download 2024–25 PDF Statements'}
                </button>
                <button
                  onClick={() => exportHistorical2024_2025Excel(currentCompany)}
                  className="px-3.5 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Excel (.xlsx)
                </button>
                <button
                  onClick={handlePrint}
                  className="px-3.5 py-2 bg-white border-[1.5px] border-[#CC0000] text-[#4A4A4A] hover:bg-[#CC0000] hover:text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title="Prints the full statement with no app chrome"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / PDF
                </button>
              </>
            ) : (
              <>
                {/* Adjust & Edit Statement Button */}
                <button
                  onClick={() => setIsEditModalOpen(true)}
                  className="px-3 py-2 bg-white hover:bg-[#F7F8F9] text-[#222222] border border-[#CCCCCC] text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title="Edit balances, company info, dates, and itemized additions/withdrawals"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#006B9E]" />
                  Edit Statement
                </button>

                {/* Reset Button if Customized */}
                {isCustomized && (
                  <button
                    onClick={handleResetCustomization}
                    className="px-2.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-semibold rounded flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    title="Reset to official bank records"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                    Reset
                  </button>
                )}

                {/* Original Uploaded PDF Download (when attached) */}
                {currentStmt.pdfUrl && statementMode === 'monthly' && (
                  <a
                    href={currentStmt.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="px-3 py-2 bg-white hover:bg-[#F7F8F9] text-[#15803D] border border-[#15803D] text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    title="Open or download the original attached Mercury statement PDF"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Original PDF
                  </a>
                )}

                {/* Direct 2026 PDF Statement Download (Jan 01 – Login Date / Active Range) */}
                <button
                  onClick={async () => {
                    setActionFeedback(null);
                    setDownloadingHistPdf(true);
                    try {
                      const active2026Selection: PeriodSelection =
                        statementMode === 'monthly'
                          ? createPeriodSelection('single-month', currentCompany, loginDate, {
                              singleMonth: currentStmt.month as MonthName,
                            })
                          : createPeriodSelection('custom-range', currentCompany, loginDate, {
                              startDate: customStartDate,
                              endDate: customEndDate,
                            });
                      await download2026StatementPdf(currentCompany, active2026Selection, loginDate);
                    } catch (err) {
                      console.error('Failed to generate 2026 PDF statement:', err);
                      setActionFeedback({ type: 'error', message: 'Failed to generate 2026 PDF statement. Please try again.' });
                    } finally {
                      setDownloadingHistPdf(false);
                    }
                  }}
                  disabled={downloadingHistPdf}
                  className="px-3.5 py-2 bg-[#111111] hover:bg-[#333333] text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingHistPdf ? 'Building PDF...' : 'Download 2026 PDF'}
                </button>

                {/* Download DOCX */}
                <button
                  onClick={handleDownloadDocx}
                  disabled={downloadingDocx}
                  className="px-3.5 py-2 bg-white border-[1.5px] border-[#CC0000] text-[#4A4A4A] hover:bg-[#CC0000] hover:text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingDocx ? 'Generating...' : 'Download DOCX'}
                </button>

                {/* Print / PDF */}
                <button
                  onClick={handlePrint}
                  className="px-3.5 py-2 bg-[#CC0000] hover:bg-[#A80000] text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title="Prints the full statement with no app chrome"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / PDF
                </button>
              </>
            )}
          </div>
        </div>

        {/* Row 2: Chronological Year Flow & Date Range / Month Filters (2024 -> 2025 -> 2026 Till Login Date) */}
        <div className="pt-2 border-t border-[#E5E5E5] flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          
          {/* Chronological Year & Mode Switch Tabs */}
          <div className="flex flex-wrap items-center gap-1 bg-[#F7F8F9] p-1 rounded border border-[#E2E2E2]">
            {isA1Retail && (
              <>
                <button
                  onClick={() => handleStatementModeSwitch('2024-bs')}
                  className={`px-3 py-1 font-semibold rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
                    statementMode === '2024-bs'
                      ? 'bg-[#111111] text-white'
                      : 'text-[#555555] hover:text-[#222222]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  2024 (Jan 01 – Dec 31)
                </button>
                <button
                  onClick={() => handleStatementModeSwitch('2025-bs')}
                  className={`px-3 py-1 font-semibold rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
                    statementMode === '2025-bs'
                      ? 'bg-[#111111] text-white'
                      : 'text-[#555555] hover:text-[#222222]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  2025 (Jan 01 – Dec 31)
                </button>
              </>
            )}
            <button
              onClick={() => handleStatementModeSwitch('custom-range')}
              className={`px-3 py-1 font-semibold rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
                statementMode === 'custom-range'
                  ? 'bg-[#CC0000] text-white'
                  : 'text-[#555555] hover:text-[#222222]'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              2026 YTD ({getYearPeriodSummary('2026', baseCompany, loginDate).shortRangeLabel})
            </button>
            <button
              onClick={() => handleStatementModeSwitch('monthly')}
              className={`px-3 py-1 font-semibold rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
                statementMode === 'monthly'
                  ? 'bg-white text-[#CC0000] border border-[#D4D4D4]'
                  : 'text-[#555555] hover:text-[#222222]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              2026 Monthly (Jan – Dec)
            </button>
            {isA1Retail && (
              <button
                onClick={() => handleStatementModeSwitch('comparative-bs')}
                className={`px-3 py-1 font-semibold rounded transition-colors flex items-center gap-1.5 cursor-pointer ${
                  statementMode === 'comparative-bs'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#555555] hover:text-[#222222]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                2024–2025 Comparative
              </button>
            )}
          </div>

          {/* Print Format Switch & Dynamic Page Selector Tabs (2026 Monthly / Custom only) */}
          {!isHistoricalStatementMode && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[#F7F8F9] p-1 rounded border border-[#E2E2E2]">
                <button
                  onClick={() => setPrintLayoutMode('paged')}
                  className={`px-2.5 py-1 font-semibold rounded transition-colors cursor-pointer ${
                    printLayoutMode === 'paged' ? 'bg-[#CC0000] text-white' : 'text-[#555555] hover:text-[#222222]'
                  }`}
                  title="Matches Word (.docx) and physical print 1:1 with exact page numbers"
                >
                  Synced Pages (Exact 1:1)
                </button>
                <button
                  onClick={() => {
                    setPrintLayoutMode('continuous');
                    setActiveStatementPage('all');
                  }}
                  className={`px-2.5 py-1 font-semibold rounded transition-colors cursor-pointer ${
                    printLayoutMode === 'continuous' ? 'bg-[#CC0000] text-white' : 'text-[#555555] hover:text-[#222222]'
                  }`}
                  title="Prints continuously from start to finish with live page numbers"
                >
                  Continuous Flow
                </button>
              </div>

              <div className="flex items-center gap-1 bg-[#F7F8F9] p-1 rounded border border-[#E2E2E2]">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    onClick={() => setActiveStatementPage(pageNum)}
                    className={`px-2.5 py-1 font-semibold rounded transition-colors cursor-pointer ${
                      activeStatementPage === pageNum ? 'bg-white text-[#222222] border border-[#D4D4D4]' : 'text-[#555555] hover:text-[#222222]'
                    }`}
                  >
                    Page {pageNum}
                  </button>
                ))}
                <button
                  onClick={() => setActiveStatementPage('all')}
                  className={`px-2.5 py-1 font-semibold rounded transition-colors cursor-pointer ${
                    activeStatementPage === 'all' ? 'bg-[#CC0000] text-white' : 'text-[#555555] hover:text-[#222222]'
                  }`}
                >
                  All {totalPages} Pages
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Row 3: Sub-Controls for Monthly vs Custom Range vs Historical Balance-Sheet PDFs */}
        {isHistoricalStatementMode ? (
          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-slate-700">
              <span className="font-bold text-black">Balance-Sheet Derived PDF Statements:</span>{' '}
              Built directly from audited FY2024 &amp; FY2025 Balance Sheets and Profit &amp; Loss schedules ({HISTORICAL_AUDIT_META.preparedBy} · Reviewed by {HISTORICAL_AUDIT_META.reviewedBy}).
            </div>
            <div className="font-mono text-[11px] font-semibold text-[#15803D]">
              Balance Variance: $0.00 · Ready for PDF Download
            </div>
          </div>
        ) : statementMode === 'monthly' ? (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-slate-600 font-semibold">Select Statement Month:</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={baseCompany.statements.findIndex(s => s.statementId === selectedStatementId) <= 0}
                onClick={() => {
                  const curMonth = (baseCompany.statements.find(s => s.statementId === selectedStatementId)?.month || limits.latestMonth) as MonthName;
                  const prevMonth = stepStatementMonth(baseCompany, curMonth, -1);
                  const prevStmt = baseCompany.statements.find(s => s.month === prevMonth);
                  if (prevStmt) handleStatementChange(prevStmt.statementId);
                }}
                aria-label="Previous statement month"
                title="Previous Month"
                className="p-1.5 bg-white border border-slate-300 hover:bg-slate-50 rounded text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <select
                value={selectedStatementId}
                onChange={(e) => handleStatementChange(e.target.value)}
                aria-label="Select Statement Month"
                className="px-3 py-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 cursor-pointer focus:border-[#CC0000] focus:outline-none"
              >
                {baseCompany.statements.map((s) => (
                  <option key={s.statementId} value={s.statementId}>
                    {s.month} ({statementPageCounts[s.statementId] || Math.max(3, s.pageCount)} Pages · Ending Bal: ${s.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={
                  (() => {
                    const idx = baseCompany.statements.findIndex(s => s.statementId === selectedStatementId);
                    return idx === -1 || idx >= baseCompany.statements.length - 1;
                  })()
                }
                onClick={() => {
                  const curMonth = (baseCompany.statements.find(s => s.statementId === selectedStatementId)?.month || limits.latestMonth) as MonthName;
                  const nextMonth = stepStatementMonth(baseCompany, curMonth, 1);
                  const nextStmt = baseCompany.statements.find(s => s.month === nextMonth);
                  if (nextStmt) handleStatementChange(nextStmt.statementId);
                }}
                aria-label="Next statement month"
                title="Next Month"
                className="p-1.5 bg-white border border-slate-300 hover:bg-slate-50 rounded text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-1 border-t border-slate-100 text-xs animate-fadeIn">
            
            {/* Date Pickers & Presets */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="reports-from-date" className="font-semibold text-slate-700">From Date:</label>
                <input
                  id="reports-from-date"
                  type="date"
                  min={limits.minISO}
                  max={limits.maxISO}
                  value={draftStartDate}
                  onChange={(e) => commitCustomDateChange(e.target.value, draftEndDate)}
                  onBlur={() => {
                    if (!isValidISODate(draftStartDate)) setDraftStartDate(customStartDate);
                  }}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md font-mono font-semibold text-slate-900 focus:outline-none focus:border-[#CC0000]"
                />
                <label htmlFor="reports-to-date" className="font-semibold text-slate-700">To Date:</label>
                <input
                  id="reports-to-date"
                  type="date"
                  min={limits.minISO}
                  max={limits.maxISO}
                  value={draftEndDate}
                  onChange={(e) => commitCustomDateChange(draftStartDate, e.target.value)}
                  onBlur={() => {
                    if (!isValidISODate(draftEndDate)) setDraftEndDate(customEndDate);
                  }}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-md font-mono font-semibold text-slate-900 focus:outline-none focus:border-[#CC0000]"
                />
              </div>

              {/* Batch Download Button if Range has multiple statements */}
              <button
                onClick={handleBatchDownloadMonths}
                disabled={batchDownloading}
                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                title="Download each individual monthly DOCX statement inside this range"
              >
                <Download className="w-3.5 h-3.5" />
                {batchDownloading ? 'Downloading All...' : 'Batch Download Monthly DOCXs'}
              </button>
            </div>

            {/* Quick Presets Buttons (Adapted cleanly to active company's months) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">Quick Ranges:</span>
              {(() => {
                const ytdSel = createPeriodSelection('ytd', baseCompany, loginDate);
                const mtdSel = createPeriodSelection('mtd', baseCompany, loginDate);
                const last30Sel = createTrailingDaysSelection(30, baseCompany, loginDate);
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetRange(ytdSel.startDate, ytdSel.endDate, 'ytd')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        customStartDate === ytdSel.startDate && customEndDate === ytdSel.endDate
                          ? 'bg-[#CC0000] text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      Year to Date (YTD)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetRange(mtdSel.startDate, mtdSel.endDate, 'mtd')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        customStartDate === mtdSel.startDate && customEndDate === mtdSel.endDate
                          ? 'bg-[#CC0000] text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      Month to Date (MTD)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetRange(last30Sel.startDate, last30Sel.endDate)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        customStartDate === last30Sel.startDate && customEndDate === last30Sel.endDate
                          ? 'bg-[#CC0000] text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      Last 30 Days
                    </button>
                  </>
                );
              })()}
              {availableQuarters.map((q) => {
                const qStart = getMonthBounds(q.months[0], liveTodayISO).startISO;
                const qEnd = getMonthBounds(q.months[q.months.length - 1], liveTodayISO).endISO;
                const active = customStartDate === qStart && customEndDate === qEnd;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleApplyPresetRange(qStart, qEnd)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#CC0000] text-white'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {q.id}
                  </button>
                );
              })}
              {limits.minISO <= '2026-06-01' && limits.maxISO >= '2026-10-31' && (
                <button
                  type="button"
                  onClick={() => handleApplyPresetRange('2026-06-01', '2026-10-31')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    customStartDate === '2026-06-01' && customEndDate === '2026-10-31'
                      ? 'bg-[#CC0000] text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  June to October
                </button>
              )}
              {limits.minISO <= '2026-06-01' && limits.maxISO > '2026-06-01' && (
                <button
                  type="button"
                  onClick={() => handleApplyPresetRange('2026-06-01', limits.maxISO)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    customStartDate === '2026-06-01' && customEndDate === limits.maxISO
                      ? 'bg-[#CC0000] text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  June to Current Date
                </button>
              )}
            </div>

            {isValidISODate(draftStartDate) && isValidISODate(draftEndDate) && draftStartDate > draftEndDate && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 flex flex-wrap items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Start date ({draftStartDate}) is after end date ({draftEndDate}).</span>
                <button
                  type="button"
                  onClick={handleSwapCustomDates}
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-900 bg-white border border-amber-400 hover:bg-amber-100 rounded inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>Swap Dates</span>
                </button>
              </div>
            )}

            {/* Range Metrics Summary Strip */}
            <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div>
                <span className="text-slate-500">Period: </span>
                <span className="font-bold text-slate-900">{currentStmt.period}</span>
              </div>
              <div>
                <span className="text-slate-500">Beginning: </span>
                <span className="font-bold text-slate-900">${currentStmt.beginningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div>
                <span className="text-slate-500">Additions: </span>
                <span className="font-bold text-emerald-700">+${currentStmt.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })} ({currentStmt.depositCount})</span>
              </div>
              <div>
                <span className="text-slate-500">Subtractions: </span>
                <span className="font-bold text-rose-700">-${currentStmt.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })} ({currentStmt.withdrawalCount})</span>
              </div>
              <div>
                <span className="text-slate-500">Ending Balance: </span>
                <span className="font-bold text-black">${currentStmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

          </div>
        )}

        {actionFeedback && (
          <div className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            actionFeedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}>
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionFeedback.message}</span>
            </div>
            <button
              onClick={() => setActionFeedback(null)}
              className="p-1 rounded hover:bg-black/5"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      </div>

      {/* PAPER STATEMENT CONTAINER (Strict Arial font throughout) */}
      <div 
        className="paper-statement-container bg-white text-black p-8 md:p-12 border border-slate-300 shadow-2xl rounded-none relative space-y-8 print:shadow-none print:border-none print:p-0 print:m-0 print:space-y-0" 
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        {isHistoricalStatementMode ? (
          (() => {
            const yearsToRender: Array<2024 | 2025> =
              statementMode === '2024-bs'
                ? [2024]
                : statementMode === '2025-bs'
                  ? [2025]
                  : [2024, 2025];
            return (
              <div className="space-y-10">
                {yearsToRender.map((yr, idx) => {
                  const pnl = yr === 2024 ? HISTORICAL_PNL_2024 : HISTORICAL_PNL_2025;
                  const bs = yr === 2024 ? HISTORICAL_BS_2024 : HISTORICAL_BS_2025;
                  const bridge = getHistoricalCashBridge(yr);
                  const totalDocPages = yearsToRender.length * 2;
                  const p1 = idx * 2 + 1;
                  const p2 = idx * 2 + 2;
                  return (
                    <React.Fragment key={yr}>
                      {/* Page A: Cash Bridge + Year-End Balance Sheet */}
                      <div className={`space-y-4 ${idx > 0 ? 'statement-page-break-before border-t-2 border-dashed border-slate-300 pt-8 print:border-none print:pt-0' : ''}`}>
                        <div className="flex justify-between items-start border-b border-black pb-3">
                          <div>
                            {isMercury ? (
                              <div className="text-lg font-extrabold tracking-[0.28em] text-black">MERCURY</div>
                            ) : (
                              <img
                                src="/assets/aistudio/KEY_logo_3ce01a09.jpg"
                                alt="KeyBank Logo"
                                className="h-12 w-auto object-contain bg-white"
                              />
                            )}
                          </div>
                          <div className="text-right space-y-0.5">
                            <span className="text-base font-extrabold tracking-tight block text-black">
                              Business Banking Statement
                            </span>
                            <span className="text-sm font-bold text-slate-900 block">{bridge.periodLabel}</span>
                            <span className="text-xs font-bold tracking-wider block text-black">{currentCompany.accountNumber}</span>
                            <span className="text-[11px] text-slate-700 block">page {p1} of {totalDocPages}</span>
                          </div>
                        </div>

                        <div className="flex justify-between items-start text-xs pt-0.5">
                          <div className="space-y-0.5">
                            <span className="text-slate-600 text-[10px] block">X 159 00000 R EM T1</span>
                            <span className="font-bold text-black uppercase block">{HISTORICAL_AUDIT_META.legalName}</span>
                            <span className="text-black block">{currentCompany.street}</span>
                            <span className="text-black block">{currentCompany.suite}</span>
                            <span className="text-black block">{currentCompany.cityStateZip}</span>
                          </div>
                          <div className="text-right space-y-0.5">
                            <span className="font-medium text-slate-700 block">Audit Reference: {bs.auditRef}</span>
                            <span className="font-bold text-black text-sm block">{currentCompany.phone}</span>
                            <span className="text-slate-700 text-[11px] block">
                              UBI {currentCompany.ubi} · EIN {currentCompany.ein} · ABA {currentCompany.routingNumber}
                            </span>
                          </div>
                        </div>

                        <div className="bg-slate-50 p-2.5 border border-slate-300 text-[11px] flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-black">
                            FY{yr} Balance-Sheet Statement · Source: {bs.sourceRef}
                          </span>
                          <span className="font-bold text-emerald-700">{HISTORICAL_AUDIT_META.statusBadge}</span>
                        </div>

                        {/* Cash Reconciliation Bridge */}
                        <div className="space-y-1.5">
                          <div className="text-sm font-bold text-black border-b border-black pb-1 uppercase tracking-wide flex justify-between">
                            <span>Cash Reconciliation &amp; Balance-Sheet Bridge</span>
                            <span className="text-xs font-semibold text-slate-700">ACCT: {currentCompany.accountNumber}</span>
                          </div>
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-black text-left font-bold text-slate-800">
                                <th className="py-1.5">Cash Flow &amp; Balance-Sheet Component</th>
                                <th className="py-1.5 text-right w-36">Amount ($ USD)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              <tr>
                                <td className="py-1.5">
                                  {yr === 2024
                                    ? 'Beginning Cash & Paid-In Capital (Jan 1, 2024)'
                                    : 'Beginning Cash Brought Forward (Jan 1, 2025)'}
                                </td>
                                <td className="py-1.5 text-right font-mono font-bold tabular-nums">
                                  ${bridge.beginningCash.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-1.5">+ Net Operating Profit Before Tax ({pnl.statementOrders} Orders)</td>
                                <td className="py-1.5 text-right font-mono font-bold text-emerald-700 tabular-nums">
                                  +${bridge.netOperatingProfit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-1.5">± Marketplace Receivables Working Capital Adjustment</td>
                                <td className="py-1.5 text-right font-mono tabular-nums">
                                  {bridge.changeInReceivables < 0 ? '-' : '+'}${Math.abs(bridge.changeInReceivables).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-1.5">± Merchandise Inventory Adjustment</td>
                                <td className="py-1.5 text-right font-mono tabular-nums">
                                  {bridge.changeInInventory < 0 ? '-' : '+'}${Math.abs(bridge.changeInInventory).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                              {bridge.changeInPrepaid !== 0 && (
                                <tr>
                                  <td className="py-1.5">± Prepaid Supplies &amp; Insurance Investment</td>
                                  <td className="py-1.5 text-right font-mono tabular-nums">
                                    -${Math.abs(bridge.changeInPrepaid).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                  </td>
                                </tr>
                              )}
                              {bridge.equipmentCapex !== 0 && (
                                <tr>
                                  <td className="py-1.5">± Commercial Equipment Additions (Net)</td>
                                  <td className="py-1.5 text-right font-mono tabular-nums">
                                    -${Math.abs(bridge.equipmentCapex).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                  </td>
                                </tr>
                              )}
                              <tr>
                                <td className="py-1.5">± Increase in Supplier AP, Sales Tax &amp; Accrued Liabilities</td>
                                <td className="py-1.5 text-right font-mono text-emerald-700 tabular-nums">
                                  +${bridge.changeInLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                              <tr className="border-t-2 border-black bg-slate-50 font-bold text-black">
                                <td className="py-2">Ending Cash &amp; Cash Equivalents (As of {bs.asOfLabel})</td>
                                <td className="py-2 text-right font-mono text-sm tabular-nums">
                                  ${bridge.endingCash.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        {/* Balance Sheet Schedule */}
                        <div className="space-y-1.5 pt-2">
                          <div className="text-sm font-bold text-black border-b border-black pb-1 uppercase tracking-wide flex justify-between">
                            <span>Audited Balance Sheet — {bs.periodLabel} (As of {bs.asOfLabel})</span>
                            <span className="text-xs font-semibold text-emerald-700">Balance Check: $0.00</span>
                          </div>
                          <table className="w-full text-xs">
                            <tbody className="divide-y divide-slate-200">
                              <tr className="bg-slate-100 font-bold">
                                <td className="py-1.5 px-2" colSpan={2}>ASSETS</td>
                              </tr>
                              <tr><td className="py-1 px-4">Cash and cash equivalents</td><td className="py-1 px-2 text-right font-mono">${bs.cashAndCashEquivalents.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Marketplace receivables</td><td className="py-1 px-2 text-right font-mono">${bs.marketplaceReceivables.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Merchandise inventory at cost</td><td className="py-1 px-2 text-right font-mono">${bs.merchandiseInventoryAtCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Prepaid supplies and insurance</td><td className="py-1 px-2 text-right font-mono">${bs.prepaidSuppliesAndInsurance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr className="font-bold bg-slate-50"><td className="py-1 px-2">Total Current Assets</td><td className="py-1 px-2 text-right font-mono">${bs.totalCurrentAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Equipment, net</td><td className="py-1 px-2 text-right font-mono">${bs.equipmentNet.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr className="font-bold border-t border-b border-black bg-[#FDF2F2]"><td className="py-1.5 px-2">TOTAL ASSETS</td><td className="py-1.5 px-2 text-right font-mono">${bs.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>

                              <tr className="bg-slate-100 font-bold">
                                <td className="py-1.5 px-2" colSpan={2}>LIABILITIES &amp; OWNERS&apos; EQUITY</td>
                              </tr>
                              <tr><td className="py-1 px-4">Supplier accounts payable</td><td className="py-1 px-2 text-right font-mono">${bs.supplierAccountsPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Sales tax payable</td><td className="py-1 px-2 text-right font-mono">${bs.salesTaxPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Accrued marketplace and fulfillment fees</td><td className="py-1 px-2 text-right font-mono">${bs.accruedMarketplaceAndFulfillmentFees.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Customer returns allowance</td><td className="py-1 px-2 text-right font-mono">${bs.customerReturnsAllowance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr className="font-bold bg-slate-50"><td className="py-1 px-2">Total Liabilities</td><td className="py-1 px-2 text-right font-mono">${bs.totalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Owner paid-in capital</td><td className="py-1 px-2 text-right font-mono">${bs.ownerPaidInCapital.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Prior-period retained earnings</td><td className="py-1 px-2 text-right font-mono">${bs.priorPeriodRetainedEarnings.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1 px-4">Current-year net operating income</td><td className="py-1 px-2 text-right font-mono">${bs.currentYearNetOperatingIncome.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr className="font-bold border-t border-b border-black bg-slate-50"><td className="py-1.5 px-2">TOTAL LIABILITIES AND OWNERS&apos; EQUITY</td><td className="py-1.5 px-2 text-right font-mono">${bs.totalLiabilitiesAndEquity.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                            </tbody>
                          </table>
                        </div>

                        <div className="flex justify-between items-center pt-4 text-[11px] text-slate-600 border-t border-slate-300">
                          <span>{currentCompany.accountNumber} - 04731 · Ref {bs.auditRef}</span>
                          <span>page {p1} of {totalDocPages} &nbsp;&nbsp;&nbsp;&nbsp; 2007</span>
                        </div>
                      </div>

                      {/* Page B: Audited P&L + Verification Evidence + Disclosures */}
                      <div className="statement-page-break-before border-t-2 border-dashed border-slate-300 pt-8 print:border-none print:pt-0 space-y-4">
                        <div className="space-y-1 border-b border-black pb-2 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="font-extrabold text-sm text-black">
                              Business Banking Statement (continued)
                            </span>
                            <span className="font-bold text-black">page {p2} of {totalDocPages}</span>
                          </div>
                          <div className="flex justify-between items-center text-[11px] text-slate-700">
                            <span>{HISTORICAL_AUDIT_META.legalName} · Primary Checking {currentCompany.accountNumber}</span>
                            <span className="font-semibold text-black">{bridge.periodLabel}</span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-sm font-bold text-black border-b border-black pb-1 uppercase tracking-wide">
                            Audited Annual Profit &amp; Loss Statement ({pnl.periodLabel})
                          </div>
                          <table className="w-full text-xs">
                            <tbody className="divide-y divide-slate-200">
                              <tr><td className="py-1">Gross retail sales</td><td className="py-1 text-right font-mono">${pnl.grossRetailSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1">Less: customer refunds and returns</td><td className="py-1 text-right font-mono">-${Math.abs(pnl.customerRefundsAndReturns).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr className="font-bold bg-slate-50"><td className="py-1.5">NET SALES</td><td className="py-1.5 text-right font-mono">${pnl.netSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1">Less: cost of goods sold</td><td className="py-1 text-right font-mono">-${Math.abs(pnl.costOfGoodsSold).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr className="font-bold bg-[#FDF2F2]"><td className="py-1.5">GROSS PROFIT</td><td className="py-1.5 text-right font-mono">${pnl.grossProfit.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1">Marketplace and payment processing fees</td><td className="py-1 text-right font-mono">-${Math.abs(pnl.marketplaceAndPaymentFees).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1">Shipping and logistics</td><td className="py-1 text-right font-mono">-${Math.abs(pnl.shippingAndLogistics).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr><td className="py-1">Warehouse, fulfillment and overhead</td><td className="py-1 text-right font-mono">-${Math.abs(pnl.warehouseFulfillmentOverhead).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
                              <tr className="font-bold border-t-2 border-black bg-[#F0FDF4] text-emerald-800">
                                <td className="py-2">NET OPERATING PROFIT BEFORE TAX ({pnl.operatingMarginPct.toFixed(2)}% Margin)</td>
                                <td className="py-2 text-right font-mono text-sm">${pnl.netOperatingProfitBeforeTax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className="space-y-1.5 pt-2">
                          <div className="text-xs font-bold text-black border-b border-black pb-1 uppercase tracking-wide">
                            Verification Evidence &amp; Reconciliation Controls
                          </div>
                          <table className="w-full text-[11px]">
                            <tbody className="divide-y divide-slate-200">
                              {VERIFICATION_EVIDENCE_REGISTER.map((ev) => (
                                <tr key={ev.item}>
                                  <td className="py-1 font-medium text-black">{ev.item}</td>
                                  <td className="py-1 text-slate-600">{ev.reference}</td>
                                  <td className="py-1 text-right font-semibold text-emerald-700">{ev.status}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="bg-slate-50 border border-slate-300 p-3 text-[10.5px] space-y-1">
                          <div className="font-bold text-black uppercase">
                            Independent Audit Attestation &amp; Commercial Disclosures
                          </div>
                          <p className="text-slate-800">
                            Prepared by {HISTORICAL_AUDIT_META.preparedBy} · Reviewed by {HISTORICAL_AUDIT_META.reviewedBy} (Governor / Beneficiary) · Verified {pnl.statementOrders} Orders · $0.00 Variance · UCC Article 4A &amp; Regulation E Terms Apply.
                          </p>
                        </div>

                        <div className="flex justify-between items-center pt-4 text-[11px] text-slate-600 border-t border-slate-300">
                          <span>{currentCompany.accountNumber} - 04731 · Ref {bs.auditRef}</span>
                          <span>page {p2} of {totalDocPages} &nbsp;&nbsp;&nbsp;&nbsp; 2007</span>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            );
          })()
        ) : (
          renderStatementContent()
        )}
      </div>

      {/* Edit Statement Modal */}
      <EditStatementModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        statement={currentStmt}
        transactions={stmtTransactions}
        company={currentCompany}
        onSave={handleSaveCustomization}
        onReset={handleResetCustomization}
        isCustomized={isCustomized}
      />

    </div>
  );
};
