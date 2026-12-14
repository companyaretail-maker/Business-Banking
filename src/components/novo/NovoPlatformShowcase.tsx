import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileText,
  Landmark,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { NovoBankingBundle } from '../../data/a1NovoData';
import { NovoWorkspaceSection } from './NovoAssistDrawer';

interface NovoPlatformShowcaseProps {
  bundle: NovoBankingBundle;
  availableBalance: number;
  onNavigateSection: (section: NovoWorkspaceSection) => void;
  onOpenAssist: () => void;
}

interface PartnerDiscount {
  name: string;
  offer: string;
  badgeBg: string;
  badgeText: string;
  monogram: string;
}

export const NOVO_PARTNER_DISCOUNTS: PartnerDiscount[] = [
  { name: 'QuickBooks', offer: 'Up to 30% off', badgeBg: '#2CA01C', badgeText: '#FFFFFF', monogram: 'qb' },
  { name: 'TurboTax', offer: '20% off', badgeBg: '#D52B1E', badgeText: '#FFFFFF', monogram: '✓' },
  { name: 'Dropbox', offer: '20% off', badgeBg: '#0061FF', badgeText: '#FFFFFF', monogram: '◆' },
  { name: 'Slack', offer: '25% back', badgeBg: '#4A154B', badgeText: '#FFFFFF', monogram: '#' },
  { name: 'Microsoft Advertising', offer: '5% back', badgeBg: '#0078D4', badgeText: '#FFFFFF', monogram: 'M' },
  { name: 'Booking.com', offer: 'Up to 7% off', badgeBg: '#003580', badgeText: '#FFFFFF', monogram: 'B.' },
  { name: 'Avis & Budget', offer: '5% cashback', badgeBg: '#D4002A', badgeText: '#FFFFFF', monogram: 'AVIS' },
];

interface TestimonialItem {
  name: string;
  company: string;
  industry: string;
  since: string;
  headline: string;
  quote: string;
  initials: string;
}

const TESTIMONIALS: TestimonialItem[] = [
  {
    name: 'Adam Fernandez',
    company: 'A. Fernandez & Co., LLC',
    industry: 'HR Consulting',
    since: 'Customer since 2021',
    headline: 'No delays, no friction, no headaches',
    quote:
      'Novo has completely simplified how I manage my business finances. I can track cash flow in real time, organize expenses, and move money fast. No delays, no friction. It keeps me focused on clients instead of fighting with outdated banking.',
    initials: 'AF',
  },
  {
    name: "Joy O'Brien",
    company: 'Starboard Integrative Psychiatry LLC',
    industry: 'Psychiatry',
    since: 'Customer since 2025',
    headline: 'Banking tools that make starting easier',
    quote:
      "Novo solved the challenges I faced as a new business, with QuickBooks integration, easy bank transfers, mailed checks, and invoicing. It's been simple and seamless without a single issue.",
    initials: 'JO',
  },
  {
    name: 'Mike Taylor',
    company: 'Mike Taylor',
    industry: 'Consultant',
    since: 'Customer since 2022',
    headline: 'Clear finances without the hassle',
    quote:
      "Novo simplified everything. The interface is clean, setup was easy, and I can always see what's happening with my finances. It just works in the background, so I can focus on growing my business.",
    initials: 'MT',
  },
  {
    name: 'Sara Gilbert',
    company: 'Rooted in Community',
    industry: 'Non-profit Child Welfare',
    since: 'Customer since 2025',
    headline: 'Built for ease, speed, and support',
    quote:
      'Choosing a small business bank felt overwhelming. I needed something simple, with quick access to funds and easy budgeting. Novo stood out for being user-friendly and having fast, reliable support when I needed it.',
    initials: 'SG',
  },
];

interface ResourceGuide {
  id: string;
  title: string;
  tag: string;
  summary: string;
  bullets: string[];
  targetSection: NovoWorkspaceSection;
  ctaLabel: string;
}

