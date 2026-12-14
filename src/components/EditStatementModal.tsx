import React, { useState, useEffect } from 'react';
import { 
  X, 
  Save, 
  RotateCcw, 
  Plus, 
  Trash2, 
  Edit2, 
  Check, 
  DollarSign, 
  Calendar, 
  Building2, 
  FileText,
  AlertCircle,
  Layers
} from 'lucide-react';
import { StatementSummary, Transaction, CompanyProfile } from '../data/types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { formatISODate } from '../utils/dateUtils';

interface EditStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  statement: StatementSummary;
  transactions: Transaction[];
  company: CompanyProfile;
  onSave: (
    updatedStatement: StatementSummary, 
    updatedTransactions: Transaction[], 
    updatedCompanyInfo: Partial<CompanyProfile>
  ) => void;
  onReset: () => void;
  isCustomized: boolean;
}

export const EditStatementModal: React.FC<EditStatementModalProps> = ({
  isOpen,
  onClose,
  statement,
  transactions,
  company,
  onSave,
  onReset,
  isCustomized
}) => {
  // Active sub-tab in modal
  const [activeTab, setActiveTab] = useState<'details' | 'transactions' | 'disclosures'>('details');

  // Form states
  const [period, setPeriod] = useState<string>(statement.period);
  const [pageCount, setPageCount] = useState<number>(statement.pageCount || 3);
  const [holderName, setHolderName] = useState<string>(company.holder);
  const [accountNumber, setAccountNumber] = useState<string>(company.accountNumber);
  const [routingNumber, setRoutingNumber] = useState<string>(company.routingNumber);
  const [beginningBalance, setBeginningBalance] = useState<number>(statement.beginningBalance);
  const [policyNotice, setPolicyNotice] = useState<string>(statement.policyNotice || '');
  const [lastPageDisclosures, setLastPageDisclosures] = useState<string>(statement.lastPageDisclosures || '');

  // Local transactions list
  const [txList, setTxList] = useState<Transaction[]>([...transactions]);

  // Transaction editing state
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editTxDate, setEditTxDate] = useState<string>('');
  const [editTxDesc, setEditTxDesc] = useState<string>('');
  const [editTxAmount, setEditTxAmount] = useState<string>('');
  const [editTxType, setEditTxType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [editTxTrace, setEditTxTrace] = useState<string>('');

  // New Transaction Form State
  const [showAddTx, setShowAddTx] = useState<boolean>(false);
  const [newTxDate, setNewTxDate] = useState<string>(() => formatISODate(new Date()));
  const [newTxDesc, setNewTxDesc] = useState<string>('');
  const [newTxAmount, setNewTxAmount] = useState<string>('');
  const [newTxType, setNewTxType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [newTxCategory, setNewTxCategory] = useState<string>('Treasury & Commercial Deposits');

  // Inline feedback & confirmation states (no window.alert / window.confirm in iFrames)
  const [savingStatus, setSavingStatus] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteTxId, setConfirmDeleteTxId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  // Sync form states whenever the modal opens or target statement/company changes
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('details');
    setPeriod(statement.period);
    setPageCount(statement.pageCount || 3);
    setHolderName(company.holder);
    setAccountNumber(company.accountNumber);
    setRoutingNumber(company.routingNumber);
    setBeginningBalance(statement.beginningBalance);
    setPolicyNotice(statement.policyNotice || '');
    setLastPageDisclosures(statement.lastPageDisclosures || '');
    setTxList([...transactions]);
    setEditingTxId(null);
    setShowAddTx(false);
    setNewTxDate(formatISODate(new Date()));
    setNewTxDesc('');
    setNewTxAmount('');
    setSavingStatus('');
    setFormError(null);
    setConfirmDeleteTxId(null);
    setConfirmReset(false);
  }, [isOpen, statement, company, transactions]);

  if (!isOpen) return null;

  // Calculate live totals
  const totalDeposits = txList
    .filter(t => t.type === 'deposit')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const depositCount = txList.filter(t => t.type === 'deposit').length;

  const totalWithdrawals = txList
    .filter(t => t.type === 'withdrawal')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const withdrawalCount = txList.filter(t => t.type === 'withdrawal').length;

  const endingBalance = Number((beginningBalance + totalDeposits - totalWithdrawals).toFixed(2));

  // Handler for adding new transaction
  const handleAddTransaction = () => {
    setFormError(null);
    const parsedAmount = parseFloat(newTxAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid positive amount greater than $0.00.');
      return;
    }
    if (!newTxDesc.trim()) {
      setFormError('Please enter a transaction description.');
      return;
    }

    const newTx: Transaction = {
      id: `CUSTOM-TX-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: newTxDate,
      description: newTxDesc.trim(),
      amount: Number(parsedAmount.toFixed(2)),
      type: newTxType,
      category: newTxCategory,
      trace: `${routingNumber || company.routingNumber}-${newTxType === 'deposit' ? 'ACH' : 'DEBIT'}-${Math.floor(100000 + Math.random() * 900000)}`,
      month: statement.month
    };

    setTxList(prev => [...prev, newTx].sort((a, b) => a.date.localeCompare(b.date)));
    setNewTxDesc('');
    setNewTxAmount('');
    setShowAddTx(false);
  };

  // Handler to start editing a transaction
  const handleStartEditTx = (tx: Transaction) => {
    setFormError(null);
    setConfirmDeleteTxId(null);
    setEditingTxId(tx.id);
    setEditTxDate(tx.date);
    setEditTxDesc(tx.description);
    setEditTxAmount(tx.amount.toFixed(2));
    setEditTxType(tx.type);
    setEditTxTrace(tx.trace);
  };

  // Handler to save an edited transaction
  const handleSaveEditTx = (id: string) => {
    setFormError(null);
    const parsedAmount = parseFloat(editTxAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid positive amount greater than $0.00.');
      return;
    }
    if (!editTxDesc.trim()) {
      setFormError('Transaction description cannot be empty.');
      return;
    }

    setTxList(prev => prev.map(t => {
      if (t.id === id) {
        return {
          ...t,
          date: editTxDate,
          description: editTxDesc.trim(),
          amount: Number(parsedAmount.toFixed(2)),
          type: editTxType,
          trace: editTxTrace
        };
      }
      return t;
    }).sort((a, b) => a.date.localeCompare(b.date)));

    setEditingTxId(null);
  };

  // Handler to delete a transaction
  const handleDeleteTx = (id: string) => {
    setFormError(null);
    setTxList(prev => prev.filter(t => t.id !== id));
    setConfirmDeleteTxId(null);
  };

  // Save all modifications
  const handleSaveAll = async () => {
    setFormError(null);
    try {
      setSavingStatus('Saving changes...');

      const updatedStmt: StatementSummary = {
        ...statement,
        period: period.trim() || statement.period,
        beginningBalance: Number(beginningBalance.toFixed(2)),
        totalDeposits: Number(totalDeposits.toFixed(2)),
        depositCount,
        totalWithdrawals: Number(totalWithdrawals.toFixed(2)),
        withdrawalCount,
        endingBalance,
        pageCount,
        policyNotice: policyNotice.trim(),
        lastPageDisclosures: lastPageDisclosures.trim()
      };

      const updatedCompanyInfo: Partial<CompanyProfile> = {
        holder: holderName.trim() || company.holder,
        accountNumber: accountNumber.trim() || company.accountNumber,
        routingNumber: routingNumber.trim() || company.routingNumber,
      };

      // 1. Apply to React state and parent
      onSave(updatedStmt, txList, updatedCompanyInfo);

      // 2. Persist to Firestore if available
      try {
        const firestoreId = `${company.id}_${statement.statementId.replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(0, 128);
        const safeStatementId = String(statement.statementId || '').slice(0, 128);
        const safePeriod = String(updatedStmt.period || '').slice(0, 160);
        const safePolicyNotice = String(updatedStmt.policyNotice || '').slice(0, 2000);
        const safeDisclosures = String(updatedStmt.lastPageDisclosures || '').slice(0, 4000);
        await setDoc(doc(db, 'customStatements', firestoreId), {
          companyId: String(company.id).slice(0, 64),
          statementId: safeStatementId,
          period: safePeriod,
          beginningBalance: updatedStmt.beginningBalance,
          endingBalance: updatedStmt.endingBalance,
          totalDeposits: updatedStmt.totalDeposits,
          totalWithdrawals: updatedStmt.totalWithdrawals,
          depositCount: Math.max(0, Math.round(updatedStmt.depositCount)),
          withdrawalCount: Math.max(0, Math.round(updatedStmt.withdrawalCount)),
          pageCount: Math.min(20, Math.max(1, Math.round(updatedStmt.pageCount))),
          policyNotice: safePolicyNotice,
          lastPageDisclosures: safeDisclosures,
          transactionsCount: Math.max(0, txList.length),
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.WRITE, 'customStatements');
      }

      setSavingStatus('Saved successfully!');
      setTimeout(() => {
        setSavingStatus('');
        onClose();
      }, 500);

    } catch (err) {
      console.error('Error saving statement changes:', err);
      setSavingStatus('Saved locally.');
      setTimeout(() => {
        setSavingStatus('');
        onClose();
      }, 500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-sans">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Adjust & Update Statement
                {isCustomized && (
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full font-semibold">
                    Customized
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">
                Modify balances, company credentials, statement dates, and itemized additions/withdrawals
              </p>
            </div>
          </div>
          
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 gap-2 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('details')}
            className={`py-3 px-3 border-b-2 transition-colors ${
              activeTab === 'details' 
                ? 'border-blue-600 text-blue-700 bg-white font-bold' 
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            General & Balances
          </button>
          <button
            onClick={() => setActiveTab('transactions')}
            className={`py-3 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'transactions' 
                ? 'border-blue-600 text-blue-700 bg-white font-bold' 
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Line Items / Transactions
            <span className="px-1.5 py-0.2 bg-slate-200 text-slate-800 rounded-full text-[10px]">
              {txList.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('disclosures')}
            className={`py-3 px-3 border-b-2 transition-colors ${
              activeTab === 'disclosures' 
                ? 'border-blue-600 text-blue-700 bg-white font-bold' 
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Policy & Disclosures
          </button>
        </div>

        {/* Inline Validation Error Banner */}
        {formError && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
            <button
              onClick={() => setFormError(null)}
              className="p-1 text-rose-500 hover:text-rose-800 rounded"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* TAB 1: GENERAL & BALANCES */}
          {activeTab === 'details' && (
            <div className="space-y-6">
              
              {/* Account Credentials */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Account & Entity Information
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Company / Account Holder</label>
                    <input
                      type="text"
                      value={holderName}
                      onChange={(e) => setHolderName(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Primary Checking Account #</label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Routing Number (ABA)</label>
                    <input
                      type="text"
                      value={routingNumber}
                      onChange={(e) => setRoutingNumber(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Statement Period & Page Layout */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  Statement Period & Page Count
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Statement Period Display Text</label>
                    <input
                      type="text"
                      value={period}
                      onChange={(e) => setPeriod(e.target.value)}
                      placeholder="e.g. June 01, 2026 - October 31, 2026"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Shown at top right of every page on official statement
                    </span>
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-600" />
                      Page Count Layout (2 - 5 Pages)
                    </label>
                    <select
                      value={pageCount}
                      onChange={(e) => setPageCount(parseInt(e.target.value, 10))}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value={2}>2 Pages (Additions on p.1, Subtractions & Disclosures on p.2)</option>
                      <option value={3}>3 Pages (Additions on p.1, Subtractions on p.2, Disclosures on p.3)</option>
                      <option value={4}>4 Pages (Additions across p.1-2, Subtractions on p.3, Disclosures on p.4)</option>
                      <option value={5}>5 Pages (Additions p.1-2, Subtractions p.3-4, Disclosures on p.5)</option>
                    </select>
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Controls exact page break distribution and continued headers
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial Summary & Balance Recalculator */}
              <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-200 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                    <DollarSign className="w-4 h-4 text-blue-600" />
                    Account Summary Balance Math
                  </h3>
                  <span className="text-[11px] text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full font-semibold">
                    Auto-recalculated from line items
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                    <label className="block text-slate-500 font-medium mb-1">Beginning Balance ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={beginningBalance}
                      onChange={(e) => setBeginningBalance(parseFloat(e.target.value) || 0)}
                      className="w-full text-base font-bold text-slate-900 border-b border-slate-300 pb-1 focus:outline-none focus:border-blue-600"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">Starting ledger balance</span>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                    <label className="block text-slate-500 font-medium mb-1">Additions ({depositCount} Deposits)</label>
                    <div className="text-base font-bold text-emerald-600 pb-1">
                      +${totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 block">Sum of all deposit credits</span>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                    <label className="block text-slate-500 font-medium mb-1">Subtractions ({withdrawalCount} Debits)</label>
                    <div className="text-base font-bold text-rose-600 pb-1">
                      -${totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 block">Sum of all checks & debits</span>
                  </div>

                  <div className="bg-slate-900 text-white p-3 rounded-lg border border-slate-800 shadow-xs">
                    <label className="block text-slate-400 font-medium mb-1">Ending Balance</label>
                    <div className="text-base font-bold text-white pb-1">
                      ${endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <span className="text-[10px] text-emerald-400 mt-1 block">Verified & balanced</span>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: TRANSACTIONS / LINE ITEMS */}
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    Statement Line Items ({txList.length} items)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Deposits appear on additions page; withdrawals appear on subtractions page.
                  </p>
                </div>

                <button
                  onClick={() => setShowAddTx(!showAddTx)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-xs transition-colors self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddTx ? 'Cancel Add' : 'Add Line Item'}
                </button>
              </div>

              {/* Add Transaction Form */}
              {showAddTx && (
                <div className="bg-blue-50/60 border border-blue-200 p-4 rounded-xl space-y-3 animate-fadeIn text-xs">
                  <div className="font-bold text-blue-900">Add New Statement Transaction</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-slate-600 font-semibold mb-1">Date</label>
                      <input
                        type="date"
                        value={newTxDate}
                        onChange={(e) => setNewTxDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-semibold mb-1">Type</label>
                      <select
                        value={newTxType}
                        onChange={(e) => setNewTxType(e.target.value as 'deposit' | 'withdrawal')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md font-semibold text-slate-800"
                      >
                        <option value="deposit">Deposit (Addition)</option>
                        <option value="withdrawal">Withdrawal (Subtraction)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-600 font-semibold mb-1">Amount ($ with cents)</label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="e.g. 1250.75"
                        value={newTxAmount}
                        onChange={(e) => setNewTxAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-semibold mb-1">Category</label>
                      <input
                        type="text"
                        value={newTxCategory}
                        onChange={(e) => setNewTxCategory(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Description / Source / Payee</label>
                    <input
                      type="text"
                      placeholder="e.g. WIRE IN: COMMERCIAL CLIENT SETTLEMENT REF #88273"
                      value={newTxDesc}
                      onChange={(e) => setNewTxDesc(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md font-medium"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      onClick={() => setShowAddTx(false)}
                      className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-md"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddTransaction}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-md shadow-xs"
                    >
                      Insert Line Item
                    </button>
                  </div>
                </div>
              )}

              {/* Transactions Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[460px] overflow-y-auto">
                <table className="w-full text-xs font-sans">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 sticky top-0 font-bold">
                    <tr>
                      <th className="py-2 px-3 text-left w-24">Date</th>
                      <th className="py-2 px-3 text-left w-24">Type</th>
                      <th className="py-2 px-3 text-left">Description</th>
                      <th className="py-2 px-3 text-right w-28">Amount</th>
                      <th className="py-2 px-3 text-center w-20">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {txList.map((tx) => {
                      const isEditing = editingTxId === tx.id;

                      if (isEditing) {
                        return (
                          <tr key={tx.id} className="bg-blue-50/50">
                            <td className="py-2 px-3">
                              <input
                                type="date"
                                value={editTxDate}
                                onChange={(e) => setEditTxDate(e.target.value)}
                                className="w-full px-1.5 py-1 text-xs border rounded bg-white"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={editTxType}
                                onChange={(e) => setEditTxType(e.target.value as 'deposit' | 'withdrawal')}
                                className="px-1.5 py-1 text-xs border rounded bg-white font-semibold"
                              >
                                <option value="deposit">Deposit</option>
                                <option value="withdrawal">Withdrawal</option>
                              </select>
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={editTxDesc}
                                onChange={(e) => setEditTxDesc(e.target.value)}
                                className="w-full px-1.5 py-1 text-xs border rounded bg-white"
                              />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <input
                                type="number"
                                step="0.01"
                                value={editTxAmount}
                                onChange={(e) => setEditTxAmount(e.target.value)}
                                className="w-24 px-1.5 py-1 text-xs border rounded text-right font-bold bg-white"
                              />
                            </td>
                            <td className="py-2 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => handleSaveEditTx(tx.id)}
                                  className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                                  title="Save"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setEditingTxId(null)}
                                  className="p-1 bg-slate-300 text-slate-700 rounded hover:bg-slate-400"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2 px-3 text-slate-600 font-mono text-[11px]">{tx.date}</td>
                          <td className="py-2 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              tx.type === 'deposit' 
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              {tx.type === 'deposit' ? '+ Deposit' : '- Withdrawal'}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-medium text-slate-900">{tx.description}</td>
                          <td className={`py-2 px-3 text-right font-bold ${
                            tx.type === 'deposit' ? 'text-emerald-700' : 'text-slate-900'
                          }`}>
                            ${tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {confirmDeleteTxId === tx.id ? (
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => handleDeleteTx(tx.id)}
                                  className="px-1.5 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold hover:bg-rose-700"
                                  title="Confirm delete"
                                >
                                  Delete
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteTxId(null)}
                                  className="px-1.5 py-0.5 bg-slate-200 text-slate-700 rounded text-[10px] font-semibold hover:bg-slate-300"
                                  title="Keep line item"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => handleStartEditTx(tx)}
                                  className="text-slate-500 hover:text-blue-600 p-1 rounded"
                                  title="Edit Line Item"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteTxId(tx.id)}
                                  className="text-slate-400 hover:text-rose-600 p-1 rounded"
                                  title="Delete Line Item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

            </div>
          )}

          {/* TAB 3: POLICY & DISCLOSURES */}
          {activeTab === 'disclosures' && (
            <div className="space-y-5 text-xs">
              
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <label className="block text-slate-700 font-bold mb-1">
                  Policy Notice & Updates (Page 1 Box)
                </label>
                <textarea
                  rows={3}
                  value={policyNotice}
                  onChange={(e) => setPolicyNotice(e.target.value)}
                  placeholder="Official policy and regulatory notice for this billing period..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <span className="text-[11px] text-slate-500 block">
                  Displayed in the shaded policy notice card on page 1 of the statement.
                </span>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <label className="block text-slate-700 font-bold mb-1">
                  Final Page Customer Disclosures & Regulatory Text
                </label>
                <textarea
                  rows={4}
                  value={lastPageDisclosures}
                  onChange={(e) => setLastPageDisclosures(e.target.value)}
                  placeholder="KeyBank Commercial Dispute Center, NACHA Operating Rules, and account balancing guidelines..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <span className="text-[11px] text-slate-500 block">
                  Appears on the final disclosures and balancing schedule of the statement.
                </span>
              </div>

            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="bg-slate-100 px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            {isCustomized && (
              confirmReset ? (
                <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-lg">
                  <span className="text-rose-800 font-semibold">Revert all edits?</span>
                  <button
                    onClick={() => {
                      setConfirmReset(false);
                      onReset();
                      onClose();
                    }}
                    className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold"
                  >
                    Yes, Reset
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="px-3 py-2 text-rose-700 hover:text-rose-800 hover:bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-1.5 font-semibold transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset to Original Bank Default
                </button>
              )
            )}
            {savingStatus && (
              <span className="text-blue-700 font-semibold animate-pulse">{savingStatus}</span>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveAll}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold flex items-center gap-2 shadow-xs transition-colors"
            >
              <Save className="w-4 h-4" />
              Apply & Update Statement
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
