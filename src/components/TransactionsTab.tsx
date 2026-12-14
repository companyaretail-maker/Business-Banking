import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Download,
  Receipt,
  FileSpreadsheet,
  FileText,
  Printer,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { getCompany, CompanyId, CompanyProfile } from '../data/statementsData';
import { PeriodDateFilterBar } from './PeriodDateFilterBar';
import {
  PeriodSelection,
  createPeriodSelection,
  resolvePeriodForCompany,
} from '../utils/dateRangeUtils';
import { exportTransactionLedgerDocx } from '../utils/financialStatementsExport';

interface TransactionsTabProps {
  onExportCsv?: () => void;
  selectedCompanyId?: CompanyId;
  periodSelection?: PeriodSelection;
  onChangePeriod?: (next: PeriodSelection) => void;
  loginDate?: Date;
}

function fmtUsd(n: number): string {
  const abs = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `($${abs})` : `$${abs}`;
}

export const TransactionsTab: React.FC<TransactionsTabProps> = ({
  selectedCompanyId = 'a1-retail',
  periodSelection,
  onChangePeriod,
  loginDate,
}) => {
  const currentCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const [localPeriod, setLocalPeriod] = useState<PeriodSelection>(() =>
    createPeriodSelection('ytd', currentCompany, loginDate)
  );
  const activePeriod = periodSelection || localPeriod;
  const handlePeriodChange = onChangePeriod || setLocalPeriod;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | 'deposit' | 'withdrawal'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [exportingWord, setExportingWord] = useState(false);

  const resolved = useMemo(
    () => resolvePeriodForCompany(currentCompany, activePeriod, loginDate),
    [currentCompany, activePeriod, loginDate]
  );

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(currentCompany.transactions.map((t) => t.category)))],
    [currentCompany.transactions]
  );

  useEffect(() => {
    if (selectedCategory !== 'All' && !categories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [selectedCompanyId, categories, selectedCategory]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return resolved.transactions
      .filter((tx) => {
        const matchesSearch =
          !q ||
          tx.description.toLowerCase().includes(q) ||
          tx.trace.toLowerCase().includes(q) ||
          tx.date.includes(searchQuery);
        const matchesType = selectedType === 'all' || tx.type === selectedType;
        const matchesCategory = selectedCategory === 'All' || tx.category === selectedCategory;
        return matchesSearch && matchesType && matchesCategory;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [resolved.transactions, searchQuery, selectedType, selectedCategory]);

  const filteredDepositsTotal = useMemo(
    () =>
      Number(
        filteredTransactions
          .filter((t) => t.type === 'deposit')
          .reduce((s, t) => s + t.amount, 0)
          .toFixed(2)
      ),
    [filteredTransactions]
  );

  const filteredWithdrawalsTotal = useMemo(
    () =>
      Number(
        filteredTransactions
          .filter((t) => t.type === 'withdrawal')
          .reduce((s, t) => s + t.amount, 0)
          .toFixed(2)
      ),
    [filteredTransactions]
  );

  const totalFilteredNet = Number((filteredDepositsTotal - filteredWithdrawalsTotal).toFixed(2));
  const isMercury = currentCompany.bank.toLowerCase().includes('mercury');

  const handleDownloadCsv = () => {
    const headers = ['Date', 'Statement Month', 'Type', 'Category', 'Description', 'Trace Number', 'Amount ($)'];
    const rows = filteredTransactions.map((tx) => [
      tx.date,
      tx.month,
      tx.type,
      tx.category,
      `"${tx.description.replace(/"/g, '""')}"`,
      tx.trace,
      tx.type === 'deposit' ? tx.amount.toFixed(2) : `-${tx.amount.toFixed(2)}`,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${currentCompany.shortName.replace(/[^a-zA-Z0-9]+/g, '_')}_Ledger_${resolved.shortTag}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadExcel = () => {
    const wb = XLSX.utils.book_new();
    const aoa: (string | number)[][] = [
      [`${currentCompany.holder} — Transaction Ledger (${resolved.label})`],
      [`Opening Balance: $${resolved.openingBalance.toFixed(2)} | Deposits: +$${filteredDepositsTotal.toFixed(2)} | Withdrawals: -$${filteredWithdrawalsTotal.toFixed(2)} | Closing Balance: $${resolved.endingBalance.toFixed(2)}`],
      [],
      ['Date', 'Statement Month', 'Type', 'Category', 'Description', 'Trace Number', 'Signed Amount ($)'],
      ...filteredTransactions.map((tx) => [
        tx.date,
        tx.month,
        tx.type.toUpperCase(),
        tx.category,
        tx.description,
        tx.trace,
        tx.type === 'deposit' ? tx.amount : -tx.amount,
      ]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 13 }, { wch: 16 }, { wch: 12 }, { wch: 22 }, { wch: 58 }, { wch: 24 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Transaction Ledger');
    XLSX.writeFile(wb, `${currentCompany.shortName.replace(/[^a-zA-Z0-9]+/g, '_')}_Ledger_${resolved.shortTag}.xlsx`);
  };

  const handleDownloadWord = async () => {
    setExportingWord(true);
    try {
      await exportTransactionLedgerDocx(
        currentCompany,
        filteredTransactions,
        resolved.label,
        resolved.openingBalance,
        resolved.endingBalance,
        resolved.shortTag
      );
    } finally {
      setExportingWord(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn print:space-y-4">
      {/* Header & Exports (Hidden in print) */}
      <div className="bg-white p-6 border border-[#D8D8D8] flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-[#CC0000] tracking-tight flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-[#CC0000] shrink-0" />
            <span>Transaction Ledger &amp; Itemized Activity</span>
          </h1>
          <p className="text-xs text-[#666666] mt-1 font-mono tabular-nums">
            {currentCompany.shortName} · Showing {filteredTransactions.length} entries ({resolved.startDate} to {resolved.endDate}) · Acct {currentCompany.accountNumber}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadWord}
            disabled={exportingWord}
            className="px-3.5 py-2 text-xs font-medium text-[#006B9E] bg-white border border-[#CCCCCC] hover:border-[#006B9E] rounded transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{exportingWord ? 'Creating...' : 'Word (.docx)'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="px-3.5 py-2 text-xs font-medium text-[#4A4A4A] bg-white border border-[#CCCCCC] hover:border-[#222222] rounded transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#CC0000] hover:bg-[#A80000] rounded transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Period & Date Range Filter Bar */}
      <PeriodDateFilterBar
        company={currentCompany}
        selection={activePeriod}
        onChange={handlePeriodChange}
        loginDate={loginDate}
        showQuickSummary={false}
      />

      {/* Search & Category Filter Controls (Hidden in print) */}
      <div className="bg-white p-5 border border-[#D8D8D8] space-y-4 print:hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#767676] absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search description, trace #, or date..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000] text-[#222222] placeholder-[#767676] bg-white"
            />
          </div>

          <div>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as 'all' | 'deposit' | 'withdrawal')}
              aria-label="Filter by transaction type"
              className="w-full py-2 px-3 text-xs border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000] text-[#222222] bg-white cursor-pointer"
            >
              <option value="all">All Types (Deposits &amp; Withdrawals)</option>
              <option value="deposit">Deposits Only (+)</option>
              <option value="withdrawal">Withdrawals Only (-)</option>
            </select>
          </div>

          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter by category"
              className="w-full py-2 px-3 text-xs border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000] text-[#222222] bg-white cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Categories' : c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#666666] pt-2 border-t border-[#EFEFEF] gap-2">
          <div>
            Displaying <span className="font-semibold text-[#222222] tabular-nums">{filteredTransactions.length}</span> entries in <span className="font-semibold text-[#222222]">{resolved.label}</span>
          </div>
          <div className="flex items-center gap-3">
            <span>Net of Filtered Entries:</span>
            <span className={`font-mono font-bold tabular-nums ${totalFilteredNet >= 0 ? 'text-[#15803D]' : 'text-[#CC0000]'}`}>
              {totalFilteredNet >= 0 ? '+' : '-'}${Math.abs(totalFilteredNet).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {/* Printable Ledger Container */}
      <div className="paper-statement-container bg-white border border-[#D8D8D8] p-6 space-y-5 print:border-none print:p-0">
        {/* Print-Only KeyBank Commercial Letterhead */}
        <div className="hidden print:flex items-start justify-between border-b-2 border-black pb-4 gap-6">
          <div>
            {!isMercury ? (
              <img
                src="/assets/aistudio/KEY_logo_3ce01a09.jpg"
                alt="KeyBank Commercial"
                className="h-10 w-auto object-contain mb-1.5"
              />
            ) : (
              <div className="text-lg font-bold tracking-widest text-black mb-1">MERCURY</div>
            )}
            <div className="text-sm font-bold text-[#111111]">{currentCompany.holder}</div>
            <div className="text-[11px] text-[#444444]">
              {currentCompany.address} · Acct {currentCompany.accountNumber} · Routing {currentCompany.routingNumber}
            </div>
          </div>
          <div className="text-right">
            <div className="text-base font-bold text-black">Commercial Account Ledger</div>
            <div className="text-xs font-semibold text-[#333333] mt-0.5">{resolved.label}</div>
            <div className="text-[11px] text-[#555555] font-mono tabular-nums mt-0.5">
              {filteredTransactions.length} Verified Entries
            </div>
          </div>
        </div>

        {/* Period Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#D8D8D8] divide-y sm:divide-y-0 sm:divide-x divide-[#D8D8D8] bg-[#FAFAFA] print:grid-cols-4">
          <div className="p-3.5 space-y-0.5">
            <div className="text-[11px] text-[#666666]">Opening Balance ({resolved.startDate})</div>
            <div className="text-base font-bold font-mono text-[#222222] tabular-nums">
              {fmtUsd(resolved.openingBalance)}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-[11px] text-[#666666]">Deposits in Range</div>
            <div className="text-base font-bold font-mono text-[#15803D] tabular-nums">
              +{fmtUsd(filteredDepositsTotal)}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-[11px] text-[#666666]">Withdrawals in Range</div>
            <div className="text-base font-bold font-mono text-[#CC0000] tabular-nums">
              -{fmtUsd(filteredWithdrawalsTotal)}
            </div>
          </div>
          <div className="p-3.5 space-y-0.5">
            <div className="text-[11px] text-[#666666]">Ending Balance ({resolved.endDate})</div>
            <div className="text-base font-bold font-mono text-[#222222] tabular-nums">
              {fmtUsd(resolved.endingBalance)}
            </div>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="border border-[#D8D8D8] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F8F9] text-[11px] font-semibold text-[#555555] uppercase tracking-wider border-b border-[#D8D8D8]">
                <th className="py-3 px-4 w-28">Date</th>
                <th className="py-3 px-4 w-32">Cycle</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 w-44">Trace Number</th>
                <th className="py-3 px-4 w-36">Category</th>
                <th className="py-3 px-4 text-right w-36">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFEF] text-xs font-medium">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#666666]">
                    No transactions match the selected date range and filters.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#FDF8F8] transition-colors">
                    <td className="py-2.5 px-4 font-mono text-[#555555] tabular-nums whitespace-nowrap">{tx.date}</td>
                    <td className="py-2.5 px-4 text-[#666666] whitespace-nowrap">{tx.month}</td>
                    <td className="py-2.5 px-4 text-[#222222] font-semibold">{tx.description}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#666666] tabular-nums">{tx.trace}</td>
                    <td className="py-2.5 px-4 text-xs text-[#555555]">{tx.category}</td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        tx.type === 'deposit' ? 'text-[#15803D]' : 'text-[#222222]'
                      }`}
                    >
                      {tx.type === 'deposit' ? '+' : '-'}${tx.amount.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
