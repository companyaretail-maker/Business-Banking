import { CompanyProfile, AccountInfo, StatementSummary, Transaction } from '../data/types';

export interface StatementVerificationInfo {
  verId: string;
  shaFnv: string;
  barcodeValue: string;
  yyyymm: string;
  cycleSummary: string;
  depositCount: number;
  withdrawalCount: number;
  beginningBalance: number;
  totalDeposits: number;
  totalWithdrawals: number;
  endingBalance: number;
}

export interface BarcodeBar {
  x: number;
  width: number;
}

export interface GeneratedBarcode {
  value: string;
  bars: BarcodeBar[];
  totalWidth: number;
}

// ISO/IEC 15417 Code 128 patterns (indices 0..106)
// Every pattern 0..105 sums to 11 modules; Stop (106) sums to 13 modules.
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

const MONTH_NAME_MAP: Record<string, string> = {
  january: '01',
  february: '02',
  febuary: '02',
  march: '03',
  april: '04',
  may: '05',
  june: '06',
  july: '07',
  august: '08',
  september: '09',
  october: '10',
  november: '11',
  december: '12',
};

function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function resolveYYYYMM(stmt: StatementSummary, transactions: Transaction[]): string {
  const monthText = String(stmt.month || stmt.period || '').toLowerCase();
  const yearMatch = monthText.match(/\b(20\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : '2026';
  for (const [name, num] of Object.entries(MONTH_NAME_MAP)) {
    if (monthText.includes(name)) {
      return `${year}${num}`;
    }
  }
  if (transactions.length > 0 && /^\d{4}-\d{2}/.test(transactions[0].date)) {
    return transactions[0].date.slice(0, 7).replace('-', '');
  }
  return `${year}12`;
}

export function computeStatementVerification(
  stmt: StatementSummary,
  company: Pick<CompanyProfile | AccountInfo, 'accountNumber' | 'routingNumber' | 'holder'>,
  transactions: Transaction[]
): StatementVerificationInfo {
  const yyyymm = resolveYYYYMM(stmt, transactions);
  const canonical = [
    stmt.statementId,
    company.accountNumber,
    company.routingNumber,
    stmt.period,
    stmt.beginningBalance.toFixed(2),
    stmt.totalDeposits.toFixed(2),
    stmt.totalWithdrawals.toFixed(2),
    stmt.endingBalance.toFixed(2),
    String(transactions.length),
  ].join('|');

  const shaFnv = fnv1a32(canonical).toString(16).toUpperCase().padStart(8, '0');
  const verId = `VER-${yyyymm}-${shaFnv.slice(0, 6)}`;
  const barcodeValue = verId;

  const depositCount = stmt.depositCount ?? transactions.filter((t) => t.type === 'deposit').length;
  const withdrawalCount = stmt.withdrawalCount ?? transactions.filter((t) => t.type === 'withdrawal').length;

  return {
    verId,
    shaFnv,
    barcodeValue,
    yyyymm,
    cycleSummary: stmt.period,
    depositCount,
    withdrawalCount,
    beginningBalance: stmt.beginningBalance,
    totalDeposits: stmt.totalDeposits,
    totalWithdrawals: stmt.totalWithdrawals,
    endingBalance: stmt.endingBalance,
  };
}

/**
 * Generates a scannable Code 128B barcode layout in module units.
 */
export function generateCode128Barcode(rawValue: string): GeneratedBarcode {
  const sanitized = (rawValue || 'VER-202601-000000')
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126 ? ch : '-';
    })
    .join('');

  const values: number[] = [104]; // Start Code B
  let checksum = 104;

  for (let i = 0; i < sanitized.length; i++) {
    const val = sanitized.charCodeAt(i) - 32;
    values.push(val);
    checksum += val * (i + 1);
  }

  values.push(checksum % 103);
  values.push(106); // Stop pattern

  const quietZone = 8;
  let cursor = quietZone;
  const bars: BarcodeBar[] = [];

  for (const val of values) {
    const pattern = CODE128_PATTERNS[val] || CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i++) {
      const width = Number(pattern[i]);
      const isBar = i % 2 === 0;
      if (isBar) {
        bars.push({ x: cursor, width });
      }
      cursor += width;
    }
  }

  const totalWidth = cursor + quietZone;
  return {
    value: sanitized,
    bars,
    totalWidth,
  };
}

/**
 * Renders a crisp monochrome PNG byte array for embedding inside Word (.docx) files.
 */
export function renderBarcodePngBytes(
  value: string,
  targetWidthPx: number = 440,
  targetHeightPx: number = 84
): Uint8Array | null {
  if (typeof document === 'undefined') return null;

  const { bars, totalWidth } = generateCode128Barcode(value);
  const canvas = document.createElement('canvas');
  canvas.width = targetWidthPx;
  canvas.height = targetHeightPx;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidthPx, targetHeightPx);

  const barAreaHeight = Math.max(36, targetHeightPx - 20);
  const scaleX = targetWidthPx / totalWidth;

  ctx.fillStyle = '#000000';
  for (const bar of bars) {
    const x = Math.round(bar.x * scaleX);
    const w = Math.max(1, Math.round((bar.x + bar.width) * scaleX) - x);
    ctx.fillRect(x, 4, w, barAreaHeight);
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(value, targetWidthPx / 2, targetHeightPx - 2);

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1];
  if (!base64) return null;

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
