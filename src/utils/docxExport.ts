import { 
  Document, 
  Paragraph, 
  TextRun, 
  Table, 
  TableRow, 
  TableCell, 
  WidthType, 
  AlignmentType, 
  BorderStyle,
  Footer,
  ImageRun,
  PageNumber,
  Packer 
} from 'docx';
import { StatementSummary, Transaction, AccountInfo, accountInfo as defaultAccountInfo } from '../data/statementsData';
import { computeStatementVerification, renderBarcodePngBytes } from './barcodeUtils';
import { computeDailyBalanceSummary, DailyBalanceEntry } from './dailyBalanceUtils';
import { buildStatementPaginationPlan } from './statementPagination';

// Consistent Arial font and border styles matching the KeyBank print PDF layout
const FONT_ARIAL = "Arial";

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: "FFFFFF",
};

const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
};

const BORDER_BLACK_SOLID_1PT = {
  style: BorderStyle.SINGLE,
  size: 8,
  color: "000000",
};

const BORDER_BLACK_SOLID_HALF_PT = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: "000000",
};

const BORDER_SLATE_LIGHT = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: "CBD5E1",
};

const BORDER_ROW_DIVIDER = {
  style: BorderStyle.SINGLE,
  size: 2,
  color: "E2E8F0",
};

const BORDER_DOTTED = {
  style: BorderStyle.DOTTED,
  size: 4,
  color: "94A3B8",
};

