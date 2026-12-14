import React, { useState, useEffect } from 'react';
import {
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowLeftRight,
  AlertCircle,
} from 'lucide-react';
import { CompanyProfile, MonthName } from '../data/types';
import {
  FiscalYearView,
  PeriodMode,
  PeriodSelection,
  createPeriodSelection,
  createTrailingDaysSelection,
  getAvailableQuarters,
  getCompanyDateLimits,
  getMonthBounds,
  getYearPeriodSummary,
  normalizePeriodForCompany,
  resolvePeriodForCompany,
  stepFiscalYear,
  stepStatementMonth,
} from '../utils/dateRangeUtils';
import { formatISODate, isValidISODate } from '../utils/dateUtils';

interface PeriodDateFilterBarProps {
  company: CompanyProfile;
  selection: PeriodSelection;
  onChange: (next: PeriodSelection) => void;
  loginDate?: Date;
  showQuickSummary?: boolean;
  fiscalYear?: FiscalYearView;
  onChangeFiscalYear?: (year: FiscalYearView) => void;
  supportsHistoricalYears?: boolean;
}

const MODE_BUTTONS: Array<{ id: PeriodMode; label: string }> = [
  { id: 'ytd', label: 'Year to Date (YTD)' },
  { id: 'mtd', label: 'Month to Date (MTD)' },
  { id: 'single-month', label: 'Adjust Month' },
  { id: 'month-range', label: 'Month Range' },
  { id: 'custom-range', label: 'Pick Date Range' },
];

const CHRONOLOGICAL_YEAR_IDS: FiscalYearView[] = ['2024', '2025', '2026', '2024-2025'];

