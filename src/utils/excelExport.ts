import XLSX from 'xlsx-js-style';
import type { ProjectConfig, TasteRecord } from '../types';
import { formatDateDDMMYY, sanitizeFilenameSegment } from './dateFormat';

export const EXCEL_SHEET_NAME = 'ผลทดสอบรวม';

const FONT_NAME = 'Tahoma';

const THIN_BORDER = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const HEADER_BORDER = {
  top: { style: 'thin', color: { rgb: '0F172A' } },
  bottom: { style: 'medium', color: { rgb: '0F172A' } },
  left: { style: 'thin', color: { rgb: '334155' } },
  right: { style: 'thin', color: { rgb: '334155' } },
};

// Exclude Thai combining vowels/tone marks when estimating visual text width
const THAI_COMBINING_RE = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;
const THAI_CHAR_RE = /[\u0E00-\u0E7F]/;

export function estimateThaiColumnWidth(text: string): number {
  const stripped = text.replace(THAI_COMBINING_RE, '');
  let width = 0;
  for (const ch of stripped) {
    if (THAI_CHAR_RE.test(ch)) {
      width += 1.25;
    } else {
      width += 1.0;
    }
  }
  return Math.ceil(width);
}

export function shouldIncludePreferenceColumn(
  records: TasteRecord[],
  config: ProjectConfig
): boolean {
  if (config.includePreferenceInExcel === 'always') return true;
  if (config.includePreferenceInExcel === 'never') return false;
  return records.some((r) => r.preference === 'ชอบ' || r.preference === 'ไม่ชอบ');
}

