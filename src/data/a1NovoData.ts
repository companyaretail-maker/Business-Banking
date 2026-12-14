import { CompanyProfile, StatementSummary, Transaction } from './types';
import { getCompany } from './statementsData';
import { formatLongDate, getEffectiveStatementEndISO } from '../utils/dateUtils';

export interface NovoCheckTransferMeta {
  checkNumber: string;
  checkDateISO: string;
  checkDateLong: string;
  clearedDateLong: string;
  payerName: string;
  payerBank: string;
  payerAccountNumber: string;
  payerAccountMasked: string;
  payerRoutingNumber: string;
  payeeName: string;
  payeeBank: string;
  payeeAccountNumber: string;
  payeeRoutingNumber: string;
  transferAmount: number;
  amountInWords: string;
  memo: string;
  traceNumber: string;
  micrLine: string;
  keyBankPeriodLabel: string;
  keyBank2026OpeningBalance: number;
  keyBank2026TotalDeposits: number;
  keyBank2026TotalWithdrawals: number;
  keyBank2026NetChange: number;
  keyBank2026EndingBalance: number;
  keyBank2026MonthsCount: number;
  keyBank2026TransactionCount: number;
  novoOpeningDateISO: string;
  novoOpeningDateLong: string;
  monthsOpenCount: number;
  monthsOpenLabel: string;
  initialFundingBalance: number;
  currentNovoBalance: number;
}

