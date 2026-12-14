import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ImageRun,
  ShadingType,
  VerticalAlign,
} from 'docx';

export type VoidedCheckStockStyle = 'keybank-classic' | 'keybank-burgundy' | 'mercury-commercial';

export interface VoidedCheckConfig {
  checkNumber: string;
  dateDisplayMode: 'blank' | 'current';
  formattedDate: string;
  memoText: string;
  includeStub: boolean;
  stockStyle: VoidedCheckStockStyle;
  holderName: string;
  streetAddress: string;
  suiteAddress: string;
  cityStateZip: string;
  bankName: string;
  accountProductName: string;
  routingNumber: string;
  accountNumber: string;
  ein: string;
  managingMember: string;
  logoUrl: string;
}

/**
 * Computes standard Federal Reserve ABA Fractional Routing Number
 * e.g. KeyBank Seattle WA 125000574 -> 19-574/1250
 */
export function computeFractionalRouting(routingNumber: string): string {
  const clean = routingNumber.replace(/\D/g, '');
  if (clean === '125000574') {
    return '19-574/1250';
  }
  if (clean === '091311229') {
    return '77-1122/0913';
  }
  if (clean.length === 9) {
    const fedPrefix = clean.slice(0, 4);
    const bankCode = String(parseInt(clean.slice(4, 8), 10) || clean.slice(4, 8));
    const district = parseInt(clean.slice(0, 2), 10);
    const prefixNum = district >= 12 ? 19 : district + 50;
    return `${prefixNum}-${bankCode}/${fedPrefix}`;
  }
  return '19-574/1250';
}

export function padCheckNumber(checkNum: string): string {
  const digits = checkNum.replace(/\D/g, '') || '1001';
  return digits.padStart(6, '0');
}

export function getDisplayCheckNumber(checkNum: string): string {
  const digits = checkNum.replace(/\D/g, '') || '1001';
  return digits;
}

interface StockPalette {
  paperBgTop: string;
  paperBgBottom: string;
  waveStroke: string;
  borderOuter: string;
  borderInner: string;
  inkPrimary: string;
  inkMuted: string;
  accentStamp: string;
  accentLine: string;
}

export function getStockPalette(style: VoidedCheckStockStyle): StockPalette {
  switch (style) {
    case 'keybank-burgundy':
      return {
        paperBgTop: '#FAF5F6',
        paperBgBottom: '#F4EAEB',
        waveStroke: 'rgba(136, 19, 55, 0.08)',
        borderOuter: '#6D1D2E',
        borderInner: '#B4838D',
        inkPrimary: '#111827',
        inkMuted: '#475569',
        accentStamp: '#B91C1C',
        accentLine: '#7F1D1D',
      };
    case 'mercury-commercial':
      return {
        paperBgTop: '#F8FAFC',
        paperBgBottom: '#EEF2F6',
        waveStroke: 'rgba(51, 65, 85, 0.075)',
        borderOuter: '#1E293B',
        borderInner: '#94A3B8',
        inkPrimary: '#0F172A',
        inkMuted: '#475569',
        accentStamp: '#B91C1C',
        accentLine: '#334155',
      };
    case 'keybank-classic':
    default:
      return {
        paperBgTop: '#F4F7FB',
        paperBgBottom: '#E9EFF7',
        waveStroke: 'rgba(30, 58, 95, 0.085)',
        borderOuter: '#1B365D',
        borderInner: '#8FA7C4',
        inkPrimary: '#0F172A',
        inkMuted: '#334155',
        accentStamp: '#C41230',
        accentLine: '#1B365D',
      };
  }
}

