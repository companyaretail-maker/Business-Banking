import { StatementSummary, Transaction } from '../data/types';
import { DailyBalanceEntry, DailyBalanceSummary } from './dailyBalanceUtils';

export interface StatementPagePlan {
  pageNumber: number;
  isFirstPage: boolean;
  isLastDisclosuresPage: boolean;
  continuationLabel: string;
  showAccountSummaryAndBarcode: boolean;
  additionsChunk?: {
    items: Transaction[];
    title: string;
    showTotal: boolean;
    partLabel?: string;
  };
  subtractionsChunk?: {
    items: Transaction[];
    title: string;
    showTotal: boolean;
  };
  showActivitySummary: boolean;
  dailyBalancesChunk?: {
    entries: DailyBalanceEntry[];
    isContinuation: boolean;
  };
  showInclearingSchedule: boolean;
  showDisclosuresPage: boolean;
}

const MAX_PAGE1_DEPOSITS = 12;
const MAX_CONT_DEPOSITS = 20;
const MAX_WITHDRAWALS_PER_PAGE = 19;
const MAX_WITHDRAWALS_WITH_SUMMARY = 12;
const MAX_DAILY_ROWS_PER_PAGE = 27;
const MAX_DAILY_ROWS_WITH_SUMMARY = 16;

/**
 * Shared dynamic pagination planner used identically by Print/PDF view and Word (.docx) export.
 * Guarantees each page fits cleanly within 1 US Letter sheet so printed page numbers match 1:1
 * and no section, table, or paragraph gets awkwardly split across page boundaries.
 */
