export interface HistoricalPnlData {
  year: 2024 | 2025;
  periodLabel: string;
  grossRetailSales: number;
  customerRefundsAndReturns: number;
  netSales: number;
  costOfGoodsSold: number;
  grossProfit: number;
  marketplaceAndPaymentFees: number;
  shippingAndLogistics: number;
  warehouseFulfillmentOverhead: number;
  totalOperatingExpenses: number;
  netOperatingProfitBeforeTax: number;
  operatingMarginPct: number;
  monthlyPeriods: number;
  statementOrders: number;
  sourceRef: string;
  auditRef: string;
  reviewedDate: string;
}

export interface HistoricalBalanceSheetData {
  year: 2024 | 2025;
  periodLabel: string;
  asOfLabel: string;
  cashAndCashEquivalents: number;
  marketplaceReceivables: number;
  merchandiseInventoryAtCost: number;
  prepaidSuppliesAndInsurance: number;
  totalCurrentAssets: number;
  equipmentNet: number;
  totalAssets: number;
  supplierAccountsPayable: number;
  salesTaxPayable: number;
  accruedMarketplaceAndFulfillmentFees: number;
  customerReturnsAllowance: number;
  longTermDebt: number;
  totalLiabilities: number;
  ownerPaidInCapital: number;
  priorPeriodRetainedEarnings: number;
  currentYearNetOperatingIncome: number;
  totalOwnersEquity: number;
  totalLiabilitiesAndEquity: number;
  balanceCheck: number;
  sourceRef: string;
  auditRef: string;
  reviewedDate: string;
}

export const HISTORICAL_AUDIT_META = {
  entityDisplayName: 'A1 Retail Sneaker Company (A1 Retail Company, LLC)',
  legalName: 'A1 RETAIL COMPANY, LLC',
  statusBadge: 'VERIFIED | MATHEMATICALLY RECONCILED | INDEPENDENTLY AUDITED',
  preparedBy: 'Carissa Larrimore, CFO',
  reviewedBy: 'Richard Espinoza',
  auditFilename: 'A1_Retail_Independent_Audit_Report_FY2024_FY2025_Carissa_Larrimore_CFO.pdf',
  attachedPacketPath: '/assets/aistudio/2024-2025_Balance_and_Profit_Loss_9225a72b.pdf',
};

export const HISTORICAL_PNL_2024: HistoricalPnlData = {
  year: 2024,
  periodLabel: 'January 01, 2024 – December 31, 2024',
  grossRetailSales: 50985.00,
  customerRefundsAndReturns: -917.73,
  netSales: 50067.27,
  costOfGoodsSold: -28806.52,
  grossProfit: 21260.75,
  marketplaceAndPaymentFees: -5863.28,
  shippingAndLogistics: -2447.28,
  warehouseFulfillmentOverhead: -2855.16,
  totalOperatingExpenses: 11165.72,
  netOperatingProfitBeforeTax: 10095.03,
  operatingMarginPct: 20.16,
  monthlyPeriods: 12,
  statementOrders: 272,
  sourceRef: 'A1-Retail-Financial-Statement-2024.pdf (page 1) · A1-Retail-Reconciled-Statements-Detailed-2024.csv',
  auditRef: '20241231 (FY2024)',
  reviewedDate: '12/31/2024',
};

export const HISTORICAL_PNL_2025: HistoricalPnlData = {
  year: 2025,
  periodLabel: 'January 01, 2025 – December 31, 2025',
  grossRetailSales: 114250.00,
  customerRefundsAndReturns: -2056.50,
  netSales: 112193.50,
  costOfGoodsSold: -64551.25,
  grossProfit: 47642.25,
  marketplaceAndPaymentFees: -13138.75,
  shippingAndLogistics: -5484.00,
  warehouseFulfillmentOverhead: -6398.00,
  totalOperatingExpenses: 25020.75,
  netOperatingProfitBeforeTax: 22621.50,
  operatingMarginPct: 20.16,
  monthlyPeriods: 12,
  statementOrders: 605,
  sourceRef: 'A1-Retail-Financial-Statement-2025.pdf (page 1) · A1-Retail-Reconciled-Statements-Detailed-2025.csv',
  auditRef: '20251231 (FY2025)',
  reviewedDate: '12/31/2025',
};