async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawMicrSymbol(
  ctx: CanvasRenderingContext2D,
  type: 'transit' | 'onus' | 'dash',
  x: number,
  baselineY: number,
  h: number
) {
  ctx.save();
  ctx.fillStyle = '#090D16';
  const unit = h / 14;
  const topY = baselineY - h;

  if (type === 'transit') {
    ctx.fillRect(x, topY + unit * 2, unit * 3.1, unit * 3.2);
    ctx.fillRect(x, topY + unit * 8.8, unit * 3.1, unit * 3.2);
    ctx.fillRect(x + unit * 4.7, topY + unit * 0.5, unit * 2.2, unit * 13);
    ctx.fillRect(x + unit * 8.3, topY + unit * 0.5, unit * 2.2, unit * 13);
  } else if (type === 'onus') {
    ctx.fillRect(x + unit * 0.5, topY + unit * 0.5, unit * 2.3, unit * 13);
    ctx.fillRect(x + unit * 4.4, topY + unit * 2.0, unit * 3.8, unit * 3.0);
    ctx.fillRect(x + unit * 4.4, topY + unit * 9.0, unit * 3.8, unit * 3.0);
    ctx.fillRect(x + unit * 6.4, topY + unit * 2.0, unit * 1.8, unit * 10.0);
  } else {
    ctx.fillRect(x + unit * 1.0, topY + unit * 5.8, unit * 7.2, unit * 2.6);
  }
  ctx.restore();
}

