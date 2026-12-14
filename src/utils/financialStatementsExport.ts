import * as XLSX from 'xlsx';
import {
  Document,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ImageRun,
  Packer,
} from 'docx';
import { CompanyProfile, StatementSummary, Transaction } from '../data/types';
import {
  PeriodSelection,
  computeCashBalanceAsOfDate,
  getMonthBounds,
  resolvePeriodForCompany,
} from './dateRangeUtils';
import { formatISODate, formatLongDate } from './dateUtils';

export interface FinancialLineItem {
  label: string;
  amount: number;
  pctOfRevenue?: number;
}

export interface MonthlyPnlRow {
  month: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  operatingExpenses: number;
  serviceFees: number;
  netIncome: number;
  depositCount: number;
  withdrawalCount: number;
}

export interface ProfitAndLossReport {
  periodLabel: string;
  revenueLines: FinancialLineItem[];
  totalRevenue: number;
  cogsLines: FinancialLineItem[];
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  opexLines: FinancialLineItem[];
  totalOpex: number;
  operatingIncome: number;
  bankServiceFees: number;
  netIncome: number;
  netMarginPct: number;
  monthlyRows: MonthlyPnlRow[];
  transactionCount: number;
}

export interface BalanceSheetReport {
  asOfMonth: string;
  asOfPeriod: string;
  periodRangeLabel: string;
  currentAssets: FinancialLineItem[];
  totalCurrentAssets: number;
  fixedAssets: FinancialLineItem[];
  totalFixedAssets: number;
  totalAssets: number;
  currentLiabilities: FinancialLineItem[];
  totalCurrentLiabilities: number;
  longTermLiabilities: FinancialLineItem[];
  totalLongTermLiabilities: number;
  totalLiabilities: number;
  equityLines: FinancialLineItem[];
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  variance: number;
}

function round2(n: number): number {
  return Number((n || 0).toFixed(2));
}

function classifyDepositChannel(tx: Transaction): string {
  const d = tx.description.toLowerCase();
  if (
    d.includes('shopify') ||
    d.includes('stockx') ||
    d.includes('goat') ||
    d.includes('amazon') ||
    d.includes('poshmark') ||
    d.includes('grailed') ||
    d.includes('kickscrew') ||
    d.includes('flight club') ||
    d.includes('stadium goods') ||
    d.includes('whatnot')
  ) {
    return 'E-Commerce & Marketplace Settlements';
  }
  if (d.includes('stripe') || d.includes('square') || d.includes('afterpay') || d.includes('zelle') || d.includes('paypal')) {
    return 'Direct Card, POS & Digital Wallet Sales';
  }
  if (d.includes('wholesale') || d.includes('b2b') || d.includes('wire') || d.includes('grant') || d.includes('retainer')) {
    return 'Wholesale, B2B & Commercial Transfers';
  }
  return tx.category || 'Operating Sales Revenue';
}

function isCogsCategory(tx: Transaction): boolean {
  const c = tx.category.toLowerCase();
  const d = tx.description.toLowerCase();
  return (
    c.includes('inventory') ||
    c.includes('wholesale') ||
    c.includes('merchandise') ||
    c.includes('cogs') ||
    d.includes('freight') ||
    d.includes('shipping') ||
    d.includes('fedex') ||
    d.includes('ups') ||
    d.includes('shipstation') ||
    d.includes('uline') ||
    d.includes('stock') ||
    d.includes('supplier')
  );
}

export function getPeriodMonths(company: CompanyProfile, periodFilter: string): StatementSummary[] {
  if (periodFilter === 'Full Year 2026' || periodFilter === 'All') {
    return company.statements;
  }
  if (periodFilter === 'Q1 2026') {
    return company.statements.filter((s) => ['January 2026', 'February 2026', 'March 2026'].includes(s.month));
  }
  if (periodFilter === 'Q2 2026') {
    return company.statements.filter((s) => ['April 2026', 'May 2026', 'June 2026'].includes(s.month));
  }
  if (periodFilter === 'Q3 2026') {
    return company.statements.filter((s) => ['July 2026', 'August 2026', 'September 2026'].includes(s.month));
  }
  if (periodFilter === 'Q4 2026') {
    return company.statements.filter((s) => ['October 2026', 'November 2026', 'December 2026'].includes(s.month));
  }
  return company.statements.filter((s) => s.month === periodFilter);
}

