import { describe, expect, it } from 'vitest';
import XLSX from 'xlsx-js-style';
import { computeFlavorSummary, getRecentTasters } from '../db/storage';
import { createDefaultConfig, type ProjectConfig, type TasteRecord } from '../types';
import {
  buildTasteTestWorkbook,
  EXCEL_SHEET_NAME,
} from './excelExport';

function makeRecord(overrides: Partial<TasteRecord> & { id: string }): TasteRecord {
  return {
    flavor: 'รสเผ็ดเกาหลี',
    gender: 'ญ',
    tasterName: 'นุ่น',
    preference: '',
    decision: 'ซื้อ',
    reason: 'เส้นนุ่ม, รสชาติดี',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    ...overrides,
  };
}

describe('buildTasteTestWorkbook', () => {
  const baseConfig: ProjectConfig = {
    ...createDefaultConfig(),
    projectName: 'สรุปผลการชิมบะหมี่พาลโด',
    testDate: '2026-12-08',
    flavors: ['รสเผ็ดเกาหลี', 'รสดั้งเดิม', 'รสชีส'],
    includePreferenceInExcel: 'auto',
  };

  it('creates exact standard layout (A-E main, F blank, G-K summary) with live Excel formulas', () => {
    const records: TasteRecord[] = [
      makeRecord({ id: '1', flavor: 'รสดั้งเดิม', gender: 'ช', tasterName: 'ต้น', decision: 'ซื้อ', reason: 'คุ้มค่ากับราคา', createdAt: 100 }),
      makeRecord({ id: '2', flavor: 'รสเผ็ดเกาหลี', gender: 'ญ', tasterName: 'นุ่น', decision: 'ซื้อ', reason: 'เส้นนุ่ม, เข้มข้น', createdAt: 200 }),
      makeRecord({ id: '3', flavor: 'รสเผ็ดเกาหลี', gender: 'ช', tasterName: 'เอ', decision: 'ไม่ซื้อ', reason: 'เผ็ดเกินไป', createdAt: 300 }),
      makeRecord({ id: '4', flavor: 'รสดั้งเดิม', gender: 'ญ', tasterName: 'เมย์', decision: 'ไม่ซื้อ', reason: 'แพงไป', createdAt: 400 }),
      makeRecord({ id: '5', flavor: 'รสเผ็ดเกาหลี', gender: 'ญ', tasterName: 'บี', decision: 'ซื้อ', reason: 'รสชาติดี', createdAt: 500 }),
    ];

    const result = buildTasteTestWorkbook(records, baseConfig);
    expect(result.filename).toBe('ผลทดสอบชิม_สรุปผลการชิมบะหมี่พาลโด_08-12-26.xlsx');
    expect(result.includePreference).toBe(false);
    expect(result.workbook.SheetNames).toEqual([EXCEL_SHEET_NAME]);

    const ws = result.workbook.Sheets[EXCEL_SHEET_NAME];
    expect(ws['A1'].v).toBe('สรุปผลการชิมบะหมี่พาลโด วันที่ 08/12/26');
    expect(ws['A1'].s.font.bold).toBe(true);

    // Main headers A2:E2
    expect(ws['A2'].v).toBe('รส');
    expect(ws['B2'].v).toBe('เพศ');
    expect(ws['C2'].v).toBe('ชื่อ');
    expect(ws['D2'].v).toBe('ซื้อ/ไม่ซื้อ');
    expect(ws['E2'].v).toBe('เหตุผล');
    // Blank separator column F
    expect(ws['F2']).toBeUndefined();

    // Summary headers G2:K2
    expect(ws['G2'].v).toBe('รส');
    expect(ws['H2'].v).toBe('ซื้อ');
    expect(ws['I2'].v).toBe('ไม่ซื้อ');
    expect(ws['J2'].v).toBe('รวม');
    expect(ws['K2'].v).toBe('% ซื้อ');

    // Data sorted by configured flavor order: รสเผ็ดเกาหลี (rows 3..5), รสดั้งเดิม (rows 6..7)
    expect(ws['A3'].v).toBe('รสเผ็ดเกาหลี');
    expect(ws['A4'].v).toBe('รสเผ็ดเกาหลี');
    expect(ws['A5'].v).toBe('รสเผ็ดเกาหลี');
    expect(ws['A6'].v).toBe('รสดั้งเดิม');
    expect(ws['A7'].v).toBe('รสดั้งเดิม');

    // Summary row 3 (รสเผ็ดเกาหลี: 2 buy, 1 no-buy, 3 total)
    expect(ws['G3'].v).toBe('รสเผ็ดเกาหลี');
    expect(ws['H3'].f).toBe('COUNTIFS($A$3:$A$7, G3, $D$3:$D$7, "ซื้อ")');
    expect(ws['H3'].v).toBe(2);
    expect(ws['I3'].f).toBe('COUNTIFS($A$3:$A$7, G3, $D$3:$D$7, "ไม่ซื้อ")');
    expect(ws['I3'].v).toBe(1);
    expect(ws['J3'].f).toBe('H3+I3');
    expect(ws['J3'].v).toBe(3);
    expect(ws['K3'].f).toBe('IF(J3=0, 0, H3/J3)');
    expect(ws['K3'].z).toBe('0.0%');
    expect(ws['K3'].v).toBeCloseTo(2 / 3);

    // Summary row 4 (รสดั้งเดิม: 1 buy, 1 no-buy, 2 total)
    expect(ws['G4'].v).toBe('รสดั้งเดิม');
    expect(ws['H4'].f).toBe('COUNTIFS($A$3:$A$7, G4, $D$3:$D$7, "ซื้อ")');
    expect(ws['I4'].f).toBe('COUNTIFS($A$3:$A$7, G4, $D$3:$D$7, "ไม่ซื้อ")');
    expect(ws['J4'].f).toBe('H4+I4');
    expect(ws['K4'].f).toBe('IF(J4=0, 0, H4/J4)');

    // Grand total row 5
    expect(ws['G5'].v).toBe('รวมทั้งหมด');
    expect(ws['H5'].f).toBe('SUM(H3:H4)');
    expect(ws['I5'].f).toBe('SUM(I3:I4)');
    expect(ws['J5'].f).toBe('SUM(J3:J4)');
    expect(ws['K5'].f).toBe('IF(J5=0, 0, H5/J5)');

    // Round-trip binary XLSX verification
    const buf = XLSX.write(result.workbook, { type: 'buffer', bookType: 'xlsx' });
    const parsed = XLSX.read(buf, { type: 'buffer' });
    expect(parsed.SheetNames).toEqual([EXCEL_SHEET_NAME]);
    const parsedWs = parsed.Sheets[EXCEL_SHEET_NAME];
    expect(parsedWs['H3'].f).toBe('COUNTIFS($A$3:$A$7, G3, $D$3:$D$7, "ซื้อ")');
    expect(parsedWs['K3'].f).toBe('IF(J3=0, 0, H3/J3)');
    expect(ws['!cols']?.length).toBe(11);
  });

  it('inserts ชอบ/ไม่ชอบ column and shifts summary formulas cleanly when preference is used', () => {
    const records: TasteRecord[] = [
      makeRecord({ id: '1', flavor: 'รสชีส', preference: 'ชอบ', decision: 'ซื้อ', createdAt: 100 }),
      makeRecord({ id: '2', flavor: 'รสชีส', preference: 'ไม่ชอบ', decision: 'ไม่ซื้อ', createdAt: 200 }),
    ];

    const result = buildTasteTestWorkbook(records, baseConfig);
    expect(result.includePreference).toBe(true);

    const ws = result.workbook.Sheets[EXCEL_SHEET_NAME];
    expect(ws['D2'].v).toBe('ชอบ/ไม่ชอบ');
    expect(ws['E2'].v).toBe('ซื้อ/ไม่ซื้อ');
    expect(ws['F2'].v).toBe('เหตุผล');
    expect(ws['G2']).toBeUndefined(); // blank separator
    expect(ws['H2'].v).toBe('รส');
    expect(ws['I2'].v).toBe('ซื้อ');
    expect(ws['I3'].f).toBe('COUNTIFS($A$3:$A$4, H3, $E$3:$E$4, "ซื้อ")');
    expect(ws['J3'].f).toBe('COUNTIFS($A$3:$A$4, H3, $E$3:$E$4, "ไม่ซื้อ")');
    expect(ws['K3'].f).toBe('I3+J3');
    expect(ws['L3'].f).toBe('IF(K3=0, 0, I3/K3)');
  });
});

