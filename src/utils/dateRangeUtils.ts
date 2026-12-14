import { CompanyProfile, MonthName, StatementSummary, Transaction } from '../data/types';
import {
  countDaysInclusive,
  formatISODate,
  formatLongDate,
  isValidISODate,
  shiftISODate,
} from './dateUtils';

export type PeriodMode = 'ytd' | 'mtd' | 'single-month' | 'month-range' | 'custom-range';
export type FiscalYearView = '2024' | '2025' | '2026' | '2024-2025';

export const CHRONOLOGICAL_FISCAL_YEARS: Array<'2024' | '2025' | '2026'> = ['2024', '2025', '2026'];

export interface YearPeriodSummary {
  fiscalYear: FiscalYearView;
  startDate: string;
  endDate: string;
  rangeLabel: string;
  shortRangeLabel: string;
  asOfLabel: string;
  isLiveTillLoginDate: boolean;
}

export interface PeriodSelection {
  mode: PeriodMode;
  singleMonth: MonthName;
  fromMonth: MonthName;
  toMonth: MonthName;
  startDate: string;
  endDate: string;
}

export interface CompanyDateLimits {
  minISO: string;
  maxISO: string;
  firstMonth: MonthName;
  latestMonth: MonthName;
  availableMonths: MonthName[];
  dayCount: number;
}

export interface QuarterPreset {
  id: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  label: string;
  months: MonthName[];
}

export interface ResolvedPeriod {
  mode: PeriodMode;
  startDate: string;
  endDate: string;
  dayCount: number;
  label: string;
  shortTag: string;
  asOfMonth: MonthName;
  matchingStatements: StatementSummary[];
  transactions: Transaction[];
  openingBalance: number;
  totalDeposits: number;
  depositCount: number;
  totalWithdrawals: number;
  withdrawalCount: number;
  serviceFees: number;
  endingBalance: number;
  netChange: number;
  averageDailyBalance: number;
}

const MONTH_INDEX_MAP: Record<string, number> = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
};

const QUARTER_DEFINITIONS: Array<{ id: 'Q1' | 'Q2' | 'Q3' | 'Q4'; months: MonthName[] }> = [
  { id: 'Q1', months: ['January 2026', 'February 2026', 'March 2026'] },
  { id: 'Q2', months: ['April 2026', 'May 2026', 'June 2026'] },
  { id: 'Q3', months: ['July 2026', 'August 2026', 'September 2026'] },
  { id: 'Q4', months: ['October 2026', 'November 2026', 'December 2026'] },
];

