import React, { useState } from 'react';
import { ArrowRight, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { NovoBankingBundle } from '../../data/a1NovoData';

export interface NovoReserveItem {
  id: string;
  name: string;
  balance: number;
  target: number;
  autoPercent?: number;
}

export type NovoWorkspaceSection =
  | 'account'
  | 'payments'
  | 'funding'
  | 'overview';

interface NovoAssistDrawerProps {
  open: boolean;
  onClose: () => void;
  bundle: NovoBankingBundle;
  availableBalance: number;
  totalReserveBalance: number;
  reserves: NovoReserveItem[];
  onJumpToSection: (section: NovoWorkspaceSection) => void;
}

interface AssistMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  actionLabel?: string;
  actionSection?: NovoWorkspaceSection;
}

function fmtUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const SUGGESTED_PROMPTS = [
  'What is my current Novo balance & spendable cash?',
  'Summarize Check #2026 from KeyBank',
  'How much is set aside in my Novo Reserves?',
  'Am I eligible for 2% cash back & $5M FDIC?',
];

export const NovoAssistDrawer: React.FC<NovoAssistDrawerProps> = ({
  open,
  onClose,
  bundle,
  availableBalance,
  totalReserveBalance,
  reserves,
  onJumpToSection,
}) => {
  const { profile, transferMeta } = bundle;
  const spendable = Math.max(0, availableBalance - totalReserveBalance);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi — I'm Novo Assist. I can answer questions directly from ${profile.holder}'s real Novo checking numbers, Check #${transferMeta.checkNumber} transfer, Reserves, and eligibility. I never move money on my own.`,
    },
  ]);

  if (!open) return null;

  const buildReply = (question: string): Omit<AssistMessage, 'id' | 'role'> => {
    const q = question.toLowerCase();

    if (q.includes('check') || q.includes('2026') || q.includes('keybank') || q.includes('transfer')) {
      return {
        text: `Check #${transferMeta.checkNumber} for ${fmtUsd(
          transferMeta.transferAmount
        )} was deposited on ${transferMeta.checkDateLong} from KeyBank Acct ${
          transferMeta.payerAccountMasked
        }. It transferred 100% of A1 Retail's 2026 KeyBank ending balance (${
          transferMeta.keyBankPeriodLabel
        }) into Novo Acct ${profile.accountNumber} with $0.00 fees and $0.00 variance.`,
        actionLabel: 'View Check #2026 Proof',
        actionSection: 'account',
      };
    }

    if (q.includes('reserve') || q.includes('tax') || q.includes('set aside')) {
      const breakdown = reserves
        .map((r) => `${r.name}: ${fmtUsd(r.balance)}`)
        .join(' · ');
      return {
        text: `You currently have ${fmtUsd(totalReserveBalance)} allocated across ${
          reserves.length
        } Novo Reserves (${breakdown}), leaving ${fmtUsd(
          spendable
        )} available to spend in Novo Business Checking.`,
        actionLabel: 'Manage Reserves',
        actionSection: 'payments',
      };
    }

    if (q.includes('cash back') || q.includes('card') || q.includes('fdic') || q.includes('5m') || q.includes('perks')) {
      return {
        text: `Yes — with ${fmtUsd(
          availableBalance
        )} in Novo Business Checking (well above the $5,000 minimum), you qualify for the full 2% unlimited cash back tier on the Novo Business Credit Card™ with $0 annual fee. Your entire ${fmtUsd(
          availableBalance
        )} deposit is covered under Novo's $5,000,000 FDIC sweep network via Middlesex Federal Savings, F.A.`,
        actionLabel: 'Open Card & Perks',
        actionSection: 'funding',
      };
    }

    if (q.includes('loan') || q.includes('funding') || q.includes('credit')) {
      return {
        text: `Based on your ${fmtUsd(
          transferMeta.transferAmount
        )} deposit volume and clean checking history, A1 Retail shows active eligibility for Novo Business Loan ($0 origination fee, $0 prepayment penalty) and Novo Funding (revenue-based line up to $9,800.00 available limit).`,
        actionLabel: 'Review Funding Offers',
        actionSection: 'funding',
      };
    }

    if (q.includes('invoice') || q.includes('pay') || q.includes('ach') || q.includes('wire')) {
      return {
        text: `You can send unlimited free Novo invoices (with automatic payment reminders) and pay vendors by ACH, wire, or mailed check directly from your ${fmtUsd(
          spendable
        )} spendable balance. I never initiate transfers without your explicit confirmation.`,
        actionLabel: 'Go to Payments & Invoicing',
        actionSection: 'payments',
      };
    }

    return {
      text: `${profile.holder}'s Novo Business Checking (Acct ${
        profile.accountNumber
      }, open 2 months: Nov & Dec 2026) holds ${fmtUsd(
        availableBalance
      )} total (${fmtUsd(spendable)} spendable + ${fmtUsd(
        totalReserveBalance
      )} in Reserves) with $0.00 monthly fees.`,
      actionLabel: 'View Account Ledger',
      actionSection: 'account',
    };
  };

  const submitQuestion = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const reply = buildReply(trimmed);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
      { id: `a-${Date.now() + 1}`, role: 'assistant', ...reply },
    ]);
    setInput('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Novo Assist"
    >
      <div className="w-full max-w-md bg-[#F6F6F2] h-full flex flex-col border-l border-[#E4E4DE] shadow-2xl">
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E6E6E0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#4F5BFF] text-white inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#0A0A0A] leading-tight">
                Novo Assist
              </h2>
              <p className="text-[11px] text-[#66665E]">
                Reads your real numbers · Never moves money on its own
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Novo Assist"
            className="w-8 h-8 rounded-lg border border-[#E2E2DC] bg-white hover:bg-[#F6F6F2] text-[#0A0A0A] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Account Snapshot Strip */}
        <div className="px-5 py-3 bg-[#EEF0FF] border-b border-[#D8DCFF] flex items-center justify-between text-xs">
          <span className="font-medium text-[#2E36A6]">
            A1 Retail Novo Checking
          </span>
          <span className="font-mono font-bold text-[#0A0A0A] tabular-nums">
            {fmtUsd(availableBalance)}
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#0A0A0A] text-white'
                    : 'bg-white border border-[#E5E5DF] text-[#1A1A18]'
                }`}
              >
                <p>{msg.text}</p>
                {msg.actionLabel && msg.actionSection && (
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToSection(msg.actionSection!);
                      onClose();
                    }}
                    className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F5BFF] hover:underline cursor-pointer"
                  >
                    <span>{msg.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Quick Prompts */}
          <div className="pt-2 space-y-1.5">
            <div className="text-[11px] font-semibold text-[#66665E]">
              Ask about your account
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => submitQuestion(prompt)}
                  className="text-left text-[11px] font-medium text-[#1A1A18] bg-white border border-[#E2E2DC] hover:border-[#4F5BFF] hover:text-[#4F5BFF] rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(input);
          }}
          className="p-4 bg-white border-t border-[#E6E6E0] space-y-2"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about a transaction, Check #2026, taxes..."
              className="flex-1 px-3.5 py-2.5 text-xs bg-[#F6F6F2] border border-[#E2E2DC] rounded-xl focus:outline-none focus:border-[#4F5BFF]"
            />
            <button
              type="submit"
              className="px-3.5 py-2.5 rounded-xl bg-[#0A0A0A] hover:bg-[#242422] text-white inline-flex items-center justify-center cursor-pointer"
              aria-label="Send message to Novo Assist"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-[#75756D]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#4F5BFF] shrink-0" />
            <span>Read-only insights from your Novo checking ledger.</span>
          </div>
        </form>
      </div>
    </div>
  );
};
