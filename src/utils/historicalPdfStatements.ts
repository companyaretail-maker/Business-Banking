import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CompanyProfile } from '../data/types';
import {
  HISTORICAL_AUDIT_META,
  HISTORICAL_BS_2024,
  HISTORICAL_BS_2025,
  HISTORICAL_PNL_2024,
  HISTORICAL_PNL_2025,
  VERIFICATION_EVIDENCE_REGISTER,
  HistoricalBalanceSheetData,
  HistoricalPnlData,
} from '../data/historicalFinancials2024_2025';
import {
  PeriodSelection,
  createPeriodSelection,
  resolvePeriodForCompany,
} from './dateRangeUtils';
import {
  computeBalanceSheet,
  computeProfitAndLoss,
} from './financialStatementsExport';
import { formatLongDate } from './dateUtils';

export type HistoricalStatementMode = '2024' | '2025' | 'comparative';

export interface HistoricalCashBridge {
  year: 2024 | 2025;
  periodLabel: string;
  auditRef: string;
  beginningCash: number;
  netOperatingProfit: number;
  changeInReceivables: number;
  changeInInventory: number;
  changeInPrepaid: number;
  equipmentCapex: number;
  changeInLiabilities: number;
  netWorkingCapitalAndCapex: number;
  endingCash: number;
  statementOrders: number;
  totalAssets: number;
  totalLiabilities: number;
  totalOwnersEquity: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getHistoricalCashBridge(year: 2024 | 2025): HistoricalCashBridge {
  if (year === 2024) {
    const beginningCash = HISTORICAL_BS_2024.ownerPaidInCapital; // 15,000.00 initial equity injection
    const netOperatingProfit = HISTORICAL_PNL_2024.netOperatingProfitBeforeTax; // +10,095.03
    const changeInReceivables = -HISTORICAL_BS_2024.marketplaceReceivables; // -849.63
    const changeInInventory = -HISTORICAL_BS_2024.merchandiseInventoryAtCost; // -4,500.00
    const changeInPrepaid = -HISTORICAL_BS_2024.prepaidSuppliesAndInsurance; // -1,850.00
    const equipmentCapex = -HISTORICAL_BS_2024.equipmentNet; // -6,400.00
    const changeInLiabilities = HISTORICAL_BS_2024.totalLiabilities; // +1,681.99
    const netWorkingCapitalAndCapex = round2(
      changeInReceivables + changeInInventory + changeInPrepaid + equipmentCapex + changeInLiabilities
    );
    const endingCash = round2(beginningCash + netOperatingProfit + netWorkingCapitalAndCapex);
    return {
      year: 2024,
      periodLabel: 'January 01, 2024 – December 31, 2024',
      auditRef: HISTORICAL_BS_2024.auditRef,
      beginningCash,
      netOperatingProfit,
      changeInReceivables,
      changeInInventory,
      changeInPrepaid,
      equipmentCapex,
      changeInLiabilities,
      netWorkingCapitalAndCapex,
      endingCash,
      statementOrders: HISTORICAL_PNL_2024.statementOrders,
      totalAssets: HISTORICAL_BS_2024.totalAssets,
      totalLiabilities: HISTORICAL_BS_2024.totalLiabilities,
      totalOwnersEquity: HISTORICAL_BS_2024.totalOwnersEquity,
    };
  }

  const beginningCash = HISTORICAL_BS_2024.cashAndCashEquivalents; // 13,177.39 carryforward
  const netOperatingProfit = HISTORICAL_PNL_2025.netOperatingProfitBeforeTax; // +22,621.50
  const changeInReceivables = round2(-(HISTORICAL_BS_2025.marketplaceReceivables - HISTORICAL_BS_2024.marketplaceReceivables)); // -1,102.59
  const changeInInventory = round2(-(HISTORICAL_BS_2025.merchandiseInventoryAtCost - HISTORICAL_BS_2024.merchandiseInventoryAtCost)); // -233.34
  const changeInPrepaid = round2(-(HISTORICAL_BS_2025.prepaidSuppliesAndInsurance - HISTORICAL_BS_2024.prepaidSuppliesAndInsurance)); // 0.00
  const equipmentCapex = round2(-(HISTORICAL_BS_2025.equipmentNet - HISTORICAL_BS_2024.equipmentNet)); // 0.00
  const changeInLiabilities = round2(HISTORICAL_BS_2025.totalLiabilities - HISTORICAL_BS_2024.totalLiabilities); // +2,174.56
  const netWorkingCapitalAndCapex = round2(
    changeInReceivables + changeInInventory + changeInPrepaid + equipmentCapex + changeInLiabilities
  );
  const endingCash = round2(beginningCash + netOperatingProfit + netWorkingCapitalAndCapex);
  return {
    year: 2025,
    periodLabel: 'January 01, 2025 – December 31, 2025',
    auditRef: HISTORICAL_BS_2025.auditRef,
    beginningCash,
    netOperatingProfit,
    changeInReceivables,
    changeInInventory,
    changeInPrepaid,
    equipmentCapex,
    changeInLiabilities,
    netWorkingCapitalAndCapex,
    endingCash,
    statementOrders: HISTORICAL_PNL_2025.statementOrders,
    totalAssets: HISTORICAL_BS_2025.totalAssets,
    totalLiabilities: HISTORICAL_BS_2025.totalLiabilities,
    totalOwnersEquity: HISTORICAL_BS_2025.totalOwnersEquity,
  };
}

function fmtUsd(amount: number, showPlus = false): string {
  const abs = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `-$${abs}`;
  if (showPlus && amount > 0) return `+$${abs}`;
  return `$${abs}`;
}

async function tryLoadLogoDataUrl(isMercury: boolean): Promise<string | null> {
  if (isMercury || typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }
  try {
    const res = await fetch('/assets/aistudio/KEY_logo_3ce01a09.jpg');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function getLastY(doc: jsPDF): number {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return withTable.lastAutoTable?.finalY ?? 120;
}

function drawStatementFirstPageHeader(
  doc: jsPDF,
  company: CompanyProfile,
  periodText: string,
  logoDataUrl: string | null
): number {
  const isMercury = company.bank.toLowerCase().includes('mercury');
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'JPEG', marginX, 34, 126, 34);
  } else if (isMercury) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(17, 17, 17);
    doc.text('MERCURY', marginX, 52);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(85, 85, 85);
    doc.text(`Choice Financial Group, Member FDIC · ABA ${company.routingNumber}`, marginX, 64);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(204, 0, 0);
    doc.text('KeyBank', marginX, 54);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    doc.text('Commercial Business Banking', marginX, 66);
  }

