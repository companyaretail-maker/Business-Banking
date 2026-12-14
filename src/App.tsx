import { useState, useEffect, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { OverviewTab } from './components/OverviewTab';
import { TransactionsTab } from './components/TransactionsTab';
import { AnalyticsTab } from './components/AnalyticsTab';
import { AiAdvisorTab } from './components/AiAdvisorTab';
import { ReportsTab } from './components/ReportsTab';
import { VoidedCheckView } from './components/VoidedCheckView';
import { FinancialStatementsTab } from './components/FinancialStatementsTab';
import { DocumentsTab } from './components/DocumentsTab';
import { BankVerificationLettersTab } from './components/BankVerificationLettersTab';
import { NovoBankingTab } from './components/NovoBankingTab';
import { WellsFargoWorkspaceTab } from './components/WellsFargoWorkspaceTab';
import { InteractiveModals } from './components/InteractiveModals';
import { SignOnPage, SignOnDestination } from './components/SignOnPage';
import { MultiBankDashboardTab } from './components/MultiBankDashboardTab';
import { OnlineStoreTab } from './components/OnlineStoreTab';
import { A1BrandLogo } from './components/A1BrandLogo';
import { getCompany, CompanyId, CompanyProfile } from './data/statementsData';
import {
  BankPortalId,
  getBankPortalById,
  loadStoredBankPortal,
  loadStoredKeyBankEntity,
  saveStoredBankPortal,
  saveStoredKeyBankEntity,
} from './data/bankPortals';
import { ModalType } from './data/businessData';
import { formatISODate, formatLongDate } from './utils/dateUtils';
import {
  FiscalYearView,
  PeriodSelection,
  createPeriodSelection,
  normalizePeriodForCompany,
  resolvePeriodForCompany,
} from './utils/dateRangeUtils';
import {
  computeProfitAndLoss,
  computeBalanceSheet,
  exportFullFinancialWorkbookExcel,
} from './utils/financialStatementsExport';
import { useAuth } from './context/AuthContext';

function resolveTabForBank(bankId: BankPortalId): string {
  return getBankPortalById(bankId).destinationTab;
}

function resolveCompanyForBank(bankId: BankPortalId, keyBankEntity: CompanyId): CompanyId {
  if (bankId === 'keybank') {
    return keyBankEntity;
  }
  return 'a1-retail';
}

export default function App() {
  const { user, loading, signInWithGoogle } = useAuth();
  const [selectedBank, setSelectedBank] = useState<BankPortalId>(() => loadStoredBankPortal());
  const [selectedKeyBankEntity, setSelectedKeyBankEntity] = useState<CompanyId>(() =>
    loadStoredKeyBankEntity()
  );
  const [pendingDestination, setPendingDestination] = useState<SignOnDestination>('hub');
  const [activeTab, setActiveTab] = useState<string>('multi-bank-hub');
  const [selectedCompanyId, setSelectedCompanyId] = useState<CompanyId>(() =>
    resolveCompanyForBank(loadStoredBankPortal(), loadStoredKeyBankEntity())
  );
  const [selectedStatementIdForDocs, setSelectedStatementIdForDocs] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [loginDate, setLoginDate] = useState<Date>(() => new Date());
  const [fiscalYear, setFiscalYear] = useState<FiscalYearView>('2026');
  const [periodSelection, setPeriodSelection] = useState<PeriodSelection>(() =>
    createPeriodSelection('ytd', getCompany('a1-retail'), new Date())
  );
  const hasAppliedSessionRouteRef = useRef<boolean>(false);

  // Wells Fargo interactive product/service modal state
  const [wfModal, setWfModal] = useState<ModalType>(null);
  const [wfRefreshNonce, setWfRefreshNonce] = useState<number>(0);

  const handleSelectBank = (bankId: BankPortalId) => {
    setSelectedBank(bankId);
    saveStoredBankPortal(bankId);
  };

  const handleSelectKeyBankEntity = (companyId: CompanyId) => {
    setSelectedKeyBankEntity(companyId);
    saveStoredKeyBankEntity(companyId);
  };

  const applyDestination = (
    destination: SignOnDestination,
    keyBankEntity: CompanyId = selectedKeyBankEntity
  ) => {
    setPendingDestination(destination);
    if (destination === 'hub') {
      setActiveTab('multi-bank-hub');
      return;
    }
    setSelectedBank(destination);
    saveStoredBankPortal(destination);
    if (destination === 'keybank') {
      setSelectedKeyBankEntity(keyBankEntity);
      saveStoredKeyBankEntity(keyBankEntity);
      setSelectedCompanyId(keyBankEntity);
    }
    setActiveTab(resolveTabForBank(destination));
  };

  // Automatically refresh current date whenever the user returns/logs in on a new day
  useEffect(() => {
    const syncToday = () => {
      const now = new Date();
      setLoginDate((prev) => (formatISODate(prev) === formatISODate(now) ? prev : now));
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncToday();
      }
    };

    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(syncToday, 60 * 1000);

    return () => {
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, []);

  // Route user directly into their chosen bank upon sign-on, and clean transient overlays on sign-off
  useEffect(() => {
    if (!user) {
      hasAppliedSessionRouteRef.current = false;
      setMobileSidebarOpen(false);
      setWfModal(null);
      return;
    }

    if (!hasAppliedSessionRouteRef.current) {
      hasAppliedSessionRouteRef.current = true;
      if (pendingDestination === 'hub') {
        setActiveTab('multi-bank-hub');
      } else {
        setActiveTab(resolveTabForBank(pendingDestination));
        if (pendingDestination === 'keybank') {
          setSelectedCompanyId(resolveCompanyForBank('keybank', selectedKeyBankEntity));
        }
      }
    }
  }, [user, pendingDestination, selectedKeyBankEntity]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F6F7] flex flex-col items-center justify-center px-6 gap-4">
        <A1BrandLogo size="md" />
        <div className="text-xs font-medium text-[#52525B]">
          Verifying authorized banking session...
        </div>
      </div>
    );
  }

  // Strict Sign-On Gate: nothing from the authenticated portal is accessible until logged in
  if (!user) {
    return (
      <SignOnPage
        selectedBank={selectedBank}
        selectedKeyBankEntity={selectedKeyBankEntity}
        onSelectBank={handleSelectBank}
        onSelectKeyBankEntity={handleSelectKeyBankEntity}
        onPrepareDestination={(dest, entity) => applyDestination(dest, entity)}
      />
    );
  }

  const currentCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const currentDateFormatted = formatLongDate(loginDate);
  const normalizedPeriod = normalizePeriodForCompany(periodSelection, currentCompany, loginDate);
  const supportsHistoricalYears = selectedCompanyId === 'a1-retail';
  const effectiveFiscalYear: FiscalYearView = supportsHistoricalYears ? fiscalYear : '2026';
  const displayName = user.displayName || user.email || 'A1 Retail Company, LLC';

  // CSV Export handler for active company (respects active period/date range)
  const handleExportCsv = () => {
    const resolved = resolvePeriodForCompany(currentCompany, normalizedPeriod, loginDate);
    const headers = ['Date', 'Statement Month', 'Type', 'Category', 'Description', 'Trace Number', 'Amount ($)'];
    const rows = resolved.transactions.map((tx) => [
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
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `${currentCompany.name.replace(/[\s,]/g, '_')}_KeyBank_Ledger_${resolved.shortTag}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Full 4-Sheet Excel Export handler (P&L, Balance Sheet, Monthly Summary, Full Ledger)
  const handleExportFullExcel = () => {
    const resolved = resolvePeriodForCompany(currentCompany, normalizedPeriod, loginDate);
    const pnl = computeProfitAndLoss(currentCompany, normalizedPeriod, loginDate);
    const bs = computeBalanceSheet(
      currentCompany,
      resolved.mode === 'single-month' ? resolved.asOfMonth : resolved.endDate,
      loginDate
    );
    exportFullFinancialWorkbookExcel(currentCompany, pnl, bs, resolved.shortTag);
  };

  return (
    <div className="min-h-screen bg-white text-[#222222] font-sans flex flex-col antialiased print:block print:min-h-0 print:bg-white print:p-0 print:m-0">
      {/* Top Navbar - hidden in print */}
      <div className="print:hidden">
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onExportCsv={handleExportCsv}
          selectedCompanyId={selectedCompanyId}
          onSelectCompany={setSelectedCompanyId}
          onSwitchBank={(bankId) => applyDestination(bankId)}
          onToggleSidebar={() => setMobileSidebarOpen((prev) => !prev)}
          loginDate={loginDate}
        />
      </div>

      {/* Authenticated Workspace Shell: Left Multi-Bank Sidebar + Main Viewport */}
      <div className="flex-1 flex w-full max-w-[1440px] mx-auto print:block print:max-w-none">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          selectedCompanyId={selectedCompanyId}
          onSelectCompany={setSelectedCompanyId}
          onSwitchBank={(bankId) => applyDestination(bankId)}
          onExportFullExcel={handleExportFullExcel}
          loginDate={loginDate}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col bg-[#FAFAFA] print:block print:bg-white">
          <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 print:flex-none print:block print:max-w-none print:w-full print:p-0 print:m-0">
            {activeTab === 'multi-bank-hub' && (
              <MultiBankDashboardTab
                loginDate={loginDate}
                selectedCompanyId={selectedCompanyId}
                onSwitchBank={(bankId) => applyDestination(bankId)}
                onNavigateTab={setActiveTab}
                onExportFullExcel={handleExportFullExcel}
              />
            )}
            {activeTab === 'overview' && (
              <OverviewTab
                onNavigateTab={setActiveTab}
                selectedCompanyId={selectedCompanyId}
                onSelectCompany={setSelectedCompanyId}
                onExportCsv={handleExportCsv}
                loginDate={loginDate}
              />
            )}
            {activeTab === 'transactions' && (
              <TransactionsTab
                onExportCsv={handleExportCsv}
                selectedCompanyId={selectedCompanyId}
                periodSelection={normalizedPeriod}
                onChangePeriod={setPeriodSelection}
                loginDate={loginDate}
              />
            )}
            {activeTab === 'analytics' && (
              <AnalyticsTab
                selectedCompanyId={selectedCompanyId}
                periodSelection={normalizedPeriod}
                onChangePeriod={setPeriodSelection}
                loginDate={loginDate}
              />
            )}
            {(activeTab === 'profit-loss' || activeTab === 'balance-sheet') && (
              <FinancialStatementsTab
                mode={activeTab === 'balance-sheet' ? 'balance-sheet' : 'profit-loss'}
                onSwitchMode={(nextMode) => setActiveTab(nextMode)}
                selectedCompanyId={selectedCompanyId}
                periodSelection={normalizedPeriod}
                onChangePeriod={setPeriodSelection}
                fiscalYear={effectiveFiscalYear}
                onChangeFiscalYear={setFiscalYear}
                loginDate={loginDate}
              />
            )}
            {activeTab === 'documents' && (
              <DocumentsTab
                selectedCompanyId={selectedCompanyId}
                onNavigateTab={setActiveTab}
                onOpenStatementForPdf={(statementId) => {
                  const targetStmt = currentCompany.statements.find((s) => s.statementId === statementId);
                  if (targetStmt) {
                    setPeriodSelection(
                      createPeriodSelection('single-month', currentCompany, loginDate, {
                        singleMonth: targetStmt.month,
                      })
                    );
                  }
                  setFiscalYear('2026');
                  setSelectedStatementIdForDocs(statementId);
                  setActiveTab('reports');
                }}
                periodSelection={normalizedPeriod}
                onChangePeriod={setPeriodSelection}
                fiscalYear={effectiveFiscalYear}
                onChangeFiscalYear={setFiscalYear}
                loginDate={loginDate}
              />
            )}
            {activeTab === 'verification-letters' && (
              <BankVerificationLettersTab
                selectedCompanyId={selectedCompanyId}
                periodSelection={normalizedPeriod}
                onChangePeriod={setPeriodSelection}
                loginDate={loginDate}
              />
            )}
            {activeTab === 'ai-advisor' && (
              <AiAdvisorTab
                selectedCompanyId={selectedCompanyId}
                loginDate={loginDate}
              />
            )}
            {activeTab === 'reports' && (
              <ReportsTab
                selectedCompanyId={selectedCompanyId}
                onSelectCompany={setSelectedCompanyId}
                initialStatementId={selectedStatementIdForDocs}
                onConsumeInitialStatementId={() => setSelectedStatementIdForDocs(null)}
                periodSelection={normalizedPeriod}
                onChangePeriod={setPeriodSelection}
                fiscalYear={effectiveFiscalYear}
                onChangeFiscalYear={setFiscalYear}
                loginDate={loginDate}
              />
            )}
            {activeTab === 'voided-check' && (
              <VoidedCheckView
                selectedCompanyId={selectedCompanyId}
                onSelectCompany={setSelectedCompanyId}
                loginDate={loginDate}
              />
            )}
            {activeTab === 'novo-banking' && (
              <NovoBankingTab
                loginDate={loginDate}
                onNavigateTab={setActiveTab}
              />
            )}
            {activeTab === 'wells-fargo' && (
              <WellsFargoWorkspaceTab
                username={displayName}
                refreshNonce={wfRefreshNonce}
                loginDate={loginDate}
                onOpenModal={(modal) => setWfModal(modal)}
              />
            )}
            {activeTab === 'online-store' && <OnlineStoreTab />}
          </main>

          {/* Multi-Bank Business Footer - hidden in print */}
          <footer className="bg-[#F7F8F9] text-[#666666] border-t border-[#E5E5E5] py-8 px-6 mt-auto text-xs print:hidden">
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
                <div className="space-y-2 text-[13px]">
                  <div><button onClick={() => setActiveTab('multi-bank-hub')} className="hover:text-[#111111] font-semibold transition-colors cursor-pointer">A1 Retail Multi-Bank Dashboard</button></div>
                  <div><button onClick={() => setActiveTab('online-store')} className="hover:text-[#E11D2E] font-medium transition-colors cursor-pointer">A1 Retail Online Store (eBay Catalog)</button></div>
                  <div><button onClick={() => setActiveTab('overview')} className="hover:text-[#CC0000] transition-colors cursor-pointer">KeyBank Business Online</button></div>
                  <div><button onClick={() => setActiveTab('wells-fargo')} className="hover:text-[#D71E28] font-medium transition-colors cursor-pointer">Wells Fargo Business Banking</button></div>
                  <div><button onClick={() => setActiveTab('novo-banking')} className="hover:text-[#4F5BFF] font-medium transition-colors cursor-pointer">Novo Business Banking (2 Months Open)</button></div>
                  <div><button onClick={() => setActiveTab('profit-loss')} className="hover:text-[#222222] transition-colors cursor-pointer">Profit &amp; Loss (Excel)</button></div>
                  <div><button onClick={() => setActiveTab('balance-sheet')} className="hover:text-[#222222] transition-colors cursor-pointer">Balance Sheet (Excel)</button></div>
                  <div><button onClick={() => setActiveTab('reports')} className="hover:text-[#222222] transition-colors cursor-pointer">Official Statements</button></div>
                </div>

                <div className="space-y-3">
                  <A1BrandLogo size="sm" />
                  <div className="text-xs font-semibold text-[#222222]">{currentCompany.holder}</div>
                  <div className="text-xs text-[#666666]">
                    Banking Partners: KeyBank · Wells Fargo · Novo
                  </div>
                  <div className="font-mono text-[11px] text-[#555555] tabular-nums">
                    EIN {currentCompany.ein} · WA UBI {currentCompany.ubi}
                  </div>
                </div>

                <div className="md:text-right space-y-2">
                  <div className="font-bold text-[#666666] text-xs">Partner Banking Support</div>
                  <div className="text-[11px] text-[#767676]">
                    KeyBank: <span className="font-semibold text-[#006B9E]">888-KEY4BIZ® (539-4249)</span>
                  </div>
                  <div className="text-[11px] text-[#767676]">
                    Wells Fargo Business: <span className="font-semibold text-[#D71E28]">1-800-225-5935</span>
                  </div>
                  <div className="text-[11px] text-[#767676]">
                    Novo Business: <span className="font-semibold text-[#4F5BFF]">(888) 700-6686</span>
                  </div>
                  <div className="text-[11px] text-[#767676]">
                    Updated through {currentDateFormatted}
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-[#E5E5E5] flex flex-col items-center gap-2 text-center">
                <div className="flex flex-wrap items-center justify-center gap-6 text-[11px] text-[#767676]">
                  <button onClick={() => setActiveTab('documents')} className="hover:text-[#222222] cursor-pointer">Corporate Filings</button>
                  <button onClick={() => setActiveTab('reports')} className="hover:text-[#222222] cursor-pointer">User Agreement</button>
                  <button onClick={() => setActiveTab('reports')} className="hover:text-[#222222] cursor-pointer">Online Privacy Statement</button>
                  <button onClick={() => setActiveTab('multi-bank-hub')} className="hover:text-[#222222] cursor-pointer">Member FDIC Partners</button>
                </div>
                <div className="text-[11px] text-[#888888]">
                  ©2026 A1 Retail Sneaker Company · Banking Partners: KeyBank · Wells Fargo · Novo.
                </div>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Interactive Wells Fargo Product & Appointment Modals */}
      <InteractiveModals
        activeModal={wfModal}
        onClose={() => setWfModal(null)}
        onOpenModal={(modal) => setWfModal(modal)}
        onGoogleSignIn={async () => {
          await signInWithGoogle();
        }}
        onRecordSaved={() => setWfRefreshNonce((n) => n + 1)}
      />
    </div>
  );
}