export interface NovoBankingBundle {
  profile: CompanyProfile;
  transferMeta: NovoCheckTransferMeta;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function underThousandToWords(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} Hundred`);
  }
  if (rem >= 20) {
    const t = Math.floor(rem / 10);
    const o = rem % 10;
    parts.push(o > 0 ? `${TENS[t]}-${ONES[o]}` : TENS[t]);
  } else if (rem > 0) {
    parts.push(ONES[rem]);
  }
  return parts.join(' ');
}

export function amountToCheckWords(amount: number): string {
  const safe = Math.max(0, round2(amount));
  const dollars = Math.floor(safe);
  const cents = Math.round((safe - dollars) * 100);

  let words = '';
  if (dollars === 0) {
    words = 'Zero';
  } else {
    const millions = Math.floor(dollars / 1_000_000);
    const thousands = Math.floor((dollars % 1_000_000) / 1_000);
    const rest = dollars % 1_000;
    const chunks: string[] = [];
    if (millions > 0) chunks.push(`${underThousandToWords(millions)} Million`);
    if (thousands > 0) chunks.push(`${underThousandToWords(thousands)} Thousand`);
    if (rest > 0) chunks.push(underThousandToWords(rest));
    words = chunks.join(' ');
  }

  const centsStr = String(cents).padStart(2, '0');
  return `${words} and ${centsStr}/100 Dollars`;
}

/**
 * Dynamically builds the Novo Business Checking profile for A1 Retail Company, LLC:
 * - Account open for 2 months: November 2026 (opened Nov 01, 2026) and December 2026 (through live login date).
 * - Full 2026 KeyBank balance transferred in one single check (#2026) deposited into Novo.
 */
export function getNovoBankingBundle(loginDate: Date = new Date()): NovoBankingBundle {
  const keyBank = getCompany('a1-retail', loginDate);
  const liveEndISO = getEffectiveStatementEndISO('December 2026', loginDate) || '2026-12-11';
  const liveEndLong = formatLongDate(liveEndISO);

  // Determine exact KeyBank 2026 figures as of the live login date
  const firstStmt = keyBank.statements[0];
  const latestStmt = keyBank.statements[keyBank.statements.length - 1];

  const keyBank2026OpeningBalance = firstStmt ? round2(firstStmt.beginningBalance) : 5000;
  const keyBank2026TotalDeposits = round2(
    keyBank.statements.reduce((sum, s) => sum + s.totalDeposits, 0)
  );
  const keyBank2026TotalWithdrawals = round2(
    keyBank.statements.reduce((sum, s) => sum + s.totalWithdrawals, 0)
  );
  const keyBank2026NetChange = round2(keyBank2026TotalDeposits - keyBank2026TotalWithdrawals);
  const keyBank2026EndingBalance = latestStmt
    ? round2(latestStmt.endingBalance)
    : round2(keyBank2026OpeningBalance + keyBank2026NetChange);

  // Check deposit date: live login date within December 2026
  const checkDepositISO = liveEndISO;
  const checkDepositLong = liveEndLong;
  const decEndLong = liveEndLong;

  const initialFundingBalance = 500.0;
  const transferAmount = keyBank2026EndingBalance;
  const currentNovoBalance = round2(initialFundingBalance + transferAmount);

  const novoAccountNumber = '100489271530';
  const novoRoutingNumber = '211370150';
  const checkNumber = '2026';

  const transactions: Transaction[] = [
    {
      id: 'novo-nov-01',
      date: '2026-11-02',
      month: 'November 2026',
      description: 'ACH INITIAL ACCOUNT OPENING DEPOSIT — A1 RETAIL COMPANY, LLC',
      type: 'deposit',
      amount: 500.0,
      category: 'Account Opening Funding',
      trace: 'NOVO-OPEN-2026110201',
    },
    {
      id: 'novo-nov-02',
      date: '2026-11-05',
      month: 'November 2026',
      description: 'NOVO EXTERNAL BANK LINK MICRO-DEPOSIT CREDIT (KEYBANK N.A.)',
      type: 'deposit',
      amount: 0.14,
      category: 'Bank Verification',
      trace: 'NOVO-LINK-2026110501',
    },
    {
      id: 'novo-nov-03',
      date: '2026-11-05',
      month: 'November 2026',
      description: 'NOVO EXTERNAL BANK LINK MICRO-DEPOSIT REVERSAL (KEYBANK N.A.)',
      type: 'withdrawal',
      amount: 0.14,
      category: 'Bank Verification',
      trace: 'NOVO-LINK-2026110502',
    },
    {
      id: 'novo-dec-01',
      date: checkDepositISO,
      month: 'December 2026',
      description: `MOBILE CHECK DEPOSIT #${checkNumber} — FULL 2026 KEYBANK TREASURY TRANSFER (A1 RETAIL COMPANY, LLC · ACCT ••••${keyBank.accountNumber.slice(-4)})`,
      type: 'deposit',
      amount: transferAmount,
      category: '2026 Single-Check Transfer',
      trace: `NOVO-CHK${checkNumber}-${keyBank.accountNumber}`,
    },
  ];

  const statements: StatementSummary[] = [
    {
      statementId: 'novo-2026-11',
      month: 'November 2026',
      period: 'November 01, 2026 - November 30, 2026',
      beginningBalance: 0.0,
      totalDeposits: 500.14,
      totalWithdrawals: 0.14,
      serviceFees: 0.0,
      endingBalance: initialFundingBalance,
      depositCount: 2,
      withdrawalCount: 1,
      pageCount: 2,
      policyNotice:
        'Welcome to Novo Business Checking (banking services provided by Middlesex Federal Savings, F.A., Member FDIC). Account opened November 01, 2026 with $0.00 monthly maintenance fees and external KeyBank account link verified.',
    },
    {
      statementId: 'novo-2026-12',
      month: 'December 2026',
      period: `December 01, 2026 - ${decEndLong}`,
      beginningBalance: initialFundingBalance,
      totalDeposits: transferAmount,
      totalWithdrawals: 0.0,
      serviceFees: 0.0,
      endingBalance: currentNovoBalance,
      depositCount: 1,
      withdrawalCount: 0,
      pageCount: 2,
      policyNotice: `Single commercial check #${checkNumber} for $${transferAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} representing the entire 2026 KeyBank treasury balance (January 01, 2026 – ${decEndLong}) deposited and credited to Novo Business Checking with $0.00 deposit fee.`,
    },
  ];

  const profile: CompanyProfile = {
    ...keyBank,
    name: 'A1 Retail Company LLC — Novo',
    shortName: 'A1 Retail Novo',
    holder: 'A1 RETAIL COMPANY, LLC',
    accountNumber: novoAccountNumber,
    routingNumber: novoRoutingNumber,
    bank: 'Novo · Middlesex Federal Savings, F.A., Member FDIC',
    accountProductName: 'Novo Business Checking',
    phone: '(888) 700-6686',
    email: 'a1retailco00@gmail.com',
    badge: 'Novo Business Checking · 2 Months Open',
    tagline: 'Novo Business Checking · Middlesex Federal Savings, F.A., Member FDIC · 2 Months Open',
    statements,
    transactions,
  };

  const transferMeta: NovoCheckTransferMeta = {
    checkNumber,
    checkDateISO: checkDepositISO,
    checkDateLong: checkDepositLong,
    clearedDateLong: checkDepositLong,
    payerName: 'A1 RETAIL COMPANY, LLC',
    payerBank: 'KeyBank National Association',
    payerAccountNumber: keyBank.accountNumber,
    payerAccountMasked: `••••${keyBank.accountNumber.slice(-4)}`,
    payerRoutingNumber: keyBank.routingNumber,
    payeeName: 'A1 RETAIL COMPANY, LLC (NOVO BUSINESS CHECKING)',
    payeeBank: 'Novo · Middlesex Federal Savings, F.A., Member FDIC',
    payeeAccountNumber: novoAccountNumber,
    payeeRoutingNumber: novoRoutingNumber,
    transferAmount,
    amountInWords: amountToCheckWords(transferAmount),
    memo: `Full 2026 KeyBank Balance Transfer (Jan 01, 2026 – ${decEndLong})`,
    traceNumber: `NOVO-CHK${checkNumber}-${keyBank.accountNumber}`,
    micrLine: `⑆${keyBank.routingNumber}⑆  ${keyBank.accountNumber}⑈  ${checkNumber}`,
    keyBankPeriodLabel: `January 01, 2026 – ${decEndLong}`,
    keyBank2026OpeningBalance,
    keyBank2026TotalDeposits,
    keyBank2026TotalWithdrawals,
    keyBank2026NetChange,
    keyBank2026EndingBalance,
    keyBank2026MonthsCount: keyBank.statements.length,
    keyBank2026TransactionCount: keyBank.transactions.length,
    novoOpeningDateISO: '2026-11-01',
    novoOpeningDateLong: 'November 01, 2026',
    monthsOpenCount: 2,
    monthsOpenLabel: 'November 2026 – December 2026 (2 Months Open)',
    initialFundingBalance,
    currentNovoBalance,
  };

  return { profile, transferMeta };
}
