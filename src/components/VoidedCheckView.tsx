import React, { useState, useEffect, useMemo } from 'react';
import {
  Printer,
  Download,
  Image as ImageIcon,
  SlidersHorizontal,
  RotateCcw,
  Copy,
  Check,
  Lock,
  Scissors,
  Building2,
  AlertCircle,
} from 'lucide-react';
import {
  CompanyId,
  CompanyProfile,
  getCompany,
  getCompaniesList,
} from '../data/statementsData';
import { formatLongDate } from '../utils/dateUtils';
import {
  VoidedCheckConfig,
  VoidedCheckStockStyle,
  computeFractionalRouting,
  padCheckNumber,
  getDisplayCheckNumber,
  getStockPalette,
  downloadVoidedCheckPng,
  generateVoidedCheckDocx,
} from '../utils/voidedCheckExport';

interface VoidedCheckViewProps {
  selectedCompanyId?: CompanyId;
  onSelectCompany?: (id: CompanyId) => void;
  loginDate?: Date;
}

const MicrSymbolSvg: React.FC<{ type: 'transit' | 'onus' | 'dash' }> = ({ type }) => {
  if (type === 'transit') {
    return (
      <svg
        viewBox="0 0 12 16"
        className="inline-block h-[15px] w-[11px] align-baseline shrink-0"
        aria-hidden="true"
      >
        <rect x="0.5" y="2.5" width="3.2" height="3.4" fill="#090D16" />
        <rect x="0.5" y="10.1" width="3.2" height="3.4" fill="#090D16" />
        <rect x="5.2" y="1.0" width="2.2" height="14.0" fill="#090D16" />
        <rect x="8.8" y="1.0" width="2.2" height="14.0" fill="#090D16" />
      </svg>
    );
  }
  if (type === 'onus') {
    return (
      <svg
        viewBox="0 0 10 16"
        className="inline-block h-[15px] w-[10px] align-baseline shrink-0"
        aria-hidden="true"
      >
        <rect x="0.6" y="1.0" width="2.3" height="14.0" fill="#090D16" />
        <rect x="4.5" y="2.5" width="4.0" height="3.2" fill="#090D16" />
        <rect x="4.5" y="10.3" width="4.0" height="3.2" fill="#090D16" />
        <rect x="6.6" y="2.5" width="1.9" height="11.0" fill="#090D16" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 10 16"
      className="inline-block h-[15px] w-[10px] align-baseline shrink-0"
      aria-hidden="true"
    >
      <rect x="1.0" y="6.7" width="8.0" height="2.8" fill="#090D16" />
    </svg>
  );
};

export const VoidedCheckView: React.FC<VoidedCheckViewProps> = ({
  selectedCompanyId = 'a1-retail',
  onSelectCompany,
  loginDate,
}) => {
  const baseCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);
  const companies = getCompaniesList(loginDate);
  const isMercuryAccount = baseCompany.bank.toLowerCase().includes('mercury');
  const formattedToday = formatLongDate(loginDate || new Date());

  const [checkNumber, setCheckNumber] = useState<string>('1001');
  const [dateDisplayMode, setDateDisplayMode] = useState<'blank' | 'current'>('blank');
  const [memoText, setMemoText] = useState<string>('FOR DIRECT DEPOSIT / ACH AUTHORIZATION ONLY');
  const [includeStub, setIncludeStub] = useState<boolean>(true);
  const [stockStyle, setStockStyle] = useState<VoidedCheckStockStyle>(
    isMercuryAccount ? 'mercury-commercial' : 'keybank-classic'
  );
  const [showCustomizePanel, setShowCustomizePanel] = useState<boolean>(false);

  const [holderName, setHolderName] = useState<string>(baseCompany.holder);
  const [streetAddress, setStreetAddress] = useState<string>(baseCompany.street);
  const [suiteAddress, setSuiteAddress] = useState<string>(baseCompany.suite);
  const [cityStateZip, setCityStateZip] = useState<string>(baseCompany.cityStateZip);
  const [routingNumber, setRoutingNumber] = useState<string>(baseCompany.routingNumber);
  const [accountNumber, setAccountNumber] = useState<string>(baseCompany.accountNumber);

  const [copiedField, setCopiedField] = useState<'routing' | 'account' | null>(null);
  const [exportingPng, setExportingPng] = useState<boolean>(false);
  const [exportingDocx, setExportingDocx] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    setHolderName(baseCompany.holder);
    setStreetAddress(baseCompany.street);
    setSuiteAddress(baseCompany.suite);
    setCityStateZip(baseCompany.cityStateZip);
    setRoutingNumber(baseCompany.routingNumber);
    setAccountNumber(baseCompany.accountNumber);
    setStockStyle(
      baseCompany.bank.toLowerCase().includes('mercury') ? 'mercury-commercial' : 'keybank-classic'
    );
  }, [
    selectedCompanyId,
    baseCompany.holder,
    baseCompany.street,
    baseCompany.suite,
    baseCompany.cityStateZip,
    baseCompany.routingNumber,
    baseCompany.accountNumber,
    baseCompany.bank,
  ]);

  const handleResetDefaults = () => {
    setCheckNumber('1001');
    setDateDisplayMode('blank');
    setMemoText('FOR DIRECT DEPOSIT / ACH AUTHORIZATION ONLY');
    setIncludeStub(true);
    setStockStyle(isMercuryAccount ? 'mercury-commercial' : 'keybank-classic');
    setHolderName(baseCompany.holder);
    setStreetAddress(baseCompany.street);
    setSuiteAddress(baseCompany.suite);
    setCityStateZip(baseCompany.cityStateZip);
    setRoutingNumber(baseCompany.routingNumber);
    setAccountNumber(baseCompany.accountNumber);
    setExportError(null);
  };

  const handleCopy = async (field: 'routing' | 'account', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setCopiedField(null);
    }
  };

  const checkConfig: VoidedCheckConfig = useMemo(
    () => ({
      checkNumber,
      dateDisplayMode,
      formattedDate: formattedToday,
      memoText,
      includeStub,
      stockStyle,
      holderName,
      streetAddress,
      suiteAddress,
      cityStateZip,
      bankName: baseCompany.bank,
      accountProductName: baseCompany.accountProductName,
      routingNumber,
      accountNumber,
      ein: baseCompany.ein,
      managingMember: baseCompany.managingMember,
      logoUrl: '/assets/aistudio/KEY_logo_3ce01a09.jpg',
    }),
    [
      checkNumber,
      dateDisplayMode,
      formattedToday,
      memoText,
      includeStub,
      stockStyle,
      holderName,
      streetAddress,
      suiteAddress,
      cityStateZip,
      baseCompany.bank,
      baseCompany.accountProductName,
      routingNumber,
      accountNumber,
      baseCompany.ein,
      baseCompany.managingMember,
    ]
  );

  const palette = getStockPalette(stockStyle);
  const displayCheckNo = getDisplayCheckNumber(checkNumber);
  const paddedCheckNo = padCheckNumber(checkNumber);
  const fractionalRouting = computeFractionalRouting(routingNumber);
  const cleanRouting = routingNumber.replace(/\D/g, '') || baseCompany.routingNumber;
  const cleanAccount = accountNumber.replace(/\D/g, '') || baseCompany.accountNumber;
  const showKeyBankBranding = stockStyle !== 'mercury-commercial';

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPng = async () => {
    setExportError(null);
    try {
      setExportingPng(true);
      await downloadVoidedCheckPng(checkConfig);
    } catch (err) {
      console.error('Failed to export PNG voided check:', err);
      setExportError('Unable to export PNG image. Please try Print / PDF.');
    } finally {
      setExportingPng(false);
    }
  };

  const handleDownloadDocx = async () => {
    setExportError(null);
    try {
      setExportingDocx(true);
      await generateVoidedCheckDocx(checkConfig);
    } catch (err) {
      console.error('Failed to export DOCX voided check:', err);
      setExportError('Unable to export Word document (.docx). Please try again.');
    } finally {
      setExportingDocx(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fadeIn print:m-0 print:p-0 print:max-w-none print:w-full">
      {/* Control Toolbar (Non-printable) */}
      <div className="bg-white p-4 md:p-5 border border-[#D8D8D8] space-y-4 print:hidden font-sans">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#CC0000]">
              {showKeyBankBranding ? 'KeyBank Original Business Voided Check' : 'Commercial Business Voided Check'}
            </h1>
            <p className="text-xs text-[#666666] mt-0.5 font-mono tabular-nums">
              {holderName.toUpperCase()} · Routing {cleanRouting} · Acct {cleanAccount} · Check #{displayCheckNo}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSelectCompany && (
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded border border-[#CCCCCC]">
                <Building2 className="w-3.5 h-3.5 text-[#555555] shrink-0" />
                <select
                  value={selectedCompanyId}
                  onChange={(e) => onSelectCompany(e.target.value as CompanyId)}
                  aria-label="Select Company Account"
                  className="text-xs font-semibold bg-transparent text-[#222222] border-none outline-none cursor-pointer whitespace-nowrap"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortName} ({c.accountNumber.slice(-4)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={() => setShowCustomizePanel((prev) => !prev)}
              className={`px-3 py-2 text-xs font-semibold rounded border flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                showCustomizePanel
                  ? 'bg-[#222222] text-white border-[#222222]'
                  : 'bg-white hover:bg-[#F7F8F9] text-[#222222] border-[#CCCCCC]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize Check
            </button>

            <button
              onClick={handleDownloadPng}
              disabled={exportingPng}
              className="px-3 py-2 bg-white hover:bg-[#F7F8F9] text-[#222222] border border-[#CCCCCC] text-xs font-semibold rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50"
              title="Download crisp 2400px PNG check image for payroll, Gusto, Stripe, or Amazon setup"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#CC0000]" />
              {exportingPng ? 'Rendering...' : 'Download PNG'}
            </button>

            <button
              onClick={handleDownloadDocx}
              disabled={exportingDocx}
              className="px-3.5 py-2 bg-white border-[1.5px] border-[#CC0000] text-[#4A4A4A] hover:bg-[#CC0000] hover:text-white text-xs font-semibold rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {exportingDocx ? 'Generating...' : 'Download DOCX'}
            </button>

            <button
              onClick={handlePrint}
              className="px-3.5 py-2 bg-[#CC0000] hover:bg-[#A80000] text-white text-xs font-semibold rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* Quick Option Strip */}
        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-slate-700 font-medium">
              <span>Check #</span>
              <input
                type="text"
                value={checkNumber}
                onChange={(e) => setCheckNumber(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-20 px-2 py-1 border border-slate-300 rounded-md font-mono font-semibold text-slate-900 bg-white focus:outline-none focus:border-blue-600"
                placeholder="1001"
              />
            </label>

            <label className="flex items-center gap-2 text-slate-700 font-medium">
              <span>Stock Style</span>
              <select
                value={stockStyle}
                onChange={(e) => setStockStyle(e.target.value as VoidedCheckStockStyle)}
                className="px-2.5 py-1 border border-slate-300 rounded-md font-medium text-slate-900 bg-white focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="keybank-classic">KeyBank Original Blue-Slate</option>
                <option value="keybank-burgundy">KeyBank Executive Burgundy</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeStub}
                onChange={(e) => setIncludeStub(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Include Direct Deposit & ACH Verification Voucher</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleCopy('routing', cleanRouting)}
              className="px-2.5 py-1 border border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 font-mono text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              {copiedField === 'routing' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              )}
              Routing: {cleanRouting}
            </button>
            <button
              onClick={() => handleCopy('account', cleanAccount)}
              className="px-2.5 py-1 border border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 font-mono text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              {copiedField === 'account' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              )}
              Acct: {cleanAccount}
            </button>
          </div>
        </div>

        {/* Expandable Field Customization Panel */}
        {showCustomizePanel && (
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Business Legal Name</label>
              <input
                type="text"
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 font-medium"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Street Address</label>
              <input
                type="text"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 font-medium"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Suite / Unit & City, State ZIP</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={suiteAddress}
                  onChange={(e) => setSuiteAddress(e.target.value)}
                  placeholder="STE 100"
                  className="w-28 px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 font-medium"
                />
                <input
                  type="text"
                  value={cityStateZip}
                  onChange={(e) => setCityStateZip(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">ABA Routing Number</label>
              <input
                type="text"
                value={routingNumber}
                onChange={(e) => setRoutingNumber(e.target.value.replace(/\D/g, '').slice(0, 9))}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-slate-900 font-semibold"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Checking Account Number</label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 17))}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-slate-900 font-semibold"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Check Date & Memo Line</label>
              <div className="flex gap-2">
                <select
                  value={dateDisplayMode}
                  onChange={(e) => setDateDisplayMode(e.target.value as 'blank' | 'current')}
                  className="px-2 py-1.5 border border-slate-300 rounded-md text-slate-900 font-medium bg-white"
                >
                  <option value="blank">Undated (Blank)</option>
                  <option value="current">Stamped Date</option>
                </select>
                <input
                  type="text"
                  value={memoText}
                  onChange={(e) => setMemoText(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-md text-slate-900 font-medium"
                />
              </div>
            </div>

            <div className="md:col-span-3 flex justify-end pt-1">
              <button
                onClick={handleResetDefaults}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to Account Defaults
              </button>
            </div>
          </div>
        )}

        {exportError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 rounded-lg text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}
      </div>

      {/* Physical Letter Sheet Preview / Print Target */}
      <div className="voided-check-sheet bg-white border border-slate-300 shadow-lg rounded-sm p-6 md:p-10 mx-auto max-w-[880px] print:border-none print:shadow-none print:rounded-none print:p-0 print:max-w-none print:w-full">
        {/* Authentic 8.5" x 3.5" KeyBank Original Business Voided Check */}
        <div
          className="relative w-full overflow-hidden border-[2.5px] select-none print:border-[2px]"
          style={{
            borderColor: palette.borderOuter,
            backgroundColor: '#FFFFFF',
            fontFamily: 'Arial, Helvetica, sans-serif',
          }}
        >
          {/* Upper Security Stock Area (Above MICR Clear Zone) */}
          <div
            className="relative px-6 pt-5 pb-4 md:px-8 md:pt-6 md:pb-5"
            style={{
              background: `linear-gradient(180deg, ${palette.paperBgTop} 0%, ${palette.paperBgBottom} 100%)`,
              borderBottom: `1px solid ${palette.borderInner}`,
            }}
          >
            {/* Inner Engraved Security Rule */}
            <div
              className="pointer-events-none absolute inset-[5px] border"
              style={{ borderColor: palette.borderInner }}
            />

            {/* Guilloche Micro-Wave SVG Safety Pattern */}
            <svg
              className="pointer-events-none absolute inset-0 w-full h-full opacity-80"
              viewBox="0 0 850 300"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id="keybank-guilloche-wave"
                  width="120"
                  height="24"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M0 12 Q 30 2, 60 12 T 120 12"
                    fill="none"
                    stroke={palette.waveStroke}
                    strokeWidth="0.9"
                  />
                  <path
                    d="M0 24 Q 30 14, 60 24 T 120 24"
                    fill="none"
                    stroke={palette.waveStroke}
                    strokeWidth="0.8"
                  />
                </pattern>
                <pattern
                  id="keybank-void-pantograph"
                  width="130"
                  height="55"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(-14)"
                >
                  <text
                    x="14"
                    y="32"
                    fill="rgba(71, 85, 105, 0.055)"
                    fontSize="16"
                    fontWeight="800"
                    fontFamily="Arial, Helvetica, sans-serif"
                    letterSpacing="4"
                  >
                    VOID
                  </text>
                </pattern>
              </defs>
              <rect width="850" height="300" fill="url(#keybank-guilloche-wave)" />
              <rect width="850" height="300" fill="url(#keybank-void-pantograph)" />
            </svg>

            {/* Center Crisp Authentic Crimson VOID Security Overprint */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
              <div
                className="px-8 py-1.5 border-[4px] tracking-[0.22em] font-black text-4xl md:text-5xl uppercase -rotate-[10deg]"
                style={{
                  color: 'rgba(196, 18, 48, 0.34)',
                  borderColor: 'rgba(196, 18, 48, 0.36)',
                  fontFamily: 'Arial, Helvetica, sans-serif',
                }}
              >
                VOID
              </div>
            </div>

            {/* Foreground Check Content */}
            <div className="relative z-20 space-y-4 md:space-y-5">
              {/* Row 1: Business Address (Left) · KeyBank Branding (Center) · Check # & Fractional ABA (Right) */}
              <div className="grid grid-cols-12 items-start gap-2">
                <div className="col-span-5 pr-2">
                  <div
                    className="text-[12px] md:text-[13.5px] font-extrabold tracking-tight uppercase leading-tight"
                    style={{ color: palette.inkPrimary }}
                  >
                    {holderName}
                  </div>
                  <div
                    className="text-[10px] md:text-[10.5px] font-semibold uppercase leading-snug mt-0.5"
                    style={{ color: palette.inkMuted }}
                  >
                    <div>
                      {streetAddress}
                      {suiteAddress ? ` ${suiteAddress}` : ''}
                    </div>
                    <div>{cityStateZip}</div>
                  </div>
                </div>

                <div className="col-span-4 flex flex-col items-start justify-start pt-0.5">
                  {showKeyBankBranding ? (
                    <div className="flex flex-col items-start">
                      <img
                        src="/assets/aistudio/KEY_logo_3ce01a09.jpg"
                        alt="KeyBank Logo"
                        className="h-7 md:h-8 w-auto object-contain mix-blend-multiply"
                      />
                      <div
                        className="text-[9px] font-bold tracking-wide uppercase mt-1 leading-none"
                        style={{ color: palette.inkMuted }}
                      >
                        KeyBank National Association
                      </div>
                      <div
                        className="text-[8.5px] font-medium leading-tight mt-0.5"
                        style={{ color: palette.inkMuted }}
                      >
                        {baseCompany.accountProductName}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div
                        className="text-sm font-extrabold tracking-[0.22em] uppercase"
                        style={{ color: palette.inkPrimary }}
                      >
                        MERCURY
                      </div>
                      <div
                        className="text-[8.5px] font-semibold leading-tight mt-0.5"
                        style={{ color: palette.inkMuted }}
                      >
                        Choice Financial Group, Member FDIC
                      </div>
                    </div>
                  )}
                </div>

                <div className="col-span-3 text-right">
                  <div
                    className="text-base md:text-lg font-bold font-mono tracking-wider leading-none"
                    style={{ color: palette.inkPrimary }}
                  >
                    {displayCheckNo}
                  </div>
                  <div
                    className="text-[9.5px] font-semibold mt-1 tracking-tight"
                    style={{ color: palette.inkMuted }}
                  >
                    {fractionalRouting}
                  </div>
                </div>
              </div>

              {/* Row 2: DATE field right-aligned */}
              <div className="flex justify-end items-end">
                <div className="flex items-end gap-2 w-48 md:w-56">
                  <span
                    className="text-[9.5px] font-bold tracking-wider uppercase pb-0.5"
                    style={{ color: palette.inkMuted }}
                  >
                    DATE
                  </span>
                  <div
                    className="flex-1 border-b-[1.5px] text-center pb-0.5 text-[11px] font-mono font-bold min-h-[18px]"
                    style={{
                      borderColor: palette.accentLine,
                      color: palette.inkPrimary,
                    }}
                  >
                    {dateDisplayMode === 'current' ? formattedToday : ''}
                  </div>
                </div>
              </div>

              {/* Row 3: PAY TO THE ORDER OF + $ Amount Box */}
              <div className="flex items-end gap-3">
                <div
                  className="text-[8.5px] md:text-[9px] font-extrabold leading-[1.15] uppercase shrink-0 pb-0.5"
                  style={{ color: palette.inkPrimary }}
                >
                  <div>PAY TO THE</div>
                  <div>ORDER OF</div>
                </div>

                <div
                  className="flex-1 border-b-[1.5px] pb-0.5 px-2 font-mono text-xs md:text-sm font-extrabold tracking-wider"
                  style={{
                    borderColor: palette.accentLine,
                    color: palette.accentStamp,
                  }}
                >
                  *** VOID — NON-NEGOTIABLE ***
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className="text-base md:text-lg font-extrabold"
                    style={{ color: palette.inkPrimary }}
                  >
                    $
                  </span>
                  <div
                    className="w-28 md:w-36 h-8 bg-white border-[1.5px] flex items-center justify-center font-mono text-xs md:text-sm font-extrabold tracking-wider"
                    style={{
                      borderColor: palette.accentLine,
                      color: palette.accentStamp,
                    }}
                  >
                    ** VOID **
                  </div>
                </div>
              </div>

              {/* Row 4: Legal Amount Line + DOLLARS + Padlock Security Badge */}
              <div className="flex items-end gap-2.5">
                <div
                  className="flex-1 border-b-[1.5px] pb-0.5 px-2 font-mono text-[11px] md:text-xs font-extrabold tracking-wide"
                  style={{
                    borderColor: palette.accentLine,
                    color: palette.accentStamp,
                  }}
                >
                  *** VOID — DO NOT CASH OR NEGOTIATE ***
                </div>
                <span
                  className="text-[10px] md:text-[11px] font-extrabold tracking-wide uppercase pb-0.5 shrink-0"
                  style={{ color: palette.inkPrimary }}
                >
                  DOLLARS
                </span>
                <div className="hidden sm:flex items-center gap-1 shrink-0 pb-0.5 pl-1">
                  <Lock className="w-3.5 h-3.5" style={{ color: palette.inkMuted }} />
                  <div
                    className="text-[7px] font-semibold leading-[1.1] uppercase"
                    style={{ color: palette.inkMuted }}
                  >
                    <div>Security Features</div>
                    <div>Included. Details on Back.</div>
                  </div>
                </div>
              </div>

              {/* Row 5: Issuing Bank Info */}
              <div className="pt-1">
                <div
                  className="text-[10px] md:text-[10.5px] font-extrabold uppercase tracking-wide"
                  style={{ color: palette.inkPrimary }}
                >
                  {showKeyBankBranding
                    ? 'KEYBANK NATIONAL ASSOCIATION'
                    : 'CHOICE FINANCIAL GROUP · MEMBER FDIC'}
                </div>
                <div
                  className="text-[8.5px] font-medium"
                  style={{ color: palette.inkMuted }}
                >
                  {showKeyBankBranding
                    ? '127 Public Square, Cleveland, OH 44114 · Commercial Banking & Treasury Services'
                    : '4501 23rd Ave S, Fargo, ND 58104 · Commercial Banking Services'}
                </div>
              </div>

              {/* Row 6: MEMO + MP Signature Line */}
              <div className="grid grid-cols-12 items-end gap-4 pt-2">
                <div className="col-span-6 flex items-end gap-2">
                  <span
                    className="text-[9px] font-bold uppercase tracking-wider shrink-0 pb-0.5"
                    style={{ color: palette.inkMuted }}
                  >
                    MEMO
                  </span>
                  <div
                    className="flex-1 border-b-[1.5px] pb-0.5 px-1 text-[10px] font-semibold uppercase truncate"
                    style={{
                      borderColor: palette.accentLine,
                      color: palette.inkPrimary,
                    }}
                  >
                    {memoText}
                  </div>
                </div>

                <div className="col-span-6 flex flex-col items-end">
                  <div className="w-full flex items-end gap-1.5">
                    <span
                      className="text-[8px] font-extrabold tracking-tight pb-0.5 shrink-0"
                      style={{ color: palette.inkMuted }}
                    >
                      MP
                    </span>
                    <div
                      className="flex-1 border-b-[1.5px] pb-0.5 text-center font-mono text-[11px] font-extrabold tracking-wider"
                      style={{
                        borderColor: palette.accentLine,
                        color: palette.accentStamp,
                      }}
                    >
                      VOID — NON-NEGOTIABLE
                    </div>
                  </div>
                  <div
                    className="w-full text-center text-[8px] font-bold tracking-widest uppercase mt-1"
                    style={{ color: palette.inkMuted }}
                  >
                    AUTHORIZED SIGNATURE
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 0.625" MICR E-13B Clear Zone (Pure White Magnetic Ink Encoding Band) */}
          <div className="bg-white px-6 md:px-10 py-3 flex items-center justify-start overflow-x-auto">
            <div
              className="flex items-baseline gap-6 md:gap-8 font-mono text-[18px] md:text-[21px] font-bold tracking-[0.14em] whitespace-nowrap"
              style={{ color: '#090D16' }}
              aria-label={`MICR Line: Check ${paddedCheckNo}, Routing ${cleanRouting}, Account ${cleanAccount}`}
            >
              <span className="inline-flex items-baseline gap-1">
                <MicrSymbolSvg type="onus" />
                <span>{paddedCheckNo}</span>
                <MicrSymbolSvg type="onus" />
              </span>

              <span className="inline-flex items-baseline gap-1.5">
                <MicrSymbolSvg type="transit" />
                <span>{cleanRouting}</span>
                <MicrSymbolSvg type="transit" />
              </span>

              <span className="inline-flex items-baseline gap-1">
                <span>{cleanAccount}</span>
                <MicrSymbolSvg type="onus" />
              </span>
            </div>
          </div>
        </div>

        {/* Perforated Cut Line + Business ACH & Direct Deposit Verification Voucher */}
        {includeStub && (
          <div className="mt-7 space-y-5">
            <div className="flex items-center gap-3 text-slate-400">
              <Scissors className="w-3.5 h-3.5 shrink-0" />
              <div className="flex-1 border-t border-dashed border-slate-400" />
              <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-slate-500 whitespace-nowrap">
                Perforated Voucher · Retain For Direct Deposit & ACH Setup
              </span>
              <div className="flex-1 border-t border-dashed border-slate-400" />
            </div>

            <div className="border border-slate-300 bg-slate-50/70 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-300 pb-2.5">
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                    Business Checking Account Verification & ACH Routing Record
                  </h2>
                  <p className="text-[10.5px] text-slate-600 mt-0.5">
                    Official commercial bank verification voucher for payroll providers, merchant processors, and electronic vendor disbursements.
                  </p>
                </div>
                <div className="text-right font-mono text-[10.5px] font-bold text-slate-800 whitespace-nowrap">
                  CHECK SERIAL #{paddedCheckNo}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                <div className="flex justify-between border-b border-slate-200 pb-1.5 gap-3">
                  <span className="text-slate-600 font-medium">Account Legal Holder</span>
                  <span className="font-bold text-slate-900 text-right uppercase">{holderName}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1.5 gap-3">
                  <span className="text-slate-600 font-medium">Depository Institution</span>
                  <span className="font-bold text-slate-900 text-right">{baseCompany.bank}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1.5 gap-3">
                  <span className="text-slate-600 font-medium">ABA Routing / Transit Number</span>
                  <span className="font-mono font-bold text-slate-900 text-right">
                    {cleanRouting} ({fractionalRouting})
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1.5 gap-3">
                  <span className="text-slate-600 font-medium">Business Checking Account #</span>
                  <span className="font-mono font-bold text-slate-900 text-right">{cleanAccount}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1.5 gap-3">
                  <span className="text-slate-600 font-medium">Account Classification</span>
                  <span className="font-bold text-slate-900 text-right">{baseCompany.accountProductName}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1.5 gap-3">
                  <span className="text-slate-600 font-medium">Federal EIN · Signatory</span>
                  <span className="font-mono font-bold text-slate-900 text-right">
                    {baseCompany.ein} · {baseCompany.managingMember}
                  </span>
                </div>
                <div className="md:col-span-2 flex justify-between border-b border-slate-200 pb-1.5 gap-3">
                  <span className="text-slate-600 font-medium">Registered Business Address</span>
                  <span className="font-bold text-slate-900 text-right uppercase">
                    {streetAddress}
                    {suiteAddress ? ` ${suiteAddress}` : ''}, {cityStateZip}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-[10px] text-slate-600 leading-relaxed">
                <div className="bg-white border border-slate-200 p-3">
                  <div className="font-bold text-slate-900 uppercase mb-1">
                    KeyBank Security Features Included
                  </div>
                  <p>
                    Micro-print signature border (<span className="font-mono font-bold">MP</span>), simulated watermark pantograph background with repeating VOID security screening, padlock certification icon, and magnetic E-13B MICR encoding band for automated optical validation.
                  </p>
                </div>
                <div className="bg-white border border-slate-200 p-3">
                  <div className="font-bold text-slate-900 uppercase mb-1">
                    Electronic Funds & ACH Authorization Notice
                  </div>
                  <p>
                    This document is stamped <strong>VOID — NON-NEGOTIABLE</strong> and carries zero cash value. Provide the routing and account numbers above alongside a copy of this sheet to authorize direct deposits, marketplace settlements, or ACH debits/credits.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