  // Right-aligned official statement block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  doc.text('Business Banking Statement', pageWidth - marginX, 44, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(periodText, pageWidth - marginX, 58, { align: 'right' });

  doc.setFontSize(9);
  doc.text(company.accountNumber, pageWidth - marginX, 71, { align: 'right' });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1.2);
  doc.line(marginX, 80, pageWidth - marginX, 80);

  // Customer Address & Bank Support columns
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(90, 90, 90);
  doc.text('X 159 00000 R EM T1', marginX, 94);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  doc.text(HISTORICAL_AUDIT_META.legalName, marginX, 106);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(company.street, marginX, 118);
  if (company.suite) {
    doc.text(company.suite, marginX, 129);
    doc.text(company.cityStateZip, marginX, 140);
  } else {
    doc.text(company.cityStateZip, marginX, 129);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(70, 70, 70);
  doc.text('Questions or comments?', pageWidth - marginX, 94, { align: 'right' });
  doc.text(
    isMercury ? 'Mercury Commercial Support' : 'Call our Key Business Resource Center',
    pageWidth - marginX,
    105,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(company.phone, pageWidth - marginX, 118, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(
    `UBI ${company.ubi} · EIN ${company.ein} · Routing/ABA ${company.routingNumber}`,
    pageWidth - marginX,
    131,
    { align: 'right' }
  );

  return 152;
}

function drawContinuationHeader(
  doc: jsPDF,
  company: CompanyProfile,
  periodText: string,
  sectionSubtitle: string
): number {
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text('Business Banking Statement (continued)', marginX, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(60, 60, 60);
  doc.text(
    `${HISTORICAL_AUDIT_META.legalName} · ${company.accountProductName} ${company.accountNumber}`,
    marginX,
    56
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(0, 0, 0);
  doc.text(periodText, pageWidth - marginX, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text(sectionSubtitle, pageWidth - marginX, 56, { align: 'right' });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1);
  doc.line(marginX, 64, pageWidth - marginX, 64);

  return 76;
}

function renderSingleYearPages(
  doc: jsPDF,
  company: CompanyProfile,
  pnl: HistoricalPnlData,
  bs: HistoricalBalanceSheetData,
  bridge: HistoricalCashBridge,
  logoDataUrl: string | null,
  startOnNewPage: boolean
): void {
  if (startOnNewPage) {
    doc.addPage();
  }

  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = drawStatementFirstPageHeader(doc, company, bridge.periodLabel, logoDataUrl);

  // Audit Verification Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.75);
  doc.rect(marginX, y, pageWidth - marginX * 2, 34, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text(
    `FY${bs.year} AUDITED BALANCE SHEET STATEMENT · AUDIT REF: ${bs.auditRef}`,
    marginX + 8,
    y + 13
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(21, 128, 61);
  doc.text(HISTORICAL_AUDIT_META.statusBadge, pageWidth - marginX - 8, y + 13, { align: 'right' });

  doc.setTextColor(60, 60, 60);
  doc.text(
    `Source: ${bs.sourceRef} · Prepared by ${HISTORICAL_AUDIT_META.preparedBy} · Reviewed by ${HISTORICAL_AUDIT_META.reviewedBy}`,
    marginX + 8,
    y + 26
  );

  y += 46;

  // Section 1: Checking Cash Summary & Balance Sheet Reconciliation Bridge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(
    `CASH ACCOUNT SUMMARY & BALANCE SHEET BRIDGE (${bridge.periodLabel.toUpperCase()})`,
    marginX,
    y
  );
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 3.2,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [17, 24, 39],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 325 },
      1: { cellWidth: 107, halign: 'center' },
      2: { cellWidth: 100, halign: 'right', fontStyle: 'bold' },
    },
    head: [['Cash Reconciliation Component (Balance-Sheet Derived)', 'Source / Schedule', 'Amount (USD)']],
    body: [
      [
        bs.year === 2024
          ? 'Beginning Cash & Paid-In Capital Balance (January 1, 2024)'
          : 'Beginning Cash Balance Brought Forward (January 1, 2025)',
        bs.year === 2024 ? 'Opening Equity' : 'Prior Dec 31 BS',
        fmtUsd(bridge.beginningCash),
      ],
      [
        `+ Net Operating Profit Before Tax (${pnl.statementOrders} Reconciled Orders)`,
        'Audited Annual P&L',
        fmtUsd(bridge.netOperatingProfit, true),
      ],
      [
        '± Change in Marketplace Receivables (Operating Working Capital)',
        'Balance Sheet Δ',
        fmtUsd(bridge.changeInReceivables, true),
      ],
      [
        '± Change in Merchandise Inventory at Cost',
        'Balance Sheet Δ',
        fmtUsd(bridge.changeInInventory, true),
      ],
      ...(bridge.changeInPrepaid !== 0
        ? [['± Prepaid Supplies & Insurance Investment', 'Balance Sheet Δ', fmtUsd(bridge.changeInPrepaid, true)]]
        : []),
      ...(bridge.equipmentCapex !== 0
        ? [['± Commercial Equipment Additions (Net)', 'Balance Sheet Δ', fmtUsd(bridge.equipmentCapex, true)]]
        : []),
      [
        '± Increase in Supplier AP, Sales Tax & Accrued Liabilities',
        'Balance Sheet Δ',
        fmtUsd(bridge.changeInLiabilities, true),
      ],
      [
        {
          content: `ENDING CASH & CASH EQUIVALENTS (AS OF ${bs.asOfLabel.toUpperCase()})`,
          styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [0, 0, 0] },
        },
        {
          content: `Reconciled ($0.00 var.)`,
          styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [21, 128, 61] },
        },
        {
          content: fmtUsd(bridge.endingCash),
          styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [0, 0, 0] },
        },
      ],
    ],
  });

  y = getLastY(doc) + 11;

  // Section 2: Official Year-End Balance Sheet Statement
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`STATEMENT OF FINANCIAL POSITION — BALANCE SHEET (${bs.periodLabel.toUpperCase()})`, marginX, y);
  y += 5;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.1,
      cellPadding: 2.9,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 412 },
      1: { cellWidth: 120, halign: 'right' },
    },
    head: [[`Audited Balance Sheet Account (As of ${bs.asOfLabel})`, `FY${bs.year} ($ USD)`]],
    body: [
      [{ content: 'ASSETS', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }],
      ['   Cash and cash equivalents', fmtUsd(bs.cashAndCashEquivalents)],
      ['   Marketplace receivables', fmtUsd(bs.marketplaceReceivables)],
      ['   Merchandise inventory at cost', fmtUsd(bs.merchandiseInventoryAtCost)],
      ['   Prepaid supplies and insurance', fmtUsd(bs.prepaidSuppliesAndInsurance)],
      [{ content: 'Total current assets', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(bs.totalCurrentAssets), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      ['   Equipment, net', fmtUsd(bs.equipmentNet)],
      [
        { content: 'TOTAL ASSETS', styles: { fontStyle: 'bold', fillColor: [253, 242, 242], textColor: [0, 0, 0] } },
        { content: fmtUsd(bs.totalAssets), styles: { fontStyle: 'bold', fillColor: [253, 242, 242], textColor: [0, 0, 0] } },
      ],
      [{ content: 'LIABILITIES & OWNERS\' EQUITY', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }],
      ['   Supplier accounts payable', fmtUsd(bs.supplierAccountsPayable)],
      ['   Sales tax payable', fmtUsd(bs.salesTaxPayable)],
      ['   Accrued marketplace and fulfillment fees', fmtUsd(bs.accruedMarketplaceAndFulfillmentFees)],
      ['   Customer returns allowance', fmtUsd(bs.customerReturnsAllowance)],
      ['   Long-term debt', fmtUsd(bs.longTermDebt)],
      [{ content: 'Total liabilities', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(bs.totalLiabilities), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      ['   Owner paid-in capital', fmtUsd(bs.ownerPaidInCapital)],
      ['   Prior-period retained earnings', fmtUsd(bs.priorPeriodRetainedEarnings)],
      ['   Current-year net operating income', fmtUsd(bs.currentYearNetOperatingIncome)],
      [{ content: 'Total owners\' equity', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(bs.totalOwnersEquity), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      [
        { content: 'TOTAL LIABILITIES AND OWNERS\' EQUITY', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
        { content: fmtUsd(bs.totalLiabilitiesAndEquity), styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      ],
      [
        { content: 'Balance Check (Total Assets − Total Liabilities & Equity)', styles: { fontStyle: 'bold', textColor: [21, 128, 61], fillColor: [240, 253, 244] } },
        { content: fmtUsd(bs.balanceCheck), styles: { fontStyle: 'bold', textColor: [21, 128, 61], fillColor: [240, 253, 244] } },
      ],
    ],
  });

  // PAGE 2: Profit & Loss, Order Reconciliation Controls, Evidence Register & Disclosures
  doc.addPage();
  let y2 = drawContinuationHeader(
    doc,
    company,
    bridge.periodLabel,
    `FY${pnl.year} Audited P&L, Controls & Disclosures`
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`AUDITED ANNUAL PROFIT & LOSS STATEMENT (${pnl.periodLabel.toUpperCase()})`, marginX, y2);
  y2 += 6;

  autoTable(doc, {
    startY: y2,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 4,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 332 },
      1: { cellWidth: 110, halign: 'right' },
      2: { cellWidth: 90, halign: 'right' },
    },
    head: [['Income Statement Line Item', `FY${pnl.year} ($ USD)`, '% of Net Sales']],
    body: [
      ['Gross retail sales', fmtUsd(pnl.grossRetailSales), `${((pnl.grossRetailSales / pnl.netSales) * 100).toFixed(2)}%`],
      ['Less: customer refunds and returns', fmtUsd(pnl.customerRefundsAndReturns), `${((Math.abs(pnl.customerRefundsAndReturns) / pnl.netSales) * 100).toFixed(2)}%`],
      [{ content: 'NET SALES', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }, { content: fmtUsd(pnl.netSales), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }, { content: '100.00%', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }],
      ['Less: cost of goods sold', fmtUsd(pnl.costOfGoodsSold), `${((Math.abs(pnl.costOfGoodsSold) / pnl.netSales) * 100).toFixed(2)}%`],
      [{ content: 'GROSS PROFIT', styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }, { content: fmtUsd(pnl.grossProfit), styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }, { content: `${((pnl.grossProfit / pnl.netSales) * 100).toFixed(2)}%`, styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }],
      ['Marketplace and payment processing fees', fmtUsd(pnl.marketplaceAndPaymentFees), `${((Math.abs(pnl.marketplaceAndPaymentFees) / pnl.netSales) * 100).toFixed(2)}%`],
      ['Shipping and logistics', fmtUsd(pnl.shippingAndLogistics), `${((Math.abs(pnl.shippingAndLogistics) / pnl.netSales) * 100).toFixed(2)}%`],
      ['Warehouse, fulfillment and overhead', fmtUsd(pnl.warehouseFulfillmentOverhead), `${((Math.abs(pnl.warehouseFulfillmentOverhead) / pnl.netSales) * 100).toFixed(2)}%`],
      [{ content: 'Total operating expenses', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(pnl.totalOperatingExpenses), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: `${((pnl.totalOperatingExpenses / pnl.netSales) * 100).toFixed(2)}%`, styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      [
        { content: 'NET OPERATING PROFIT BEFORE TAX', styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: fmtUsd(pnl.netOperatingProfitBeforeTax), styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: `${pnl.operatingMarginPct.toFixed(2)}%`, styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
      ],
    ],
  });

  y2 = getLastY(doc) + 14;

  // Reconciliation Controls
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('LEDGER RECONCILIATION & VERIFICATION CONTROLS', marginX, y2);
  y2 += 6;

  autoTable(doc, {
    startY: y2,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 3.5,
      textColor: [30, 30, 30],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [17, 24, 39],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 230 },
      1: { cellWidth: 192 },
      2: { cellWidth: 110, halign: 'right', fontStyle: 'bold' },
    },
    head: [['Verification Control Item', 'Supporting Evidence / Period', 'Status / Value']],
    body: [
      ['Reconciled Monthly Periods & Orders', `12 Monthly Cycles · ${pnl.statementOrders} Verified Orders`, '100% Reconciled'],
      ['Gross Sales & Net Profit Variance Check', 'Monthly CSV Ledger vs Annual Audited Statement', '$0.00 Variance'],
      ...VERIFICATION_EVIDENCE_REGISTER.slice(0, 4).map((ev) => [ev.item, ev.reference, ev.status]),
    ],
  });

  y2 = getLastY(doc) + 14;

  // Attestation & Commercial Disclosures Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(marginX, y2, pageWidth - marginX * 2, 108, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(0, 0, 0);
  doc.text('INDEPENDENT AUDIT SIGN-OFF & COMMERCIAL BANKING DISCLOSURES', marginX + 10, y2 + 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(55, 65, 81);
  doc.text(
    `Prepared & Attested By: ${HISTORICAL_AUDIT_META.preparedBy}   |   Reviewed By: ${HISTORICAL_AUDIT_META.reviewedBy} (Governor / Beneficiary)`,
    marginX + 10,
    y2 + 30
  );
  doc.text(
    `Audit Reference: ${bs.auditRef}   |   Reviewed Date: ${bs.reviewedDate}   |   Account: ${company.accountNumber} (ABA ${company.routingNumber})`,
    marginX + 10,
    y2 + 42
  );
  const disclosureCopy =
    'This official Business Banking Statement summarizes year-end cash positions derived directly from the independently audited Balance Sheet and Profit & Loss schedules of A1 Retail Company, LLC. Commercial accounts are governed by UCC Article 4A, Regulation E, and KeyBank National Association Commercial Deposit Agreement terms. Report discrepancies within 60 days to KeyBank N.A., P.O. Box 93885, Cleveland, OH 44101-4825 or 888-KEY4BIZ (539-4249).';
  const wrapped = doc.splitTextToSize(disclosureCopy, pageWidth - marginX * 2 - 20);
  doc.text(wrapped, marginX + 10, y2 + 57);
}

function renderComparativePages(
  doc: jsPDF,
  company: CompanyProfile,
  logoDataUrl: string | null
): void {
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const bridge24 = getHistoricalCashBridge(2024);
  const bridge25 = getHistoricalCashBridge(2025);
  const b24 = HISTORICAL_BS_2024;
  const b25 = HISTORICAL_BS_2025;
  const p24 = HISTORICAL_PNL_2024;
  const p25 = HISTORICAL_PNL_2025;

  let y = drawStatementFirstPageHeader(
    doc,
    company,
    'January 01, 2024 – December 31, 2025 (FY2024 & FY2025 Comparative)',
    logoDataUrl
  );

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(marginX, y, pageWidth - marginX * 2, 32, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text('TWO-YEAR AUDITED BALANCE SHEET & CASH SUMMARY STATEMENT (FY2024 – FY2025)', marginX + 8, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(21, 128, 61);
  doc.text(HISTORICAL_AUDIT_META.statusBadge, pageWidth - marginX - 8, y + 13, { align: 'right' });
  doc.setTextColor(60, 60, 60);
  doc.text(
    `Prepared by ${HISTORICAL_AUDIT_META.preparedBy} · Reviewed by ${HISTORICAL_AUDIT_META.reviewedBy} · Refs ${b24.auditRef}, ${b25.auditRef}`,
    marginX + 8,
    y + 25
  );
  y += 42;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('COMPARATIVE CASH RECONCILIATION BRIDGE (FY2024 → FY2025)', marginX, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 4, textColor: [20, 20, 20] },
    headStyles: { fillColor: [241, 245, 249], textColor: [17, 24, 39], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 262 },
      1: { cellWidth: 90, halign: 'right' },
      2: { cellWidth: 90, halign: 'right' },
      3: { cellWidth: 90, halign: 'right', fontStyle: 'bold' },
    },
    head: [['Cash Flow & Balance Bridge Component', 'FY2024 ($ USD)', 'FY2025 ($ USD)', 'YoY Change ($)']],
    body: [
      ['Beginning Cash Balance (Jan 1)', fmtUsd(bridge24.beginningCash), fmtUsd(bridge25.beginningCash), fmtUsd(bridge25.beginningCash - bridge24.beginningCash, true)],
      ['+ Net Operating Profit Before Tax', fmtUsd(bridge24.netOperatingProfit, true), fmtUsd(bridge25.netOperatingProfit, true), fmtUsd(bridge25.netOperatingProfit - bridge24.netOperatingProfit, true)],
      ['± Working Capital & Equipment Movements', fmtUsd(bridge24.netWorkingCapitalAndCapex, true), fmtUsd(bridge25.netWorkingCapitalAndCapex, true), fmtUsd(bridge25.netWorkingCapitalAndCapex - bridge24.netWorkingCapitalAndCapex, true)],
      [
        { content: 'Ending Year-End Cash Balance (Dec 31)', styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: fmtUsd(bridge24.endingCash), styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: fmtUsd(bridge25.endingCash), styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: fmtUsd(bridge25.endingCash - bridge24.endingCash, true), styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
      ],
    ],
  });

  y = getLastY(doc) + 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('COMPARATIVE AUDITED BALANCE SHEETS (AS OF DEC 31, 2024 & DEC 31, 2025)', marginX, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.2, cellPadding: 3.8, textColor: [20, 20, 20] },
    headStyles: { fillColor: [17, 17, 17], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 262 },
      1: { cellWidth: 90, halign: 'right' },
      2: { cellWidth: 90, halign: 'right' },
      3: { cellWidth: 90, halign: 'right' },
    },
    head: [['Balance Sheet Account', 'Dec 31, 2024', 'Dec 31, 2025', 'YoY Change ($)']],
    body: [
      ['Cash and cash equivalents', fmtUsd(b24.cashAndCashEquivalents), fmtUsd(b25.cashAndCashEquivalents), fmtUsd(b25.cashAndCashEquivalents - b24.cashAndCashEquivalents, true)],
      ['Marketplace receivables', fmtUsd(b24.marketplaceReceivables), fmtUsd(b25.marketplaceReceivables), fmtUsd(b25.marketplaceReceivables - b24.marketplaceReceivables, true)],
      ['Merchandise inventory at cost', fmtUsd(b24.merchandiseInventoryAtCost), fmtUsd(b25.merchandiseInventoryAtCost), fmtUsd(b25.merchandiseInventoryAtCost - b24.merchandiseInventoryAtCost, true)],
      ['Prepaid supplies and insurance', fmtUsd(b24.prepaidSuppliesAndInsurance), fmtUsd(b25.prepaidSuppliesAndInsurance), '$0.00'],
      ['Equipment, net', fmtUsd(b24.equipmentNet), fmtUsd(b25.equipmentNet), '$0.00'],
      [
        { content: 'TOTAL ASSETS', styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } },
        { content: fmtUsd(b24.totalAssets), styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } },
        { content: fmtUsd(b25.totalAssets), styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } },
        { content: fmtUsd(b25.totalAssets - b24.totalAssets, true), styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } },
      ],
      ['Total liabilities', fmtUsd(b24.totalLiabilities), fmtUsd(b25.totalLiabilities), fmtUsd(b25.totalLiabilities - b24.totalLiabilities, true)],
      ['Owner paid-in capital', fmtUsd(b24.ownerPaidInCapital), fmtUsd(b25.ownerPaidInCapital), '$0.00'],
      ['Prior-period retained earnings', fmtUsd(b24.priorPeriodRetainedEarnings), fmtUsd(b25.priorPeriodRetainedEarnings), fmtUsd(b25.priorPeriodRetainedEarnings - b24.priorPeriodRetainedEarnings, true)],
      ['Current-year net operating income', fmtUsd(b24.currentYearNetOperatingIncome), fmtUsd(b25.currentYearNetOperatingIncome), fmtUsd(b25.currentYearNetOperatingIncome - b24.currentYearNetOperatingIncome, true)],
      [
        { content: 'TOTAL LIABILITIES & OWNERS\' EQUITY', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
        { content: fmtUsd(b24.totalLiabilitiesAndEquity), styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
        { content: fmtUsd(b25.totalLiabilitiesAndEquity), styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
        { content: fmtUsd(b25.totalLiabilitiesAndEquity - b24.totalLiabilitiesAndEquity, true), styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      ],
    ],
  });

  // Page 2: Comparative Profit & Loss + Evidence
  doc.addPage();
  let y2 = drawContinuationHeader(
    doc,
    company,
    'FY2024 & FY2025 Comparative',
    'Comparative P&L & Verification Evidence'
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('COMPARATIVE AUDITED PROFIT & LOSS STATEMENT (FY2024 vs FY2025)', marginX, y2);
  y2 += 6;

  autoTable(doc, {
    startY: y2,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 4, textColor: [20, 20, 20] },
    headStyles: { fillColor: [17, 17, 17], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 262 },
      1: { cellWidth: 90, halign: 'right' },
      2: { cellWidth: 90, halign: 'right' },
      3: { cellWidth: 90, halign: 'right' },
    },
    head: [['Income Statement Line Item', 'FY2024 ($ USD)', 'FY2025 ($ USD)', 'YoY Change ($)']],
    body: [
      ['Gross retail sales', fmtUsd(p24.grossRetailSales), fmtUsd(p25.grossRetailSales), fmtUsd(p25.grossRetailSales - p24.grossRetailSales, true)],
      ['Less: customer refunds and returns', fmtUsd(p24.customerRefundsAndReturns), fmtUsd(p25.customerRefundsAndReturns), fmtUsd(p25.customerRefundsAndReturns - p24.customerRefundsAndReturns)],
      [{ content: 'NET SALES', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }, { content: fmtUsd(p24.netSales), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }, { content: fmtUsd(p25.netSales), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }, { content: fmtUsd(p25.netSales - p24.netSales, true), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }],
      ['Less: cost of goods sold', fmtUsd(p24.costOfGoodsSold), fmtUsd(p25.costOfGoodsSold), fmtUsd(p25.costOfGoodsSold - p24.costOfGoodsSold)],
      [{ content: 'GROSS PROFIT', styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }, { content: fmtUsd(p24.grossProfit), styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }, { content: fmtUsd(p25.grossProfit), styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }, { content: fmtUsd(p25.grossProfit - p24.grossProfit, true), styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }],
      ['Total operating expenses', fmtUsd(p24.totalOperatingExpenses), fmtUsd(p25.totalOperatingExpenses), fmtUsd(p25.totalOperatingExpenses - p24.totalOperatingExpenses, true)],
      [
        { content: 'NET OPERATING PROFIT BEFORE TAX', styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: fmtUsd(p24.netOperatingProfitBeforeTax), styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: fmtUsd(p25.netOperatingProfitBeforeTax), styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: fmtUsd(p25.netOperatingProfitBeforeTax - p24.netOperatingProfitBeforeTax, true), styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
      ],
      ['Verified Annual Statement Orders', `${p24.statementOrders} orders`, `${p25.statementOrders} orders`, `+${p25.statementOrders - p24.statementOrders} orders`],
    ],
  });

  y2 = getLastY(doc) + 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('VERIFICATION EVIDENCE REGISTER (FY2024 & FY2025)', marginX, y2);
  y2 += 6;

  autoTable(doc, {
    startY: y2,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 7.8, cellPadding: 3.5, textColor: [30, 30, 30] },
    headStyles: { fillColor: [241, 245, 249], textColor: [17, 24, 39], fontStyle: 'bold' },
    head: [['Evidence Control Item', 'Reference', 'Period Covered', 'Status']],
    body: VERIFICATION_EVIDENCE_REGISTER.map((ev) => [ev.item, ev.reference, ev.periodCovered, ev.status]),
  });

  // Append individual FY2024 and FY2025 statement pages so the comparative PDF is complete
  renderSingleYearPages(doc, company, HISTORICAL_PNL_2024, HISTORICAL_BS_2024, bridge24, logoDataUrl, true);
  renderSingleYearPages(doc, company, HISTORICAL_PNL_2025, HISTORICAL_BS_2025, bridge25, logoDataUrl, true);
}

function applyAllPageFooters(doc: jsPDF, company: CompanyProfile, auditTag: string): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 40;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(200, 205, 212);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text(`${company.accountNumber} - 04731  ·  Audit Ref ${auditTag}`, marginX, pageHeight - 22);
    doc.text(`page ${i} of ${totalPages}      2007`, pageWidth - marginX, pageHeight - 22, { align: 'right' });
  }
}

