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
  FileDown,
  FileSpreadsheet,
  Download,
  Printer,
  Trash2,
  MapPin,
  Calculator,
  Briefcase,
} from 'lucide-react';
import {
  INITIAL_ACCOUNTS,
  INITIAL_TRANSACTIONS,
  ModalType,
} from '../data/businessData';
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
import {
  downloadWellsFargoStatementPdf,
  exportWellsFargoExcelPackage,
  exportWellsFargoStatementDocx,
} from '../utils/wellsFargoExport';

interface WellsFargoWorkspaceTabProps {
  username: string;
  refreshNonce: number;
  loginDate?: Date;
  onOpenModal: (modal: ModalType) => void;
}

function buildFallbackAccounts(): SqlBusinessAccount[] {
  return INITIAL_ACCOUNTS.map((acc, idx) => ({
    id: idx + 1,
    userUid: 'local',
    accountCode: acc.id,
    name: acc.name,
    mask: acc.mask,
    accountType: acc.type,
    balanceCents: Math.round(acc.balance * 100),
    availableCents: Math.round(acc.available * 100),
    detailLabel: acc.detailLabel,
    detailValue: acc.detailValue,
  }));
}

function buildFallbackTransactions(fallbackAccounts: SqlBusinessAccount[]): SqlBusinessTransaction[] {
  const idByCode = new Map(fallbackAccounts.map((a) => [a.accountCode, a.id]));
  return INITIAL_TRANSACTIONS.map((tx, idx) => ({
    id: idx + 1,
    userUid: 'local',
    accountId: idByCode.get(tx.accountId) || 1,
    txDate: tx.date,
    description: tx.description,
    category: tx.category,
    amountCents: Math.round(tx.amount * 100),
    status: tx.status,
  }));
}

