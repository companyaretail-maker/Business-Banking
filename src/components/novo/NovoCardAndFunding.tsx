import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  CreditCard,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import { NOVO_PARTNER_DISCOUNTS } from './NovoPlatformShowcase';

interface NovoCardAndFundingProps {
  availableBalance: number;
  checkTransferAmount: number;
}

function fmtUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const NovoCardAndFunding: React.FC<NovoCardAndFundingProps> = ({
  availableBalance,
  checkTransferAmount,
}) => {
  const [monthlyCardSpend, setMonthlyCardSpend] = useState(12500);
  const [fundingDraw, setFundingDraw] = useState(5000);
  const [claimedPerks, setClaimedPerks] = useState<Record<string, boolean>>({
    QuickBooks: true,
    TurboTax: true,
  });
  const [drawConfirmation, setDrawConfirmation] = useState('');

  const qualifiesForTwoPercent = availableBalance >= 5000;
  const cashBackRate = qualifiesForTwoPercent ? 0.02 : 0.01;
  const annualCashBack = Math.round(monthlyCardSpend * 12 * cashBackRate * 100) / 100;
  const estimatedFundingFee = Math.round(fundingDraw * 0.015 * 100) / 100;

  return (
    <div className="space-y-8">
      {/* Section 1: Novo Business Credit Card™ + Partner Discounts (PDF page 3) */}
      <section className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#4F5BFF]">
              Corporate Credit Card &amp; Partner Perks
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#0A0A0A]">
              Novo Business Credit Card™ — 2% Unlimited Cash Back
            </h2>
            <p className="text-xs sm:text-sm text-[#5E5E57]">
              Earn 2% cash back on every eligible purchase with a Novo checking balance of $5,000 or more (A1 Retail balance: <strong className="font-mono text-[#0A0A0A]">{fmtUsd(availableBalance)}</strong>). $0 annual fee, no cap on rewards.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECFDF5] text-[#15803D] text-xs font-semibold whitespace-nowrap self-start md:self-auto">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{qualifiesForTwoPercent ? '2% Tier Unlocked' : '1% Tier Active'}</span>
          </span>
        </div>

        <div className="bg-[#ECECE6] rounded-2xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Card Visual + Cash Back Estimator */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="bg-[#0A0A0A] text-white rounded-2xl p-6 space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-lg font-extrabold lowercase tracking-[-0.04em]">
                  novo
                </span>
                <span className="text-[11px] font-semibold text-[#C9CEFF]">
                  2% Cash Back
                </span>
              </div>

              <div className="space-y-1">
                <div className="font-mono text-base tracking-[0.18em] text-white/90">
                  •••• •••• •••• 7824
                </div>
                <div className="text-[11px] text-white/60">
                  Issued by Continental Bank · Virtual &amp; Physical Card
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                <span className="font-semibold">A1 RETAIL COMPANY, LLC</span>
                <span className="font-mono text-white/75">Mastercard®</span>
              </div>
            </div>

            {/* Interactive Cash Back Estimator */}
            <div className="bg-white rounded-2xl p-5 border border-[#E5E5DF] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0A0A0A]">Est. Monthly Card Spend</span>
                <span className="font-mono font-bold text-[#0A0A0A] tabular-nums">
                  {fmtUsd(monthlyCardSpend)}
                </span>
              </div>
              <input
                type="range"
                min={1000}
                max={50000}
                step={500}
                value={monthlyCardSpend}
                onChange={(e) => setMonthlyCardSpend(Number(e.target.value))}
                aria-label="Estimated monthly business credit card spend"
                className="w-full accent-[#4F5BFF] cursor-pointer"
              />
              <div className="pt-2 border-t border-[#F0F0EA] flex items-center justify-between">
                <span className="text-xs text-[#5E5E57]">Estimated Annual Cash Back (2%)</span>
                <span className="font-mono text-lg font-bold text-[#15803D] tabular-nums">
                  {fmtUsd(annualCashBack)}/yr
                </span>
              </div>
            </div>
          </div>

          {/* Right: Interactive Partner Perks Grid (matching PDF page 3) */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5E5E57]">
                PARTNER DISCOUNTS — CLICK TO ACTIVATE
              </span>
              <span className="text-[11px] text-[#5E5E57]">
                {Object.values(claimedPerks).filter(Boolean).length} activated
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {NOVO_PARTNER_DISCOUNTS.map((perk) => {
                const claimed = !!claimedPerks[perk.name];
                return (
                  <button
                    key={perk.name}
                    type="button"
                    onClick={() =>
                      setClaimedPerks((prev) => ({ ...prev, [perk.name]: !prev[perk.name] }))
                    }
                    className={`bg-white rounded-2xl p-4 border text-center flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      claimed
                        ? 'border-[#4F5BFF] bg-[#F7F8FF]'
                        : 'border-[#E5E5DF] hover:border-[#BDBDB5]'
                    }`}
                  >
                    <span
                      className="w-9 h-9 rounded-full inline-flex items-center justify-center text-xs font-extrabold"
                      style={{ backgroundColor: perk.badgeBg, color: perk.badgeText }}
                    >
                      {perk.monogram}
                    </span>
                    <span className="text-xs font-bold text-[#0A0A0A] mt-0.5">{perk.name}</span>
                    <span className="text-xs font-semibold text-[#4F5BFF]">{perk.offer}</span>
                    <span
                      className={`mt-1 text-[10px] font-semibold inline-flex items-center gap-1 ${
                        claimed ? 'text-[#15803D]' : 'text-[#75756D]'
                      }`}
                    >
                      {claimed ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Perk Activated</span>
                        </>
                      ) : (
                        <span>Activate Perk</span>
                      )}
                    </span>
                  </button>
                );
              })}

              <div className="bg-white rounded-2xl p-4 border border-[#E5E5DF] flex flex-col items-center justify-center text-center gap-1">
                <span className="text-xs font-bold text-[#0A0A0A]">And more</span>
                <span className="text-[11px] text-[#66665E]">
                  Over $20,000 in curated SaaS &amp; retail vendor perks
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Fast Funding — Novo Business Loan & Novo Funding (PDF pages 6–7) */}
      <section className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#4F5BFF]">
            Fast Funding for a Growing Business
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#0A0A0A]">
            Offers right in your Novo account
          </h2>
          <p className="text-xs sm:text-sm text-[#5E5E57]">
            Eligibility considers your real account activity — including A1 Retail&apos;s verified{' '}
            <strong className="font-mono text-[#0A0A0A]">{fmtUsd(checkTransferAmount)}</strong> Check #2026 deposit.
          </p>
        </div>

        <div className="bg-[#ECECE6] rounded-2xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Novo Business Loan */}
          <div className="bg-white rounded-2xl p-6 border border-[#E5E5DF] space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#F6F6F2] border border-[#E5E5DF] inline-flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-[#0A0A0A]" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#0A0A0A]">Novo Business Loan™</h3>
                  <p className="text-[11px] text-[#66665E]">12-month term · Issued by Continental Bank</p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[#15803D] bg-[#ECFDF5] px-2.5 py-0.5 rounded-md">
                Pre-Qualified
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] text-[#66665E]">Example Remaining Balance</div>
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
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-3 rounded-xs ${idx < 4 ? 'bg-[#0A0A0A]' : 'bg-[#E6E6E0]'}`}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#F0F0EA] text-xs">
              <div>
                <div className="text-[11px] text-[#66665E]">Prepayment penalty</div>
                <div className="font-mono font-bold text-base text-[#0A0A0A]">$0</div>
              </div>
              <div>
                <div className="text-[11px] text-[#66665E]">Origination fee</div>
                <div className="font-mono font-bold text-base text-[#0A0A0A]">$0</div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#66665E] pt-1">
              <ShieldCheck className="w-4 h-4 text-[#4F5BFF] shrink-0" />
              <span>Interest goes down with every payment; full cost shown upfront.</span>
            </div>
          </div>

          {/* Interactive Novo Funding Draw Simulator */}
          <div className="bg-white rounded-2xl p-6 border border-[#E5E5DF] flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#F6F6F2] border border-[#E5E5DF] inline-flex items-center justify-center">
                  <Landmark className="w-4 h-4 text-[#0A0A0A]" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#0A0A0A]">Novo Funding</h3>
                  <p className="text-[11px] text-[#66665E]">Revenue-based funding · Draw only what you use</p>
                </div>
              </div>

              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-[11px] text-[#66665E]">Available Funding Limit</div>
                  <div className="text-2xl font-mono font-bold text-[#0A0A0A] tabular-nums mt-0.5">
                    $9,800.00
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#4F5BFF] bg-[#EEF0FF] px-2.5 py-1 rounded-lg">
                  Instant to Checking
                </span>
              </div>

              {/* Weekly Sales Bar Visual */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#66665E]">
                  <span>Weekly sales · Stripe, Square, PayPal</span>
                  <span>Last 10 weeks</span>
                </div>
                <div className="h-20 flex items-end gap-1.5">
                  {[42, 54, 48, 66, 62, 74, 70, 82, 88, 96].map((pct, i) => (
                    <div key={i} className="flex-1 flex flex-col justify-end h-full">
                      <div
                        className={`w-full rounded-t-md ${i >= 7 ? 'bg-[#0A0A0A]' : 'bg-[#C9CEFF]'}`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Draw Slider */}
              <div className="p-4 rounded-xl bg-[#F6F6F2] border border-[#E6E6E0] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0A0A0A]">Simulated Draw Amount</span>
                  <span className="font-mono font-bold text-[#0A0A0A] tabular-nums">
                    {fmtUsd(fundingDraw)}
                  </span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={9800}
                  step={100}
                  value={fundingDraw}
                  onChange={(e) => {
                    setFundingDraw(Number(e.target.value));
                    setDrawConfirmation('');
                  }}
                  aria-label="Simulated Novo Funding draw amount"
                  className="w-full accent-[#0A0A0A] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[11px] text-[#5E5E57]">
                  <span>Monthly Fee Estimate (1.5%/mo)</span>
                  <span className="font-mono font-semibold text-[#0A0A0A] tabular-nums">
                    {fmtUsd(estimatedFundingFee)}/mo
                  </span>
                </div>
              </div>
            </div>

            {drawConfirmation ? (
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{drawConfirmation}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setDrawConfirmation(
                    `Pre-qualification preview saved for ${fmtUsd(fundingDraw)} draw (no funds moved until final underwriting acceptance).`
                  )
                }
                className="w-full py-3 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold cursor-pointer"
              >
                Preview {fmtUsd(fundingDraw)} Draw Terms
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