export function buildStatementPaginationPlan(
  stmt: StatementSummary,
  additions: Transaction[],
  subtractions: Transaction[],
  dailyBalanceSummary: DailyBalanceSummary
): StatementPagePlan[] {
  const pages: StatementPagePlan[] = [];
  const wantsInclearing = stmt.pageCount >= 4;
  let inclearingPlaced = false;

  // 1. Page 1: Account Summary + Verification Barcode + Additions (Deposits) Part 1
  const page1Deposits = additions.slice(0, MAX_PAGE1_DEPOSITS);
  const remainingDeposits = additions.slice(MAX_PAGE1_DEPOSITS);
  const hasMoreDeposits = remainingDeposits.length > 0;

  pages.push({
    pageNumber: 1,
    isFirstPage: true,
    isLastDisclosuresPage: false,
    continuationLabel: hasMoreDeposits
      ? '(Statement continued on following page — Additions (Deposits) continued)'
      : '(Statement continued on following page — Subtractions (Withdrawals) & Daily Balances)',
    showAccountSummaryAndBarcode: true,
    additionsChunk: {
      items: page1Deposits,
      title: hasMoreDeposits ? 'Additions (Deposits) — Primary Schedule (Part 1)' : 'Additions (Deposits)',
      showTotal: !hasMoreDeposits,
    },
    showActivitySummary: false,
    showInclearingSchedule: false,
    showDisclosuresPage: false,
  });

  // 2. Overflow Deposits Continuation Page(s), if needed
  let depCursor = 0;
  let depPartNum = 2;
  while (depCursor < remainingDeposits.length) {
    const slice = remainingDeposits.slice(depCursor, depCursor + MAX_CONT_DEPOSITS);
    depCursor += slice.length;
    const isFinalDepositSlice = depCursor >= remainingDeposits.length;
    const placeInclearingHere = isFinalDepositSlice && wantsInclearing && slice.length <= 12;
    if (placeInclearingHere) {
      inclearingPlaced = true;
    }

    pages.push({
      pageNumber: pages.length + 1,
      isFirstPage: false,
      isLastDisclosuresPage: false,
      continuationLabel: isFinalDepositSlice
        ? '(Statement continued on following page — Subtractions (Withdrawals) & Daily Balances)'
        : '(Statement continued on following page — Additions (Deposits) continued)',
      showAccountSummaryAndBarcode: false,
      additionsChunk: {
        items: slice,
        title: `Additions (Deposits) (continued) — Schedule (Part ${depPartNum})`,
        showTotal: isFinalDepositSlice,
      },
      showActivitySummary: false,
      showInclearingSchedule: placeInclearingHere,
      showDisclosuresPage: false,
    });
    depPartNum++;
  }

  // 3. Withdrawals (Subtractions), Activity & Balance Ledger Summary, and Daily Balances
  const dailyEntries = dailyBalanceSummary.entries;
  const combinedFitsOnePage =
    subtractions.length <= 6 &&
    dailyEntries.length <= 10 &&
    subtractions.length + dailyEntries.length <= 14;

  if (combinedFitsOnePage) {
    const placeInclearingHere = wantsInclearing && !inclearingPlaced && subtractions.length + dailyEntries.length <= 10;
    if (placeInclearingHere) inclearingPlaced = true;

    pages.push({
      pageNumber: pages.length + 1,
      isFirstPage: false,
      isLastDisclosuresPage: false,
      continuationLabel: '(Statement continued on final page — All Account Disclosures & Balancing)',
      showAccountSummaryAndBarcode: false,
      subtractionsChunk: {
        items: subtractions,
        title: 'Subtractions (Withdrawals)',
        showTotal: true,
      },
      showActivitySummary: true,
      dailyBalancesChunk: {
        entries: dailyEntries,
        isContinuation: false,
      },
      showInclearingSchedule: placeInclearingHere,
      showDisclosuresPage: false,
    });
  } else {
    // Chunk Withdrawals cleanly across pages
    let subCursor = 0;
    let subPartNum = 1;
    let activityPlaced = false;

    if (subtractions.length === 0) {
      // No withdrawals, place Activity Summary + Daily Balances together
      const firstDailySlice = dailyEntries.slice(0, MAX_DAILY_ROWS_WITH_SUMMARY);
      const remainingDaily = dailyEntries.slice(MAX_DAILY_ROWS_WITH_SUMMARY);
      activityPlaced = true;

      pages.push({
        pageNumber: pages.length + 1,
        isFirstPage: false,
        isLastDisclosuresPage: false,
        continuationLabel:
          remainingDaily.length > 0
            ? '(Statement continued on following page — Daily Balances continued)'
            : '(Statement continued on final page — All Account Disclosures & Balancing)',
        showAccountSummaryAndBarcode: false,
        subtractionsChunk: {
          items: [],
          title: 'Subtractions (Withdrawals)',
          showTotal: true,
        },
        showActivitySummary: true,
        dailyBalancesChunk: {
          entries: firstDailySlice,
          isContinuation: false,
        },
        showInclearingSchedule: false,
        showDisclosuresPage: false,
      });

      let dCursor = 0;
      while (dCursor < remainingDaily.length) {
        const dSlice = remainingDaily.slice(dCursor, dCursor + MAX_DAILY_ROWS_PER_PAGE);
        dCursor += dSlice.length;
        const isLastDaily = dCursor >= remainingDaily.length;
        pages.push({
          pageNumber: pages.length + 1,
          isFirstPage: false,
          isLastDisclosuresPage: false,
          continuationLabel: isLastDaily
            ? '(Statement continued on final page — All Account Disclosures & Balancing)'
            : '(Statement continued on following page — Daily Balances continued)',
          showAccountSummaryAndBarcode: false,
          showActivitySummary: false,
          dailyBalancesChunk: {
            entries: dSlice,
            isContinuation: true,
          },
          showInclearingSchedule: false,
          showDisclosuresPage: false,
        });
      }
    } else {
      while (subCursor < subtractions.length) {
        const slice = subtractions.slice(subCursor, subCursor + MAX_WITHDRAWALS_PER_PAGE);
        subCursor += slice.length;
        const isFinalSubSlice = subCursor >= subtractions.length;
        const canFitSummary = isFinalSubSlice && slice.length <= MAX_WITHDRAWALS_WITH_SUMMARY;
        if (canFitSummary) activityPlaced = true;

        pages.push({
          pageNumber: pages.length + 1,
          isFirstPage: false,
          isLastDisclosuresPage: false,
          continuationLabel: isFinalSubSlice
            ? canFitSummary
              ? '(Statement continued on following page — Daily Balances)'
              : '(Statement continued on following page — Activity & Balance Ledger Summary & Daily Balances)'
            : '(Statement continued on following page — Subtractions (Withdrawals) continued)',
          showAccountSummaryAndBarcode: false,
          subtractionsChunk: {
            items: slice,
            title:
              subPartNum === 1 && isFinalSubSlice
                ? 'Subtractions (Withdrawals)'
                : subPartNum === 1
                  ? 'Subtractions (Withdrawals) — Primary Schedule (Part 1)'
                  : `Subtractions (Withdrawals) (continued) — Schedule (Part ${subPartNum})`,
            showTotal: isFinalSubSlice,
          },
          showActivitySummary: canFitSummary,
          showInclearingSchedule: false,
          showDisclosuresPage: false,
        });
        subPartNum++;
      }

      // Now place Daily Balances (and Activity Summary if not placed above)
      let dCursor = 0;
      let isFirstDailyPage = true;
      while (dCursor < dailyEntries.length || !activityPlaced) {
        const capacity = !activityPlaced ? MAX_DAILY_ROWS_WITH_SUMMARY : MAX_DAILY_ROWS_PER_PAGE;
        const dSlice = dailyEntries.slice(dCursor, dCursor + capacity);
        dCursor += dSlice.length;
        const isLastDaily = dCursor >= dailyEntries.length;
        const placeSummaryNow = !activityPlaced;
        if (placeSummaryNow) activityPlaced = true;

        const placeInclearingNow = isLastDaily && wantsInclearing && !inclearingPlaced && dSlice.length <= 12;
        if (placeInclearingNow) inclearingPlaced = true;

        pages.push({
          pageNumber: pages.length + 1,
          isFirstPage: false,
          isLastDisclosuresPage: false,
          continuationLabel: isLastDaily
            ? '(Statement continued on final page — All Account Disclosures & Balancing)'
            : '(Statement continued on following page — Daily Balances continued)',
          showAccountSummaryAndBarcode: false,
          showActivitySummary: placeSummaryNow,
          dailyBalancesChunk: dSlice.length > 0
            ? {
                entries: dSlice,
                isContinuation: !isFirstDailyPage,
              }
            : undefined,
          showInclearingSchedule: placeInclearingNow,
          showDisclosuresPage: false,
        });
        isFirstDailyPage = false;
      }
    }
  }

  // 4. Last Page: ALL Disclosures Consolidated on ONE Page (Always Last Page)
  pages.push({
    pageNumber: pages.length + 1,
    isFirstPage: false,
    isLastDisclosuresPage: true,
    continuationLabel: '',
    showAccountSummaryAndBarcode: false,
    showActivitySummary: false,
    showInclearingSchedule: false,
    showDisclosuresPage: true,
  });

  return pages;
}