export const WellsFargoWorkspaceTab: React.FC<WellsFargoWorkspaceTabProps> = ({
  username,
  refreshNonce,
  loginDate,
  onOpenModal,
}) => {
  const { getIdToken } = useAuth();
  const [accounts, setAccounts] = useState<SqlBusinessAccount[]>([]);
  const [transactions, setTransactions] = useState<SqlBusinessTransaction[]>([]);
  const [applications, setApplications] = useState<SqlBusinessApplication[]>([]);
  const [appointments, setAppointments] = useState<SqlAppointment[]>([]);
  const [usingLocalLedger, setUsingLocalLedger] = useState(false);

  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);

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

  const holderDisplay = 'A1 RETAIL COMPANY, LLC';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('NO_TOKEN');
      }
      const data = await fetchDashboard(token);
      setAccounts(data.accounts);
      setTransactions(data.transactions);
      setApplications(data.applications);
      setAppointments(data.appointments);
      setUsingLocalLedger(false);

      const depositAccounts = data.accounts.filter(
        (a) => a.accountType === 'checking' || a.accountType === 'savings'
      );
      if (depositAccounts.length >= 2) {
        setFromAccId((prev) => prev || depositAccounts[0].id);
        setToAccId((prev) => prev || depositAccounts[1].id);
      }
    } catch {
      // Seamless local Wells Fargo workspace fallback if Cloud SQL API is unavailable
      setAccounts((prev) => {
        if (prev.length > 0) return prev;
        const seeded = buildFallbackAccounts();
        setTransactions(buildFallbackTransactions(seeded));
        setFromAccId(seeded[0].id);
        setToAccId(seeded[1].id);
        return seeded;
      });
      setUsingLocalLedger(true);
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
  const depositAccounts = accounts.filter(
    (a) => a.accountType === 'checking' || a.accountType === 'savings'
  );

  const formatDollars = (cents: number) =>
    (cents / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatTodayShort = () =>
    (loginDate || new Date()).toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });

  const handleZelleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setFeedback('');
    const val = parseFloat(zelleAmt);
    if (!val || val <= 0) return;

    const amountCents = Math.round(val * 100);
    setSubmittingAction(true);

    try {
      if (usingLocalLedger) {
        const checking = accounts.find((a) => a.accountType === 'checking');
        if (!checking) throw new Error('No Wells Fargo checking account available.');
        if (zelleMode === 'send' && checking.balanceCents < amountCents) {
          throw new Error('Insufficient available balance in Navigate Business Checking.');
        }
        const delta = zelleMode === 'send' ? -amountCents : amountCents;
        setAccounts((prev) =>
          prev.map((a) =>
            a.id === checking.id
              ? { ...a, balanceCents: a.balanceCents + delta, availableCents: a.availableCents + delta }
              : a
          )
        );
        const newTx: SqlBusinessTransaction = {
          id: Date.now(),
          userUid: 'local',
          accountId: checking.id,
          txDate: formatTodayShort(),
          description:
            zelleMode === 'send'
              ? `Zelle® Payment to ${zelleTarget}${zelleMemo ? ` – ${zelleMemo}` : ''}`
              : `Zelle® Received from ${zelleTarget}${zelleMemo ? ` – ${zelleMemo}` : ''}`,
          category: zelleMode === 'send' ? 'Zelle® Sent' : 'Zelle® Received',
          amountCents: delta,
          status: 'Posted',
        };
        setTransactions((prev) => [newTx, ...prev]);
      } else {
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
      }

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

    const amountCents = Math.round(val * 100);
    setSubmittingAction(true);

    try {
      if (usingLocalLedger) {
        const fromAcc = accounts.find((a) => a.id === fromAccId);
        const toAcc = accounts.find((a) => a.id === toAccId);
        if (!fromAcc || !toAcc) throw new Error('Selected accounts were not found.');
        if (fromAcc.balanceCents < amountCents) {
          throw new Error('Insufficient funds in the selected source account.');
        }
        setAccounts((prev) =>
          prev.map((a) => {
            if (a.id === fromAcc.id) {
              return { ...a, balanceCents: a.balanceCents - amountCents, availableCents: a.availableCents - amountCents };
            }
            if (a.id === toAcc.id) {
              return { ...a, balanceCents: a.balanceCents + amountCents, availableCents: a.availableCents + amountCents };
            }
            return a;
          })
        );
        const newTx: SqlBusinessTransaction = {
          id: Date.now(),
          userUid: 'local',
          accountId: fromAcc.id,
          txDate: formatTodayShort(),
          description: `Online Transfer: ${fromAcc.name} → ${toAcc.name}`,
          category: 'Internal Transfer',
          amountCents: -amountCents,
          status: 'Posted',
        };
        setTransactions((prev) => [newTx, ...prev]);
        setFeedback(`Transferred $${val.toFixed(2)} from ${fromAcc.name} to ${toAcc.name}.`);
      } else {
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
        setFeedback(
          `Transferred $${val.toFixed(2)} from ${res.fromAccount.name} to ${res.toAccount.name}.`
        );
      }
      setTransferAmt('');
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

    const amountCents = Math.round(val * 100);
    setSubmittingAction(true);

    try {
      if (usingLocalLedger) {
        const fromAcc = accounts.find((a) => a.id === fromAccId);
        if (!fromAcc) throw new Error('Select a funding deposit account.');
        if (fromAcc.balanceCents < amountCents) throw new Error('Insufficient funds in deposit account.');
        if (amountCents > creditCardAccount.balanceCents) {
          throw new Error('Payment exceeds current Signify card balance.');
        }
        setAccounts((prev) =>
          prev.map((a) => {
            if (a.id === fromAcc.id) {
              return { ...a, balanceCents: a.balanceCents - amountCents, availableCents: a.availableCents - amountCents };
            }
            if (a.id === creditCardAccount.id) {
              return { ...a, balanceCents: a.balanceCents - amountCents, availableCents: a.availableCents + amountCents };
            }
            return a;
          })
        );
        const newTx: SqlBusinessTransaction = {
          id: Date.now(),
          userUid: 'local',
          accountId: fromAcc.id,
          txDate: formatTodayShort(),
          description: `Online Payment to ${creditCardAccount.name} (${creditCardAccount.mask})`,
          category: 'Credit Card Payment',
          amountCents: -amountCents,
          status: 'Posted',
        };
        setTransactions((prev) => [newTx, ...prev]);
        setFeedback(`Paid $${val.toFixed(2)} toward ${creditCardAccount.name} (${creditCardAccount.mask}).`);
      } else {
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
        setFeedback(
          `Paid $${val.toFixed(2)} toward ${res.cardAccount.name} (${res.cardAccount.mask}).`
        );
      }
      setCardPayAmt('');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to process card payment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCancelAppointment = async (id: number) => {
    setCancelingId(id);
    try {
      if (!usingLocalLedger) {
        const token = await getIdToken();
        if (token) await cancelAppointment(token, id);
      }
      setAppointments((prev) => prev.filter((item) => item.id !== id));
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to cancel appointment.');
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
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportWord = async () => {
    setExportingWord(true);
    try {
      await exportWellsFargoStatementDocx(accounts, filteredTx, holderDisplay, loginDate);
    } finally {
      setExportingWord(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Iconic Wells Fargo Crimson + Gold Top Workspace Header */}
      <section className="bg-white border border-[#E5E0DC] overflow-hidden">
        <div className="bg-[#D71E28] border-b-[4px] border-[#FFCD41] px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-3">
              <span className="font-serif text-white text-xl sm:text-2xl font-bold tracking-[0.04em] leading-none">
                WELLS FARGO
              </span>
              <span className="text-white/40" aria-hidden="true">|</span>
              <span className="text-sm font-semibold text-white">Business Online®</span>
            </div>
            <p className="text-xs text-white/90">
              {holderDisplay} · Signed in as {username} · Routing/ABA 125008547 · Member FDIC
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => downloadWellsFargoStatementPdf(accounts, filteredTx, holderDisplay, loginDate)}
              className="px-3.5 py-2 text-xs font-semibold text-[#141414] bg-white hover:bg-[#F4F0ED] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5 text-[#D71E28]" />
              <span>Download WF PDF</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportWord()}
              disabled={exportingWord}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#B31B24] hover:bg-[#96151C] border border-white/25 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{exportingWord ? 'Building Word...' : 'Word (.docx)'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportWellsFargoExcelPackage(
                  accounts,
                  filteredTx,
                  applications,
                  appointments,
                  holderDisplay,
                  loginDate
                )
              }
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 text-xs font-medium text-white bg-transparent border border-white/40 hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Liquid Cash Summary + Wells Fargo Commercial Tools Strip */}
        <div className="px-6 py-4 bg-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#665E5C]">
              Total Liquid Business Cash (Checking + Savings)
            </div>
            <div className="text-2xl font-bold font-mono text-[#141414] tabular-nums mt-0.5">
              ${formatDollars(totalCashCents)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => onOpenModal('product-selector')}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#D71E28] hover:bg-[#B31B24] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Open New Business Account</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('checking-bonus')}
              className="px-3 py-1.5 text-xs font-semibold text-[#3B3331] bg-white border border-[#C7C2BF] hover:border-[#D71E28] hover:text-[#D71E28] transition-colors cursor-pointer whitespace-nowrap"
            >
              $825 Checking Offer
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('lines-loans')}
              className="px-3 py-1.5 text-xs font-medium text-[#3B3331] bg-white border border-[#C7C2BF] hover:border-[#141414] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Calculator className="w-3.5 h-3.5 text-[#5A469B]" />
              <span>Lines &amp; SBA Loans</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('merchant-services')}
              className="px-3 py-1.5 text-xs font-medium text-[#3B3331] bg-white border border-[#C7C2BF] hover:border-[#141414] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Briefcase className="w-3.5 h-3.5 text-[#5A469B]" />
              <span>Clover® POS</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('appointment')}
              className="px-3 py-1.5 text-xs font-medium text-[#3B3331] bg-white border border-[#C7C2BF] hover:border-[#141414] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5 text-[#5A469B]" />
              <span>Book Banker</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('locations')}
              className="px-3 py-1.5 text-xs font-medium text-[#3B3331] bg-white border border-[#C7C2BF] hover:border-[#141414] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-[#D71E28]" />
              <span>Branches</span>
            </button>
          </div>
        </div>
      </section>

      {/* Account Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((slot) => (
            <div
              key={slot}
              className="bg-white p-5 border border-[#E5E0DC] h-[168px] animate-pulse"
            >
              <div className="h-3 w-20 bg-[#EAE5E1] mb-3" />
              <div className="h-4 w-40 bg-[#EAE5E1] mb-4" />
              <div className="h-7 w-32 bg-[#EAE5E1]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {accounts.map((acc) => {
            const selected = selectedAccFilter === acc.id;
            return (
              <div
                key={acc.id}
                onClick={() => setSelectedAccFilter(selected ? 'all' : acc.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedAccFilter(selected ? 'all' : acc.id);
                  }
                }}
                className={`bg-white p-5 border transition-colors cursor-pointer flex flex-col justify-between ${
                  selected
                    ? 'border-[#D71E28] bg-[#FFFDFD]'
                    : 'border-[#E5E0DC] hover:border-[#B5AEA9]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[#665E5C] mb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider">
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
                  <div className="text-sm font-semibold text-[#141414]">
                    {acc.name}{' '}
                    <span className="font-mono font-normal text-[#665E5C] tabular-nums">
                      {acc.mask}
                    </span>
                  </div>
                  <div className="text-2xl font-bold font-mono text-[#141414] mt-2 tabular-nums">
                    ${formatDollars(acc.balanceCents)}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[#F0ECE9] text-xs">
                  <div className="text-[#665E5C]">{acc.detailLabel}</div>
                  <div className="font-semibold text-[#5A469B] mt-0.5">{acc.detailValue}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Wells Fargo Operations + Ledger Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Zelle®, Transfers, Pay Card + $825 Bonus Progress */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white p-5 border border-[#E5E0DC]">
            <div className="grid grid-cols-3 border border-[#E5E0DC] bg-[#F8F7F6] mb-4">
              <button
                type="button"
                onClick={() => {
                  setActiveAction('zelle');
                  setFeedback('');
                  setActionError(null);
                }}
                className={`py-2 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeAction === 'zelle'
                    ? 'bg-white text-[#6D1ED4] border-b-2 border-[#6D1ED4]'
                    : 'text-[#3B3331] hover:bg-white/60'
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Zelle®</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveAction('transfer');
                  setFeedback('');
                  setActionError(null);
                }}
                className={`py-2 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeAction === 'transfer'
                    ? 'bg-white text-[#141414] border-b-2 border-[#D71E28]'
                    : 'text-[#3B3331] hover:bg-white/60'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Transfer</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveAction('card');
                  setFeedback('');
                  setActionError(null);
                }}
                className={`py-2 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeAction === 'card'
                    ? 'bg-white text-[#D71E28] border-b-2 border-[#D71E28]'
                    : 'text-[#3B3331] hover:bg-white/60'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Pay Card</span>
              </button>
            </div>

            {actionError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-[#B31B24] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            {feedback && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{feedback}</span>
              </div>
            )}

            {activeAction === 'zelle' && (
              <form onSubmit={handleZelleSubmit} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setZelleMode('send')}
                    className={`py-1.5 text-xs font-semibold border cursor-pointer ${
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
                    className={`py-1.5 text-xs font-semibold border cursor-pointer ${
                      zelleMode === 'request'
                        ? 'bg-[#6D1ED4] text-white border-[#6D1ED4]'
                        : 'bg-white text-[#3B3331] border-[#C7C2BF]'
                    }`}
                  >
                    Request from Customer
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#665E5C] mb-1">
                    Business Contact
                  </label>
                  <select
                    value={zelleTarget}
                    onChange={(e) => setZelleTarget(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#C7C2BF] bg-white focus:outline-none focus:border-[#6D1ED4]"
                  >
                    <option>Pacific Packaging Co.</option>
                    <option>Harborview Retail LLC</option>
                    <option>Northstar Logistics Inc.</option>
                    <option>Maya Chen (Employee Reimbursement)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#665E5C] mb-1">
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
                      className="w-full px-3 py-2 text-xs font-mono border border-[#C7C2BF] tabular-nums focus:outline-none focus:border-[#6D1ED4]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#665E5C] mb-1">
                      Invoice / Memo
                    </label>
                    <input
                      type="text"
                      value={zelleMemo}
                      onChange={(e) => setZelleMemo(e.target.value)}
                      placeholder="Inv #4021"
                      className="w-full px-3 py-2 text-xs border border-[#C7C2BF] focus:outline-none focus:border-[#6D1ED4]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingAction || loading}
                  className="w-full bg-[#6D1ED4] hover:bg-[#5714B0] disabled:opacity-60 text-white text-xs font-semibold py-2.5 transition-colors cursor-pointer"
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
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#665E5C] mb-1">
                    From Account
                  </label>
                  <select
                    value={fromAccId}
                    onChange={(e) => setFromAccId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-[#C7C2BF] bg-white focus:outline-none focus:border-[#D71E28]"
                  >
                    {depositAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#665E5C] mb-1">
                    To Account
                  </label>
                  <select
                    value={toAccId}
                    onChange={(e) => setToAccId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-[#C7C2BF] bg-white focus:outline-none focus:border-[#D71E28]"
                  >
                    {depositAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#665E5C] mb-1">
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
                    className="w-full px-3 py-2 text-xs font-mono border border-[#C7C2BF] tabular-nums focus:outline-none focus:border-[#D71E28]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingAction || loading || depositAccounts.length < 2}
                  className="w-full bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-xs font-semibold py-2.5 transition-colors cursor-pointer"
                >
                  {submittingAction ? 'Submitting...' : 'Submit Transfer'}
                </button>
              </form>
            )}

            {activeAction === 'card' && (
              <form onSubmit={handleCardPaySubmit} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#665E5C] mb-1">
                    Pay From Account
                  </label>
                  <select
                    value={fromAccId}
                    onChange={(e) => setFromAccId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-[#C7C2BF] bg-white focus:outline-none focus:border-[#D71E28]"
                  >
                    {depositAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                      </option>
                    ))}
                  </select>
                </div>

                {creditCardAccount && (
                  <div className="p-3 bg-[#FAF8F7] border border-[#EAE5E1] flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-[#141414]">
                        {creditCardAccount.name} ({creditCardAccount.mask})
                      </div>
                      <div className="text-[#665E5C] font-mono tabular-nums mt-0.5">
                        Balance: ${formatDollars(creditCardAccount.balanceCents)}
                      </div>
                    </div>
                    {creditCardAccount.balanceCents > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCardPayAmt((creditCardAccount.balanceCents / 100).toFixed(2))
                        }
                        className="text-xs font-semibold text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Pay full balance
                      </button>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#665E5C] mb-1">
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
                    className="w-full px-3 py-2 text-xs font-mono border border-[#C7C2BF] tabular-nums focus:outline-none focus:border-[#D71E28]"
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
                  className="w-full bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-xs font-semibold py-2.5 transition-colors cursor-pointer"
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
          <div className="bg-white p-5 border border-[#E5E0DC]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#141414]">
                $825 Checking Bonus Progress
              </span>
              <span className="text-xs font-semibold text-[#16A34A]">On Track (82%)</span>
            </div>
            <div className="w-full h-2 bg-[#ECE8E5] overflow-hidden">
              <div className="h-full bg-[#D71E28] w-[82%]" />
            </div>
            <p className="text-xs text-[#3B3331] mt-2.5 leading-relaxed">
              Qualifying $25,000+ deposit verified on Navigate Business Checking ...4821. Maintain balance through Day 60 (11 days remaining) to receive your $825 cash bonus.
            </p>
            <div className="mt-3 pt-3 border-t border-[#F0ECE9] flex items-center gap-2 text-[11px] text-[#665E5C]">
              <ShieldCheck className="w-4 h-4 text-[#5A469B] shrink-0" />
              <span>Protected by Wells Fargo Business Online® Security Guarantee</span>
            </div>
          </div>
        </div>

        {/* Right Column: Recent Activity + Persisted Requests */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-[#E5E0DC]">
            <div className="px-5 py-4 border-b border-[#E5E0DC] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#141414]">
                  Wells Fargo Account Activity
                </h2>
                <p className="text-xs text-[#665E5C] mt-0.5">
                  {selectedAccFilter === 'all'
                    ? `Showing all ${accounts.length} Wells Fargo business accounts`
                    : `Filtered: ${accounts.find((a) => a.id === selectedAccFilter)?.name}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#665E5C] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="Filter transactions..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-[#C7C2BF] focus:outline-none focus:border-[#D71E28] w-48"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredTx.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#3B3331] border border-[#C7C2BF] hover:bg-[#F4F0ED] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                {selectedAccFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedAccFilter('all')}
                    className="text-xs font-semibold text-[#5A469B] hover:underline cursor-pointer"
                  >
                    Show all
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF8F7] border-b border-[#E5E0DC] text-[11px] font-semibold uppercase tracking-wider text-[#665E5C]">
                    <th className="py-2.5 px-5">Date</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE9] text-xs">
                  {filteredTx.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FAF8F7] transition-colors">
                      <td className="py-3 px-5 whitespace-nowrap font-mono text-[#665E5C] tabular-nums">
                        {tx.txDate}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#141414]">{tx.description}</td>
                      <td className="py-3 px-3 text-[#665E5C]">{tx.category}</td>
                      <td
                        className={`py-3 px-5 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                          tx.amountCents >= 0 ? 'text-[#16A34A]' : 'text-[#141414]'
                        }`}
                      >
                        {tx.amountCents >= 0 ? '+' : '-'}${formatDollars(Math.abs(tx.amountCents))}
                      </td>
                    </tr>
                  ))}
                  {!loading && filteredTx.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-[#665E5C]">
                        No matching Wells Fargo transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Persisted Applications & Banker Appointments */}
          {(applications.length > 0 || appointments.length > 0) && (
            <div className="bg-white p-5 border border-[#E5E0DC] grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#141414] mb-3">
                  <FileText className="w-4 h-4 text-[#D71E28]" />
                  <span>Submitted Applications</span>
                </div>
                {applications.length === 0 ? (
                  <p className="text-xs text-[#665E5C]">No active business applications yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {applications.slice(0, 5).map((app) => (
                      <div key={app.id} className="p-3 bg-[#FAF8F7] border border-[#EAE5E1] text-xs">
                        <div className="font-semibold text-[#141414]">{app.productType}</div>
                        <div className="text-[#3B3331]">
                          {app.businessName} · {app.entityType}
                        </div>
                        <div className="text-[11px] font-mono text-[#5A469B] mt-0.5 tabular-nums">
                          Ref: {app.referenceCode}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#141414] mb-3">
                  <Calendar className="w-4 h-4 text-[#5A469B]" />
                  <span>Scheduled Banker Visits</span>
                </div>
                {appointments.length === 0 ? (
                  <p className="text-xs text-[#665E5C]">No upcoming appointments scheduled.</p>
                ) : (
                  <div className="space-y-2.5">
                    {appointments.slice(0, 5).map((appt) => (
                      <div
                        key={appt.id}
                        className="p-3 bg-[#FAF8F7] border border-[#EAE5E1] text-xs flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-[#141414]">{appt.topic}</div>
                          <div className="text-[#3B3331]">
                            {appt.preferredDate} at {appt.preferredTime} · {appt.meetingMode}
                          </div>
                          <div className="text-[11px] text-[#665E5C] mt-0.5">{appt.businessName}</div>
                        </div>
                        <button
                          type="button"
                          disabled={cancelingId === appt.id}
                          onClick={() => void handleCancelAppointment(appt.id)}
                          aria-label={`Cancel appointment for ${appt.topic}`}
                          className="p-1.5 text-[#665E5C] hover:text-[#B31B24] hover:bg-white transition-colors cursor-pointer shrink-0"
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
  );
};
