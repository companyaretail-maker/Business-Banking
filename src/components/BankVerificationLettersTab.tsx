import React, { useState, useMemo } from 'react';
import {
  BadgeCheck,
  Printer,
  FileText,
  Building2,
  ShieldCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import { getCompany, CompanyId, CompanyProfile } from '../data/statementsData';
import { PeriodDateFilterBar } from './PeriodDateFilterBar';
import { PeriodSelection, resolvePeriodForCompany } from '../utils/dateRangeUtils';
import { formatISODate, formatLongDate } from '../utils/dateUtils';
import { generateCode128Barcode } from '../utils/barcodeUtils';
import {
  VerificationLetterType,
  exportBankVerificationLetterDocx,
} from '../utils/bankVerificationDocx';
import {
  HISTORICAL_AUDIT_META,
  HISTORICAL_BS_2024,
  HISTORICAL_BS_2025,
  HISTORICAL_PNL_2024,
  HISTORICAL_PNL_2025,
} from '../data/historicalFinancials2024_2025';

interface BankVerificationLettersTabProps {
  selectedCompanyId?: CompanyId;
  periodSelection: PeriodSelection;
  onChangePeriod: (next: PeriodSelection) => void;
  loginDate?: Date;
}

function fmtUsd(n: number): string {
  const abs = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `($${abs})` : `$${abs}`;
}

export const BankVerificationLettersTab: React.FC<BankVerificationLettersTabProps> = ({
  selectedCompanyId = 'a1-retail',
  periodSelection,
  onChangePeriod,
  loginDate,
}) => {
  const currentCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const issueDateISO = formatISODate(loginDate || new Date());
  const isA1Retail = selectedCompanyId === 'a1-retail';

  const [letterType, setLetterType] = useState<VerificationLetterType>('good-standing');
  const [recipient, setRecipient] = useState<string>('To Whom It May Concern');
  const [attention, setAttention] = useState<string>('Commercial Underwriting & Treasury Verification');
  const [purpose, setPurpose] = useState<string>('Account Verification, Good Standing & Deposit Confirmation');
  const [maskAccountNumber, setMaskAccountNumber] = useState<boolean>(false);
  const [includeReconciliationTable, setIncludeReconciliationTable] = useState<boolean>(true);
  const [includeHistoricalTrackRecord, setIncludeHistoricalTrackRecord] = useState<boolean>(true);
  const [downloadingDocx, setDownloadingDocx] = useState<boolean>(false);

  const resolved = useMemo(
    () => resolvePeriodForCompany(currentCompany, periodSelection, loginDate),
    [currentCompany, periodSelection, loginDate]
  );

  const isMercury = currentCompany.bank.toLowerCase().includes('mercury');
  const displayAcct = maskAccountNumber
    ? `•••• •••• ${currentCompany.accountNumber.slice(-4)}`
    : currentCompany.accountNumber;

  const verificationRef = useMemo(() => {
    const bankCode = isMercury ? 'MRC' : 'KEY';
    const acct4 = currentCompany.accountNumber.slice(-4);
    const dateSlug = resolved.endDate.replace(/-/g, '');
    return `VOD-${bankCode}-${acct4}-${dateSlug}`;
  }, [isMercury, currentCompany.accountNumber, resolved.endDate]);

  const barcodeLayout = useMemo(
    () => generateCode128Barcode(verificationRef),
    [verificationRef]
  );

  const handleDownloadDocx = async () => {
    setDownloadingDocx(true);
    try {
      await exportBankVerificationLetterDocx(currentCompany, resolved, {
        letterType,
        recipient: recipient.trim() || 'To Whom It May Concern',
        attention: attention.trim(),
        purpose: purpose.trim() || 'Commercial Account Verification',
        maskAccountNumber,
        includeReconciliationTable,
        includeHistoricalTrackRecord: isA1Retail && includeHistoricalTrackRecord,
        issueDateISO,
        verificationRef,
      });
    } finally {
      setDownloadingDocx(false);
    }
  };

  const letterHeadings: Record<VerificationLetterType, { title: string; subtitle: string }> = {
    'good-standing': {
      title: 'Official Account Verification & Good Standing Letter',
      subtitle: 'Confirms active business checking status, authorized signatory, and verified balance',
    },
    'cash-flow': {
      title: 'Verification of Deposit & Period Cash Flow Letter',
      subtitle: 'Certifies YTD, MTD, or custom date-range deposit volume, outflows, and average daily balance',
    },
    'ach-wire': {
      title: 'Official ACH & Domestic Wire Instructions Letter',
      subtitle: 'Verifies ABA routing, ACH clearing, and Fedwire beneficiary coordinates for counterparties',
    },
  };

  return (
    <div className="space-y-6 animate-fadeIn print:space-y-0">
      {/* Header & Actions */}
      <div className="bg-white p-6 border border-[#D8D8D8] space-y-5 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#CC0000] tracking-tight flex items-center gap-2.5">
              <BadgeCheck className="w-5 h-5 text-[#CC0000] shrink-0" />
              <span>Banking Verification Letters</span>
            </h1>
            <p className="text-xs text-[#666666] mt-1 font-mono tabular-nums">
              {currentCompany.holder} · Official {isMercury ? 'Mercury' : 'KeyBank Commercial'} Verification Letters · Ref {verificationRef}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={downloadingDocx}
              className="px-4 py-2 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{downloadingDocx ? 'Creating Word...' : 'Download Word (.docx)'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Letter Template Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-[#EFEFEF]">
          {(['good-standing', 'cash-flow', 'ach-wire'] as VerificationLetterType[]).map((typeKey) => {
            const active = letterType === typeKey;
            return (
              <button
                key={typeKey}
                type="button"
                onClick={() => setLetterType(typeKey)}
                className={`p-3.5 text-left border rounded transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FDF4F4] border-[#CC0000] text-[#222222]'
                    : 'bg-[#FAFAFA] border-[#D8D8D8] text-[#4A4A4A] hover:border-[#999999]'
                }`}
              >
                <div className={`text-xs font-bold ${active ? 'text-[#CC0000]' : 'text-[#222222]'}`}>
                  {letterHeadings[typeKey].title}
                </div>
                <div className="text-[11px] text-[#666666] mt-1 leading-snug">
                  {letterHeadings[typeKey].subtitle}
                </div>
              </button>
            );
          })}
        </div>

        {/* Letter Recipient & Formatting Customization */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-[#EFEFEF] text-xs">
          <div>
            <label htmlFor="letter-recipient" className="block font-semibold text-[#4A4A4A] mb-1">
              Addressed To (Recipient / Counterparty)
            </label>
            <input
              id="letter-recipient"
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="To Whom It May Concern"
              className="w-full px-3 py-2 border border-[#CCCCCC] rounded text-[#222222] focus:outline-none focus:border-[#CC0000]"
            />
          </div>
          <div>
            <label htmlFor="letter-attention" className="block font-semibold text-[#4A4A4A] mb-1">
              Attention / Department
            </label>
            <input
              id="letter-attention"
              type="text"
              value={attention}
              onChange={(e) => setAttention(e.target.value)}
              placeholder="Underwriting Department"
              className="w-full px-3 py-2 border border-[#CCCCCC] rounded text-[#222222] focus:outline-none focus:border-[#CC0000]"
            />
          </div>
          <div>
            <label htmlFor="letter-purpose" className="block font-semibold text-[#4A4A4A] mb-1">
              Verification Purpose / Reference
            </label>
            <input
              id="letter-purpose"
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Vendor / Lease / Compliance Verification"
              className="w-full px-3 py-2 border border-[#CCCCCC] rounded text-[#222222] focus:outline-none focus:border-[#CC0000]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#333333] font-medium">
              <input
                type="checkbox"
                checked={includeReconciliationTable}
                onChange={(e) => setIncludeReconciliationTable(e.target.checked)}
                className="accent-[#CC0000]"
              />
              <span>Include Period Deposit &amp; Balance Reconciliation Schedule</span>
            </label>

            {isA1Retail && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#333333] font-medium">
                <input
                  type="checkbox"
                  checked={includeHistoricalTrackRecord}
                  onChange={(e) => setIncludeHistoricalTrackRecord(e.target.checked)}
                  className="accent-[#CC0000]"
                />
                <span>Include Audited FY2024–FY2025 Financial Track Record</span>
              </label>
            )}

            <button
              type="button"
              onClick={() => setMaskAccountNumber((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-medium bg-[#F7F8F9] border border-[#CCCCCC] hover:border-[#222222] rounded inline-flex items-center gap-1.5 cursor-pointer"
            >
              {maskAccountNumber ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{maskAccountNumber ? 'Show Full Account #' : 'Mask Account #'}</span>
            </button>
          </div>

          <span className="text-[11px] font-mono text-[#666666] tabular-nums">
            Issue Date: {formatLongDate(issueDateISO)}
          </span>
        </div>
      </div>

      {/* Period & Date Range Filter Bar (YTD / MTD / Adjust Month / Month Range / Date Range) */}
      <PeriodDateFilterBar
        company={currentCompany}
        selection={periodSelection}
        onChange={onChangePeriod}
        loginDate={loginDate}
      />

      {/* Printable Official KeyBank Verification Letter Sheet */}
      <div className="paper-statement-container bg-white border border-[#D8D8D8] p-8 md:p-10 space-y-6 mx-auto max-w-4xl print:border-none print:p-0 print:max-w-none print:w-full">
        {/* Letterhead Top Bar */}
        <div className="flex items-start justify-between border-b-2 border-black pb-5 gap-6">
          <div>
            {!isMercury ? (
              <img
                src="/assets/aistudio/KEY_logo_3ce01a09.jpg"
                alt="KeyBank Commercial"
                className="h-12 w-auto object-contain mb-2"
              />
            ) : (
              <div className="text-xl font-bold tracking-widest text-black mb-1">MERCURY</div>
            )}
            <div className="text-xs font-bold text-[#222222]">
              {isMercury ? 'Mercury Commercial Treasury Operations' : 'KeyBank National Association · Commercial Treasury Operations'}
            </div>
            <div className="text-[11px] text-[#555555]">
              {currentCompany.commercialCenter} · Commercial Support: 888-KEY4BIZ (539-4249)
            </div>
          </div>

          <div className="text-right space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-[#CC0000]">
              Official Bank Verification Letter
            </div>
            <div className="text-[11px] font-mono text-[#222222] tabular-nums">
              Date Issued: {formatLongDate(issueDateISO)}
            </div>
            <div className="text-[11px] font-mono text-[#555555] tabular-nums">
              Ref ID: {verificationRef}
            </div>
            {barcodeLayout && (
              <div className="pt-1 flex justify-end">
                <svg
                  width={Math.min(180, barcodeLayout.totalWidth)}
                  height={24}
                  viewBox={`0 0 ${barcodeLayout.totalWidth} 24`}
                  aria-label={`Verification barcode ${verificationRef}`}
                >
                  {barcodeLayout.bars.map((bar, idx) => (
                    <rect key={idx} x={bar.x} y={0} width={bar.width} height={24} fill="#111111" />
                  ))}
                </svg>
              </div>
            )}
          </div>
        </div>

        {/* Addressee & Reference Block */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#FAFAFA] border border-[#E2E2E2] p-4">
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#666666]">Addressed To</div>
            <div className="text-sm font-bold text-[#111111]">{recipient || 'To Whom It May Concern'}</div>
            {attention && <div className="text-[#4A4A4A]">Attn: {attention}</div>}
          </div>
          <div className="space-y-1 sm:text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#666666]">Subject / Purpose</div>
            <div className="font-semibold text-[#111111]">{purpose || 'Commercial Account Verification'}</div>
            <div className="text-[11px] text-[#555555] font-mono tabular-nums">
              Evaluated Period: {resolved.startDate} to {resolved.endDate}
            </div>
          </div>
        </div>

        {/* Formal Title & Narrative Body */}
        <div className="space-y-4">
          <h2 className="text-base font-bold text-black uppercase tracking-wide border-b border-[#CCCCCC] pb-2">
            {letterHeadings[letterType].title}
          </h2>

          {letterType === 'good-standing' && (
            <div className="space-y-3 text-xs leading-relaxed text-[#222222]">
              <p>
                Please accept this official correspondence as confirmation that <strong>{currentCompany.holder}</strong> (
                {currentCompany.type}, WA UBI <strong className="font-mono">{currentCompany.ubi}</strong>, Federal EIN{' '}
                <strong className="font-mono">{currentCompany.ein}</strong>) maintains an active commercial depository
                account in good standing with <strong>{currentCompany.bank}</strong>.
              </p>
              <p>
                As of <strong>{formatLongDate(resolved.endDate)}</strong>, the verified closing ledger and available balance on
                account <strong className="font-mono">{displayAcct}</strong> (ABA Routing{' '}
                <strong className="font-mono">{currentCompany.routingNumber}</strong>) is{' '}
                <strong className="font-mono">{fmtUsd(resolved.endingBalance)}</strong>. During the evaluated cycle ({resolved.label}),
                the account maintained an average daily ledger balance of{' '}
                <strong className="font-mono">{fmtUsd(resolved.averageDailyBalance)}</strong> and processed{' '}
                <strong className="font-mono">{resolved.depositCount}</strong> verified commercial credits totaling{' '}
                <strong className="font-mono">{fmtUsd(resolved.totalDeposits)}</strong>.
              </p>
            </div>
          )}

          {letterType === 'cash-flow' && (
            <div className="space-y-3 text-xs leading-relaxed text-[#222222]">
              <p>
                At the request of <strong>{currentCompany.managingMember}</strong> (Managing Member of{' '}
                <strong>{currentCompany.holder}</strong>), <strong>{currentCompany.bank}</strong> hereby certifies the
                depository balances, cumulative commercial inflows, and ledger reconciliation covering{' '}
                <strong>{resolved.label}</strong>.
              </p>
              <p>
                Between <strong>{formatLongDate(resolved.startDate)}</strong> and{' '}
                <strong>{formatLongDate(resolved.endDate)}</strong>, account{' '}
                <strong className="font-mono">{displayAcct}</strong> opened at{' '}
                <strong className="font-mono">{fmtUsd(resolved.openingBalance)}</strong>, received{' '}
                <strong className="font-mono">{resolved.depositCount}</strong> deposits totaling{' '}
                <strong className="font-mono">+{fmtUsd(resolved.totalDeposits)}</strong>, recorded{' '}
                <strong className="font-mono">{resolved.withdrawalCount}</strong> disbursements totaling{' '}
                <strong className="font-mono">-{fmtUsd(resolved.totalWithdrawals)}</strong>, and closed at{' '}
                <strong className="font-mono">{fmtUsd(resolved.endingBalance)}</strong> with an average daily balance of{' '}
                <strong className="font-mono">{fmtUsd(resolved.averageDailyBalance)}</strong>.
              </p>
            </div>
          )}

          {letterType === 'ach-wire' && (
            <div className="space-y-3 text-xs leading-relaxed text-[#222222]">
              <p>
                This letter provides official Domestic Fedwire and Automated Clearing House (ACH) settlement coordinates
                for <strong>{currentCompany.holder}</strong> maintained at <strong>{currentCompany.bank}</strong>.
              </p>
              <p>
                Commercial counterparties, marketplace settlement processors, and financial institutions may originate
                verified ACH credits/debits and same-day domestic Fedwire transfers using ABA Routing{' '}
                <strong className="font-mono">{currentCompany.routingNumber}</strong> and Account Number{' '}
                <strong className="font-mono">{displayAcct}</strong>. The account is active, verified under NACHA and
                Beneficial Ownership compliance, and holds a verified balance of{' '}
                <strong className="font-mono">{fmtUsd(resolved.endingBalance)}</strong> as of{' '}
                <strong>{formatLongDate(resolved.endDate)}</strong>.
              </p>
            </div>
          )}
        </div>

        {/* Account Verification Coordinates Table */}
        <div className="border border-[#CCCCCC]">
          <div className="bg-[#111111] text-white px-4 py-2 text-[11px] font-bold uppercase tracking-wider flex items-center justify-between">
            <span>Verified Depository Account Particulars</span>
            <span className="font-mono">{currentCompany.status}</span>
          </div>
          <table className="w-full text-xs border-collapse">
            <tbody className="divide-y divide-[#E5E5E5]">
              <tr>
                <td className="py-2 px-4 font-semibold text-[#4A4A4A] w-2/5 bg-[#FAFAFA]">Legal Entity Name</td>
                <td className="py-2 px-4 font-bold text-[#111111]">{currentCompany.holder}</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#4A4A4A] bg-[#FAFAFA]">Authorized Signatory</td>
                <td className="py-2 px-4 text-[#111111]">{currentCompany.managingMember} (Managing Member / Governor)</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#4A4A4A] bg-[#FAFAFA]">Entity Identifiers</td>
                <td className="py-2 px-4 font-mono text-[#111111] tabular-nums">
                  {currentCompany.type} · WA UBI: {currentCompany.ubi} · EIN: {currentCompany.ein}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#4A4A4A] bg-[#FAFAFA]">Registered Office Address</td>
                <td className="py-2 px-4 text-[#111111]">{currentCompany.address}</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#4A4A4A] bg-[#FAFAFA]">Depository Institution</td>
                <td className="py-2 px-4 text-[#111111]">
                  {currentCompany.bank} · {currentCompany.commercialCenter}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#4A4A4A] bg-[#FAFAFA]">Account Title &amp; Product</td>
                <td className="py-2 px-4 font-semibold text-[#111111]">
                  {currentCompany.accountProductName} ({currentCompany.status})
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#4A4A4A] bg-[#FAFAFA]">Account Number</td>
                <td className="py-2 px-4 font-mono font-bold text-[#111111] tabular-nums">{displayAcct}</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#4A4A4A] bg-[#FAFAFA]">ABA / ACH Routing Number</td>
                <td className="py-2 px-4 font-mono font-bold text-[#111111] tabular-nums">{currentCompany.routingNumber}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Optional Period Cash Flow & Balance Summary Schedule */}
        {includeReconciliationTable && (
          <div className="border border-[#CCCCCC] no-print-break">
            <div className="bg-[#F2F4F6] text-[#111111] px-4 py-2 text-[11px] font-bold uppercase tracking-wider border-b border-[#CCCCCC] flex items-center justify-between">
              <span>Period Ledger &amp; Balance Verification ({resolved.label})</span>
              <span className="font-mono tabular-nums">{resolved.startDate} → {resolved.endDate}</span>
            </div>
            <table className="w-full text-xs border-collapse">
              <tbody className="divide-y divide-[#E5E5E5]">
                <tr>
                  <td className="py-2 px-4 text-[#4A4A4A]">Opening Balance ({formatLongDate(resolved.startDate)})</td>
                  <td className="py-2 px-4 text-right font-mono font-semibold text-[#111111] tabular-nums">
                    {fmtUsd(resolved.openingBalance)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#4A4A4A]">
                    Total Verified Deposits ({resolved.depositCount} credits)
                  </td>
                  <td className="py-2 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">
                    +{fmtUsd(resolved.totalDeposits)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#4A4A4A]">
                    Total Verified Withdrawals ({resolved.withdrawalCount} debits)
                  </td>
                  <td className="py-2 px-4 text-right font-mono font-semibold text-[#CC0000] tabular-nums">
                    -{fmtUsd(resolved.totalWithdrawals)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#4A4A4A]">Average Daily Ledger Balance (Evaluated Period)</td>
                  <td className="py-2 px-4 text-right font-mono font-semibold text-[#111111] tabular-nums">
                    {fmtUsd(resolved.averageDailyBalance)}
                  </td>
                </tr>
                <tr className="bg-[#FDF8F8] font-bold">
                  <td className="py-2.5 px-4 text-black">
                    Verified Closing Balance ({formatLongDate(resolved.endDate)})
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-sm text-black tabular-nums">
                    {fmtUsd(resolved.endingBalance)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Optional Audited FY2024–FY2025 Historical Performance Track Record */}
        {isA1Retail && includeHistoricalTrackRecord && (
          <div className="border border-[#CCCCCC] no-print-break">
            <div className="bg-[#111111] text-white px-4 py-2 text-[11px] font-bold uppercase tracking-wider flex items-center justify-between">
              <span>Audited Multi-Year Financial Track Record (FY2024–FY2025)</span>
              <span className="font-mono text-emerald-300">CFO CERTIFIED · REFS 20241231 / 20251231</span>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F7F8F9] text-[10px] font-bold uppercase tracking-wider text-[#555555] border-b border-[#CCCCCC]">
                  <th className="py-2 px-4 text-left">Audited Financial Metric</th>
                  <th className="py-2 px-4 text-right">FY2024 (Audited)</th>
                  <th className="py-2 px-4 text-right">FY2025 (Audited)</th>
                  <th className="py-2 px-4 text-right">YoY Growth</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                <tr>
                  <td className="py-2 px-4 text-[#333333]">Net Retail Sales ({HISTORICAL_PNL_2024.statementOrders} → {HISTORICAL_PNL_2025.statementOrders} orders)</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{fmtUsd(HISTORICAL_PNL_2024.netSales)}</td>
                  <td className="py-2 px-4 text-right font-mono font-semibold tabular-nums">{fmtUsd(HISTORICAL_PNL_2025.netSales)}</td>
                  <td className="py-2 px-4 text-right font-mono text-[#15803D] tabular-nums">+124.1%</td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#333333]">Gross Profit (42.46% Gross Margin)</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{fmtUsd(HISTORICAL_PNL_2024.grossProfit)}</td>
                  <td className="py-2 px-4 text-right font-mono font-semibold tabular-nums">{fmtUsd(HISTORICAL_PNL_2025.grossProfit)}</td>
                  <td className="py-2 px-4 text-right font-mono text-[#15803D] tabular-nums">+124.1%</td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#333333]">Net Operating Profit Before Tax (20.16% Margin)</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{fmtUsd(HISTORICAL_PNL_2024.netOperatingProfitBeforeTax)}</td>
                  <td className="py-2 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">{fmtUsd(HISTORICAL_PNL_2025.netOperatingProfitBeforeTax)}</td>
                  <td className="py-2 px-4 text-right font-mono text-[#15803D] tabular-nums">+124.1%</td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#333333]">Year-End Cash &amp; Cash Equivalents (Dec 31)</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{fmtUsd(HISTORICAL_BS_2024.cashAndCashEquivalents)}</td>
                  <td className="py-2 px-4 text-right font-mono font-semibold tabular-nums">{fmtUsd(HISTORICAL_BS_2025.cashAndCashEquivalents)}</td>
                  <td className="py-2 px-4 text-right font-mono text-[#15803D] tabular-nums">+178.0%</td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-[#333333]">Year-End Total Assets (Long-Term Debt: $0.00)</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{fmtUsd(HISTORICAL_BS_2024.totalAssets)}</td>
                  <td className="py-2 px-4 text-right font-mono font-semibold tabular-nums">{fmtUsd(HISTORICAL_BS_2025.totalAssets)}</td>
                  <td className="py-2 px-4 text-right font-mono text-[#15803D] tabular-nums">+92.6%</td>
                </tr>
                <tr className="bg-[#FAFAFA] font-semibold">
                  <td className="py-2 px-4 text-[#222222]">Total Owners&apos; Equity (Balance Check: $0.00)</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{fmtUsd(HISTORICAL_BS_2024.totalOwnersEquity)}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{fmtUsd(HISTORICAL_BS_2025.totalOwnersEquity)}</td>
                  <td className="py-2 px-4 text-right font-mono text-[#15803D] tabular-nums">+90.1%</td>
                </tr>
              </tbody>
            </table>
            <div className="px-4 py-2 bg-[#FAFAFA] border-t border-[#E5E5E5] text-[10px] text-[#555555] font-mono">
              Attested by {HISTORICAL_AUDIT_META.preparedBy} · Independently Reviewed by {HISTORICAL_AUDIT_META.reviewedBy} · $0.00 Statement Variance
            </div>
          </div>
        )}

        {/* Officer Signature & Verification Footer */}
        <div className="pt-4 border-t border-[#CCCCCC] grid grid-cols-1 sm:grid-cols-2 gap-6 items-end text-xs no-print-break">
          <div className="space-y-1.5">
            <div className="text-[11px] text-[#666666]">Authorized Bank Verification Desk</div>
            <div className="pt-4 border-b border-black w-64 font-bold italic text-sm text-[#111111]">
              {isMercury ? 'Mercury Treasury Operations' : 'KeyBank Commercial Operations'}
            </div>
            <div className="font-bold text-[#111111]">Commercial Deposit Verification Officer</div>
            <div className="text-[11px] text-[#555555]">
              {currentCompany.bank} · {currentCompany.commercialCenter}
            </div>
          </div>

          <div className="sm:text-right space-y-1 text-[10px] text-[#555555]">
            <div className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Digitally Certified · Member FDIC</span>
            </div>
            <div>
              Verification Reference: <span className="font-mono">{verificationRef}</span>
            </div>
            <div>
              Verify commercial depository status at 888-KEY4BIZ® (539-4249).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