export function getMonthBounds(
  monthName: string,
  liveTodayISO: string
): { startISO: string; endISO: string } {
  const lower = monthName.toLowerCase();
  const yearMatch = lower.match(/\b(20\d{2})\b/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : 2026;

  for (const [key, idx] of Object.entries(MONTH_INDEX_MAP)) {
    if (lower.includes(key)) {
      const mStr = String(idx + 1).padStart(2, '0');
      const lastDay = new Date(year, idx + 1, 0).getDate();
      const startISO = `${year}-${mStr}-01`;
      let endISO = `${year}-${mStr}-${String(lastDay).padStart(2, '0')}`;

      if (monthName === 'December 2026') {
        if (liveTodayISO < '2026-12-01') {
          endISO = '2026-12-01';
        } else if (liveTodayISO <= '2026-12-31') {
          endISO = liveTodayISO;
        } else {
          endISO = '2026-12-31';
        }
      }
      return { startISO, endISO };
    }
  }

  return { startISO: '2026-01-01', endISO: isValidISODate(liveTodayISO) ? liveTodayISO : '2026-12-31' };
}

export function getCompanyDateLimits(
  company: CompanyProfile,
  loginDate: Date = new Date()
): CompanyDateLimits {
  const liveTodayISO = formatISODate(loginDate);
  const availableMonths = company.statements.map((s) => s.month);
  const firstMonth = (availableMonths[0] || 'January 2026') as MonthName;
  const latestMonth = (availableMonths[availableMonths.length - 1] || 'December 2026') as MonthName;
  const minISO = getMonthBounds(firstMonth, liveTodayISO).startISO;
  const maxISO = getMonthBounds(latestMonth, liveTodayISO).endISO;
  return {
    minISO,
    maxISO,
    firstMonth,
    latestMonth,
    availableMonths,
    dayCount: countDaysInclusive(minISO, maxISO),
  };
}

export function getAvailableQuarters(company: CompanyProfile): QuarterPreset[] {
  const available = new Set(company.statements.map((s) => s.month));
  return QUARTER_DEFINITIONS.map((q) => {
    const valid = q.months.filter((m) => available.has(m));
    return {
      id: q.id,
      label: q.id,
      months: valid,
    };
  }).filter((q) => q.months.length > 0);
}

export function stepStatementMonth(
  company: CompanyProfile,
  currentMonth: MonthName,
  delta: -1 | 1
): MonthName {
  const months = company.statements.map((s) => s.month);
  if (months.length === 0) return currentMonth;
  const idx = months.indexOf(currentMonth);
  if (idx === -1) return months[months.length - 1];
  const nextIdx = Math.max(0, Math.min(months.length - 1, idx + delta));
  return months[nextIdx];
}

export function stepFiscalYear(
  current: FiscalYearView,
  delta: -1 | 1
): '2024' | '2025' | '2026' {
  if (current === '2024-2025') {
    return delta > 0 ? '2026' : '2024';
  }
  const idx = CHRONOLOGICAL_FISCAL_YEARS.indexOf(current);
  const nextIdx = Math.max(0, Math.min(CHRONOLOGICAL_FISCAL_YEARS.length - 1, idx + delta));
  return CHRONOLOGICAL_FISCAL_YEARS[nextIdx];
}

export function getYearPeriodSummary(
  fiscalYear: FiscalYearView,
  company: CompanyProfile,
  loginDate: Date = new Date()
): YearPeriodSummary {
  if (fiscalYear === '2024') {
    return {
      fiscalYear: '2024',
      startDate: '2024-01-01',
      endDate: '2024-12-31',
      rangeLabel: 'January 01, 2024 – December 31, 2024',
      shortRangeLabel: 'Jan 01 – Dec 31, 2024',
      asOfLabel: 'December 31, 2024',
      isLiveTillLoginDate: false,
    };
  }
  if (fiscalYear === '2025') {
    return {
      fiscalYear: '2025',
      startDate: '2025-01-01',
      endDate: '2025-12-31',
      rangeLabel: 'January 01, 2025 – December 31, 2025',
      shortRangeLabel: 'Jan 01 – Dec 31, 2025',
      asOfLabel: 'December 31, 2025',
      isLiveTillLoginDate: false,
    };
  }
  if (fiscalYear === '2024-2025') {
    return {
      fiscalYear: '2024-2025',
      startDate: '2024-01-01',
      endDate: '2025-12-31',
      rangeLabel: 'January 01, 2024 – December 31, 2025',
      shortRangeLabel: 'Jan 01, 2024 – Dec 31, 2025',
      asOfLabel: 'December 31, 2024 & December 31, 2025',
      isLiveTillLoginDate: false,
    };
  }

  const liveTodayISO = formatISODate(loginDate);
  const { minISO, maxISO } = getCompanyDateLimits(company, loginDate);
  const endDate =
    liveTodayISO >= minISO && liveTodayISO <= maxISO ? liveTodayISO : maxISO;
  const startLong = formatLongDate(minISO);
  const endLong = formatLongDate(endDate);
  const shortEnd = endLong.replace(/^([A-Za-z]{3})[a-z]+/, '$1');
  const shortStart = startLong.replace(/^([A-Za-z]{3})[a-z]+/, '$1').replace(/, \d{4}$/, '');

  return {
    fiscalYear: '2026',
    startDate: minISO,
    endDate,
    rangeLabel: `${startLong} – ${endLong}`,
    shortRangeLabel: `${shortStart} – ${shortEnd}`,
    asOfLabel: endLong,
    isLiveTillLoginDate: liveTodayISO >= minISO && liveTodayISO <= maxISO,
  };
}

function clampCustomDateRange(
  rawStart: string | undefined,
  rawEnd: string | undefined,
  minISO: string,
  maxISO: string
): { startDate: string; endDate: string } {
  const validStart = rawStart && isValidISODate(rawStart) ? rawStart : minISO;
  const validEnd = rawEnd && isValidISODate(rawEnd) ? rawEnd : maxISO;

  const orderedStart = validStart <= validEnd ? validStart : validEnd;
  const orderedEnd = validStart <= validEnd ? validEnd : validStart;

  // If the entire interval falls outside this entity's supported statement dates,
  // reset cleanly to the full entity window instead of collapsing to a single boundary day.
  if (orderedEnd < minISO || orderedStart > maxISO) {
    return { startDate: minISO, endDate: maxISO };
  }

  return {
    startDate: orderedStart < minISO ? minISO : orderedStart,
    endDate: orderedEnd > maxISO ? maxISO : orderedEnd,
  };
}

export function createPeriodSelection(
  mode: PeriodMode,
  company: CompanyProfile,
  loginDate: Date = new Date(),
  overrides?: Partial<PeriodSelection>
): PeriodSelection {
  const liveTodayISO = formatISODate(loginDate);
  const { minISO, maxISO, firstMonth, latestMonth, availableMonths } = getCompanyDateLimits(company, loginDate);

  if (mode === 'ytd') {
    const ytdEnd = liveTodayISO <= maxISO && liveTodayISO >= minISO ? liveTodayISO : maxISO;
    return {
      mode: 'ytd',
      singleMonth: latestMonth,
      fromMonth: firstMonth,
      toMonth: latestMonth,
      startDate: minISO,
      endDate: ytdEnd,
    };
  }

  if (mode === 'mtd') {
    const loginMonthStmt = company.statements.find((s) => {
      const b = getMonthBounds(s.month, liveTodayISO);
      return liveTodayISO >= b.startISO && liveTodayISO <= b.endISO;
    });
    const mtdMonth = (loginMonthStmt?.month || latestMonth) as MonthName;
    const mtdBounds = getMonthBounds(mtdMonth, liveTodayISO);
    const mtdEnd =
      liveTodayISO >= mtdBounds.startISO && liveTodayISO <= mtdBounds.endISO
        ? liveTodayISO
        : mtdBounds.endISO;
    return {
      mode: 'mtd',
      singleMonth: mtdMonth,
      fromMonth: mtdMonth,
      toMonth: mtdMonth,
      startDate: mtdBounds.startISO,
      endDate: mtdEnd,
    };
  }

  if (mode === 'single-month') {
    const targetMonth =
      overrides?.singleMonth && availableMonths.includes(overrides.singleMonth)
        ? overrides.singleMonth
        : latestMonth;
    const bounds = getMonthBounds(targetMonth, liveTodayISO);
    return {
      mode: 'single-month',
      singleMonth: targetMonth,
      fromMonth: targetMonth,
      toMonth: targetMonth,
      startDate: bounds.startISO,
      endDate: bounds.endISO,
    };
  }

  if (mode === 'month-range') {
    const rawFrom =
      overrides?.fromMonth && availableMonths.includes(overrides.fromMonth)
        ? overrides.fromMonth
        : firstMonth;
    const rawTo =
      overrides?.toMonth && availableMonths.includes(overrides.toMonth)
        ? overrides.toMonth
        : latestMonth;
    const fromIdx = availableMonths.indexOf(rawFrom);
    const toIdx = availableMonths.indexOf(rawTo);
    const orderedFrom = fromIdx <= toIdx ? rawFrom : rawTo;
    const orderedTo = fromIdx <= toIdx ? rawTo : rawFrom;

    const fromBounds = getMonthBounds(orderedFrom, liveTodayISO);
    const toBounds = getMonthBounds(orderedTo, liveTodayISO);

    return {
      mode: 'month-range',
      singleMonth: orderedTo,
      fromMonth: orderedFrom,
      toMonth: orderedTo,
      startDate: fromBounds.startISO,
      endDate: toBounds.endISO,
    };
  }

  // custom-range
  const { startDate, endDate } = clampCustomDateRange(
    overrides?.startDate,
    overrides?.endDate,
    minISO,
    maxISO
  );

  // Also infer closest matching months for smoother mode switching
  const matchingStmts = company.statements.filter((stmt) => {
    const b = getMonthBounds(stmt.month, liveTodayISO);
    return b.endISO >= startDate && b.startISO <= endDate;
  });

  return {
    mode: 'custom-range',
    singleMonth: (matchingStmts[matchingStmts.length - 1]?.month || latestMonth) as MonthName,
    fromMonth: (matchingStmts[0]?.month || firstMonth) as MonthName,
    toMonth: (matchingStmts[matchingStmts.length - 1]?.month || latestMonth) as MonthName,
    startDate,
    endDate,
  };
}

export function createTrailingDaysSelection(
  days: number,
  company: CompanyProfile,
  loginDate: Date = new Date()
): PeriodSelection {
  const { minISO, maxISO } = getCompanyDateLimits(company, loginDate);
  const shifted = shiftISODate(maxISO, -(Math.max(1, days) - 1));
  const startDate = shifted < minISO ? minISO : shifted;
  return createPeriodSelection('custom-range', company, loginDate, {
    startDate,
    endDate: maxISO,
  });
}

export function normalizePeriodForCompany(
  selection: PeriodSelection,
  company: CompanyProfile,
  loginDate: Date = new Date()
): PeriodSelection {
  return createPeriodSelection(selection.mode, company, loginDate, {
    singleMonth: selection.singleMonth,
    fromMonth: selection.fromMonth,
    toMonth: selection.toMonth,
    startDate: selection.startDate,
    endDate: selection.endDate,
  });
}

function round2(n: number): number {
  return Number((n || 0).toFixed(2));
}

export function computeCashBalanceAsOfDate(
  company: CompanyProfile,
  targetDateISO: string,
  inclusive: boolean = true,
  loginDate: Date = new Date()
): number {
  const initialOpening = company.statements[0]?.beginningBalance || 0;
  const sortedTx = [...company.transactions].sort((a, b) => a.date.localeCompare(b.date));

  let running = initialOpening;
  for (const tx of sortedTx) {
    const match = inclusive ? tx.date <= targetDateISO : tx.date < targetDateISO;
    if (!match) continue;
    running += tx.type === 'deposit' ? tx.amount : -tx.amount;
  }

  const liveTodayISO = formatISODate(loginDate);
  for (const stmt of company.statements) {
    if (!stmt.serviceFees) continue;
    const { endISO } = getMonthBounds(stmt.month, liveTodayISO);
    const feeApplies = inclusive ? endISO <= targetDateISO : endISO < targetDateISO;
    if (feeApplies) {
      running -= stmt.serviceFees;
    }
  }

  return round2(running);
}

export function resolvePeriodForCompany(
  company: CompanyProfile,
  selection: PeriodSelection,
  loginDate: Date = new Date()
): ResolvedPeriod {
  const liveTodayISO = formatISODate(loginDate);
  const normalized = normalizePeriodForCompany(selection, company, loginDate);
  const rawStart = normalized.startDate;
  const rawEnd = normalized.endDate;
  const startDate = rawStart <= rawEnd ? rawStart : rawEnd;
  const endDate = rawStart <= rawEnd ? rawEnd : rawStart;

  const filteredTx = company.transactions
    .filter((tx) => tx.date >= startDate && tx.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  const matchingStatements = company.statements.filter((stmt) => {
    const { startISO, endISO } = getMonthBounds(stmt.month, liveTodayISO);
    return endISO >= startDate && startISO <= endDate;
  });

  const openingBalance = computeCashBalanceAsOfDate(company, startDate, false, loginDate);
  const deposits = filteredTx.filter((t) => t.type === 'deposit');
  const withdrawals = filteredTx.filter((t) => t.type === 'withdrawal');
  const totalDeposits = round2(deposits.reduce((sum, t) => sum + t.amount, 0));
  const totalWithdrawals = round2(withdrawals.reduce((sum, t) => sum + t.amount, 0));

  const serviceFees = round2(
    matchingStatements.reduce((sum, stmt) => {
      const { endISO } = getMonthBounds(stmt.month, liveTodayISO);
      return endISO >= startDate && endISO <= endDate ? sum + stmt.serviceFees : sum;
    }, 0)
  );

  const endingBalance = round2(openingBalance + totalDeposits - totalWithdrawals - serviceFees);
  const netChange = round2(endingBalance - openingBalance);
  const dayCount = countDaysInclusive(startDate, endDate);

  // Day-weighted average daily balance over [startDate, endDate]
  let averageDailyBalance = round2((openingBalance + endingBalance) / 2);
  if (isValidISODate(startDate) && isValidISODate(endDate)) {
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const sDate = new Date(sy, sm - 1, sd);
    const totalDays = Math.max(1, Math.min(3660, dayCount));
    const dayNetMap = new Map<string, number>();
    for (const tx of filteredTx) {
      dayNetMap.set(tx.date, (dayNetMap.get(tx.date) || 0) + (tx.type === 'deposit' ? tx.amount : -tx.amount));
    }
    for (const stmt of matchingStatements) {
      if (!stmt.serviceFees) continue;
      const { endISO } = getMonthBounds(stmt.month, liveTodayISO);
      if (endISO >= startDate && endISO <= endDate) {
        dayNetMap.set(endISO, (dayNetMap.get(endISO) || 0) - stmt.serviceFees);
      }
    }
    let curBal = openingBalance;
    let accum = 0;
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate() + i);
      const iso = formatISODate(d);
      if (dayNetMap.has(iso)) {
        curBal = round2(curBal + (dayNetMap.get(iso) || 0));
      }
      accum += curBal;
    }
    averageDailyBalance = round2(accum / totalDays);
  }

  const lastMatchingMonth =
    matchingStatements[matchingStatements.length - 1]?.month ||
    company.statements[company.statements.length - 1]?.month ||
    'December 2026';

  let label = `${formatLongDate(startDate)} – ${formatLongDate(endDate)}`;
  let shortTag = `${startDate}_to_${endDate}`;
  if (normalized.mode === 'ytd') {
    label = `Year-to-Date (YTD): ${formatLongDate(startDate)} – ${formatLongDate(endDate)}`;
    shortTag = `YTD_${endDate}`;
  } else if (normalized.mode === 'mtd') {
    label = `Month-to-Date (MTD): ${formatLongDate(startDate)} – ${formatLongDate(endDate)}`;
    shortTag = `MTD_${endDate}`;
  } else if (normalized.mode === 'single-month') {
    label = `${normalized.singleMonth} (${formatLongDate(startDate)} – ${formatLongDate(endDate)})`;
    shortTag = normalized.singleMonth.replace(/\s+/g, '_');
  } else if (normalized.mode === 'month-range') {
    label = `${normalized.fromMonth} – ${normalized.toMonth} (${formatLongDate(startDate)} – ${formatLongDate(endDate)})`;
    shortTag = `${normalized.fromMonth.replace(/\s+/g, '_')}_to_${normalized.toMonth.replace(/\s+/g, '_')}`;
  }

  return {
    mode: normalized.mode,
    startDate,
    endDate,
    dayCount,
    label,
    shortTag,
    asOfMonth: lastMatchingMonth,
    matchingStatements,
    transactions: filteredTx,
    openingBalance,
    totalDeposits,
    depositCount: deposits.length,
    totalWithdrawals,
    withdrawalCount: withdrawals.length,
    serviceFees,
    endingBalance,
    netChange,
    averageDailyBalance,
  };
}
