import {
  Document,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ImageRun,
  Packer,
} from 'docx';
import { CompanyProfile } from '../data/types';
import { ResolvedPeriod } from './dateRangeUtils';
import { formatLongDate } from './dateUtils';
import {
  HISTORICAL_AUDIT_META,
  HISTORICAL_BS_2024,
  HISTORICAL_BS_2025,
  HISTORICAL_PNL_2024,
  HISTORICAL_PNL_2025,
} from '../data/historicalFinancials2024_2025';

export type VerificationLetterType = 'good-standing' | 'cash-flow' | 'ach-wire';

export interface BankVerificationLetterOptions {
  letterType: VerificationLetterType;
  recipient: string;
  attention: string;
  purpose: string;
  maskAccountNumber: boolean;
  includeReconciliationTable: boolean;
  includeHistoricalTrackRecord?: boolean;
  issueDateISO: string;
  verificationRef: string;
}

const FONT_ARIAL = 'Arial';
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
};
const BORDER_SOLID = { style: BorderStyle.SINGLE, size: 8, color: '111827' };
const BORDER_LIGHT = { style: BorderStyle.SINGLE, size: 2, color: 'CBD5E1' };

function fmtUsd(n: number): string {
  const abs = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `($${abs})` : `$${abs}`;
}

function safeFileSlug(name: string): string {
  return name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}

async function fetchKeyBankLogo(): Promise<Uint8Array | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch('/assets/aistudio/KEY_logo_3ce01a09.jpg');
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
  return null;
}

function kvRow(label: string, value: string, boldValue = false, shaded = false): TableRow {
  return new TableRow({
    cantSplit: true,
    children: [
      new TableCell({
        width: { size: 42, type: WidthType.PERCENTAGE },
        shading: shaded ? { fill: 'F8FAFC' } : undefined,
        borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
        margins: { top: 70, bottom: 70, left: 100, right: 80 },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [new TextRun({ text: label, bold: true, size: 18, color: '334155', font: FONT_ARIAL })],
          }),
        ],
      }),
      new TableCell({
        width: { size: 58, type: WidthType.PERCENTAGE },
        shading: shaded ? { fill: 'F8FAFC' } : undefined,
        borders: { bottom: BORDER_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
        margins: { top: 70, bottom: 70, left: 80, right: 100 },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [new TextRun({ text: value, bold: boldValue, size: 18, color: '0F172A', font: FONT_ARIAL })],
          }),
        ],
      }),
    ],
  });
}

