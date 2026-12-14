export * from './types';
import { CompanyId, CompanyProfile, StatementSummary, Transaction, AccountInfo } from './types';
import { a1CompanyProfile, a1Statements, a1Transactions } from './a1RetailData';
import { pacificSoleCompanyProfile, pacificSoleStatements, pacificSoleTransactions } from './pacificSoleData';
import { pugetSoundCompanyProfile, pugetSoundStatements, pugetSoundTransactions } from './pugetSoundData';
import { formatLongDate, getEffectiveStatementEndISO } from '../utils/dateUtils';

const BASE_COMPANIES: Record<CompanyId, CompanyProfile> = {
  'a1-retail': a1CompanyProfile,
  'pacific-sole': pacificSoleCompanyProfile,
  'puget-sound': pugetSoundCompanyProfile,
};

function resolveCompanyForDate(profile: CompanyProfile, now: Date = new Date()): CompanyProfile {
  const decEndISO = getEffectiveStatementEndISO('December 2026', now);
  if (!decEndISO) return profile;

  const hasDecStatement = profile.statements.some(s => s.month === 'December 2026');
  if (!hasDecStatement) {
    return profile;
  }

  // Filter out future-dated December 2026 transactions beyond the current login date
  const activeTransactions = profile.transactions.filter(tx => {
    if (tx.month === 'December 2026') {
      return tx.date <= decEndISO;
    }
    return true;
  });

  const decEndLong = formatLongDate(decEndISO);
  const activeStatements: StatementSummary[] = profile.statements.map((stmt) => {
    if (stmt.month !== 'December 2026') return stmt;

    const decTx = activeTransactions.filter(tx => tx.month === 'December 2026');
    const deposits = decTx.filter(tx => tx.type === 'deposit');
    const withdrawals = decTx.filter(tx => tx.type === 'withdrawal');

    const totalDeposits = Number(deposits.reduce((sum, tx) => sum + tx.amount, 0).toFixed(2));
    const totalWithdrawals = Number(withdrawals.reduce((sum, tx) => sum + tx.amount, 0).toFixed(2));
    const endingBalance = Number((stmt.beginningBalance + totalDeposits - totalWithdrawals).toFixed(2));
    const dynamicPageCount = decTx.length > 16 ? 4 : 3;

    const periodLabel = `December 01, 2026 - ${decEndLong}`;
    const isMonthClosed = decEndISO >= '2026-12-31';

    return {
      ...stmt,
      period: periodLabel,
      totalDeposits,
      depositCount: deposits.length,
      totalWithdrawals,
      withdrawalCount: withdrawals.length,
      endingBalance,
      pageCount: dynamicPageCount,
      policyNotice: isMonthClosed
        ? `KeyBank Commercial Update (December 2026): Statement closed through ${decEndLong}. Year-end holiday retail & commercial settlement verification and Beneficial Ownership compliance finalized.`
        : `KeyBank Commercial Update (December 2026): Statement current and updated as of ${decEndLong}. Real-time balance verification, year-end settlement acceleration, and Regulation CC funds availability active.`,
      lastPageDisclosures: `${stmt.lastPageDisclosures?.replace(/\s*\(Current Active Cycle[^)]*\)\.?$/, '') || 'KeyBank Enterprise Treasury Operations'} (Updated through ${decEndLong}).`,
    };
  });

  return {
    ...profile,
    statements: activeStatements,
    transactions: activeTransactions,
  };
}

export const companies: Record<CompanyId, CompanyProfile> = BASE_COMPANIES;

export function getCompaniesList(now: Date = new Date()): CompanyProfile[] {
  return [
    resolveCompanyForDate(a1CompanyProfile, now),
    resolveCompanyForDate(pacificSoleCompanyProfile, now),
    resolveCompanyForDate(pugetSoundCompanyProfile, now),
  ];
}

export const companiesList: CompanyProfile[] = getCompaniesList();

export const defaultCompanyId: CompanyId = 'a1-retail';

export function getCompany(id: CompanyId | string, now: Date = new Date()): CompanyProfile {
  const base = id in BASE_COMPANIES ? BASE_COMPANIES[id as CompanyId] : a1CompanyProfile;
  return resolveCompanyForDate(base, now);
}

// Backward compatibility exports
export const accountInfo: AccountInfo = {
  holder: a1CompanyProfile.holder,
  managingMember: a1CompanyProfile.managingMember,
  address: a1CompanyProfile.address,
  street: a1CompanyProfile.street,
  suite: a1CompanyProfile.suite,
  cityStateZip: a1CompanyProfile.cityStateZip,
  ein: a1CompanyProfile.ein,
  ubi: a1CompanyProfile.ubi,
  type: a1CompanyProfile.type,
  status: a1CompanyProfile.status,
  phone: a1CompanyProfile.phone,
  email: a1CompanyProfile.email,
  bank: a1CompanyProfile.bank,
  accountNumber: a1CompanyProfile.accountNumber,
  primaryChecking: a1CompanyProfile.primaryChecking,
  routingNumber: a1CompanyProfile.routingNumber,
  commercialCenter: a1CompanyProfile.commercialCenter,
  accountProductName: a1CompanyProfile.accountProductName
};

export const statementSummaries: StatementSummary[] = a1Statements;
export const transactions: Transaction[] = a1Transactions;
