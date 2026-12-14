export type MonthName = 
  | 'January 2026' 
  | 'February 2026'
  | 'March 2026'
  | 'April 2026' 
  | 'May 2026' 
  | 'June 2026' 
  | 'July 2026' 
  | 'August 2026' 
  | 'September 2026' 
  | 'October 2026'
  | 'November 2026'
  | 'December 2026';

export interface Transaction {
  id: string;
  date: string;
  description: string;
  trace: string;
  category: string;
  amount: number;
  type: 'deposit' | 'withdrawal';
  month: MonthName;
}

export interface StatementSummary {
  month: MonthName;
  statementId: string;
  period: string;
  beginningBalance: number;
  totalDeposits: number;
  depositCount: number;
  totalWithdrawals: number;
  withdrawalCount: number;
  serviceFees: number;
  endingBalance: number;
  policyNotice?: string;
  lastPageDisclosures?: string;
  pageCount: number;
  pdfUrl?: string;
}

export interface AccountInfo {
  holder: string;
  managingMember: string;
  address: string;
  street: string;
  suite: string;
  cityStateZip: string;
  ein: string;
  ubi: string;
  type: string;
  status: string;
  phone: string;
  email: string;
  bank: string;
  accountNumber: string;
  primaryChecking: string;
  routingNumber: string;
  commercialCenter: string;
  accountProductName: string;
}

export type CompanyId = 'a1-retail' | 'pacific-sole' | 'puget-sound';

export interface CompanyProfile extends AccountInfo {
  id: CompanyId;
  name: string;
  shortName: string;
  badge: string;
  tagline: string;
  statements: StatementSummary[];
  transactions: Transaction[];
}
