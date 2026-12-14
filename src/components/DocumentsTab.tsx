import React, { useState, useMemo } from 'react';
import {
  FileText,
  Download,
  Eye,
  FileSpreadsheet,
  Building2,
  ShieldCheck,
  X,
  Printer,
  FolderOpen,
  BadgeCheck,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { getCompany, CompanyId, CompanyProfile, StatementSummary } from '../data/statementsData';
import { generateStatementDocx } from '../utils/docxExport';
import { PeriodDateFilterBar } from './PeriodDateFilterBar';
import {
  FiscalYearView,
  PeriodSelection,
  createPeriodSelection,
  getYearPeriodSummary,
  resolvePeriodForCompany,
} from '../utils/dateRangeUtils';
import { formatISODate } from '../utils/dateUtils';
import { exportBankVerificationLetterDocx } from '../utils/bankVerificationDocx';
import {
  computeProfitAndLoss,
  computeBalanceSheet,
  exportProfitAndLossExcel,
  exportBalanceSheetExcel,
  exportFullFinancialWorkbookExcel,
  exportProfitAndLossDocx,
  exportBalanceSheetDocx,
  exportCorporateFilingDocx,
  exportTransactionLedgerDocx,
} from '../utils/financialStatementsExport';
import {
  HISTORICAL_AUDIT_META,
  HISTORICAL_BS_2024,
  HISTORICAL_BS_2025,
  HISTORICAL_PNL_2024,
  HISTORICAL_PNL_2025,
} from '../data/historicalFinancials2024_2025';
import {
  exportHistorical2024_2025Excel,
  exportHistorical2024_2025Docx,
} from '../utils/historicalFinancialsExport';
import {
  download2026StatementPdf,
  downloadHistoricalStatementPdf,
  HistoricalStatementMode,
} from '../utils/historicalPdfStatements';

interface DocumentsTabProps {
  selectedCompanyId?: CompanyId;
  onNavigateTab: (tab: string) => void;
  onOpenStatementForPdf?: (statementId: string) => void;
  periodSelection?: PeriodSelection;
  onChangePeriod?: (next: PeriodSelection) => void;
  fiscalYear?: FiscalYearView;
  onChangeFiscalYear?: (year: FiscalYearView) => void;
  loginDate?: Date;
}

interface ArchivedPdfDoc {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  isoMonth: string;
  reference: string;
  pdfPath: string;
  entityTag: string;
}

const CORPORATE_FILING_PDFS: Array<
  ArchivedPdfDoc & { docxType: 'wa-business-license' | 'wa-annual-report' }
> = [
  {
    id: 'wa-business-license',
    title: 'State of Washington Business License (2026)',
    subtitle: 'A1 RETAIL COMPANY, LLC · 1726 Boylston Ave Apt 401, Seattle, WA 98122 · Active Unemployment, Industrial & Tax Endorsements',
    date: 'Issued Oct 30, 2026',
    isoMonth: 'October 2026',
    reference: 'UBI: 605383793 · Business ID: 001 · Loc: 0001',
    pdfPath: '/assets/aistudio/BUSINESS_LICENSE_A1_RETAIL_LLC-2026_2fdb10de.pdf',
    entityTag: 'A1 Retail Company LLC',
    docxType: 'wa-business-license',
  },
  {
    id: 'wa-annual-report',
    title: 'WA Secretary of State — Amended Annual Report (2026)',
    subtitle: 'Principal Office: 909 1st Ave Ste 100, Seattle, WA 98104 · Registered Agent: Pacific Sole Trading Co. Trust · Governors: Richard Espinoza, Carissa Larrimore',
    date: 'Filed Nov 16, 2026 · Exp Jan 31, 2027',
    isoMonth: 'November 2026',
    reference: 'UBI: 605 383 793 · Work Order: 2026111600886273-1',
    pdfPath: '/assets/aistudio/0025157428_OnlineReport_-2026_2e6ebfc8.pdf',
    entityTag: 'A1 Retail Company LLC',
    docxType: 'wa-annual-report',
  },
];

const ARCHIVED_BANK_PDFS: ArchivedPdfDoc[] = [
  {
    id: 'kb-jan-2026',
    title: 'KeyBank Statement — January 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'Jan 31, 2026',
    isoMonth: 'January 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/09_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_January_2026_766e3a9c.pdf',
    entityTag: 'a1-retail',
  },
  {
    id: 'kb-feb-2026',
    title: 'KeyBank Statement — February 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'Feb 28, 2026',
    isoMonth: 'February 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/08_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_February_2026_d68ab6e3.pdf',
    entityTag: 'a1-retail',
  },
  {
    id: 'kb-mar-2026',
    title: 'KeyBank Statement — March 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'Mar 31, 2026',
    isoMonth: 'March 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/07_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_March_2026_23717fd7.pdf',
    entityTag: 'a1-retail',
  },
  {
    id: 'kb-apr-2026',
    title: 'KeyBank Statement — April 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'Apr 30, 2026',
    isoMonth: 'April 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/06_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_April_2026_36f3d2ae.pdf',
    entityTag: 'a1-retail',
  },
  {
    id: 'kb-may-2026',
    title: 'KeyBank Statement — May 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'May 31, 2026',
    isoMonth: 'May 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/05_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_May_2026_084a7127.pdf',
    entityTag: 'a1-retail',
  },
  {
    id: 'kb-jun-2026',
    title: 'KeyBank Statement — June 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'Jun 30, 2026',
    isoMonth: 'June 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/04_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_June_2026_e34b00ff.pdf',
    entityTag: 'a1-retail',
  },
  {
    id: 'kb-jul-2026',
    title: 'KeyBank Statement — July 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'Jul 31, 2026',
    isoMonth: 'July 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/03_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_July_2026_eda89193.pdf',
    entityTag: 'a1-retail',
  },
  {
    id: 'kb-aug-2026',
    title: 'KeyBank Statement — August 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'Aug 31, 2026',
    isoMonth: 'August 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/02_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_August_2026_21d17112.pdf',
    entityTag: 'a1-retail',
  },
  {
    id: 'kb-sep-2026',
    title: 'KeyBank Statement — September 2026 (Archived PDF)',
    subtitle: 'Official Business Checking Statement PDF · A1 Retail Company LLC',
    date: 'Sep 30, 2026',
    isoMonth: 'September 2026',
    reference: 'Acct 478629502384',
    pdfPath: '/assets/aistudio/01_KeyBank_Statement_A1_RETAIL_COMPANY_LLC_September_2026_c5ea8290.pdf',
    entityTag: 'a1-retail',
  },
];

export const DocumentsTab: React.FC<DocumentsTabProps> = ({
  selectedCompanyId = 'a1-retail',
  onNavigateTab,
  onOpenStatementForPdf,
  periodSelection,
  onChangePeriod,
  fiscalYear,
  onChangeFiscalYear,
  loginDate,
}) => {
  const currentCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const isA1Retail = selectedCompanyId === 'a1-retail';
  const [localFiscalYear, setLocalFiscalYear] = useState<FiscalYearView>('2026');
  const effectiveFiscalYear: FiscalYearView = !isA1Retail
    ? '2026'
    : fiscalYear || localFiscalYear;
  const handleFiscalYearChange = (yr: FiscalYearView) => {
    setLocalFiscalYear(yr);
    if (onChangeFiscalYear) onChangeFiscalYear(yr);
  };

  const [localPeriod, setLocalPeriod] = useState<PeriodSelection>(() =>
    createPeriodSelection('ytd', currentCompany, loginDate)
  );
  const activePeriod = periodSelection || localPeriod;
  const handlePeriodChange = onChangePeriod || setLocalPeriod;

  const [previewDoc, setPreviewDoc] = useState<ArchivedPdfDoc | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [showAllMonthsInTable, setShowAllMonthsInTable] = useState<boolean>(false);

  const resolved = useMemo(
    () => resolvePeriodForCompany(currentCompany, activePeriod, loginDate),
    [currentCompany, activePeriod, loginDate]
  );

  const pnl = useMemo(
    () => computeProfitAndLoss(currentCompany, activePeriod, loginDate),
    [currentCompany, activePeriod, loginDate]
  );

  const bsTargetArg = resolved.mode === 'single-month' ? resolved.asOfMonth : resolved.endDate;
  const bs = useMemo(
    () => computeBalanceSheet(currentCompany, bsTargetArg, loginDate),
    [currentCompany, bsTargetArg, loginDate]
  );

  const matchingMonthNames = useMemo(
    () => new Set(resolved.matchingStatements.map((s) => s.month)),
    [resolved.matchingStatements]
  );

  const displayedStatements = useMemo(() => {
    const list = showAllMonthsInTable
      ? currentCompany.statements
      : resolved.matchingStatements.length > 0
        ? resolved.matchingStatements
        : currentCompany.statements;
    return [...list];
  }, [showAllMonthsInTable, currentCompany.statements, resolved.matchingStatements]);

  const handleStatementDocx = async (stmt: StatementSummary) => {
    setBusyDocId(stmt.statementId);
    try {
      await generateStatementDocx(stmt, currentCompany.transactions, currentCompany);
    } finally {
      setBusyDocId(null);
    }
  };

  const handleFilingDocx = async (type: 'wa-business-license' | 'wa-annual-report') => {
    setBusyDocId(type);
    try {
      await exportCorporateFilingDocx(type);
    } finally {
      setBusyDocId(null);
    }
  };

  const handleLedgerExcel = () => {
    const wb = XLSX.utils.book_new();
    const aoa: (string | number)[][] = [
      [`${currentCompany.holder} — Transaction Ledger (${resolved.label})`],
      [`Opening Balance: $${resolved.openingBalance.toFixed(2)} | Ending Balance: $${resolved.endingBalance.toFixed(2)}`],
      [],
      ['Date', 'Statement Month', 'Type', 'Category', 'Description', 'Trace Number', 'Signed Amount ($)'],
      ...resolved.transactions.map((t) => [
        t.date,
        t.month,
        t.type.toUpperCase(),
        t.category,
        t.description,
        t.trace,
        t.type === 'deposit' ? t.amount : -t.amount,
      ]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 13 }, { wch: 16 }, { wch: 12 }, { wch: 22 }, { wch: 58 }, { wch: 24 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Transaction Ledger');
    XLSX.writeFile(wb, `${currentCompany.shortName.replace(/[^a-zA-Z0-9]+/g, '_')}_Ledger_${resolved.shortTag}.xlsx`);
  };

  const handleVerificationLetterDocx = async (letterType: 'good-standing' | 'cash-flow' | 'ach-wire') => {
    setBusyDocId(`vod-${letterType}`);
    try {
      const issueDateISO = formatISODate(loginDate || new Date());
      const verificationRef = `VOD-KEY-${currentCompany.accountNumber.slice(-4)}-${resolved.endDate.replace(/-/g, '')}`;
      await exportBankVerificationLetterDocx(currentCompany, resolved, {
        letterType,
        recipient: 'To Whom It May Concern',
        attention: 'Commercial Underwriting & Treasury Verification',
        purpose: 'Account Verification, Good Standing & Deposit Confirmation',
        maskAccountNumber: false,
        includeReconciliationTable: true,
        includeHistoricalTrackRecord: selectedCompanyId === 'a1-retail',
        issueDateISO,
        verificationRef,
      });
    } finally {
      setBusyDocId(null);
    }
  };

  const handleHistoricalPdfDownload = async (mode: HistoricalStatementMode) => {
    setBusyDocId(`hist-pdf-${mode}`);
    try {
      await downloadHistoricalStatementPdf(currentCompany, mode);
    } finally {
      setBusyDocId(null);
    }
  };

  const handle2026PdfDownload = async () => {
    setBusyDocId('live-pdf-2026');
    try {
      await download2026StatementPdf(currentCompany, activePeriod, loginDate);
    } finally {
      setBusyDocId(null);
    }
  };

  const y2026Summary = getYearPeriodSummary('2026', currentCompany, loginDate);

  const visibleBankPdfs = useMemo(() => {
    const entityList = ARCHIVED_BANK_PDFS.filter((d) => d.entityTag === 'a1-retail');
    if (showAllMonthsInTable) return entityList;
    const filtered = entityList.filter((d) => matchingMonthNames.has(d.isoMonth as any));
    return filtered.length > 0 ? filtered : entityList;
  }, [showAllMonthsInTable, matchingMonthNames]);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-white p-6 border border-[#D8D8D8] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#CC0000] tracking-tight flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-[#CC0000] shrink-0" />
            <span>Documents Vault, Verification Letters &amp; Filings</span>
          </h1>
          <p className="text-xs text-[#666666] mt-1 font-mono tabular-nums">
            {currentCompany.holder} · Period: {resolved.label} · PDFs, Word (.docx), and Excel (.xlsx)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => exportFullFinancialWorkbookExcel(currentCompany, pnl, bs, resolved.shortTag)}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Download Full Excel Package (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('verification-letters')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <BadgeCheck className="w-3.5 h-3.5" />
            <span>Bank Verification Letters</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('voided-check')}
            className="px-4 py-2 text-xs font-medium text-[#4A4A4A] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded transition-colors whitespace-nowrap cursor-pointer"
          >
            Business Voided Check
          </button>
        </div>
      </div>

      {/* Global Period & Date Range Filter Bar (Year + YTD / MTD / Adjust Month / Month Range / Pick Date Range) */}
      <PeriodDateFilterBar
        company={currentCompany}
        selection={activePeriod}
        onChange={handlePeriodChange}
        loginDate={loginDate}
        fiscalYear={effectiveFiscalYear}
        onChangeFiscalYear={handleFiscalYearChange}
        supportsHistoricalYears={isA1Retail}
      />

      {/* Section 1: Financial Accounting & Banking Verification Packets */}
      {effectiveFiscalYear !== '2026' && isA1Retail ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-2">
            <h2 className="text-base font-bold text-[#222222]">
              Audited Financial Reports &amp; Balance-Sheet Statements ({effectiveFiscalYear === '2024-2025' ? 'FY2024 & FY2025' : `FY${effectiveFiscalYear}`})
            </h2>
            <span className="text-xs font-mono text-[#15803D] font-semibold tabular-nums">
              Audited &amp; Reconciled ($0.00 Variance)
            </span>
          </div>

          <div className="bg-white border border-[#D8D8D8] divide-y divide-[#EFEFEF]">
            {(effectiveFiscalYear === '2024' || effectiveFiscalYear === '2024-2025') && (
              <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-[#222222]">
                    FY2024 Official Balance-Sheet PDF Statement &amp; Audited Financials
                  </div>
                  <div className="text-xs text-[#666666] font-mono tabular-nums mt-0.5">
                    Net Sales: ${HISTORICAL_PNL_2024.netSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Net Profit: ${HISTORICAL_PNL_2024.netOperatingProfitBeforeTax.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Total Assets: ${HISTORICAL_BS_2024.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleHistoricalPdfDownload('2024')}
                    disabled={busyDocId === 'hist-pdf-2024'}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{busyDocId === 'hist-pdf-2024' ? 'Building...' : '2024 Statement (PDF)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportHistorical2024_2025Excel(currentCompany)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('balance-sheet')}
                    className="px-3 py-1.5 text-xs font-medium text-[#4A4A4A] bg-white border border-[#CCCCCC] hover:border-[#CC0000] hover:text-[#CC0000] rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Balance Sheet</span>
                  </button>
                </div>
              </div>
            )}

            {(effectiveFiscalYear === '2025' || effectiveFiscalYear === '2024-2025') && (
              <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-[#222222]">
                    FY2025 Official Balance-Sheet PDF Statement &amp; Audited Financials
                  </div>
                  <div className="text-xs text-[#666666] font-mono tabular-nums mt-0.5">
                    Net Sales: ${HISTORICAL_PNL_2025.netSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Net Profit: ${HISTORICAL_PNL_2025.netOperatingProfitBeforeTax.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Total Assets: ${HISTORICAL_BS_2025.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleHistoricalPdfDownload('2025')}
                    disabled={busyDocId === 'hist-pdf-2025'}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{busyDocId === 'hist-pdf-2025' ? 'Building...' : '2025 Statement (PDF)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportHistorical2024_2025Excel(currentCompany)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('reports')}
                    className="px-3 py-1.5 text-xs font-medium text-[#4A4A4A] bg-white border border-[#CCCCCC] hover:border-[#CC0000] hover:text-[#CC0000] rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Open in Statements</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-2">
          <h2 className="text-base font-bold text-[#222222]">
            Period Reports, Ledgers &amp; Banking Verification Letters ({resolved.startDate} to {resolved.endDate})
          </h2>
          <span className="text-xs font-mono text-[#666666] tabular-nums">
            Synced with active period filter
          </span>
        </div>

        <div className="bg-white border border-[#D8D8D8] divide-y divide-[#EFEFEF]">
          {/* Profit & Loss */}
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[#222222]">
                Profit &amp; Loss Statement ({pnl.periodLabel}) — {currentCompany.shortName}
              </div>
              <div className="text-xs text-[#666666] font-mono tabular-nums mt-0.5">
                Revenue: ${pnl.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Net Operating Income: ${pnl.netIncome.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => exportProfitAndLossExcel(currentCompany, pnl, resolved.shortTag)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setBusyDocId('pnl-docx');
                  try {
                    await exportProfitAndLossDocx(currentCompany, pnl);
                  } finally {
                    setBusyDocId(null);
                  }
                }}
                disabled={busyDocId === 'pnl-docx'}
                className="px-3 py-1.5 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('profit-loss')}
                className="px-3 py-1.5 text-xs font-medium text-[#4A4A4A] bg-white border border-[#CCCCCC] hover:border-[#CC0000] hover:text-[#CC0000] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Open / Print PDF</span>
              </button>
            </div>
          </div>

          {/* Balance Sheet */}
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[#222222]">
                Balance Sheet ({bs.periodRangeLabel} · As of {bs.asOfPeriod}) — {currentCompany.shortName}
              </div>
              <div className="text-xs text-[#666666] font-mono tabular-nums mt-0.5">
                Total Assets: ${bs.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Total Liabilities &amp; Equity: ${bs.totalLiabilitiesAndEquity.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => exportBalanceSheetExcel(currentCompany, bs)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setBusyDocId('bs-docx');
                  try {
                    await exportBalanceSheetDocx(currentCompany, bs);
                  } finally {
                    setBusyDocId(null);
                  }
                }}
                disabled={busyDocId === 'bs-docx'}
                className="px-3 py-1.5 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={handle2026PdfDownload}
                disabled={busyDocId === 'live-pdf-2026'}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{busyDocId === 'live-pdf-2026' ? 'Building...' : '2026 PDF Statement'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('balance-sheet')}
                className="px-3 py-1.5 text-xs font-medium text-[#4A4A4A] bg-white border border-[#CCCCCC] hover:border-[#CC0000] hover:text-[#CC0000] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Open / Print PDF</span>
              </button>
            </div>
          </div>

          {/* Period Transaction Ledger */}
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[#222222]">
                Transaction Ledger ({resolved.transactions.length} Entries · {resolved.startDate} to {resolved.endDate})
              </div>
              <div className="text-xs text-[#666666] font-mono tabular-nums mt-0.5">
                Deposits: +${resolved.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Withdrawals: -${resolved.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })} · End: ${resolved.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleLedgerExcel}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setBusyDocId('ledger-docx');
                  try {
                    await exportTransactionLedgerDocx(
                      currentCompany,
                      resolved.transactions,
                      resolved.label,
                      resolved.openingBalance,
                      resolved.endingBalance,
                      resolved.shortTag
                    );
                  } finally {
                    setBusyDocId(null);
                  }
                }}
                disabled={busyDocId === 'ledger-docx'}
                className="px-3 py-1.5 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('transactions')}
                className="px-3 py-1.5 text-xs font-medium text-[#4A4A4A] bg-white border border-[#CCCCCC] hover:border-[#CC0000] hover:text-[#CC0000] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Open / Print PDF</span>
              </button>
            </div>
          </div>

          {/* Official Banking Verification Letter */}
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FDF8F8]">
            <div>
              <div className="text-sm font-bold text-[#222222] flex items-center gap-2">
                <BadgeCheck className="w-4 h-4 text-[#CC0000]" />
                <span>Official Bank Verification Letter (Good Standing / Cash Flow / ACH &amp; Wire)</span>
              </div>
              <div className="text-xs text-[#666666] font-mono tabular-nums mt-0.5">
                Verified Balance: ${resolved.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Avg Daily Balance: ${resolved.averageDailyBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleVerificationLetterDocx('good-standing')}
                disabled={busyDocId === 'vod-good-standing'}
                className="px-3 py-1.5 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Good Standing (.docx)</span>
              </button>
              <button
                type="button"
                onClick={() => handleVerificationLetterDocx('cash-flow')}
                disabled={busyDocId === 'vod-cash-flow'}
                className="px-3 py-1.5 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Cash Flow VOD (.docx)</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('verification-letters')}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Customize &amp; Print PDF</span>
              </button>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Section 2: State of Washington Corporate Filings (Attached Official PDFs + Word Exports) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#CC0000]" />
            <h2 className="text-base font-bold text-[#222222]">
              Official Corporate Registration &amp; Business License Documents
            </h2>
          </div>
          <span className="text-xs font-mono text-[#666666] tabular-nums">
            A1 RETAIL COMPANY, LLC · UBI 605383793
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {CORPORATE_FILING_PDFS.map((doc) => (
            <div
              key={doc.id}
              className="bg-white border border-[#D8D8D8] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#CC0000]">
                      Washington State Official Filing
                    </div>
                    <h3 className="text-base font-bold text-[#222222] mt-0.5">{doc.title}</h3>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0" />
                </div>
                <p className="text-xs text-[#4A4A4A] leading-relaxed">{doc.subtitle}</p>
                <div className="text-[11px] font-mono text-[#666666] tabular-nums pt-1">
                  {doc.reference} · {doc.date}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFEFEF] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="px-3.5 py-2 text-xs font-medium text-[#222222] bg-[#F7F8F9] border border-[#CCCCCC] hover:border-[#222222] rounded transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview PDF</span>
                </button>
                <a
                  href={doc.pdfPath}
                  download
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded transition-colors flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleFilingDocx(doc.docxType)}
                  disabled={busyDocId === doc.docxType}
                  className="px-3.5 py-2 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{busyDocId === doc.docxType ? 'Creating...' : 'Word (.docx)'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Independently Audited FY2024–FY2025 Financial Statements Packet */}
        <div className="bg-white border border-[#D8D8D8] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
              {HISTORICAL_AUDIT_META.statusBadge}
            </div>
            <h3 className="text-base font-bold text-[#222222]">
              FY2024–FY2025 Audited Balance Sheets &amp; Profit &amp; Loss Packet (33-Page Archive + Clean Reconciled Exports)
            </h3>
            <p className="text-xs text-[#4A4A4A] leading-relaxed">
              {HISTORICAL_AUDIT_META.entityDisplayName} · FY2024 Net Sales ${HISTORICAL_PNL_2024.netSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} (Net Profit ${HISTORICAL_PNL_2024.netOperatingProfitBeforeTax.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Assets ${HISTORICAL_BS_2024.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}) &amp; FY2025 Net Sales ${HISTORICAL_PNL_2025.netSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} (Net Profit ${HISTORICAL_PNL_2025.netOperatingProfitBeforeTax.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Assets ${HISTORICAL_BS_2025.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}).
            </p>
            <div className="text-[11px] font-mono text-[#666666] tabular-nums">
              Prepared by {HISTORICAL_AUDIT_META.preparedBy} · Reviewed by {HISTORICAL_AUDIT_META.reviewedBy} · Refs {HISTORICAL_PNL_2024.auditRef}, {HISTORICAL_PNL_2025.auditRef}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleHistoricalPdfDownload('2024')}
              disabled={busyDocId === 'hist-pdf-2024'}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busyDocId === 'hist-pdf-2024' ? 'Building...' : '2024 PDF (Jan 01 – Dec 31)'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleHistoricalPdfDownload('2025')}
              disabled={busyDocId === 'hist-pdf-2025'}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busyDocId === 'hist-pdf-2025' ? 'Building...' : '2025 PDF (Jan 01 – Dec 31)'}</span>
            </button>
            <button
              type="button"
              onClick={handle2026PdfDownload}
              disabled={busyDocId === 'live-pdf-2026'}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#111111] hover:bg-[#333333] rounded transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busyDocId === 'live-pdf-2026' ? 'Building...' : `2026 PDF (${y2026Summary.shortRangeLabel})`}</span>
            </button>
            <button
              type="button"
              onClick={() => handleHistoricalPdfDownload('comparative')}
              disabled={busyDocId === 'hist-pdf-comparative'}
              className="px-3.5 py-2 text-xs font-semibold text-[#CC0000] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busyDocId === 'hist-pdf-comparative' ? 'Building...' : '2024–25 Comparative (PDF)'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setPreviewDoc({
                  id: 'audited-2024-2025-packet',
                  title: 'A1 Retail Company — FY2024–FY2025 Balance Sheets & Profit & Loss Packet',
                  subtitle: 'Independently Audited Comparative & Annual Financial Statements',
                  date: 'FY2024 & FY2025 (Dec 31, 2024 / Dec 31, 2025)',
                  isoMonth: 'December 2025',
                  reference: `Refs ${HISTORICAL_PNL_2024.auditRef} & ${HISTORICAL_PNL_2025.auditRef}`,
                  pdfPath: HISTORICAL_AUDIT_META.attachedPacketPath,
                  entityTag: 'a1-retail',
                })
              }
              className="px-3.5 py-2 text-xs font-medium text-[#222222] bg-[#F7F8F9] border border-[#CCCCCC] hover:border-[#222222] rounded transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Source PDF</span>
            </button>
            <button
              type="button"
              onClick={() => exportHistorical2024_2025Excel(currentCompany)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Clean Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                setBusyDocId('hist-docx');
                try {
                  await exportHistorical2024_2025Docx(currentCompany);
                } finally {
                  setBusyDocId(null);
                }
              }}
              disabled={busyDocId === 'hist-docx'}
              className="px-3.5 py-2 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{busyDocId === 'hist-docx' ? 'Creating...' : 'Clean Word (.docx)'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="px-3.5 py-2 text-xs font-medium text-[#4A4A4A] bg-white border border-[#CCCCCC] hover:border-[#CC0000] hover:text-[#CC0000] rounded transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Open in Statements</span>
            </button>
          </div>
        </div>
      </section>

      {/* Section 3: Generated Monthly Statements (Word .docx & Print PDF) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-2">
          <h2 className="text-base font-bold text-[#222222]">
            Monthly Account Statements — Word (.docx) &amp; Verified PDF ({displayedStatements.length} of {currentCompany.statements.length} Cycles)
          </h2>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowAllMonthsInTable((prev) => !prev)}
              className="text-xs font-medium text-[#4A4A4A] hover:text-[#CC0000] underline cursor-pointer"
            >
              {showAllMonthsInTable ? 'Filter to Selected Date Range' : 'Show All 12 Months'}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="text-xs font-semibold text-[#006B9E] hover:underline cursor-pointer"
            >
              Open Statement Center →
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#D8D8D8] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F8F9] text-[11px] font-bold uppercase tracking-wider text-[#555555] border-b border-[#CCCCCC]">
                <th className="py-3 px-4">Statement Period</th>
                <th className="py-3 px-4">Statement ID</th>
                <th className="py-3 px-4 text-right">Ending Balance</th>
                <th className="py-3 px-4 text-right">Downloads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF] text-xs">
              {displayedStatements.map((stmt) => (
                <tr key={stmt.statementId} className="hover:bg-[#FAFAFA]">
                  <td className="py-3 px-4 font-semibold text-[#222222] whitespace-nowrap">
                    {stmt.month}
                    <div className="text-[11px] font-normal text-[#666666]">{stmt.period}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[#555555] tabular-nums">{stmt.statementId}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-[#222222] tabular-nums">
                    ${stmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStatementDocx(stmt)}
                        disabled={busyDocId === stmt.statementId}
                        className="px-3 py-1.5 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{busyDocId === stmt.statementId ? 'Creating...' : 'Word (.docx)'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenStatementForPdf) {
                            onOpenStatementForPdf(stmt.statementId);
                          } else {
                            onNavigateTab('reports');
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-[#4A4A4A] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>View / Save PDF</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 4: Original Archived Bank Statement PDFs */}
      <section className="space-y-4">
        <div className="border-b border-[#E5E5E5] pb-2">
          <h2 className="text-base font-bold text-[#222222]">
            Archived Official Bank Statement PDF Files
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleBankPdfs.map((doc) => (
            <div key={doc.id} className="bg-white border border-[#D8D8D8] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#222222]">{doc.title}</div>
                <div className="text-[11px] text-[#666666] mt-0.5">{doc.subtitle}</div>
                <div className="text-[11px] font-mono text-[#555555] mt-1 tabular-nums">
                  {doc.reference} · {doc.date}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="px-3 py-1.5 text-xs font-medium text-[#222222] bg-[#F7F8F9] border border-[#CCCCCC] hover:border-[#222222] rounded flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View</span>
                </button>
                <a
                  href={doc.pdfPath}
                  download
                  className="px-3 py-1.5 text-xs font-semibold text-[#CC0000] bg-white border border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded flex items-center gap-1 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Inline PDF Viewer Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-5xl h-[88vh] flex flex-col border border-[#333333] shadow-2xl">
            <div className="px-5 py-3.5 bg-[#111111] text-white flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{previewDoc.title}</div>
                <div className="text-[11px] text-neutral-300 font-mono truncate">{previewDoc.reference}</div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <a
                  href={previewDoc.pdfPath}
                  download
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-neutral-300 hover:text-white cursor-pointer"
                  aria-label="Close document preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <iframe
              src={previewDoc.pdfPath}
              title={previewDoc.title}
              className="flex-1 w-full bg-[#F2F4F6]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