const RESOURCE_GUIDES: ResourceGuide[] = [
  {
    id: 'payroll',
    title: 'How Novo Payroll works for W-2 and 1099 teams',
    tag: 'Payroll',
    summary:
      'Run payroll in a few taps for salaried W-2 employees and 1099 contractors directly from your Novo checking balance with automated tax filings.',
    bullets: [
      'Direct deposit debit directly from your Novo Business Checking balance.',
      'Automatic federal, state, and local payroll tax withholding and filing.',
      'Instant year-end W-2 and 1099-NEC generation synced with your ledger.',
    ],
    targetSection: 'payments',
    ctaLabel: 'Open Payroll & Payments',
  },
  {
    id: 'tax-filing',
    title: "Free tax filing in Novo: who's eligible and when it opens",
    tag: 'Taxes',
    summary:
      'Automatically categorize every business expense and allocate a fixed percentage of every deposit into a dedicated Tax Reserve before quarterly deadlines.',
    bullets: [
      'Auto-allocate 15%–30% of every incoming deposit into a locked Tax Reserve.',
      'Export clean categorized statements (PDF, Word, Excel) for CPA or direct filing.',
      'Eligible sole proprietors and single-member LLCs file directly inside Novo at $0.',
    ],
    targetSection: 'payments',
    ctaLabel: 'Configure Tax Reserve',
  },
  {
    id: 'fdic-5m',
    title: "How Novo's FDIC coverage of up to $5 million works¹",
    tag: 'Security',
    summary:
      'Through Middlesex Federal Savings, F.A. and its multi-bank sweep network, eligible Novo balances receive up to 20x the standard $250,000 FDIC protection.',
    bullets: [
      'Up to $5,000,000 per depositor across participating FDIC-insured sweep banks.',
      'Zero extra account numbers or manual sweeping required — liquidity remains instant.',
      'Full account protection active for A1 Retail Company, LLC deposits.',
    ],
    targetSection: 'account',
    ctaLabel: 'View FDIC-Insured Account',
  },
  {
    id: 'ai-agent',
    title: "What Novo's banking agent can do, and what it never does without you",
    tag: 'Novo Assist',
    summary:
      'Novo Assist reads your real transactions, statements, and Reserve allocations to give instant answers — while strict guardrails ensure it never moves money autonomously.',
    bullets: [
      'Instant answers on balance breakdowns, check deposits, and cash flow trends.',
      'Deep links directly into the exact Payments, Reserves, or Funding screen.',
      'Read-only execution model: every ACH, wire, check, or invoice requires your explicit confirmation.',
    ],
    targetSection: 'account',
    ctaLabel: 'Ask Novo Assist Now',
  },
];

const CONNECTED_APPS = [
  { name: 'KeyBank N.A.', role: 'Linked External Bank · Verified', status: 'Synced' },
  { name: 'QuickBooks Online', role: 'Automated Bookkeeping', status: 'Ready' },
  { name: 'Stripe', role: 'Card & Online Payouts', status: 'Ready' },
  { name: 'Square', role: 'POS Retail Settlements', status: 'Ready' },
  { name: 'PayPal', role: 'Merchant Balance Sync', status: 'Ready' },
  { name: 'Gusto', role: 'Payroll & Benefits', status: 'Ready' },
  { name: 'Shopify', role: 'E-Commerce Deposits', status: 'Ready' },
  { name: 'Xero', role: 'Cloud Accounting', status: 'Ready' },
];

function fmtUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const NovoPlatformShowcase: React.FC<NovoPlatformShowcaseProps> = ({
  bundle,
  availableBalance,
  onNavigateSection,
  onOpenAssist,
}) => {
  const { transferMeta } = bundle;
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({
    payments: true,
    payroll: false,
    tax: false,
    fdic: false,
    card: true,
    agent: false,
    nofees: false,
  });
  const [fundingAccordion, setFundingAccordion] = useState<'offers' | 'eligibility'>('offers');
  const [activeGuide, setActiveGuide] = useState<ResourceGuide | null>(null);
  const [syncedApps, setSyncedApps] = useState<Record<string, boolean>>({
    'KeyBank N.A.': true,
    'QuickBooks Online': true,
    Stripe: true,
  });

  const toggleCard = (id: string) => {
    setOpenCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-12">
      {/* 1. Authentic novo.co Hero Section (PDF page 1 + JPEG screenshot) */}
      <section className="bg-[#F6F6F2] rounded-3xl border border-[#E5E5DF] overflow-hidden">
        {/* Trusted by 250,000+ strip */}
        <div className="px-6 py-3.5 border-b border-[#EAEAE4] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#66665E]">
          <span>Trusted by</span>
          <span className="text-[#4F5BFF] font-bold" aria-hidden="true">✦</span>
          <span className="font-semibold text-[#0A0A0A]">
            250,000+ independent businesses
          </span>
          <span className="text-[#4F5BFF] font-bold" aria-hidden="true">✦</span>
          <span className="hidden sm:inline text-[#66665E]">
            Active Account: A1 Retail Company, LLC
          </span>
        </div>

        <div className="px-6 sm:px-10 py-14 sm:py-20 text-center max-w-5xl mx-auto space-y-8">
          <h1 className="text-[clamp(2.25rem,5.4vw,4.35rem)] font-black uppercase tracking-[-0.045em] leading-[0.98] text-[#0A0A0A] text-balance">
            BANKING BUILT{' '}
            <span className="inline-block">FOR</span>{' '}
            <span className="inline-block bg-[#C9CEFF] text-[#0A0A0A] px-2.5 py-0.5 rounded-sm">
              INDEPENDENT
            </span>{' '}
            BUSINESSES
          </h1>

          <p className="text-sm sm:text-base text-[#5E5E57] max-w-lg mx-auto leading-relaxed">
            Manage accounts, books, payroll, credit and more with{' '}
            <strong className="font-semibold text-[#0A0A0A]">$5M FDIC-covered.¹</strong>{' '}
            Open a <strong className="font-semibold text-[#0A0A0A]">no-cost checking</strong>{' '}
            account in 10 minutes.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigateSection('account')}
              className="px-6 py-3 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Open My Account ({fmtUsd(availableBalance)})
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('payments')}
              className="px-6 py-3 rounded-xl bg-white hover:bg-[#EFEFEA] text-[#0A0A0A] border border-[#DCDCD5] text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              View Live Payments &amp; Reserves
            </button>
            <button
              type="button"
              onClick={onOpenAssist}
              className="w-11 h-11 rounded-xl bg-white hover:bg-[#EFEFEA] border border-[#DCDCD5] text-[#0A0A0A] inline-flex items-center justify-center transition-colors cursor-pointer"
              title="Ask Novo Assist"
              aria-label="Ask Novo Assist"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. Authentic Expandable Feature Accordion Cards (PDF pages 2–4) */}
      <section className="space-y-4">
        <div className="text-center max-w-2xl mx-auto pb-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#0A0A0A]">
            Banking with everything you need, whether you are an established employer or just starting out
          </h2>
        </div>

        {/* Card 1: Payments & invoicing */}
        <article className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h3 className="text-lg font-bold text-[#0A0A0A]">Payments &amp; invoicing</h3>
              <p className="text-xs sm:text-sm text-[#5E5E57] leading-relaxed">
                Send free invoices, and let automatic reminders do the chasing. Get paid by card or link, and pay vendors by ACH, wire or check.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateSection('payments')}
                  className="px-4 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Learn more
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleCard('payments')}
              aria-expanded={openCards.payments}
              aria-label="Toggle Payments and invoicing details"
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                openCards.payments
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-[#F3F3EE] text-[#0A0A0A] hover:bg-[#E7E7E0]'
              }`}
            >
              {openCards.payments ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>

          {openCards.payments && (
            <div className="bg-[#ECECE6] rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-[#E5E5DF] space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#66665E]">
                  MONEY IN
                </div>
                <div className="text-sm font-bold text-[#0A0A0A]">
                  Cleared Check #{transferMeta.checkNumber} &amp; Free Invoices
                </div>
                <div className="flex items-baseline justify-between pt-1 border-t border-[#F0F0EA]">
                  <span className="text-xs text-[#5E5E57]">Latest Deposit</span>
                  <span className="font-mono font-bold text-sm text-[#15803D] tabular-nums">
                    +{fmtUsd(transferMeta.transferAmount)}
                  </span>
                </div>
                <div className="text-[11px] text-[#66665E]">
                  Unlimited custom invoices with Stripe, Square &amp; ACH payment links.
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-[#E5E5DF] space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#66665E]">
                  MONEY OUT
                </div>
                <div className="text-sm font-bold text-[#0A0A0A]">
                  Zero-Fee ACH, Domestic Wires &amp; Mailed Checks
                </div>
                <div className="flex items-baseline justify-between pt-1 border-t border-[#F0F0EA]">
                  <span className="text-xs text-[#5E5E57]">Available Checking</span>
                  <span className="font-mono font-bold text-sm text-[#0A0A0A] tabular-nums">
                    {fmtUsd(availableBalance)}
                  </span>
                </div>
                <div className="text-[11px] text-[#66665E]">
                  Pay vendors directly with $0 monthly maintenance or ACH transfer fees.
                </div>
              </div>
            </div>
          )}
        </article>

        {/* Card 2: Payroll */}
        <article className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h3 className="text-lg font-bold text-[#0A0A0A]">Payroll</h3>
              <p className="text-xs sm:text-sm text-[#5E5E57] leading-relaxed">
                Run payroll in a few taps for W-2 employees and 1099 contractors, right from your Novo checking. No more losing an afternoon to it.³
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateSection('payments')}
                  className="px-4 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Learn more
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleCard('payroll')}
              aria-expanded={openCards.payroll}
              aria-label="Toggle Payroll details"
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                openCards.payroll
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-[#F3F3EE] text-[#0A0A0A] hover:bg-[#E7E7E0]'
              }`}
            >
              {openCards.payroll ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>

          <div className="bg-[#ECECE6] rounded-2xl px-5 py-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5E5E57]">
              PAY YOUR EMPLOYEES · W-2
            </div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5E5E57]">
              PAY YOUR CONTRACTORS · 1099
            </div>
          </div>

          {openCards.payroll && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="rounded-2xl border border-[#E6E6E0] bg-[#FAF9F6] p-4 flex items-start gap-3">
                <Users className="w-4 h-4 text-[#4F5BFF] mt-0.5 shrink-0" />
                <div className="text-xs text-[#44443F] leading-relaxed">
                  <strong className="text-[#0A0A0A] block mb-0.5">Automated W-2 Payroll Runs</strong>
                  Direct deposit debited directly from A1 Retail Novo Checking with automatic federal &amp; Washington State tax filings.
                </div>
              </div>
              <div className="rounded-2xl border border-[#E6E6E0] bg-[#FAF9F6] p-4 flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                <div className="text-xs text-[#44443F] leading-relaxed">
                  <strong className="text-[#0A0A0A] block mb-0.5">One-Tap 1099 Contractor Payouts</strong>
                  Track vendor W-9s and disburse contractor ACH payments with automatic year-end 1099-NEC filing.
                </div>
              </div>
            </div>
          )}
        </article>

        {/* Card 3: Tax prep & filing */}
        <article className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h3 className="text-lg font-bold text-[#0A0A0A]">Tax prep &amp; filing</h3>
              <p className="text-xs sm:text-sm text-[#5E5E57] leading-relaxed">
                Purchases are categorized automatically, and a cut of every deposit can be set aside for taxes. When tax season hits, file right in Novo, free for eligible businesses.⁴
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateSection('payments')}
                  className="px-4 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Learn more
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleCard('tax')}
              aria-expanded={openCards.tax}
              aria-label="Toggle Tax prep details"
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                openCards.tax
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-[#F3F3EE] text-[#0A0A0A] hover:bg-[#E7E7E0]'
              }`}
            >
              {openCards.tax ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>

          {openCards.tax && (
            <div className="bg-[#ECECE6] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#0A0A0A]">
                  Automatic Tax Reserve Active (20% Allocation Rule)
                </div>
                <div className="text-xs text-[#5E5E57]">
                  Every deposit into A1 Retail Novo Checking can automatically route a percentage into your dedicated Tax Reserve envelope.
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('payments')}
                className="px-4 py-2 rounded-xl bg-white border border-[#DCDCD5] hover:border-[#4F5BFF] text-xs font-semibold text-[#0A0A0A] whitespace-nowrap cursor-pointer"
              >
                Adjust Tax Reserve →
              </button>
            </div>
          )}
        </article>

        {/* Card 4: Up to $5M in FDIC coverage */}
        <article className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h3 className="text-lg font-bold text-[#0A0A0A]">Up to $5M in FDIC coverage</h3>
              <p className="text-xs sm:text-sm text-[#5E5E57] leading-relaxed">
                That&apos;s 20x the standard $250,000. Eligible deposits are insured through our partner bank and its sweep network.¹
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateSection('account')}
                  className="px-4 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Learn more
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleCard('fdic')}
              aria-expanded={openCards.fdic}
              aria-label="Toggle FDIC coverage details"
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                openCards.fdic
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-[#F3F3EE] text-[#0A0A0A] hover:bg-[#E7E7E0]'
              }`}
            >
              {openCards.fdic ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>

          {openCards.fdic && (
            <div className="bg-[#ECECE6] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#4F5BFF] shrink-0 mt-0.5" />
                <div className="text-xs text-[#44443F]">
                  <strong className="text-[#0A0A0A] block">
                    100% of {fmtUsd(availableBalance)} Covered via Middlesex Federal Savings, F.A.
                  </strong>
                  Sweep network capacity remaining: {fmtUsd(Math.max(0, 5_000_000 - availableBalance))} available without opening multiple banks.
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-[#15803D] bg-white px-3 py-1.5 rounded-lg border border-[#DCDCD5] whitespace-nowrap">
                $5,000,000 Insured
              </span>
            </div>
          )}
        </article>

        {/* Card 5: Corporate credit card + Partner Discounts (PDF page 3) */}
        <article className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h3 className="text-lg font-bold text-[#0A0A0A]">Corporate credit card</h3>
              <p className="text-xs sm:text-sm text-[#5E5E57] leading-relaxed">
                Earn up to 2% cash back⁷ on every eligible purchase with the Novo Business Credit Card. No annual fee, no cap on rewards, no gotchas.⁸
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateSection('funding')}
                  className="px-4 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Learn more
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleCard('card')}
              aria-expanded={openCards.card}
              aria-label="Toggle Corporate credit card details"
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                openCards.card
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-[#F3F3EE] text-[#0A0A0A] hover:bg-[#E7E7E0]'
              }`}
            >
              {openCards.card ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>

          {openCards.card && (
            <div className="bg-[#ECECE6] rounded-2xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left: CASH BACK */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#66665E] text-center">
                  CASH BACK
                </div>
                <div className="flex-1 bg-[#0A0A0A] text-white rounded-2xl p-6 flex flex-col justify-between min-h-[220px] relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold lowercase tracking-[-0.04em]">
                      novo
                    </span>
                    <span className="text-[10px] uppercase tracking-widest text-white/60">
                      Business Credit
                    </span>
                  </div>
                  <div className="space-y-1 my-4">
                    <div className="text-3xl font-black tracking-tight text-[#C9CEFF]">
                      2% Unlimited
                    </div>
                    <div className="text-xs text-white/75">
                      Unlocked with Novo balance ≥ $5,000 · $0 annual fee
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-white/60 pt-3 border-t border-white/10">
                    <span>A1 RETAIL COMPANY, LLC</span>
                    <span>Mastercard®</span>
                  </div>
                </div>
              </div>

              {/* Right: PARTNER DISCOUNTS 2x4 Grid */}
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#66665E] text-center">
                  PARTNER DISCOUNTS
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {NOVO_PARTNER_DISCOUNTS.map((perk) => (
                    <button
                      key={perk.name}
                      type="button"
                      onClick={() => onNavigateSection('funding')}
                      className="bg-white rounded-2xl p-4 border border-[#E5E5DF] hover:border-[#4F5BFF] transition-colors flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer"
                    >
                      <span
                        className="w-9 h-9 rounded-full inline-flex items-center justify-center text-xs font-extrabold tracking-tight"
                        style={{ backgroundColor: perk.badgeBg, color: perk.badgeText }}
                      >
                        {perk.monogram}
                      </span>
                      <span className="text-xs font-bold text-[#0A0A0A] mt-0.5">
                        {perk.name}
                      </span>
                      <span className="text-xs font-semibold text-[#4F5BFF]">
                        {perk.offer}
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onNavigateSection('funding')}
                    className="bg-white rounded-2xl p-4 border border-[#E5E5DF] hover:border-[#4F5BFF] transition-colors flex items-center justify-center text-xs font-semibold text-[#66665E] hover:text-[#0A0A0A] cursor-pointer"
                  >
                    And more →
                  </button>
                </div>
              </div>
            </div>
          )}
        </article>

        {/* Card 6: AI banking agent */}
        <article className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h3 className="text-lg font-bold text-[#0A0A0A]">AI banking agent</h3>
              <p className="text-xs sm:text-sm text-[#5E5E57] leading-relaxed">
                Always working, right inside your account. Ask about any transaction or invoice, get the answer from your own numbers, then jump straight to the screen to act on it. It never moves money on its own.⁶
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenAssist}
                  className="px-4 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C9CEFF]" />
                  <span>Ask Novo Assist</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleCard('agent')}
              aria-expanded={openCards.agent}
              aria-label="Toggle AI banking agent details"
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                openCards.agent
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-[#F3F3EE] text-[#0A0A0A] hover:bg-[#E7E7E0]'
              }`}
            >
              {openCards.agent ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>
          {openCards.agent && (
            <div className="bg-[#ECECE6] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-[#44443F]">
                Try asking: <span className="font-semibold text-[#0A0A0A]">&ldquo;Summarize Check #{transferMeta.checkNumber} from KeyBank&rdquo;</span> or <span className="font-semibold text-[#0A0A0A]">&ldquo;How much is in my Tax Reserve?&rdquo;</span>
              </div>
              <button
                type="button"
                onClick={onOpenAssist}
                className="px-3.5 py-2 rounded-xl bg-[#4F5BFF] hover:bg-[#3F4AE8] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Launch Novo Assist
              </button>
            </div>
          )}
        </article>

        {/* Card 7: No minimums, no monthly fees */}
        <article className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <h3 className="text-lg font-bold text-[#0A0A0A]">No minimums, no monthly fees</h3>
              <p className="text-xs sm:text-sm text-[#5E5E57] leading-relaxed">
                Every dollar counts when you&apos;re running a business. That&apos;s why we work hard to offer the same quality products and services for less. No compromises, no unnecessary costs — just a genuine commitment to helping your business grow.
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleCard('nofees')}
              aria-expanded={openCards.nofees}
              aria-label="Toggle No minimums details"
              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                openCards.nofees
                  ? 'bg-[#0A0A0A] text-white'
                  : 'bg-[#F3F3EE] text-[#0A0A0A] hover:bg-[#E7E7E0]'
              }`}
            >
              {openCards.nofees ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>
          {openCards.nofees && (
            <div className="bg-[#ECECE6] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="bg-white rounded-xl p-4 border border-[#E5E5DF]">
                <div className="text-[#66665E]">Monthly Account Fee</div>
                <div className="text-xl font-mono font-bold text-[#0A0A0A] mt-1">$0.00</div>
              </div>
              <div className="bg-white rounded-xl p-4 border border-[#E5E5DF]">
                <div className="text-[#66665E]">Minimum Balance Requirement</div>
                <div className="text-xl font-mono font-bold text-[#0A0A0A] mt-1">$0.00</div>
              </div>
              <div className="bg-white rounded-xl p-4 border border-[#E5E5DF]">
                <div className="text-[#66665E]">A1 Retail Fees Paid (2 Months)</div>
                <div className="text-xl font-mono font-bold text-[#15803D] mt-1">$0.00</div>
              </div>
            </div>
          )}
        </article>
      </section>

      {/* 3. Customer Testimonials (PDF pages 4–5) */}
      <section className="space-y-6">
        <div className="text-center space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-[#66665E] tracking-[-0.02em]">
            What other independent business owners are saying
          </h2>
          <div>
            <button
              type="button"
              onClick={() => onNavigateSection('account')}
              className="px-5 py-2.5 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Go to My Novo Account
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TESTIMONIALS.map((item) => (
            <div
              key={item.name}
              className="bg-white rounded-3xl border border-[#E6E6E0] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                {/* Warm Stone Editorial Portrait Monogram Block */}
                <div className="h-36 rounded-2xl bg-[#E8DDD0] flex flex-col items-center justify-center relative overflow-hidden">
                  <div className="w-16 h-16 rounded-full bg-[#1C1B1A] text-white font-bold text-lg inline-flex items-center justify-center ring-4 ring-white">
                    {item.initials}
                  </div>
                  <div className="w-24 h-2 rounded-full bg-black/10 mt-3" />
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#75756D]">{item.since}</div>
                  <h3 className="text-sm font-bold text-[#0A0A0A] leading-snug">
                    {item.headline}
                  </h3>
                  <p className="text-xs text-[#5E5E57] leading-relaxed">
                    {item.quote}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F0F0EA] flex flex-wrap gap-1.5 text-[11px]">
                <span className="px-2 py-0.5 rounded-md bg-[#F6F6F2] text-[#0A0A0A] font-medium">
                  {item.name}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#F6F6F2] text-[#5E5E57]">
                  {item.company}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#F6F6F2] text-[#66665E]">
                  {item.industry}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Every account and app, finally in sync (PDF page 5) */}
      <section className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-10 space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#0A0A0A]">
            Every account and app, finally in sync
          </h2>
          <p className="text-xs sm:text-sm text-[#5E5E57]">
            Stop juggling logins. Link your other banks and cards, accounting software and AI assistants, and see it all in Novo.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {CONNECTED_APPS.map((app) => {
            const isConnected = !!syncedApps[app.name];
            return (
              <button
                key={app.name}
                type="button"
                onClick={() =>
                  setSyncedApps((prev) => ({ ...prev, [app.name]: !prev[app.name] }))
                }
                className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                  isConnected
                    ? 'bg-[#F5F6FF] border-[#C9CEFF]'
                    : 'bg-[#F6F6F2] border-[#E6E6E0] hover:border-[#BDBDB5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-[#0A0A0A] truncate">
                    {app.name}
                  </span>
                  {isConnected ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#4F5BFF]">
                      <Check className="w-3 h-3" />
                      Synced
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium text-[#75756D]">
                      Connect
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#66665E]">{app.role}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Fast funding for a growing business (PDF pages 6–7) */}
      <section className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-10 space-y-6">
        <div className="space-y-3 max-w-3xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#0A0A0A]">
            Fast funding for a growing business
          </h2>
          <p className="text-xs sm:text-sm text-[#44443F] leading-relaxed">
            <strong className="text-[#0A0A0A]">Novo Business Loan.</strong> Skip the fees other lenders tack on. There are no application or origination fees, and no penalty for paying it off early. Your interest goes down with every payment, and you see your whole cost before you accept.⁹
          </p>
          <p className="text-xs sm:text-sm text-[#44443F] leading-relaxed">
            <strong className="text-[#0A0A0A]">Novo Funding.</strong> Turn it on when you need it. Draw just the amount that works, pay only for what you use and see your fees up front.⁸ No strings left hanging.
          </p>
        </div>

        {/* Accordions matching PDF page 6 */}
        <div className="divide-y divide-[#E6E6E0] border-y border-[#E6E6E0]">
          <div className="py-4">
            <button
              type="button"
              onClick={() =>
                setFundingAccordion(fundingAccordion === 'offers' ? 'eligibility' : 'offers')
              }
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-sm font-bold text-[#0A0A0A]">
                Offers right in your account
              </span>
              {fundingAccordion === 'offers' ? (
                <Minus className="w-4 h-4 text-[#0A0A0A]" />
              ) : (
                <Plus className="w-4 h-4 text-[#0A0A0A]" />
              )}
            </button>
            {fundingAccordion === 'offers' && (
              <p className="mt-2 text-xs text-[#5E5E57] leading-relaxed">
                If you&apos;re eligible, your offers show up right in your Novo account. No hunting for lenders, and no filling out application after application.
              </p>
            )}
          </div>

          <div className="py-4">
            <button
              type="button"
              onClick={() =>
                setFundingAccordion(fundingAccordion === 'eligibility' ? 'offers' : 'eligibility')
              }
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-sm font-bold text-[#0A0A0A]">
                Eligibility based on your business
              </span>
              {fundingAccordion === 'eligibility' ? (
                <Minus className="w-4 h-4 text-[#0A0A0A]" />
              ) : (
                <Plus className="w-4 h-4 text-[#0A0A0A]" />
              )}
            </button>
            {fundingAccordion === 'eligibility' && (
              <div className="mt-2 space-y-1.5 text-xs text-[#5E5E57]">
                <p>We look at your credit score, but also the real activity in your account:</p>
                <ul className="list-disc pl-5 text-[#0A0A0A] font-medium space-y-0.5">
                  <li>Deposits ({fmtUsd(transferMeta.transferAmount)} verified via Check #{transferMeta.checkNumber})</li>
                  <li>Invoices</li>
                  <li>Bills paid on time</li>
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Live Novo Business Loan & Novo Funding Cards (PDF pages 6–7) */}
        <div className="bg-[#ECECE6] rounded-2xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Business Loan Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#E5E5DF] space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#F6F6F2] border border-[#E5E5DF] inline-flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-[#0A0A0A]" />
                </span>
                <div>
                  <div className="text-sm font-bold text-[#0A0A0A]">Business Loan</div>
                  <div className="text-[11px] text-[#66665E]">12-month term</div>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[#15803D] bg-[#ECFDF5] px-2.5 py-0.5 rounded-md">
                Active
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div>
                <div className="text-[11px] text-[#66665E]">Remaining Balance</div>
                <div className="text-2xl font-mono font-bold text-[#0A0A0A] tabular-nums mt-0.5">
                  $70,000.00
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#66665E]">Amount Paid to Date</div>
                <div className="text-lg font-mono font-bold text-[#0A0A0A] tabular-nums mt-1">
                  $35,000.00
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#66665E]">Installments Due</span>
                <span className="font-semibold text-[#0A0A0A]">4 of 12 paid</span>
              </div>
              <div className="grid grid-cols-12 gap-1">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-3 rounded-xs ${
                      i < 4 ? 'bg-[#0A0A0A]' : 'bg-[#E6E6E0]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#F0F0EA] text-xs pt-1">
              <div className="py-2 flex items-center justify-between">
                <span className="text-[#5E5E57]">Oct 15</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[#0A0A0A]">$8,750.00</span>
                  <span className="text-[10px] font-semibold text-[#15803D] bg-[#ECFDF5] px-2 py-0.5 rounded">
                    Paid
                  </span>
                </div>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-[#5E5E57]">Nov 15</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[#0A0A0A]">$8,750.00</span>
                  <span className="text-[10px] font-semibold text-[#15803D] bg-[#ECFDF5] px-2 py-0.5 rounded">
                    Paid
                  </span>
                </div>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-[#5E5E57]">Dec 15</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[#0A0A0A]">$8,750.00</span>
                  <span className="text-[10px] font-medium text-[#66665E] bg-[#F6F6F2] px-2 py-0.5 rounded">
                    Scheduled
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#F0F0EA] flex items-center justify-between text-xs">
              <div className="flex items-center gap-6">
                <div>
                  <div className="text-[10px] text-[#66665E]">Prepayment penalty</div>
                  <div className="font-mono font-bold text-[#0A0A0A]">$0</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#66665E]">Origination fee</div>
                  <div className="font-mono font-bold text-[#0A0A0A]">$0</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('funding')}
                className="text-xs font-semibold text-[#4F5BFF] hover:underline cursor-pointer"
              >
                Explore Funding →
              </button>
            </div>
          </div>

          {/* Novo Funding Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#E5E5DF] flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#F6F6F2] border border-[#E5E5DF] inline-flex items-center justify-center">
                  <Landmark className="w-4 h-4 text-[#0A0A0A]" />
                </span>
                <div>
                  <div className="text-sm font-bold text-[#0A0A0A]">Novo Funding</div>
                  <div className="text-[11px] text-[#66665E]">Revenue-based funding</div>
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[#66665E]">Available Funding Limit</div>
                <div className="text-2xl font-mono font-bold text-[#0A0A0A] tabular-nums mt-0.5">
                  $9,800.00
                </div>
              </div>

              {/* Last 10 weeks sales bar chart (matching PDF page 6-7) */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-[11px] text-[#66665E]">
                  <span>Weekly sales · Stripe, Square, PayPal</span>
                  <span>Last 10 weeks</span>
                </div>
                <div className="h-24 flex items-end gap-1.5 pt-2">
                  {[42, 54, 48, 66, 62, 74, 70, 82, 88, 96].map((pct, idx) => (
                    <div key={idx} className="flex-1 flex flex-col justify-end h-full">
                      <div
                        className={`w-full rounded-t-md ${
                          idx >= 7 ? 'bg-[#0A0A0A]' : 'bg-[#C9CEFF]'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#F0F0EA] flex items-center justify-between gap-3">
              <p className="text-[11px] text-[#66665E]">
                Draw just what you need and access funds directly in checking.
              </p>
              <button
                type="button"
                onClick={() => onNavigateSection('funding')}
                className="px-3.5 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Draw Simulator
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. BANKING THAT [THINKS AHEAD] + Resource Guides (PDF pages 7–8) */}
      <section className="space-y-6">
        <div className="text-center max-w-3xl mx-auto py-8 space-y-4">
          <h2 className="text-[clamp(2rem,4.5vw,3.5rem)] font-black uppercase tracking-[-0.045em] leading-[1.0] text-[#0A0A0A]">
            BANKING THAT
            <br />
            <span className="inline-block bg-[#C9CEFF] px-3 py-0.5 rounded-sm mt-1">
              THINKS AHEAD
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-[#5E5E57] max-w-xl mx-auto leading-relaxed">
            Reminders that chase invoices, money set aside before tax time, credit offers that come to you. All with no monthly fees and no minimums.
          </p>
        </div>

        {/* 4 Resource Guide Cards (PDF page 8) */}
        <div className="space-y-3">
          {RESOURCE_GUIDES.map((guide) => (
            <button
              key={guide.id}
              type="button"
              onClick={() => setActiveGuide(guide)}
              className="w-full bg-white hover:border-[#4F5BFF] rounded-2xl border border-[#E6E6E0] p-4 sm:p-5 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-[#EEF0FF] text-[#4F5BFF] inline-flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#4F5BFF] mb-0.5">
                    {guide.tag}
                  </div>
                  <div className="text-sm font-bold text-[#0A0A0A] truncate">
                    {guide.title}
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#66665E] shrink-0" />
            </button>
          ))}
        </div>
      </section>

      {/* Resource Guide Reading Modal */}
      {activeGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeGuide.title}
        >
          <div className="bg-white rounded-3xl border border-[#E6E6E0] max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4F5BFF]">
                  Novo Resource Guide · {activeGuide.tag}
                </span>
                <h3 className="text-lg font-bold text-[#0A0A0A] mt-1">
                  {activeGuide.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                aria-label="Close guide"
                className="w-8 h-8 rounded-lg border border-[#E6E6E0] inline-flex items-center justify-center hover:bg-[#F6F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#44443F] leading-relaxed">
              {activeGuide.summary}
            </p>

            <ul className="space-y-2 text-xs text-[#1A1A18]">
              {activeGuide.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#4F5BFF] shrink-0 mt-0.5" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-[#F0F0EA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                className="px-4 py-2 rounded-xl border border-[#DCDCD5] text-xs font-semibold text-[#44443F] hover:bg-[#F6F6F2] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = activeGuide.targetSection;
                  const isAssist = activeGuide.id === 'ai-agent';
                  setActiveGuide(null);
                  if (isAssist) {
                    onOpenAssist();
                  } else {
                    onNavigateSection(target);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{activeGuide.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
