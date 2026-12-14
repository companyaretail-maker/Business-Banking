import React, { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Layers,
  Plus,
  Send,
  Users,
} from 'lucide-react';
import { NovoReserveItem } from './NovoAssistDrawer';

export interface NovoInvoiceItem {
  id: string;
  invoiceNumber: string;
  client: string;
  amount: number;
  dueDate: string;
  autoReminder: boolean;
  status: 'Sent' | 'Paid';
}

interface NovoPaymentsAndReservesProps {
  availableBalance: number;
  spendableBalance: number;
  reserves: NovoReserveItem[];
  invoices: NovoInvoiceItem[];
  onCreatePayment: (payload: {
    method: 'ACH' | 'Wire' | 'Mailed Check';
    recipient: string;
    amount: number;
    memo: string;
  }) => void;
  onCreateInvoice: (payload: {
    client: string;
    amount: number;
    dueDate: string;
    autoReminder: boolean;
  }) => void;
  onMarkInvoicePaid: (invoiceId: string) => void;
  onUpdateReserveBalance: (reserveId: string, newBalance: number) => void;
  onAddReserve: (name: string, target: number, initialDeposit: number) => void;
  onRunPayroll: (payload: {
    workerType: 'W-2 Employee' | '1099 Contractor';
    recipient: string;
    amount: number;
  }) => void;
}

function fmtUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const NovoPaymentsAndReserves: React.FC<NovoPaymentsAndReservesProps> = ({
  availableBalance,
  spendableBalance,
  reserves,
  invoices,
  onCreatePayment,
  onCreateInvoice,
  onMarkInvoicePaid,
  onUpdateReserveBalance,
  onAddReserve,
  onRunPayroll,
}) => {
  const [subTab, setSubTab] = useState<'send' | 'invoices' | 'reserves' | 'payroll'>('send');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Send Money state
  const [method, setMethod] = useState<'ACH' | 'Wire' | 'Mailed Check'>('ACH');
  const [recipient, setRecipient] = useState('Pacific Wholesale Supply LLC');
  const [payAmount, setPayAmount] = useState('');
  const [payMemo, setPayMemo] = useState('');

  // Invoice state
  const [invClient, setInvClient] = useState('Cascade Retail Partners');
  const [invAmount, setInvAmount] = useState('');
  const [invDue, setInvDue] = useState('2026-12-28');
  const [invRemind, setInvRemind] = useState(true);

  // New Reserve state
  const [newReserveName, setNewReserveName] = useState('');
  const [newReserveTarget, setNewReserveTarget] = useState('15000');
  const [newReserveDeposit, setNewReserveDeposit] = useState('2500');

  // Payroll state
  const [workerType, setWorkerType] = useState<'W-2 Employee' | '1099 Contractor'>('W-2 Employee');
  const [payrollRecipient, setPayrollRecipient] = useState('Elena Ramirez — Store Manager');
  const [payrollAmount, setPayrollAmount] = useState('2850.00');

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    const amt = parseFloat(payAmount);
    if (!amt || amt <= 0) return;
    if (amt > spendableBalance) {
      setError('Amount exceeds your spendable Novo checking balance (funds in Reserves are protected).');
      return;
    }
    onCreatePayment({ method, recipient: recipient.trim() || 'Vendor', amount: amt, memo: payMemo.trim() });
    setPayAmount('');
    setPayMemo('');
    setFeedback(`${method} payment of ${fmtUsd(amt)} sent to ${recipient} with $0.00 Novo fee.`);
  };

  const handleInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    const amt = parseFloat(invAmount);
    if (!amt || amt <= 0) return;
    onCreateInvoice({
      client: invClient.trim() || 'Client',
      amount: amt,
      dueDate: invDue,
      autoReminder: invRemind,
    });
    setInvAmount('');
    setFeedback(`Free Novo invoice for ${fmtUsd(amt)} sent to ${invClient}.`);
  };

  const handleAddReserveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    const target = parseFloat(newReserveTarget) || 5000;
    const deposit = parseFloat(newReserveDeposit) || 0;
    if (!newReserveName.trim()) return;
    if (deposit > spendableBalance) {
      setError('Initial reserve transfer exceeds spendable checking balance.');
      return;
    }
    onAddReserve(newReserveName.trim(), target, deposit);
    setFeedback(`Created Novo Reserve "${newReserveName.trim()}" with ${fmtUsd(deposit)} allocated.`);
    setNewReserveName('');
  };

  const handlePayrollSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    const amt = parseFloat(payrollAmount);
    if (!amt || amt <= 0) return;
    if (amt > spendableBalance) {
      setError('Payroll disbursement exceeds spendable checking balance.');
      return;
    }
    onRunPayroll({
      workerType,
      recipient: payrollRecipient.trim() || 'Team Member',
      amount: amt,
    });
    setFeedback(`Scheduled ${workerType} payout of ${fmtUsd(amt)} to ${payrollRecipient} from Novo Checking.`);
  };

  return (
    <div className="space-y-6">
      {/* Top Cash Split & Sub-Mode Selector */}
      <section className="bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#4F5BFF]">
              Payments, Reserves &amp; Payroll
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#0A0A0A] mt-0.5">
              Move money, chase invoices, and protect tax cash
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="px-4 py-2.5 rounded-2xl bg-[#F6F6F2] border border-[#E6E6E0]">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#66665E]">
                Spendable Balance
              </div>
              <div className="font-mono text-base font-bold text-[#0A0A0A] tabular-nums">
                {fmtUsd(spendableBalance)}
              </div>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-[#EEF0FF] border border-[#D4D9FF]">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#3341EB]">
                Total Checking + Reserves
              </div>
              <div className="font-mono text-base font-bold text-[#0A0A0A] tabular-nums">
                {fmtUsd(availableBalance)}
              </div>
            </div>
          </div>
        </div>

        {/* Sub-navigation bar */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F0F0EA]">
          {(
            [
              { id: 'send', label: 'Send Money (ACH / Wire / Check)', icon: Send },
              { id: 'invoices', label: 'Free Novo Invoices', icon: FileText },
              { id: 'reserves', label: 'Novo Reserves', icon: Layers },
              { id: 'payroll', label: 'Payroll (W-2 & 1099)', icon: Users },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSubTab(item.id);
                  setFeedback('');
                  setError('');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0A0A0A] text-white'
                    : 'bg-[#F6F6F2] text-[#44443F] hover:bg-[#EAEAE4]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}
        {feedback && (
          <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
      </section>

      {/* Send Money Panel */}
      {subTab === 'send' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handlePaymentSubmit}
            className="lg:col-span-7 bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-7 space-y-4"
          >
            <h3 className="text-base font-bold text-[#0A0A0A]">Send a Vendor Payment</h3>
            <div className="grid grid-cols-3 gap-2">
              {(['ACH', 'Wire', 'Mailed Check'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    method === m
                      ? 'bg-[#EEF0FF] border-[#4F5BFF] text-[#2E36A6]'
                      : 'bg-[#F6F6F2] border-[#E6E6E0] text-[#44443F] hover:border-[#BDBDB5]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1.5">
                  Recipient / Vendor
                </label>
                <input
                  type="text"
                  required
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl focus:outline-none focus:border-[#4F5BFF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1.5">
                  Amount (USD)
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl tabular-nums focus:outline-none focus:border-[#4F5BFF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1.5">
                Memo / Invoice Reference
              </label>
              <input
                type="text"
                value={payMemo}
                onChange={(e) => setPayMemo(e.target.value)}
                placeholder="Inventory restock — PO #4102"
                className="w-full px-3.5 py-2.5 text-xs bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl focus:outline-none focus:border-[#4F5BFF]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Send {method} Payment ($0.00 Novo Fee)
            </button>
          </form>

          <div className="lg:col-span-5 bg-[#ECECE6] rounded-3xl p-6 space-y-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5E5E57]">
              MONEY OUT · NO HIDDEN FEES
            </div>
            <div className="bg-white rounded-2xl p-5 border border-[#E5E5DF] space-y-3 text-xs text-[#44443F]">
              <div className="flex items-center justify-between">
                <span>Standard ACH Transfers</span>
                <strong className="font-mono text-[#15803D]">$0.00</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Mailed Paper Checks (Printed &amp; Sent)</span>
                <strong className="font-mono text-[#15803D]">$0.00</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Incoming Domestic Wires</span>
                <strong className="font-mono text-[#15803D]">$0.00</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>ATM Fee Refunds</span>
                <strong className="font-mono text-[#4F5BFF]">Unlimited</strong>
              </div>
            </div>
            <p className="text-[11px] text-[#5E5E57] leading-relaxed">
              Submitted payments post immediately to A1 Retail&apos;s Novo Checking ledger and automatically update your spendable balance.
            </p>
          </div>
        </section>
      )}

      {/* Free Novo Invoicing Panel */}
      {subTab === 'invoices' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleInvoiceSubmit}
            className="lg:col-span-5 bg-white rounded-3xl border border-[#E6E6E0] p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-[#0A0A0A]">Create a Free Novo Invoice</h3>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1.5">
                Client Name
              </label>
              <input
                type="text"
                required
                value={invClient}
                onChange={(e) => setInvClient(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl focus:outline-none focus:border-[#4F5BFF]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1.5">
                  Invoice Amount
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={invAmount}
                  onChange={(e) => setInvAmount(e.target.value)}
                  placeholder="1450.00"
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl tabular-nums focus:outline-none focus:border-[#4F5BFF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1.5">
                  Due Date
                </label>
                <input
                  type="date"
                  value={invDue}
                  onChange={(e) => setInvDue(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl focus:outline-none focus:border-[#4F5BFF]"
                />
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-[#44443F] cursor-pointer">
              <input
                type="checkbox"
                checked={invRemind}
                onChange={(e) => setInvRemind(e.target.checked)}
                className="rounded border-[#BDBDB5] accent-[#4F5BFF]"
              />
              <span>Enable automatic payment reminders (Novo chases overdue invoices)</span>
            </label>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Send Free Invoice &amp; Payment Link
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E6E6E0] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0A0A0A]">Active Novo Invoices</h3>
              <span className="text-xs text-[#66665E]">{invoices.length} invoices</span>
            </div>
            <div className="divide-y divide-[#F0F0EA]">
              {invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#0A0A0A]">
                      {inv.invoiceNumber} · {inv.client}
                    </div>
                    <div className="text-[11px] text-[#66665E] mt-0.5">
                      Due {inv.dueDate} · {inv.autoReminder ? 'Auto-reminders ON' : 'Manual reminders'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-[#0A0A0A] tabular-nums">
                      {fmtUsd(inv.amount)}
                    </span>
                    {inv.status === 'Paid' ? (
                      <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#15803D] text-[11px] font-semibold">
                        Paid
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onMarkInvoicePaid(inv.id);
                          setFeedback(
                            `Invoice ${inv.invoiceNumber} (${fmtUsd(inv.amount)}) paid and deposited into Novo Checking.`
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#EEF0FF] hover:bg-[#DFE3FF] text-[#2E36A6] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Record Payment</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Novo Reserves Panel */}
      {subTab === 'reserves' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {reserves.map((res) => {
              const pct = Math.min(100, Math.round((res.balance / Math.max(1, res.target)) * 100));
              return (
                <div
                  key={res.id}
                  className="bg-white rounded-3xl border border-[#E6E6E0] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0A0A0A]">{res.name}</span>
                      {res.autoPercent ? (
                        <span className="text-[11px] font-semibold text-[#4F5BFF] bg-[#EEF0FF] px-2 py-0.5 rounded-md">
                          Auto {res.autoPercent}%
                        </span>
                      ) : null}
                    </div>
                    <div className="font-mono text-2xl font-bold text-[#0A0A0A] tabular-nums">
                      {fmtUsd(res.balance)}
                    </div>
                    <div className="w-full h-2 bg-[#ECECE6] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#4F5BFF] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#66665E]">
                      <span>{pct}% of goal</span>
                      <span className="font-mono tabular-nums">Goal {fmtUsd(res.target)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#F0F0EA]">
                    <button
                      type="button"
                      onClick={() => {
                        if (spendableBalance < 1000) {
                          setError('Less than $1,000 spendable balance remaining.');
                          return;
                        }
                        setError('');
                        onUpdateReserveBalance(res.id, res.balance + 1000);
                        setFeedback(`Moved $1,000.00 into "${res.name}".`);
                      }}
                      className="flex-1 py-2 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      +$1,000
                    </button>
                    <button
                      type="button"
                      disabled={res.balance < 1000}
                      onClick={() => {
                        setError('');
                        onUpdateReserveBalance(res.id, Math.max(0, res.balance - 1000));
                        setFeedback(`Released $1,000.00 from "${res.name}" back to Spendable Checking.`);
                      }}
                      className="flex-1 py-2 rounded-xl bg-[#F6F6F2] hover:bg-[#EAEAE4] text-[#0A0A0A] text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      −$1,000
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleAddReserveSubmit}
            className="lg:col-span-4 bg-white rounded-3xl border border-[#E6E6E0] p-6 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#4F5BFF]" />
              <h3 className="text-sm font-bold text-[#0A0A0A]">Create New Novo Reserve</h3>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1">
                Reserve Name
              </label>
              <input
                type="text"
                required
                value={newReserveName}
                onChange={(e) => setNewReserveName(e.target.value)}
                placeholder="e.g. Q1 Inventory Restock"
                className="w-full px-3.5 py-2.5 text-xs bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl focus:outline-none focus:border-[#4F5BFF]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1">
                  Target ($)
                </label>
                <input
                  type="number"
                  min="100"
                  value={newReserveTarget}
                  onChange={(e) => setNewReserveTarget(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1">
                  Initial Move ($)
                </label>
                <input
                  type="number"
                  min="0"
                  value={newReserveDeposit}
                  onChange={(e) => setNewReserveDeposit(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold cursor-pointer"
            >
              Create Reserve Envelope
            </button>
          </form>
        </section>
      )}

      {/* Payroll W-2 / 1099 Panel */}
      {subTab === 'payroll' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handlePayrollSubmit}
            className="lg:col-span-7 bg-white rounded-3xl border border-[#E6E6E0] p-6 sm:p-7 space-y-4"
          >
            <h3 className="text-base font-bold text-[#0A0A0A]">
              Run Novo Payroll (W-2 &amp; 1099)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(['W-2 Employee', '1099 Contractor'] as const).map((wt) => (
                <button
                  key={wt}
                  type="button"
                  onClick={() => {
                    setWorkerType(wt);
                    setPayrollRecipient(
                      wt === 'W-2 Employee'
                        ? 'Elena Ramirez — Store Manager'
                        : 'Northwest Display Design LLC'
                    );
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    workerType === wt
                      ? 'bg-[#EEF0FF] border-[#4F5BFF] text-[#2E36A6]'
                      : 'bg-[#F6F6F2] border-[#E6E6E0] text-[#44443F]'
                  }`}
                >
                  Pay {wt}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1.5">
                  Team Member / Contractor
                </label>
                <input
                  type="text"
                  required
                  value={payrollRecipient}
                  onChange={(e) => setPayrollRecipient(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl focus:outline-none focus:border-[#4F5BFF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#66665E] mb-1.5">
                  Net Disbursement (USD)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={payrollAmount}
                  onChange={(e) => setPayrollAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#F6F6F2] border border-[#DCDCD5] rounded-xl tabular-nums focus:outline-none focus:border-[#4F5BFF]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0A0A0A] hover:bg-[#222220] text-white text-xs font-semibold cursor-pointer"
            >
              Run {workerType} Payout from Novo Checking
            </button>
          </form>

          <div className="lg:col-span-5 bg-[#ECECE6] rounded-3xl p-6 space-y-3 text-xs text-[#44443F]">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5E5E57]">
              PAY YOUR EMPLOYEES · W-2 &amp; CONTRACTORS · 1099
            </div>
            <p className="leading-relaxed">
              Payroll runs debit directly from A1 Retail Company, LLC&apos;s Novo Checking account with automatic federal &amp; Washington State tax filing and year-end W-2 / 1099-NEC statements.
            </p>
            <div className="bg-white rounded-2xl p-4 border border-[#E5E5DF] space-y-2">
              <div className="flex justify-between">
                <span>EIN on File</span>
                <strong className="font-mono text-[#0A0A0A]">33-2041664</strong>
              </div>
              <div className="flex justify-between">
                <span>Direct Deposit Funding</span>
                <strong className="text-[#15803D]">Same-Day Eligible</strong>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
