import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Phone,
  MapPin,
} from 'lucide-react';
import { getCompany, getCompaniesList, CompanyId, CompanyProfile } from '../data/statementsData';
import {
  HISTORICAL_AUDIT_META,
  HISTORICAL_BS_2024,
  HISTORICAL_BS_2025,
  HISTORICAL_PNL_2024,
  HISTORICAL_PNL_2025,
} from '../data/historicalFinancials2024_2025';
import { getYearPeriodSummary } from '../utils/dateRangeUtils';
import { useAuth } from '../context/AuthContext';

interface OverviewTabProps {
  onNavigateTab: (tab: string) => void;
  selectedCompanyId?: CompanyId;
  onSelectCompany?: (id: CompanyId) => void;
  onExportCsv?: () => void;
  loginDate?: Date;
}

const SERVICE_CHARGE_ITEMS = [
  {
    id: 'ach',
    title: 'Pay with ACH',
    detail:
      'Originate Automated Clearing House vendor disbursements and employee payroll batches directly from your commercial checking ledger. Standard ACH credits and next-day settlement batches carry $0.00 monthly portal fee under Commercial Tier 1.',
  },
  {
    id: 'wire',
    title: 'Pay with Wire',
    detail:
      'Initiate domestic Fedwire and SWIFT commercial wire transfers with dual-signatory verification and real-time Federal Reserve trace tracking directly linked to your KeyBank Business Checking account.',
  },
  {
    id: 'check-control',
    title: 'Check Control for Business',
    detail:
      'Issue authorized Positive Pay check registers and download official KeyBank Business Voided Checks with E-13B MICR encoding for vendor ACH verification and payroll onboarding.',
  },
  {
    id: 'returned-items',
    title: 'Collect Returned Items',
    detail:
      'Automated electronic re-presentment and same-day exception alerts for returned checks or ACH items so treasury teams can reconcile receivables promptly.',
  },
  {
    id: 'important-details',
    title: 'Important Details',
    detail:
      'Balances are updated daily through the current active business cycle. Electronic statements include SHA verification barcodes and Regulation E / Regulation CC disclosures.',
  },
];

const AGREEMENT_ITEMS = [
  {
    id: 'service-agreements',
    title: 'Service Agreements',
    detail:
      'Governed by the KeyBank Commercial Deposit Account Agreement, Electronic Funds Transfer Act (Regulation E), Funds Availability Schedule (Regulation CC), and NACHA Operating Rules for commercial accounts.',
  },
  {
    id: 'optional-services',
    title: 'Optional Services',
    detail:
      'Optional treasury modules include Multi-Entity Reporting, Remote Deposit Capture, Commercial Lockbox, and automated AI CFO Ledger Advisory.',
  },
];

const BRANCH_DIRECTORY: Record<string, { name: string; address: string; hours: string }> = {
  '98104': {
    name: 'KeyBank Seattle Main Commercial Center',
    address: '1101 2nd Ave, Suite 100, Seattle, WA 98101',
    hours: 'Mon–Fri 9:00 AM – 5:00 PM PT',
  },
  '98101': {
    name: 'KeyBank Fifth Avenue Business Banking',
    address: '1420 5th Ave, Seattle, WA 98101',
    hours: 'Mon–Fri 9:00 AM – 5:00 PM PT',
  },
  '98134': {
    name: 'KeyBank SoDo Commercial Branch',
    address: '2201 4th Ave S, Seattle, WA 98134',
    hours: 'Mon–Fri 9:00 AM – 5:00 PM PT',
  },
  '44114': {
    name: 'KeyBank Key Tower Headquarters',
    address: '127 Public Square, Cleveland, OH 44114',
    hours: 'Mon–Fri 8:30 AM – 5:00 PM ET',
  },
};