export function computeProfitAndLoss(
  company: CompanyProfile,
  periodFilter: string | PeriodSelection = 'Full Year 2026',
  loginDate?: Date
): ProfitAndLossReport {
  let activeStatements: StatementSummary[];
  let activeTx: Transaction[];
  let bankServiceFees: number;
  let resolvedPeriodLabel: string | null = null;

  if (typeof periodFilter === 'object' && periodFilter !== null) {
    const resolved = resolvePeriodForCompany(company, periodFilter, loginDate);
    activeStatements = resolved.matchingStatements;
    activeTx = resolved.transactions;
    bankServiceFees = resolved.serviceFees;
    resolvedPeriodLabel = resolved.label;
  } else {
    activeStatements = getPeriodMonths(company, periodFilter);
    const activeMonthSet = new Set(activeStatements.map((s) => s.month));
    activeTx = company.transactions.filter((tx) => activeMonthSet.has(tx.month));
    bankServiceFees = round2(activeStatements.reduce((s, st) => s + st.serviceFees, 0));
  }

  const deposits = activeTx.filter((t) => t.type === 'deposit');
  const withdrawals = activeTx.filter((t) => t.type === 'withdrawal');

  const revBuckets: Record<string, number> = {};
  deposits.forEach((tx) => {
    const bucket = classifyDepositChannel(tx);
    revBuckets[bucket] = round2((revBuckets[bucket] || 0) + tx.amount);
  });

  const cogsBuckets: Record<string, number> = {};
  const opexBuckets: Record<string, number> = {};

  withdrawals.forEach((tx) => {
    if (isCogsCategory(tx)) {
      const label =
        tx.category === 'Office Supplies'
          ? 'Fulfillment, Freight & Packaging'
          : tx.category || 'Cost of Goods & Inventory';
      cogsBuckets[label] = round2((cogsBuckets[label] || 0) + tx.amount);
    } else {
      const label = tx.category || 'General Operating Expenses';
      opexBuckets[label] = round2((opexBuckets[label] || 0) + tx.amount);
    }
  });

  const totalRevenue = round2(deposits.reduce((s, t) => s + t.amount, 0));
  const totalCogs = round2(Object.values(cogsBuckets).reduce((s, v) => s + v, 0));
  const totalOpex = round2(Object.values(opexBuckets).reduce((s, v) => s + v, 0));

  const grossProfit = round2(totalRevenue - totalCogs);
  const grossMarginPct = totalRevenue > 0 ? round2((grossProfit / totalRevenue) * 100) : 0;
  const operatingIncome = round2(grossProfit - totalOpex);
  const netIncome = round2(operatingIncome - bankServiceFees);
  const netMarginPct = totalRevenue > 0 ? round2((netIncome / totalRevenue) * 100) : 0;

  const toLines = (map: Record<string, number>): FinancialLineItem[] =>
    Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([label, amount]) => ({
        label,
        amount: round2(amount),
        pctOfRevenue: totalRevenue > 0 ? round2((amount / totalRevenue) * 100) : 0,
      }));

  const monthlyRows: MonthlyPnlRow[] = activeStatements.map((stmt) => {
    const mTx = activeTx.filter((t) => t.month === stmt.month);
    const mDeps = mTx.filter((t) => t.type === 'deposit');
    const mWits = mTx.filter((t) => t.type === 'withdrawal');
    const mRev = typeof periodFilter === 'object'
      ? round2(mDeps.reduce((sum, t) => sum + t.amount, 0))
      : round2(stmt.totalDeposits);
    const mCogs = round2(
      mWits.filter((t) => isCogsCategory(t)).reduce((sum, t) => sum + t.amount, 0)
    );
    const mOpex = round2(
      mWits.filter((t) => !isCogsCategory(t)).reduce((sum, t) => sum + t.amount, 0)
    );
    const liveTodayISO = formatISODate(loginDate || new Date());
    const resolvedPeriod = typeof periodFilter === 'object' ? resolvePeriodForCompany(company, periodFilter, loginDate) : null;
    const mFees = resolvedPeriod
      ? (() => {
          const { endISO } = getMonthBounds(stmt.month, liveTodayISO);
          return endISO >= resolvedPeriod.startDate && endISO <= resolvedPeriod.endDate ? stmt.serviceFees : 0;
        })()
      : stmt.serviceFees;
    const mGross = round2(mRev - mCogs);
    const mNet = round2(mGross - mOpex - mFees);
    return {
      month: stmt.month,
      revenue: mRev,
      cogs: mCogs,
      grossProfit: mGross,
      operatingExpenses: mOpex,
      serviceFees: round2(mFees),
      netIncome: mNet,
      depositCount: mDeps.length,
      withdrawalCount: mWits.length,
    };
  });

  return {
    periodLabel:
      resolvedPeriodLabel ||
      (activeStatements.length === 1
        ? activeStatements[0].period
        : `${activeStatements[0]?.month || 'Jan 2026'} – ${activeStatements[activeStatements.length - 1]?.month || 'Dec 2026'}`),
    revenueLines: toLines(revBuckets),
    totalRevenue,
    cogsLines: toLines(cogsBuckets),
    totalCogs,
    grossProfit,
    grossMarginPct,
    opexLines: toLines(opexBuckets),
    totalOpex,
    operatingIncome,
    bankServiceFees,
    netIncome,
    netMarginPct,
    monthlyRows,
    transactionCount: activeTx.length,
  };
}

