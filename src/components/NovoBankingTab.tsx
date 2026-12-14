import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileDown,
  FileSpreadsheet,
  FileText,
  Layers,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getNovoBankingBundle } from '../data/a1NovoData';
import { Transaction } from '../data/types';
import { downloadNovoStatementPdf, exportNovoExcelPackage } from '../utils/novoExport';
import { generateStatementDocx } from '../utils/docxExport';
import { NovoLogo } from './novo/NovoLogo';
import {
  NovoAssistDrawer,
  NovoReserveItem,
  NovoWorkspaceSection,
} from './novo/NovoAssistDrawer';
import { NovoPlatformShowcase } from './novo/NovoPlatformShowcase';
import { NovoFooter } from './novo/NovoFooter';
import {
  NovoInvoiceItem,
  NovoPaymentsAndReserves,
} from './novo/NovoPaymentsAndReserves';
import { NovoCardAndFunding } from './novo/NovoCardAndFunding';

interface NovoBankingTabProps {
  loginDate?: Date;
  onNavigateTab?: (tab: string) => void;
}

type MonthFilter = 'all' | 'November 2026' | 'December 2026';

function fmtCurrency(amount: number, showPlus = false): string {
  const abs = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `-$${abs}`;
  if (showPlus && amount > 0) return `+$${abs}`;
  return `$${abs}`;
}