export const OverviewTab: React.FC<OverviewTabProps> = ({
  onNavigateTab,
  selectedCompanyId = 'a1-retail',
  onSelectCompany,
  onExportCsv,
  loginDate,
}) => {
  const currentCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const companies = getCompaniesList(loginDate);
  const { user, signInWithGoogle } = useAuth();

  const [selectedMonth, setSelectedMonth] = useState<string>('All');
  const [showTranscript, setShowTranscript] = useState<boolean>(false);
  const [helpTopic, setHelpTopic] = useState<string | null>(null);
  const [openCharges, setOpenCharges] = useState<Record<string, boolean>>({});
  const [openAgreements, setOpenAgreements] = useState<Record<string, boolean>>({});
  const [zipInput, setZipInput] = useState<string>('98104');
  const [branchResult, setBranchResult] = useState<{
    name: string;
    address: string;
    hours: string;
  } | null>(null);
  const [appointmentRequested, setAppointmentRequested] = useState<boolean>(false);

  useEffect(() => {
    if (selectedMonth !== 'All' && !currentCompany.statements.some((s) => s.month === selectedMonth)) {
      setSelectedMonth('All');
    }
  }, [selectedCompanyId, currentCompany.statements, selectedMonth]);

  const filteredSummaries =
    selectedMonth === 'All'
      ? currentCompany.statements
      : currentCompany.statements.filter((s) => s.month === selectedMonth);

  const totalDeposits = filteredSummaries.reduce((acc, s) => acc + s.totalDeposits, 0);
  const totalWithdrawals = filteredSummaries.reduce((acc, s) => acc + s.totalWithdrawals, 0);
  const netCashFlow = totalDeposits - totalWithdrawals;

  const latestBalance = currentCompany.statements[currentCompany.statements.length - 1].endingBalance;
  const initialBalance = currentCompany.statements[0].beginningBalance;
  const totalGrowth = initialBalance ? ((latestBalance - initialBalance) / initialBalance) * 100 : 0;

  const filteredTransactions =
    selectedMonth === 'All'
      ? currentCompany.transactions
      : currentCompany.transactions.filter((t) => t.month === selectedMonth);

  const availableMonths = ['All', ...currentCompany.statements.map((s) => s.month)];

  const allChargesOpen = SERVICE_CHARGE_ITEMS.every((item) => openCharges[item.id]);
  const allAgreementsOpen = AGREEMENT_ITEMS.every((item) => openAgreements[item.id]);

  const toggleAllCharges = () => {
    const next = !allChargesOpen;
    const map: Record<string, boolean> = {};
    SERVICE_CHARGE_ITEMS.forEach((item) => {
      map[item.id] = next;
    });
    setOpenCharges(map);
  };

  const toggleAllAgreements = () => {
    const next = !allAgreementsOpen;
    const map: Record<string, boolean> = {};
    AGREEMENT_ITEMS.forEach((item) => {
      map[item.id] = next;
    });
    setOpenAgreements(map);
  };

  const handleBranchLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const zip = zipInput.trim().slice(0, 5);
    if (BRANCH_DIRECTORY[zip]) {
      setBranchResult(BRANCH_DIRECTORY[zip]);
    } else if (zip.startsWith('98')) {
      setBranchResult(BRANCH_DIRECTORY['98104']);
    } else {
      setBranchResult({
        name: `KeyBank Commercial Service Center (${zip || '44114'})`,
        address: '127 Public Square, Cleveland, OH 44114 · National Commercial Desk',
        hours: 'Mon–Fri 8:30 AM – 6:00 PM · 888-KEY4BIZ',
      });
    }
  };

  return (
    <div className="space-y-12 text-[#222222] animate-fadeIn">
      {/* Breadcrumb Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E5] pb-3 text-xs">
        <div className="flex items-center gap-2 text-[#555555]">
          <button
            onClick={() => setSelectedMonth('All')}
            className="text-[#006B9E] underline hover:text-[#004E75] cursor-pointer"
          >
            Small Business
          </button>
          <span aria-hidden="true">›</span>
          <span className="font-semibold text-[#222222]">KeyBank Business Online</span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-[#555555] tabular-nums">
          <span>{currentCompany.holder}</span>
          <span aria-hidden="true">·</span>
          <span>Acct {currentCompany.accountNumber}</span>
          <span aria-hidden="true">·</span>
          <span>ABA {currentCompany.routingNumber}</span>
        </div>
      </div>

      {/* Hero Split: KeyBank Business Online Header + Online Banking Access Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-3">
            <p className="text-lg md:text-xl font-normal text-[#4A4A4A]">
              Everything you need for business banking, online.
            </p>
          </div>

          {/* KeyBank Signature Outlined & Primary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigateTab('reports')}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#CC0000] hover:bg-[#A80000] border border-[#CC0000] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Statements (PDF / Word)
            </button>
            <button
              onClick={() => onNavigateTab('documents')}
              className="px-5 py-2.5 text-sm font-medium text-[#4A4A4A] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Documents Vault
            </button>
            <button
              onClick={() => onNavigateTab('profit-loss')}
              className="px-4 py-2.5 text-sm font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Profit &amp; Loss (Excel)
            </button>
            <button
              onClick={() => onNavigateTab('balance-sheet')}
              className="px-4 py-2.5 text-sm font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Balance Sheet
            </button>
            <button
              onClick={() => onNavigateTab('voided-check')}
              className="px-4 py-2.5 text-sm font-medium text-[#222222] bg-white border border-[#CCCCCC] hover:border-[#222222] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Voided Check
            </button>
            <button
              onClick={() => onNavigateTab('verification-letters')}
              className="px-4 py-2.5 text-sm font-medium text-[#222222] bg-white border border-[#CCCCCC] hover:border-[#CC0000] hover:text-[#CC0000] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Verification Letters
            </button>
          </div>

          <p className="text-[15px] leading-relaxed text-[#767676] font-light max-w-2xl">
            Discover how KeyBank Business Online gives you the tools to monitor cash flow, pay vendors, manage expenses, and protect your business — all in one secure, easy-to-use platform.
          </p>

          <div>
            <button
              onClick={() => setShowTranscript((prev) => !prev)}
              className="text-sm font-medium text-[#006B9E] underline hover:text-[#004E75] cursor-pointer"
            >
              {showTranscript ? '− Hide Platform Overview' : '+ View Transcript'}
            </button>
            {showTranscript && (
              <div className="mt-3 p-4 bg-[#F7F8F9] border border-[#E2E2E2] text-xs text-[#4A4A4A] leading-relaxed space-y-1.5">
                <div className="font-semibold text-[#222222]">
                  KeyBank Business Online Commercial Summary — {currentCompany.holder}
                </div>
                <p>
                  Active account balances, itemized ACH credits and disbursements, monthly verified PDF/Word statements with verification barcodes, and printable E-13B MICR voided checks stay synced automatically through today&apos;s business date.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: KeyBank Online Banking Access Card (Matching Page 1 Top-Right) */}
        <aside className="lg:col-span-4 border border-[#E2E2E2] bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
            <span className="text-xs font-bold tracking-wider uppercase text-[#222222]">
              ONLINE BANKING
            </span>
            <span className="text-xs font-mono text-[#666666] tabular-nums">
              {currentCompany.accountProductName}
            </span>
          </div>

          {/* Authentic KeyBank Business Cash Rewards Card Graphic */}
          <div className="relative bg-gradient-to-br from-[#2B2E33] via-[#1F2124] to-[#111214] text-white p-4 rounded-lg overflow-hidden border border-[#3A3D42]">
            <div className="flex items-center justify-between text-[10px] tracking-wider uppercase text-neutral-300">
              <span>KeyBank</span>
              <span>Business Cash Rewards</span>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <div className="w-8 h-6 rounded-sm bg-gradient-to-br from-amber-200 to-amber-400 border border-amber-500/60" />
              <div className="flex items-center gap-1.5 text-[#CC0000] font-bold text-xs bg-white px-2 py-0.5 rounded-sm">
                <img
                  src="/assets/aistudio/keybank_logo_d845ca4a.png"
                  alt="KeyBank Emblem"
                  className="h-3.5 w-auto object-contain"
                />
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">
                  Authorized Entity
                </div>
                <div className="text-xs font-semibold tracking-wide truncate max-w-[180px]">
                  {currentCompany.holder}
                </div>
              </div>
              <div className="text-right font-mono text-xs text-neutral-200 tabular-nums">
                •••• {currentCompany.accountNumber.slice(-4)}
              </div>
            </div>
          </div>

          {/* Account Switcher Inside Online Banking Box */}
          {onSelectCompany && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#555555] mb-1.5">
                Active Business Account
              </label>
              <select
                value={selectedCompanyId}
                onChange={(e) => onSelectCompany(e.target.value as CompanyId)}
                className="w-full px-3 py-2 text-xs font-medium text-[#222222] bg-white border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000] cursor-pointer"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortName} · Acct {c.accountNumber}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2.5">
            {user ? (
              <button
                onClick={() => onNavigateTab('reports')}
                className="w-full py-2.5 px-4 text-sm font-medium text-[#4A4A4A] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded-md transition-colors cursor-pointer"
              >
                Open Account Statements
              </button>
            ) : (
              <button
                onClick={signInWithGoogle}
                className="w-full py-2.5 px-4 text-sm font-medium text-[#4A4A4A] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded-md transition-colors cursor-pointer"
              >
                Sign On
              </button>
            )}
            <button
              onClick={() => onNavigateTab('voided-check')}
              className="w-full py-2.5 px-4 text-sm font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded-md transition-colors cursor-pointer"
            >
              Generate Voided Check
            </button>
          </div>

          <div className="pt-2 border-t border-[#EFEFEF] space-y-1.5 text-xs">
            <div className="font-bold text-[#333333] uppercase tracking-wide text-[11px]">
              PROBLEM SIGNING ON?
            </div>
            <div>
              <button
                onClick={() => setHelpTopic(helpTopic === 'userid' ? null : 'userid')}
                className="text-[#006B9E] hover:underline cursor-pointer"
              >
                Forgot My User ID
              </button>
            </div>
            <div>
              <button
                onClick={() => setHelpTopic(helpTopic === 'password' ? null : 'password')}
                className="text-[#006B9E] hover:underline cursor-pointer"
              >
                Forgot My Password
              </button>
            </div>
            <div>
              <button
                onClick={() => setHelpTopic(helpTopic === 'unlock' ? null : 'unlock')}
                className="text-[#006B9E] hover:underline cursor-pointer"
              >
                Unlock My Account
              </button>
            </div>

            {helpTopic && (
              <div className="mt-2 p-2.5 bg-[#F7F8F9] border border-[#E2E2E2] text-[11px] text-[#4A4A4A] leading-snug">
                Commercial access uses your verified Google workspace sign-in or call KeyBank Commercial Support at{' '}
                <span className="font-semibold text-[#222222]">888-KEY4BIZ® (539-4249)</span>.
              </div>
            )}
          </div>
        </aside>
      </section>

      {/* Live Verified Balance & Cash Flow Strip */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E5E5] pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#222222]">
              Commercial Account Snapshot
            </h2>
            <p className="text-xs text-[#666666] font-mono tabular-nums">
              {currentCompany.bank} · {currentCompany.accountNumber} · Routing {currentCompany.routingNumber}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 border border-[#E2E2E2] bg-[#F7F8F9] p-1 rounded">
            {availableMonths.map((month) => (
              <button
                key={month}
                onClick={() => setSelectedMonth(month)}
                className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap cursor-pointer ${
                  selectedMonth === month
                    ? 'bg-white text-[#222222] font-semibold border border-[#D4D4D4]'
                    : 'text-[#555555] hover:text-[#222222]'
                }`}
              >
                {month}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E2E2E2] divide-y sm:divide-y-0 sm:divide-x divide-[#E2E2E2] bg-white">
          <div className="p-5 space-y-1.5">
            <div className="text-xs font-medium text-[#666666]">Current Verified Balance</div>
            <div className="text-2xl font-bold text-[#222222] font-mono tabular-nums">
              ${latestBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-[#15803D] font-medium tabular-nums">
              +{totalGrowth.toFixed(1)}% since {currentCompany.statements[0].month}
            </div>
          </div>

          <div className="p-5 space-y-1.5">
            <div className="text-xs font-medium text-[#666666]">Total Additions / Deposits</div>
            <div className="text-2xl font-bold text-[#15803D] font-mono tabular-nums">
              +${totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-[#666666] tabular-nums">
              {filteredSummaries.reduce((acc, s) => acc + s.depositCount, 0)} posted credits
            </div>
          </div>

          <div className="p-5 space-y-1.5">
            <div className="text-xs font-medium text-[#666666]">Total Subtractions</div>
            <div className="text-2xl font-bold text-[#CC0000] font-mono tabular-nums">
              -${totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-[#666666] tabular-nums">
              {filteredSummaries.reduce((acc, s) => acc + s.withdrawalCount, 0)} operating disbursements
            </div>
          </div>

          <div className="p-5 space-y-1.5">
            <div className="text-xs font-medium text-[#666666]">Net Operating Cash Flow</div>
            <div
              className={`text-2xl font-bold font-mono tabular-nums ${
                netCashFlow >= 0 ? 'text-[#15803D]' : 'text-[#CC0000]'
              }`}
            >
              {netCashFlow >= 0 ? '+' : '-'}${Math.abs(netCashFlow).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-[#666666]">
              Commercial Tier 1 ($0.00 fee)
            </div>
          </div>
        </div>

        {selectedCompanyId === 'a1-retail' && (
          <div className="bg-[#FAFAFA] border border-[#D8D8D8] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                Multi-Year Chronological Financial Record · {HISTORICAL_AUDIT_META.preparedBy}
              </div>
              <div className="text-xs text-[#222222] font-mono tabular-nums">
                2024 (Jan 01 – Dec 31, 2024): Net Sales ${HISTORICAL_PNL_2024.netSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Net Profit ${HISTORICAL_PNL_2024.netOperatingProfitBeforeTax.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Assets ${HISTORICAL_BS_2024.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-[#222222] font-mono tabular-nums">
                2025 (Jan 01 – Dec 31, 2025): Net Sales ${HISTORICAL_PNL_2025.netSales.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Net Profit ${HISTORICAL_PNL_2025.netOperatingProfitBeforeTax.toLocaleString(undefined, { minimumFractionDigits: 2 })} · Assets ${HISTORICAL_BS_2025.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })} (+124.1% YoY Sales)
              </div>
              <div className="text-xs text-[#111111] font-mono font-semibold tabular-nums">
                2026 YTD ({getYearPeriodSummary('2026', currentCompany, loginDate).rangeLabel}): Live Ending Balance ${latestBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('profit-loss')}
                className="px-3 py-1.5 text-xs font-semibold text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded cursor-pointer"
              >
                Audited P&amp;L →
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('balance-sheet')}
                className="px-3 py-1.5 text-xs font-semibold text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded cursor-pointer"
              >
                Audited Balance Sheet →
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('documents')}
                className="px-3 py-1.5 text-xs font-semibold text-[#CC0000] bg-white border border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded cursor-pointer transition-colors"
              >
                2024–2025 Audit Packet →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Pages 2–3 Exact KeyBank Editorial Feature Sections */}
      <section className="border-t border-[#D8D8D8] pt-10 space-y-10">
        <div className="space-y-4">
          <h2 className="text-2xl md:text-3xl font-light text-[#B83A3A] tracking-tight">
            Keep the daily finances of your business at your fingertips
          </h2>
          <p className="text-sm font-semibold text-[#222222]">
            KeyBank Business Online allows you to:
          </p>
          <ul className="space-y-3 pl-4 text-sm text-[#4A4A4A]">
            <li className="flex items-center justify-between gap-4 border-b border-[#F2F2F2] pb-2">
              <span>Deposit checks using your mobile device or issue Business Voided Checks for direct deposit.</span>
              <button
                onClick={() => onNavigateTab('voided-check')}
                className="text-xs font-medium text-[#006B9E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voided Check →
              </button>
            </li>
            <li className="flex items-center justify-between gap-4 border-b border-[#F2F2F2] pb-2">
              <span>Manage multiple business users and commercial accounts seamlessly.</span>
              <span className="text-xs text-[#666666] whitespace-nowrap shrink-0">
                {companies.length} Active Entities
              </span>
            </li>
            <li className="flex items-center justify-between gap-4 border-b border-[#F2F2F2] pb-2">
              <span>View checks, verified account statements with verification barcodes, and transactions.</span>
              <button
                onClick={() => onNavigateTab('reports')}
                className="text-xs font-medium text-[#006B9E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                View Statements →
              </button>
            </li>
            <li className="flex items-center justify-between gap-4 border-b border-[#F2F2F2] pb-2">
              <span>Pay vendors and employees via the ACH network and monitor channel settlements.</span>
              <button
                onClick={() => onNavigateTab('transactions')}
                className="text-xs font-medium text-[#006B9E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                View Ledger →
              </button>
            </li>
            <li className="flex items-center justify-between gap-4 pb-1">
              <span>Analyze inflow channels, operating disbursements, and working capital velocity.</span>
              <button
                onClick={() => onNavigateTab('analytics')}
                className="text-xs font-medium text-[#006B9E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Channel Analytics →
              </button>
            </li>
          </ul>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl md:text-3xl font-light text-[#B83A3A] tracking-tight">
            With KeyBank Business Online, you&apos;ll also get access to these powerful features:
          </h2>
          <ul className="space-y-2.5 pl-4 text-sm text-[#4A4A4A]">
            <li>Simple navigation, starting with single sign-on across commercial accounts</li>
            <li>Option to switch between KeyBank and linked treasury entities in one business view</li>
            <li>Live daily balance tracking through current business date with full Word &amp; PDF export</li>
            <li>Enhanced Pay with ACH &amp; Wire audit trace tracking built to give you more control</li>
          </ul>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigateTab('reports')}
              className="px-6 py-2.5 text-sm font-medium text-[#4A4A4A] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded transition-colors cursor-pointer"
            >
              Open Statement Center
            </button>
            {onExportCsv && (
              <button
                onClick={onExportCsv}
                className="px-5 py-2.5 text-sm font-medium text-[#006B9E] hover:underline cursor-pointer"
              >
                Download CSV Ledger
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Live Monthly Statement Summary Table */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#222222]">
              Monthly Statement Summary ({currentCompany.statements[0].month} – {currentCompany.statements[currentCompany.statements.length - 1].month})
            </h2>
            <p className="text-xs text-[#666666] mt-0.5">
              Official {currentCompany.bank} statement cycles for {currentCompany.holder}
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('reports')}
            className="text-xs font-semibold text-[#006B9E] hover:underline cursor-pointer whitespace-nowrap"
          >
            Print / Download Statements →
          </button>
        </div>

        <div className="border border-[#D8D8D8] bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F8F9] text-[11px] font-semibold text-[#555555] uppercase tracking-wider border-b border-[#D8D8D8]">
                <th className="py-3 px-4">Statement Month</th>
                <th className="py-3 px-4">Statement ID</th>
                <th className="py-3 px-4 text-right">Beginning Balance</th>
                <th className="py-3 px-4 text-right">Deposits (+)</th>
                <th className="py-3 px-4 text-right">Withdrawals (-)</th>
                <th className="py-3 px-4 text-right">Ending Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF] text-xs">
              {currentCompany.statements.map((stmt) => {
                const isLatest =
                  stmt.statementId ===
                  currentCompany.statements[currentCompany.statements.length - 1].statementId;
                return (
                  <tr
                    key={stmt.statementId}
                    onClick={() => onNavigateTab('reports')}
                    className="hover:bg-[#FDF8F8] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-semibold text-[#222222] whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#CC0000]" />
                        <span>{stmt.month}</span>
                        {isLatest && (
                          <span className="text-[11px] font-semibold text-[#15803D]">
                            · Current
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#666666] tabular-nums">
                      {stmt.statementId}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#4A4A4A] tabular-nums">
                      ${stmt.beginningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-[#15803D] tabular-nums">
                      +${stmt.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#CC0000] tabular-nums">
                      -${stmt.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#222222] tabular-nums">
                      ${stmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Pages 3–4 Exact KeyBank Expandable Accordions */}
      <section className="space-y-10">
        {/* Service Charges Accordion */}
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-xl md:text-2xl font-bold text-[#222222]">
              KeyBank Business Online Service Charges
            </h2>
            <button
              onClick={toggleAllCharges}
              className="text-xs font-semibold text-[#006B9E] hover:underline cursor-pointer whitespace-nowrap"
            >
              {allChargesOpen ? 'Collapse All' : 'Expand All'}
            </button>
          </div>

          <div className="border-t border-[#CCCCCC] divide-y divide-[#CCCCCC]">
            {SERVICE_CHARGE_ITEMS.map((item) => {
              const open = !!openCharges[item.id];
              return (
                <div key={item.id}>
                  <button
                    onClick={() =>
                      setOpenCharges((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className="w-full py-4 flex items-center justify-between text-left text-sm font-bold text-[#222222] hover:text-[#CC0000] transition-colors cursor-pointer"
                  >
                    <span>{item.title}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#555555] transition-transform ${
                        open ? 'rotate-180 text-[#CC0000]' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="pb-4 pr-8 text-xs text-[#4A4A4A] leading-relaxed">
                      {item.detail}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Agreements Accordion */}
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-xl md:text-2xl font-bold text-[#222222]">
              KeyBank Business Online Agreements
            </h2>
            <button
              onClick={toggleAllAgreements}
              className="text-xs font-semibold text-[#006B9E] hover:underline cursor-pointer whitespace-nowrap"
            >
              {allAgreementsOpen ? 'Collapse All' : 'Expand All'}
            </button>
          </div>

          <div className="border-t border-b border-[#CCCCCC] divide-y divide-[#CCCCCC]">
            {AGREEMENT_ITEMS.map((item) => {
              const open = !!openAgreements[item.id];
              return (
                <div key={item.id}>
                  <button
                    onClick={() =>
                      setOpenAgreements((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className="w-full py-4 flex items-center justify-between text-left text-sm font-bold text-[#222222] hover:text-[#CC0000] transition-colors cursor-pointer"
                  >
                    <span>{item.title}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#555555] transition-transform ${
                        open ? 'rotate-180 text-[#CC0000]' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="pb-4 pr-8 text-xs text-[#4A4A4A] leading-relaxed">
                      {item.detail}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Ledger Activity Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#222222]">Recent Posted Activity</h2>
            <p className="text-xs text-[#666666]">
              Latest business credits and vendor disbursements for {currentCompany.shortName}
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('transactions')}
            className="text-xs font-semibold text-[#006B9E] hover:underline cursor-pointer whitespace-nowrap"
          >
            View All ({filteredTransactions.length}) →
          </button>
        </div>

        <div className="border border-[#D8D8D8] divide-y divide-[#EFEFEF] bg-white">
          {filteredTransactions.slice(0, 6).map((tx) => (
            <div
              key={tx.id}
              className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#F7F8F9] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${
                    tx.type === 'deposit'
                      ? 'bg-emerald-50 text-[#15803D]'
                      : 'bg-red-50 text-[#CC0000]'
                  }`}
                >
                  {tx.type === 'deposit' ? (
                    <ArrowUpRight className="w-4 h-4" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#222222] truncate">
                    {tx.description}
                  </div>
                  <div className="text-xs text-[#666666] font-mono tabular-nums mt-0.5">
                    {tx.date} · {tx.trace} · {tx.category}
                  </div>
                </div>
              </div>
              <div
                className={`text-sm font-mono font-bold tabular-nums shrink-0 ${
                  tx.type === 'deposit' ? 'text-[#15803D]' : 'text-[#222222]'
                }`}
              >
                {tx.type === 'deposit' ? '+' : '-'}${tx.amount.toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pages 4–5 Exact 3-Column Product Highlights (CHECKING / PAYMENT SOLUTIONS / BORROWING) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2">
        <button
          onClick={() => onNavigateTab('reports')}
          className="text-left group cursor-pointer focus:outline-none"
        >
          <div className="h-36 w-full bg-[#F2F4F6] border border-[#E2E2E2] flex items-center justify-between p-5 overflow-hidden">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono text-[#555555]">KEY BUSINESS CHECKING</div>
              <div className="text-lg font-bold font-mono text-[#222222] tabular-nums">
                ${latestBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-[#006B9E] group-hover:underline">
                View Official Statements ›
              </div>
            </div>
            <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#CC0000] shrink-0" fill="none">
              <rect x="8" y="14" width="48" height="36" rx="3" stroke="currentColor" strokeWidth="2.5" />
              <line x1="8" y1="26" x2="56" y2="26" stroke="currentColor" strokeWidth="2.5" />
              <line x1="16" y1="38" x2="36" y2="38" stroke="#222222" strokeWidth="2.5" />
            </svg>
          </div>
          <div className="pt-4 space-y-1.5">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#CC0000]">
              CHECKING
            </div>
            <div className="text-lg font-bold text-[#222222] leading-snug group-hover:text-[#CC0000] transition-colors">
              manage revenue with a checking account designed to work with your cash flow strategy.
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab('voided-check')}
          className="text-left group cursor-pointer focus:outline-none"
        >
          <div className="h-36 w-full bg-[#F2F4F6] border border-[#E2E2E2] flex items-center justify-between p-5 overflow-hidden">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono text-[#555555]">ACH &amp; VOIDED CHECK</div>
              <div className="text-base font-bold font-mono text-[#222222] tabular-nums">
                ABA {currentCompany.routingNumber}
              </div>
              <div className="text-[11px] text-[#006B9E] group-hover:underline">
                Download Voided Check ›
              </div>
            </div>
            <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#CC0000] shrink-0" fill="none">
              <rect x="10" y="18" width="44" height="28" rx="3" stroke="#222222" strokeWidth="2.5" />
              <path d="M18 32h28M38 25l8 7-8 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="pt-4 space-y-1.5">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#CC0000]">
              PAYMENT SOLUTIONS
            </div>
            <div className="text-lg font-bold text-[#222222] leading-snug group-hover:text-[#CC0000] transition-colors">
              streamlining payments may help your sales grow.
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab('ai-advisor')}
          className="text-left group cursor-pointer focus:outline-none"
        >
          <div className="h-36 w-full bg-[#F2F4F6] border border-[#E2E2E2] flex items-center justify-between p-5 overflow-hidden">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono text-[#555555]">TREASURY ADVISORY</div>
              <div className="text-base font-bold font-mono text-[#222222]">
                Working Capital &amp; Credit
              </div>
              <div className="text-[11px] text-[#006B9E] group-hover:underline">
                Consult AI Treasury Advisor ›
              </div>
            </div>
            <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#CC0000] shrink-0" fill="none">
              <path d="M12 48V34M26 48V24M40 48V30M52 48V16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <div className="pt-4 space-y-1.5">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#CC0000]">
              BORROWING
            </div>
            <div className="text-lg font-bold text-[#222222] leading-snug group-hover:text-[#CC0000] transition-colors">
              flexible terms to help you grow your business.
            </div>
          </div>
        </button>
      </section>

      <p className="text-xs text-[#666666] pt-2">
        Subject to terms and conditions in Service Agreement.
      </p>

      {/* Page 5 Exact KeyBank Support, Appointment & Branch/ATM Locator Band */}
      <section className="border-t border-[#E2E2E2] pt-10 grid grid-cols-1 md:grid-cols-3 gap-8 items-start text-sm">
        <div className="space-y-3 md:border-r md:border-[#CCCCCC] md:pr-6">
          <div className="font-bold text-[#333333]">Call Us</div>
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#006B9E]" />
            <a href="tel:18885394249" className="text-[#006B9E] underline font-medium">
              888-KEY4BIZ® (539-4249)
            </a>
          </div>
          <div className="text-xs text-[#333333]">Dial 711 for TTY/TRS</div>
          <div className="text-xs text-[#333333]">
            <div className="font-bold">Clients using a relay service:</div>
            <div className="font-mono">1-866-821-9126</div>
          </div>
        </div>

        <div className="space-y-3 md:border-r md:border-[#CCCCCC] md:pr-6">
          <div className="font-bold text-[#333333]">Schedule an Appointment</div>
          <p className="text-xs text-[#4A4A4A]">
            Talk to a Branch Manager in your neighborhood.
          </p>
          <button
            onClick={() => setAppointmentRequested((prev) => !prev)}
            className="text-xs font-medium text-[#006B9E] underline hover:text-[#004E75] cursor-pointer"
          >
            Schedule an appointment now
          </button>
          {appointmentRequested && (
            <div className="p-2.5 bg-[#F7F8F9] border border-[#E2E2E2] text-xs text-[#333333]">
              Commercial Banking Desk available Mon–Fri at Seattle 2nd Ave &amp; Fifth Ave centers. Call 888-KEY4BIZ® with account #{currentCompany.accountNumber.slice(-4)}.
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="font-bold text-[#333333]">Find a Branch or ATM</div>
          <form onSubmit={handleBranchLookup} className="flex items-center gap-2">
            <input
              type="text"
              value={zipInput}
              onChange={(e) => setZipInput(e.target.value)}
              placeholder="e.g. 44114"
              aria-label="Enter ZIP code to find a KeyBank branch or ATM"
              className="flex-1 px-3 py-2 text-xs border border-[#CCCCCC] rounded text-[#222222] bg-white focus:outline-none focus:border-[#CC0000]"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-[#4A4A4A] bg-white border-[1.5px] border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Go
            </button>
          </form>
          {branchResult && (
            <div className="p-2.5 bg-[#F7F8F9] border border-[#E2E2E2] text-xs space-y-0.5">
              <div className="font-semibold text-[#222222] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#CC0000] shrink-0" />
                <span>{branchResult.name}</span>
              </div>
              <div className="text-[#4A4A4A]">{branchResult.address}</div>
              <div className="text-[#666666]">{branchResult.hours}</div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