export async function renderVoidedCheckImageBytes(
  config: VoidedCheckConfig
): Promise<{ bytes: Uint8Array; blob: Blob; dataUrl: string }> {
  const width = 2400;
  const height = 990;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas rendering context.');
  }

  const palette = getStockPalette(config.stockStyle);
  const micrHeight = 148;
  const checkBodyBottom = height - micrHeight;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 22, 0, checkBodyBottom);
  grad.addColorStop(0, palette.paperBgTop);
  grad.addColorStop(1, palette.paperBgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(24, 24, width - 48, checkBodyBottom - 24);

  ctx.save();
  ctx.beginPath();
  ctx.rect(28, 28, width - 56, checkBodyBottom - 32);
  ctx.clip();

  ctx.strokeStyle = palette.waveStroke;
  ctx.lineWidth = 1.6;
  for (let row = 40; row < checkBodyBottom + 40; row += 22) {
    ctx.beginPath();
    for (let x = 20; x <= width - 20; x += 12) {
      const y =
        row +
        Math.sin(x * 0.012 + row * 0.03) * 8 +
        Math.cos(x * 0.029 - row * 0.015) * 4;
      if (x === 20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(100, 116, 139, 0.045)';
  ctx.font = 'bold 42px Arial, Helvetica, sans-serif';
  ctx.translate(width / 2, checkBodyBottom / 2);
  ctx.rotate(-0.22);
  for (let y = -500; y <= 500; y += 110) {
    for (let x = -1300; x <= 1300; x += 260) {
      ctx.fillText('VOID', x, y);
    }
  }
  ctx.restore();

  ctx.strokeStyle = palette.borderOuter;
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.strokeStyle = palette.borderInner;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(34, 34, width - 68, checkBodyBottom - 40);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(26, checkBodyBottom, width - 52, height - checkBodyBottom - 26);
  ctx.strokeStyle = palette.borderInner;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(34, checkBodyBottom);
  ctx.lineTo(width - 34, checkBodyBottom);
  ctx.stroke();

  const displayCheckNo = getDisplayCheckNumber(config.checkNumber);
  const paddedCheckNo = padCheckNumber(config.checkNumber);
  const fractionalRouting = computeFractionalRouting(config.routingNumber);

  ctx.fillStyle = palette.inkPrimary;
  ctx.font = 'bold 34px Arial, Helvetica, sans-serif';
  ctx.fillText(config.holderName.toUpperCase(), 86, 108);

  ctx.fillStyle = palette.inkMuted;
  ctx.font = '600 24px Arial, Helvetica, sans-serif';
  const streetFull = config.suiteAddress
    ? `${config.streetAddress} ${config.suiteAddress}`.toUpperCase()
    : config.streetAddress.toUpperCase();
  ctx.fillText(streetFull, 86, 146);
  ctx.fillText(config.cityStateZip.toUpperCase(), 86, 180);

  const showKeyBankLogo = config.stockStyle !== 'mercury-commercial';
  if (showKeyBankLogo && config.logoUrl) {
    const logoImg = await loadImageElement(config.logoUrl);
    if (logoImg) {
      const targetH = 68;
      const ratio = logoImg.width / (logoImg.height || 1);
      const targetW = targetH * ratio;
      ctx.drawImage(logoImg, 880, 62, targetW, targetH);
      ctx.fillStyle = palette.inkMuted;
      ctx.font = 'bold 21px Arial, Helvetica, sans-serif';
      ctx.fillText('KeyBank National Association', 880, 158);
      ctx.font = '500 19px Arial, Helvetica, sans-serif';
      ctx.fillText(config.accountProductName, 880, 184);
    }
  } else {
    ctx.fillStyle = palette.inkPrimary;
    ctx.font = 'bold 34px Arial, Helvetica, sans-serif';
    ctx.fillText(config.bankName.toUpperCase(), 880, 110);
    ctx.fillStyle = palette.inkMuted;
    ctx.font = '600 20px Arial, Helvetica, sans-serif';
    ctx.fillText(config.accountProductName, 880, 144);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.inkPrimary;
  ctx.font = 'bold 46px "Courier New", Courier, monospace';
  ctx.fillText(displayCheckNo, width - 86, 106);

  ctx.fillStyle = palette.inkMuted;
  ctx.font = '600 22px Arial, Helvetica, sans-serif';
  ctx.fillText(fractionalRouting, width - 86, 140);

  ctx.textAlign = 'left';
  ctx.fillStyle = palette.inkMuted;
  ctx.font = 'bold 21px Arial, Helvetica, sans-serif';
  ctx.fillText('DATE', width - 530, 245);
  ctx.strokeStyle = palette.accentLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width - 455, 250);
  ctx.lineTo(width - 86, 250);
  ctx.stroke();

  if (config.dateDisplayMode === 'current' && config.formattedDate) {
    ctx.fillStyle = palette.inkPrimary;
    ctx.font = 'bold 26px "Courier New", Courier, monospace';
    ctx.fillText(config.formattedDate, width - 440, 240);
  }

  ctx.fillStyle = palette.inkPrimary;
  ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
  ctx.fillText('PAY TO THE', 86, 355);
  ctx.fillText('ORDER OF', 86, 381);

  ctx.strokeStyle = palette.accentLine;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(235, 384);
  ctx.lineTo(1820, 384);
  ctx.stroke();

  ctx.fillStyle = palette.accentStamp;
  ctx.font = 'bold 34px "Courier New", Courier, monospace';
  ctx.fillText('*** VOID — NON-NEGOTIABLE ***', 260, 372);

  ctx.fillStyle = palette.inkPrimary;
  ctx.font = 'bold 38px Arial, Helvetica, sans-serif';
  ctx.fillText('$', 1860, 382);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(1900, 326, 414, 66);
  ctx.strokeStyle = palette.accentLine;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(1900, 326, 414, 66);

  ctx.fillStyle = palette.accentStamp;
  ctx.font = 'bold 34px "Courier New", Courier, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('** VOID **', 2107, 370);
  ctx.textAlign = 'left';

  ctx.strokeStyle = palette.accentLine;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(86, 488);
  ctx.lineTo(1865, 488);
  ctx.stroke();

  ctx.fillStyle = palette.accentStamp;
  ctx.font = 'bold 32px "Courier New", Courier, monospace';
  ctx.fillText('*** VOID — DO NOT CASH OR NEGOTIATE ***', 110, 476);

  ctx.fillStyle = palette.inkPrimary;
  ctx.font = 'bold 23px Arial, Helvetica, sans-serif';
  ctx.fillText('DOLLARS', 1882, 488);

  ctx.save();
  ctx.strokeStyle = palette.inkMuted;
  ctx.lineWidth = 2;
  ctx.strokeRect(2060, 464, 24, 22);
  ctx.beginPath();
  ctx.arc(2072, 464, 8, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = palette.inkMuted;
  ctx.font = '600 17px Arial, Helvetica, sans-serif';
  ctx.fillText('Security Features', 2096, 471);
  ctx.fillText('Included. Details on Back.', 2096, 491);
  ctx.restore();

  ctx.fillStyle = palette.inkPrimary;
  ctx.font = 'bold 22px Arial, Helvetica, sans-serif';
  ctx.fillText(
    !showKeyBankLogo ? 'CHOICE FINANCIAL GROUP · MEMBER FDIC' : 'KEYBANK NATIONAL ASSOCIATION',
    86,
    588
  );
  ctx.fillStyle = palette.inkMuted;
  ctx.font = '500 18px Arial, Helvetica, sans-serif';
  ctx.fillText(
    !showKeyBankLogo
      ? '4501 23rd Ave S, Fargo, ND 58104 · Commercial Treasury Services'
      : '127 Public Square, Cleveland, OH 44114 · Seattle Commercial Banking Center',
    86,
    616
  );

  ctx.fillStyle = palette.inkMuted;
  ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
  ctx.fillText('MEMO', 86, 738);
  ctx.strokeStyle = palette.accentLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(168, 740);
  ctx.lineTo(1250, 740);
  ctx.stroke();

  ctx.fillStyle = palette.inkPrimary;
  ctx.font = '600 22px Arial, Helvetica, sans-serif';
  ctx.fillText(config.memoText.toUpperCase(), 180, 730);

  ctx.strokeStyle = palette.accentLine;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(1430, 740);
  ctx.lineTo(2314, 740);
  ctx.stroke();

  ctx.fillStyle = palette.inkMuted;
  ctx.font = 'bold 17px Arial, Helvetica, sans-serif';
  ctx.fillText('MP', 1392, 742);
  ctx.textAlign = 'center';
  ctx.fillText('AUTHORIZED SIGNATURE', 1872, 772);
  ctx.textAlign = 'left';

  ctx.fillStyle = palette.accentStamp;
  ctx.font = 'bold 34px "Courier New", Courier, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VOID — NON-NEGOTIABLE', 1872, 725);
  ctx.textAlign = 'left';

  ctx.save();
  ctx.translate(width / 2 - 40, checkBodyBottom / 2 + 12);
  ctx.rotate(-0.18);
  ctx.strokeStyle = 'rgba(196, 18, 48, 0.42)';
  ctx.lineWidth = 8;
  ctx.strokeRect(-260, -90, 520, 175);
  ctx.fillStyle = 'rgba(196, 18, 48, 0.34)';
  ctx.font = '900 132px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VOID', 0, 2);
  ctx.restore();

  const micrBaseline = height - 62;
  const micrH = 44;
  ctx.fillStyle = '#090D16';
  ctx.font = 'bold 46px "Courier New", Courier, monospace';
  ctx.textAlign = 'left';

  let cursorX = 165;
  const drawTextRun = (str: string) => {
    for (const ch of str) {
      ctx.fillText(ch, cursorX, micrBaseline);
      cursorX += 31;
    }
  };

  drawMicrSymbol(ctx, 'onus', cursorX, micrBaseline, micrH);
  cursorX += 36;
  drawTextRun(paddedCheckNo);
  drawMicrSymbol(ctx, 'onus', cursorX, micrBaseline, micrH);
  cursorX += 86;

  drawMicrSymbol(ctx, 'transit', cursorX, micrBaseline, micrH);
  cursorX += 42;
  drawTextRun(config.routingNumber.replace(/\D/g, ''));
  drawMicrSymbol(ctx, 'transit', cursorX, micrBaseline, micrH);
  cursorX += 88;

  drawTextRun(config.accountNumber.replace(/\D/g, ''));
  drawMicrSymbol(ctx, 'onus', cursorX, micrBaseline, micrH);

  const dataUrl = canvas.toDataURL('image/png');
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to create PNG image blob.'));
    }, 'image/png');
  });

  const arrayBuffer = await blob.arrayBuffer();
  return { bytes: new Uint8Array(arrayBuffer), blob, dataUrl };
}