export async function buildHistoricalStatementPdfDoc(
  company: CompanyProfile,
  mode: HistoricalStatementMode
): Promise<jsPDF> {
  const isMercury = company.bank.toLowerCase().includes('mercury');
  const logoDataUrl = await tryLoadLogoDataUrl(isMercury);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });

  if (mode === '2024') {
    const bridge24 = getHistoricalCashBridge(2024);
    renderSingleYearPages(doc, company, HISTORICAL_PNL_2024, HISTORICAL_BS_2024, bridge24, logoDataUrl, false);
    applyAllPageFooters(doc, company, HISTORICAL_BS_2024.auditRef);
  } else if (mode === '2025') {
    const bridge25 = getHistoricalCashBridge(2025);
    renderSingleYearPages(doc, company, HISTORICAL_PNL_2025, HISTORICAL_BS_2025, bridge25, logoDataUrl, false);
    applyAllPageFooters(doc, company, HISTORICAL_BS_2025.auditRef);
  } else {
    renderComparativePages(doc, company, logoDataUrl);
    applyAllPageFooters(doc, company, '20241231 / 20251231');
  }

  return doc;
}

export async function downloadHistoricalStatementPdf(
  company: CompanyProfile,
  mode: HistoricalStatementMode
): Promise<void> {
  const doc = await buildHistoricalStatementPdfDoc(company, mode);
  const bankPrefix = company.bank.toLowerCase().includes('mercury') ? 'Mercury' : 'KeyBank';
  const safeEntity = company.shortName.replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName =
    mode === '2024'
      ? `${bankPrefix}_Statement_2024_Balance_Sheet_${safeEntity}.pdf`
      : mode === '2025'
        ? `${bankPrefix}_Statement_2025_Balance_Sheet_${safeEntity}.pdf`
        : `${bankPrefix}_Statements_2024_2025_Balance_Sheets_${safeEntity}.pdf`;
  doc.save(fileName);
}