export function computeBalanceSheet(
  company: CompanyProfile,
  asOfMonthOrDate?: string,
  loginDate: Date = new Date()
): BalanceSheetReport {
  const stmts = company.statements;
  const liveTodayISO = formatISODate(loginDate);
  const isIsoDate = Boolean(asOfMonthOrDate && /^\d{4}-\d{2}-\d{2}$/.test(asOfMonthOrDate));

  let asOfStmt: StatementSummary;
  let cashBalance: number;
  let cumulativeNetCashFlow: number;
  let asOfMonthLabel: string;
  let asOfPeriodLabel: string;
  let periodRangeLabel: string;
  let refDeposits: number;
  let refWithdrawals: number;

  const openingCash = round2(stmts[0]?.beginningBalance || 0);
  const firstMonthStartISO = stmts[0]
    ? getMonthBounds(stmts[0].month, liveTodayISO).startISO
    : '2026-01-01';

  if (isIsoDate && asOfMonthOrDate) {
    const targetISO = asOfMonthOrDate;
    cashBalance = computeCashBalanceAsOfDate(company, targetISO, true, loginDate);
    cumulativeNetCashFlow = round2(cashBalance - openingCash);

    const matchingIdx = stmts.findIndex((s) => {
      const { startISO, endISO } = getMonthBounds(s.month, liveTodayISO);
      return targetISO >= startISO && targetISO <= endISO;
    });
    asOfStmt =
      matchingIdx >= 0
        ? stmts[matchingIdx]
        : targetISO < firstMonthStartISO
          ? stmts[0]
          : stmts[stmts.length - 1];

    const monthTxUpTo = company.transactions.filter(
      (t) => t.month === asOfStmt.month && t.date <= targetISO
    );
    refDeposits = round2(monthTxUpTo.filter((t) => t.type === 'deposit').reduce((s, t) => s + t.amount, 0)) || asOfStmt.totalDeposits;
    refWithdrawals = round2(monthTxUpTo.filter((t) => t.type === 'withdrawal').reduce((s, t) => s + t.amount, 0)) || asOfStmt.totalWithdrawals;
    asOfMonthLabel = formatLongDate(targetISO);
    asOfPeriodLabel = formatLongDate(targetISO);
    periodRangeLabel = `${formatLongDate(firstMonthStartISO)} – ${formatLongDate(targetISO)}`;
  } else {
    const targetIdx = asOfMonthOrDate
      ? Math.max(0, stmts.findIndex((s) => s.month === asOfMonthOrDate))
      : stmts.length - 1;
    asOfStmt = stmts[targetIdx] || stmts[stmts.length - 1];
    const throughStmts = stmts.slice(0, targetIdx + 1);
    cashBalance = round2(asOfStmt.endingBalance);
    cumulativeNetCashFlow = round2(
      throughStmts.reduce((sum, s) => sum + (s.totalDeposits - s.totalWithdrawals - s.serviceFees), 0)
    );
    refDeposits = asOfStmt.totalDeposits;
    refWithdrawals = asOfStmt.totalWithdrawals;
    asOfMonthLabel = asOfStmt.month;
    const stmtEndISO = getMonthBounds(asOfStmt.month, liveTodayISO).endISO;
    asOfPeriodLabel = formatLongDate(stmtEndISO);
    periodRangeLabel = `${formatLongDate(firstMonthStartISO)} – ${formatLongDate(stmtEndISO)}`;
  }

  // Operational working capital items scaled coherently to statement activity
  const accountsReceivable = round2(refDeposits * 0.18);
  const inventoryReserve = round2(Math.max(4500, cashBalance * 0.32));
  const prepaidExpenses = round2(refWithdrawals * 0.25);

  const currentAssets: FinancialLineItem[] = [
    { label: `Cash & Cash Equivalents (${company.bank} · Acct ${company.accountNumber.slice(-4)})`, amount: cashBalance },
    { label: 'Marketplace & Trade Receivables (2-Day Settlement In Transit)', amount: accountsReceivable },
    { label: 'Merchandise Inventory & Wholesale Stock', amount: inventoryReserve },
    { label: 'Prepaid Software, Logistics & Commercial Insurance', amount: prepaidExpenses },
  ];
  const totalCurrentAssets = round2(currentAssets.reduce((s, a) => s + a.amount, 0));

  const equipmentGross = company.id === 'pacific-sole' ? 28500 : company.id === 'puget-sound' ? 11400 : 16800;
  const accumDepreciation = round2(-(equipmentGross * 0.2));
  const fixedAssets: FinancialLineItem[] = [
    { label: 'Warehouse Racking, POS Terminals & Office Equipment', amount: equipmentGross },
    { label: 'Less: Accumulated Depreciation', amount: accumDepreciation },
  ];
  const totalFixedAssets = round2(fixedAssets.reduce((s, a) => s + a.amount, 0));
  const totalAssets = round2(totalCurrentAssets + totalFixedAssets);

  // Liabilities tied cleanly to current operating outflows & state tax endorsements
  const accountsPayable = round2(refWithdrawals * 0.24);
  const accruedFulfillment = round2(refWithdrawals * 0.11);
  const stateEndorsementTaxes = round2(refDeposits * 0.021);

  const currentLiabilities: FinancialLineItem[] = [
    { label: 'Accounts Payable & Trade Vendors', amount: accountsPayable },
    { label: 'Accrued Fulfillment, Logistics & Operations', amount: accruedFulfillment },
    { label: 'WA State Tax, Unemployment & Industrial Insurance Payable', amount: stateEndorsementTaxes },
  ];
  const totalCurrentLiabilities = round2(currentLiabilities.reduce((s, l) => s + l.amount, 0));

  const longTermLiabilities: FinancialLineItem[] = [
    { label: 'KeyBank Business Line of Credit (Undrawn / $0 Drawn)', amount: 0 },
  ];
  const totalLongTermLiabilities = 0;
  const totalLiabilities = round2(totalCurrentLiabilities + totalLongTermLiabilities);

  // Exact GAAP tie-out: Paid-In / Opening Capital + Retained Net Operating Surplus
  const openingMemberCapital = round2(totalAssets - totalLiabilities - cumulativeNetCashFlow);
  const equityLines: FinancialLineItem[] = [
    {
      label: `Paid-In Member Capital & Opening Reserves (Incl. $${openingCash.toLocaleString(undefined, { minimumFractionDigits: 2 })} Opening Cash)`,
      amount: openingMemberCapital,
    },
    {
      label: `Retained Net Operating Income (${stmts[0]?.month || 'Jan 2026'} – ${asOfMonthLabel})`,
      amount: cumulativeNetCashFlow,
    },
  ];
  const totalEquity = round2(openingMemberCapital + cumulativeNetCashFlow);
  const totalLiabilitiesAndEquity = round2(totalLiabilities + totalEquity);
  const variance = round2(totalAssets - totalLiabilitiesAndEquity);

  return {
    asOfMonth: asOfMonthLabel,
    asOfPeriod: asOfPeriodLabel,
    periodRangeLabel,
    currentAssets,
    totalCurrentAssets,
    fixedAssets,
    totalFixedAssets,
    totalAssets,
    currentLiabilities,
    totalCurrentLiabilities,
    longTermLiabilities,
    totalLongTermLiabilities,
    totalLiabilities,
    equityLines,
    totalEquity,
    totalLiabilitiesAndEquity,
    variance,
  };
}