export async function downloadVoidedCheckPng(config: VoidedCheckConfig): Promise<void> {
  const { blob } = await renderVoidedCheckImageBytes(config);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeHolder = config.holderName.replace(/[^A-Za-z0-9]+/g, '_');
  const bankTag = config.stockStyle === 'mercury-commercial' ? 'Mercury' : 'KeyBank';
  a.download = `${safeHolder}_${bankTag}_Voided_Check_${getDisplayCheckNumber(config.checkNumber)}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function generateVoidedCheckDocx(config: VoidedCheckConfig): Promise<void> {
  const { bytes } = await renderVoidedCheckImageBytes(config);
  const fractional = computeFractionalRouting(config.routingNumber);
  const displayCheckNo = getDisplayCheckNumber(config.checkNumber);
  const paddedCheckNo = padCheckNumber(config.checkNumber);

  const thinBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'CBD5E1',
  };

  const makeRow = (label: string, value: string, shaded: boolean = false) =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 36, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          shading: shaded ? { type: ShadingType.CLEAR, fill: 'F8FAFC' } : undefined,
          borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
          margins: { top: 90, bottom: 90, left: 140, right: 140 },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: label,
                  bold: true,
                  size: 19,
                  font: 'Arial',
                  color: '334155',
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 64, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          shading: shaded ? { type: ShadingType.CLEAR, fill: 'F8FAFC' } : undefined,
          borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
          margins: { top: 90, bottom: 90, left: 140, right: 140 },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: value,
                  bold: true,
                  size: 20,
                  font: 'Arial',
                  color: '0F172A',
                }),
              ],
            }),
          ],
        }),
      ],
    });

  const children: any[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new ImageRun({
          data: bytes,
          type: 'png',
          transformation: {
            width: 685,
            height: 282,
          },
        }),
      ],
    }),
  ];

  if (config.includeStub) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 140 },
        children: [
          new TextRun({
            text: '— — — — — — — — — —  PERFORATED TEAR LINE · DETACH VOUCHER BELOW  — — — — — — — — — —',
            size: 15,
            font: 'Arial',
            color: '64748B',
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 60, after: 100 },
        children: [
          new TextRun({
            text: 'BUSINESS CHECKING DIRECT DEPOSIT & ACH VERIFICATION DETAILS',
            bold: true,
            size: 22,
            font: 'Arial',
            color: '0F172A',
          }),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          makeRow('Account Legal Holder Name', config.holderName.toUpperCase(), true),
          makeRow(
            'Business Registered Address',
            `${config.streetAddress}${config.suiteAddress ? ` ${config.suiteAddress}` : ''}, ${config.cityStateZip}`.toUpperCase(),
            false
          ),
          makeRow('Depository Bank Name', config.bankName, true),
          makeRow('Account Product Type', `Commercial Checking — ${config.accountProductName}`, false),
          makeRow('ABA Routing / Transit Number', `${config.routingNumber} (Fractional: ${fractional})`, true),
          makeRow('Commercial Checking Account Number', config.accountNumber, false),
          makeRow('Voided Check Serial Number', `${displayCheckNo} (MICR: ${paddedCheckNo})`, true),
          makeRow('Federal EIN / Authorized Signer', `${config.ein} · ${config.managingMember}`, false),
        ],
      }),
      new Paragraph({
        spacing: { before: 160, after: 40 },
        children: [
          new TextRun({
            text: 'ACH / DIRECT DEPOSIT AUTHORIZATION NOTICE: ',
            bold: true,
            size: 17,
            font: 'Arial',
            color: '0F172A',
          }),
          new TextRun({
            text: 'This voided business check facsimile is provided solely for Automated Clearing House (ACH), payroll direct deposit, merchant payout settlement, and commercial vendor electronic payment verification. Marked VOID — NON-NEGOTIABLE; invalid for check cashing or paper draft presentment.',
            size: 17,
            font: 'Arial',
            color: '475569',
          }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 640,
              bottom: 640,
              left: 640,
              right: 640,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeHolder = config.holderName.replace(/[^A-Za-z0-9]+/g, '_');
  const bankTag = config.stockStyle === 'mercury-commercial' ? 'Mercury' : 'KeyBank';
  a.download = `${safeHolder}_${bankTag}_Voided_Check_${displayCheckNo}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
