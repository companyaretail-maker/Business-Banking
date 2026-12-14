import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  LayoutGrid,
  Lock,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ALLOWED_SIGNIN_EMAIL } from '../constants/auth';
import { CompanyId } from '../data/types';
import {
  BANK_PORTALS,
  BankPortalConfig,
  BankPortalId,
  KEYBANK_ENTITIES,
  getBankPortalById,
} from '../data/bankPortals';
import { A1BrandLogo } from './A1BrandLogo';
import { BankBrandLogo } from './BankBrandLogo';
import { OnlineStoreTab } from './OnlineStoreTab';
import heroBannerImg from '../assets/images/a1_sneaker_hero_1797045971460.jpg';

export type SignOnDestination = 'hub' | BankPortalId;

interface SignOnPageProps {
  selectedBank: BankPortalId;
  selectedKeyBankEntity: CompanyId;
  onSelectBank: (bankId: BankPortalId) => void;
  onSelectKeyBankEntity: (companyId: CompanyId) => void;
  onPrepareDestination: (destination: SignOnDestination, keyBankEntity?: CompanyId) => void;
}

export const SignOnPage: React.FC<SignOnPageProps> = ({
  selectedBank,
  selectedKeyBankEntity,
  onSelectBank,
  onSelectKeyBankEntity,
  onPrepareDestination,
}) => {
  const { signInWithGoogle, authError, clearAuthError } = useAuth();
  const [destination, setDestination] = useState<SignOnDestination>('hub');
  const [viewMode, setViewMode] = useState<'sign-on' | 'store'>('sign-on');
  const [signingInTarget, setSigningInTarget] = useState<SignOnDestination | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const isSigningIn = signingInTarget !== null;
  const activeBank: BankPortalConfig | null =
    destination === 'hub' ? null : getBankPortalById(destination);

  const handleSelectTarget = (target: SignOnDestination) => {
    setDestination(target);
    if (target !== 'hub') {
      onSelectBank(target);
    }
  };

  const handleSignOn = async (target: SignOnDestination, entityOverride?: CompanyId) => {
    const resolvedEntity = entityOverride ?? selectedKeyBankEntity;
    setDestination(target);
    if (target !== 'hub') {
      onSelectBank(target);
    }
    onPrepareDestination(target, resolvedEntity);
    setSigningInTarget(target);
    try {
      await signInWithGoogle();
    } finally {
      setSigningInTarget(null);
    }
  };

  const primaryAccent = activeBank ? activeBank.accentHex : '#0E0E10';

  if (viewMode === 'store') {
    return (
      <OnlineStoreTab
        standaloneMode
        onBackToSignOn={() => setViewMode('sign-on')}
        onOpenSignOn={() => setViewMode('sign-on')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F6F7] text-[#111111] font-sans flex flex-col antialiased">
      {/* Top Brand Header: A1 Retail Sneaker Company */}
      <header className="bg-white border-b border-[#E4E4E7] sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 h-18 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => handleSelectTarget('hub')}
            className="cursor-pointer focus:outline-none"
            aria-label="A1 Retail Sneaker Company Home"
          >
            <A1BrandLogo size="sm" />
          </button>

          <nav
            aria-label="Banking partners navigation"
            className="hidden md:flex items-center gap-6 text-xs font-semibold text-[#52525B]"
          >
            <button
              type="button"
              onClick={() => handleSelectTarget('hub')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                destination === 'hub'
                  ? 'text-[#0E0E10] border-[#E11D2E]'
                  : 'border-transparent hover:text-[#0E0E10]'
              }`}
            >
              All Banking Partners
            </button>
            {BANK_PORTALS.map((bank) => {
              const active = destination === bank.id;
              return (
                <button
                  key={bank.id}
                  type="button"
                  onClick={() => handleSelectTarget(bank.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#0E0E10]'
                      : 'border-transparent hover:text-[#0E0E10]'
                  }`}
                  style={active ? { borderBottomColor: bank.accentHex } : undefined}
                >
                  {bank.shortName}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setViewMode('store')}
              className="py-1.5 border-b-2 border-transparent text-[#0E0E10] hover:border-[#E11D2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#E11D2E]" />
              <span>Online Store</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => handleSignOn(destination)}
            disabled={isSigningIn}
            className="px-4 py-2 text-xs font-semibold text-white rounded-md transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
            style={{ backgroundColor: primaryAccent }}
          >
            <span>
              {isSigningIn
                ? 'Signing On...'
                : activeBank
                ? `Sign On · ${activeBank.shortName}`
                : 'Sign On'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Flagship Editorial Hero Banner: A1 Retail Sneaker Company & Official Banking Partners */}
      <section className="relative bg-[#0B0B0D] text-white overflow-hidden border-b border-[#222226]">
        <img
          src={heroBannerImg}
          alt="A1 Retail Sneaker Company flagship showroom"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/80 to-[#09090B]/45"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-transparent to-black/25"
          aria-hidden="true"
        />

        <div className="relative max-w-[1440px] mx-auto px-6 sm:px-10 py-12 lg:py-16 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-5">
              <A1BrandLogo size="lg" inverted />

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F87171]">
                  Official Commercial Treasury &amp; Banking Portal · Seattle, WA
                </p>
                <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-[-0.03em] leading-[1.03] text-white text-balance">
                  A1 Retail Sneaker Company
                </h1>
                <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
                  Unified multi-bank treasury hub connecting our official banking partners —{' '}
                  <strong className="text-white font-semibold">KeyBank</strong>,{' '}
                  <strong className="text-white font-semibold">Wells Fargo</strong>, and{' '}
                  <strong className="text-white font-semibold">Novo</strong>. Sign on to view all accounts together or enter any partner bank&apos;s dedicated workspace directly.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={() => handleSignOn('hub')}
                  className="px-5 py-3 rounded-lg bg-[#E11D2E] hover:bg-[#C81827] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>
                    {signingInTarget === 'hub'
                      ? 'Opening Multi-Bank Dashboard...'
                      : 'Sign On to Multi-Bank Dashboard'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('store')}
                  className="px-5 py-3 rounded-lg bg-white text-[#0E0E10] hover:bg-white/90 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4 text-[#E11D2E]" />
                  <span>Shop Online Store</span>
                </button>
                <a
                  href="#banking-partners"
                  className="px-5 py-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/25 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Choose a Banking Partner ↓
                </a>
              </div>
            </div>

            {/* Official Banking Partners Lockup Card inside Hero */}
            <div className="lg:col-span-4 bg-white/[0.06] backdrop-blur-md border border-white/15 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-white/65 font-semibold">
                <span>Our Banking Partners</span>
                <span>3 Active</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {BANK_PORTALS.map((bank) => (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => handleSelectTarget(bank.id)}
                    className={`w-full px-3.5 py-2.5 rounded-lg border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      destination === bank.id
                        ? 'bg-white text-[#111111] border-white'
                        : 'bg-white/95 hover:bg-white text-[#111111] border-transparent'
                    }`}
                  >
                    <BankBrandLogo bankId={bank.id} size="sm" />
                    <span className="text-[11px] font-semibold text-[#52525B] inline-flex items-center gap-1 whitespace-nowrap">
                      <span>{destination === bank.id ? 'Selected' : 'Select'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Banking Partners Selector & Sign-On Destination Section */}
      <main
        id="banking-partners"
        className="flex-1 w-full max-w-[1440px] mx-auto px-6 sm:px-10 py-10 lg:py-12"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Official Banking Partners & Multi-Bank Dashboard Cards */}
          <section
            aria-labelledby="partners-heading"
            className="lg:col-span-7 space-y-5"
          >
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#71717A]">
                A1 Retail Sneaker Company · Banking Partners
              </p>
              <h2
                id="partners-heading"
                className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]"
              >
                Choose a bank workspace to enter
              </h2>
              <p className="text-sm text-[#52525B]">
                Every banking partner has its own branded workspace and live financial statements. Pick one below or open all three together in the Multi-Bank Dashboard.
              </p>
            </div>

            {/* Unified Multi-Bank Hub Card */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleSelectTarget('hub')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectTarget('hub');
                }
              }}
              aria-pressed={destination === 'hub'}
              className={`rounded-xl bg-white p-5 flex flex-col gap-3.5 transition-all cursor-pointer ${
                destination === 'hub'
                  ? 'border-2 border-[#0E0E10] bg-[#FAFAFB] shadow-xs'
                  : 'border border-[#E4E4E7] hover:border-[#A1A1AA]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  <A1BrandLogo size="sm" showSubtitle={false} />
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-bold text-[#111111]">
                      A1 Retail Multi-Bank Dashboard
                    </h3>
                    <p className="text-xs text-[#52525B]">
                      Consolidated cash overview across KeyBank, Wells Fargo &amp; Novo with 1-click workspace launchers
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#111111] whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                  {destination === 'hub' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#E11D2E]" />
                      <span>Selected</span>
                    </>
                  ) : (
                    <span className="text-[#71717A]">Select</span>
                  )}
                </span>
              </div>
              <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
                  3 Banking Partners · Consolidated Cash · Instant Workspace Switching
                </span>
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSignOn('hub');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#E11D2E] hover:underline whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <span>{signingInTarget === 'hub' ? 'Opening...' : 'Enter Hub'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 3 Branded Partner Bank Workspace Cards */}
            <div className="grid grid-cols-1 gap-4">
              {BANK_PORTALS.map((bank) => {
                const isSelected = destination === bank.id;
                const isThisBankLoading = signingInTarget === bank.id;
                return (
                  <div
                    key={bank.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectTarget(bank.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectTarget(bank.id);
                      }
                    }}
                    aria-pressed={isSelected}
                    className={`group rounded-xl bg-white p-5 flex flex-col justify-between gap-3.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-2 shadow-xs'
                        : 'border border-[#E4E4E7] hover:border-[#A1A1AA]'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: bank.accentHex,
                            backgroundColor: bank.surfaceTintHex,
                          }
                        : undefined
                    }
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-4 min-w-0">
                        <BankBrandLogo bankId={bank.id} size="sm" />
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-bold text-[#111111] leading-snug">
                            {bank.name}
                          </h3>
                          <p className="text-xs text-[#52525B] leading-relaxed">
                            {bank.tagline}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {isSelected ? (
                          <span
                            className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0"
                            style={{ color: bank.accentHex }}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Selected</span>
                          </span>
                        ) : (
                          <span className="text-xs text-[#71717A] group-hover:text-[#111111] transition-colors whitespace-nowrap shrink-0">
                            Select
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between gap-3">
                      <span className="font-mono text-[11px] text-[#52525B] tabular-nums truncate">
                        {bank.accountMeta}
                      </span>
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSignOn(bank.id);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 hover:underline cursor-pointer disabled:opacity-50"
                        style={{ color: bank.accentHex }}
                      >
                        <span>{isThisBankLoading ? 'Opening...' : 'Enter Workspace'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* KeyBank Entity Selector when KeyBank is picked */}
            {destination === 'keybank' && (
              <div className="pt-2 border-t border-[#E4E4E7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">
                  KeyBank Entity Destination
                </span>
                <div
                  role="group"
                  aria-label="Choose KeyBank business entity"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {KEYBANK_ENTITIES.map((entity) => {
                    const active = selectedKeyBankEntity === entity.id;
                    return (
                      <button
                        key={entity.id}
                        type="button"
                        onClick={() => onSelectKeyBankEntity(entity.id)}
                        className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#111111] text-white font-semibold'
                            : 'bg-white text-[#52525B] border border-[#E4E4E7] hover:border-[#A1A1AA] hover:text-[#111111] font-medium'
                        }`}
                      >
                        {entity.label} ·{' '}
                        <span className="font-mono tabular-nums">{entity.acctTail}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Destination Sign-On Panel */}
          <aside
            aria-label="Sign on panel"
            className="lg:col-span-5 bg-white border border-[#E4E4E7] rounded-xl overflow-hidden flex flex-col justify-between sticky top-24"
          >
            <div>
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: activeBank ? activeBank.accentHex : '#E11D2E' }}
                aria-hidden="true"
              />
              {activeBank?.secondaryRuleHex && (
                <div
                  className="h-[3px] w-full"
                  style={{ backgroundColor: activeBank.secondaryRuleHex }}
                  aria-hidden="true"
                />
              )}

              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    {activeBank ? (
                      <BankBrandLogo bankId={activeBank.id} size="lg" />
                    ) : (
                      <A1BrandLogo size="md" />
                    )}
                    <div className="text-xs text-[#665E5C]">
                      {activeBank
                        ? `Direct Sign-On Destination · ${activeBank.shortName} Workspace`
                        : 'Multi-Bank Dashboard · All 3 Banking Partners'}
                    </div>
                  </div>
                  <Lock className="w-4 h-4 text-[#71717A] shrink-0 mt-1" aria-hidden="true" />
                </div>

                <p className="text-sm text-[#3F3F46] leading-relaxed">
                  {activeBank
                    ? activeBank.workspaceDescription
                    : 'Opens the A1 Retail Sneaker Company Multi-Bank Dashboard with consolidated balances across KeyBank, Wells Fargo, and Novo, plus direct entry into each partner bank’s branded workspace.'}
                </p>

                {authError && (
                  <div
                    role="alert"
                    className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B] flex items-start justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={clearAuthError}
                      className="text-[#991B1B] hover:text-[#111111] cursor-pointer shrink-0"
                      aria-label="Dismiss sign-on error"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="space-y-4">
                  <div className="py-3 px-3.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#71717A]">
                        Authorized Sign-On Email
                      </div>
                      <div className="text-sm font-semibold text-[#111111] truncate">
                        {ALLOWED_SIGNIN_EMAIL}
                      </div>
                    </div>
                    <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSignOn(destination)}
                    disabled={isSigningIn}
                    className="w-full py-3 px-5 rounded-lg text-sm font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    style={{ backgroundColor: primaryAccent }}
                  >
                    <span>
                      {isSigningIn
                        ? activeBank
                          ? `Signing On to ${activeBank.shortName}...`
                          : 'Opening Multi-Bank Dashboard...'
                        : activeBank
                        ? `Sign On to ${activeBank.name}`
                        : 'Sign On to Multi-Bank Dashboard'}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>

                <div className="pt-5 border-t border-[#E4E4E7] space-y-2.5">
                  <div className="text-xs font-semibold text-[#111111]">
                    {activeBank
                      ? `Included in ${activeBank.shortName}`
                      : 'Included in A1 Retail Multi-Bank Hub'}
                  </div>
                  <ul className="space-y-2 text-xs text-[#52525B]">
                    {(activeBank
                      ? activeBank.highlights
                      : [
                          'KeyBank Business Online — 2024–2026 statements, P&L, Balance Sheet & filings',
                          'Wells Fargo Business — Navigate Checking, Savings, Signify® Card & Zelle®',
                          'Novo Business Banking — $5M FDIC, 2 open months, Check #2026 & Reserves',
                        ]
                    ).map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{ color: activeBank ? activeBank.accentHex : '#E11D2E' }}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="px-6 sm:px-8 py-4 bg-[#FAFAFA] border-t border-[#E4E4E7] space-y-2.5">
              <button
                type="button"
                onClick={() => setShowHelp((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-medium text-[#3F3F46] hover:text-[#111111] cursor-pointer"
              >
                <span>Need help signing on?</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#71717A] transition-transform ${
                    showHelp ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {showHelp && (
                <div className="text-xs text-[#52525B] leading-relaxed space-y-1.5 pt-1">
                  <p>
                    Sign on with Google using{' '}
                    <span className="font-semibold text-[#111111]">{ALLOWED_SIGNIN_EMAIL}</span>. Access is restricted to A1 Retail Sneaker Company&apos;s verified treasury account.
                  </p>
                  {activeBank && (
                    <p>
                      {activeBank.supportLabel}:{' '}
                      <span className="font-semibold text-[#111111] font-mono tabular-nums">
                        {activeBank.supportValue}
                      </span>
                    </p>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Brand Footer */}
      <footer className="bg-white border-t border-[#E5E5E7] py-6 px-6 sm:px-10">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#71717A]">
          <div className="flex items-center gap-3">
            <A1BrandLogo size="sm" showSubtitle={false} />
            <span aria-hidden="true">·</span>
            <span>A1 Retail Sneaker Company · Banking Partners: KeyBank · Wells Fargo · Novo · Member FDIC</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleSelectTarget('hub')}
              className={`hover:text-[#111111] transition-colors cursor-pointer whitespace-nowrap ${
                destination === 'hub' ? 'font-semibold text-[#111111]' : ''
              }`}
            >
              All Banks
            </button>
            {BANK_PORTALS.map((bank) => (
              <button
                key={bank.id}
                type="button"
                onClick={() => handleSelectTarget(bank.id)}
                className={`hover:text-[#111111] transition-colors cursor-pointer whitespace-nowrap ${
                  destination === bank.id ? 'font-semibold text-[#111111]' : ''
                }`}
              >
                {bank.shortName}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setViewMode('store')}
              className="hover:text-[#111111] font-semibold text-[#E11D2E] transition-colors cursor-pointer whitespace-nowrap"
            >
              Online Store
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