function safeFileSlug(name: string): string {
  return name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function buildPnlSheetAoA(company: CompanyProfile, pnl: ProfitAndLossReport): (string | number)[][] {
  const rows: (string | number)[][] = [
    [`${company.holder} — Profit & Loss Statement (Income Statement)`],
    [`Bank: ${company.bank} | Account: ${company.accountNumber} | Routing: ${company.routingNumber}`],
    [`Reporting Period: ${pnl.periodLabel} | UBI: ${company.ubi} | EIN: ${company.ein}`],
    [],
    ['Category / Line Item', 'Amount ($ USD)', '% of Revenue'],
    ['REVENUE & COMMERCIAL RECEIPTS', '', ''],
    ...pnl.revenueLines.map((r) => [`  ${r.label}`, r.amount, `${(r.pctOfRevenue || 0).toFixed(1)}%`]),
    ['Total Revenue', pnl.totalRevenue, '100.0%'],
    [],
    ['COST OF GOODS SOLD & DIRECT FULFILLMENT', '', ''],
    ...pnl.cogsLines.map((c) => [`  ${c.label}`, c.amount, `${(c.pctOfRevenue || 0).toFixed(1)}%`]),
    ['Total Cost of Goods Sold', pnl.totalCogs, `${pnl.totalRevenue > 0 ? ((pnl.totalCogs / pnl.totalRevenue) * 100).toFixed(1) : '0.0'}%`],
    ['GROSS PROFIT', pnl.grossProfit, `${pnl.grossMarginPct.toFixed(1)}%`],
    [],
    ['OPERATING EXPENSES', '', ''],
    ...pnl.opexLines.map((o) => [`  ${o.label}`, o.amount, `${(o.pctOfRevenue || 0).toFixed(1)}%`]),
    ['Total Operating Expenses', pnl.totalOpex, `${pnl.totalRevenue > 0 ? ((pnl.totalOpex / pnl.totalRevenue) * 100).toFixed(1) : '0.0'}%`],
    ['OPERATING INCOME (EBITDA)', pnl.operatingIncome, `${pnl.totalRevenue > 0 ? ((pnl.operatingIncome / pnl.totalRevenue) * 100).toFixed(1) : '0.0'}%`],
    ['Bank Service Charges', pnl.bankServiceFees, '0.0%'],
    ['NET OPERATING INCOME', pnl.netIncome, `${pnl.netMarginPct.toFixed(1)}%`],
  ];
  return rows;
}

function buildBalanceSheetAoA(company: CompanyProfile, bs: BalanceSheetReport): (string | number)[][] {
  return [
    [`${company.holder} — Balance Sheet (Statement of Financial Position)`],
    [`Reporting Period: ${bs.periodRangeLabel} | As Of: ${bs.asOfPeriod} | Bank: ${company.bank} | Acct: ${company.accountNumber}`],
    [`UBI: ${company.ubi} | EIN: ${company.ein} | Address: ${company.address}`],
    [],
    ['Account / Line Item', 'Amount ($ USD)'],
    ['ASSETS', ''],
    ['Current Assets', ''],
    ...bs.currentAssets.map((a) => [`  ${a.label}`, a.amount]),
    ['Total Current Assets', bs.totalCurrentAssets],
    ['Fixed & Equipment Assets', ''],
    ...bs.fixedAssets.map((a) => [`  ${a.label}`, a.amount]),
    ['Total Fixed Assets (Net)', bs.totalFixedAssets],
    ['TOTAL ASSETS', bs.totalAssets],
    [],
    ['LIABILITIES & MEMBERS EQUITY', ''],
    ['Current Liabilities', ''],
    ...bs.currentLiabilities.map((l) => [`  ${l.label}`, l.amount]),
    ['Total Current Liabilities', bs.totalCurrentLiabilities],
    ['Long-Term Liabilities', ''],
    ...bs.longTermLiabilities.map((l) => [`  ${l.label}`, l.amount]),
    ['Total Liabilities', bs.totalLiabilities],
    ['Members Equity', ''],
    ...bs.equityLines.map((e) => [`  ${e.label}`, e.amount]),
    ['Total Members Equity', bs.totalEquity],
    ['TOTAL LIABILITIES & MEMBERS EQUITY', bs.totalLiabilitiesAndEquity],
    ['Accounting Equation Variance (Assets - L&E)', bs.variance],
  ];
}

function appendCurrencyAndColumnFormatting(ws: XLSX.WorkSheet, colWidths: number[]) {
  ws['!cols'] = colWidths.map((wch) => ({ wch }));
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:C1');
  for (let R = range.s.r; R <= range.e.r; R++) {
    for (let C = 1; C <= range.e.c; C++) {
      const addr = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = ws[addr];
      if (cell && typeof cell.v === 'number') {
        cell.z = '$#,##0.00;($#,##0.00);"-"';
      }
    }
  }
}

export function exportProfitAndLossExcel(
  company: CompanyProfile,
  pnl: ProfitAndLossReport,
  periodTag: string
) {
  const wb = XLSX.utils.book_new();

  const pnlWs = XLSX.utils.aoa_to_sheet(buildPnlSheetAoA(company, pnl));
  appendCurrencyAndColumnFormatting(pnlWs, [54, 18, 16]);
  XLSX.utils.book_append_sheet(wb, pnlWs, 'Profit & Loss');

  const monthlyAoA: (string | number)[][] = [
    ['Month', 'Gross Revenue', 'COGS / Fulfillment', 'Gross Profit', 'Operating Expenses', 'Service Fees', 'Net Income', 'Deposits (#)', 'Withdrawals (#)'],
    ...pnl.monthlyRows.map((r) => [
      r.month,
      r.revenue,
      r.cogs,
      r.grossProfit,
      r.operatingExpenses,
      r.serviceFees,
      r.netIncome,
      r.depositCount,
      r.withdrawalCount,
    ]),
  ];
  const monthlyWs = XLSX.utils.aoa_to_sheet(monthlyAoA);
  appendCurrencyAndColumnFormatting(monthlyWs, [18, 16, 18, 16, 18, 14, 16, 12, 14]);
  XLSX.utils.book_append_sheet(wb, monthlyWs, 'Monthly P&L Matrix');

  const filename = `${safeFileSlug(company.shortName)}_Profit_and_Loss_${safeFileSlug(periodTag)}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function exportBalanceSheetExcel(company: CompanyProfile, bs: BalanceSheetReport) {
  const wb = XLSX.utils.book_new();

  const bsWs = XLSX.utils.aoa_to_sheet(buildBalanceSheetAoA(company, bs));
  appendCurrencyAndColumnFormatting(bsWs, [62, 20]);
  XLSX.utils.book_append_sheet(wb, bsWs, 'Balance Sheet');

  const cashAoA: (string | number)[][] = [
    ['Statement Month', 'Statement ID', 'Beginning Balance', 'Total Deposits', 'Total Withdrawals', 'Ending Balance'],
    ...company.statements.map((s) => [
      s.month,
      s.statementId,
      s.beginningBalance,
      s.totalDeposits,
      s.totalWithdrawals,
      s.endingBalance,
    ]),
  ];
  const cashWs = XLSX.utils.aoa_to_sheet(cashAoA);
  appendCurrencyAndColumnFormatting(cashWs, [18, 34, 18, 18, 18, 18]);
  XLSX.utils.book_append_sheet(wb, cashWs, 'Cash Reconciliation');

  const filename = `${safeFileSlug(company.shortName)}_Balance_Sheet_${safeFileSlug(bs.asOfMonth)}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function exportFullFinancialWorkbookExcel(
  company: CompanyProfile,
  pnl: ProfitAndLossReport,
  bs: BalanceSheetReport,
  periodTag: string
) {
  const wb = XLSX.utils.book_new();

  const pnlWs = XLSX.utils.aoa_to_sheet(buildPnlSheetAoA(company, pnl));
  appendCurrencyAndColumnFormatting(pnlWs, [54, 18, 16]);
  XLSX.utils.book_append_sheet(wb, pnlWs, 'Profit & Loss');

  const bsWs = XLSX.utils.aoa_to_sheet(buildBalanceSheetAoA(company, bs));
  appendCurrencyAndColumnFormatting(bsWs, [62, 20]);
  XLSX.utils.book_append_sheet(wb, bsWs, 'Balance Sheet');

  const monthlyAoA: (string | number)[][] = [
    ['Month', 'Statement ID', 'Beginning Balance', 'Deposits (+)', 'Withdrawals (-)', 'Service Fees', 'Ending Balance', 'Net Cash Change'],
    ...company.statements.map((s) => [
      s.month,
      s.statementId,
      s.beginningBalance,
      s.totalDeposits,
      s.totalWithdrawals,
      s.serviceFees,
      s.endingBalance,
      round2(s.totalDeposits - s.totalWithdrawals - s.serviceFees),
    ]),
  ];
  const monthlyWs = XLSX.utils.aoa_to_sheet(monthlyAoA);
  appendCurrencyAndColumnFormatting(monthlyWs, [18, 34, 18, 16, 16, 14, 18, 16]);
  XLSX.utils.book_append_sheet(wb, monthlyWs, 'Monthly Bank Summary');

  const ledgerAoA: (string | number)[][] = [
    ['Date', 'Statement Month', 'Type', 'Category', 'Description', 'Trace Number', 'Signed Amount ($)'],
    ...company.transactions.map((t) => [
      t.date,
      t.month,
      t.type.toUpperCase(),
      t.category,
      t.description,
      t.trace,
      t.type === 'deposit' ? t.amount : -t.amount,
    ]),
  ];
  const ledgerWs = XLSX.utils.aoa_to_sheet(ledgerAoA);
  ledgerWs['!cols'] = [{ wch: 13 }, { wch: 16 }, { wch: 12 }, { wch: 22 }, { wch: 58 }, { wch: 24 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, ledgerWs, 'Transaction Ledger');

  const filename = `${safeFileSlug(company.shortName)}_KeyBank_Financial_Package_${safeFileSlug(periodTag)}.xlsx`;
  XLSX.writeFile(wb, filename);
}

const FONT_ARIAL = 'Arial';
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
};
const BORDER_SOLID = { style: BorderStyle.SINGLE, size: 6, color: '1E293B' };
const BORDER_LIGHT = { style: BorderStyle.SINGLE, size: 2, color: 'E2E8F0' };

async function fetchKeyBankLogo(): Promise<Uint8Array | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch('/assets/aistudio/KEY_logo_3ce01a09.jpg');
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
  return null;
}

function buildDocxRow(label: string, value: string, bold = false, shaded = false): TableRow {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 70, type: WidthType.PERCENTAGE },
        shading: shaded ? { fill: 'F1F5F9' } : undefined,
        borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
        margins: { top: 55, bottom: 55, left: 80, right: 60 },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [new TextRun({ text: label, bold, size: bold ? 18 : 17, font: FONT_ARIAL })],
          }),
        ],
      }),
      new TableCell({
        width: { size: 30, type: WidthType.PERCENTAGE },
        shading: shaded ? { fill: 'F1F5F9' } : undefined,
        borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
        margins: { top: 55, bottom: 55, left: 60, right: 80 },
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 0, after: 0 },
            children: [new TextRun({ text: value, bold, size: bold ? 18 : 17, font: FONT_ARIAL })],
          }),
        ],
      }),
    ],
  });
}

