import React from 'react';
import {
  LayoutGrid,
  LayoutDashboard,
  Receipt,
  TrendingUp,
  Scale,
  FileText,
  FolderOpen,
  FileCheck2,
  BarChart3,
  Bot,
  FileSpreadsheet,
  BadgeCheck,
  Landmark,
  Building2,
  ShoppingBag,
  X,
} from 'lucide-react';
import { getCompaniesList, getCompany, CompanyId } from '../data/statementsData';
import { BankPortalId } from '../data/bankPortals';
import { A1BrandLogo } from './A1BrandLogo';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedCompanyId: CompanyId;
  onSelectCompany: (id: CompanyId) => void;
  onSwitchBank?: (bankId: BankPortalId) => void;
  onExportFullExcel: () => void;
  loginDate?: Date;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface SidebarSection {
  heading: string;
  items: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    bankId?: BankPortalId;
  }>;
}

const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    heading: 'A1 Retail Treasury',
    items: [
      { id: 'multi-bank-hub', label: 'Multi-Bank Dashboard', icon: LayoutGrid },
      { id: 'online-store', label: 'Online Store (eBay)', icon: ShoppingBag },
    ],
  },
  {
    heading: 'Banking Partner Workspaces',
    items: [
      { id: 'overview', label: 'KeyBank Business Online', icon: LayoutDashboard, bankId: 'keybank' },
      { id: 'wells-fargo', label: 'Wells Fargo Business', icon: Building2, bankId: 'wells-fargo' },
      { id: 'novo-banking', label: 'Novo Business Banking', icon: Landmark, bankId: 'novo' },
    ],
  },
  {
    heading: 'Ledgers & Analytics',
    items: [
      { id: 'transactions', label: 'Transaction Ledger', icon: Receipt },
      { id: 'analytics', label: 'Channel Analytics', icon: BarChart3 },
    ],
  },
  {
    heading: 'Accounting & Excel',
    items: [
      { id: 'profit-loss', label: 'Profit & Loss (P&L)', icon: TrendingUp },
      { id: 'balance-sheet', label: 'Balance Sheet', icon: Scale },
    ],
  },
  {
    heading: 'Documents & Filings',
    items: [
      { id: 'documents', label: 'Documents Vault (PDF / Word)', icon: FolderOpen },
      { id: 'verification-letters', label: 'Bank Verification Letters', icon: BadgeCheck },
      { id: 'reports', label: 'Statements (PDF & Word)', icon: FileText },
      { id: 'voided-check', label: 'Business Voided Check', icon: FileCheck2 },
    ],
  },
  {
    heading: 'Treasury Advisory',
    items: [{ id: 'ai-advisor', label: 'AI Treasury Advisor', icon: Bot }],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  selectedCompanyId,
  onSelectCompany,
  onSwitchBank,
  onExportFullExcel,
  loginDate,
  mobileOpen,
  onCloseMobile,
}) => {
  const companies = getCompaniesList(loginDate);
  const currentCompany = getCompany(selectedCompanyId, loginDate);

  const sidebarBody = (
    <div className="h-full flex flex-col justify-between bg-[#0E0E10] text-white">
      <div className="space-y-5 overflow-y-auto py-5">
        {/* A1 Retail Sneaker Company Sidebar Brand Header */}
        <div className="px-4 pb-4 border-b border-[#222226] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('multi-bank-hub');
              onCloseMobile();
            }}
            className="cursor-pointer text-left focus:outline-none"
          >
            <A1BrandLogo size="sm" inverted />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1 text-neutral-400 hover:text-white cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="space-y-5" aria-label="Dashboard Workspace Navigation">
          {SIDEBAR_SECTIONS.map((section) => (
            <div key={section.heading} className="space-y-1">
              <div className="px-4 text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                {section.heading}
              </div>
              <div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isHubItem = item.id === 'multi-bank-hub' || item.id === 'online-store';
                  const isNovoItem = item.id === 'novo-banking';
                  const isWellsFargoItem = item.id === 'wells-fargo';
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.bankId && onSwitchBank) {
                          onSwitchBank(item.bankId);
                        } else {
                          setActiveTab(item.id);
                        }
                        onCloseMobile();
                      }}
                      className={`w-full px-4 py-2.5 text-left text-xs flex items-center gap-3 transition-colors cursor-pointer ${
                        active
                          ? isHubItem
                            ? 'bg-[#261618] text-white font-semibold border-l-[3px] border-[#E11D2E]'
                            : isNovoItem
                              ? 'bg-[#1D243B] text-white font-semibold border-l-[3px] border-[#4F5BFF]'
                              : isWellsFargoItem
                                ? 'bg-[#2E1416] text-white font-semibold border-l-[3px] border-[#FFCD41]'
                                : 'bg-[#262626] text-white font-semibold border-l-[3px] border-[#CC0000]'
                          : 'text-neutral-300 hover:bg-[#1B1B1B] hover:text-white border-l-[3px] border-transparent font-normal'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isHubItem
                            ? 'text-[#F87171]'
                            : isNovoItem
                              ? 'text-[#8B95FF]'
                              : isWellsFargoItem
                                ? 'text-[#FFCD41]'
                                : active
                                  ? 'text-[#CC0000]'
                                  : 'text-neutral-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* KeyBank Entity Switcher */}
        <div className="px-4 pt-3 border-t border-[#222226] space-y-2">
          <label
            htmlFor="sidebar-entity-select"
            className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block"
          >
            KeyBank Active Entity
          </label>
          <select
            id="sidebar-entity-select"
            value={selectedCompanyId}
            onChange={(e) => onSelectCompany(e.target.value as CompanyId)}
            className="w-full px-3 py-2 text-xs font-semibold text-white bg-[#1A1A1E] border border-[#303036] rounded-md focus:outline-none focus:border-[#CC0000] cursor-pointer"
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName} (••••{c.accountNumber.slice(-4)})
              </option>
            ))}
          </select>
          <div className="text-[10px] font-mono text-neutral-400 tabular-nums">
            Acct {currentCompany.accountNumber} · ABA {currentCompany.routingNumber}
          </div>
        </div>
      </div>

      {/* Bottom Excel Package Quick Export */}
      <div className="p-4 border-t border-[#222226] space-y-2">
        <button
          type="button"
          onClick={() => {
            onExportFullExcel();
            onCloseMobile();
          }}
          className="w-full py-2.5 px-3 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" />
          <span>Export Excel Package (.xlsx)</span>
        </button>
        <div className="text-[10px] text-neutral-500 text-center">
          P&amp;L · Balance Sheet · Monthly · Ledger
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="workspace-sidebar hidden lg:block w-64 shrink-0 bg-[#0E0E10] border-r border-[#222226] print:hidden">
        <div className="sticky top-26 h-[calc(100vh-6.5rem)]">
          {sidebarBody}
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={onCloseMobile} />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
};
