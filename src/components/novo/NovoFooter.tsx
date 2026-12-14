import React, { useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  CreditCard,
  FileText,
  HelpCircle,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { NovoLogo } from './NovoLogo';
import { NovoWorkspaceSection } from './NovoAssistDrawer';

interface NovoFooterProps {
  onNavigateSection: (section: NovoWorkspaceSection) => void;
  onOpenAssist: () => void;
  onDownloadPdf: () => void;
}

interface SearchShortcut {
  label: string;
  category: string;
  section: NovoWorkspaceSection;
}

const SEARCH_SHORTCUTS: SearchShortcut[] = [
  { label: 'No-fee Business Checking & Balance', category: 'Banking', section: 'account' },
  { label: 'Check #2026 Transfer & 2026 KeyBank Reconciliation', category: 'Statements', section: 'account' },
  { label: 'Payments, Free Invoicing & Vendor ACH/Wire', category: 'Payments', section: 'payments' },
  { label: 'Novo Reserves & Automatic Tax Set-Aside', category: 'Operations', section: 'payments' },
  { label: 'Payroll for W-2 Employees & 1099 Contractors', category: 'Payroll', section: 'payments' },
  { label: 'Novo Business Credit Card™ (2% Cash Back)', category: 'Credit', section: 'funding' },
  { label: 'Partner Perks (QuickBooks, TurboTax, Slack, Dropbox)', category: 'Perks', section: 'funding' },
  { label: 'Novo Business Loan & Revenue-Based Funding', category: 'Funding', section: 'funding' },
  { label: 'Up to $5M FDIC Sweep Network Coverage', category: 'Security', section: 'overview' },
  { label: 'Small Business Resource Guides', category: 'Resources', section: 'overview' },
];

export const NovoFooter: React.FC<NovoFooterProps> = ({
  onNavigateSection,
  onOpenAssist,
  onDownloadPdf,
}) => {
  const [query, setQuery] = useState('');

  const filteredShortcuts = query.trim()
    ? SEARCH_SHORTCUTS.filter(
        (item) =>
          item.label.toLowerCase().includes(query.toLowerCase()) ||
          item.category.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  return (
    <div className="space-y-4 pt-4 print:hidden">
      {/* Jet-Black Rounded Novo Footer Block (matching novo.co PDF pages 9-10) */}
      <footer className="bg-[#050505] text-white rounded-3xl overflow-hidden border border-[#1E1E1E]">
        {/* Top "Search for anything..." Bar */}
        <div className="px-6 sm:px-8 py-5 border-b border-white/10">
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-white/45 absolute left-0 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for anything..."
              aria-label="Search Novo features and banking tools"
              className="w-full bg-transparent pl-7 pr-4 py-1 text-sm text-white placeholder:text-white/45 focus:outline-none"
            />
          </div>

          {filteredShortcuts.length > 0 && (
            <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredShortcuts.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    onNavigateSection(item.section);
                    setQuery('');
                  }}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-left transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-white">{item.label}</div>
                    <div className="text-[10px] text-white/50">{item.category}</div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#8B95FF] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Structured 4-Column Link Directory */}
        <div className="px-6 sm:px-8 py-9 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <h3 className="text-white font-semibold text-xs">What You Can Do</h3>
            <ul className="space-y-2.5 text-white/60">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('account')}
                  className="hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5 text-white/40" />
                  <span>No-fee Business Checking</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('funding')}
                  className="hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5 text-white/40" />
                  <span>Business Credit</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('payments')}
                  className="hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5 text-white/40" />
                  <span>Payments</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('payments')}
                  className="hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-white/40" />
                  <span>Operations</span>
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-white font-semibold text-xs">Run Your Business</h3>
            <ul className="space-y-2.5 text-white/60">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('overview')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Get Started
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('account')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Manage Your Banking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('overview')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Connecting Your Tools
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('funding')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Grow Your Business
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('overview')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Keep Learning
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-white font-semibold text-xs">Support</h3>
            <ul className="space-y-2.5 text-white/60">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('overview')}
                  className="hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-white/40" />
                  <span>Learn</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenAssist}
                  className="hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-white/40" />
                  <span>Help &amp; Novo Assist</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onDownloadPdf}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Download PDF Statement
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-white font-semibold text-xs">Company</h3>
            <ul className="space-y-2.5 text-white/60">
              <li>
                <a
                  href="tel:8887006686"
                  className="hover:text-white transition-colors"
                >
                  Contact Us · (888) 700-6686
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('overview')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  About Novo Platform Inc.
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('overview')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Privacy Policy &amp; Legal
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Store Ratings & Brand Lockup */}
        <div className="px-6 sm:px-8 py-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <NovoLogo size="sm" inverted />

          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.08] border border-white/10 text-[11px]">
              <Star className="w-3.5 h-3.5 text-white fill-white" />
              <span className="font-mono font-semibold text-white tabular-nums">4.8</span>
              <span className="text-white/60">App Store</span>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.08] border border-white/10 text-[11px]">
              <Star className="w-3.5 h-3.5 text-white fill-white" />
              <span className="font-mono font-semibold text-white tabular-nums">4.5</span>
              <span className="text-white/60">Google Play</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Official Novo & Middlesex Federal Savings Legal Disclosures */}
      <div className="px-2 space-y-2 text-[11px] leading-relaxed text-[#66665E]">
        <p className="font-semibold text-[#1A1A18]">
          Copyright © 2026 Novo Platform Inc.
        </p>
        <p>
          Novo Platform Inc. (&ldquo;Novo&rdquo;) is a fintech, not a bank. Banking services provided by Middlesex Federal Savings, F.A., Member FDIC. Eligible deposits are insured up to $5,000,000 per depositor through Middlesex Federal Savings, F.A., Member FDIC, and other banks in its sweep network.
        </p>
        <p>
          The Novo Debit Card is issued by Middlesex Federal Savings, F.A., and the Novo Business Credit Card™ is issued by Continental Bank, pursuant to licenses from Mastercard® International Incorporated. Earn 2% cashback on eligible purchases with a Novo checking account balance of $5,000 or more, and 1% cashback with a balance under $5,000. The Novo Business Loan™ is issued by Continental Bank. The Novo Merchant Cash Advance is offered by Novo Funding LLC.
        </p>
      </div>
    </div>
  );
};