export async function exportBankVerificationLetterDocx(
  company: CompanyProfile,
  resolvedPeriod: ResolvedPeriod,
  options: BankVerificationLetterOptions
) {
  const isMercury = company.bank.toLowerCase().includes('mercury');
  const logoBytes = !isMercury ? await fetchKeyBankLogo() : null;

  const displayAcct = options.maskAccountNumber
    ? `•••• •••• ${company.accountNumber.slice(-4)}`
    : company.accountNumber;

  const titles: Record<VerificationLetterType, string> = {
    'good-standing': 'OFFICIAL ACCOUNT VERIFICATION & GOOD STANDING LETTER',
    'cash-flow': 'VERIFICATION OF DEPOSIT & PERIOD CASH FLOW SUMMARY',
    'ach-wire': 'OFFICIAL ACH & DOMESTIC WIRE INSTRUCTIONS LETTER',
  };

  const headerLogo = logoBytes
    ? [
        new Paragraph({
          children: [
            new ImageRun({ type: 'jpg', data: logoBytes, transformation: { width: 175, height: 44 } }),
          ],
        }),
      ]
    : [
        new Paragraph({
          children: [new TextRun({ text: company.bank, bold: true, size: 24, color: 'CC0000', font: FONT_ARIAL })],
        }),
      ];

  const detailsRows: TableRow[] = [
    kvRow('Legal Account Title', company.holder, true, true),
    kvRow('Authorized Signer / Governor', `${company.managingMember} (Managing Member)`, false, false),
    kvRow('Entity Registration', `${company.type} · WA UBI: ${company.ubi} · EIN: ${company.ein}`, false, true),
    kvRow('Registered Business Address', company.address, false, false),
    kvRow('Depository Institution', `${company.bank} (${company.commercialCenter})`, false, true),
    kvRow('Account Product & Status', `${company.accountProductName} — ${company.status}`, true, false),
    kvRow('Account Number', displayAcct, true, true),
    kvRow('ABA / ACH Routing Number', company.routingNumber, true, false),
    kvRow('Verification Period Evaluated', resolvedPeriod.label, false, true),
    kvRow(`Verified Closing Balance (${formatLongDate(resolvedPeriod.endDate)})`, fmtUsd(resolvedPeriod.endingBalance), true, false),
  ];

  const reconRows: TableRow[] = options.includeReconciliationTable
    ? [
        kvRow(`Opening Balance (${formatLongDate(resolvedPeriod.startDate)})`, fmtUsd(resolvedPeriod.openingBalance), false, true),
        kvRow(`Total Verified Deposits (${resolvedPeriod.depositCount} credits)`, `+${fmtUsd(resolvedPeriod.totalDeposits)}`, true, false),
        kvRow(`Total Verified Withdrawals (${resolvedPeriod.withdrawalCount} debits)`, `-${fmtUsd(resolvedPeriod.totalWithdrawals)}`, false, true),
        kvRow('Average Daily Ledger Balance', fmtUsd(resolvedPeriod.averageDailyBalance), true, false),
        kvRow(`Closing Verified Balance (${formatLongDate(resolvedPeriod.endDate)})`, fmtUsd(resolvedPeriod.endingBalance), true, true),
      ]
    : [];

  const historicalRows: TableRow[] = options.includeHistoricalTrackRecord
    ? [
        kvRow('Audited Net Sales (FY2024 → FY2025)', `${fmtUsd(HISTORICAL_PNL_2024.netSales)} → ${fmtUsd(HISTORICAL_PNL_2025.netSales)} (+124.1% YoY)`, true, true),
        kvRow('Audited Gross Profit (FY2024 → FY2025)', `${fmtUsd(HISTORICAL_PNL_2024.grossProfit)} → ${fmtUsd(HISTORICAL_PNL_2025.grossProfit)}`, false, false),
        kvRow('Net Operating Profit Before Tax (20.16%)', `${fmtUsd(HISTORICAL_PNL_2024.netOperatingProfitBeforeTax)} (FY24) → ${fmtUsd(HISTORICAL_PNL_2025.netOperatingProfitBeforeTax)} (FY25)`, true, true),
        kvRow('Year-End Cash & Equivalents (Dec 31)', `${fmtUsd(HISTORICAL_BS_2024.cashAndCashEquivalents)} (2024) → ${fmtUsd(HISTORICAL_BS_2025.cashAndCashEquivalents)} (2025)`, false, false),
        kvRow('Year-End Total Assets & Owners Equity (2025)', `Assets: ${fmtUsd(HISTORICAL_BS_2025.totalAssets)} · Equity: ${fmtUsd(HISTORICAL_BS_2025.totalOwnersEquity)} · Debt: $0.00`, true, true),
        kvRow('Independent Audit Attestation', `${HISTORICAL_AUDIT_META.preparedBy} · Reviewed by ${HISTORICAL_AUDIT_META.reviewedBy}`, false, false),
      ]
    : [];

  const bodyParagraphs =
    options.letterType === 'ach-wire'
      ? [
          `This letter serves as official confirmation from ${company.bank} Commercial Treasury Services regarding the Electronic Funds Transfer (ACH) and Domestic Fedwire settlement instructions for ${company.holder}.`,
          `The depository account identified below is active, verified, and maintained in good standing with full domestic ACH credit/debit and Fedwire origination and receipt privileges enabled.`,
        ]
      : options.letterType === 'cash-flow'
        ? [
            `At the request of our commercial client, ${company.holder}, ${company.bank} hereby verifies the depository balance, cumulative deposit inflows, and transaction ledger reconciliation covering ${resolvedPeriod.label}.`,
            `During the specified period from ${formatLongDate(resolvedPeriod.startDate)} through ${formatLongDate(resolvedPeriod.endDate)}, the account recorded ${resolvedPeriod.depositCount} verified deposits totaling ${fmtUsd(resolvedPeriod.totalDeposits)} and maintained an average daily ledger balance of ${fmtUsd(resolvedPeriod.averageDailyBalance)}, closing at ${fmtUsd(resolvedPeriod.endingBalance)}.`,
          ]
        : [
            `Please accept this official correspondence as verification that ${company.holder} maintains an active ${company.accountProductName} relationship in good standing with ${company.bank}.`,
            `As of ${formatLongDate(resolvedPeriod.endDate)}, the verified available and ledger balance on account ${displayAcct} is ${fmtUsd(resolvedPeriod.endingBalance)}, with an average daily ledger balance of ${fmtUsd(resolvedPeriod.averageDailyBalance)} across ${resolvedPeriod.label}. All Know Your Business (KYB), Beneficial Ownership, and WA State compliance records are current.`,
          ];

  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: NO_BORDER,
              bottom: BORDER_SOLID,
              left: NO_BORDER,
              right: NO_BORDER,
              insideHorizontal: NO_BORDER,
              insideVertical: NO_BORDER,
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, borders: NO_BORDERS, children: headerLogo }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDERS,
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: 'Commercial Treasury Verification', bold: true, size: 20, font: FONT_ARIAL })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: `${company.commercialCenter} · 888-KEY4BIZ`, size: 16, color: '475569', font: FONT_ARIAL })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        children: [new TextRun({ text: `Ref: ${options.verificationRef}`, size: 15, color: '475569', font: FONT_ARIAL })],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 180, after: 60 },
            children: [new TextRun({ text: titles[options.letterType], bold: true, size: 22, color: 'CC0000', font: FONT_ARIAL })],
          }),
          new Paragraph({
            spacing: { before: 0, after: 120 },
            children: [
              new TextRun({
                text: `Issue Date: ${formatLongDate(options.issueDateISO)}   |   Addressed To: ${options.recipient}   |   Purpose: ${options.purpose}`,
                size: 16,
                color: '334155',
                font: FONT_ARIAL,
              }),
            ],
          }),
          ...(options.attention.trim()
            ? [
                new Paragraph({
                  spacing: { before: 0, after: 100 },
                  children: [new TextRun({ text: `Attention: ${options.attention}`, bold: true, size: 17, font: FONT_ARIAL })],
                }),
              ]
            : []),
          ...bodyParagraphs.map(
            (p) =>
              new Paragraph({
                spacing: { before: 60, after: 100 },
                children: [new TextRun({ text: p, size: 18, color: '1E293B', font: FONT_ARIAL })],
              })
          ),
          new Paragraph({
            spacing: { before: 120, after: 60 },
            children: [new TextRun({ text: 'VERIFIED COMMERCIAL ACCOUNT DETAILS', bold: true, size: 17, color: '0F172A', font: FONT_ARIAL })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            rows: detailsRows,
          }),
          ...(reconRows.length > 0
            ? [
                new Paragraph({
                  spacing: { before: 160, after: 60 },
                  children: [
                    new TextRun({
                      text: `PERIOD LEDGER & BALANCE SUMMARY (${resolvedPeriod.startDate} TO ${resolvedPeriod.endDate})`,
                      bold: true,
                      size: 17,
                      color: '0F172A',
                      font: FONT_ARIAL,
                    }),
                  ],
                }),
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  borders: NO_BORDERS,
                  rows: reconRows,
                }),
              ]
            : []),
          ...(historicalRows.length > 0
            ? [
                new Paragraph({
                  spacing: { before: 160, after: 60 },
                  children: [
                    new TextRun({
                      text: 'AUDITED HISTORICAL TRACK RECORD (FY2024–FY2025 · CFO CERTIFIED)',
                      bold: true,
                      size: 17,
                      color: '0F172A',
                      font: FONT_ARIAL,
                    }),
                  ],
                }),
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  borders: NO_BORDERS,
                  rows: historicalRows,
                }),
              ]
            : []),
          new Paragraph({
            spacing: { before: 220, after: 40 },
            children: [new TextRun({ text: 'Sincerely,', size: 18, font: FONT_ARIAL })],
          }),
          new Paragraph({
            spacing: { before: 120, after: 20 },
            children: [new TextRun({ text: 'KeyBank Commercial Treasury Verification Desk', bold: true, size: 18, font: FONT_ARIAL })],
          }),
          new Paragraph({
            spacing: { before: 0, after: 120 },
            children: [
              new TextRun({
                text: `${company.commercialCenter} · Member FDIC · Verification Reference ${options.verificationRef}`,
                size: 15,
                color: '475569',
                font: FONT_ARIAL,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileSlug(company.shortName)}_Bank_Verification_Letter_${safeFileSlug(resolvedPeriod.shortTag)}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
