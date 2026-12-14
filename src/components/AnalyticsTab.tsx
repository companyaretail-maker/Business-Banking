import React, { useState, useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import { getCompany, CompanyId, CompanyProfile } from '../data/statementsData';
import { PeriodDateFilterBar } from './PeriodDateFilterBar';
import {
  PeriodSelection,
  createPeriodSelection,
  resolvePeriodForCompany,
} from '../utils/dateRangeUtils';

interface AnalyticsTabProps {
  selectedCompanyId?: CompanyId;
  periodSelection?: PeriodSelection;
  onChangePeriod?: (next: PeriodSelection) => void;
  loginDate?: Date;
}

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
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

  const resolved = useMemo(
    () => resolvePeriodForCompany(currentCompany, activePeriod, loginDate),
    [currentCompany, activePeriod, loginDate]
  );

  const deposits = resolved.transactions.filter((t) => t.type === 'deposit');
  const totalRevenue = resolved.totalDeposits;

  const channelMap: Record<string, number> = {};
  deposits.forEach((t) => {
    const name = t.description.split(' (')[0].split(' #')[0];
    channelMap[name] = (channelMap[name] || 0) + t.amount;
  });
  const topChannels = Object.entries(channelMap).sort((a, b) => b[1] - a[1]);

  const withdrawals = resolved.transactions.filter((t) => t.type === 'withdrawal');
  const totalExpenses = resolved.totalWithdrawals;

  const expenseCategoryMap: Record<string, number> = {};
  withdrawals.forEach((t) => {
    expenseCategoryMap[t.category] = (expenseCategoryMap[t.category] || 0) + t.amount;
  });

  const vendorMap: Record<string, { amount: number; category: string }> = {};
  withdrawals.forEach((t) => {
    const vName = t.description.split(' (')[0].split(' #')[0];
    if (!vendorMap[vName]) {
      vendorMap[vName] = { amount: 0, category: t.category };
    }
    vendorMap[vName].amount += t.amount;
  });
  const topVendors = Object.entries(vendorMap).sort((a, b) => b[1].amount - a[1].amount);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-white p-6 border border-[#D8D8D8] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#CC0000] tracking-tight flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#CC0000] shrink-0" />
            <span>Channel &amp; Expense Analytics</span>
          </h1>
          <p className="text-xs text-[#666666] mt-1 font-mono tabular-nums">
            {currentCompany.shortName} · {resolved.label} · Acct {currentCompany.accountNumber}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold font-mono bg-[#F7F8F9] px-3.5 py-2 border border-[#D8D8D8] tabular-nums">
          <span className="text-[#555555]">Net Ratio:</span>
          <span className="text-[#15803D]">
            {(((totalRevenue - totalExpenses) / (totalRevenue || 1)) * 100).toFixed(1)}% Retained
          </span>
        </div>
      </div>

      {/* Period & Date Range Filter Bar */}
      <PeriodDateFilterBar
        company={currentCompany}
        selection={activePeriod}
        onChange={handlePeriodChange}
        loginDate={loginDate}
      />

      {/* Two-Column Grid: Revenue Channels vs Operating Expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 border border-[#D8D8D8] space-y-6">
          <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#222222]">Revenue Channels &amp; Inflow Sources</h2>
              <p className="text-xs text-[#666666]">Distribution of commercial credits ($ total)</p>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-[#15803D] font-mono tabular-nums">
                +${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-[#666666]">{deposits.length} Deposits</div>
            </div>
          </div>

          <div className="space-y-4">
            {topChannels.length === 0 ? (
              <div className="text-xs text-[#666666] py-6 text-center">No deposits in the selected range.</div>
            ) : (
              topChannels.map(([channel, amount]) => {
                const percent = totalRevenue > 0 ? (amount / totalRevenue) * 100 : 0;
                return (
                  <div key={channel} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-3">
                      <span className="font-semibold text-[#222222] truncate">{channel}</span>
                      <span className="font-mono font-bold text-[#222222] tabular-nums shrink-0">
                        ${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} ({percent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#F2F4F6] overflow-hidden">
                      <div
                        className="h-full bg-[#15803D]"
                        style={{ width: `${Math.min(100, Math.max(3, percent))}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="bg-white p-6 border border-[#D8D8D8] space-y-6">
          <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#222222]">Operating Disbursements &amp; Cost Centers</h2>
              <p className="text-xs text-[#666666]">Outflow breakdown by vendor and operational tier</p>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-[#CC0000] font-mono tabular-nums">
                -${totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-[#666666]">{withdrawals.length} Withdrawals</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {Object.entries(expenseCategoryMap).map(([category, amount]) => (
              <div key={category} className="p-3 bg-[#F7F8F9] border border-[#E2E2E2]">
                <div className="text-[11px] font-semibold text-[#666666] uppercase tracking-wider">{category}</div>
                <div className="text-sm font-bold font-mono text-[#222222] mt-0.5 tabular-nums">
                  ${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4 pt-2">
            <h3 className="text-xs font-bold text-[#555555] uppercase tracking-wider">Top Operating Vendors</h3>
            {topVendors.length === 0 ? (
              <div className="text-xs text-[#666666] py-6 text-center">No withdrawals in the selected range.</div>
            ) : (
              topVendors.slice(0, 6).map(([vendor, item]) => {
                const percent = totalExpenses > 0 ? (item.amount / totalExpenses) * 100 : 0;
                return (
                  <div key={vendor} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-3">
                      <span className="font-semibold text-[#222222] truncate">{vendor}</span>
                      <span className="font-mono font-bold text-[#222222] tabular-nums shrink-0">
                        ${item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} ({percent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#F2F4F6] overflow-hidden">
                      <div
                        className="h-full bg-[#CC0000]"
                        style={{ width: `${Math.min(100, Math.max(3, percent))}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