export const PeriodDateFilterBar: React.FC<PeriodDateFilterBarProps> = ({
  company,
  selection,
  onChange,
  loginDate,
  showQuickSummary = true,
  fiscalYear = '2026',
  onChangeFiscalYear,
  supportsHistoricalYears = false,
}) => {
  const normalized = normalizePeriodForCompany(selection, company, loginDate);
  const resolved = resolvePeriodForCompany(company, normalized, loginDate);
  const limits = getCompanyDateLimits(company, loginDate);
  const availableQuarters = getAvailableQuarters(company);
  const liveTodayISO = formatISODate(loginDate || new Date());

  // Buffered date inputs so users can type or clear a date without losing cursor position
  const [draftStart, setDraftStart] = useState<string>(resolved.startDate);
  const [draftEnd, setDraftEnd] = useState<string>(resolved.endDate);

  useEffect(() => {
    setDraftStart(resolved.startDate);
    setDraftEnd(resolved.endDate);
  }, [resolved.startDate, resolved.endDate, company.id]);

  const currentSingleMonthIdx = limits.availableMonths.indexOf(normalized.singleMonth);
  const canStepPrev = currentSingleMonthIdx > 0;
  const canStepNext =
    currentSingleMonthIdx >= 0 && currentSingleMonthIdx < limits.availableMonths.length - 1;

  const isDraftReversed =
    isValidISODate(draftStart) && isValidISODate(draftEnd) && draftStart > draftEnd;

  const handleModeClick = (mode: PeriodMode) => {
    if (mode === 'custom-range') {
      onChange(
        createPeriodSelection('custom-range', company, loginDate, {
          startDate: resolved.startDate,
          endDate: resolved.endDate,
        })
      );
      return;
    }
    if (mode === 'single-month') {
      onChange(
        createPeriodSelection('single-month', company, loginDate, {
          singleMonth: normalized.singleMonth,
        })
      );
      return;
    }
    if (mode === 'month-range') {
      onChange(
        createPeriodSelection('month-range', company, loginDate, {
          fromMonth: normalized.fromMonth,
          toMonth: normalized.toMonth,
        })
      );
      return;
    }
    onChange(createPeriodSelection(mode, company, loginDate));
  };

  const commitDateDraft = (nextStart: string, nextEnd: string) => {
    setDraftStart(nextStart);
    setDraftEnd(nextEnd);
    if (!isValidISODate(nextStart) || !isValidISODate(nextEnd)) {
      return;
    }
    if (nextStart > nextEnd) {
      // Wait for user to finish adjusting or click Swap Dates instead of fighting input
      return;
    }
    onChange(
      createPeriodSelection('custom-range', company, loginDate, {
        startDate: nextStart,
        endDate: nextEnd,
      })
    );
  };

  const handleDateBlur = () => {
    if (!isValidISODate(draftStart) || !isValidISODate(draftEnd)) {
      setDraftStart(resolved.startDate);
      setDraftEnd(resolved.endDate);
    }
  };

  const handleSwapDates = () => {
    if (!isValidISODate(draftStart) || !isValidISODate(draftEnd)) return;
    const orderedStart = draftStart <= draftEnd ? draftStart : draftEnd;
    const orderedEnd = draftStart <= draftEnd ? draftEnd : draftStart;
    setDraftStart(orderedStart);
    setDraftEnd(orderedEnd);
    onChange(
      createPeriodSelection('custom-range', company, loginDate, {
        startDate: orderedStart,
        endDate: orderedEnd,
      })
    );
  };

  const handleQuarterPreset = (qMonths: MonthName[]) => {
    if (qMonths.length === 0) return;
    onChange(
      createPeriodSelection('month-range', company, loginDate, {
        fromMonth: qMonths[0],
        toMonth: qMonths[qMonths.length - 1],
      })
    );
  };

  const yearSummary = getYearPeriodSummary(fiscalYear, company, loginDate);
  const y2026Summary = getYearPeriodSummary('2026', company, loginDate);
  const yearOptions: Array<{ id: FiscalYearView; label: string }> = CHRONOLOGICAL_YEAR_IDS.map((id) => {
    if (id === '2024') return { id, label: '2024 (Jan 01 – Dec 31, 2024)' };
    if (id === '2025') return { id, label: '2025 (Jan 01 – Dec 31, 2025)' };
    if (id === '2026') return { id, label: `2026 (${y2026Summary.shortRangeLabel})` };
    return { id, label: '2024–2025 Comparative' };
  });

  const canStepPrevYear = fiscalYear !== '2024';
  const canStepNextYear = fiscalYear !== '2026';

  const showHistoricalNotice = supportsHistoricalYears && fiscalYear !== '2026';

  return (
    <div className="bg-white border border-[#D8D8D8] p-4 sm:p-5 space-y-4 print:hidden">
      {/* Chronological Reporting Year Flow Bar (2024 -> 2025 -> 2026 Till Login Date) */}
      {supportsHistoricalYears && onChangeFiscalYear && (
        <div className="pb-3 border-b border-[#EFEFEF] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#333333]">
            <Calendar className="w-3.5 h-3.5 text-[#CC0000]" />
            <span>Reporting Year Flow:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!canStepPrevYear}
              onClick={() => onChangeFiscalYear(stepFiscalYear(fiscalYear, -1))}
              aria-label="Previous reporting year"
              title="Previous Year"
              className="p-1.5 border border-[#CCCCCC] bg-white hover:bg-[#F7F8F9] rounded text-[#333333] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F8F9] border border-[#E2E2E2] rounded">
              {yearOptions.map((yr) => {
                const active = fiscalYear === yr.id;
                return (
                  <button
                    key={yr.id}
                    type="button"
                    onClick={() => onChangeFiscalYear(yr.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'text-[#4A4A4A] hover:text-[#111111] hover:bg-white'
                    }`}
                  >
                    {yr.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={!canStepNextYear}
              onClick={() => onChangeFiscalYear(stepFiscalYear(fiscalYear, 1))}
              aria-label="Next reporting year"
              title="Next Year"
              className="p-1.5 border border-[#CCCCCC] bg-white hover:bg-[#F7F8F9] rounded text-[#333333] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {showHistoricalNotice ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#333333]">
          <div>
            <span className="font-bold text-[#111111]">
              {fiscalYear === '2024-2025'
                ? `Audited Fiscal Years 2024 & 2025 (${yearSummary.rangeLabel})`
                : `Audited Fiscal Year ${fiscalYear} (${yearSummary.rangeLabel})`}
            </span>
            <span className="text-[#666666] ml-2">
              Annual audited Balance Sheet &amp; Profit &amp; Loss figures cover the full calendar year.
            </span>
          </div>
          {onChangeFiscalYear && (
            <button
              type="button"
              onClick={() => onChangeFiscalYear('2026')}
              className="px-3 py-1.5 text-xs font-semibold text-[#CC0000] bg-white border border-[#CC0000] hover:bg-[#CC0000] hover:text-white rounded transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              Continue to 2026 ({y2026Summary.shortRangeLabel}) →
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Row 1: Mode Switcher + Exact Date Span + Reset YTD */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F8F9] border border-[#E2E2E2] rounded">
              {MODE_BUTTONS.map((btn) => {
                const active = normalized.mode === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handleModeClick(btn.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#CC0000] text-white'
                        : 'text-[#4A4A4A] hover:text-[#222222] hover:bg-white'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-[#555555] font-mono tabular-nums">
                {resolved.startDate} → {resolved.endDate}{' '}
                <span className="text-[#767676]">
                  ({resolved.dayCount} {resolved.dayCount === 1 ? 'day' : 'days'} · {resolved.transactions.length} entries)
                </span>
              </span>
              {normalized.mode !== 'ytd' && (
                <button
                  type="button"
                  onClick={() => onChange(createPeriodSelection('ytd', company, loginDate))}
                  className="px-2.5 py-1 text-xs font-semibold text-[#006B9E] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset YTD</span>
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Context-Specific Month / Date Range Adjusters */}
          <div className="pt-3 border-t border-[#EFEFEF] flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs">
            {normalized.mode === 'single-month' && (
              <div className="flex flex-wrap items-center gap-2.5">
                <label
                  htmlFor="period-single-month"
                  className="font-semibold text-[#4A4A4A] flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#CC0000]" />
                  <span>Statement Month:</span>
                </label>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!canStepPrev}
                    onClick={() =>
                      onChange(
                        createPeriodSelection('single-month', company, loginDate, {
                          singleMonth: stepStatementMonth(company, normalized.singleMonth, -1),
                        })
                      )
                    }
                    aria-label="Previous statement month"
                    title="Previous Month"
                    className="p-2 border border-[#CCCCCC] bg-white hover:bg-[#F7F8F9] rounded text-[#333333] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  <select
                    id="period-single-month"
                    value={normalized.singleMonth}
                    onChange={(e) =>
                      onChange(
                        createPeriodSelection('single-month', company, loginDate, {
                          singleMonth: e.target.value as MonthName,
                        })
                      )
                    }
                    className="px-3 py-2 text-xs font-semibold text-[#222222] bg-white border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000] cursor-pointer"
                  >
                    {company.statements.map((s) => (
                      <option key={s.statementId} value={s.month}>
                        {s.month} ({s.period})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={!canStepNext}
                    onClick={() =>
                      onChange(
                        createPeriodSelection('single-month', company, loginDate, {
                          singleMonth: stepStatementMonth(company, normalized.singleMonth, 1),
                        })
                      )
                    }
                    aria-label="Next statement month"
                    title="Next Month"
                    className="p-2 border border-[#CCCCCC] bg-white hover:bg-[#F7F8F9] rounded text-[#333333] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {normalized.mode === 'month-range' && (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-semibold text-[#4A4A4A] flex items-center gap-1.5 whitespace-nowrap">
                  <CalendarRange className="w-3.5 h-3.5 text-[#CC0000]" />
                  <span>Adjust Months:</span>
                </span>
                <select
                  aria-label="From Month"
                  value={normalized.fromMonth}
                  onChange={(e) =>
                    onChange(
                      createPeriodSelection('month-range', company, loginDate, {
                        fromMonth: e.target.value as MonthName,
                        toMonth: normalized.toMonth,
                      })
                    )
                  }
                  className="px-3 py-2 text-xs font-semibold text-[#222222] bg-white border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000] cursor-pointer"
                >
                  {company.statements.map((s) => (
                    <option key={s.statementId} value={s.month}>
                      From: {s.month}
                    </option>
                  ))}
                </select>
                <span className="text-[#666666]">to</span>
                <select
                  aria-label="To Month"
                  value={normalized.toMonth}
                  onChange={(e) =>
                    onChange(
                      createPeriodSelection('month-range', company, loginDate, {
                        fromMonth: normalized.fromMonth,
                        toMonth: e.target.value as MonthName,
                      })
                    )
                  }
                  className="px-3 py-2 text-xs font-semibold text-[#222222] bg-white border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000] cursor-pointer"
                >
                  {company.statements.map((s) => (
                    <option key={s.statementId} value={s.month}>
                      To: {s.month}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-1.5 pl-1">
                  {availableQuarters.map((q) => {
                    const isCurrentQuarter =
                      normalized.fromMonth === q.months[0] &&
                      normalized.toMonth === q.months[q.months.length - 1];
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleQuarterPreset(q.months)}
                        className={`px-2.5 py-1.5 text-[11px] font-semibold border rounded cursor-pointer transition-colors ${
                          isCurrentQuarter
                            ? 'bg-[#CC0000] border-[#CC0000] text-white'
                            : 'bg-[#F7F8F9] hover:bg-[#EFEFEF] border-[#CCCCCC] text-[#333333]'
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => handleQuarterPreset(limits.availableMonths)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold border rounded cursor-pointer transition-colors ${
                      normalized.fromMonth === limits.firstMonth &&
                      normalized.toMonth === limits.latestMonth
                        ? 'bg-[#CC0000] border-[#CC0000] text-white'
                        : 'bg-[#F7F8F9] hover:bg-[#EFEFEF] border-[#CCCCCC] text-[#333333]'
                    }`}
                  >
                    Full Year
                  </button>
                </div>
              </div>
            )}

            {(normalized.mode === 'custom-range' ||
              normalized.mode === 'ytd' ||
              normalized.mode === 'mtd') && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-semibold text-[#4A4A4A] flex items-center gap-1.5 whitespace-nowrap">
                    <CalendarRange className="w-3.5 h-3.5 text-[#CC0000]" />
                    <span>Date Range:</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="period-from-date" className="text-[#666666]">
                      From
                    </label>
                    <input
                      id="period-from-date"
                      type="date"
                      min={limits.minISO}
                      max={limits.maxISO}
                      value={draftStart}
                      onChange={(e) => commitDateDraft(e.target.value, draftEnd)}
                      onBlur={handleDateBlur}
                      className="px-2.5 py-1.5 text-xs font-mono font-medium text-[#222222] bg-white border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000]"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="period-to-date" className="text-[#666666]">
                      To
                    </label>
                    <input
                      id="period-to-date"
                      type="date"
                      min={limits.minISO}
                      max={limits.maxISO}
                      value={draftEnd}
                      onChange={(e) => commitDateDraft(draftStart, e.target.value)}
                      onBlur={handleDateBlur}
                      className="px-2.5 py-1.5 text-xs font-mono font-medium text-[#222222] bg-white border border-[#CCCCCC] rounded focus:outline-none focus:border-[#CC0000]"
                    />
                  </div>

                  {/* Quick trailing / quarter shortcuts */}
                  <div className="flex flex-wrap items-center gap-1 pl-1">
                    <button
                      type="button"
                      onClick={() => onChange(createTrailingDaysSelection(30, company, loginDate))}
                      className="px-2 py-1 text-[11px] font-semibold bg-[#F7F8F9] hover:bg-[#EFEFEF] border border-[#CCCCCC] text-[#333333] rounded cursor-pointer"
                    >
                      Last 30d
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange(createTrailingDaysSelection(90, company, loginDate))}
                      className="px-2 py-1 text-[11px] font-semibold bg-[#F7F8F9] hover:bg-[#EFEFEF] border border-[#CCCCCC] text-[#333333] rounded cursor-pointer"
                    >
                      Last 90d
                    </button>
                    {availableQuarters.map((q) => {
                      const qStart = getMonthBounds(q.months[0], liveTodayISO).startISO;
                      const qEnd = getMonthBounds(q.months[q.months.length - 1], liveTodayISO).endISO;
                      const isActive =
                        resolved.startDate === qStart && resolved.endDate === qEnd;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() =>
                            onChange(
                              createPeriodSelection('custom-range', company, loginDate, {
                                startDate: qStart,
                                endDate: qEnd,
                              })
                            )
                          }
                          className={`px-2 py-1 text-[11px] font-semibold border rounded cursor-pointer ${
                            isActive
                              ? 'bg-[#CC0000] border-[#CC0000] text-white'
                              : 'bg-[#F7F8F9] hover:bg-[#EFEFEF] border-[#CCCCCC] text-[#333333]'
                          }`}
                        >
                          {q.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isDraftReversed && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      Start date ({draftStart}) is after end date ({draftEnd}).
                    </span>
                    <button
                      type="button"
                      onClick={handleSwapDates}
                      className="px-2 py-0.5 font-semibold text-[#222222] bg-white border border-amber-400 hover:bg-amber-100 rounded inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <span>Swap Dates</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Reconciled Live Totals Strip */}
            {showQuickSummary && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#555555] shrink-0">
                <span>
                  Open:{' '}
                  <strong className="text-[#222222]">
                    ${resolved.openingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  In:{' '}
                  <strong className="text-[#15803D]">
                    +${resolved.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Out:{' '}
                  <strong className="text-[#CC0000]">
                    -${resolved.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  End:{' '}
                  <strong className="text-[#222222]">
                    ${resolved.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </strong>
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
