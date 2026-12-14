import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { NovoBankingBundle } from '../data/a1NovoData';
import { formatLongDate } from './dateUtils';

function fmtUsd(amount: number, showPlus = false): string {
  const abs = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `-$${abs}`;
  if (showPlus && amount > 0) return `+$${abs}`;
  return `$${abs}`;
}

function getLastY(doc: jsPDF): number {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return withTable.lastAutoTable?.finalY ?? 120;
}

/**
 * Generates an official multi-page Novo Business Checking PDF statement covering both open months
 * (November 2026 & December 2026) plus the full 2026 KeyBank single-check transfer reconciliation.
 */
export function buildNovoStatementPdfDoc(
  bundle: NovoBankingBundle,
  loginDate: Date = new Date()
): jsPDF {
  const { profile, transferMeta } = bundle;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header: Official Novo Cobalt Wordmark & Statement Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(43, 74, 203); // Novo Cobalt #2B4ACB
  doc.text('novo', marginX, 50);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Novo Platform Inc. · Banking services by Middlesex Federal Savings, F.A., Member FDIC', marginX, 64);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('Business Checking Statement', pageWidth - marginX, 44, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`November 01, 2026 – ${transferMeta.checkDateLong}`, pageWidth - marginX, 58, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Account ${profile.accountNumber} · ABA ${profile.routingNumber}`, pageWidth - marginX, 71, { align: 'right' });

  doc.setDrawColor(43, 74, 203);
  doc.setLineWidth(1.5);
  doc.line(marginX, 80, pageWidth - marginX, 80);

  // Account Holder & Account Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(profile.holder, marginX, 98);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(profile.street, marginX, 111);
  if (profile.suite) {
    doc.text(profile.suite, marginX, 123);
    doc.text(profile.cityStateZip, marginX, 135);
  } else {
    doc.text(profile.cityStateZip, marginX, 123);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(`Account Opened: ${transferMeta.novoOpeningDateLong} (2 Months Open)`, pageWidth - marginX, 98, { align: 'right' });
  doc.text(`EIN: ${profile.ein} · WA UBI: ${profile.ubi}`, pageWidth - marginX, 111, { align: 'right' });
  doc.text(`Support: ${profile.phone} · support@novo.co`, pageWidth - marginX, 124, { align: 'right' });
  doc.text(`Statement Generated: ${formatLongDate(loginDate)}`, pageWidth - marginX, 137, { align: 'right' });

  let y = 152;

  // Summary Banner Box
  doc.setFillColor(244, 247, 254);
  doc.setDrawColor(199, 210, 254);
  doc.setLineWidth(0.75);
  doc.rect(marginX, y, pageWidth - marginX * 2, 42, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(43, 74, 203);
  doc.text('NOVO ACCOUNT STANDING — 2 MONTHS OPEN (NOV 2026 & DEC 2026)', marginX + 10, y + 15);
  doc.setTextColor(21, 128, 61);
  doc.text(`AVAILABLE BALANCE: ${fmtUsd(transferMeta.currentNovoBalance)}`, pageWidth - marginX - 10, y + 15, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Single Check #${transferMeta.checkNumber} Transfer Credited (${transferMeta.checkDateLong}): ${fmtUsd(transferMeta.transferAmount)} · Initial Opening Funding: ${fmtUsd(transferMeta.initialFundingBalance)} · Fees: $0.00`,
    marginX + 10,
    y + 31
  );

  y += 56;

  // Section 1: 2-Month Statement Cycle Breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('TWO-MONTH ACCOUNT SUMMARY (NOVEMBER 2026 – DECEMBER 2026)', marginX, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 4,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [43, 74, 203],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 96 },
      1: { cellWidth: 148 },
      2: { cellWidth: 72, halign: 'right' },
      3: { cellWidth: 76, halign: 'right' },
      4: { cellWidth: 64, halign: 'right' },
      5: { cellWidth: 76, halign: 'right', fontStyle: 'bold' },
    },
    head: [['Cycle Month', 'Statement Period', 'Beginning', 'Additions', 'Subtractions', 'Ending Balance']],
    body: profile.statements.map((s) => [
      s.month,
      s.period,
      fmtUsd(s.beginningBalance),
      fmtUsd(s.totalDeposits, true),
      fmtUsd(-s.totalWithdrawals),
      fmtUsd(s.endingBalance),
    ]),
  });

  y = getLastY(doc) + 16;

  // Section 2: Single Check #2026 Treasury Transfer Proof & KeyBank Reconciliation
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`CHECK #${transferMeta.checkNumber} DEPOSIT RECORD — FULL 2026 KEYBANK TRANSFER RECONCILIATION`, marginX, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 3.8,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 220, fontStyle: 'bold' },
      1: { cellWidth: 312 },
    },
    head: [['Check & Transfer Reconciliation Field', 'Verified Record Detail']],
    body: [
      ['Check Number & Deposit Date', `Check #${transferMeta.checkNumber} · Deposited & Cleared ${transferMeta.checkDateLong}`],
      ['Payer / Source Institution', `${transferMeta.payerName} · ${transferMeta.payerBank} (Acct ${transferMeta.payerAccountNumber}, ABA ${transferMeta.payerRoutingNumber})`],
      ['Payee / Receiving Account', `${transferMeta.payeeName} (Acct ${transferMeta.payeeAccountNumber}, ABA ${transferMeta.payeeRoutingNumber})`],
      ['Check Amount (Numeric)', fmtUsd(transferMeta.transferAmount)],
      ['Check Amount (Written Legal Line)', transferMeta.amountInWords],
      ['Memo & Period Covered', transferMeta.memo],
      ['KeyBank 2026 Beginning Cash (Jan 01, 2026)', fmtUsd(transferMeta.keyBank2026OpeningBalance)],
      ['KeyBank 2026 Total Deposits (12 Cycles)', fmtUsd(transferMeta.keyBank2026TotalDeposits, true)],
      ['KeyBank 2026 Total Withdrawals (12 Cycles)', fmtUsd(-transferMeta.keyBank2026TotalWithdrawals)],
      ['Reconciled 2026 Ending Balance Transferred', `${fmtUsd(transferMeta.keyBank2026EndingBalance)} (Variance: $0.00)`],
      ['Trace / MICR Encoding Reference', `${transferMeta.traceNumber} · ${transferMeta.micrLine}`],
    ],
  });

  y = getLastY(doc) + 16;

  // Section 3: Complete Itemized Novo Transaction Ledger
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('COMPLETE ITEMIZED NOVO TRANSACTION LEDGER (ALL 2 OPEN MONTHS)', marginX, y);
  y += 6;

  let running = 0;
  const ledgerRows = [...profile.transactions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((tx) => {
      running = Math.round((running + (tx.type === 'deposit' ? tx.amount : -tx.amount)) * 100) / 100;
      return [
        tx.date,
        tx.month,
        tx.description,
        tx.trace,
        tx.type === 'deposit' ? fmtUsd(tx.amount, true) : fmtUsd(-tx.amount),
        fmtUsd(running),
      ];
    });

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.7,
      cellPadding: 3.2,
      textColor: [20, 20, 20],
      lineColor: [215, 220, 226],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 58 },
      1: { cellWidth: 74 },
      2: { cellWidth: 196 },
      3: { cellWidth: 80 },
      4: { cellWidth: 62, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 62, halign: 'right' },
    },
    head: [['Date', 'Cycle', 'Description', 'Trace ID', 'Amount', 'Balance']],
    body: ledgerRows,
  });

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Novo Business Checking · Acct ${profile.accountNumber} · Middlesex Federal Savings, F.A., Member FDIC`,
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 22, { align: 'right' });
  }

  return doc;
}

export function downloadNovoStatementPdf(
  bundle: NovoBankingBundle,
  loginDate: Date = new Date()
): void {
  const doc = buildNovoStatementPdfDoc(bundle, loginDate);
  doc.save(`Novo_Business_Checking_Statement_2Months_Check2026_${bundle.transferMeta.checkDateISO}.pdf`);
}

export function exportNovoExcelPackage(bundle: NovoBankingBundle): void {
  const { profile, transferMeta } = bundle;
  const wb = XLSX.utils.book_new();

  // Sheet 1: Account Overview & Check Transfer Reconciliation
  const overviewAoA: (string | number)[][] = [
    ['NOVO BUSINESS CHECKING — ACCOUNT & 2026 SINGLE-CHECK TRANSFER SUMMARY'],
    ['Entity Name', profile.holder],
    ['Bank Institution', profile.bank],
    ['Account Number', profile.accountNumber],
    ['Routing / ABA', profile.routingNumber],
    ['Account Open Date', transferMeta.novoOpeningDateLong],
    ['Account Tenure', transferMeta.monthsOpenLabel],
    ['WA UBI / EIN', `${profile.ubi} / ${profile.ein}`],
    [''],
    ['SINGLE CHECK #2026 TREASURY TRANSFER BRIDGE (KEYBANK 2026 → NOVO)'],
    ['KeyBank Source Account', `${transferMeta.payerAccountNumber} (ABA ${transferMeta.payerRoutingNumber})`],
    ['2026 Coverage Period', transferMeta.keyBankPeriodLabel],
    ['KeyBank Opening Cash (Jan 01, 2026)', transferMeta.keyBank2026OpeningBalance],
    ['KeyBank 2026 Total Deposits', transferMeta.keyBank2026TotalDeposits],
    ['KeyBank 2026 Total Withdrawals', -transferMeta.keyBank2026TotalWithdrawals],
    ['KeyBank 2026 Ending Balance Transferred via Check #2026', transferMeta.transferAmount],
    ['Check Deposit Date', transferMeta.checkDateISO],
    ['Check Amount in Words', transferMeta.amountInWords],
    ['Novo Initial Opening Balance (Nov 2026)', transferMeta.initialFundingBalance],
    ['Current Novo Available Balance', transferMeta.currentNovoBalance],
  ];
  const overviewWs = XLSX.utils.aoa_to_sheet(overviewAoA);
  overviewWs['!cols'] = [{ wch: 48 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, overviewWs, 'Novo Summary & Check #2026');

  // Sheet 2: Monthly Statement Cycles (2 Months Open)
  const monthlyAoA: (string | number)[][] = [
    ['Month', 'Period', 'Beginning Balance ($)', 'Total Deposits ($)', 'Total Withdrawals ($)', 'Service Fees ($)', 'Ending Balance ($)', 'Credits', 'Debits'],
    ...profile.statements.map((s) => [
      s.month,
      s.period,
      s.beginningBalance,
      s.totalDeposits,
      s.totalWithdrawals,
      s.serviceFees,
      s.endingBalance,
      s.depositCount,
      s.withdrawalCount,
    ]),
  ];
  const monthlyWs = XLSX.utils.aoa_to_sheet(monthlyAoA);
  monthlyWs['!cols'] = [{ wch: 16 }, { wch: 36 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 18 }, { wch: 10 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, monthlyWs, '2-Month Cycles');

  // Sheet 3: Itemized Novo Ledger
  let running = 0;
  const ledgerAoA: (string | number)[][] = [
    ['Date', 'Statement Month', 'Type', 'Category', 'Description', 'Trace Number', 'Signed Amount ($)', 'Running Balance ($)'],
    ...[...profile.transactions]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => {
        const signed = t.type === 'deposit' ? t.amount : -t.amount;
        running = Math.round((running + signed) * 100) / 100;
        return [t.date, t.month, t.type.toUpperCase(), t.category, t.description, t.trace, signed, running];
      }),
  ];
  const ledgerWs = XLSX.utils.aoa_to_sheet(ledgerAoA);
  ledgerWs['!cols'] = [{ wch: 13 }, { wch: 16 }, { wch: 12 }, { wch: 24 }, { wch: 64 }, { wch: 28 }, { wch: 18 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, ledgerWs, 'Novo Ledger');

  XLSX.writeFile(wb, `A1_Retail_Novo_Banking_2Months_Check2026_${transferMeta.checkDateISO}.xlsx`);
}