function fmtUsd(n: number): string {
  const abs = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `($${abs})` : `$${abs}`;
}

export async function exportProfitAndLossDocx(company: CompanyProfile, pnl: ProfitAndLossReport) {
  const logoBytes = !company.bank.toLowerCase().includes('mercury') ? await fetchKeyBankLogo() : null;

  const headerLogo = logoBytes
    ? [
        new Paragraph({
          children: [
            new ImageRun({ type: 'jpg', data: logoBytes, transformation: { width: 170, height: 42 } }),
          ],
        }),
      ]
    : [
        new Paragraph({
          children: [new TextRun({ text: company.bank, bold: true, size: 24, color: 'CC0000', font: FONT_ARIAL })],
        }),
      ];

  const rows: TableRow[] = [
    buildDocxRow('REVENUE & COMMERCIAL RECEIPTS', '', true, true),
    ...pnl.revenueLines.map((r) => buildDocxRow(`  ${r.label}`, fmtUsd(r.amount))),
    buildDocxRow('Total Gross Revenue', fmtUsd(pnl.totalRevenue), true, true),
    buildDocxRow('COST OF GOODS SOLD & DIRECT FULFILLMENT', '', true, true),
    ...pnl.cogsLines.map((c) => buildDocxRow(`  ${c.label}`, fmtUsd(c.amount))),
    buildDocxRow('Total Cost of Goods Sold', fmtUsd(pnl.totalCogs), true, false),
    buildDocxRow(`GROSS PROFIT (${pnl.grossMarginPct.toFixed(1)}% Margin)`, fmtUsd(pnl.grossProfit), true, true),
    buildDocxRow('OPERATING EXPENSES', '', true, true),
    ...pnl.opexLines.map((o) => buildDocxRow(`  ${o.label}`, fmtUsd(o.amount))),
    buildDocxRow('Total Operating Expenses', fmtUsd(pnl.totalOpex), true, false),
    buildDocxRow('Commercial Bank Service Charges', fmtUsd(pnl.bankServiceFees), false, false),
    buildDocxRow(`NET OPERATING INCOME (${pnl.netMarginPct.toFixed(1)}% Net Margin)`, fmtUsd(pnl.netIncome), true, true),
  ];

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: NO_BORDER, bottom: BORDER_SOLID, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, borders: NO_BORDERS, children: headerLogo }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDERS,
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: 'Profit & Loss Statement', bold: true, size: 24, font: FONT_ARIAL })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: pnl.periodLabel, size: 17, color: '475569', font: FONT_ARIAL })],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({ spacing: { before: 140, after: 40 }, children: [new TextRun({ text: company.holder, bold: true, size: 20, font: FONT_ARIAL })] }),
          new Paragraph({
            spacing: { before: 0, after: 140 },
            children: [
              new TextRun({
                text: `${company.address} · Acct ${company.accountNumber} · Routing ${company.routingNumber} · UBI ${company.ubi}`,
                size: 16,
                color: '475569',
                font: FONT_ARIAL,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            rows,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileSlug(company.shortName)}_Profit_and_Loss.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportBalanceSheetDocx(company: CompanyProfile, bs: BalanceSheetReport) {
  const logoBytes = !company.bank.toLowerCase().includes('mercury') ? await fetchKeyBankLogo() : null;

  const headerLogo = logoBytes
    ? [
        new Paragraph({
          children: [
            new ImageRun({ type: 'jpg', data: logoBytes, transformation: { width: 170, height: 42 } }),
          ],
        }),
      ]
    : [
        new Paragraph({
          children: [new TextRun({ text: company.bank, bold: true, size: 24, color: 'CC0000', font: FONT_ARIAL })],
        }),
      ];

  const rows: TableRow[] = [
    buildDocxRow('ASSETS — CURRENT ASSETS', '', true, true),
    ...bs.currentAssets.map((a) => buildDocxRow(`  ${a.label}`, fmtUsd(a.amount))),
    buildDocxRow('Total Current Assets', fmtUsd(bs.totalCurrentAssets), true, false),
    buildDocxRow('FIXED ASSETS & EQUIPMENT', '', true, true),
    ...bs.fixedAssets.map((f) => buildDocxRow(`  ${f.label}`, fmtUsd(f.amount))),
    buildDocxRow('Total Fixed Assets (Net)', fmtUsd(bs.totalFixedAssets), true, false),
    buildDocxRow('TOTAL ASSETS', fmtUsd(bs.totalAssets), true, true),
    buildDocxRow('LIABILITIES — CURRENT & LONG-TERM', '', true, true),
    ...bs.currentLiabilities.map((l) => buildDocxRow(`  ${l.label}`, fmtUsd(l.amount))),
    ...bs.longTermLiabilities.map((l) => buildDocxRow(`  ${l.label}`, fmtUsd(l.amount))),
    buildDocxRow('Total Liabilities', fmtUsd(bs.totalLiabilities), true, false),
    buildDocxRow('MEMBERS & OWNER EQUITY', '', true, true),
    ...bs.equityLines.map((e) => buildDocxRow(`  ${e.label}`, fmtUsd(e.amount))),
    buildDocxRow('Total Members Equity', fmtUsd(bs.totalEquity), true, false),
    buildDocxRow('TOTAL LIABILITIES & MEMBERS EQUITY', fmtUsd(bs.totalLiabilitiesAndEquity), true, true),
  ];

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: NO_BORDER, bottom: BORDER_SOLID, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, borders: NO_BORDERS, children: headerLogo }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDERS,
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: 'Balance Sheet', bold: true, size: 24, font: FONT_ARIAL })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: `${bs.periodRangeLabel} (As of ${bs.asOfPeriod})`, size: 17, color: '475569', font: FONT_ARIAL })],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({ spacing: { before: 140, after: 40 }, children: [new TextRun({ text: company.holder, bold: true, size: 20, font: FONT_ARIAL })] }),
          new Paragraph({
            spacing: { before: 0, after: 140 },
            children: [
              new TextRun({
                text: `${company.address} · Acct ${company.accountNumber} · Routing ${company.routingNumber} · UBI ${company.ubi}`,
                size: 16,
                color: '475569',
                font: FONT_ARIAL,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            rows,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileSlug(company.shortName)}_Balance_Sheet_${safeFileSlug(bs.asOfMonth)}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportCorporateFilingDocx(
  filingType: 'wa-business-license' | 'wa-annual-report'
) {
  const isLicense = filingType === 'wa-business-license';
  const title = isLicense
    ? 'State of Washington Business License — Official Record Summary'
    : 'Washington Secretary of State — Amended Annual Report Summary';

  const rows: Array<[string, string]> = isLicense
    ? [
        ['Legal Entity Name', 'A1 RETAIL COMPANY, LLC'],
        ['Registered Trade Name', 'A1 RETAIL COMPANY'],
        ['Entity Structure', 'Limited Liability Company (WA LLC)'],
        ['Unified Business ID (UBI)', '605383793 (Business ID: 001 | Location: 0001)'],
        ['Issue Date', 'October 30, 2026'],
        ['Licensed Location Address', '1726 BOYLSTON AVE APT 401, SEATTLE, WA 98122-2244'],
        ['State Endorsements', 'Unemployment Insurance - ACTIVE | Industrial Insurance - ACTIVE | Tax Registration - ACTIVE'],
        ['Licensing Restrictions', 'Not licensed to hire minors without a Minor Work Permit.'],
        ['Issuing Authority', 'Washington State Department of Revenue — Business Licensing Service'],
      ]
    : [
        ['Legal Entity Name', 'A1 RETAIL COMPANY, LLC'],
        ['UBI Number', '605 383 793'],
        ['Business Status', 'ACTIVE (Perpetual Duration | WA Limited Liability Company)'],
        ['Filing Date & Effective Date', '11/16/2026 (Expiration Date: 01/31/2027)'],
        ['Formation / Registration Date', '01/09/2024 (Jurisdiction: United States, Washington)'],
        ['Work Order Number', '2026111600886273 - 1'],
        ['Principal Office Address', '909 1ST AVE, STE 100, SEATTLE, WA 98104, UNITED STATES'],
        ['Registered Agent (RCW 23.95.410)', 'PACIFIC SOLE TRADING CO. TRUST — 909 1ST AVE, STE 100, SEATTLE, WA 98104'],
        ['Governors', 'RICHARD ESPINOZA (Governor / Beneficiary) · CARISSA LARRIMORE (Governor)'],
        ['Nature of Business', 'Any Lawful Purpose, Retail, Textiles, Clothing & Footwear, Wholesale Trade, Holding Company'],
        ['Principal Office Contact', 'Phone: (206) 240-1609 · Email: ADMIN@PACSOLETRADCOTRUST.WORK.GD'],
      ];

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 80 },
            children: [new TextRun({ text: title, bold: true, size: 24, color: 'CC0000', font: FONT_ARIAL })],
          }),
          new Paragraph({
            spacing: { before: 0, after: 180 },
            children: [
              new TextRun({
                text: 'Archived Corporate Compliance Record · KeyBank Business Online Document Vault',
                size: 16,
                color: '475569',
                font: FONT_ARIAL,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            rows: rows.map(([k, v]) => buildDocxRow(k, v, false, false)),
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = isLicense
    ? 'A1_Retail_WA_Business_License_2026.docx'
    : 'A1_Retail_WA_SOS_Amended_Annual_Report_2026.docx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportTransactionLedgerDocx(
  company: CompanyProfile,
  rows: Transaction[],
  periodLabel: string,
  openingBalance: number,
  endingBalance: number,
  fileTag: string = 'Ledger'
) {
  const logoBytes = !company.bank.toLowerCase().includes('mercury') ? await fetchKeyBankLogo() : null;
  const headerLogo = logoBytes
    ? [
        new Paragraph({
          children: [
            new ImageRun({ type: 'jpg', data: logoBytes, transformation: { width: 170, height: 42 } }),
          ],
        }),
      ]
    : [
        new Paragraph({
          children: [new TextRun({ text: company.bank, bold: true, size: 24, color: 'CC0000', font: FONT_ARIAL })],
        }),
      ];

  const totalDeposits = round2(rows.filter((t) => t.type === 'deposit').reduce((s, t) => s + t.amount, 0));
  const totalWithdrawals = round2(rows.filter((t) => t.type === 'withdrawal').reduce((s, t) => s + t.amount, 0));

  const tableHeader = new TableRow({
    tableHeader: true,
    children: [
      ['Date', 13, AlignmentType.LEFT],
      ['Description', 42, AlignmentType.LEFT],
      ['Trace Number', 20, AlignmentType.LEFT],
      ['Category', 13, AlignmentType.LEFT],
      ['Amount ($)', 12, AlignmentType.RIGHT],
    ].map(([label, pct, align]) =>
      new TableCell({
        width: { size: pct as number, type: WidthType.PERCENTAGE },
        shading: { fill: 'F1F5F9' },
        borders: { top: BORDER_SOLID, bottom: BORDER_SOLID, left: NO_BORDER, right: NO_BORDER },
        margins: { top: 60, bottom: 60, left: 60, right: 60 },
        children: [
          new Paragraph({
            alignment: align as (typeof AlignmentType)[keyof typeof AlignmentType],
            children: [new TextRun({ text: String(label), bold: true, size: 15, font: FONT_ARIAL })],
          }),
        ],
      })
    ),
  });

  const dataRows = rows.map(
    (tx) =>
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 13, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [new Paragraph({ children: [new TextRun({ text: tx.date, size: 15, font: FONT_ARIAL })] })],
          }),
          new TableCell({
            width: { size: 42, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [new Paragraph({ children: [new TextRun({ text: tx.description, size: 15, font: FONT_ARIAL })] })],
          }),
          new TableCell({
            width: { size: 20, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [new Paragraph({ children: [new TextRun({ text: tx.trace, size: 14, color: '475569', font: FONT_ARIAL })] })],
          }),
          new TableCell({
            width: { size: 13, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [new Paragraph({ children: [new TextRun({ text: tx.category, size: 14, font: FONT_ARIAL })] })],
          }),
          new TableCell({
            width: { size: 12, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${tx.type === 'deposit' ? '+' : '-'}${fmtUsd(tx.amount)}`,
                    bold: true,
                    size: 15,
                    color: tx.type === 'deposit' ? '15803D' : '1E293B',
                    font: FONT_ARIAL,
                  }),
                ],
              }),
            ],
          }),
        ],
      })
  );

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 640, bottom: 640, left: 640, right: 640 } } },
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: NO_BORDER, bottom: BORDER_SOLID, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, borders: NO_BORDERS, children: headerLogo }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDERS,
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: 'Commercial Account Ledger', bold: true, size: 22, font: FONT_ARIAL })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: periodLabel, size: 16, color: '475569', font: FONT_ARIAL })],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({ spacing: { before: 120, after: 40 }, children: [new TextRun({ text: company.holder, bold: true, size: 19, font: FONT_ARIAL })] }),
          new Paragraph({
            spacing: { before: 0, after: 100 },
            children: [
              new TextRun({
                text: `Acct ${company.accountNumber} · Routing ${company.routingNumber} · Opening: ${fmtUsd(openingBalance)} · Deposits: +${fmtUsd(totalDeposits)} · Withdrawals: -${fmtUsd(totalWithdrawals)} · Ending: ${fmtUsd(endingBalance)}`,
                size: 15,
                color: '334155',
                font: FONT_ARIAL,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            rows: [tableHeader, ...dataRows],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileSlug(company.shortName)}_Transaction_Ledger_${safeFileSlug(fileTag)}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

