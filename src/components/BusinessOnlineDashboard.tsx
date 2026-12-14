import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeftRight,
  Send,
  Search,
  CheckCircle2,
  Building2,
  CreditCard,
  Landmark,
  ShieldCheck,
  Plus,
  AlertCircle,
  Calendar,
  FileText,
  Download,
  Trash2,
} from 'lucide-react';
import { ModalType } from '../data/businessData';
import { useAuth } from '../context/AuthContext';
import {
  cancelAppointment,
  fetchDashboard,
  SqlAppointment,
  SqlBusinessAccount,
  SqlBusinessApplication,
  SqlBusinessTransaction,
  submitCardPayment,
  submitInternalTransfer,
  submitZellePayment,
} from '../lib/api';

interface BusinessOnlineDashboardProps {
  username: string;
  refreshNonce: number;
  onSignOff: () => void;
  onOpenModal: (modal: ModalType) => void;
  onExploreProducts: () => void;
}

export const BusinessOnlineDashboard: React.FC<BusinessOnlineDashboardProps> = ({
  username,
  refreshNonce,
  onSignOff,
  onOpenModal,
  onExploreProducts,
}) => {
  const { getIdToken } = useAuth();
  const [accounts, setAccounts] = useState<SqlBusinessAccount[]>([]);
  const [transactions, setTransactions] = useState<SqlBusinessTransaction[]>([]);
  const [applications, setApplications] = useState<SqlBusinessApplication[]>([]);
  const [appointments, setAppointments] = useState<SqlAppointment[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  const [activeAction, setActiveAction] = useState<'zelle' | 'transfer' | 'card'>('zelle');
  const [selectedAccFilter, setSelectedAccFilter] = useState<number | 'all'>('all');
  const [txSearch, setTxSearch] = useState('');

  // Zelle form
  const [zelleMode, setZelleMode] = useState<'send' | 'request'>('send');
  const [zelleTarget, setZelleTarget] = useState('Pacific Packaging Co.');
  const [zelleAmt, setZelleAmt] = useState('');
  const [zelleMemo, setZelleMemo] = useState('');

  // Transfer & Card payment form
  const [fromAccId, setFromAccId] = useState<number>(0);
  const [toAccId, setToAccId] = useState<number>(0);
  const [transferAmt, setTransferAmt] = useState('');
  const [cardPayAmt, setCardPayAmt] = useState('');
  const [feedback, setFeedback] = useState('');
  const [cancelingId, setCancelingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setLoadError('Your session has expired. Please sign on again.');
        setLoading(false);
        return;
      }
      const data = await fetchDashboard(token);
      setAccounts(data.accounts);
      setTransactions(data.transactions);
      setApplications(data.applications);
      setAppointments(data.appointments);

      const depositAccounts = data.accounts.filter(
        (a) => a.accountType === 'checking' || a.accountType === 'savings'
      );
      if (depositAccounts.length >= 2) {
        setFromAccId((prev) => prev || depositAccounts[0].id);
        setToAccId((prev) => prev || depositAccounts[1].id);
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load account summary.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshNonce]);

  const totalCashCents = accounts
    .filter((a) => a.accountType === 'checking' || a.accountType === 'savings')
    .reduce((sum, a) => sum + a.balanceCents, 0);

  const creditCardAccount = accounts.find((a) => a.accountType === 'credit');

  const formatDollars = (cents: number) =>
    (cents / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const handleZelleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setFeedback('');
    const val = parseFloat(zelleAmt);
    if (!val || val <= 0) return;

    setSubmittingAction(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign on again to continue.');
      const res = await submitZellePayment(token, {
        mode: zelleMode,
        counterparty: zelleTarget,
        amount: val,
        memo: zelleMemo,
      });

      setAccounts((prev) => prev.map((a) => (a.id === res.account.id ? res.account : a)));
      setTransactions((prev) => [res.transaction, ...prev]);
      setZelleAmt('');
      setZelleMemo('');
      setFeedback(
        zelleMode === 'send'
          ? `Sent $${val.toFixed(2)} to ${zelleTarget} via Zelle® for Business.`
          : `Payment of $${val.toFixed(2)} recorded from ${zelleTarget} via Zelle®.`
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to process Zelle® transfer.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setFeedback('');
    const val = parseFloat(transferAmt);
    if (!val || val <= 0 || fromAccId === toAccId) return;

    setSubmittingAction(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign on again to continue.');
      const res = await submitInternalTransfer(token, {
        fromAccountId: fromAccId,
        toAccountId: toAccId,
        amount: val,
      });

      setAccounts((prev) =>
        prev.map((a) => {
          if (a.id === res.fromAccount.id) return res.fromAccount;
          if (a.id === res.toAccount.id) return res.toAccount;
          return a;
        })
      );
      setTransactions((prev) => [res.transaction, ...prev]);
      setTransferAmt('');
      setFeedback(
        `Transferred $${val.toFixed(2)} from ${res.fromAccount.name} to ${res.toAccount.name}.`
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to complete transfer.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCardPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setFeedback('');
    const val = parseFloat(cardPayAmt);
    if (!val || val <= 0 || !creditCardAccount) return;

    setSubmittingAction(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign on again to continue.');
      const res = await submitCardPayment(token, {
        fromAccountId: fromAccId,
        cardAccountId: creditCardAccount.id,
        amount: val,
      });

      setAccounts((prev) =>
        prev.map((a) => {
          if (a.id === res.fromAccount.id) return res.fromAccount;
          if (a.id === res.cardAccount.id) return res.cardAccount;
          return a;
        })
      );
      setTransactions((prev) => [res.transaction, ...prev]);
      setCardPayAmt('');
      setFeedback(
        `Paid $${val.toFixed(2)} toward ${res.cardAccount.name} (${res.cardAccount.mask}).`
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to process card payment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCancelAppointment = async (id: number) => {
    setCancelingId(id);
    try {
      const token = await getIdToken();
      if (!token) return;
      await cancelAppointment(token, id);
      setAppointments((prev) => prev.filter((item) => item.id !== id));
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    } finally {
      setCancelingId(null);
    }
  };

  const filteredTx = transactions.filter((tx) => {
    const matchesAcc = selectedAccFilter === 'all' || tx.accountId === selectedAccFilter;
    const matchesText =
      !txSearch.trim() ||
      tx.description.toLowerCase().includes(txSearch.toLowerCase()) ||
      tx.category.toLowerCase().includes(txSearch.toLowerCase());
    return matchesAcc && matchesText;
  });

  const handleExportCsv = () => {
    const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const header = ['Date', 'Description', 'Category', 'Status', 'Amount (USD)'];
    const rows = filteredTx.map((tx) => [
      escapeCell(tx.txDate),
      escapeCell(tx.description),
      escapeCell(tx.category),
      escapeCell(tx.status),
      (tx.amountCents / 100).toFixed(2),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wellsfargo-business-activity.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const depositAccounts = accounts.filter(
    (a) => a.accountType === 'checking' || a.accountType === 'savings'
  );

  return (
    <div className="bg-[#F6F4F2] min-h-[calc(100vh-68px)] py-8">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
        {/* Welcome Banner */}
        <div className="bg-white rounded-xl p-6 border border-[#E5E0DC] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[12.5px] font-semibold text-[#B31B24]">
              Wells Fargo Business Online®
            </div>
            <h1 className="text-[26px] sm:text-[30px] font-normal text-[#141414] mt-0.5">
              Welcome back, {username}
            </h1>
            <p className="text-[13.5px] text-[#665E5C] mt-0.5">
              Total Liquid Business Cash:{' '}
              <strong className="text-[#141414] tabular-nums">
                ${formatDollars(totalCashCents)}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExploreProducts}
              className="border border-[#C7C2BF] bg-white hover:bg-[#F4F0ED] text-[#3B3331] text-[13.5px] font-semibold px-4 py-2 rounded-full cursor-pointer whitespace-nowrap"
            >
              Business Banking Home
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('product-selector')}
              className="border border-[#3B3331] bg-white hover:bg-[#F4F0ED] text-[#141414] text-[13.5px] font-semibold px-5 py-2 rounded-full cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Open New Business Account
            </button>
            <button
              type="button"
              onClick={onSignOff}
              className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[13.5px] font-semibold px-5 py-2 rounded-full cursor-pointer whitespace-nowrap"
            >
              Sign Off
            </button>
          </div>
        </div>

        {/* Localized Error Banner */}
        {loadError && (
          <div
            role="alert"
            className="mt-5 bg-white border border-[#D71E28]/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[#B31B24]"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="text-[13px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
            >
              Try again
            </button>
          </div>
        )}

        {/* Account Cards Grid */}
        {loading ? (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((slot) => (
              <div
                key={slot}
                className="bg-white rounded-xl p-5 border border-[#E5E0DC] h-[174px] animate-pulse"
              >
                <div className="h-3 w-20 bg-[#EAE5E1] rounded mb-3" />
                <div className="h-4 w-40 bg-[#EAE5E1] rounded mb-4" />
                <div className="h-7 w-32 bg-[#EAE5E1] rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                onClick={() => setSelectedAccFilter(selectedAccFilter === acc.id ? 'all' : acc.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedAccFilter(selectedAccFilter === acc.id ? 'all' : acc.id);
                  }
                }}
                className={`bg-white rounded-xl p-5 border transition-all cursor-pointer flex flex-col justify-between ${
                  selectedAccFilter === acc.id
                    ? 'border-[#D71E28] ring-2 ring-[#D71E28]/15'
                    : 'border-[#E5E0DC] hover:border-[#B5AEA9]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[#665E5C] mb-2">
                    <span className="text-[12px] font-semibold uppercase tracking-wide">
                      {acc.accountType === 'checking'
                        ? 'Checking'
                        : acc.accountType === 'savings'
                        ? 'Savings'
                        : acc.accountType === 'credit'
                        ? 'Credit Card'
                        : 'Line of Credit'}
                    </span>
                    {acc.accountType === 'credit' ? (
                      <CreditCard className="w-4 h-4 text-[#D71E28]" />
                    ) : acc.accountType === 'loc' ? (
                      <Building2 className="w-4 h-4 text-[#5A469B]" />
                    ) : (
                      <Landmark className="w-4 h-4 text-[#3B3331]" />
                    )}
                  </div>
                  <div className="text-[15px] font-semibold text-[#141414]">
                    {acc.name}{' '}
                    <span className="font-normal text-[#665E5C] tabular-nums">{acc.mask}</span>
                  </div>
                  <div className="text-[26px] font-bold text-[#141414] mt-2 tabular-nums">
                    ${formatDollars(acc.balanceCents)}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[#F0ECE9] text-[12px]">
                  <div className="text-[#665E5C]">{acc.detailLabel}</div>
                  <div className="font-semibold text-[#5A469B] mt-0.5">{acc.detailValue}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Main Workspace: Quick Payments/Transfers + Transactions */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Zelle, Internal Transfers, and Pay Card */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-xl p-5 border border-[#E5E0DC]">
              <div className="flex items-center gap-1 p-1 bg-[#F4F0ED] rounded-lg mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setActiveAction('zelle');
                    setFeedback('');
                    setActionError(null);
                  }}
                  className={`flex-1 py-2 text-[13px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    activeAction === 'zelle'
                      ? 'bg-white text-[#6D1ED4] shadow-xs'
                      : 'text-[#3B3331]'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  Zelle®
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAction('transfer');
                    setFeedback('');
                    setActionError(null);
                  }}
                  className={`flex-1 py-2 text-[13px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    activeAction === 'transfer'
                      ? 'bg-white text-[#141414] shadow-xs'
                      : 'text-[#3B3331]'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Transfer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAction('card');
                    setFeedback('');
                    setActionError(null);
                  }}
                  className={`flex-1 py-2 text-[13px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    activeAction === 'card'
                      ? 'bg-white text-[#D71E28] shadow-xs'
                      : 'text-[#3B3331]'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Pay Card
                </button>
              </div>

              {actionError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-[#B31B24] text-[13px] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{actionError}</span>
                </div>
              )}

              {feedback && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{feedback}</span>
                </div>
              )}

              {activeAction === 'zelle' && (
                <form onSubmit={handleZelleSubmit} className="space-y-3.5">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setZelleMode('send')}
                      className={`flex-1 py-1.5 rounded-full text-[13px] font-semibold border cursor-pointer ${
                        zelleMode === 'send'
                          ? 'bg-[#6D1ED4] text-white border-[#6D1ED4]'
                          : 'bg-white text-[#3B3331] border-[#C7C2BF]'
                      }`}
                    >
                      Pay Supplier / Reimburse
                    </button>
                    <button
                      type="button"
                      onClick={() => setZelleMode('request')}
                      className={`flex-1 py-1.5 rounded-full text-[13px] font-semibold border cursor-pointer ${
                        zelleMode === 'request'
                          ? 'bg-[#6D1ED4] text-white border-[#6D1ED4]'
                          : 'bg-white text-[#3B3331] border-[#C7C2BF]'
                      }`}
                    >
                      Request from Customer
                    </button>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      Business Contact
                    </label>
                    <select
                      value={zelleTarget}
                      onChange={(e) => setZelleTarget(e.target.value)}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      <option>Pacific Packaging Co.</option>
                      <option>Harborview Retail LLC</option>
                      <option>Northstar Logistics Inc.</option>
                      <option>Maya Chen (Employee Reimbursement)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                        Amount (USD)
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        step="0.01"
                        value={zelleAmt}
                        onChange={(e) => setZelleAmt(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                        Invoice / Memo
                      </label>
                      <input
                        type="text"
                        value={zelleMemo}
                        onChange={(e) => setZelleMemo(e.target.value)}
                        placeholder="Inv #4021"
                        className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingAction || loading}
                    className="w-full bg-[#6D1ED4] hover:bg-[#5714B0] disabled:opacity-60 text-white text-[14px] font-semibold py-2.5 rounded-full transition-colors cursor-pointer"
                  >
                    {submittingAction
                      ? 'Processing...'
                      : zelleMode === 'send'
                      ? 'Send with Zelle®'
                      : 'Request Payment with Zelle®'}
                  </button>
                </form>
              )}

              {activeAction === 'transfer' && (
                <form onSubmit={handleTransferSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      From Account
                    </label>
                    <select
                      value={fromAccId}
                      onChange={(e) => setFromAccId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      {depositAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      To Account
                    </label>
                    <select
                      value={toAccId}
                      onChange={(e) => setToAccId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      {depositAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      Transfer Amount (USD)
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="0.01"
                      value={transferAmt}
                      onChange={(e) => setTransferAmt(e.target.value)}
                      placeholder="1000.00"
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingAction || loading || depositAccounts.length < 2}
                    className="w-full bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[14px] font-semibold py-2.5 rounded-full transition-colors cursor-pointer"
                  >
                    {submittingAction ? 'Submitting...' : 'Submit Transfer'}
                  </button>
                </form>
              )}

              {activeAction === 'card' && (
                <form onSubmit={handleCardPaySubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      Pay From Account
                    </label>
                    <select
                      value={fromAccId}
                      onChange={(e) => setFromAccId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      {depositAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {creditCardAccount && (
                    <div className="p-3 rounded-lg bg-[#FAF8F7] border border-[#EAE5E1] flex items-center justify-between text-[13px]">
                      <div>
                        <div className="font-semibold text-[#141414]">
                          {creditCardAccount.name} ({creditCardAccount.mask})
                        </div>
                        <div className="text-[#665E5C] tabular-nums">
                          Current balance: ${formatDollars(creditCardAccount.balanceCents)}
                        </div>
                      </div>
                      {creditCardAccount.balanceCents > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCardPayAmt((creditCardAccount.balanceCents / 100).toFixed(2))
                          }
                          className="text-[12.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Pay full balance
                        </button>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      Payment Amount (USD)
                    </label>
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      max={creditCardAccount ? creditCardAccount.balanceCents / 100 : undefined}
                      value={cardPayAmt}
                      onChange={(e) => setCardPayAmt(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={
                      submittingAction ||
                      loading ||
                      !creditCardAccount ||
                      creditCardAccount.balanceCents <= 0
                    }
                    className="w-full bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[14px] font-semibold py-2.5 rounded-full transition-colors cursor-pointer"
                  >
                    {creditCardAccount && creditCardAccount.balanceCents <= 0
                      ? 'Balance Paid in Full'
                      : submittingAction
                      ? 'Submitting Payment...'
                      : 'Submit Card Payment'}
                  </button>
                </form>
              )}
            </div>

            {/* $825 Checking Bonus Progress Tracker */}
            <div className="bg-white rounded-xl p-5 border border-[#E5E0DC]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[14px] font-semibold text-[#141414]">
                  $825 Checking Bonus Progress
                </span>
                <span className="text-[12.5px] font-semibold text-emerald-700">On Track</span>
              </div>
              <div className="w-full h-2.5 bg-[#ECE8E5] rounded-full overflow-hidden">
                <div className="h-full bg-[#D71E28] w-[82%]" />
              </div>
              <p className="text-[12.5px] text-[#3B3331] mt-2.5 leading-snug">
                Qualifying $25,000+ deposit verified on Navigate Business Checking ...4821. Maintain balance through Day 60 (11 days remaining) to receive your $825 cash bonus.
              </p>
              <div className="mt-3 pt-3 border-t border-[#F0ECE9] flex items-center gap-2 text-[12px] text-[#665E5C]">
                <ShieldCheck className="w-4 h-4 text-[#5A469B] shrink-0" />
                <span>Protected by Wells Fargo Business Online® Security Guarantee</span>
              </div>
            </div>
          </div>

          {/* Right Column: Recent Account Activity + Saved Requests */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white rounded-xl p-5 border border-[#E5E0DC]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-[19px] font-semibold text-[#141414]">Recent Activity</h2>
                  <p className="text-[12.5px] text-[#665E5C]">
                    {selectedAccFilter === 'all'
                      ? 'Showing all business accounts'
                      : `Filtered: ${accounts.find((a) => a.id === selectedAccFilter)?.name}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#665E5C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Filter transactions..."
                      className="pl-8 pr-3 py-1.5 text-[13px] border border-[#C7C2BF] rounded-lg"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredTx.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-[#3B3331] border border-[#C7C2BF] rounded-lg hover:bg-[#F4F0ED] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  {selectedAccFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedAccFilter('all')}
                      className="text-[12.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                    >
                      Show all
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E0DC] text-[12px] text-[#665E5C]">
                      <th className="py-2.5 pr-3 font-semibold">Date</th>
                      <th className="py-2.5 pr-3 font-semibold">Description</th>
                      <th className="py-2.5 pr-3 font-semibold">Category</th>
                      <th className="py-2.5 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE9] text-[13.5px]">
                    {filteredTx.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[#FAF8F7]">
                        <td className="py-3 pr-3 whitespace-nowrap text-[#665E5C] tabular-nums">
                          {tx.txDate}
                        </td>
                        <td className="py-3 pr-3 font-medium text-[#141414]">{tx.description}</td>
                        <td className="py-3 pr-3 text-[#665E5C]">{tx.category}</td>
                        <td
                          className={`py-3 text-right font-semibold whitespace-nowrap tabular-nums ${
                            tx.amountCents >= 0 ? 'text-emerald-700' : 'text-[#141414]'
                          }`}
                        >
                          {tx.amountCents >= 0 ? '+' : '-'}${formatDollars(Math.abs(tx.amountCents))}
                        </td>
                      </tr>
                    ))}
                    {!loading && filteredTx.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-[#665E5C]">
                          No matching transactions found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Persisted Applications & Banker Appointments */}
            {(applications.length > 0 || appointments.length > 0) && (
              <div className="bg-white rounded-xl p-5 border border-[#E5E0DC] grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <div className="flex items-center gap-2 text-[15px] font-semibold text-[#141414] mb-3">
                    <FileText className="w-4 h-4 text-[#D71E28]" />
                    <span>Submitted Applications</span>
                  </div>
                  {applications.length === 0 ? (
                    <p className="text-[13px] text-[#665E5C]">No active business applications yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {applications.slice(0, 5).map((app) => (
                        <div key={app.id} className="p-3 rounded-lg bg-[#FAF8F7] border border-[#EAE5E1] text-[13px]">
                          <div className="font-semibold text-[#141414]">{app.productType}</div>
                          <div className="text-[#3B3331]">{app.businessName} · {app.entityType}</div>
                          <div className="text-[11.5px] text-[#5A469B] mt-0.5 tabular-nums">
                            Ref: {app.referenceCode}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-2 text-[15px] font-semibold text-[#141414] mb-3">
                    <Calendar className="w-4 h-4 text-[#5A469B]" />
                    <span>Scheduled Banker Visits</span>
                  </div>
                  {appointments.length === 0 ? (
                    <p className="text-[13px] text-[#665E5C]">No upcoming appointments scheduled.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {appointments.slice(0, 5).map((appt) => (
                        <div
                          key={appt.id}
                          className="p-3 rounded-lg bg-[#FAF8F7] border border-[#EAE5E1] text-[13px] flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="font-semibold text-[#141414]">{appt.topic}</div>
                            <div className="text-[#3B3331]">
                              {appt.preferredDate} at {appt.preferredTime} · {appt.meetingMode}
                            </div>
                            <div className="text-[11.5px] text-[#665E5C] mt-0.5">{appt.businessName}</div>
                          </div>
                          <button
                            type="button"
                            disabled={cancelingId === appt.id}
                            onClick={() => void handleCancelAppointment(appt.id)}
                            aria-label={`Cancel appointment for ${appt.topic}`}
                            className="p-1.5 text-[#665E5C] hover:text-[#B31B24] rounded-md hover:bg-white transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
