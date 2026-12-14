import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  SqlAppointment,
  SqlBusinessAccount,
  SqlBusinessApplication,
  SqlBusinessTransaction,
} from '../lib/api';
import { formatISODate, formatLongDate } from './dateUtils';

function fmtCents(cents: number, showPlus = false): string {
  const abs = (Math.abs(cents) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (cents < 0) return `-$${abs}`;
  if (showPlus && cents > 0) return `+$${abs}`;
  return `$${abs}`;
}

function getLastY(doc: jsPDF): number {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return withTable.lastAutoTable?.finalY ?? 120;
}

export function buildWellsFargoStatementPdfDoc(
  accounts: SqlBusinessAccount[],
  transactions: SqlBusinessTransaction[],
  holderName: string,
  loginDate: Date = new Date()
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const dateLong = formatLongDate(loginDate);

  const totalLiquidCents = accounts
    .filter((a) => a.accountType === 'checking' || a.accountType === 'savings')
    .reduce((sum, a) => sum + a.balanceCents, 0);

  // Wells Fargo Crimson Top Band + Gold Accent Line
  doc.setFillColor(215, 30, 40); // #D71E28
  doc.rect(0, 0, pageWidth, 62, 'F');
  doc.setFillColor(255, 205, 65); // #FFCD41
  doc.rect(0, 62, pageWidth, 4, 'F');

  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text('WELLS FARGO', marginX, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Business Online® · Commercial Treasury Statement', marginX, 52);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Business Account Summary', pageWidth - marginX, 34, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`As of ${dateLong}`, pageWidth - marginX, 49, { align: 'right' });

  let y = 86;

  // Entity & Summary Info
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(20, 20, 20);
  doc.text(holderName.toUpperCase(), marginX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 74, 72);
  doc.text('909 1ST AVE, STE 100, SEATTLE, WA 98104 · Member FDIC · Routing/ABA 125008547', marginX, y + 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(20, 20, 20);
  doc.text(`Total Liquid Business Cash: ${fmtCents(totalLiquidCents)}`, pageWidth - marginX, y, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(102, 94, 92);
  doc.text(`Wells Fargo Business Care: 1-800-225-5935`, pageWidth - marginX, y + 13, {
    align: 'right',
  });

  y += 30;

  // Section 1: Business Accounts Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(20, 20, 20);
  doc.text('WELLS FARGO BUSINESS ACCOUNTS OVERVIEW', marginX, y);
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
      lineColor: [224, 218, 214],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [215, 30, 40],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 155, fontStyle: 'bold' },
      1: { cellWidth: 68 },
      2: { cellWidth: 145 },
      3: { cellWidth: 82, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 82, halign: 'right' },
    },
    head: [['Account Name', 'Account #', 'Program / Detail', 'Current Balance', 'Available']],
    body: accounts.map((acc) => [
      acc.name,
      acc.mask,
      `${acc.detailLabel}: ${acc.detailValue}`,
      fmtCents(acc.balanceCents),
      fmtCents(acc.availableCents),
    ]),
  });

  y = getLastY(doc) + 16;

  // Section 2: Recent Business Account Activity
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(20, 20, 20);
  doc.text(`ITEMIZED BUSINESS ACTIVITY LEDGER (${transactions.length} ENTRIES)`, marginX, y);
  y += 6;

  const accountNameById = new Map(accounts.map((a) => [a.id, `${a.name} (${a.mask})`]));

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.9,
      cellPadding: 3.4,
      textColor: [20, 20, 20],
      lineColor: [224, 218, 214],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [59, 51, 49],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 68 },
      1: { cellWidth: 112 },
      2: { cellWidth: 176 },
      3: { cellWidth: 96 },
      4: { cellWidth: 80, halign: 'right', fontStyle: 'bold' },
    },
    head: [['Date', 'Account', 'Description', 'Category', 'Amount (USD)']],
    body: transactions.map((tx) => [
      tx.txDate,
      accountNameById.get(tx.accountId) || 'Business Checking',
      tx.description,
      tx.category,
      fmtCents(tx.amountCents, true),
    ]),
  });

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(220, 214, 210);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(102, 94, 92);
    doc.text(
      'Wells Fargo Bank, N.A. Member FDIC · Equal Opportunity Lender · Business Online® Statement',
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 22, { align: 'right' });
  }

  return doc;
}