export const NovoBankingTab: React.FC<NovoBankingTabProps> = ({
  loginDate,
  onNavigateTab,
}) => {
  const [activeSection, setActiveSection] = useState<NovoWorkspaceSection>('account');
  const [monthFilter, setMonthFilter] = useState<MonthFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportingWordMonth, setExportingWordMonth] = useState<string | null>(null);
  const [assistOpen, setAssistOpen] = useState(false);

  // Live session transactions, reserves, and invoices built directly on top of A1 Retail's real Novo bundle
  const [sessionTx, setSessionTx] = useState<Transaction[]>([]);
  const [reserves, setReserves] = useState<NovoReserveItem[]>([
    { id: 'tax', name: 'Tax Reserve (20%)', balance: 27840.0, target: 35000, autoPercent: 20 },
    { id: 'operating', name: 'Operating Cushion', balance: 15000.0, target: 25000 },
    { id: 'payroll', name: 'Payroll & Inventory', balance: 10000.0, target: 20000 },
  ]);
  const [invoices, setInvoices] = useState<NovoInvoiceItem[]>([
    {
      id: 'inv-1001',
      invoiceNumber: 'INV-2026-014',
      client: 'Puget Sound Merchandising Co.',
      amount: 4250.0,
      dueDate: '2026-12-20',
      autoReminder: true,
      status: 'Sent',
    },
    {
      id: 'inv-1002',
      invoiceNumber: 'INV-2026-013',
      client: 'Rainier Boutique Supply',
      amount: 1890.0,
      dueDate: '2026-12-08',
      autoReminder: true,
      status: 'Paid',
    },
  ]);

  const bundle = useMemo(() => getNovoBankingBundle(loginDate), [loginDate]);
  const { profile, transferMeta } = bundle;

  const allTransactions = useMemo(
    () => [...profile.transactions, ...sessionTx],
    [profile.transactions, sessionTx]
  );

  const sessionNetDelta = useMemo(
    () =>
      Math.round(
        sessionTx.reduce(
          (sum, tx) => sum + (tx.type === 'deposit' ? tx.amount : -tx.amount),
          0
        ) * 100
      ) / 100,
    [sessionTx]
  );

  const liveAvailableBalance =
    Math.round((transferMeta.currentNovoBalance + sessionNetDelta) * 100) / 100;

  const totalReserveBalance = useMemo(
    () =>
      Math.round(reserves.reduce((sum, r) => sum + r.balance, 0) * 100) / 100,
    [reserves]
  );

  const spendableBalance = Math.max(
    0,
    Math.round((liveAvailableBalance - totalReserveBalance) * 100) / 100
  );

  const ledgerWithRunningBalance = useMemo(() => {
    let running = 0;
    const sorted = [...allTransactions].sort((a, b) => a.date.localeCompare(b.date));
    return sorted.map((tx) => {
      running =
        Math.round((running + (tx.type === 'deposit' ? tx.amount : -tx.amount)) * 100) / 100;
      return { ...tx, runningBalance: running };
    });
  }, [allTransactions]);

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledgerWithRunningBalance.filter((tx) => {
      if (monthFilter !== 'all' && tx.month !== monthFilter) return false;
      if (!q) return true;
      return (
        tx.description.toLowerCase().includes(q) ||
        tx.trace.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.date.includes(q)
      );
    });
  }, [ledgerWithRunningBalance, monthFilter, searchQuery]);

  const handleDownloadWordStatement = async (monthName: string) => {
    const stmt = profile.statements.find((s) => s.month === monthName);
    if (!stmt) return;
    setExportingWordMonth(monthName);
    try {
      const monthTx = profile.transactions.filter((t) => t.month === monthName);
      await generateStatementDocx(stmt, monthTx, profile, monthTx);
    } finally {
      setExportingWordMonth(null);
    }
  };

  const handleCreatePayment = (payload: {
    method: 'ACH' | 'Wire' | 'Mailed Check';
    recipient: string;
    amount: number;
    memo: string;
  }) => {
    const todayISO = transferMeta.checkDateISO;
    const tx: Transaction = {
      id: `novo-pay-${Date.now()}`,
      date: todayISO,
      month: 'December 2026',
      description: `NOVO ${payload.method.toUpperCase()} PAYMENT — ${payload.recipient.toUpperCase()}${
        payload.memo ? ` (${payload.memo})` : ''
      }`,
      type: 'withdrawal',
      amount: payload.amount,
      category: `Vendor ${payload.method}`,
      trace: `NOVO-${payload.method.slice(0, 3).toUpperCase()}-${String(Date.now()).slice(-6)}`,
    };
    setSessionTx((prev) => [...prev, tx]);
  };

  const handleCreateInvoice = (payload: {
    client: string;
    amount: number;
    dueDate: string;
    autoReminder: boolean;
  }) => {
    const nextNum = 15 + invoices.length;
    setInvoices((prev) => [
      {
        id: `inv-${Date.now()}`,
        invoiceNumber: `INV-2026-0${nextNum}`,
        client: payload.client,
        amount: payload.amount,
        dueDate: payload.dueDate,
        autoReminder: payload.autoReminder,
        status: 'Sent',
      },
      ...prev,
    ]);
  };

  const handleMarkInvoicePaid = (invoiceId: string) => {
    const target = invoices.find((i) => i.id === invoiceId);
    if (!target || target.status === 'Paid') return;
    setInvoices((prev) =>
      prev.map((i) => (i.id === invoiceId ? { ...i, status: 'Paid' } : i))
    );
    const tx: Transaction = {
      id: `novo-inv-${Date.now()}`,
      date: transferMeta.checkDateISO,
      month: 'December 2026',
      description: `NOVO INVOICE PAYMENT ${target.invoiceNumber} — ${target.client.toUpperCase()}`,
      type: 'deposit',
      amount: target.amount,
      category: 'Novo Invoice Deposit',
      trace: `NOVO-INV-${String(Date.now()).slice(-6)}`,
    };
    setSessionTx((prev) => [...prev, tx]);
  };

  const handleUpdateReserveBalance = (reserveId: string, newBalance: number) => {
    setReserves((prev) =>
      prev.map((r) => (r.id === reserveId ? { ...r, balance: newBalance } : r))
    );
  };

  const handleAddReserve = (name: string, target: number, initialDeposit: number) => {
    setReserves((prev) => [
      ...prev,
      { id: `res-${Date.now()}`, name, balance: initialDeposit, target },
    ]);
  };

  const handleRunPayroll = (payload: {
    workerType: 'W-2 Employee' | '1099 Contractor';
    recipient: string;
    amount: number;
  }) => {
    const tx: Transaction = {
      id: `novo-pr-${Date.now()}`,
      date: transferMeta.checkDateISO,
      month: 'December 2026',
      description: `NOVO PAYROLL (${payload.workerType.toUpperCase()}) — ${payload.recipient.toUpperCase()}`,
      type: 'withdrawal',
      amount: payload.amount,
      category: payload.workerType === 'W-2 Employee' ? 'Payroll (W-2)' : 'Contractor (1099)',
      trace: `NOVO-PAY-${String(Date.now()).slice(-6)}`,
    };
    setSessionTx((prev) => [...prev, tx]);
  };

  const navItems: { id: NovoWorkspaceSection; label: string }[] = [
    { id: 'account', label: 'My Account' },
    { id: 'payments', label: 'Payments & Reserves' },
    { id: 'funding', label: 'Card & Funding' },
    { id: 'overview', label: 'novo.co Overview' },
  ];

  return (
    <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-6 px-4 sm:px-6 lg:px-8 pb-10 bg-[#F6F6F2] text-[#0A0A0A] min-h-screen">
      {/* Authentic Top Black Middlesex Federal Savings FDIC Disclaimer Strip (novo.co PDF page 1) */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 bg-[#000000] text-white text-center px-4 py-2 text-[11px] font-medium tracking-tight">
        Novo is a fintech, not a bank. Banking services provided by Middlesex Federal Savings, F.A. Member FDIC.
      </div>

      {/* Authentic Novo Header Navigation */}
      <header className="-mx-4 sm:-mx-6 lg:-mx-8 bg-[#F6F6F2]/95 backdrop-blur-xs border-b border-[#E6E6E0] sticky top-0 z-30 print:hidden">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveSection('account')}
            className="cursor-pointer flex items-center shrink-0"
            aria-label="Novo Business Checking Home"
          >
            <NovoLogo size="md" />
          </button>

          <nav
            aria-label="Novo workspace navigation"
            className="hidden md:flex items-center gap-6 text-xs font-semibold text-[#5E5E57]"
          >
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#0A0A0A] border-[#4F5BFF]'
                      : 'border-transparent hover:text-[#0A0A0A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAssistOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFEFEA] border border-[#DCDCD5] text-xs font-semibold text-[#0A0A0A] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#4F5BFF]" />
              <span>Ask Novo Assist</span>
            </button>
            <button
              type="button"
              onClick={() => downloadNovoStatementPdf(bundle, loginDate)}
              className="px-3.5 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
          </div>
        </div>

        {/* Mobile Sub-Nav */}
        <div className="md:hidden px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-[#0A0A0A] text-white' : 'bg-white text-[#5E5E57] border border-[#E6E6E0]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <div className="max-w-[1360px] mx-auto pt-6 space-y-6">
        {/* SECTION 1: MY ACCOUNT (Live Authenticated Novo Checking Dashboard for A1 Retail Company, LLC) */}
        {activeSection === 'account' && (
          <>
            {/* Authentic Novo Editorial Hero + Live Account Card */}
            <section className="bg-white rounded-3xl border border-[#E6E6E0] overflow-hidden">
              {/* Top Novo Trust & FDIC Bar */}
              <div className="px-6 py-3 bg-[#FAF9F6] border-b border-[#ECECE6] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5E5E57]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#0A0A0A]">{profile.holder}</span>
                  <span aria-hidden="true">·</span>
                  <span>Opened {transferMeta.novoOpeningDateLong} (2 Months Open: Nov &amp; Dec 2026)</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[#0A0A0A] tabular-nums">
                  <span>Acct {profile.accountNumber}</span>
                  <span className="text-[#BDBDB5]">|</span>
                  <span>ABA {profile.routingNumber}</span>
                </div>
              </div>

              <div className="p-6 sm:p-8 grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">
                {/* Left: Authentic novo.co Display Identity + Balance */}
                <div className="xl:col-span-7 space-y-5">
                  <div className="inline-flex items-center gap-2 text-xs text-[#5E5E57]">
                    <span>Trusted by</span>
                    <span className="text-[#4F5BFF]" aria-hidden="true">✦</span>
                    <span className="font-semibold text-[#0A0A0A]">250,000+ independent businesses</span>
                    <span className="text-[#4F5BFF]" aria-hidden="true">✦</span>
                  </div>

                  <h1 className="text-3xl sm:text-[40px] font-black uppercase tracking-[-0.045em] leading-[1.0] text-[#0A0A0A]">
                    BANKING BUILT FOR{' '}
                    <span className="inline-block bg-[#C9CEFF] px-2 py-0.5 rounded-xs">
                      INDEPENDENT
                    </span>{' '}
                    BUSINESSES
                  </h1>

                  <p className="text-xs sm:text-sm text-[#5E5E57] max-w-xl leading-relaxed">
                    Your <strong className="text-[#0A0A0A]">no-cost Novo Business Checking</strong> account is active with{' '}
                    <strong className="text-[#0A0A0A]">up to $5M FDIC coverage¹</strong>, automatic Reserves, free invoicing, and your full 2026 KeyBank balance transferred via single Check #{transferMeta.checkNumber}.
                  </p>

                  {/* Primary Action + Export Row */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1 print:hidden">
                    <button
                      type="button"
                      onClick={() => setActiveSection('payments')}
                      className="px-4 py-2.5 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Money / Invoice</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadNovoStatementPdf(bundle, loginDate)}
                      className="px-4 py-2.5 rounded-xl bg-[#4F5BFF] hover:bg-[#3E49E8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Download Novo PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadWordStatement('December 2026')}
                      disabled={exportingWordMonth !== null}
                      className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F6F6F2] text-[#0A0A0A] border border-[#DCDCD5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>
                        {exportingWordMonth === 'December 2026' ? 'Building Word...' : 'Word (.docx)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportNovoExcelPackage(bundle)}
                      className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F6F6F2] text-[#15803D] border border-[#DCDCD5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3 py-2.5 rounded-xl bg-white hover:bg-[#F6F6F2] text-[#44443F] border border-[#DCDCD5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                {/* Right: Live Checking Balance Card (Authentic Novo App Surface) */}
                <div className="xl:col-span-5 bg-[#F6F6F2] rounded-2xl border border-[#E6E6E0] p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5E5E57]">
                        Total Available Balance
                      </div>
                      <div className="text-3xl sm:text-4xl font-mono font-bold text-[#0A0A0A] tabular-nums mt-1">
                        {fmtCurrency(liveAvailableBalance)}
                      </div>
                      <div className="text-xs text-[#5E5E57] mt-1">
                        As of {transferMeta.checkDateLong} · 100% Cleared
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#15803D] text-[11px] font-semibold whitespace-nowrap">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>$5M FDIC</span>
                    </span>
                  </div>

                  {/* Balance Split: Spendable vs Reserves */}
                  <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#E4E4DD]">
                    <div className="bg-white rounded-xl p-3.5 border border-[#E6E6E0]">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#66665E]">
                        Spendable Checking
                      </div>
                      <div className="font-mono text-base font-bold text-[#0A0A0A] tabular-nums mt-0.5">
                        {fmtCurrency(spendableBalance)}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl p-3.5 border border-[#E6E6E0]">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#4F5BFF]">
                        In {reserves.length} Reserves
                      </div>
                      <div className="font-mono text-base font-bold text-[#0A0A0A] tabular-nums mt-0.5">
                        {fmtCurrency(totalReserveBalance)}
                      </div>
                    </div>
                  </div>

                  {/* Key Metrics Row */}
                  <div className="grid grid-cols-3 gap-2 pt-2 text-[11px]">
                    <div>
                      <div className="text-[#66665E]">Check #{transferMeta.checkNumber}</div>
                      <div className="font-mono font-bold text-[#15803D] tabular-nums">
                        {fmtCurrency(transferMeta.transferAmount, true)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#66665E]">Tenure</div>
                      <div className="font-bold text-[#0A0A0A]">2 Months Open</div>
                    </div>
                    <div>
                      <div className="text-[#66665E]">Monthly Fees</div>
                      <div className="font-mono font-bold text-[#0A0A0A]">$0.00</div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Novo Reserves Quick Strip */}
            <section className="bg-white rounded-3xl border border-[#E6E6E0] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#EEF0FF] text-[#4F5BFF] inline-flex items-center justify-center">
                    <Layers className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#0A0A0A]">
                      Novo Reserves — Automated Cash Envelopes
                    </h2>
                    <p className="text-xs text-[#66665E]">
                      Set aside tax &amp; operating cash from every deposit while earning $0 monthly fee protection
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('payments')}
                  className="text-xs font-semibold text-[#4F5BFF] hover:underline inline-flex items-center gap-1 cursor-pointer print:hidden"
                >
                  <span>Manage Reserves &amp; Payments</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reserves.map((res) => {
                  const pct = Math.min(100, Math.round((res.balance / Math.max(1, res.target)) * 100));
                  return (
                    <div
                      key={res.id}
                      className="bg-[#F6F6F2] rounded-2xl border border-[#E6E6E0] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0A0A0A]">{res.name}</span>
                        <span className="font-mono text-[11px] text-[#5E5E57] tabular-nums">{pct}%</span>
                      </div>
                      <div className="font-mono text-xl font-bold text-[#0A0A0A] tabular-nums">
                        {fmtCurrency(res.balance)}
                      </div>
                      <div className="w-full h-1.5 bg-[#E4E4DD] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#4F5BFF] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Cleared Commercial Check #2026 Proof + 2026 KeyBank -> Novo Cash Bridge */}
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Visual Check #2026 Deposit Record */}
              <div className="xl:col-span-7 bg-white rounded-3xl border border-[#E6E6E0] p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#ECECE6] mb-5">
                    <div className="flex items-center gap-2">
                      <ArrowRightLeft className="w-4 h-4 text-[#4F5BFF]" />
                      <h2 className="text-sm font-bold text-[#0A0A0A]">
                        Single-Check Deposit Proof — Check #{transferMeta.checkNumber}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-[#15803D] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Deposited &amp; Cleared
                    </span>
                  </div>

                  {/* Check Faceplate */}
                  <div className="bg-[#FAF9F6] rounded-2xl border border-[#DCDCD5] p-5 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-sm font-bold text-[#0A0A0A] tracking-wide">
                          {transferMeta.payerName}
                        </div>
                        <div className="text-[11px] text-[#5E5E57]">{profile.address}</div>
                        <div className="text-[11px] font-medium text-[#66665E] mt-0.5">
                          Drawn on {transferMeta.payerBank} · Acct {transferMeta.payerAccountMasked}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-bold font-mono text-[#0A0A0A] tabular-nums">
                          CHECK #{transferMeta.checkNumber}
                        </div>
                        <div className="text-xs text-[#5E5E57] mt-1">
                          Date:{' '}
                          <span className="font-mono font-semibold text-[#0A0A0A]">
                            {transferMeta.checkDateLong}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center pt-1">
                      <div className="sm:col-span-8 border-b border-[#BDBDB5] pb-1.5">
                        <div className="text-[10px] uppercase tracking-wider text-[#66665E]">
                          Pay to the Order of
                        </div>
                        <div className="text-sm font-bold text-[#0A0A0A] mt-0.5">
                          {transferMeta.payeeName}
                        </div>
                      </div>
                      <div className="sm:col-span-4 bg-white rounded-xl border border-[#CFCFC7] px-3 py-2 text-right">
                        <div className="text-[10px] uppercase tracking-wider text-[#66665E] text-left">
                          Amount USD
                        </div>
                        <div className="text-lg font-bold font-mono text-[#0A0A0A] tabular-nums">
                          {fmtCurrency(transferMeta.transferAmount)}
                        </div>
                      </div>
                    </div>

                    <div className="border-b border-[#BDBDB5] pb-1.5">
                      <div className="text-xs font-medium text-[#1A1A18]">
                        {transferMeta.amountInWords}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-[#66665E] block">
                          Memo
                        </span>
                        <span className="font-medium text-[#1A1A18]">{transferMeta.memo}</span>
                      </div>
                      <div className="sm:text-right">
                        <span className="text-[10px] uppercase tracking-wider text-[#66665E] block">
                          Authorized Signature
                        </span>
                        <span className="font-semibold italic text-[#0A0A0A]">
                          Richard Espinoza, Governor / Beneficiary
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E6E6E0] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#5E5E57] tabular-nums">
                      <span>{transferMeta.micrLine}</span>
                      <span>Trace: {transferMeta.traceNumber}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#F0F0EA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5E57]">
                  <span>
                    Deposited via Novo Mobile Check Deposit to Acct{' '}
                    <span className="font-mono font-semibold text-[#0A0A0A]">{profile.accountNumber}</span>
                  </span>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('overview')}
                      className="text-xs font-semibold text-[#4F5BFF] hover:underline cursor-pointer print:hidden"
                    >
                      View Source KeyBank 2026 Ledger →
                    </button>
                  )}
                </div>
              </div>

              {/* 2026 KeyBank -> Novo Cash Bridge */}
              <div className="xl:col-span-5 bg-white rounded-3xl border border-[#E6E6E0] p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 pb-3.5 border-b border-[#ECECE6] mb-4">
                    <Building2 className="w-4 h-4 text-[#4F5BFF]" />
                    <h2 className="text-sm font-bold text-[#0A0A0A]">
                      2026 KeyBank → Novo Cash Bridge
                    </h2>
                  </div>

                  <p className="text-xs text-[#5E5E57] mb-4 leading-relaxed">
                    Reconciles 100% of A1 Retail Company, LLC&apos;s 2026 KeyBank activity (
                    <span className="font-semibold text-[#0A0A0A]">{transferMeta.keyBankPeriodLabel}</span>,{' '}
                    {transferMeta.keyBank2026MonthsCount} cycles, {transferMeta.keyBank2026TransactionCount} entries)
                    transferred into Novo via Check #{transferMeta.checkNumber}.
                  </p>

                  <dl className="divide-y divide-[#EFEFEA] text-xs">
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5E5E57]">KeyBank Opening Cash (Jan 01, 2026)</dt>
                      <dd className="font-mono font-semibold text-[#0A0A0A] tabular-nums">
                        {fmtCurrency(transferMeta.keyBank2026OpeningBalance)}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5E5E57]">+ 2026 KeyBank Total Deposits</dt>
                      <dd className="font-mono font-semibold text-[#15803D] tabular-nums">
                        {fmtCurrency(transferMeta.keyBank2026TotalDeposits, true)}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5E5E57]">− 2026 KeyBank Total Withdrawals</dt>
                      <dd className="font-mono font-semibold text-[#0A0A0A] tabular-nums">
                        {fmtCurrency(-transferMeta.keyBank2026TotalWithdrawals)}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4 bg-[#F6F6F2] px-3 -mx-3 rounded-lg">
                      <dt className="font-bold text-[#0A0A0A]">
                        Full 2026 Balance (Check #{transferMeta.checkNumber})
                      </dt>
                      <dd className="font-mono font-bold text-[#4F5BFF] tabular-nums">
                        {fmtCurrency(transferMeta.transferAmount)}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5E5E57]">+ Novo Month 1 Funding (Nov 02, 2026)</dt>
                      <dd className="font-mono font-semibold text-[#0A0A0A] tabular-nums">
                        {fmtCurrency(transferMeta.initialFundingBalance, true)}
                      </dd>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4 bg-[#EEF0FF] px-3 -mx-3 rounded-xl mt-1">
                      <dt className="font-bold text-[#0A0A0A]">Statement Ending Novo Balance</dt>
                      <dd className="font-mono font-bold text-base text-[#0A0A0A] tabular-nums">
                        {fmtCurrency(transferMeta.currentNovoBalance)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-4 pt-3 border-t border-[#ECECE6] flex items-center justify-between text-[11px] text-[#5E5E57]">
                  <span>
                    Reconciliation Variance:{' '}
                    <strong className="font-mono text-[#15803D]">$0.00</strong>
                  </span>
                  <span className="font-mono">ABA {profile.routingNumber}</span>
                </div>
              </div>
            </section>

            {/* 2-Month Open Statement Cycles Table */}
            <section className="bg-white rounded-3xl border border-[#E6E6E0] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#ECECE6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#4F5BFF]" />
                  <h2 className="text-sm font-bold text-[#0A0A0A]">
                    Novo Statement Cycles (2 Months Open)
                  </h2>
                </div>
                <span className="text-xs text-[#66665E]">
                  Chronological Monthly History · November 2026 → December 2026
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF9F6] border-b border-[#ECECE6] text-[11px] font-semibold uppercase tracking-wider text-[#66665E]">
                      <th className="py-3 px-6">Month</th>
                      <th className="py-3 px-4">Statement Period</th>
                      <th className="py-3 px-4 text-right">Beginning</th>
                      <th className="py-3 px-4 text-right">Deposits</th>
                      <th className="py-3 px-4 text-right">Withdrawals</th>
                      <th className="py-3 px-4 text-right">Fees</th>
                      <th className="py-3 px-4 text-right">Ending Balance</th>
                      <th className="py-3 px-6 text-right print:hidden">Exports</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0EA] text-xs">
                    {profile.statements.map((stmt, idx) => (
                      <tr key={stmt.month} className="hover:bg-[#FAF9F6] transition-colors">
                        <td className="py-3.5 px-6 font-bold text-[#0A0A0A] whitespace-nowrap">
                          Month {idx + 1}: {stmt.month}
                        </td>
                        <td className="py-3.5 px-4 text-[#5E5E57] whitespace-nowrap">{stmt.period}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#1A1A18]">
                          {fmtCurrency(stmt.beginningBalance)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#15803D]">
                          {fmtCurrency(stmt.totalDeposits, true)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#44443F]">
                          {stmt.totalWithdrawals > 0 ? fmtCurrency(-stmt.totalWithdrawals) : '$0.00'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#66665E]">
                          {fmtCurrency(stmt.serviceFees)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#0A0A0A]">
                          {fmtCurrency(stmt.endingBalance)}
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap print:hidden">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setMonthFilter(stmt.month as MonthFilter)}
                              className="text-xs font-semibold text-[#4F5BFF] hover:underline cursor-pointer"
                            >
                              Filter
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadWordStatement(stmt.month)}
                              disabled={exportingWordMonth !== null}
                              className="text-xs font-semibold text-[#0A0A0A] hover:text-[#4F5BFF] hover:underline cursor-pointer disabled:opacity-50"
                            >
                              {exportingWordMonth === stmt.month ? 'Exporting...' : 'Word (.docx)'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Itemized Novo Transaction Ledger */}
            <section className="bg-white rounded-3xl border border-[#E6E6E0] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#ECECE6] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0A0A0A]">
                    Novo Account Transaction Ledger
                  </h2>
                  <p className="text-xs text-[#66665E] mt-0.5">
                    Showing {filteredLedger.length} of {allTransactions.length} posted transactions
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <div className="inline-flex rounded-xl border border-[#DCDCD5] bg-[#F6F6F2] p-0.5">
                    {(['all', 'November 2026', 'December 2026'] as MonthFilter[]).map((tab) => {
                      const active = monthFilter === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setMonthFilter(tab)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            active ? 'bg-[#0A0A0A] text-white' : 'text-[#5E5E57] hover:text-[#0A0A0A]'
                          }`}
                        >
                          {tab === 'all' ? 'All 2 Months' : tab}
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#75756D] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search check, trace, description..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl focus:outline-none focus:border-[#4F5BFF] w-56"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF9F6] border-b border-[#ECECE6] text-[11px] font-semibold uppercase tracking-wider text-[#66665E]">
                      <th className="py-3 px-6">Date</th>
                      <th className="py-3 px-4">Cycle</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Trace ID</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-6 text-right">Running Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0EA] text-xs">
                    {filteredLedger.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 px-6 text-center text-[#66665E]">
                          No Novo transactions match your current filter.{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setMonthFilter('all');
                              setSearchQuery('');
                            }}
                            className="text-[#4F5BFF] font-semibold hover:underline cursor-pointer"
                          >
                            Reset filters
                          </button>
                        </td>
                      </tr>
                    ) : (
                      filteredLedger.map((tx) => {
                        const isCheckTransfer = tx.id === 'novo-dec-01';
                        return (
                          <tr
                            key={tx.id}
                            className={`${
                              isCheckTransfer ? 'bg-[#F5F6FF]' : 'hover:bg-[#FAF9F6]'
                            } transition-colors`}
                          >
                            <td className="py-3.5 px-6 font-mono tabular-nums text-[#44443F] whitespace-nowrap">
                              {tx.date}
                            </td>
                            <td className="py-3.5 px-4 text-[#5E5E57] whitespace-nowrap">{tx.month}</td>
                            <td className="py-3.5 px-4 text-[#0A0A0A] font-medium">
                              {tx.description}
                            </td>
                            <td className="py-3.5 px-4 text-[#5E5E57] whitespace-nowrap">{tx.category}</td>
                            <td className="py-3.5 px-4 font-mono text-[11px] text-[#75756D] whitespace-nowrap">
                              {tx.trace}
                            </td>
                            <td
                              className={`py-3.5 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                tx.type === 'deposit' ? 'text-[#15803D]' : 'text-[#0A0A0A]'
                              }`}
                            >
                              {tx.type === 'deposit'
                                ? fmtCurrency(tx.amount, true)
                                : fmtCurrency(-tx.amount)}
                            </td>
                            <td className="py-3.5 px-6 text-right font-mono tabular-nums font-semibold text-[#0A0A0A] whitespace-nowrap">
                              {fmtCurrency(tx.runningBalance)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Quick Navigation Cards to Full Novo Capabilities (Card & Perks, Funding, novo.co Platform) */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4 print:hidden">
              <button
                type="button"
                onClick={() => setActiveSection('funding')}
                className="bg-white hover:border-[#4F5BFF] rounded-3xl border border-[#E6E6E0] p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="space-y-2">
                  <CreditCard className="w-5 h-5 text-[#4F5BFF]" />
                  <h3 className="text-sm font-bold text-[#0A0A0A]">
                    2% Cash Back Card &amp; Partner Perks
                  </h3>
                  <p className="text-xs text-[#5E5E57] leading-relaxed">
                    Unlocked with your balance ≥ $5,000, plus QuickBooks 30% off, TurboTax 20% off, Slack 25% back &amp; more.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#4F5BFF] inline-flex items-center gap-1">
                  <span>Open Card &amp; Funding</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('payments')}
                className="bg-white hover:border-[#4F5BFF] rounded-3xl border border-[#E6E6E0] p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="space-y-2">
                  <Send className="w-5 h-5 text-[#4F5BFF]" />
                  <h3 className="text-sm font-bold text-[#0A0A0A]">
                    Free Invoicing, Payroll &amp; Reserves
                  </h3>
                  <p className="text-xs text-[#5E5E57] leading-relaxed">
                    Send free invoices with auto-reminders, run W-2/1099 payroll, and manage Tax Reserves in one place.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#4F5BFF] inline-flex items-center gap-1">
                  <span>Open Payments &amp; Reserves</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('overview')}
                className="bg-white hover:border-[#4F5BFF] rounded-3xl border border-[#E6E6E0] p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="space-y-2">
                  <Sparkles className="w-5 h-5 text-[#4F5BFF]" />
                  <h3 className="text-sm font-bold text-[#0A0A0A]">
                    Explore Full novo.co Platform
                  </h3>
                  <p className="text-xs text-[#5E5E57] leading-relaxed">
                    Browse all 7 Novo product modules, $5M FDIC sweep coverage, integrations, business loans &amp; resource guides.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#4F5BFF] inline-flex items-center gap-1">
                  <span>View novo.co Overview</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </section>
          </>
        )}

        {/* SECTION 2: PAYMENTS, FREE INVOICING, RESERVES & PAYROLL */}
        {activeSection === 'payments' && (
          <NovoPaymentsAndReserves
            availableBalance={liveAvailableBalance}
            spendableBalance={spendableBalance}
            reserves={reserves}
            invoices={invoices}
            onCreatePayment={handleCreatePayment}
            onCreateInvoice={handleCreateInvoice}
            onMarkInvoicePaid={handleMarkInvoicePaid}
            onUpdateReserveBalance={handleUpdateReserveBalance}
            onAddReserve={handleAddReserve}
            onRunPayroll={handleRunPayroll}
          />
        )}

        {/* SECTION 3: CORPORATE CREDIT CARD, PERKS & FAST FUNDING */}
        {activeSection === 'funding' && (
          <NovoCardAndFunding
            availableBalance={liveAvailableBalance}
            checkTransferAmount={transferMeta.transferAmount}
          />
        )}

        {/* SECTION 4: FULL AUTHENTIC novo.co PLATFORM SHOWCASE */}
        {activeSection === 'overview' && (
          <NovoPlatformShowcase
            bundle={bundle}
            availableBalance={liveAvailableBalance}
            onNavigateSection={setActiveSection}
            onOpenAssist={() => setAssistOpen(true)}
          />
        )}

        {/* Authentic Jet-Black Novo Footer & Middlesex Federal Savings Disclosures */}
        <NovoFooter
          onNavigateSection={setActiveSection}
          onOpenAssist={() => setAssistOpen(true)}
          onDownloadPdf={() => downloadNovoStatementPdf(bundle, loginDate)}
        />
      </div>

      {/* Interactive Novo Assist Drawer */}
      <NovoAssistDrawer
        open={assistOpen}
        onClose={() => setAssistOpen(false)}
        bundle={bundle}
        availableBalance={liveAvailableBalance}
        totalReserveBalance={totalReserveBalance}
        reserves={reserves}
        onJumpToSection={setActiveSection}
      />
    </div>
  );
};
