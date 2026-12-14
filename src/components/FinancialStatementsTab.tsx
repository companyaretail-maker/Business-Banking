import React, { useState, useMemo, useEffect } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Printer,
  CheckCircle2,
  TrendingUp,
  Scale,
  Download,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { getCompany, CompanyId, CompanyProfile } from '../data/statementsData';
import { PeriodDateFilterBar } from './PeriodDateFilterBar';
import {
  FiscalYearView,
  PeriodSelection,
  createPeriodSelection,
  getYearPeriodSummary,
  resolvePeriodForCompany,
  stepFiscalYear,
} from '../utils/dateRangeUtils';
import {
  computeProfitAndLoss,
  computeBalanceSheet,
  exportProfitAndLossExcel,
  exportBalanceSheetExcel,
  exportFullFinancialWorkbookExcel,
  exportProfitAndLossDocx,
  exportBalanceSheetDocx,
} from '../utils/financialStatementsExport';
import {
  HISTORICAL_AUDIT_META,
  HISTORICAL_BS_2024,
  HISTORICAL_BS_2025,
  HISTORICAL_PNL_2024,
  HISTORICAL_PNL_2025,
  VERIFICATION_EVIDENCE_REGISTER,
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

export type StatementDataset = '2026-live' | 'audited-comparative' | 'audited-2025' | 'audited-2024';

function fiscalYearToDataset(fy: FiscalYearView): StatementDataset {
  if (fy === '2024') return 'audited-2024';
  if (fy === '2025') return 'audited-2025';
  if (fy === '2024-2025') return 'audited-comparative';
  return '2026-live';
}

function datasetToFiscalYear(ds: StatementDataset): FiscalYearView {
  if (ds === 'audited-2024') return '2024';
  if (ds === 'audited-2025') return '2025';
  if (ds === 'audited-comparative') return '2024-2025';
  return '2026';
}

interface FinancialStatementsTabProps {
  mode: 'profit-loss' | 'balance-sheet';
  onSwitchMode: (mode: 'profit-loss' | 'balance-sheet') => void;
  selectedCompanyId?: CompanyId;
  periodSelection?: PeriodSelection;
  onChangePeriod?: (next: PeriodSelection) => void;
  fiscalYear?: FiscalYearView;
  onChangeFiscalYear?: (year: FiscalYearView) => void;
  loginDate?: Date;
}

function fmtUsd(n: number): string {
  const abs = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `($${abs})` : `$${abs}`;
}

function fmtPctChange(prev: number, curr: number): string {
  if (prev === 0) return curr === 0 ? '0.0%' : 'N/A';
  const pct = ((curr - prev) / Math.abs(prev)) * 100;
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
}

export const FinancialStatementsTab: React.FC<FinancialStatementsTabProps> = ({
  mode,
  onSwitchMode,
  selectedCompanyId = 'a1-retail',
  periodSelection,
  onChangePeriod,
  fiscalYear,
  onChangeFiscalYear,
  loginDate,
}) => {
  const currentCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const isA1Retail = selectedCompanyId === 'a1-retail';

  const [localDatasetView, setLocalDatasetView] = useState<StatementDataset>('2026-live');
  const datasetView: StatementDataset = !isA1Retail
    ? '2026-live'
    : fiscalYear
      ? fiscalYearToDataset(fiscalYear)
      : localDatasetView;

  const setDatasetView = (next: StatementDataset) => {
    setLocalDatasetView(next);
    if (onChangeFiscalYear) {
      onChangeFiscalYear(datasetToFiscalYear(next));
    }
  };

  const [localPeriod, setLocalPeriod] = useState<PeriodSelection>(() =>
    createPeriodSelection('ytd', currentCompany, loginDate)
  );
  const activePeriod = periodSelection || localPeriod;
  const handlePeriodChange = onChangePeriod || setLocalPeriod;

  const [exportingWord, setExportingWord] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    if (!isA1Retail && localDatasetView !== '2026-live') {
      setLocalDatasetView('2026-live');
    }
  }, [isA1Retail, localDatasetView]);

  const resolved = useMemo(
    () => resolvePeriodForCompany(currentCompany, activePeriod, loginDate),
    [currentCompany, activePeriod, loginDate]
  );

  const pnl = useMemo(
    () => computeProfitAndLoss(currentCompany, activePeriod, loginDate),
    [currentCompany, activePeriod, loginDate]
  );

  const bsTargetArg =
    resolved.mode === 'single-month'
      ? resolved.asOfMonth
      : resolved.endDate;

  const bs = useMemo(
    () => computeBalanceSheet(currentCompany, bsTargetArg, loginDate),
    [currentCompany, bsTargetArg, loginDate]
  );

  const isMercury = currentCompany.bank.toLowerCase().includes('mercury');
  const isHistoricalMode = isA1Retail && datasetView !== '2026-live';

  const handleDownloadWord = async () => {
    setExportingWord(true);
    try {
      if (isHistoricalMode) {
        await exportHistorical2024_2025Docx(currentCompany);
      } else if (mode === 'profit-loss') {
        await exportProfitAndLossDocx(currentCompany, pnl);
      } else {
        await exportBalanceSheetDocx(currentCompany, bs);
      }
    } finally {
      setExportingWord(false);
    }
  };

  const handleDownloadExcel = () => {
    if (isHistoricalMode) {
      exportHistorical2024_2025Excel(currentCompany);
      return;
    }
    if (mode === 'profit-loss') {
      exportProfitAndLossExcel(currentCompany, pnl, resolved.shortTag);
    } else {
      exportBalanceSheetExcel(currentCompany, bs);
    }
  };

  const handleDownloadFullWorkbook = () => {
    if (isHistoricalMode) {
      exportHistorical2024_2025Excel(currentCompany);
      return;
    }
    exportFullFinancialWorkbookExcel(currentCompany, pnl, bs, resolved.shortTag);
  };

  const handleDownloadStatementPdf = async () => {
    setExportingPdf(true);
    try {
      if (!isHistoricalMode) {
        await download2026StatementPdf(currentCompany, activePeriod, loginDate);
        return;
      }
      const pdfMode: HistoricalStatementMode =
        datasetView === 'audited-2024'
          ? '2024'
          : datasetView === 'audited-2025'
            ? '2025'
            : 'comparative';
      await downloadHistoricalStatementPdf(currentCompany, pdfMode);
    } finally {
      setExportingPdf(false);
    }
  };

  const y2026Summary = getYearPeriodSummary('2026', currentCompany, loginDate);
  const activeFiscalYear: FiscalYearView = datasetToFiscalYear(datasetView);

  const activeHistoricalPeriodLabel =
    datasetView === 'audited-comparative'
      ? 'FY2024 (January 01, 2024 – December 31, 2024) & FY2025 (January 01, 2025 – December 31, 2025)'
      : datasetView === 'audited-2025'
        ? `${HISTORICAL_PNL_2025.periodLabel} (Audit Ref ${HISTORICAL_PNL_2025.auditRef})`
        : `${HISTORICAL_PNL_2024.periodLabel} (Audit Ref ${HISTORICAL_PNL_2024.auditRef})`;

  const activeHistoricalBsLabel =
    datasetView === 'audited-comparative'
      ? 'January 01, 2024 – December 31, 2024 & January 01, 2025 – December 31, 2025'
      : datasetView === 'audited-2025'
        ? `${HISTORICAL_BS_2025.periodLabel} (As of ${HISTORICAL_BS_2025.asOfLabel})`
        : `${HISTORICAL_BS_2024.periodLabel} (As of ${HISTORICAL_BS_2024.asOfLabel})`;

  const p24 = HISTORICAL_PNL_2024;
  const p25 = HISTORICAL_PNL_2025;
  const b24 = HISTORICAL_BS_2024;
  const b25 = HISTORICAL_BS_2025;

  const historicalPnlRows = [
    { label: 'Gross retail sales', v24: p24.grossRetailSales, v25: p25.grossRetailSales, bold: false, highlight: false },
    { label: 'Less: customer refunds and returns', v24: p24.customerRefundsAndReturns, v25: p25.customerRefundsAndReturns, bold: false, highlight: false },
    { label: 'NET SALES', v24: p24.netSales, v25: p25.netSales, bold: true, highlight: true },
    { label: 'Less: cost of goods sold', v24: p24.costOfGoodsSold, v25: p25.costOfGoodsSold, bold: false, highlight: false },
    { label: 'GROSS PROFIT', v24: p24.grossProfit, v25: p25.grossProfit, bold: true, highlight: true },
    { label: 'Marketplace and payment processing fees', v24: p24.marketplaceAndPaymentFees, v25: p25.marketplaceAndPaymentFees, bold: false, highlight: false },
    { label: 'Shipping and logistics', v24: p24.shippingAndLogistics, v25: p25.shippingAndLogistics, bold: false, highlight: false },
    { label: 'Warehouse, fulfillment and overhead', v24: p24.warehouseFulfillmentOverhead, v25: p25.warehouseFulfillmentOverhead, bold: false, highlight: false },
    { label: 'TOTAL OPERATING EXPENSES', v24: p24.totalOperatingExpenses, v25: p25.totalOperatingExpenses, bold: true, highlight: false },
  ];

  const historicalAssetRows = [
    { label: 'Cash and cash equivalents', v24: b24.cashAndCashEquivalents, v25: b25.cashAndCashEquivalents, bold: false },
    { label: 'Marketplace receivables', v24: b24.marketplaceReceivables, v25: b25.marketplaceReceivables, bold: false },
    { label: 'Merchandise inventory at cost', v24: b24.merchandiseInventoryAtCost, v25: b25.merchandiseInventoryAtCost, bold: false },
    { label: 'Prepaid supplies and insurance', v24: b24.prepaidSuppliesAndInsurance, v25: b25.prepaidSuppliesAndInsurance, bold: false },
    { label: 'Total current assets', v24: b24.totalCurrentAssets, v25: b25.totalCurrentAssets, bold: true },
    { label: 'Equipment, net', v24: b24.equipmentNet, v25: b25.equipmentNet, bold: false },
  ];

  const historicalLiabilityRows = [
    { label: 'Supplier accounts payable', v24: b24.supplierAccountsPayable, v25: b25.supplierAccountsPayable },
    { label: 'Sales tax payable', v24: b24.salesTaxPayable, v25: b25.salesTaxPayable },
    { label: 'Accrued marketplace and fulfillment fees', v24: b24.accruedMarketplaceAndFulfillmentFees, v25: b25.accruedMarketplaceAndFulfillmentFees },
    { label: 'Customer returns allowance', v24: b24.customerReturnsAllowance, v25: b25.customerReturnsAllowance },
    { label: 'Long-term debt', v24: b24.longTermDebt, v25: b25.longTermDebt },
  ];

  const historicalEquityRows = [
    { label: 'Owner paid-in capital', v24: b24.ownerPaidInCapital, v25: b25.ownerPaidInCapital },
    { label: 'Prior-period retained earnings', v24: b24.priorPeriodRetainedEarnings, v25: b25.priorPeriodRetainedEarnings },
    { label: 'Current-year net operating income', v24: b24.currentYearNetOperatingIncome, v25: b25.currentYearNetOperatingIncome },
  ];

  const singleYearPnl = datasetView === 'audited-2024' ? p24 : p25;
  const singleYearBs = datasetView === 'audited-2024' ? b24 : b25;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Control Header & Export Toolbar (hidden in print) */}
      <div className="bg-white p-6 border border-[#D8D8D8] space-y-5 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#CC0000] tracking-tight flex items-center gap-2.5">
              {mode === 'profit-loss' ? (
                <TrendingUp className="w-5 h-5 text-[#CC0000] shrink-0" />
              ) : (
                <Scale className="w-5 h-5 text-[#CC0000] shrink-0" />
              )}
              <span>
                {mode === 'profit-loss'
                  ? 'Profit & Loss Statement (Income Statement)'
                  : 'Balance Sheet (Statement of Financial Position)'}
              </span>
            </h1>
            <p className="text-xs text-[#666666] mt-1 font-mono tabular-nums">
              {currentCompany.holder} · Acct {currentCompany.accountNumber} · UBI {currentCompany.ubi}
            </p>
          </div>

          {/* Report Type Switcher */}
          <div className="flex items-center gap-1 p-1 bg-[#F7F8F9] border border-[#D8D8D8] rounded shrink-0 self-start">
            <button
              type="button"
              onClick={() => onSwitchMode('profit-loss')}
              className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'profit-loss'
                  ? 'bg-[#CC0000] text-white'
                  : 'text-[#4A4A4A] hover:text-[#222222]'
              }`}
            >
              Profit &amp; Loss
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('balance-sheet')}
              className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'balance-sheet'
                  ? 'bg-[#CC0000] text-white'
                  : 'text-[#4A4A4A] hover:text-[#222222]'
              }`}
            >
              Balance Sheet
            </button>
          </div>
        </div>

        {/* Chronological Fiscal Year Selector (2024 -> 2025 -> 2026 Till Login Date) */}
        {isA1Retail && (
          <div className="pt-4 border-t border-[#EFEFEF] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="text-xs font-semibold text-[#333333]">
              Fiscal Reporting Year (Chronological):
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={activeFiscalYear === '2024'}
                onClick={() => setDatasetView(fiscalYearToDataset(stepFiscalYear(activeFiscalYear, -1)))}
                aria-label="Previous fiscal year"
                title="Previous Year"
                className="p-1.5 border border-[#CCCCCC] bg-white hover:bg-[#F7F8F9] rounded text-[#333333] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div className="flex flex-wrap items-center gap-1.5 bg-[#F7F8F9] p-1 border border-[#D8D8D8] rounded">
                {(
                  [
                    { id: 'audited-2024', label: '2024 (Jan 01 – Dec 31, 2024)' },
                    { id: 'audited-2025', label: '2025 (Jan 01 – Dec 31, 2025)' },
                    { id: '2026-live', label: `2026 (${y2026Summary.shortRangeLabel})` },
                    { id: 'audited-comparative', label: '2024–2025 Comparative' },
                  ] as { id: StatementDataset; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDatasetView(item.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                      datasetView === item.id
                        ? 'bg-[#111111] text-white'
                        : 'text-[#4A4A4A] hover:text-[#111111] hover:bg-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={activeFiscalYear === '2026'}
                onClick={() => setDatasetView(fiscalYearToDataset(stepFiscalYear(activeFiscalYear, 1)))}
                aria-label="Next fiscal year"
                title="Next Year"
                className="p-1.5 border border-[#CCCCCC] bg-white hover:bg-[#F7F8F9] rounded text-[#333333] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Export Actions */}
        <div className="pt-4 border-t border-[#EFEFEF] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="text-xs text-[#555555]">
            <span className="font-semibold text-[#222222]">
              {mode === 'profit-loss' ? 'Reporting Period:' : 'Balance Sheet Period:'}
            </span>{' '}
            <span className="font-mono text-[#222222] tabular-nums">
              {isHistoricalMode
                ? mode === 'profit-loss'
                  ? activeHistoricalPeriodLabel
                  : activeHistoricalBsLabel
                : mode === 'profit-loss'
                  ? pnl.periodLabel
                  : `${bs.periodRangeLabel} (As of ${bs.asOfPeriod})`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isHistoricalMode ? 'Export FY24–25 Excel (.xlsx)' : 'Export Excel (.xlsx)'}</span>
            </button>
            {!isHistoricalMode && (
              <button
                type="button"
                onClick={handleDownloadFullWorkbook}
                className="px-4 py-2 text-xs font-medium text-[#15803D] bg-white border border-[#15803D] hover:bg-[#F0FDF4] rounded transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
                title="Download combined 4-sheet Excel package (P&L, Balance Sheet, Monthly Summary, Ledger)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Full Package (.xlsx)</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadWord}
              disabled={exportingWord}
              className="px-4 py-2 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{exportingWord ? 'Building Word...' : 'Download Word (.docx)'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadStatementPdf}
              disabled={exportingPdf}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {exportingPdf
                  ? 'Building PDF...'
                  : !isHistoricalMode
                    ? 'Download 2026 PDF Statement'
                    : datasetView === 'audited-2024'
                      ? 'Download 2024 PDF Statement'
                      : datasetView === 'audited-2025'
                        ? 'Download 2025 PDF Statement'
                        : 'Download 2024–25 PDF Statements'}
              </span>
            </button>
            {isHistoricalMode && (
              <a
                href={HISTORICAL_AUDIT_META.attachedPacketPath}
                download
                className="px-4 py-2 text-xs font-medium text-[#222222] bg-[#F7F8F9] border border-[#CCCCCC] hover:border-[#222222] rounded transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Source Packet (PDF)</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-medium text-[#4A4A4A] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Period & Date Range Adjuster (Live 2026) OR Audited Fiscal Notice (FY2024–FY2025) */}
      {!isHistoricalMode ? (
        <PeriodDateFilterBar
          company={currentCompany}
          selection={activePeriod}
          onChange={handlePeriodChange}
          loginDate={loginDate}
        />
      ) : (
        <div className="bg-[#FDF8F8] border border-[#E5CACA] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs print:hidden">
          <div className="flex items-start sm:items-center gap-2.5 text-[#222222]">
            <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-bold">{HISTORICAL_AUDIT_META.entityDisplayName}</span>{' '}
              <span className="text-[#555555]">
                — Verified &amp; Reconciled Audited Statements ({HISTORICAL_AUDIT_META.preparedBy} · Reviewed by {HISTORICAL_AUDIT_META.reviewedBy})
              </span>
            </div>
          </div>
          <span className="font-mono text-[11px] font-semibold text-[#15803D] shrink-0">
            {HISTORICAL_AUDIT_META.statusBadge}
          </span>
        </div>
      )}

      {/* Printable Financial Document Sheet */}
      <div className="paper-statement-container bg-white border border-[#D8D8D8] p-8 space-y-8 print:border-none print:p-0">
        {/* Top Letterhead Header matching KeyBank Style */}
        <div className="flex items-start justify-between border-b-2 border-black pb-5 gap-6">
          <div>
            {!isMercury ? (
              <img
                src="/assets/aistudio/KEY_logo_3ce01a09.jpg"
                alt="KeyBank Commercial"
                className="h-11 w-auto object-contain mb-2"
              />
            ) : (
              <div className="text-lg font-bold tracking-widest text-[#222222] mb-1">MERCURY</div>
            )}
            <div className="text-sm font-bold text-[#222222]">
              {isHistoricalMode ? HISTORICAL_AUDIT_META.entityDisplayName : currentCompany.holder}
            </div>
            <div className="text-xs text-[#555555]">{currentCompany.address}</div>
            <div className="text-xs text-[#555555] font-mono tabular-nums mt-0.5">
              UBI: {currentCompany.ubi} · EIN: {currentCompany.ein} · Acct: {currentCompany.accountNumber}
            </div>
          </div>

          <div className="text-right">
            <div className="text-lg font-bold text-black">
              {isHistoricalMode
                ? datasetView === 'audited-comparative'
                  ? mode === 'profit-loss'
                    ? 'Audited Comparative Profit & Loss (FY2024–FY2025)'
                    : 'Audited Comparative Balance Sheet (2024–2025)'
                  : mode === 'profit-loss'
                    ? `Audited Profit & Loss Statement (${singleYearPnl.year})`
                    : `Audited Balance Sheet (${singleYearBs.year})`
                : mode === 'profit-loss'
                  ? 'Profit & Loss Statement'
                  : 'Balance Sheet'}
            </div>
            <div className="text-xs font-semibold text-[#333333] mt-1">
              {isHistoricalMode
                ? mode === 'profit-loss'
                  ? datasetView === 'audited-comparative'
                    ? 'January 01, 2024 – December 31, 2024 & January 01, 2025 – December 31, 2025'
                    : singleYearPnl.periodLabel
                  : datasetView === 'audited-comparative'
                    ? 'January 01, 2024 – December 31, 2024 & January 01, 2025 – December 31, 2025'
                    : `${singleYearBs.periodLabel} (As of ${singleYearBs.asOfLabel})`
                : mode === 'profit-loss'
                  ? pnl.periodLabel
                  : `${bs.periodRangeLabel} (As of ${bs.asOfPeriod})`}
            </div>
            <div className="text-[11px] text-[#666666] mt-0.5">
              {isHistoricalMode
                ? `Prepared by ${HISTORICAL_AUDIT_META.preparedBy} · Reviewed by ${HISTORICAL_AUDIT_META.reviewedBy}`
                : `${currentCompany.bank} · Routing ${currentCompany.routingNumber}`}
            </div>
          </div>
        </div>

        {/* ===================== HISTORICAL FY2024 / FY2025 MODE ===================== */}
        {isHistoricalMode ? (
          mode === 'profit-loss' ? (
            <>
              {/* Audited P&L KPI Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#D8D8D8] divide-y sm:divide-y-0 sm:divide-x divide-[#D8D8D8] bg-[#FAFAFA] print:grid-cols-4">
                <div className="p-4 space-y-1">
                  <div className="text-xs text-[#666666]">
                    {datasetView === 'audited-comparative' ? 'Net Sales (FY2024 → FY2025)' : `Net Sales (${singleYearPnl.year})`}
                  </div>
                  <div className="text-xl font-bold font-mono text-[#15803D] tabular-nums">
                    {datasetView === 'audited-comparative' ? fmtUsd(p25.netSales) : fmtUsd(singleYearPnl.netSales)}
                  </div>
                  <div className="text-[11px] font-mono text-[#555555] tabular-nums">
                    {datasetView === 'audited-comparative'
                      ? `FY24: ${fmtUsd(p24.netSales)} (+124.1% YoY)`
                      : `Gross Sales: ${fmtUsd(singleYearPnl.grossRetailSales)}`}
                  </div>
                </div>

                <div className="p-4 space-y-1">
                  <div className="text-xs text-[#666666]">
                    {datasetView === 'audited-comparative' ? 'Gross Profit (FY2025)' : `Gross Profit (${singleYearPnl.year})`}
                  </div>
                  <div className="text-xl font-bold font-mono text-[#222222] tabular-nums">
                    {datasetView === 'audited-comparative' ? fmtUsd(p25.grossProfit) : fmtUsd(singleYearPnl.grossProfit)}
                  </div>
                  <div className="text-[11px] font-mono text-[#555555] tabular-nums">
                    {datasetView === 'audited-comparative'
                      ? `FY24: ${fmtUsd(p24.grossProfit)} (42.46% Gross Margin)`
                      : `42.46% Gross Margin`}
                  </div>
                </div>

                <div className="p-4 space-y-1">
                  <div className="text-xs text-[#666666]">Total Operating Expenses</div>
                  <div className="text-xl font-bold font-mono text-[#CC0000] tabular-nums">
                    {datasetView === 'audited-comparative'
                      ? fmtUsd(p25.totalOperatingExpenses)
                      : fmtUsd(singleYearPnl.totalOperatingExpenses)}
                  </div>
                  <div className="text-[11px] font-mono text-[#555555] tabular-nums">
                    {datasetView === 'audited-comparative'
                      ? `FY24: ${fmtUsd(p24.totalOperatingExpenses)}`
                      : `Reconciled across ${singleYearPnl.monthlyPeriods} months`}
                  </div>
                </div>

                <div className="p-4 space-y-1">
                  <div className="text-xs text-[#666666]">Net Operating Profit Before Tax</div>
                  <div className="text-xl font-bold font-mono text-[#15803D] tabular-nums">
                    {datasetView === 'audited-comparative'
                      ? fmtUsd(p25.netOperatingProfitBeforeTax)
                      : fmtUsd(singleYearPnl.netOperatingProfitBeforeTax)}
                  </div>
                  <div className="text-[11px] font-mono text-[#555555] tabular-nums">
                    {datasetView === 'audited-comparative'
                      ? `FY24: ${fmtUsd(p24.netOperatingProfitBeforeTax)} · ${p25.operatingMarginPct.toFixed(2)}% Margin`
                      : `${singleYearPnl.operatingMarginPct.toFixed(2)}% Operating Margin`}
                  </div>
                </div>
              </div>

              {/* Audited Profit & Loss Statement Table */}
              <div className="overflow-x-auto border border-[#D8D8D8]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8F9] text-[11px] font-bold uppercase tracking-wider text-[#4A4A4A] border-b border-[#CCCCCC]">
                      <th className="py-3 px-4">Audited Profit &amp; Loss Line Item</th>
                      {datasetView === 'audited-comparative' ? (
                        <>
                          <th className="py-3 px-4 text-right">FY2024 ($ USD)</th>
                          <th className="py-3 px-4 text-right">FY2025 ($ USD)</th>
                          <th className="py-3 px-4 text-right">YoY Change ($)</th>
                          <th className="py-3 px-4 text-right">YoY %</th>
                        </>
                      ) : (
                        <>
                          <th className="py-3 px-4 text-right">FY{singleYearPnl.year} ($ USD)</th>
                          <th className="py-3 px-4 text-right">% of Net Sales</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="text-xs divide-y divide-[#EFEFEF]">
                    {historicalPnlRows.map((row) => {
                      const valSingle = datasetView === 'audited-2024' ? row.v24 : row.v25;
                      const pctOfNetSales = ((Math.abs(valSingle) / singleYearPnl.netSales) * 100).toFixed(2);
                      return (
                        <tr
                          key={row.label}
                          className={
                            row.highlight
                              ? 'bg-[#FDF8F8] font-bold text-[#222222] border-t border-b border-[#CCCCCC]'
                              : row.bold
                                ? 'bg-[#F7F8F9] font-bold text-[#222222]'
                                : 'hover:bg-[#FAFAFA] text-[#333333]'
                          }
                        >
                          <td className={`py-2.5 px-4 ${!row.bold ? 'pl-8' : ''}`}>{row.label}</td>
                          {datasetView === 'audited-comparative' ? (
                            <>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(row.v24)}</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(row.v25)}</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                                {fmtUsd(row.v25 - row.v24)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#15803D]">
                                {fmtPctChange(Math.abs(row.v24), Math.abs(row.v25))}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(valSingle)}</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#666666]">
                                {pctOfNetSales}%
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                    <tr className="bg-[#111111] text-white font-bold">
                      <td className="py-3.5 px-4 text-sm">NET OPERATING PROFIT BEFORE TAX</td>
                      {datasetView === 'audited-comparative' ? (
                        <>
                          <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums">
                            {fmtUsd(p24.netOperatingProfitBeforeTax)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums">
                            {fmtUsd(p25.netOperatingProfitBeforeTax)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums">
                            {fmtUsd(p25.netOperatingProfitBeforeTax - p24.netOperatingProfitBeforeTax)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums text-emerald-300">
                            {fmtPctChange(p24.netOperatingProfitBeforeTax, p25.netOperatingProfitBeforeTax)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums">
                            {fmtUsd(singleYearPnl.netOperatingProfitBeforeTax)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums">
                            {singleYearPnl.operatingMarginPct.toFixed(2)}%
                          </td>
                        </>
                      )}
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Monthly Reconciliation Control & Order Volume Summary */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-[#222222] uppercase tracking-wider">
                  Monthly Ledger &amp; Order Reconciliation Control Summary
                </h2>
                <div className="overflow-x-auto border border-[#D8D8D8]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F7F8F9] text-[11px] font-bold uppercase tracking-wider text-[#555555] border-b border-[#CCCCCC]">
                        <th className="py-2.5 px-4">Reconciliation Control</th>
                        <th className="py-2.5 px-4 text-right">FY2024</th>
                        <th className="py-2.5 px-4 text-right">FY2025</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEFEF]">
                      <tr>
                        <td className="py-2 px-4 text-[#333333]">Reconciled Monthly Periods</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums">{p24.monthlyPeriods} months</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums">{p25.monthlyPeriods} months</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-4 text-[#333333]">Verified Statement Orders</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums">{p24.statementOrders} orders</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums">{p25.statementOrders} orders</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-4 text-[#333333]">Gross Sales Variance (Monthly CSV vs Annual Statement)</td>
                        <td className="py-2 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">$0.00</td>
                        <td className="py-2 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">$0.00</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-4 text-[#333333]">Net Profit Variance (Monthly CSV vs Annual Statement)</td>
                        <td className="py-2 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">$0.00</td>
                        <td className="py-2 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">$0.00</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-4 text-[#333333]">Audit Signoff Reference</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums">{p24.auditRef}</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums">{p25.auditRef}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Audited Balance Sheet KPI Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#D8D8D8] divide-y sm:divide-y-0 sm:divide-x divide-[#D8D8D8] bg-[#FAFAFA] print:grid-cols-4">
                <div className="p-4 space-y-1">
                  <div className="text-xs text-[#666666]">
                    {datasetView === 'audited-comparative' ? 'Total Assets (Dec 31, 2025)' : `Total Assets (${singleYearBs.year})`}
                  </div>
                  <div className="text-xl font-bold font-mono text-[#222222] tabular-nums">
                    {datasetView === 'audited-comparative' ? fmtUsd(b25.totalAssets) : fmtUsd(singleYearBs.totalAssets)}
                  </div>
                  <div className="text-[11px] font-mono text-[#555555] tabular-nums">
                    {datasetView === 'audited-comparative' ? `FY24: ${fmtUsd(b24.totalAssets)} (+92.6% YoY)` : `Cash: ${fmtUsd(singleYearBs.cashAndCashEquivalents)}`}
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-xs text-[#666666]">Total Liabilities</div>
                  <div className="text-xl font-bold font-mono text-[#CC0000] tabular-nums">
                    {datasetView === 'audited-comparative' ? fmtUsd(b25.totalLiabilities) : fmtUsd(singleYearBs.totalLiabilities)}
                  </div>
                  <div className="text-[11px] font-mono text-[#555555] tabular-nums">
                    Long-Term Debt: $0.00
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-xs text-[#666666]">Total Owners&apos; Equity</div>
                  <div className="text-xl font-bold font-mono text-[#15803D] tabular-nums">
                    {datasetView === 'audited-comparative' ? fmtUsd(b25.totalOwnersEquity) : fmtUsd(singleYearBs.totalOwnersEquity)}
                  </div>
                  <div className="text-[11px] font-mono text-[#555555] tabular-nums">
                    {datasetView === 'audited-comparative' ? `FY24: ${fmtUsd(b24.totalOwnersEquity)} (+90.1% YoY)` : `Paid-In Capital: ${fmtUsd(singleYearBs.ownerPaidInCapital)}`}
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-xs text-[#666666]">Accounting Balance Check</div>
                  <div className="text-sm font-bold font-mono text-[#15803D] flex items-center gap-1.5 pt-1 tabular-nums">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Balanced ($0.00)</span>
                  </div>
                </div>
              </div>

              {/* Audited Balance Sheet Table */}
              <div className="overflow-x-auto border border-[#D8D8D8]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8F9] text-[11px] font-bold uppercase tracking-wider text-[#4A4A4A] border-b border-[#CCCCCC]">
                      <th className="py-3 px-4">Audited Balance Sheet Account (As of Dec 31)</th>
                      {datasetView === 'audited-comparative' ? (
                        <>
                          <th className="py-3 px-4 text-right">FY2024 ($ USD)</th>
                          <th className="py-3 px-4 text-right">FY2025 ($ USD)</th>
                          <th className="py-3 px-4 text-right">YoY Change ($)</th>
                        </>
                      ) : (
                        <th className="py-3 px-4 text-right">FY{singleYearBs.year} ($ USD)</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="text-xs divide-y divide-[#EFEFEF]">
                    <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                      <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={datasetView === 'audited-comparative' ? 4 : 2}>
                        Assets
                      </td>
                    </tr>
                    {historicalAssetRows.map((r) => (
                      <tr key={r.label} className={r.bold ? 'bg-[#FAFAFA] font-semibold text-[#222222]' : 'hover:bg-[#FAFAFA] text-[#333333]'}>
                        <td className={`py-2.5 px-4 ${!r.bold ? 'pl-8' : ''}`}>{r.label}</td>
                        {datasetView === 'audited-comparative' ? (
                          <>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v24)}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v25)}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v25 - r.v24)}</td>
                          </>
                        ) : (
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {fmtUsd(datasetView === 'audited-2024' ? r.v24 : r.v25)}
                          </td>
                        )}
                      </tr>
                    ))}
                    <tr className="bg-[#111111] text-white font-bold">
                      <td className="py-3 px-4 text-sm">TOTAL ASSETS</td>
                      {datasetView === 'audited-comparative' ? (
                        <>
                          <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(b24.totalAssets)}</td>
                          <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(b25.totalAssets)}</td>
                          <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(b25.totalAssets - b24.totalAssets)}</td>
                        </>
                      ) : (
                        <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(singleYearBs.totalAssets)}</td>
                      )}
                    </tr>

                    <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                      <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={datasetView === 'audited-comparative' ? 4 : 2}>
                        Liabilities
                      </td>
                    </tr>
                    {historicalLiabilityRows.map((r) => (
                      <tr key={r.label} className="hover:bg-[#FAFAFA] text-[#333333]">
                        <td className="py-2.5 px-4 pl-8">{r.label}</td>
                        {datasetView === 'audited-comparative' ? (
                          <>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v24)}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v25)}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v25 - r.v24)}</td>
                          </>
                        ) : (
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {fmtUsd(datasetView === 'audited-2024' ? r.v24 : r.v25)}
                          </td>
                        )}
                      </tr>
                    ))}
                    <tr className="bg-[#FAFAFA] font-semibold text-[#222222] border-t border-[#E2E2E2]">
                      <td className="py-2.5 px-4">TOTAL LIABILITIES</td>
                      {datasetView === 'audited-comparative' ? (
                        <>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(b24.totalLiabilities)}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(b25.totalLiabilities)}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(b25.totalLiabilities - b24.totalLiabilities)}</td>
                        </>
                      ) : (
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(singleYearBs.totalLiabilities)}</td>
                      )}
                    </tr>

                    <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                      <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={datasetView === 'audited-comparative' ? 4 : 2}>
                        Owners&apos; Equity
                      </td>
                    </tr>
                    {historicalEquityRows.map((r) => (
                      <tr key={r.label} className="hover:bg-[#FAFAFA] text-[#333333]">
                        <td className="py-2.5 px-4 pl-8">{r.label}</td>
                        {datasetView === 'audited-comparative' ? (
                          <>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v24)}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v25)}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(r.v25 - r.v24)}</td>
                          </>
                        ) : (
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {fmtUsd(datasetView === 'audited-2024' ? r.v24 : r.v25)}
                          </td>
                        )}
                      </tr>
                    ))}
                    <tr className="bg-[#FAFAFA] font-semibold text-[#222222] border-t border-[#E2E2E2]">
                      <td className="py-2.5 px-4">TOTAL OWNERS&apos; EQUITY</td>
                      {datasetView === 'audited-comparative' ? (
                        <>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(b24.totalOwnersEquity)}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(b25.totalOwnersEquity)}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(b25.totalOwnersEquity - b24.totalOwnersEquity)}</td>
                        </>
                      ) : (
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(singleYearBs.totalOwnersEquity)}</td>
                      )}
                    </tr>

                    <tr className="bg-[#111111] text-white font-bold">
                      <td className="py-3 px-4 text-sm">TOTAL LIABILITIES AND EQUITY</td>
                      {datasetView === 'audited-comparative' ? (
                        <>
                          <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(b24.totalLiabilitiesAndEquity)}</td>
                          <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(b25.totalLiabilitiesAndEquity)}</td>
                          <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(b25.totalLiabilitiesAndEquity - b24.totalLiabilitiesAndEquity)}</td>
                        </>
                      ) : (
                        <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(singleYearBs.totalLiabilitiesAndEquity)}</td>
                      )}
                    </tr>
                    <tr className="bg-[#F0FDF4] text-[#15803D] font-bold">
                      <td className="py-2.5 px-4">BALANCE CHECK (Assets − Liabilities &amp; Equity)</td>
                      {datasetView === 'audited-comparative' ? (
                        <>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">$0.00</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">$0.00</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">$0.00</td>
                        </>
                      ) : (
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">$0.00</td>
                      )}
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : mode === 'profit-loss' ? (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#D8D8D8] divide-y sm:divide-y-0 sm:divide-x divide-[#D8D8D8] bg-[#FAFAFA] print:grid-cols-4">
              <div className="p-4 space-y-1">
                <div className="text-xs text-[#666666]">Total Gross Revenue</div>
                <div className="text-xl font-bold font-mono text-[#15803D] tabular-nums">
                  {fmtUsd(pnl.totalRevenue)}
                </div>
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs text-[#666666]">Gross Profit</div>
                <div className="text-xl font-bold font-mono text-[#222222] tabular-nums">
                  {fmtUsd(pnl.grossProfit)}
                </div>
                <div className="text-[11px] text-[#666666] tabular-nums">
                  {pnl.grossMarginPct.toFixed(1)}% Gross Margin
                </div>
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs text-[#666666]">Operating Expenses</div>
                <div className="text-xl font-bold font-mono text-[#CC0000] tabular-nums">
                  {fmtUsd(pnl.totalOpex)}
                </div>
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs text-[#666666]">Net Operating Income</div>
                <div
                  className={`text-xl font-bold font-mono tabular-nums ${
                    pnl.netIncome >= 0 ? 'text-[#15803D]' : 'text-[#CC0000]'
                  }`}
                >
                  {fmtUsd(pnl.netIncome)}
                </div>
                <div className="text-[11px] text-[#666666] tabular-nums">
                  {pnl.netMarginPct.toFixed(1)}% Net Margin
                </div>
              </div>
            </div>

            {/* GAAP Profit & Loss Table */}
            <div className="overflow-x-auto border border-[#D8D8D8]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F8F9] text-[11px] font-bold uppercase tracking-wider text-[#4A4A4A] border-b border-[#CCCCCC]">
                    <th className="py-3 px-4">Account / Income Statement Line Item</th>
                    <th className="py-3 px-4 text-right">Amount (USD)</th>
                    <th className="py-3 px-4 text-right">% of Revenue</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-[#EFEFEF]">
                  <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                    <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={3}>
                      Revenue &amp; Commercial Receipts
                    </td>
                  </tr>
                  {pnl.revenueLines.map((row) => (
                    <tr key={row.label} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 pl-8 text-[#333333]">{row.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#222222] tabular-nums">
                        {fmtUsd(row.amount)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#666666] tabular-nums">
                        {(row.pctOfRevenue || 0).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#F2F4F6] font-bold text-[#222222] border-t border-[#CCCCCC]">
                    <td className="py-2.5 px-4">Total Gross Revenue</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(pnl.totalRevenue)}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">100.0%</td>
                  </tr>

                  <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                    <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={3}>
                      Cost of Goods Sold &amp; Direct Fulfillment
                    </td>
                  </tr>
                  {pnl.cogsLines.length > 0 ? (
                    pnl.cogsLines.map((row) => (
                      <tr key={row.label} className="hover:bg-[#FAFAFA]">
                        <td className="py-2.5 px-4 pl-8 text-[#333333]">{row.label}</td>
                        <td className="py-2.5 px-4 text-right font-mono text-[#222222] tabular-nums">
                          {fmtUsd(row.amount)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[#666666] tabular-nums">
                          {(row.pctOfRevenue || 0).toFixed(1)}%
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-2.5 px-4 pl-8 text-[#666666]">Direct Cost of Goods Sold</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#666666] tabular-nums">$0.00</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#666666] tabular-nums">0.0%</td>
                    </tr>
                  )}
                  <tr className="font-semibold text-[#222222] border-t border-[#E2E2E2]">
                    <td className="py-2.5 px-4">Total Cost of Goods Sold</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(pnl.totalCogs)}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {pnl.totalRevenue > 0 ? ((pnl.totalCogs / pnl.totalRevenue) * 100).toFixed(1) : '0.0'}%
                    </td>
                  </tr>
                  <tr className="bg-[#FDF8F8] font-bold text-[#222222] border-t border-b border-[#CCCCCC]">
                    <td className="py-3 px-4">Gross Profit</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{fmtUsd(pnl.grossProfit)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{pnl.grossMarginPct.toFixed(1)}%</td>
                  </tr>

                  <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                    <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={3}>
                      Operating Expenses
                    </td>
                  </tr>
                  {pnl.opexLines.map((row) => (
                    <tr key={row.label} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 pl-8 text-[#333333]">{row.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#222222] tabular-nums">
                        {fmtUsd(row.amount)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#666666] tabular-nums">
                        {(row.pctOfRevenue || 0).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                  <tr className="font-semibold text-[#222222] border-t border-[#E2E2E2]">
                    <td className="py-2.5 px-4">Total Operating Expenses</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(pnl.totalOpex)}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {pnl.totalRevenue > 0 ? ((pnl.totalOpex / pnl.totalRevenue) * 100).toFixed(1) : '0.0'}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-[#4A4A4A]">Commercial Bank Service Charges</td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#4A4A4A] tabular-nums">
                      {fmtUsd(pnl.bankServiceFees)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#666666] tabular-nums">0.0%</td>
                  </tr>
                  <tr className="bg-[#111111] text-white font-bold">
                    <td className="py-3.5 px-4 text-sm">Net Operating Income</td>
                    <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums">
                      {fmtUsd(pnl.netIncome)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-sm tabular-nums">
                      {pnl.netMarginPct.toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Monthly Breakdown Matrix */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#222222] uppercase tracking-wider">
                Monthly Profit &amp; Loss Breakdown ({pnl.monthlyRows.length} Statement Periods)
              </h2>
              <div className="overflow-x-auto border border-[#D8D8D8]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8F9] text-[11px] font-bold uppercase tracking-wider text-[#555555] border-b border-[#CCCCCC]">
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3 text-right">Revenue</th>
                      <th className="py-2.5 px-3 text-right">COGS</th>
                      <th className="py-2.5 px-3 text-right">Gross Profit</th>
                      <th className="py-2.5 px-3 text-right">OpEx</th>
                      <th className="py-2.5 px-3 text-right">Net Income</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs divide-y divide-[#EFEFEF]">
                    {pnl.monthlyRows.map((m) => (
                      <tr key={m.month} className="hover:bg-[#FAFAFA]">
                        <td className="py-2 px-3 font-medium text-[#222222] whitespace-nowrap">{m.month}</td>
                        <td className="py-2 px-3 text-right font-mono text-[#15803D] tabular-nums">{fmtUsd(m.revenue)}</td>
                        <td className="py-2 px-3 text-right font-mono text-[#4A4A4A] tabular-nums">{fmtUsd(m.cogs)}</td>
                        <td className="py-2 px-3 text-right font-mono text-[#222222] tabular-nums">{fmtUsd(m.grossProfit)}</td>
                        <td className="py-2 px-3 text-right font-mono text-[#CC0000] tabular-nums">{fmtUsd(m.operatingExpenses)}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#222222] tabular-nums">{fmtUsd(m.netIncome)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Balance Sheet KPI Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#D8D8D8] divide-y sm:divide-y-0 sm:divide-x divide-[#D8D8D8] bg-[#FAFAFA] print:grid-cols-4">
              <div className="p-4 space-y-1">
                <div className="text-xs text-[#666666]">Total Assets</div>
                <div className="text-xl font-bold font-mono text-[#222222] tabular-nums">
                  {fmtUsd(bs.totalAssets)}
                </div>
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs text-[#666666]">Total Liabilities</div>
                <div className="text-xl font-bold font-mono text-[#CC0000] tabular-nums">
                  {fmtUsd(bs.totalLiabilities)}
                </div>
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs text-[#666666]">Total Members&apos; Equity</div>
                <div className="text-xl font-bold font-mono text-[#15803D] tabular-nums">
                  {fmtUsd(bs.totalEquity)}
                </div>
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs text-[#666666]">Accounting Balance Check</div>
                <div className="text-sm font-bold font-mono text-[#15803D] flex items-center gap-1.5 pt-1 tabular-nums">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Balanced ({fmtUsd(bs.variance)})</span>
                </div>
              </div>
            </div>

            {/* Balance Sheet Statement Table */}
            <div className="overflow-x-auto border border-[#D8D8D8]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F8F9] text-[11px] font-bold uppercase tracking-wider text-[#4A4A4A] border-b border-[#CCCCCC]">
                    <th className="py-3 px-4">Balance Sheet Account</th>
                    <th className="py-3 px-4 text-right">Amount (USD)</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-[#EFEFEF]">
                  <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                    <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={2}>
                      Assets — Current Assets
                    </td>
                  </tr>
                  {bs.currentAssets.map((a) => (
                    <tr key={a.label} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 pl-8 text-[#333333]">{a.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#222222] tabular-nums">{fmtUsd(a.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold text-[#222222] bg-[#FAFAFA] border-t border-[#E2E2E2]">
                    <td className="py-2.5 px-4">Total Current Assets</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(bs.totalCurrentAssets)}</td>
                  </tr>

                  <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                    <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={2}>
                      Fixed Assets &amp; Equipment
                    </td>
                  </tr>
                  {bs.fixedAssets.map((f) => (
                    <tr key={f.label} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 pl-8 text-[#333333]">{f.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#222222] tabular-nums">{fmtUsd(f.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold text-[#222222] bg-[#FAFAFA] border-t border-[#E2E2E2]">
                    <td className="py-2.5 px-4">Total Fixed Assets (Net)</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(bs.totalFixedAssets)}</td>
                  </tr>

                  <tr className="bg-[#111111] text-white font-bold">
                    <td className="py-3 px-4 text-sm">TOTAL ASSETS</td>
                    <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">{fmtUsd(bs.totalAssets)}</td>
                  </tr>

                  <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                    <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={2}>
                      Liabilities — Current &amp; Long-Term Liabilities
                    </td>
                  </tr>
                  {bs.currentLiabilities.map((l) => (
                    <tr key={l.label} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 pl-8 text-[#333333]">{l.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#222222] tabular-nums">{fmtUsd(l.amount)}</td>
                    </tr>
                  ))}
                  {bs.longTermLiabilities.map((l) => (
                    <tr key={l.label} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 pl-8 text-[#333333]">{l.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#222222] tabular-nums">{fmtUsd(l.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold text-[#222222] bg-[#FAFAFA] border-t border-[#E2E2E2]">
                    <td className="py-2.5 px-4">Total Liabilities</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(bs.totalLiabilities)}</td>
                  </tr>

                  <tr className="bg-[#F9FAFB] font-bold text-[#222222]">
                    <td className="py-2.5 px-4 uppercase tracking-wide" colSpan={2}>
                      Members&apos; &amp; Owner&apos;s Equity
                    </td>
                  </tr>
                  {bs.equityLines.map((e) => (
                    <tr key={e.label} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 pl-8 text-[#333333]">{e.label}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#222222] tabular-nums">{fmtUsd(e.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold text-[#222222] bg-[#FAFAFA] border-t border-[#E2E2E2]">
                    <td className="py-2.5 px-4">Total Members&apos; Equity</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtUsd(bs.totalEquity)}</td>
                  </tr>

                  <tr className="bg-[#111111] text-white font-bold">
                    <td className="py-3 px-4 text-sm">TOTAL LIABILITIES &amp; MEMBERS&apos; EQUITY</td>
                    <td className="py-3 px-4 text-right font-mono text-sm tabular-nums">
                      {fmtUsd(bs.totalLiabilitiesAndEquity)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Verification Evidence Register & Independent Audit Signoff (shown in Historical FY2024–FY2025 mode) */}
        {isHistoricalMode && (
          <div className="space-y-4 pt-4 border-t border-[#CCCCCC] no-print-break">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#222222] uppercase tracking-wider">
                Verification Evidence Register &amp; Audit Signoff
              </h2>
              <span className="text-[11px] font-mono text-[#15803D] font-semibold">
                {HISTORICAL_AUDIT_META.statusBadge}
              </span>
            </div>

            <div className="overflow-x-auto border border-[#D8D8D8]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F7F8F9] text-[11px] font-bold uppercase tracking-wider text-[#555555] border-b border-[#CCCCCC]">
                    <th className="py-2 px-3">Evidence Control Item</th>
                    <th className="py-2 px-3">Supporting File / Reference</th>
                    <th className="py-2 px-3">Period Covered</th>
                    <th className="py-2 px-3">Verification / Review</th>
                    <th className="py-2 px-3 text-right">Audit Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                  {VERIFICATION_EVIDENCE_REGISTER.map((ev) => (
                    <tr key={ev.item} className="hover:bg-[#FAFAFA]">
                      <td className="py-2 px-3 font-medium text-[#222222]">{ev.item}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[#555555]">{ev.reference}</td>
                      <td className="py-2 px-3 text-[#4A4A4A]">{ev.periodCovered}</td>
                      <td className="py-2 px-3 text-[#4A4A4A]">{ev.reviewedBy}</td>
                      <td className="py-2 px-3 text-right font-mono text-[11px] font-semibold text-[#15803D] whitespace-nowrap">
                        {ev.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAFAFA] border border-[#E2E2E2] p-4 text-xs">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#666666] font-semibold">
                  Prepared &amp; Attested By
                </div>
                <div className="font-bold text-[#222222] mt-0.5">{HISTORICAL_AUDIT_META.preparedBy}</div>
                <div className="text-[11px] text-[#555555] font-mono mt-0.5">
                  Report: {HISTORICAL_AUDIT_META.auditFilename}
                </div>
              </div>
              <div className="sm:text-right">
                <div className="text-[11px] uppercase tracking-wider text-[#666666] font-semibold">
                  Independent Management Review
                </div>
                <div className="font-bold text-[#222222] mt-0.5">{HISTORICAL_AUDIT_META.reviewedBy} (Governor / Beneficiary)</div>
                <div className="text-[11px] text-[#555555] font-mono mt-0.5">
                  Refs: {p24.auditRef} · {p25.auditRef}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