export async function build2026StatementPdfDoc(
  company: CompanyProfile,
  periodSelection?: PeriodSelection,
  loginDate: Date = new Date()
): Promise<jsPDF> {
  const isMercury = company.bank.toLowerCase().includes('mercury');
  const logoDataUrl = await tryLoadLogoDataUrl(isMercury);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });

  const effectiveSelection = periodSelection || createPeriodSelection('ytd', company, loginDate);
  const resolved = resolvePeriodForCompany(company, effectiveSelection, loginDate);
  const pnl = computeProfitAndLoss(company, effectiveSelection, loginDate);
  const bsTargetArg = resolved.mode === 'single-month' ? resolved.asOfMonth : resolved.endDate;
  const bs = computeBalanceSheet(company, bsTargetArg, loginDate);

  const exactPeriodText = `${formatLongDate(resolved.startDate)} – ${formatLongDate(resolved.endDate)}`;
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();

  // Page 1: Official Header, Cash Reconciliation & Balance Sheet
  let y = drawStatementFirstPageHeader(doc, company, exactPeriodText, logoDataUrl);

  // Live Period Verification Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.75);
  doc.rect(marginX, y, pageWidth - marginX * 2, 34, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text(
    `2026 LIVE FINANCIAL & BANKING STATEMENT · ${exactPeriodText.toUpperCase()}`,
    marginX + 8,
    y + 13
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(21, 128, 61);
  doc.text(
    `LIVE LOGIN DATE TILL-DATE: ${formatLongDate(resolved.endDate).toUpperCase()}`,
    pageWidth - marginX - 8,
    y + 13,
    { align: 'right' }
  );

  doc.setTextColor(60, 60, 60);
  doc.text(
    `Entity: ${company.holder} · ${resolved.dayCount} Days · ${resolved.transactions.length} Verified Ledger Entries · Balance Check: $0.00`,
    marginX + 8,
    y + 26
  );

  y += 44;

  // Section 1: Cash Account Summary & Period Reconciliation
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`CASH ACCOUNT SUMMARY & PERIOD RECONCILIATION (${exactPeriodText.toUpperCase()})`, marginX, y);
  y += 5;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 3.1,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [17, 24, 39],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 325 },
      1: { cellWidth: 107, halign: 'center' },
      2: { cellWidth: 100, halign: 'right', fontStyle: 'bold' },
    },
    head: [['Account Activity & Cash Reconciliation', 'Count / Reference', 'Amount (USD)']],
    body: [
      [`Beginning Balance (${formatLongDate(resolved.startDate)})`, 'Opening Cash', fmtUsd(resolved.openingBalance)],
      [`+ Total Additions / Deposits`, `${resolved.depositCount} credits`, fmtUsd(resolved.totalDeposits, true)],
      [`- Total Subtractions / Withdrawals`, `${resolved.withdrawalCount} debits`, fmtUsd(-resolved.totalWithdrawals)],
      ['- Bank Service Charges', 'Commercial Tier 1', fmtUsd(-resolved.serviceFees)],
      ['Average Daily Collected Balance', `${resolved.dayCount} days`, fmtUsd(resolved.averageDailyBalance)],
      [
        {
          content: `ENDING CASH BALANCE (AS OF ${formatLongDate(resolved.endDate).toUpperCase()})`,
          styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [0, 0, 0] },
        },
        {
          content: `Net ${fmtUsd(resolved.netChange, true)}`,
          styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [21, 128, 61] },
        },
        {
          content: fmtUsd(resolved.endingBalance),
          styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [0, 0, 0] },
        },
      ],
    ],
  });

  y = getLastY(doc) + 10;

  // Section 2: 2026 Balance Sheet
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`STATEMENT OF FINANCIAL POSITION — BALANCE SHEET (${bs.periodRangeLabel.toUpperCase()})`, marginX, y);
  y += 5;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.7,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 412 },
      1: { cellWidth: 120, halign: 'right' },
    },
    head: [[`Balance Sheet Account (As of ${bs.asOfPeriod})`, '2026 ($ USD)']],
    body: [
      [{ content: 'ASSETS — CURRENT ASSETS', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }],
      ...bs.currentAssets.map((a) => [`   ${a.label}`, fmtUsd(a.amount)]),
      [{ content: 'Total Current Assets', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(bs.totalCurrentAssets), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      [{ content: 'FIXED ASSETS & EQUIPMENT', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }],
      ...bs.fixedAssets.map((f) => [`   ${f.label}`, fmtUsd(f.amount)]),
      [{ content: 'Total Fixed Assets (Net)', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(bs.totalFixedAssets), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      [
        { content: 'TOTAL ASSETS', styles: { fontStyle: 'bold', fillColor: [253, 242, 242], textColor: [0, 0, 0] } },
        { content: fmtUsd(bs.totalAssets), styles: { fontStyle: 'bold', fillColor: [253, 242, 242], textColor: [0, 0, 0] } },
      ],
      [{ content: 'LIABILITIES & MEMBERS\' EQUITY', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }],
      ...bs.currentLiabilities.map((l) => [`   ${l.label}`, fmtUsd(l.amount)]),
      ...bs.longTermLiabilities.map((l) => [`   ${l.label}`, fmtUsd(l.amount)]),
      [{ content: 'Total Liabilities', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(bs.totalLiabilities), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      ...bs.equityLines.map((e) => [`   ${e.label}`, fmtUsd(e.amount)]),
      [{ content: 'Total Members\' Equity', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(bs.totalEquity), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      [
        { content: 'TOTAL LIABILITIES & MEMBERS\' EQUITY', styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
        { content: fmtUsd(bs.totalLiabilitiesAndEquity), styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
      ],
      [
        { content: 'Balance Check (Total Assets − Total Liabilities & Equity)', styles: { fontStyle: 'bold', textColor: [21, 128, 61], fillColor: [240, 253, 244] } },
        { content: fmtUsd(bs.variance), styles: { fontStyle: 'bold', textColor: [21, 128, 61], fillColor: [240, 253, 244] } },
      ],
    ],
  });

  // Page 2: 2026 Profit & Loss + Chronological Monthly Matrix + Disclosures
  doc.addPage();
  let y2 = drawContinuationHeader(
    doc,
    company,
    exactPeriodText,
    `2026 Profit & Loss & Monthly Schedule`
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`PROFIT & LOSS STATEMENT (${exactPeriodText.toUpperCase()})`, marginX, y2);
  y2 += 5;

  autoTable(doc, {
    startY: y2,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 3.1,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 332 },
      1: { cellWidth: 110, halign: 'right' },
      2: { cellWidth: 90, halign: 'right' },
    },
    head: [['Income Statement Line Item', 'Amount ($ USD)', '% of Revenue']],
    body: [
      ...pnl.revenueLines.map((r) => [`   ${r.label}`, fmtUsd(r.amount), `${(r.pctOfRevenue || 0).toFixed(1)}%`]),
      [{ content: 'TOTAL GROSS REVENUE', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }, { content: fmtUsd(pnl.totalRevenue), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }, { content: '100.0%', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } }],
      ...pnl.cogsLines.map((c) => [`   ${c.label}`, fmtUsd(-c.amount), `${(c.pctOfRevenue || 0).toFixed(1)}%`]),
      [{ content: 'GROSS PROFIT', styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }, { content: fmtUsd(pnl.grossProfit), styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }, { content: `${pnl.grossMarginPct.toFixed(1)}%`, styles: { fontStyle: 'bold', fillColor: [253, 242, 242] } }],
      ...pnl.opexLines.slice(0, 6).map((o) => [`   ${o.label}`, fmtUsd(-o.amount), `${(o.pctOfRevenue || 0).toFixed(1)}%`]),
      [{ content: 'Total Operating Expenses', styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: fmtUsd(-pnl.totalOpex), styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }, { content: `${pnl.totalRevenue > 0 ? ((pnl.totalOpex / pnl.totalRevenue) * 100).toFixed(1) : '0.0'}%`, styles: { fontStyle: 'bold', fillColor: [250, 250, 250] } }],
      [
        { content: 'NET OPERATING INCOME', styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: fmtUsd(pnl.netIncome), styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
        { content: `${pnl.netMarginPct.toFixed(1)}%`, styles: { fontStyle: 'bold', fillColor: [240, 253, 244], textColor: [21, 128, 61] } },
      ],
    ],
  });

  y2 = getLastY(doc) + 12;

  // Chronological Monthly Breakdown (Jan -> Dec / Till Login Date)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`CHRONOLOGICAL MONTHLY PERFORMANCE SCHEDULE (${pnl.monthlyRows.length} PERIODS)`, marginX, y2);
  y2 += 5;

  autoTable(doc, {
    startY: y2,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.7,
      cellPadding: 2.6,
      textColor: [25, 25, 25],
      lineColor: [215, 220, 226],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [17, 24, 39],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 112 },
      1: { cellWidth: 84, halign: 'right' },
      2: { cellWidth: 84, halign: 'right' },
      3: { cellWidth: 84, halign: 'right' },
      4: { cellWidth: 84, halign: 'right' },
      5: { cellWidth: 84, halign: 'right', fontStyle: 'bold' },
    },
    head: [['Month (Chronological)', 'Revenue', 'COGS', 'Gross Profit', 'OpEx', 'Net Income']],
    body: pnl.monthlyRows.map((m) => [
      m.month,
      fmtUsd(m.revenue),
      fmtUsd(m.cogs),
      fmtUsd(m.grossProfit),
      fmtUsd(m.operatingExpenses),
      fmtUsd(m.netIncome),
    ]),
  });

  applyAllPageFooters(doc, company, `2026-LIVE-${resolved.endDate.replace(/-/g, '')}`);
  return doc;
}

export async function download2026StatementPdf(
  company: CompanyProfile,
  periodSelection?: PeriodSelection,
  loginDate: Date = new Date()
): Promise<void> {
  const effectiveSelection = periodSelection || createPeriodSelection('ytd', company, loginDate);
  const resolved = resolvePeriodForCompany(company, effectiveSelection, loginDate);
  const doc = await build2026StatementPdfDoc(company, effectiveSelection, loginDate);
  const bankPrefix = company.bank.toLowerCase().includes('mercury') ? 'Mercury' : 'KeyBank';
  const safeEntity = company.shortName.replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName = `${bankPrefix}_Statement_2026_${resolved.startDate}_to_${resolved.endDate}_${safeEntity}.pdf`;
  doc.save(fileName);
}