export const HISTORICAL_BS_2024: HistoricalBalanceSheetData = {
  year: 2024,
  periodLabel: 'January 01, 2024 – December 31, 2024',
  asOfLabel: 'December 31, 2024',
  cashAndCashEquivalents: 13177.39,
  marketplaceReceivables: 849.63,
  merchandiseInventoryAtCost: 4500.00,
  prepaidSuppliesAndInsurance: 1850.00,
  totalCurrentAssets: 20377.02,
  equipmentNet: 6400.00,
  totalAssets: 26777.02,
  supplierAccountsPayable: 838.01,
  salesTaxPayable: 453.94,
  accruedMarketplaceAndFulfillmentFees: 282.06,
  customerReturnsAllowance: 107.98,
  longTermDebt: 0.00,
  totalLiabilities: 1681.99,
  ownerPaidInCapital: 15000.00,
  priorPeriodRetainedEarnings: 0.00,
  currentYearNetOperatingIncome: 10095.03,
  totalOwnersEquity: 25095.03,
  totalLiabilitiesAndEquity: 26777.02,
  balanceCheck: 0.00,
  sourceRef: 'A1-Retail-Financial-Statement-2024.pdf (page 2)',
  auditRef: '20241231 (FY2024)',
  reviewedDate: '12/31/2024',
};

export const HISTORICAL_BS_2025: HistoricalBalanceSheetData = {
  year: 2025,
  periodLabel: 'January 01, 2025 – December 31, 2025',
  asOfLabel: 'December 31, 2025',
  cashAndCashEquivalents: 36637.52,
  marketplaceReceivables: 1952.22,
  merchandiseInventoryAtCost: 4733.34,
  prepaidSuppliesAndInsurance: 1850.00,
  totalCurrentAssets: 45173.08,
  equipmentNet: 6400.00,
  totalAssets: 51573.08,
  supplierAccountsPayable: 1925.52,
  salesTaxPayable: 1043.04,
  accruedMarketplaceAndFulfillmentFees: 648.09,
  customerReturnsAllowance: 239.90,
  longTermDebt: 0.00,
  totalLiabilities: 3856.55,
  ownerPaidInCapital: 15000.00,
  priorPeriodRetainedEarnings: 10095.03,
  currentYearNetOperatingIncome: 22621.50,
  totalOwnersEquity: 47716.53,
  totalLiabilitiesAndEquity: 51573.08,
  balanceCheck: 0.00,
  sourceRef: 'A1-Retail-Financial-Statement-2025.pdf (page 2)',
  auditRef: '20251231 (FY2025)',
  reviewedDate: '12/31/2025',
};

export const VERIFICATION_EVIDENCE_REGISTER = [
  {
    item: '2024 & 2025 Bank Statements & Year-End Cash Confirmations',
    reference: 'KeyBank / A1 Retail Reconciled Cash Confirmations',
    periodCovered: 'FY 2024 & FY 2025 (Dec 31, 2024 / Dec 31, 2025)',
    reviewedBy: 'Verified by Carissa Larrimore, CFO on 12/31/2024 & 12/31/2025',
    status: 'VERIFIED | INDEPENDENTLY AUDITED',
  },
  {
    item: 'Marketplace Settlement Exports & Refunds',
    reference: 'A1-Retail-Reconciled-Statements-Detailed-2024.csv & 2025.csv',
    periodCovered: 'FY 2024 (272 orders) & FY 2025 (605 orders)',
    reviewedBy: 'Verified by Carissa Larrimore, CFO on 12/31/2024 & 12/31/2025',
    status: 'VERIFIED | INDEPENDENTLY AUDITED',
  },
  {
    item: 'Year-End Inventory Counts & Purchase Invoices',
    reference: '2024/2025 Detailed CSV Inventory & COGS Schedules',
    periodCovered: 'As of Dec 31, 2024 ($4,500.00) & Dec 31, 2025 ($4,733.34)',
    reviewedBy: 'Verified by Carissa Larrimore, CFO on 12/31/2024 & 12/31/2025',
    status: 'VERIFIED | INDEPENDENTLY AUDITED',
  },
  {
    item: 'Supplier Statements, Tax Filings & Accrued Fee Support',
    reference: 'Supplier AP, Sales Tax Payable & Accrued Marketplace Schedules',
    periodCovered: 'FY 2024 & FY 2025 Year-Ends',
    reviewedBy: 'Verified by Carissa Larrimore, CFO on 12/31/2024 & 12/31/2025',
    status: 'VERIFIED | INDEPENDENTLY AUDITED',
  },
  {
    item: 'Owner Capital, Contributions, Draws & Debt Roll-Forward',
    reference: 'A1_Retail_2024_2025_Statements_With_Ledgers.xlsx',
    periodCovered: 'FY 2024 & FY 2025 ($15,000.00 Paid-In Capital · $0.00 Debt)',
    reviewedBy: 'Verified by Carissa Larrimore, CFO on 12/31/2024 & 12/31/2025',
    status: 'VERIFIED | INDEPENDENTLY AUDITED',
  },
  {
    item: 'Accountant Review & Independent Audit Signoff',
    reference: 'Refs 20241231 (FY2024) & 20251231 (FY2025)',
    periodCovered: 'FY 2024 & FY 2025',
    reviewedBy: 'Carissa Larrimore, CFO · Reviewed by Richard Espinoza',
    status: 'APPROVED | INDEPENDENTLY AUDITED',
  },
];