export function downloadWellsFargoStatementPdf(
  accounts: SqlBusinessAccount[],
  transactions: SqlBusinessTransaction[],
  holderName: string,
  loginDate: Date = new Date()
): void {
  const doc = buildWellsFargoStatementPdfDoc(accounts, transactions, holderName, loginDate);
  doc.save(`Wells_Fargo_Business_Statement_${formatISODate(loginDate)}.pdf`);
}

export function exportWellsFargoExcelPackage(
  accounts: SqlBusinessAccount[],
  transactions: SqlBusinessTransaction[],
  applications: SqlBusinessApplication[],
  appointments: SqlAppointment[],
  holderName: string,
  loginDate: Date = new Date()
): void {
  const wb = XLSX.utils.book_new();
  const totalLiquid =
    accounts
      .filter((a) => a.accountType === 'checking' || a.accountType === 'savings')
      .reduce((sum, a) => sum + a.balanceCents, 0) / 100;

  const summaryAoA: (string | number)[][] = [
    ['WELLS FARGO BUSINESS ONLINE — COMMERCIAL ACCOUNT SUMMARY'],
    ['Account Holder', holderName],
    ['Statement Date', formatLongDate(loginDate)],
    ['Routing / ABA (WA)', '125008547'],
    ['Total Liquid Business Cash ($)', totalLiquid],
    [''],
    ['Account Name', 'Mask', 'Type', 'Current Balance ($)', 'Available ($)', 'Detail Label', 'Detail Value'],
    ...accounts.map((a) => [
      a.name,
      a.mask,
      a.accountType.toUpperCase(),
      Number((a.balanceCents / 100).toFixed(2)),
      Number((a.availableCents / 100).toFixed(2)),
      a.detailLabel,
      a.detailValue,
    ]),
  ];
  const summaryWs = XLSX.utils.aoa_to_sheet(summaryAoA);
  summaryWs['!cols'] = [
    { wch: 32 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, summaryWs, 'WF Account Summary');

  const accountNameById = new Map(accounts.map((a) => [a.id, `${a.name} (${a.mask})`]));
  const txAoA: (string | number)[][] = [
    ['Date', 'Account', 'Description', 'Category', 'Status', 'Amount ($)'],
    ...transactions.map((tx) => [
      tx.txDate,
      accountNameById.get(tx.accountId) || 'Business Checking',
      tx.description,
      tx.category,
      tx.status,
      Number((tx.amountCents / 100).toFixed(2)),
    ]),
  ];
  const txWs = XLSX.utils.aoa_to_sheet(txAoA);
  txWs['!cols'] = [{ wch: 16 }, { wch: 34 }, { wch: 46 }, { wch: 24 }, { wch: 12 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, txWs, 'WF Activity Ledger');

  const requestsAoA: (string | number)[][] = [
    ['Record Type', 'Product / Topic', 'Business Name', 'Details', 'Reference / Date'],
    ...applications.map((app) => [
      'Application',
      app.productType,
      app.businessName,
      `${app.entityType} · ${app.contactEmail}`,
      app.referenceCode,
    ]),
    ...appointments.map((appt) => [
      'Banker Visit',
      appt.topic,
      appt.businessName,
      `${appt.meetingMode} · ${appt.contactEmail}`,
      `${appt.preferredDate} ${appt.preferredTime}`,
    ]),
  ];
  const reqWs = XLSX.utils.aoa_to_sheet(requestsAoA);
  reqWs['!cols'] = [{ wch: 16 }, { wch: 32 }, { wch: 28 }, { wch: 34 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, reqWs, 'Applications & Visits');

  XLSX.writeFile(wb, `Wells_Fargo_Business_Workbook_${formatISODate(loginDate)}.xlsx`);
}

export async function exportWellsFargoStatementDocx(
  accounts: SqlBusinessAccount[],
  transactions: SqlBusinessTransaction[],
  holderName: string,
  loginDate: Date = new Date()
): Promise<void> {
  const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const BORDER_LIGHT = { style: BorderStyle.SINGLE, size: 2, color: 'E5E0DC' };
  const BORDER_RED = { style: BorderStyle.SINGLE, size: 12, color: 'D71E28' };
  const FONT = 'Arial';

  const totalLiquidCents = accounts
    .filter((a) => a.accountType === 'checking' || a.accountType === 'savings')
    .reduce((sum, a) => sum + a.balanceCents, 0);

  const accountRows = accounts.map(
    (acc) =>
      new TableRow({
        children: [
          new TableCell({
            width: { size: 42, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 55, bottom: 55, left: 60, right: 60 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: `${acc.name} (${acc.mask})`, bold: true, size: 17, font: FONT }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 34, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 55, bottom: 55, left: 60, right: 60 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${acc.detailLabel}: ${acc.detailValue}`,
                    size: 15,
                    color: '555555',
                    font: FONT,
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 24, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 55, bottom: 55, left: 60, right: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: fmtCents(acc.balanceCents), bold: true, size: 17, font: FONT }),
                ],
              }),
            ],
          }),
        ],
      })
  );

  const txRows = transactions.map(
    (tx) =>
      new TableRow({
        children: [
          new TableCell({
            width: { size: 18, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [new Paragraph({ children: [new TextRun({ text: tx.txDate, size: 15, font: FONT })] })],
          }),
          new TableCell({
            width: { size: 44, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [new Paragraph({ children: [new TextRun({ text: tx.description, size: 15, font: FONT })] })],
          }),
          new TableCell({
            width: { size: 20, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [new Paragraph({ children: [new TextRun({ text: tx.category, size: 14, color: '555555', font: FONT })] })],
          }),
          new TableCell({
            width: { size: 18, type: WidthType.PERCENTAGE },
            borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
            margins: { top: 45, bottom: 45, left: 60, right: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: fmtCents(tx.amountCents, true),
                    bold: true,
                    size: 15,
                    color: tx.amountCents >= 0 ? '15803D' : '141414',
                    font: FONT,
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
        properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: NO_BORDER,
              bottom: BORDER_RED,
              left: NO_BORDER,
              right: NO_BORDER,
              insideHorizontal: NO_BORDER,
              insideVertical: NO_BORDER,
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 55, type: WidthType.PERCENTAGE },
                    borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({ text: 'WELLS FARGO', bold: true, size: 32, color: 'D71E28', font: 'Georgia' }),
                        ],
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: 'Wells Fargo Bank, N.A. · Member FDIC · Routing/ABA 125008547',
                            size: 15,
                            color: '665E5C',
                            font: FONT,
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 45, type: WidthType.PERCENTAGE },
                    borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [
                          new TextRun({ text: 'Business Online® Statement', bold: true, size: 22, font: FONT }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [
                          new TextRun({
                            text: `As of ${formatLongDate(loginDate)}`,
                            size: 16,
                            color: '665E5C',
                            font: FONT,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 160, after: 40 },
            children: [new TextRun({ text: holderName.toUpperCase(), bold: true, size: 20, font: FONT })],
          }),
          new Paragraph({
            spacing: { before: 0, after: 140 },
            children: [
              new TextRun({
                text: `Total Liquid Business Cash: ${fmtCents(totalLiquidCents)} · 909 1ST AVE STE 100 SEATTLE WA 98104`,
                size: 16,
                color: '3B3331',
                font: FONT,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 80, after: 60 },
            children: [new TextRun({ text: 'BUSINESS ACCOUNTS SUMMARY', bold: true, size: 18, color: 'D71E28', font: FONT })],
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: accountRows }),
          new Paragraph({
            spacing: { before: 180, after: 60 },
            children: [new TextRun({ text: 'RECENT ACCOUNT ACTIVITY', bold: true, size: 18, color: 'D71E28', font: FONT })],
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: txRows }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Wells_Fargo_Business_Statement_${formatISODate(loginDate)}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
