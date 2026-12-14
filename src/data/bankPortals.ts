import { CompanyId } from './types';

export type BankPortalId = 'keybank' | 'wells-fargo' | 'novo';

export interface BankPortalConfig {
  id: BankPortalId;
  name: string;
  shortName: string;
  tagline: string;
  accountMeta: string;
  destinationTab: string;
  defaultCompanyId?: CompanyId;
  accentHex: string;
  accentHoverHex: string;
  secondaryRuleHex?: string;
  surfaceTintHex: string;
  supportLabel: string;
  supportValue: string;
  highlights: string[];
  workspaceDescription: string;
}

export const BANK_PORTAL_STORAGE_KEY = 'a1_selected_bank_portal';
export const KEYBANK_ENTITY_STORAGE_KEY = 'a1_selected_keybank_entity';

export const BANK_PORTALS: BankPortalConfig[] = [
  {
    id: 'keybank',
    name: 'KeyBank Business Online',
    shortName: 'KeyBank',
    tagline: 'Commercial Checking · 2024–2026 Statements · P&L & Balance Sheets',
    accountMeta: 'Checking ••••5148 · Routing 125000574',
    destinationTab: 'overview',
    defaultCompanyId: 'a1-retail',
    accentHex: '#CC0000',
    accentHoverHex: '#A30000',
    surfaceTintHex: '#FDF4F4',
    supportLabel: 'Commercial Client Support',
    supportValue: '888-KEY4BIZ® (539-4249)',
    workspaceDescription:
      'Opens your KeyBank Business Online dashboard with monthly statements, transaction ledgers, audited 2024–2025 financials, bank verification letters, and voided checks.',
    highlights: [
      '2024, 2025 & 2026 YTD statements with PDF, Word & Excel exports',
      'Full general ledger, Profit & Loss, and Balance Sheet schedules',
      'Official bank verification letters and printable voided checks',
    ],
  },
  {
    id: 'wells-fargo',
    name: 'Wells Fargo Business',
    shortName: 'Wells Fargo',
    tagline: 'Navigate Checking · Market Rate Savings · Signify Card · Zelle®',
    accountMeta: 'Checking ••••4821 · Savings ••••9104 · Card ••••3318',
    destinationTab: 'wells-fargo',
    accentHex: '#D71E28',
    accentHoverHex: '#B31B24',
    secondaryRuleHex: '#FFCD41',
    surfaceTintHex: '#FEF5F5',
    supportLabel: 'Wells Fargo Business Banking',
    supportValue: '1-800-225-5935',
    workspaceDescription:
      'Opens your Wells Fargo Business Banking workspace with live account balances, Zelle® transfers, internal transfers, card payments, and banker appointments.',
    highlights: [
      'Navigate Business Checking, Savings, Signify® Card & BusinessLine®',
      'Send or request funds with Zelle® and manage internal transfers',
      'Export Wells Fargo account packages in PDF, Word, Excel & CSV',
    ],
  },
  {
    id: 'novo',
    name: 'Novo Business Banking',
    shortName: 'Novo',
    tagline: 'No-Fee Checking · $5M FDIC · Reserves · Invoicing · Check #2026',
    accountMeta: 'Checking ••••1530 · Routing 211370150 · 2 Months Open',
    destinationTab: 'novo-banking',
    accentHex: '#4F5BFF',
    accentHoverHex: '#3B46E6',
    surfaceTintHex: '#F5F6FF',
    supportLabel: 'Novo Business Support',
    supportValue: '(888) 700-6686 · support@novo.co',
    workspaceDescription:
      'Opens your Novo Business Banking app (Middlesex Federal Savings, F.A., Member FDIC) with $5M FDIC coverage, Novo Reserves, free invoicing, 2% cash back card, funding offers, and Check #2026 reconciliation.',
    highlights: [
      '2 open months (Nov & Dec 2026) + full 2026 KeyBank Check #2026 transfer',
      'Novo Reserves, free invoicing, W-2/1099 payroll & Novo Assist',
      '2% cash back card, Partner Perks, Funding & PDF/Word/Excel exports',
    ],
  },
];

export const KEYBANK_ENTITIES: Array<{ id: CompanyId; label: string; acctTail: string }> = [
  { id: 'a1-retail', label: 'A1 Retail Company, LLC', acctTail: '5148' },
  { id: 'pacific-sole', label: 'Pacific Sole Trading Co.', acctTail: '7741' },
  { id: 'puget-sound', label: 'Puget Sound Logistics LLC', acctTail: '9024' },
];

export function getBankPortalById(id: string | null | undefined): BankPortalConfig {
  return BANK_PORTALS.find((b) => b.id === id) || BANK_PORTALS[0];
}

export function loadStoredBankPortal(): BankPortalId {
  try {
    const raw = window.sessionStorage.getItem(BANK_PORTAL_STORAGE_KEY);
    if (raw === 'keybank' || raw === 'wells-fargo' || raw === 'novo') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted iframe contexts
  }
  return 'keybank';
}

export function saveStoredBankPortal(id: BankPortalId): void {
  try {
    window.sessionStorage.setItem(BANK_PORTAL_STORAGE_KEY, id);
  } catch {
    // Ignore storage access errors
  }
}

export function loadStoredKeyBankEntity(): CompanyId {
  try {
    const raw = window.sessionStorage.getItem(KEYBANK_ENTITY_STORAGE_KEY);
    if (raw === 'a1-retail' || raw === 'pacific-sole' || raw === 'puget-sound') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'a1-retail';
}

export function saveStoredKeyBankEntity(id: CompanyId): void {
  try {
    window.sessionStorage.setItem(KEYBANK_ENTITY_STORAGE_KEY, id);
  } catch {
    // Ignore storage access errors
  }
}
