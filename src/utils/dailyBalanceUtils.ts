import { StatementSummary, Transaction } from '../data/types';

export interface DailyBalanceEntry {
  id: string;
  isoDate: string;
  displayDate: string;
  activitySummary: string;
  depositsTotal: number;
  withdrawalsTotal: number;
  netFlow: number;
  endingBalance: number;
  isOpening?: boolean;
  isClosing?: boolean;
}

export interface DailyBalanceSummary {
  entries: DailyBalanceEntry[];
  averageLedgerBalance: number;
  averageCollectedBalance: number;
  minimumLedgerBalance: number;
  maximumLedgerBalance: number;
  openingBalance: number;
  closingBalance: number;
  netChange: number;
}

const MONTH_NAME_TO_INDEX: Record<string, number> = {
  january: 0,
  february: 1,
  febuary: 1,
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

function toCents(n: number): number {
  return Math.round((Number(n) || 0) * 100);
}

function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

function formatShortMonthDay(iso: string): string {
  const parts = iso.split('-');
  if (parts.length === 3) {
    return `${parseInt(parts[1], 10)}-${parts[2]}`;
  }
  return iso;
}

function resolveCycleBounds(stmt: StatementSummary, sortedTx: Transaction[]): { startISO: string; endISO: string } {
  // Check period text like "January 01, 2026 - January 31, 2026"
  const dateMatches = stmt.period.match(/([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/g);
  if (dateMatches && dateMatches.length >= 2) {
    const parseMatch = (str: string): string | null => {
      const m = str.match(/([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/);
      if (!m) return null;
      const monthIdx = MONTH_NAME_TO_INDEX[m[1].toLowerCase()];
      if (monthIdx === undefined) return null;
      const day = String(parseInt(m[2], 10)).padStart(2, '0');
      const month = String(monthIdx + 1).padStart(2, '0');
      return `${m[3]}-${month}-${day}`;
    };
    const s = parseMatch(dateMatches[0]);
    const e = parseMatch(dateMatches[dateMatches.length - 1]);
    if (s && e) return { startISO: s, endISO: e };
  }

  // Fallback to month label
  const monthText = String(stmt.month || '').toLowerCase();
  const yearMatch = monthText.match(/\b(20\d{2})\b/);
  const yearNum = yearMatch ? parseInt(yearMatch[1], 10) : 2026;
  for (const [name, idx] of Object.entries(MONTH_NAME_TO_INDEX)) {
    if (monthText.includes(name)) {
      const monthStr = String(idx + 1).padStart(2, '0');
      const lastDay = new Date(yearNum, idx + 1, 0).getDate();
      return {
        startISO: `${yearNum}-${monthStr}-01`,
        endISO: `${yearNum}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
      };
    }
  }

  if (sortedTx.length > 0) {
    return {
      startISO: sortedTx[0].date,
      endISO: sortedTx[sortedTx.length - 1].date,
    };
  }

  return { startISO: '2026-01-01', endISO: '2026-01-31' };
}

export function computeDailyBalanceSummary(
  stmt: StatementSummary,
  transactions: Transaction[]
): DailyBalanceSummary {
  const sortedTx = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const { startISO, endISO } = resolveCycleBounds(stmt, sortedTx);

  const openingCents = toCents(stmt.beginningBalance);
  let runningCents = openingCents;

  // Group transactions chronologically by posting date
  const byDate = new Map<string, Transaction[]>();
  for (const tx of sortedTx) {
    const existing = byDate.get(tx.date);
    if (existing) {
      existing.push(tx);
    } else {
      byDate.set(tx.date, [tx]);
    }
  }

  const entries: DailyBalanceEntry[] = [
    {
      id: 'opening-balance',
      isoDate: startISO,
      displayDate: formatShortMonthDay(startISO),
      activitySummary: 'Opening Statement Balance',
      depositsTotal: 0,
      withdrawalsTotal: 0,
      netFlow: 0,
      endingBalance: fromCents(openingCents),
      isOpening: true,
    },
  ];

  let minCents = openingCents;
  let maxCents = openingCents;

  const dailyClosingMap = new Map<string, number>();
  dailyClosingMap.set(startISO, openingCents);

  for (const [date, dayTxs] of byDate.entries()) {
    let dayDepositsCents = 0;
    let dayWithdrawalsCents = 0;
    const descriptions: string[] = [];

    for (const tx of dayTxs) {
      const amtCents = toCents(tx.amount);
      if (tx.type === 'deposit') {
        dayDepositsCents += amtCents;
      } else {
        dayWithdrawalsCents += amtCents;
      }
      descriptions.push(tx.description);
    }

    const netDayCents = dayDepositsCents - dayWithdrawalsCents;
    runningCents += netDayCents;

    if (runningCents < minCents) minCents = runningCents;
    if (runningCents > maxCents) maxCents = runningCents;
    dailyClosingMap.set(date, runningCents);

    const summaryText =
      descriptions.length === 1
        ? descriptions[0]
        : `${descriptions[0]} (+${descriptions.length - 1} more item${descriptions.length - 1 > 1 ? 's' : ''})`;

    entries.push({
      id: `day-${date}`,
      isoDate: date,
      displayDate: formatShortMonthDay(date),
      activitySummary: summaryText,
      depositsTotal: fromCents(dayDepositsCents),
      withdrawalsTotal: fromCents(dayWithdrawalsCents),
      netFlow: fromCents(netDayCents),
      endingBalance: fromCents(runningCents),
    });
  }

  // Ensure closing balance reflects statement ending balance accurately
  const statementClosingCents = toCents(stmt.endingBalance);
  const lastEntry = entries[entries.length - 1];
  if (!lastEntry || lastEntry.isoDate !== endISO || lastEntry.isOpening) {
    entries.push({
      id: 'closing-balance',
      isoDate: endISO,
      displayDate: formatShortMonthDay(endISO),
      activitySummary: 'Closing Statement Balance',
      depositsTotal: 0,
      withdrawalsTotal: 0,
      netFlow: 0,
      endingBalance: fromCents(statementClosingCents),
      isClosing: true,
    });
  } else {
    lastEntry.endingBalance = fromCents(statementClosingCents);
    lastEntry.isClosing = true;
  }

  // True calendar day-weighted Average Daily Ledger Balance across startISO..endISO
  let avgLedgerCents = Math.round((openingCents + statementClosingCents) / 2);
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  if (sy && sm && sd && ey && em && ed) {
    const startDate = new Date(sy, sm - 1, sd);
    const endDate = new Date(ey, em - 1, ed);
    const dayMs = 86400000;
    const totalDays = Math.max(1, Math.min(366, Math.round((endDate.getTime() - startDate.getTime()) / dayMs) + 1));

    let currentDayCents = openingCents;
    let sumDayCents = 0;

    for (let i = 0; i < totalDays; i++) {
      const cur = new Date(startDate.getTime() + i * dayMs);
      const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
      if (dailyClosingMap.has(iso)) {
        currentDayCents = dailyClosingMap.get(iso)!;
      }
      sumDayCents += currentDayCents;
    }

    avgLedgerCents = Math.round(sumDayCents / totalDays);
  }

  const averageLedgerBalance = fromCents(avgLedgerCents);
  const averageCollectedBalance = fromCents(Math.round(avgLedgerCents * 0.985));

  return {
    entries,
    averageLedgerBalance,
    averageCollectedBalance,
    minimumLedgerBalance: fromCents(minCents),
    maximumLedgerBalance: fromCents(maxCents),
    openingBalance: fromCents(openingCents),
    closingBalance: fromCents(statementClosingCents),
    netChange: fromCents(statementClosingCents - openingCents),
  };
}