export function buildExportFilename(config: ProjectConfig): string {
  const projectSlug = sanitizeFilenameSegment(config.projectName);
  const datePart = formatDateDDMMYY(config.testDate).replace(/\//g, '-');
  return `ผลทดสอบชิม_${projectSlug}_${datePart}.xlsx`;
}

export function sortRecordsForExport(
  records: TasteRecord[],
  configuredFlavors: string[]
): TasteRecord[] {
  const flavorOrder = new Map<string, number>();
  configuredFlavors.forEach((f, idx) => flavorOrder.set(f, idx));

  return [...records].sort((a, b) => {
    const orderA = flavorOrder.has(a.flavor) ? flavorOrder.get(a.flavor)! : Number.MAX_SAFE_INTEGER;
    const orderB = flavorOrder.has(b.flavor) ? flavorOrder.get(b.flavor)! : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;

    const cmp = a.flavor.localeCompare(b.flavor, 'th');
    if (cmp !== 0) return cmp;

    return a.createdAt - b.createdAt;
  });
}

function colLetter(colIndex: number): string {
  return XLSX.utils.encode_col(colIndex);
}

export interface BuiltWorkbookResult {
  workbook: XLSX.WorkBook;
  filename: string;
  includePreference: boolean;
  sortedRecords: TasteRecord[];
  uniqueFlavors: string[];
}

export function buildTasteTestWorkbook(
  records: TasteRecord[],
  config: ProjectConfig
): BuiltWorkbookResult {
  const includePreference = shouldIncludePreferenceColumn(records, config);
  const sortedRecords = sortRecordsForExport(records, config.flavors);

  // Extract unique flavors preserving the sorted order
  const uniqueFlavors: string[] = [];
  for (const r of sortedRecords) {
    if (!uniqueFlavors.includes(r.flavor)) {
      uniqueFlavors.push(r.flavor);
    }
  }

  const ws: XLSX.WorkSheet = {};

  // Title in Cell A1
  const dateFormatted = formatDateDDMMYY(config.testDate);
  const baseTitle = config.projectName.trim() || 'สรุปผลการชิมสินค้า';
  const titleText = baseTitle.includes('วันที่')
    ? baseTitle
    : `${baseTitle} วันที่ ${dateFormatted}`;

  ws['A1'] = {
    t: 's',
    v: titleText,
    s: {
      font: { name: FONT_NAME, sz: 15, bold: true, color: { rgb: '0F172A' } },
      alignment: { vertical: 'center', horizontal: 'left' },
    },
  };

  // Column indices
  // Standard: A(0)=รส, B(1)=แบรนด์, C(2)=ประเทศนำเข้า, D(3)=ราคา (บาท), E(4)=เพศ, F(5)=อายุ, G(6)=ชื่อ, H(7)=ซื้อ/ไม่ซื้อ, I(8)=เหตุผล | J(9)=blank | K(10)..O(14)=summary
  // With pref: A(0)=รส, B(1)=แบรนด์, C(2)=ประเทศนำเข้า, D(3)=ราคา (บาท), E(4)=เพศ, F(5)=อายุ, G(6)=ชื่อ, H(7)=ชอบ/ไม่ชอบ, I(8)=ซื้อ/ไม่ซื้อ, J(9)=เหตุผล | K(10)=blank | L(11)..P(15)=summary
  const priceColIdx = 3;
  const genderColIdx = 4;
  const ageColIdx = 5;
  const prefColIdx = includePreference ? 7 : -1;
  const decisionColIdx = includePreference ? 8 : 7;
  const reasonColIdx = includePreference ? 9 : 8;
  const blankColIdx = reasonColIdx + 1;
  const summaryStartColIdx = blankColIdx + 1; // K (10) or L (11)

  const mainHeaders = includePreference
    ? ['รส', 'แบรนด์', 'ประเทศนำเข้า', 'ราคา (บาท)', 'เพศ', 'อายุ', 'ชื่อ', 'ชอบ/ไม่ชอบ', 'ซื้อ/ไม่ซื้อ', 'เหตุผล']
    : ['รส', 'แบรนด์', 'ประเทศนำเข้า', 'ราคา (บาท)', 'เพศ', 'อายุ', 'ชื่อ', 'ซื้อ/ไม่ซื้อ', 'เหตุผล'];

  const summaryHeaders = ['รส', 'ซื้อ', 'ไม่ซื้อ', 'รวม', '% ซื้อ'];

  // Track max column widths
  const maxColIndex = summaryStartColIdx + summaryHeaders.length - 1;
  const colWidths: number[] = new Array(maxColIndex + 1).fill(4);

  const trackWidth = (c: number, text: string, extraPadding = 4) => {
    const w = estimateThaiColumnWidth(text) + extraPadding;
    if (w > colWidths[c]) colWidths[c] = w;
  };

  // Main table header (Row 2)
  mainHeaders.forEach((header, c) => {
    const addr = XLSX.utils.encode_cell({ r: 1, c });
    ws[addr] = {
      t: 's',
      v: header,
      s: {
        font: { name: FONT_NAME, sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { patternType: 'solid', fgColor: { rgb: '1E293B' } },
        alignment: { vertical: 'center', horizontal: 'center' },
        border: HEADER_BORDER,
      },
    };
    trackWidth(c, header, 5);
  });

  // Main table data rows (Row 3..N)
  sortedRecords.forEach((rec, idx) => {
    const rowIdx = 2 + idx; // 0-based (row 3 = index 2)
    const isAlt = idx % 2 === 1;
    const rowBg = isAlt ? 'F8FAFC' : 'FFFFFF';

    const rowValues: string[] = includePreference
      ? [
          rec.flavor,
          rec.brand || '-',
          rec.originCountry || '-',
          rec.price || '-',
          rec.gender,
          rec.ageRange || '-',
          rec.tasterName,
          rec.preference || '-',
          rec.decision,
          rec.reason,
        ]
      : [
          rec.flavor,
          rec.brand || '-',
          rec.originCountry || '-',
          rec.price || '-',
          rec.gender,
          rec.ageRange || '-',
          rec.tasterName,
          rec.decision,
          rec.reason,
        ];

    rowValues.forEach((val, c) => {
      const addr = XLSX.utils.encode_cell({ r: rowIdx, c });
      const isPrice = c === priceColIdx;
      const isCenter =
        c === genderColIdx ||
        c === ageColIdx ||
        c === decisionColIdx ||
        (includePreference && c === prefColIdx);
      const isDecision = c === decisionColIdx;
      const isReason = c === reasonColIdx;

      let fillRgb = rowBg;
      let textRgb = '0F172A';
      let bold = false;

      if (isDecision) {
        bold = true;
        if (val === 'ซื้อ') {
          fillRgb = 'DCFCE7';
          textRgb = '166534';
        } else {
          fillRgb = 'FEE2E2';
          textRgb = '991B1B';
        }
      }

      // Write numeric price cell when a valid number is entered
      const parsedPrice = isPrice && val !== '-' ? Number(val) : NaN;
      if (isPrice && Number.isFinite(parsedPrice) && val.trim() !== '') {
        ws[addr] = {
          t: 'n',
          v: parsedPrice,
          z: '#,##0.##',
          s: {
            font: { name: FONT_NAME, sz: 11, color: { rgb: textRgb } },
            fill: { patternType: 'solid', fgColor: { rgb: fillRgb } },
            alignment: { vertical: 'center', horizontal: 'right' },
            border: THIN_BORDER,
            numFmt: '#,##0.##',
          },
        };
      } else {
        ws[addr] = {
          t: 's',
          v: val,
          s: {
            font: { name: FONT_NAME, sz: 11, bold, color: { rgb: textRgb } },
            fill: { patternType: 'solid', fgColor: { rgb: fillRgb } },
            alignment: {
              vertical: 'center',
              horizontal: isPrice ? 'center' : isCenter ? 'center' : 'left',
              wrapText: isReason,
            },
            border: THIN_BORDER,
          },
        };
      }

      const widthContribution = isReason
        ? Math.min(estimateThaiColumnWidth(val) + 4, 42)
        : estimateThaiColumnWidth(val) + 4;
      if (widthContribution > colWidths[c]) colWidths[c] = widthContribution;
    });
  });

  // Summary table header (Row 2, starting at K or L)
  summaryHeaders.forEach((header, offset) => {
    const c = summaryStartColIdx + offset;
    const addr = XLSX.utils.encode_cell({ r: 1, c });
    ws[addr] = {
      t: 's',
      v: header,
      s: {
        font: { name: FONT_NAME, sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { patternType: 'solid', fgColor: { rgb: '15803D' } },
        alignment: { vertical: 'center', horizontal: 'center' },
        border: HEADER_BORDER,
      },
    };
    trackWidth(c, header, 5);
  });

  // Summary table rows (Row 3..3+uniqueFlavors.length-1)
  const lastDataExcelRow = Math.max(3, 2 + sortedRecords.length); // N in 1-based Excel row numbering
  const decisionColLetter = colLetter(decisionColIdx); // 'H' or 'I'
  const sumFlavorCol = colLetter(summaryStartColIdx); // 'K' or 'L'
  const sumBuyCol = colLetter(summaryStartColIdx + 1); // 'L' or 'M'
  const sumNoBuyCol = colLetter(summaryStartColIdx + 2); // 'M' or 'N'
  const sumTotalCol = colLetter(summaryStartColIdx + 3); // 'N' or 'O'

  let grandBuy = 0;
  let grandNoBuy = 0;

  uniqueFlavors.forEach((flavor, idx) => {
    const rowIdx = 2 + idx; // 0-based
    const excelRow = rowIdx + 1; // 1-based (starts at 3)
    const isAlt = idx % 2 === 1;
    const rowBg = isAlt ? 'F8FAFC' : 'FFFFFF';

    const buyCount = sortedRecords.filter((r) => r.flavor === flavor && r.decision === 'ซื้อ').length;
    const noBuyCount = sortedRecords.filter((r) => r.flavor === flavor && r.decision === 'ไม่ซื้อ').length;
    const totalCount = buyCount + noBuyCount;
    const buyPct = totalCount === 0 ? 0 : buyCount / totalCount;

    grandBuy += buyCount;
    grandNoBuy += noBuyCount;

    // Flavor name cell
    ws[XLSX.utils.encode_cell({ r: rowIdx, c: summaryStartColIdx })] = {
      t: 's',
      v: flavor,
      s: {
        font: { name: FONT_NAME, sz: 11, bold: true, color: { rgb: '0F172A' } },
        fill: { patternType: 'solid', fgColor: { rgb: rowBg } },
        alignment: { vertical: 'center', horizontal: 'left' },
        border: THIN_BORDER,
      },
    };
    trackWidth(summaryStartColIdx, flavor, 5);

    // Buy count formula
    ws[XLSX.utils.encode_cell({ r: rowIdx, c: summaryStartColIdx + 1 })] = {
      t: 'n',
      f: `COUNTIFS($A$3:$A$${lastDataExcelRow}, ${sumFlavorCol}${excelRow}, $${decisionColLetter}$3:$${decisionColLetter}$${lastDataExcelRow}, "ซื้อ")`,
      v: buyCount,
      z: '#,##0',
      s: {
        font: { name: FONT_NAME, sz: 11, color: { rgb: '166534' }, bold: true },
        fill: { patternType: 'solid', fgColor: { rgb: rowBg } },
        alignment: { vertical: 'center', horizontal: 'right' },
        border: THIN_BORDER,
        numFmt: '#,##0',
      },
    };

    // No-buy count formula
    ws[XLSX.utils.encode_cell({ r: rowIdx, c: summaryStartColIdx + 2 })] = {
      t: 'n',
      f: `COUNTIFS($A$3:$A$${lastDataExcelRow}, ${sumFlavorCol}${excelRow}, $${decisionColLetter}$3:$${decisionColLetter}$${lastDataExcelRow}, "ไม่ซื้อ")`,
      v: noBuyCount,
      z: '#,##0',
      s: {
        font: { name: FONT_NAME, sz: 11, color: { rgb: '991B1B' } },
        fill: { patternType: 'solid', fgColor: { rgb: rowBg } },
        alignment: { vertical: 'center', horizontal: 'right' },
        border: THIN_BORDER,
        numFmt: '#,##0',
      },
    };

    // Total formula
    ws[XLSX.utils.encode_cell({ r: rowIdx, c: summaryStartColIdx + 3 })] = {
      t: 'n',
      f: `${sumBuyCol}${excelRow}+${sumNoBuyCol}${excelRow}`,
      v: totalCount,
      z: '#,##0',
      s: {
        font: { name: FONT_NAME, sz: 11, bold: true, color: { rgb: '0F172A' } },
        fill: { patternType: 'solid', fgColor: { rgb: rowBg } },
        alignment: { vertical: 'center', horizontal: 'right' },
        border: THIN_BORDER,
        numFmt: '#,##0',
      },
    };

    // % Buy formula
    ws[XLSX.utils.encode_cell({ r: rowIdx, c: summaryStartColIdx + 4 })] = {
      t: 'n',
      f: `IF(${sumTotalCol}${excelRow}=0, 0, ${sumBuyCol}${excelRow}/${sumTotalCol}${excelRow})`,
      v: buyPct,
      z: '0.0%',
      s: {
        font: { name: FONT_NAME, sz: 11, bold: true, color: { rgb: '0F766E' } },
        fill: { patternType: 'solid', fgColor: { rgb: rowBg } },
        alignment: { vertical: 'center', horizontal: 'right' },
        border: THIN_BORDER,
        numFmt: '0.0%',
      },
    };
  });

  // Grand total row for summary table
  let maxSummaryRowIdx = 1 + uniqueFlavors.length;
  if (uniqueFlavors.length > 0) {
    const totalRowIdx = 2 + uniqueFlavors.length;
    const totalExcelRow = totalRowIdx + 1;
    const lastFlavorExcelRow = 2 + uniqueFlavors.length;
    const grandTotal = grandBuy + grandNoBuy;
    const grandPct = grandTotal === 0 ? 0 : grandBuy / grandTotal;
    maxSummaryRowIdx = totalRowIdx;

    const totalStyleBase = {
      font: { name: FONT_NAME, sz: 11, bold: true, color: { rgb: '0F172A' } },
      fill: { patternType: 'solid', fgColor: { rgb: 'E2E8F0' } },
      border: THIN_BORDER,
    };

    ws[XLSX.utils.encode_cell({ r: totalRowIdx, c: summaryStartColIdx })] = {
      t: 's',
      v: 'รวมทั้งหมด',
      s: {
        ...totalStyleBase,
        alignment: { vertical: 'center', horizontal: 'left' },
      },
    };
    trackWidth(summaryStartColIdx, 'รวมทั้งหมด', 5);

    ws[XLSX.utils.encode_cell({ r: totalRowIdx, c: summaryStartColIdx + 1 })] = {
      t: 'n',
      f: `SUM(${sumBuyCol}3:${sumBuyCol}${lastFlavorExcelRow})`,
      v: grandBuy,
      z: '#,##0',
      s: {
        ...totalStyleBase,
        font: { ...totalStyleBase.font, color: { rgb: '166534' } },
        alignment: { vertical: 'center', horizontal: 'right' },
        numFmt: '#,##0',
      },
    };

    ws[XLSX.utils.encode_cell({ r: totalRowIdx, c: summaryStartColIdx + 2 })] = {
      t: 'n',
      f: `SUM(${sumNoBuyCol}3:${sumNoBuyCol}${lastFlavorExcelRow})`,
      v: grandNoBuy,
      z: '#,##0',
      s: {
        ...totalStyleBase,
        font: { ...totalStyleBase.font, color: { rgb: '991B1B' } },
        alignment: { vertical: 'center', horizontal: 'right' },
        numFmt: '#,##0',
      },
    };

    ws[XLSX.utils.encode_cell({ r: totalRowIdx, c: summaryStartColIdx + 3 })] = {
      t: 'n',
      f: `SUM(${sumTotalCol}3:${sumTotalCol}${lastFlavorExcelRow})`,
      v: grandTotal,
      z: '#,##0',
      s: {
        ...totalStyleBase,
        alignment: { vertical: 'center', horizontal: 'right' },
        numFmt: '#,##0',
      },
    };

    ws[XLSX.utils.encode_cell({ r: totalRowIdx, c: summaryStartColIdx + 4 })] = {
      t: 'n',
      f: `IF(${sumTotalCol}${totalExcelRow}=0, 0, ${sumBuyCol}${totalExcelRow}/${sumTotalCol}${totalExcelRow})`,
      v: grandPct,
      z: '0.0%',
      s: {
        ...totalStyleBase,
        font: { ...totalStyleBase.font, color: { rgb: '0F766E' } },
        alignment: { vertical: 'center', horizontal: 'right' },
        numFmt: '0.0%',
      },
    };
  }

  // Ensure sensible minimum widths
  colWidths[0] = Math.max(colWidths[0], 14); // รส
  colWidths[1] = Math.max(colWidths[1], 13); // แบรนด์
  colWidths[2] = Math.max(colWidths[2], 14); // ประเทศนำเข้า
  colWidths[3] = Math.max(colWidths[3], 12); // ราคา (บาท)
  colWidths[4] = Math.max(colWidths[4], 7);  // เพศ
  colWidths[5] = Math.max(colWidths[5], 10); // อายุ
  colWidths[6] = Math.max(colWidths[6], 14); // ชื่อ
  if (includePreference) {
    colWidths[7] = Math.max(colWidths[7], 13); // ชอบ/ไม่ชอบ
    colWidths[8] = Math.max(colWidths[8], 13); // ซื้อ/ไม่ซื้อ
    colWidths[9] = Math.max(colWidths[9], 26); // เหตุผล
  } else {
    colWidths[7] = Math.max(colWidths[7], 13); // ซื้อ/ไม่ซื้อ
    colWidths[8] = Math.max(colWidths[8], 26); // เหตุผล
  }
  colWidths[blankColIdx] = 4; // Blank separator
  colWidths[summaryStartColIdx] = Math.max(colWidths[summaryStartColIdx], 15);
  colWidths[summaryStartColIdx + 1] = Math.max(colWidths[summaryStartColIdx + 1], 9);
  colWidths[summaryStartColIdx + 2] = Math.max(colWidths[summaryStartColIdx + 2], 10);
  colWidths[summaryStartColIdx + 3] = Math.max(colWidths[summaryStartColIdx + 3], 9);
  colWidths[summaryStartColIdx + 4] = Math.max(colWidths[summaryStartColIdx + 4], 11);

  ws['!cols'] = colWidths.map((wch) => ({ wch }));

  // Row heights
  const maxRowIdx = Math.max(1 + sortedRecords.length, maxSummaryRowIdx, 2);
  ws['!rows'] = [
    { hpt: 30 }, // Row 1: Title
    { hpt: 24 }, // Row 2: Column headers
  ];

  // Worksheet range
  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: maxRowIdx, c: maxColIndex },
  });

  // Merge A1 across the main table
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: reasonColIdx } }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, EXCEL_SHEET_NAME);

  return {
    workbook: wb,
    filename: buildExportFilename(config),
    includePreference,
    sortedRecords,
    uniqueFlavors,
  };
}

export function exportTasteTestExcel(
  records: TasteRecord[],
  config: ProjectConfig
): string {
  const { workbook, filename } = buildTasteTestWorkbook(records, config);
  XLSX.writeFile(workbook, filename);
  return filename;
}
