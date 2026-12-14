import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, LogOut, AlertCircle, X, Menu } from 'lucide-react';
import { getCompaniesList, getCompany, CompanyId, CompanyProfile } from '../data/statementsData';
import { BankPortalId } from '../data/bankPortals';
import { useAuth } from '../context/AuthContext';
import { A1BrandLogo } from './A1BrandLogo';
import { BankBrandLogo } from './BankBrandLogo';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onExportCsv: () => void;
  selectedCompanyId: CompanyId;
  onSelectCompany: (id: CompanyId) => void;
  onSwitchBank?: (bankId: BankPortalId) => void;
  onToggleSidebar?: () => void;
  loginDate?: Date;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onExportCsv,
  selectedCompanyId,
  onSelectCompany,
  onSwitchBank,
  onToggleSidebar,
  loginDate,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const activeCompanies = getCompaniesList(loginDate);
  const currentCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const { user, authError, clearAuthError, signInWithGoogle, signOutUser } = useAuth();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isMultiBankHub = activeTab === 'multi-bank-hub';
  const isOnlineStore = activeTab === 'online-store';
  const isNovoWorkspace = activeTab === 'novo-banking';
  const isWellsFargoWorkspace = activeTab === 'wells-fargo';
  const isKeyBankWorkspace =
    !isMultiBankHub && !isOnlineStore && !isNovoWorkspace && !isWellsFargoWorkspace;

  const navItems: Array<{ id: string; label: string; bankId?: BankPortalId }> = [
    { id: 'multi-bank-hub', label: 'All Banks' },
    { id: 'overview', label: 'KeyBank', bankId: 'keybank' },
    { id: 'wells-fargo', label: 'Wells Fargo', bankId: 'wells-fargo' },
    { id: 'novo-banking', label: 'Novo', bankId: 'novo' },
    { id: 'online-store', label: 'Online Store' },
    { id: 'transactions', label: 'Ledger' },
    { id: 'profit-loss', label: 'P&L' },
    { id: 'reports', label: 'Statements' },
  ];

  const activeWorkspaceLabel = isMultiBankHub
    ? 'A1 Retail Sneaker Company · Multi-Bank Hub'
    : isOnlineStore
    ? 'A1 Retail Sneaker Company · Online Store (eBay Catalog)'
    : isWellsFargoWorkspace
    ? 'Wells Fargo Business Online® Workspace'
    : isNovoWorkspace
    ? 'Novo Business Banking Workspace'
    : 'KeyBank Business Online Workspace';

  return (
    <header className="bg-white text-[#222222] border-b border-[#E2E2E2] sticky top-0 z-50 print:hidden">
      {/* Top A1 Retail Sneaker Company Utility Strip */}
      <div className="border-b border-[#EFEFEF] bg-[#FAFAFA]">
        <div className="max-w-6xl mx-auto px-6 h-10 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('multi-bank-hub')}
              className="font-bold tracking-tight text-[#111111] hover:text-[#E11D2E] transition-colors cursor-pointer whitespace-nowrap"
            >
              A1 Retail Sneaker Company
            </button>
            <span className="text-[#CCCCCC] hidden sm:inline" aria-hidden="true">|</span>
            {isKeyBankWorkspace ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 font-medium text-[#333333] hover:text-[#CC0000] transition-colors cursor-pointer whitespace-nowrap"
                  title="Switch active KeyBank commercial entity"
                >
                  <span className="font-semibold text-[#222222]">{currentCompany.shortName}</span>
                  <span className="font-mono text-[#666666] tabular-nums">
                    ({currentCompany.accountNumber.slice(-4)})
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#555555] transition-transform ${
                      dropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {dropdownOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-80 bg-white border border-[#D4D4D4] shadow-lg py-1.5 z-50">
                    <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#666666] border-b border-[#EFEFEF]">
                      KeyBank Commercial Entities
                    </div>
                    {activeCompanies.map((comp) => {
                      const isSelected = comp.id === selectedCompanyId;
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => {
                            onSelectCompany(comp.id);
                            setDropdownOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-xs transition-colors flex items-center justify-between border-b border-[#F5F5F5] last:border-b-0 cursor-pointer ${
                            isSelected ? 'bg-[#FDF4F4] text-[#222222]' : 'text-[#333333] hover:bg-[#F7F8F9]'
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-[#222222] flex items-center gap-2">
                              <span>{comp.name}</span>
                              <span className="text-[11px] font-normal text-[#666666]">{comp.badge}</span>
                            </div>
                            <div className="text-[11px] text-[#666666] font-mono tabular-nums mt-0.5">
                              Acct {comp.accountNumber} · {comp.statements.length} Statements
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#CC0000] shrink-0 ml-2" />}
                        </button>
                      );
                    })}
                    <div className="border-t border-[#EFEFEF] mt-1 pt-1 px-4 py-1.5 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          onExportCsv();
                          setDropdownOpen(false);
                        }}
                        className="text-xs font-medium text-[#006B9E] hover:underline cursor-pointer"
                      >
                        Download Ledger CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => setDropdownOpen(false)}
                        className="text-xs text-[#666666] hover:text-[#222222] cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <span className="hidden sm:inline text-[#52525B] truncate">
                {activeWorkspaceLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 text-[11px] text-[#555555] whitespace-nowrap">
            <span className="hidden md:inline font-medium text-[#52525B]">
              Banking Partners: KeyBank · Wells Fargo · Novo
            </span>
            <button
              type="button"
              onClick={onExportCsv}
              className="text-[#006B9E] hover:underline font-medium cursor-pointer"
            >
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Main Context-Aware Brand Header (Displays Active Bank Brand Logo OR A1 Retail Brand Logo) */}
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Active Brand Mark */}
        <button
          type="button"
          onClick={() => setActiveTab('multi-bank-hub')}
          className="flex items-center shrink-0 cursor-pointer focus:outline-none"
          title="Return to A1 Retail Sneaker Company Multi-Bank Dashboard"
        >
          {isMultiBankHub || isOnlineStore ? (
            <A1BrandLogo size="sm" />
          ) : isWellsFargoWorkspace ? (
            <BankBrandLogo bankId="wells-fargo" size="md" />
          ) : isNovoWorkspace ? (
            <BankBrandLogo bankId="novo" size="md" />
          ) : (
            <BankBrandLogo bankId="keybank" size="md" />
          )}
        </button>

        {/* Zone 2: Clean Single-Line Multi-Bank & Accounting Navigation */}
        <nav className="hidden md:flex items-center gap-5 h-full">
          {navItems.map((item) => {
            const isHub = item.id === 'multi-bank-hub' || item.id === 'online-store';
            const isNovo = item.id === 'novo-banking';
            const isWellsFargo = item.id === 'wells-fargo';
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
                }}
                className={`h-full flex items-center text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? isHub
                      ? 'border-[#E11D2E] text-[#111111] font-semibold'
                      : isNovo
                        ? 'border-[#4F5BFF] text-[#4F5BFF] font-semibold'
                        : isWellsFargo
                          ? 'border-[#D71E28] text-[#D71E28] font-semibold'
                          : 'border-[#CC0000] text-[#222222] font-semibold'
                    : isNovo
                      ? 'border-transparent text-[#4F5BFF] hover:text-[#3341EB] font-medium'
                      : isWellsFargo
                        ? 'border-transparent text-[#B31B24] hover:text-[#D71E28] font-medium'
                        : 'border-transparent text-[#4A4A4A] hover:text-[#111111] font-normal'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Account Sign-Off & Mobile Sidebar Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={signOutUser}
              className="px-3.5 py-2 text-xs font-medium text-[#333333] bg-white border border-[#CCCCCC] hover:border-[#111111] hover:text-[#111111] rounded transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              title={`Signed in as ${user.email || 'Account'} — Click to sign off`}
            >
              <span className="max-w-[120px] truncate">{user.email || 'Account'}</span>
              <span className="text-[#999999]" aria-hidden="true">·</span>
              <span className="font-semibold">Sign Off</span>
              <LogOut className="w-3.5 h-3.5 text-[#666666]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-5 py-2 text-xs font-medium text-white bg-[#111111] hover:bg-[#27272A] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign On
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleSidebar && onToggleSidebar()}
            className="lg:hidden p-2 text-[#333333] hover:text-[#111111] border border-[#E2E2E2] rounded cursor-pointer"
            aria-label="Open workspace sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Auth Error Notice */}
      {authError && (
        <div className="bg-[#FDF2F2] border-t border-[#F5C2C2] px-6 py-2 text-xs text-[#991B1B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 max-w-6xl mx-auto w-full">
            <AlertCircle className="w-4 h-4 text-[#CC0000] shrink-0" />
            <span>{authError}</span>
          </div>
          <button
            type="button"
            onClick={clearAuthError}
            className="p-1 text-[#991B1B] hover:text-[#222222] rounded cursor-pointer"
            aria-label="Dismiss sign-in error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </header>
  );
};