// Format date to Month-Day matching KeyBank statement convention (e.g. 3-10, 10-27)
const formatDateDisplay = (dateStr: string) => {
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parseInt(parts[1], 10)}-${parts[2]}`;
  }
  return dateStr;
};

export async function generateStatementDocx(
  stmt: StatementSummary, 
  transactions: Transaction[],
  companyInfo: AccountInfo = defaultAccountInfo,
  explicitTransactions?: Transaction[]
) {
  const currentCompany = companyInfo || defaultAccountInfo;
  const isMercury = currentCompany.bank?.toLowerCase().includes('mercury') || false;
  const isNovo = currentCompany.bank?.toLowerCase().includes('novo') || false;
  const stmtTransactions = explicitTransactions !== undefined
    ? explicitTransactions
    : (transactions.filter(t => t.month === stmt.month).length > 0
        ? transactions.filter(t => t.month === stmt.month)
        : transactions);
  const additions = stmtTransactions.filter(t => t.type === 'deposit').sort((a, b) => a.date.localeCompare(b.date));
  const subtractions = stmtTransactions.filter(t => t.type === 'withdrawal').sort((a, b) => a.date.localeCompare(b.date));
  const verificationInfo = computeStatementVerification(stmt, currentCompany, stmtTransactions);
  const barcodePng = renderBarcodePngBytes(verificationInfo.barcodeValue, 440, 84);
  const dailyBalanceSummary = computeDailyBalanceSummary(stmt, stmtTransactions);
  const paginationPlan = buildStatementPaginationPlan(stmt, additions, subtractions, dailyBalanceSummary);

  // Fetch official KeyBank top-left JPEG logo only for KeyBank accounts
  let keyBankLogoBytes: Uint8Array | null = null;
  if (!isMercury && !isNovo && typeof fetch === 'function') {
    try {
      const res = await fetch('/assets/aistudio/KEY_logo_3ce01a09.jpg');
      if (res.ok) {
        keyBankLogoBytes = new Uint8Array(await res.arrayBuffer());
      }
    } catch {
      keyBankLogoBytes = null;
    }
  }

  // Reusable Page Footer with live Word PageNumber fields (always matches actual printed page 1:1)
  const createDocxFooter = () => {
    return new Footer({
      children: [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: BORDER_SLATE_LIGHT,
            bottom: NO_BORDER,
            left: NO_BORDER,
            right: NO_BORDER,
            insideHorizontal: NO_BORDER,
            insideVertical: NO_BORDER,
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: NO_BORDERS,
                  margins: { top: 60, bottom: 60, left: 0, right: 0 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({ 
                          text: `${currentCompany.accountNumber} - 04731`, 
                          size: 16, 
                          color: "475569", 
                          font: FONT_ARIAL 
                        })
                      ]
                    })
                  ]
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: NO_BORDERS,
                  margins: { top: 60, bottom: 60, left: 0, right: 0 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({ 
                          children: ["page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES, "    2007"], 
                          size: 16, 
                          color: "475569", 
                          font: FONT_ARIAL 
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    });
  };

  // Page 1 Header: Exact KeyBank Logo on Top-Left (or Mercury / Novo), Statement details on Right
  const createPage1Header = () => {
    const leftBrandingParagraphs = isNovo
      ? [
          new Paragraph({
            spacing: { before: 0, after: 20 },
            children: [
              new TextRun({
                text: "novo",
                bold: true,
                size: 34,
                color: "2B4ACB",
                font: FONT_ARIAL,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: `Middlesex Federal Savings, F.A., Member FDIC · ABA ${currentCompany.routingNumber}`,
                size: 14,
                color: "475569",
                font: FONT_ARIAL,
              }),
            ],
          }),
        ]
      : isMercury
      ? [
          new Paragraph({
            spacing: { before: 0, after: 20 },
            children: [
              new TextRun({
                text: "M E R C U R Y",
                bold: true,
                size: 28,
                color: "0F172A",
                font: FONT_ARIAL,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: `Choice Financial Group, Member FDIC · ABA ${currentCompany.routingNumber}`,
                size: 14,
                color: "475569",
                font: FONT_ARIAL,
              }),
            ],
          }),
        ]
      : keyBankLogoBytes && keyBankLogoBytes.length > 0
        ? [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new ImageRun({
                  type: "jpg",
                  data: keyBankLogoBytes,
                  transformation: {
                    width: 176,
                    height: 44,
                  },
                }),
              ],
            }),
          ]
        : [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({
                  text: "KeyBank",
                  bold: true,
                  size: 28,
                  color: "C41230",
                  font: FONT_ARIAL,
                }),
              ],
            }),
          ];

    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: NO_BORDER,
        bottom: BORDER_BLACK_SOLID_1PT,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
              // Left Column: Bank branding / Exact KeyBank Logo
              new TableCell({
                width: { size: 55, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 0, bottom: 90, left: 0, right: 0 },
                children: leftBrandingParagraphs,
              }),
            // Right Column: Statement title, Period, Account #, Live Page #
            new TableCell({
              width: { size: 45, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 0, bottom: 90, left: 0, right: 0 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 30 },
                  children: [
                    new TextRun({ 
                      text: "Business Banking Statement", 
                      bold: true, 
                      size: 24, 
                      color: "000000", 
                      font: FONT_ARIAL 
                    })
                  ]
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({ 
                      text: stmt.period, 
                      bold: true, 
                      size: 20, 
                      color: "0F172A", 
                      font: FONT_ARIAL 
                    })
                  ]
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({ 
                      text: currentCompany.accountNumber, 
                      bold: true, 
                      size: 18, 
                      color: "000000", 
                      font: FONT_ARIAL 
                    })
                  ]
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ 
                      children: ["page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], 
                      size: 16, 
                      color: "475569", 
                      font: FONT_ARIAL 
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    });
  };

  // Subsequent Pages Header (continued) with live Word PageNumber fields
  const createContinuedHeader = () => {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: NO_BORDER,
        bottom: BORDER_BLACK_SOLID_1PT,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 70, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 0, bottom: 50, left: 0, right: 0 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 15 },
                  children: [
                    new TextRun({ 
                      text: "Business Banking Statement ", 
                      bold: true, 
                      size: 22, 
                      font: FONT_ARIAL 
                    }),
                    new TextRun({ 
                      text: "(continued)", 
                      bold: true, 
                      size: 18, 
                      color: "475569", 
                      font: FONT_ARIAL 
                    })
                  ]
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ 
                      text: `${currentCompany.holder} · Primary Checking ${currentCompany.accountNumber} `, 
                      size: 16, 
                      color: "475569", 
                      font: FONT_ARIAL 
                    }),
                    new TextRun({ 
                      text: "(continued)", 
                      size: 16, 
                      color: "64748B", 
                      font: FONT_ARIAL 
                    })
                  ]
                })
              ]
            }),
            new TableCell({
              width: { size: 30, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 0, bottom: 50, left: 0, right: 0 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 15 },
                  children: [
                    new TextRun({ 
                      children: ["page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], 
                      bold: true, 
                      size: 18, 
                      font: FONT_ARIAL 
                    })
                  ]
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ 
                      text: stmt.period, 
                      bold: true, 
                      size: 16, 
                      color: "000000", 
                      font: FONT_ARIAL 
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    });
  };

  // Reusable Continued Account Subheader
  const createContinuedAccountHeader = () => {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: NO_BORDER,
        bottom: BORDER_BLACK_SOLID_HALF_PT,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 70, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 60, bottom: 60, left: 0, right: 0 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ 
                      text: `${(currentCompany.accountProductName || 'Key Business Checking').toUpperCase()} (continued)`, 
                      bold: true, 
                      size: 18, 
                      font: FONT_ARIAL 
                    })
                  ]
                })
              ]
            }),
            new TableCell({
              width: { size: 30, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 60, bottom: 60, left: 0, right: 0 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ 
                      text: `ACCT: ${currentCompany.accountNumber}`, 
                      size: 16, 
                      color: "475569", 
                      font: FONT_ARIAL 
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    });
  };

  // Page 1 Customer & Resource Center Block
  const createCustomerAndPolicyBlock = () => {
    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            children: [
              // Customer address
              new TableCell({
                width: { size: 55, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 60, bottom: 60, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: "X 159 00000 R EM T1", 
                        size: 15, 
                        color: "64748B", 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: currentCompany.holder.toUpperCase(), 
                        bold: true, 
                        size: 20, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: currentCompany.street, 
                        size: 18, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  ...(currentCompany.suite ? [
                    new Paragraph({
                      spacing: { before: 0, after: 20 },
                      children: [
                        new TextRun({ 
                          text: currentCompany.suite, 
                          size: 18, 
                          font: FONT_ARIAL 
                        })
                      ]
                    })
                  ] : []),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: currentCompany.cityStateZip, 
                        size: 18, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              }),
              // Resource Center
              new TableCell({
                width: { size: 45, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 60, bottom: 60, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: "Questions or comments?", 
                        size: 17, 
                        color: "334155", 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: isNovo
                          ? "Novo Business Support · Middlesex Federal Savings, F.A."
                          : isMercury
                            ? "Mercury Support · Choice Financial Group"
                            : "Call our Key Business Resource Center", 
                        size: 17, 
                        color: "334155", 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: currentCompany.phone, 
                        bold: true, 
                        size: 20, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: isNovo || isMercury ? `${currentCompany.email} · ABA ${currentCompany.routingNumber}` : "Dial 711 for TTY/TRS", 
                        size: 15, 
                        color: "475569", 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      // Spacer
      new Paragraph({ spacing: { before: 60, after: 60 }, children: [] }),
      // Policy Notice Box (Shaded light grey box with slate border)
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: BORDER_SLATE_LIGHT,
          bottom: BORDER_SLATE_LIGHT,
          left: BORDER_SLATE_LIGHT,
          right: BORDER_SLATE_LIGHT,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                shading: { fill: "F8FAFC" },
                margins: { top: 100, bottom: 100, left: 140, right: 140 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 40 },
                    children: [
                      new TextRun({ 
                        text: `Policy Notice & Updates (${stmt.month}):`, 
                        bold: true, 
                        size: 17, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: stmt.policyNotice || 'Standard commercial regulatory compliance active for this posting cycle.', 
                        size: 16, 
                        color: "1E293B", 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      // Spacer
      new Paragraph({ spacing: { before: 60, after: 60 }, children: [] })
    ];
  };

  // Reusable Verification Bar Code Block (Page 1 & Closing Disclosures Page)
  const createVerificationBarcodeBlock = (compact: boolean = false) => {
    const barcodeCellChildren = barcodePng
      ? [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 0, after: 10 },
            children: [
              new ImageRun({
                type: "png",
                data: barcodePng,
                transformation: {
                  width: compact ? 150 : 180,
                  height: compact ? 28 : 34,
                },
              }),
            ],
          }),
        ]
      : [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: `|||| ${verificationInfo.barcodeValue} ||||`,
                bold: true,
                size: 16,
                font: FONT_ARIAL,
              }),
            ],
          }),
        ];

    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: BORDER_SLATE_LIGHT,
          bottom: BORDER_SLATE_LIGHT,
          left: BORDER_SLATE_LIGHT,
          right: BORDER_SLATE_LIGHT,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 62, type: WidthType.PERCENTAGE },
                shading: { fill: "F8FAFC" },
                borders: NO_BORDERS,
                margins: { top: compact ? 50 : 70, bottom: compact ? 50 : 70, left: 100, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({
                        text: `ID: ${verificationInfo.verId} · SHA-FNV:${verificationInfo.shaFnv}   `,
                        bold: true,
                        size: 15,
                        font: FONT_ARIAL,
                      }),
                      new TextRun({
                        text: "[VERIFIED & AUDITED]",
                        bold: true,
                        size: 13,
                        color: "047857",
                        font: FONT_ARIAL,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({
                        text: `Verified Cycle: ${stmt.period} · Routing/ABA: ${currentCompany.routingNumber}`,
                        size: 14,
                        color: "334155",
                        font: FONT_ARIAL,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({
                        text: `Beg: $${verificationInfo.beginningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} | Credits (${verificationInfo.depositCount}): +$${verificationInfo.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })} | Debits (${verificationInfo.withdrawalCount}): -$${verificationInfo.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })} | Ending: $${verificationInfo.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                        size: 13,
                        bold: true,
                        color: "0F172A",
                        font: FONT_ARIAL,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 38, type: WidthType.PERCENTAGE },
                shading: { fill: "FFFFFF" },
                borders: { left: BORDER_SLATE_LIGHT, top: NO_BORDER, bottom: NO_BORDER, right: NO_BORDER },
                margins: { top: compact ? 40 : 60, bottom: compact ? 40 : 60, left: 60, right: 80 },
                children: barcodeCellChildren,
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 60, after: 60 }, children: [] }),
    ];
  };

  // Reusable Account Summary Card
  const createAccountSummaryCard = () => {
    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: NO_BORDER,
          bottom: BORDER_BLACK_SOLID_HALF_PT,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 40, bottom: 40, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: currentCompany.accountProductName || 'Key Business Checking', 
                        bold: true, 
                        size: 22, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      // Two-column layout: Account details on left, balance summary on right
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            children: [
              // Left: Company holder & Account #
              new TableCell({
                width: { size: 40, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 80, bottom: 80, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({ 
                        text: currentCompany.holder.toUpperCase(), 
                        bold: true, 
                        size: 18, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: `Account Number: ${currentCompany.accountNumber}`, 
                        size: 16, 
                        color: "334155", 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: `Routing / ABA: ${currentCompany.routingNumber}`, 
                        size: 15, 
                        color: "475569", 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              }),
              // Right: Balance summary table
              new TableCell({
                width: { size: 60, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 80, bottom: 80, left: 0, right: 0 },
                children: [
                  new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    borders: NO_BORDERS,
                    rows: [
                      // Beginning balance
                      new TableRow({
                        children: [
                          new TableCell({
                            width: { size: 60, type: WidthType.PERCENTAGE },
                            borders: { bottom: BORDER_DOTTED, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                            margins: { top: 40, bottom: 40, left: 0, right: 0 },
                            children: [
                              new Paragraph({
                                spacing: { before: 0, after: 0 },
                                children: [
                                  new TextRun({ text: "Beginning balance", size: 17, font: FONT_ARIAL })
                                ]
                              })
                            ]
                          }),
                          new TableCell({
                            width: { size: 40, type: WidthType.PERCENTAGE },
                            borders: { bottom: BORDER_DOTTED, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                            margins: { top: 40, bottom: 40, left: 0, right: 0 },
                            children: [
                              new Paragraph({
                                alignment: AlignmentType.RIGHT,
                                spacing: { before: 0, after: 0 },
                                children: [
                                  new TextRun({ 
                                    text: `$${stmt.beginningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                                    bold: true, 
                                    size: 17, 
                                    font: FONT_ARIAL 
                                  })
                                ]
                              })
                            ]
                          })
                        ]
                      }),
                      // Additions
                      new TableRow({
                        children: [
                          new TableCell({
                            width: { size: 60, type: WidthType.PERCENTAGE },
                            borders: { bottom: BORDER_DOTTED, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                            margins: { top: 40, bottom: 40, left: 0, right: 0 },
                            children: [
                              new Paragraph({
                                spacing: { before: 0, after: 0 },
                                children: [
                                  new TextRun({ text: `${stmt.depositCount} Additions`, size: 17, font: FONT_ARIAL })
                                ]
                              })
                            ]
                          }),
                          new TableCell({
                            width: { size: 40, type: WidthType.PERCENTAGE },
                            borders: { bottom: BORDER_DOTTED, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                            margins: { top: 40, bottom: 40, left: 0, right: 0 },
                            children: [
                              new Paragraph({
                                alignment: AlignmentType.RIGHT,
                                spacing: { before: 0, after: 0 },
                                children: [
                                  new TextRun({ 
                                    text: `+$${stmt.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                                    bold: true, 
                                    size: 17, 
                                    font: FONT_ARIAL 
                                  })
                                ]
                              })
                            ]
                          })
                        ]
                      }),
                      // Subtractions (if any)
                      ...(stmt.withdrawalCount > 0 ? [
                        new TableRow({
                          children: [
                            new TableCell({
                              width: { size: 60, type: WidthType.PERCENTAGE },
                              borders: { bottom: BORDER_DOTTED, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                              margins: { top: 40, bottom: 40, left: 0, right: 0 },
                              children: [
                                new Paragraph({
                                  spacing: { before: 0, after: 0 },
                                  children: [
                                    new TextRun({ text: `${stmt.withdrawalCount} Subtractions`, size: 17, font: FONT_ARIAL })
                                  ]
                                })
                              ]
                            }),
                            new TableCell({
                              width: { size: 40, type: WidthType.PERCENTAGE },
                              borders: { bottom: BORDER_DOTTED, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                              margins: { top: 40, bottom: 40, left: 0, right: 0 },
                              children: [
                                new Paragraph({
                                  alignment: AlignmentType.RIGHT,
                                  spacing: { before: 0, after: 0 },
                                  children: [
                                    new TextRun({ 
                                      text: `-$${stmt.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                                      bold: true, 
                                      size: 17, 
                                      font: FONT_ARIAL 
                                    })
                                  ]
                                })
                              ]
                            })
                          ]
                        })
                      ] : []),
                      // Ending balance
                      new TableRow({
                        children: [
                          new TableCell({
                            width: { size: 60, type: WidthType.PERCENTAGE },
                            borders: { top: BORDER_BLACK_SOLID_HALF_PT, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                            margins: { top: 60, bottom: 40, left: 0, right: 0 },
                            children: [
                              new Paragraph({
                                spacing: { before: 0, after: 0 },
                                children: [
                                  new TextRun({ text: "Ending balance", bold: true, size: 19, font: FONT_ARIAL })
                                ]
                              })
                            ]
                          }),
                          new TableCell({
                            width: { size: 40, type: WidthType.PERCENTAGE },
                            borders: { top: BORDER_BLACK_SOLID_HALF_PT, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                            margins: { top: 60, bottom: 40, left: 0, right: 0 },
                            children: [
                              new Paragraph({
                                alignment: AlignmentType.RIGHT,
                                spacing: { before: 0, after: 0 },
                                children: [
                                  new TextRun({ 
                                    text: `$${stmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                                    bold: true, 
                                    size: 19, 
                                    font: FONT_ARIAL 
                                  })
                                ]
                              })
                            ]
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      // Spacer
      new Paragraph({ spacing: { before: 80, after: 80 }, children: [] })
    ];
  };

  // Reusable Additions Table (Deposits ONLY)
  const createAdditionsTable = (items: Transaction[], title: string = "Additions", showTotal: boolean = true, startIndex: number = 0) => {
    return [
      // Section Header with solid bottom border
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: NO_BORDER,
          bottom: BORDER_BLACK_SOLID_HALF_PT,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 30, bottom: 30, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    keepNext: true,
                    keepLines: true,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: title.toUpperCase(), 
                        bold: true, 
                        size: 20, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      // Main Additions Table
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        rows: [
          // Table column header
          new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 12, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: "Deposits", bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 16, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: "Date", bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: "Source / Description", bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 22, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: "Amount", bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              })
            ]
          }),
          // Data rows
          ...items.map((add, idx) => new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 12, type: WidthType.PERCENTAGE },
                borders: { bottom: BORDER_ROW_DIVIDER, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: `${startIndex + idx + 1}`, size: 16, color: "475569", font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 16, type: WidthType.PERCENTAGE },
                borders: { bottom: BORDER_ROW_DIVIDER, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: formatDateDisplay(add.date), size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: { bottom: BORDER_ROW_DIVIDER, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: add.description, bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 22, type: WidthType.PERCENTAGE },
                borders: { bottom: BORDER_ROW_DIVIDER, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: `+$${add.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                        bold: true, 
                        size: 16, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          }))
        ]
      }),
      // Total additions row
      ...(showTotal ? [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: BORDER_BLACK_SOLID_1PT,
            bottom: NO_BORDER,
            left: NO_BORDER,
            right: NO_BORDER,
            insideHorizontal: NO_BORDER,
            insideVertical: NO_BORDER,
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 70, type: WidthType.PERCENTAGE },
                  borders: NO_BORDERS,
                  margins: { top: 50, bottom: 50, left: 60, right: 60 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({ 
                          text: "Total additions", 
                          bold: true, 
                          size: 18, 
                          font: FONT_ARIAL 
                        })
                      ]
                    })
                  ]
                }),
                new TableCell({
                  width: { size: 30, type: WidthType.PERCENTAGE },
                  borders: NO_BORDERS,
                  margins: { top: 50, bottom: 50, left: 60, right: 60 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({ 
                          text: `$${stmt.totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                          bold: true, 
                          size: 18, 
                          font: FONT_ARIAL 
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ] : []),
      // Spacer
      new Paragraph({ spacing: { before: 50, after: 50 }, children: [] })
    ];
  };

  // Reusable Subtractions Table (Withdrawals ONLY)
  const createSubtractionsTable = (items: Transaction[], title: string = "Subtractions", showTotal: boolean = true, startIndex: number = 0) => {
    return [
      // Section Header with solid bottom border
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: NO_BORDER,
          bottom: BORDER_BLACK_SOLID_HALF_PT,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 30, bottom: 30, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    keepNext: true,
                    keepLines: true,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: title.toUpperCase(), 
                        bold: true, 
                        size: 20, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      // Main Subtractions Table
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        rows: [
          // Table column header
          new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 12, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: "Withdrawals", bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 16, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: "Date", bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: "Location / Description", bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 22, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: "Amount", bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              })
            ]
          }),
          // Data rows
          ...items.map((sub, idx) => new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 12, type: WidthType.PERCENTAGE },
                borders: { bottom: BORDER_ROW_DIVIDER, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: `${startIndex + idx + 1}`, size: 16, color: "475569", font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 16, type: WidthType.PERCENTAGE },
                borders: { bottom: BORDER_ROW_DIVIDER, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: formatDateDisplay(sub.date), size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: { bottom: BORDER_ROW_DIVIDER, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: sub.description, bold: true, size: 16, font: FONT_ARIAL })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 22, type: WidthType.PERCENTAGE },
                borders: { bottom: BORDER_ROW_DIVIDER, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: `-$${sub.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                        bold: true, 
                        size: 16, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          }))
        ]
      }),
      // Total subtractions row
      ...(showTotal ? [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: BORDER_BLACK_SOLID_1PT,
            bottom: NO_BORDER,
            left: NO_BORDER,
            right: NO_BORDER,
            insideHorizontal: NO_BORDER,
            insideVertical: NO_BORDER,
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 70, type: WidthType.PERCENTAGE },
                  borders: NO_BORDERS,
                  margins: { top: 50, bottom: 50, left: 60, right: 60 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({ 
                          text: "Total subtractions", 
                          bold: true, 
                          size: 18, 
                          font: FONT_ARIAL 
                        })
                      ]
                    })
                  ]
                }),
                new TableCell({
                  width: { size: 30, type: WidthType.PERCENTAGE },
                  borders: NO_BORDERS,
                  margins: { top: 50, bottom: 50, left: 60, right: 60 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({ 
                          text: `$${stmt.totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                          bold: true, 
                          size: 18, 
                          font: FONT_ARIAL 
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ] : []),
      // Spacer
      new Paragraph({ spacing: { before: 50, after: 50 }, children: [] })
    ];
  };

  // Continuation notice at bottom of pages before boundary
  const createContinuationNotice = (text: string) => {
    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: BORDER_DOTTED,
          bottom: NO_BORDER,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 45, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 60, bottom: 60, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: isMercury ? "MERCURY COMMERCIAL STATEMENT CONTINUATION" : "KEYBANK COMMERCIAL STATEMENT CONTINUATION", 
                        bold: true, 
                        size: 14, 
                        color: "64748B", 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              }),
              new TableCell({
                width: { size: 55, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 60, bottom: 60, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: text, 
                        italics: true, 
                        bold: true, 
                        size: 15, 
                        color: "1E293B", 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      })
    ];
  };

  // Final Page Disclosures & Account Balancing Worksheet (ALL disclosures on ONE final page)
  const createDisclosuresAndBalancing = () => {
    return [
      createContinuedHeader(),
      createContinuedAccountHeader(),
      new Paragraph({ spacing: { before: 40, after: 40 }, children: [] }),
      // Customer Account Disclosures Banner (consolidated on final page)
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: BORDER_BLACK_SOLID_HALF_PT,
          bottom: BORDER_BLACK_SOLID_HALF_PT,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 50, bottom: 50, left: 40, right: 40 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({
                        text: "CUSTOMER ACCOUNT DISCLOSURES & REGULATORY NOTICES",
                        bold: true,
                        italics: true,
                        size: 16,
                        font: FONT_ARIAL,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.JUSTIFIED,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({
                        text: "The following disclosures apply only to accounts covered by the Federal Truth-in-Lending Act or the Federal Electronic Funds Transfer Act, as amended, or similar state laws. All disclosures for this statement cycle are consolidated onto this final page.",
                        size: 14,
                        color: "1E293B",
                        font: FONT_ARIAL,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 50, after: 50 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            children: [
              // Left Column: Monthly Disclosures & Error resolution
              new TableCell({
                width: { size: 49, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 0, bottom: 0, left: 0, right: 80 },
                children: [
                  // Disclosures Callout Box
                  new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    borders: {
                      top: BORDER_SLATE_LIGHT,
                      bottom: BORDER_SLATE_LIGHT,
                      left: BORDER_SLATE_LIGHT,
                      right: BORDER_SLATE_LIGHT,
                      insideHorizontal: NO_BORDER,
                      insideVertical: NO_BORDER,
                    },
                    rows: [
                      new TableRow({
                        children: [
                          new TableCell({
                            width: { size: 100, type: WidthType.PERCENTAGE },
                            shading: { fill: "F8FAFC" },
                            margins: { top: 80, bottom: 80, left: 100, right: 100 },
                            children: [
                              new Paragraph({
                                spacing: { before: 0, after: 30 },
                                children: [
                                  new TextRun({ 
                                    text: "MONTHLY ACCOUNT DISCLOSURE & REGULATORY NOTICE", 
                                    bold: true, 
                                    size: 16, 
                                    font: FONT_ARIAL 
                                  })
                                ]
                              }),
                              new Paragraph({
                                spacing: { before: 0, after: 0 },
                                children: [
                                  new TextRun({ 
                                    text: stmt.lastPageDisclosures || (isMercury ? 'Standard Mercury / Choice Financial Group Commercial Banking Terms & Disclosures.' : 'Standard KeyBank Commercial Banking Terms & Disclosures.'), 
                                    size: 15, 
                                    color: "1E293B", 
                                    font: FONT_ARIAL 
                                  })
                                ]
                              })
                            ]
                          })
                        ]
                      })
                    ]
                  }),
                  new Paragraph({ spacing: { before: 40, after: 40 }, children: [] }),
                  // Error Reporting Points
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: `• Tell us your name and Account number: ${currentCompany.accountNumber};`, 
                        size: 15, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: "• Describe the error or transfer that you are unsure about, and explain as clearly as you can why you believe it is an error;", 
                        size: 15, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({ 
                        text: "• Tell us the exact dollar amount of the suspected error.", 
                        size: 15, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.JUSTIFIED,
                    spacing: { before: 0, after: 50 },
                    children: [
                      new TextRun({ 
                        text: "If you tell us orally, we may require that you send us your complaint or question in writing within ten (10) business days. We will investigate your complaint promptly and report our determination within 10 business days.", 
                        size: 14, 
                        color: "334155", 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  // Electronic transaction descriptions
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: "COMMON ELECTRONIC TRANSACTION DESCRIPTIONS:", 
                        bold: true, 
                        size: 15, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 10 },
                    children: [
                      new TextRun({ text: "XFER TO SAV", bold: true, size: 14, font: FONT_ARIAL }),
                      new TextRun({ text: " - Transfer to Savings Account", size: 14, color: "334155", font: FONT_ARIAL })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 10 },
                    children: [
                      new TextRun({ text: "XFER FROM SAV", bold: true, size: 14, font: FONT_ARIAL }),
                      new TextRun({ text: " - Transfer from Savings Account", size: 14, color: "334155", font: FONT_ARIAL })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 10 },
                    children: [
                      new TextRun({ text: "XFER TO CKG", bold: true, size: 14, font: FONT_ARIAL }),
                      new TextRun({ text: " - Transfer to Checking Account", size: 14, color: "334155", font: FONT_ARIAL })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 10 },
                    children: [
                      new TextRun({ text: "XFER FROM CKG", bold: true, size: 14, font: FONT_ARIAL }),
                      new TextRun({ text: " - Transfer from Checking Account", size: 14, color: "334155", font: FONT_ARIAL })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 10 },
                    children: [
                      new TextRun({ text: "PMT TO CR CARD", bold: true, size: 14, font: FONT_ARIAL }),
                      new TextRun({ text: " - Payment to Credit Card", size: 14, color: "334155", font: FONT_ARIAL })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 40 },
                    children: [
                      new TextRun({ text: "ADV CR CARD", bold: true, size: 14, font: FONT_ARIAL }),
                      new TextRun({ text: " - Advance from Credit Card", size: 14, color: "334155", font: FONT_ARIAL })
                    ]
                  }),
                  // Line of credit notice
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: "IMPORTANT LINE OF CREDIT INFORMATION", 
                        bold: true, 
                        size: 15, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.JUSTIFIED,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: isMercury
                          ? "What To Do If You Think You Find A Mistake on Your Statement: Write to Mercury Technologies, Inc. c/o Choice Financial Group, PO Box 8422, Fargo, ND 58108-8422 or email help@mercury.com within 60 days."
                          : "What To Do If You Think You Find A Mistake on Your Statement: If you think there is an error on your statement, write us at: KeyBank N.A., P.O Box 93885, Cleveland, OH 44101-4825.", 
                        size: 14, 
                        color: "334155", 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              }),
              // Divider border between columns
              new TableCell({
                width: { size: 2, type: WidthType.PERCENTAGE },
                borders: { right: BORDER_SLATE_LIGHT, top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER },
                margins: { top: 0, bottom: 0, left: 0, right: 0 },
                children: [new Paragraph({ children: [] })]
              }),
              // Right Column: Balancing Your Account
              new TableCell({
                width: { size: 49, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 0, bottom: 0, left: 80, right: 0 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({ 
                        text: "BALANCING YOUR ACCOUNT", 
                        bold: true, 
                        size: 17, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.JUSTIFIED,
                    spacing: { before: 0, after: 40 },
                    children: [
                      new TextRun({ 
                        text: "Please examine your statement and paid check information upon receipt. Erasures, alterations or irregularities should be reported promptly to our customer service center.", 
                        size: 15, 
                        color: "334155", 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: "INSTRUCTIONS", 
                        bold: true, 
                        size: 16, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({ 
                        text: "1. Verify and check off in your check register each deposit, check or other transaction shown on this statement.", 
                        size: 15, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: "Enter into your check register and SUBTRACT:", 
                        bold: true, 
                        size: 15, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 15 },
                    children: [
                      new TextRun({ 
                        text: "• Checks or other deductions shown on our statement that you have not already entered.", 
                        size: 14, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 40 },
                    children: [
                      new TextRun({ 
                        text: "• The “Service charges”, if any, shown on our statement.", 
                        size: 14, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  // Balancing Math Box (Shaded grey card with border)
                  new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    borders: {
                      top: BORDER_SLATE_LIGHT,
                      bottom: BORDER_SLATE_LIGHT,
                      left: BORDER_SLATE_LIGHT,
                      right: BORDER_SLATE_LIGHT,
                      insideHorizontal: NO_BORDER,
                      insideVertical: NO_BORDER,
                    },
                    rows: [
                      new TableRow({
                        children: [
                          new TableCell({
                            width: { size: 100, type: WidthType.PERCENTAGE },
                            shading: { fill: "F8FAFC" },
                            margins: { top: 80, bottom: 80, left: 100, right: 100 },
                            children: [
                              // Line 1
                              new Table({
                                width: { size: 100, type: WidthType.PERCENTAGE },
                                borders: NO_BORDERS,
                                rows: [
                                  new TableRow({
                                    children: [
                                      new TableCell({
                                        width: { size: 65, type: WidthType.PERCENTAGE },
                                        borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                                        margins: { top: 30, bottom: 30, left: 0, right: 0 },
                                        children: [
                                          new Paragraph({
                                            spacing: { before: 0, after: 0 },
                                            children: [new TextRun({ text: "1. Ending balance shown on statement", size: 14, font: FONT_ARIAL })]
                                          })
                                        ]
                                      }),
                                      new TableCell({
                                        width: { size: 35, type: WidthType.PERCENTAGE },
                                        borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                                        margins: { top: 30, bottom: 30, left: 0, right: 0 },
                                        children: [
                                          new Paragraph({
                                            alignment: AlignmentType.RIGHT,
                                            spacing: { before: 0, after: 0 },
                                            children: [
                                              new TextRun({ 
                                                text: `$${stmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                                                bold: true, 
                                                size: 14, 
                                                font: FONT_ARIAL 
                                              })
                                            ]
                                          })
                                        ]
                                      })
                                    ]
                                  }),
                                  // Line 2
                                  new TableRow({
                                    children: [
                                      new TableCell({
                                        width: { size: 65, type: WidthType.PERCENTAGE },
                                        borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                                        margins: { top: 30, bottom: 30, left: 0, right: 0 },
                                        children: [
                                          new Paragraph({
                                            spacing: { before: 0, after: 0 },
                                            children: [new TextRun({ text: "2. Add additions not shown", size: 14, font: FONT_ARIAL })]
                                          })
                                        ]
                                      }),
                                      new TableCell({
                                        width: { size: 35, type: WidthType.PERCENTAGE },
                                        borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                                        margins: { top: 30, bottom: 30, left: 0, right: 0 },
                                        children: [
                                          new Paragraph({
                                            alignment: AlignmentType.RIGHT,
                                            spacing: { before: 0, after: 0 },
                                            children: [new TextRun({ text: "$0.00", size: 14, font: FONT_ARIAL })]
                                          })
                                        ]
                                      })
                                    ]
                                  }),
                                  // Line 3
                                  new TableRow({
                                    children: [
                                      new TableCell({
                                        width: { size: 65, type: WidthType.PERCENTAGE },
                                        borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                                        margins: { top: 30, bottom: 30, left: 0, right: 0 },
                                        children: [
                                          new Paragraph({
                                            spacing: { before: 0, after: 0 },
                                            children: [new TextRun({ text: "3. Subtract deductions not shown", size: 14, font: FONT_ARIAL })]
                                          })
                                        ]
                                      }),
                                      new TableCell({
                                        width: { size: 35, type: WidthType.PERCENTAGE },
                                        borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                                        margins: { top: 30, bottom: 30, left: 0, right: 0 },
                                        children: [
                                          new Paragraph({
                                            alignment: AlignmentType.RIGHT,
                                            spacing: { before: 0, after: 0 },
                                            children: [new TextRun({ text: "$0.00", size: 14, font: FONT_ARIAL })]
                                          })
                                        ]
                                      })
                                    ]
                                  }),
                                  // Line 4
                                  new TableRow({
                                    children: [
                                      new TableCell({
                                        width: { size: 65, type: WidthType.PERCENTAGE },
                                        borders: NO_BORDERS,
                                        margins: { top: 40, bottom: 20, left: 0, right: 0 },
                                        children: [
                                          new Paragraph({
                                            spacing: { before: 0, after: 0 },
                                            children: [new TextRun({ text: "4. Calculated balance", bold: true, size: 15, font: FONT_ARIAL })]
                                          })
                                        ]
                                      }),
                                      new TableCell({
                                        width: { size: 35, type: WidthType.PERCENTAGE },
                                        borders: NO_BORDERS,
                                        margins: { top: 40, bottom: 20, left: 0, right: 0 },
                                        children: [
                                          new Paragraph({
                                            alignment: AlignmentType.RIGHT,
                                            spacing: { before: 0, after: 0 },
                                            children: [
                                              new TextRun({ 
                                                text: `$${stmt.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 
                                                bold: true, 
                                                size: 15, 
                                                font: FONT_ARIAL 
                                              })
                                            ]
                                          })
                                        ]
                                      })
                                    ]
                                  })
                                ]
                              })
                            ]
                          })
                        ]
                      })
                    ]
                  }),
                  new Paragraph({ spacing: { before: 40, after: 40 }, children: [] }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: isMercury ? "Mercury Commercial Account Resolution" : "Key Credit Research Department", 
                        bold: true, 
                        size: 15, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.JUSTIFIED,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: isMercury
                          ? `Mercury Technologies, Inc., 2261 Market Street, Suite 86807, San Francisco, CA 94114 · Choice Financial Group, Member FDIC. Account: ${currentCompany.accountNumber}.`
                          : `P.O. Box 94518, Cleveland, Ohio 44101-4518. Please include your account number: ${currentCompany.accountNumber} - 04731 2007.`, 
                        size: 14, 
                        color: "475569", 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      new Paragraph({ spacing: { before: 50, after: 50 }, children: [] }),
      ...createVerificationBarcodeBlock(true)
    ];
  };

  // Helper for Activity & Balance Ledger Summary Metric Strip
  const createActivitySummarySection = () => {
    const avgLedger = dailyBalanceSummary.averageLedgerBalance;
    const avgCollected = dailyBalanceSummary.averageCollectedBalance;
    const netChange = dailyBalanceSummary.netChange;

    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: BORDER_SLATE_LIGHT,
          bottom: NO_BORDER,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 60, bottom: 30, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    keepNext: true,
                    keepLines: true,
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({ 
                        text: "ACTIVITY & BALANCE LEDGER SUMMARY", 
                        bold: true, 
                        size: 18, 
                        font: FONT_ARIAL 
                      })
                    ]
                  }),
                  new Paragraph({
                    keepNext: true,
                    keepLines: true,
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({ 
                        text: "Balances are calculated at the end of each business day after all additions, withdrawals, and automated clearing house (ACH) postings have cleared.", 
                        size: 15, 
                        color: "334155", 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      // Metric boxes table
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 25, type: WidthType.PERCENTAGE },
                shading: { fill: "F8FAFC" },
                borders: { top: BORDER_SLATE_LIGHT, bottom: BORDER_SLATE_LIGHT, left: BORDER_SLATE_LIGHT, right: BORDER_SLATE_LIGHT },
                margins: { top: 50, bottom: 50, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 15 },
                    children: [new TextRun({ text: "Average Daily Ledger", size: 14, color: "64748B", font: FONT_ARIAL })]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: `$${avgLedger.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 
                        bold: true, 
                        size: 18, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              }),
              new TableCell({
                width: { size: 25, type: WidthType.PERCENTAGE },
                shading: { fill: "F8FAFC" },
                borders: { top: BORDER_SLATE_LIGHT, bottom: BORDER_SLATE_LIGHT, left: BORDER_SLATE_LIGHT, right: BORDER_SLATE_LIGHT },
                margins: { top: 50, bottom: 50, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 15 },
                    children: [new TextRun({ text: "Average Collected", size: 14, color: "64748B", font: FONT_ARIAL })]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: `$${avgCollected.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 
                        bold: true, 
                        size: 18, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              }),
              new TableCell({
                width: { size: 25, type: WidthType.PERCENTAGE },
                shading: { fill: "F8FAFC" },
                borders: { top: BORDER_SLATE_LIGHT, bottom: BORDER_SLATE_LIGHT, left: BORDER_SLATE_LIGHT, right: BORDER_SLATE_LIGHT },
                margins: { top: 50, bottom: 50, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 15 },
                    children: [new TextRun({ text: "Net Period Change", size: 14, color: "64748B", font: FONT_ARIAL })]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: `${netChange >= 0 ? '+' : '-'}$${Math.abs(netChange).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 
                        bold: true, 
                        size: 18, 
                        color: netChange >= 0 ? "047857" : "B91C1C",
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              }),
              new TableCell({
                width: { size: 25, type: WidthType.PERCENTAGE },
                shading: { fill: "F8FAFC" },
                borders: { top: BORDER_SLATE_LIGHT, bottom: BORDER_SLATE_LIGHT, left: BORDER_SLATE_LIGHT, right: BORDER_SLATE_LIGHT },
                margins: { top: 50, bottom: 50, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 15 },
                    children: [new TextRun({ text: "Total Fees Assessed", size: 14, color: "64748B", font: FONT_ARIAL })]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [new TextRun({ text: `$${(stmt.serviceFees || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, bold: true, size: 18, font: FONT_ARIAL })]
                  })
                ]
              })
            ]
          })
        ]
      }),
      new Paragraph({ spacing: { before: 30, after: 30 }, children: [] })
    ];
  };

  // Helper for Daily Balances Chronological Table (supports page-level chunking matching Print/PDF 1:1)
  const createDailyBalancesSection = (
    entries: DailyBalanceEntry[],
    isContinuation: boolean = false,
    showOverdraftBox: boolean = true
  ) => {
    return [
      new Paragraph({
        keepNext: true,
        keepLines: true,
        spacing: { before: 40, after: 25 },
        children: [
          new TextRun({ text: isContinuation ? "DAILY BALANCES (CONTINUED)" : "DAILY BALANCES", bold: true, size: 17, font: FONT_ARIAL }),
          new TextRun({ text: `   (Beginning: $${dailyBalanceSummary.openingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} → Ending: $${dailyBalanceSummary.closingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })})`, size: 14, color: "475569", font: FONT_ARIAL })
        ]
      }),
      // Chronological Daily Balances Table
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: BORDER_SLATE_LIGHT,
          bottom: BORDER_SLATE_LIGHT,
          left: BORDER_SLATE_LIGHT,
          right: BORDER_SLATE_LIGHT,
          insideHorizontal: BORDER_ROW_DIVIDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 13, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: "Date", bold: true, size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 42, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: "Daily Activity Summary", bold: true, size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 14, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "Credits (+)", bold: true, size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 14, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "Debits (-)", bold: true, size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 17, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_BLACK_SOLID_HALF_PT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "Daily Balance", bold: true, size: 14, font: FONT_ARIAL })] })]
              })
            ]
          }),
          ...entries.map((entry) => new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 13, type: WidthType.PERCENTAGE },
                shading: entry.isOpening || entry.isClosing ? { fill: "F8FAFC" } : undefined,
                margins: { top: 30, bottom: 30, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: entry.displayDate, size: 14, color: "334155", font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 42, type: WidthType.PERCENTAGE },
                shading: entry.isOpening || entry.isClosing ? { fill: "F8FAFC" } : undefined,
                margins: { top: 30, bottom: 30, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: entry.activitySummary, bold: !!(entry.isOpening || entry.isClosing), size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 14, type: WidthType.PERCENTAGE },
                shading: entry.isOpening || entry.isClosing ? { fill: "F8FAFC" } : undefined,
                margins: { top: 30, bottom: 30, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: entry.depositsTotal > 0 ? `+$${entry.depositsTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "—", size: 14, color: entry.depositsTotal > 0 ? "047857" : "64748B", font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 14, type: WidthType.PERCENTAGE },
                shading: entry.isOpening || entry.isClosing ? { fill: "F8FAFC" } : undefined,
                margins: { top: 30, bottom: 30, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: entry.withdrawalsTotal > 0 ? `-$${entry.withdrawalsTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "—", size: 14, color: entry.withdrawalsTotal > 0 ? "B91C1C" : "64748B", font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 17, type: WidthType.PERCENTAGE },
                shading: entry.isOpening || entry.isClosing ? { fill: "F8FAFC" } : undefined,
                margins: { top: 30, bottom: 30, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `$${entry.endingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, bold: true, size: 14, font: FONT_ARIAL })] })]
              })
            ]
          }))
        ]
      }),
      ...(showOverdraftBox ? [
        new Paragraph({ spacing: { before: 30, after: 30 }, children: [] }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: BORDER_SLATE_LIGHT,
            bottom: BORDER_SLATE_LIGHT,
            left: BORDER_SLATE_LIGHT,
            right: BORDER_SLATE_LIGHT,
            insideHorizontal: NO_BORDER,
            insideVertical: NO_BORDER,
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  shading: { fill: "F8FAFC" },
                  margins: { top: 50, bottom: 50, left: 100, right: 100 },
                  children: [
                    new Paragraph({
                      keepLines: true,
                      spacing: { before: 0, after: 15 },
                      children: [
                        new TextRun({ 
                          text: "Commercial Overdraft Safeguard & Availability Schedule:", 
                          bold: true, 
                          size: 15, 
                          font: FONT_ARIAL 
                        })
                      ]
                    }),
                    new Paragraph({
                      keepLines: true,
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({ 
                          text: `All business deposits submitted via branch teller, remote deposit capture, or electronic wire are credited subject to Regulation CC availability terms. Low Balance: $${dailyBalanceSummary.minimumLedgerBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} · High Balance: $${dailyBalanceSummary.maximumLedgerBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}.`, 
                          size: 14, 
                          color: "334155", 
                          font: FONT_ARIAL 
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ] : []),
      new Paragraph({ spacing: { before: 40, after: 40 }, children: [] })
    ];
  };

  // Helper for Electronic Inclearing & Settlement Verification Schedule Table
  const createInclearingTable = () => {
    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: BORDER_SLATE_LIGHT,
          bottom: NO_BORDER,
          left: NO_BORDER,
          right: NO_BORDER,
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 60, bottom: 40, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ 
                        text: "ELECTRONIC INCLEARING & SETTLEMENT VERIFICATION SCHEDULE", 
                        bold: true, 
                        size: 18, 
                        font: FONT_ARIAL 
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: BORDER_SLATE_LIGHT,
          bottom: BORDER_SLATE_LIGHT,
          left: BORDER_SLATE_LIGHT,
          right: BORDER_SLATE_LIGHT,
          insideHorizontal: BORDER_ROW_DIVIDER,
          insideVertical: NO_BORDER,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 30, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: "Trace Sequence", bold: true, size: 15, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 35, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: "Originating Clearing Facility", bold: true, size: 15, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 15, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: "Transit Route", bold: true, size: 15, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                shading: { fill: "F1F5F9" },
                borders: { bottom: BORDER_SLATE_LIGHT, top: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "Settlement Status", bold: true, size: 15, font: FONT_ARIAL })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                width: { size: 30, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: `${currentCompany.routingNumber}-ACH-${currentCompany.accountNumber.slice(-6)}`, size: 14, color: "334155", font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 35, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: isMercury ? "Choice Financial Group, Member FDIC" : "Federal Reserve Bank of Cleveland", size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 15, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: currentCompany.routingNumber, size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "POSTED / COMPLETED", bold: true, size: 14, color: "047857", font: FONT_ARIAL })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                width: { size: 30, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: `${currentCompany.routingNumber}-RDC-${currentCompany.accountNumber.slice(-6)}`, size: 14, color: "334155", font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 35, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: isMercury ? "Mercury Commercial Clearing Operations" : "KeyBank Commercial Operations Center", size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 15, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: currentCompany.routingNumber, size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "POSTED / COMPLETED", bold: true, size: 14, color: "047857", font: FONT_ARIAL })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                width: { size: 30, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: `${currentCompany.routingNumber}-FED-${currentCompany.accountNumber.slice(-6)}`, size: 14, color: "334155", font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 35, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: "Federal Reserve Wire Network (Fedwire)", size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 15, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ children: [new TextRun({ text: currentCompany.routingNumber, size: 14, font: FONT_ARIAL })] })]
              }),
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                margins: { top: 40, bottom: 40, left: 60, right: 60 },
                children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "POSTED / COMPLETED", bold: true, size: 14, color: "047857", font: FONT_ARIAL })] })]
              })
            ]
          })
        ]
      }),
      new Paragraph({ spacing: { before: 60, after: 60 }, children: [] })
    ];
  };

  // Section page settings (standard US Letter page with 0.45 in top/bottom, 0.5 in left/right margins)
  const pageProperties = {
    page: {
      size: {
        width: 12240,
        height: 15840,
      },
      margin: {
        top: 648,
        bottom: 648,
        left: 720,
        right: 720
      }
    }
  };

  let depOffset = 0;
  let subOffset = 0;
  const sections = paginationPlan.map((planPage, idx) => {
    const currentDepOffset = depOffset;
    if (planPage.additionsChunk) depOffset += planPage.additionsChunk.items.length;
    const currentSubOffset = subOffset;
    if (planPage.subtractionsChunk) subOffset += planPage.subtractionsChunk.items.length;
    const nextPage = paginationPlan[idx + 1];

    if (planPage.showDisclosuresPage) {
      return {
        properties: pageProperties,
        footers: { default: createDocxFooter() },
        children: createDisclosuresAndBalancing(),
      };
    }

    const pageChildren = [
      ...(planPage.isFirstPage
        ? [createPage1Header()]
        : [
            createContinuedHeader(),
            createContinuedAccountHeader(),
            new Paragraph({ spacing: { before: 40, after: 40 }, children: [] }),
          ]),
      ...(planPage.showAccountSummaryAndBarcode
        ? [
            ...createCustomerAndPolicyBlock(),
            ...createAccountSummaryCard(),
            ...createVerificationBarcodeBlock(false),
          ]
        : []),
      ...(planPage.additionsChunk
        ? createAdditionsTable(
            planPage.additionsChunk.items,
            planPage.additionsChunk.title,
            planPage.additionsChunk.showTotal,
            currentDepOffset
          )
        : []),
      ...(planPage.subtractionsChunk
        ? createSubtractionsTable(
            planPage.subtractionsChunk.items,
            planPage.subtractionsChunk.title,
            planPage.subtractionsChunk.showTotal,
            currentSubOffset
          )
        : []),
      ...(planPage.showActivitySummary ? createActivitySummarySection() : []),
      ...(planPage.dailyBalancesChunk
        ? createDailyBalancesSection(
            planPage.dailyBalancesChunk.entries,
            planPage.dailyBalancesChunk.isContinuation,
            !nextPage?.dailyBalancesChunk
          )
        : []),
      ...(planPage.showInclearingSchedule ? createInclearingTable() : []),
      ...(planPage.continuationLabel ? createContinuationNotice(planPage.continuationLabel) : []),
    ];

    return {
      properties: pageProperties,
      footers: { default: createDocxFooter() },
      children: pageChildren,
    };
  });

  // Create Word document with default Arial font everywhere
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: FONT_ARIAL,
            color: "000000",
          },
        },
      },
    },
    sections
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safePeriod = (stmt.month || stmt.period || 'Statement').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeHolder = currentCompany.holder.replace(/[^a-zA-Z0-9_-]/g, '_');
  const bankPrefix = isMercury ? 'Mercury' : 'KeyBank';
  link.download = `${bankPrefix}_Statement_${safePeriod}_${safeHolder}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