describe('storage helpers', () => {
  it('deduplicates recent tasters ordered by latest timestamp', () => {
    const records: TasteRecord[] = [
      makeRecord({ id: '1', tasterName: 'ต้น', gender: 'ช', createdAt: 100 }),
      makeRecord({ id: '2', tasterName: 'นุ่น', gender: 'ญ', createdAt: 200 }),
      makeRecord({ id: '3', tasterName: 'ต้น', gender: 'ช', createdAt: 300 }),
    ];
    const recent = getRecentTasters(records);
    expect(recent.map((r) => r.name)).toEqual(['ต้น', 'นุ่น']);
    expect(recent[0].gender).toBe('ช');
  });

  it('computes real-time flavor summary accurately', () => {
    const records: TasteRecord[] = [
      makeRecord({ id: '1', flavor: 'รสเผ็ดเกาหลี', decision: 'ซื้อ' }),
      makeRecord({ id: '2', flavor: 'รสเผ็ดเกาหลี', decision: 'ซื้อ' }),
      makeRecord({ id: '3', flavor: 'รสเผ็ดเกาหลี', decision: 'ไม่ซื้อ' }),
    ];
    const summary = computeFlavorSummary(records, ['รสเผ็ดเกาหลี']);
    expect(summary).toHaveLength(1);
    expect(summary[0]).toMatchObject({
      flavor: 'รสเผ็ดเกาหลี',
      buyCount: 2,
      noBuyCount: 1,
      totalCount: 3,
    });
    expect(summary[0].buyPercent).toBeCloseTo(2 / 3);
  });
});
