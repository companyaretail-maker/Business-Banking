import React, { useMemo } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Landmark,
  Scale,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { getCompany, CompanyId } from '../data/statementsData';
import { getNovoBankingBundle } from '../data/a1NovoData';
import { INITIAL_ACCOUNTS } from '../data/businessData';
import { BANK_PORTALS, BankPortalId } from '../data/bankPortals';
import { A1BrandLogo } from './A1BrandLogo';
import { BankBrandLogo } from './BankBrandLogo';
import { formatLongDate } from '../utils/dateUtils';
import heroBannerImg from '../assets/images/a1_sneaker_hero_1797045971460.jpg';

interface MultiBankDashboardTabProps {
  loginDate?: Date;
  selectedCompanyId: CompanyId;
  onSwitchBank: (bankId: BankPortalId) => void;
  onNavigateTab: (tab: string) => void;
  onExportFullExcel: () => void;
}

function fmtUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const MultiBankDashboardTab: React.FC<MultiBankDashboardTabProps> = ({
  loginDate,
  selectedCompanyId,
  onSwitchBank,
  onNavigateTab,
  onExportFullExcel,
}) => {
  const keyBankProfile = useMemo(
    () => getCompany(selectedCompanyId, loginDate),
    [selectedCompanyId, loginDate]
  );
  const novoBundle = useMemo(() => getNovoBankingBundle(loginDate), [loginDate]);

  const keyBankBalance =
    keyBankProfile.statements[keyBankProfile.statements.length - 1]?.endingBalance ?? 0;

  const wellsFargoLiquidCash = useMemo(
    () =>
      INITIAL_ACCOUNTS.filter((a) => a.type === 'checking' || a.type === 'savings').reduce(
        (sum, a) => sum + a.balance,
        0
      ),
    []
  );

  const novoBalance = novoBundle.transferMeta.currentNovoBalance;

  const totalConsolidatedCash =
    Math.round((keyBankBalance + wellsFargoLiquidCash + novoBalance) * 100) / 100;

  const asOfLabel = formatLongDate(loginDate ?? new Date());

  const workspaceCards = [
    {
      portal: BANK_PORTALS.find((b) => b.id === 'keybank')!,
      balanceLabel: '2026 Verified Checking Balance',
      balance: keyBankBalance,
      subMetricLabel: 'Statements & History',
      subMetricValue: `${keyBankProfile.statements.length} cycles (2024–2026)`,
      routingLine: `Acct ${keyBankProfile.accountNumber} · ABA ${keyBankProfile.routingNumber}`,
      quickLinks: [
        { label: 'P&L Statement', tab: 'profit-loss' },
        { label: 'Balance Sheet', tab: 'balance-sheet' },
        { label: 'PDF Statements', tab: 'reports' },
      ],
    },
    {
      portal: BANK_PORTALS.find((b) => b.id === 'wells-fargo')!,
      balanceLabel: 'Liquid Business Cash (Checking + Savings)',
      balance: wellsFargoLiquidCash,
      subMetricLabel: 'Connected Products',
      subMetricValue: '4 Accounts (Navigate, Savings, Signify®, Line)',
      routingLine: 'Checking ••••4821 · Savings ••••9104 · ABA 125008547',
      quickLinks: [
        { label: 'Zelle® & Transfers', tab: 'wells-fargo' },
        { label: 'Signify® Card', tab: 'wells-fargo' },
        { label: 'WF Statements', tab: 'wells-fargo' },
      ],
    },
    {
      portal: BANK_PORTALS.find((b) => b.id === 'novo')!,
      balanceLabel: 'Available Novo Checking Balance',
      balance: novoBalance,
      subMetricLabel: 'Account Standing',
      subMetricValue: `2 Months Open · Check #${novoBundle.transferMeta.checkNumber} Cleared`,
      routingLine: `Acct ${novoBundle.profile.accountNumber} · ABA ${novoBundle.profile.routingNumber} · $5M FDIC`,
      quickLinks: [
        { label: 'Check #2026 Proof', tab: 'novo-banking' },
        { label: 'Novo Reserves', tab: 'novo-banking' },
        { label: '2% Card & Perks', tab: 'novo-banking' },
      ],
    },
  ];

  return (
    <div className="space-y-8">
      {/* A1 Retail Sneaker Company Multi-Bank Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden bg-[#0B0B0D] text-white border border-[#222226]">
        <img
          src={heroBannerImg}
          alt="A1 Retail Sneaker Company flagship interior"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/82 to-[#09090B]/55"
          aria-hidden="true"
        />

        <div className="relative p-6 sm:p-8 lg:p-10 grid grid-cols-1 xl:grid-cols-12 gap-8 items-end">
          <div className="xl:col-span-7 space-y-4">
            <A1BrandLogo size="md" inverted />
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F87171]">
                Multi-Bank Commercial Treasury Dashboard · As of {asOfLabel}
              </p>
              <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-[-0.03em] leading-[1.06] text-white">
                A1 Retail Sneaker Company
              </h1>
              <p className="text-xs sm:text-sm text-white/80 max-w-xl leading-relaxed">
                Consolidated command center across all three official banking partners — KeyBank Business Online, Wells Fargo Business, and Novo Business Banking. Enter any partner&apos;s branded workspace below.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('online-store')}
                  className="px-4 py-2 rounded-lg bg-white text-[#0E0E10] hover:bg-white/90 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#E11D2E]" />
                  <span>Open A1 Online Store (eBay Catalog)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="xl:col-span-5 bg-white/[0.08] backdrop-blur-md border border-white/15 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                  Combined Liquidity Across 3 Banks
                </div>
                <div className="text-3xl font-mono font-bold text-white tabular-nums mt-1">
                  {fmtUsd(totalConsolidatedCash)}
                </div>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#4ADE80] shrink-0 mt-1" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/15 text-[11px]">
              <div>
                <div className="text-white/60">KeyBank</div>
                <div className="font-mono font-semibold text-white tabular-nums">
                  {fmtUsd(keyBankBalance)}
                </div>
              </div>
              <div>
                <div className="text-white/60">Wells Fargo</div>
                <div className="font-mono font-semibold text-white tabular-nums">
                  {fmtUsd(wellsFargoLiquidCash)}
                </div>
              </div>
              <div>
                <div className="text-white/60">Novo</div>
                <div className="font-mono font-semibold text-white tabular-nums">
                  {fmtUsd(novoBalance)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Official Banking Partners — Individual Branded Workspace Cards */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#71717A]">
              Official Banking Partners
            </p>
            <h2 className="text-xl font-bold text-[#111111] tracking-tight">
              Dedicated Bank Workspaces
            </h2>
          </div>
          <span className="text-xs text-[#52525B]">
            Each bank opens with its own branding, accounts, statements &amp; exports
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {workspaceCards.map(({ portal, balanceLabel, balance, subMetricLabel, subMetricValue, routingLine, quickLinks }) => (
            <article
              key={portal.id}
              className="bg-white rounded-xl border border-[#E4E4E7] overflow-hidden flex flex-col justify-between transition-colors hover:border-[#A1A1AA]"
            >
              <div>
                {/* Bank Brand Signature Top Rule */}
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: portal.accentHex }}
                  aria-hidden="true"
                />
                {portal.secondaryRuleHex && (
                  <div
                    className="h-[3px] w-full"
                    style={{ backgroundColor: portal.secondaryRuleHex }}
                    aria-hidden="true"
                  />
                )}

                <div className="p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <BankBrandLogo bankId={portal.id} size="md" />
                    <span
                      className="text-[11px] font-semibold whitespace-nowrap"
                      style={{ color: portal.accentHex }}
                    >
                      Active Partner
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#111111]">{portal.name}</h3>
                    <p className="text-xs text-[#52525B] mt-1 leading-relaxed">
                      {portal.tagline}
                    </p>
                  </div>

                  {/* Live Balance Box */}
                  <div
                    className="rounded-lg p-4 border border-black/[0.06]"
                    style={{ backgroundColor: portal.surfaceTintHex }}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
                      {balanceLabel}
                    </div>
                    <div className="text-2xl font-mono font-bold text-[#111111] tabular-nums mt-1">
                      {fmtUsd(balance)}
                    </div>
                    <div className="text-[11px] font-mono text-[#52525B] tabular-nums mt-2">
                      {routingLine}
                    </div>
                  </div>

                  <div className="text-xs space-y-1">
                    <div className="text-[11px] text-[#71717A]">{subMetricLabel}</div>
                    <div className="font-semibold text-[#111111]">{subMetricValue}</div>
                  </div>

                  {/* Quick Deep Links */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {quickLinks.map((ql) => (
                      <button
                        key={ql.label}
                        type="button"
                        onClick={() => onNavigateTab(ql.tab)}
                        className="px-2.5 py-1 rounded-md bg-[#F6F6F7] hover:bg-[#ECECEE] border border-[#E4E4E7] text-[11px] font-medium text-[#27272A] transition-colors cursor-pointer"
                      >
                        {ql.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-[#FAFAFA] border-t border-[#EFEFF1]">
                <button
                  type="button"
                  onClick={() => onSwitchBank(portal.id)}
                  className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer"
                  style={{ backgroundColor: portal.accentHex }}
                >
                  <span>Open {portal.shortName} Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Consolidated Treasury Filings & Reports Strip */}
      <section className="bg-white rounded-xl border border-[#E4E4E7] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFEFF1]">
          <div className="flex items-center gap-2.5">
            <Landmark className="w-4 h-4 text-[#E11D2E]" />
            <div>
              <h2 className="text-sm font-bold text-[#111111]">
                A1 Retail Sneaker Company — Accounting, Tax &amp; Commercial Filings
              </h2>
              <p className="text-xs text-[#52525B]">
                Direct access to audited 2024–2026 P&amp;L, Balance Sheets, Statements, and Bank Verification Letters
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExportFullExcel}
            className="px-3.5 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Full Excel Workbook</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { id: 'profit-loss', label: 'Profit & Loss', icon: TrendingUp },
            { id: 'balance-sheet', label: 'Balance Sheet', icon: Scale },
            { id: 'reports', label: 'PDF Statements', icon: FileText },
            { id: 'documents', label: 'Documents Vault', icon: FolderOpen },
            { id: 'verification-letters', label: 'Bank Letters', icon: BadgeCheck },
            { id: 'voided-check', label: 'Voided Check', icon: FileCheck2 },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigateTab(tool.id)}
                className="p-3.5 rounded-lg bg-[#FAFAFA] hover:bg-[#F4F4F5] border border-[#E4E4E7] hover:border-[#A1A1AA] text-left flex flex-col gap-2 transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#111111]" />
                <span className="text-xs font-semibold text-[#111111]">{tool.label}</span>
              </button>
            );
          })}
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#71717A]">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            <span>A1 Retail Company, LLC (DBA A1 Retail Sneaker Company) · EIN {keyBankProfile.ein} · WA UBI {keyBankProfile.ubi}</span>
          </span>
          <span>Member FDIC Banking Partners</span>
        </div>
      </section>
    </div>
  );
};
