import { describe, expect, it } from 'vitest';
import XLSX from 'xlsx-js-style';
import {
  computeFlavorSummary,
  findNextUntastedFlavor,
  getRecentTasters,
  getTastedFlavorsForTaster,
} from '../db/storage';
import {
  createDefaultConfig,
  getBlindSampleCode,
  getEffectiveFlavorPrice,
  type ProjectConfig,
  type TasteRecord,
} from '../types';
import {
  buildTasteTestWorkbook,
  EXCEL_SHEET_NAME,
} from './excelExport';
import {
  buildLineSummaryText,
  findWinningFlavor,
  getTopReasons,
} from './summaryCard';
import {
  buildSetupQrUrl,
  decodeResponseQr,
  decodeSetupFromHash,
  encodeResponseQr,
} from './qrCodec';

function makeRecord(overrides: Partial<TasteRecord> & { id: string }): TasteRecord {
  return {
    flavor: 'รสเผ็ดเกาหลี',
    brand: 'พาลโด',
    originCountry: 'เกาหลี',
    price: '45',
    gender: 'ญ',
    ageRange: '20-29',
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

  it('creates exact standard layout (A-I main, J blank, K-O summary) with brand, country, price, age and live formulas', () => {
    const records: TasteRecord[] = [
      makeRecord({ id: '1', flavor: 'รสดั้งเดิม', brand: 'พาลโด', originCountry: 'เกาหลี', price: '42', gender: 'ช', ageRange: '30-39', tasterName: 'ต้น', decision: 'ซื้อ', reason: 'คุ้มค่ากับราคา', createdAt: 100 }),
      makeRecord({ id: '2', flavor: 'รสเผ็ดเกาหลี', brand: 'ซัมยัง', originCountry: 'เกาหลี', price: '55.5', gender: 'ญ', ageRange: '20-29', tasterName: 'นุ่น', decision: 'ซื้อ', reason: 'เส้นนุ่ม, เข้มข้น', createdAt: 200 }),
      makeRecord({ id: '3', flavor: 'รสเผ็ดเกาหลี', brand: 'ซัมยัง', originCountry: 'เกาหลี', price: '55.5', gender: 'ช', ageRange: '40-49', tasterName: 'เอ', decision: 'ไม่ซื้อ', reason: 'เผ็ดเกินไป', createdAt: 300 }),
      makeRecord({ id: '4', flavor: 'รสดั้งเดิม', brand: 'พาลโด', originCountry: 'เกาหลี', price: '', gender: 'ญ', ageRange: '50-59', tasterName: 'เมย์', decision: 'ไม่ซื้อ', reason: 'แพงไป', createdAt: 400 }),
      makeRecord({ id: '5', flavor: 'รสเผ็ดเกาหลี', brand: 'ซัมยัง', originCountry: 'เกาหลี', price: '55', gender: 'ญ', ageRange: '60+', tasterName: 'บี', decision: 'ซื้อ', reason: 'รสชาติดี', createdAt: 500 }),
    ];

    const result = buildTasteTestWorkbook(records, baseConfig);
    expect(result.filename).toBe('ผลทดสอบชิม_สรุปผลการชิมบะหมี่พาลโด_08-12-26.xlsx');
    expect(result.includePreference).toBe(false);
    expect(result.workbook.SheetNames).toEqual([EXCEL_SHEET_NAME]);

    const ws = result.workbook.Sheets[EXCEL_SHEET_NAME];
    expect(ws['A1'].v).toBe('สรุปผลการชิมบะหมี่พาลโด วันที่ 08/12/26');
    expect(ws['A1'].s.font.bold).toBe(true);

    // Main headers A2:I2
    expect(ws['A2'].v).toBe('รส');
    expect(ws['B2'].v).toBe('แบรนด์');
    expect(ws['C2'].v).toBe('ประเทศนำเข้า');
    expect(ws['D2'].v).toBe('ราคา (บาท)');
    expect(ws['E2'].v).toBe('เพศ');
    expect(ws['F2'].v).toBe('อายุ');
    expect(ws['G2'].v).toBe('ชื่อ');
    expect(ws['H2'].v).toBe('ซื้อ/ไม่ซื้อ');
    expect(ws['I2'].v).toBe('เหตุผล');
    // Blank separator column J
    expect(ws['J2']).toBeUndefined();

    // Summary headers K2:O2
    expect(ws['K2'].v).toBe('รส');
    expect(ws['L2'].v).toBe('ซื้อ');
    expect(ws['M2'].v).toBe('ไม่ซื้อ');
    expect(ws['N2'].v).toBe('รวม');
    expect(ws['O2'].v).toBe('% ซื้อ');

    // Verify new data fields on row 3 (รสเผ็ดเกาหลี, ซัมยัง, เกาหลี, 55.5, ญ, 20-29, นุ่น)
    expect(ws['A3'].v).toBe('รสเผ็ดเกาหลี');
    expect(ws['B3'].v).toBe('ซัมยัง');
    expect(ws['C3'].v).toBe('เกาหลี');
    expect(ws['D3'].t).toBe('n');
    expect(ws['D3'].v).toBe(55.5);
    expect(ws['E3'].v).toBe('ญ');
    expect(ws['F3'].v).toBe('20-29');
    expect(ws['G3'].v).toBe('นุ่น');

    // Empty price falls back to '-'
    expect(ws['D7'].v).toBe('-');

    // Summary row 3 (รสเผ็ดเกาหลี: 2 buy, 1 no-buy, 3 total)
    expect(ws['K3'].v).toBe('รสเผ็ดเกาหลี');
    expect(ws['L3'].f).toBe('COUNTIFS($A$3:$A$7, K3, $H$3:$H$7, "ซื้อ")');
    expect(ws['L3'].v).toBe(2);
    expect(ws['M3'].f).toBe('COUNTIFS($A$3:$A$7, K3, $H$3:$H$7, "ไม่ซื้อ")');
    expect(ws['M3'].v).toBe(1);
    expect(ws['N3'].f).toBe('L3+M3');
    expect(ws['N3'].v).toBe(3);
    expect(ws['O3'].f).toBe('IF(N3=0, 0, L3/N3)');
    expect(ws['O3'].z).toBe('0.0%');
    expect(ws['O3'].v).toBeCloseTo(2 / 3);

    // Grand total row 5
    expect(ws['K5'].v).toBe('รวมทั้งหมด');
    expect(ws['L5'].f).toBe('SUM(L3:L4)');
    expect(ws['M5'].f).toBe('SUM(M3:M4)');
    expect(ws['N5'].f).toBe('SUM(N3:N4)');
    expect(ws['O5'].f).toBe('IF(N5=0, 0, L5/N5)');

    // Round-trip binary XLSX verification
    const buf = XLSX.write(result.workbook, { type: 'buffer', bookType: 'xlsx' });
    const parsed = XLSX.read(buf, { type: 'buffer' });
    expect(parsed.SheetNames).toEqual([EXCEL_SHEET_NAME]);
    const parsedWs = parsed.Sheets[EXCEL_SHEET_NAME];
    expect(parsedWs['L3'].f).toBe('COUNTIFS($A$3:$A$7, K3, $H$3:$H$7, "ซื้อ")');
    expect(parsedWs['O3'].f).toBe('IF(N3=0, 0, L3/N3)');
    expect(ws['!cols']?.length).toBe(15);
  });

  it('inserts ชอบ/ไม่ชอบ column and shifts summary formulas cleanly when preference is used', () => {
    const records: TasteRecord[] = [
      makeRecord({ id: '1', flavor: 'รสชีส', preference: 'ชอบ', decision: 'ซื้อ', createdAt: 100 }),
      makeRecord({ id: '2', flavor: 'รสชีส', preference: 'ไม่ชอบ', decision: 'ไม่ซื้อ', createdAt: 200 }),
    ];

    const result = buildTasteTestWorkbook(records, baseConfig);
    expect(result.includePreference).toBe(true);

    const ws = result.workbook.Sheets[EXCEL_SHEET_NAME];
    expect(ws['H2'].v).toBe('ชอบ/ไม่ชอบ');
    expect(ws['I2'].v).toBe('ซื้อ/ไม่ซื้อ');
    expect(ws['J2'].v).toBe('เหตุผล');
    expect(ws['K2']).toBeUndefined(); // blank separator
    expect(ws['L2'].v).toBe('รส');
    expect(ws['M2'].v).toBe('ซื้อ');
    expect(ws['M3'].f).toBe('COUNTIFS($A$3:$A$4, L3, $I$3:$I$4, "ซื้อ")');
    expect(ws['N3'].f).toBe('COUNTIFS($A$3:$A$4, L3, $I$3:$I$4, "ไม่ซื้อ")');
    expect(ws['O3'].f).toBe('M3+N3');
    expect(ws['P3'].f).toBe('IF(O3=0, 0, M3/O3)');
  });
});

describe('storage helpers', () => {
  it('deduplicates recent tasters ordered by latest timestamp including ageRange', () => {
    const records: TasteRecord[] = [
      makeRecord({ id: '1', tasterName: 'ต้น', gender: 'ช', ageRange: '20-29', createdAt: 100 }),
      makeRecord({ id: '2', tasterName: 'นุ่น', gender: 'ญ', ageRange: '30-39', createdAt: 200 }),
      makeRecord({ id: '3', tasterName: 'ต้น', gender: 'ช', ageRange: '30-39', createdAt: 300 }),
    ];
    const recent = getRecentTasters(records);
    expect(recent.map((r) => r.name)).toEqual(['ต้น', 'นุ่น']);
    expect(recent[0].gender).toBe('ช');
    expect(recent[0].ageRange).toBe('30-39');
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

  it('resolves per-flavor price cleanly', () => {
    const cfg: ProjectConfig = {
      ...createDefaultConfig(),
      flavorPrices: { รสชีส: '52' },
    };
    expect(getEffectiveFlavorPrice(cfg, 'รสชีส')).toBe('52');
    expect(getEffectiveFlavorPrice(cfg, 'รสดั้งเดิม')).toBe('');
  });

  it('tracks tasted flavors per taster and advances to the next untasted flavor', () => {
    const flavors = ['รสเผ็ดเกาหลี', 'รสดั้งเดิม', 'รสชีส'];
    const records: TasteRecord[] = [
      makeRecord({ id: '1', tasterName: 'พี่โม', flavor: 'รสเผ็ดเกาหลี' }),
      makeRecord({ id: '2', tasterName: 'จิน', flavor: 'รสชีส' }),
    ];
    const tastedMo = getTastedFlavorsForTaster(records, 'พี่โม');
    expect(Array.from(tastedMo)).toEqual(['รสเผ็ดเกาหลี']);
    expect(findNextUntastedFlavor(flavors, 'รสเผ็ดเกาหลี', tastedMo)).toBe('รสดั้งเดิม');

    tastedMo.add('รสดั้งเดิม');
    expect(findNextUntastedFlavor(flavors, 'รสดั้งเดิม', tastedMo)).toBe('รสชีส');

    tastedMo.add('รสชีส');
    expect(findNextUntastedFlavor(flavors, 'รสชีส', tastedMo)).toBeNull();
  });

  it('finds winning flavor, top reasons, and formats LINE summary text cleanly', () => {
    const records: TasteRecord[] = [
      makeRecord({ id: '1', flavor: 'รสเผ็ดเกาหลี', decision: 'ซื้อ', reason: 'เส้นนุ่ม, รสชาติดี' }),
      makeRecord({ id: '2', flavor: 'รสเผ็ดเกาหลี', decision: 'ซื้อ', reason: 'เส้นนุ่ม, เข้มข้น' }),
      makeRecord({ id: '3', flavor: 'รสชีส', decision: 'ไม่ซื้อ', reason: 'แพงไป' }),
    ];
    const cfg: ProjectConfig = {
      ...createDefaultConfig(),
      brand: 'พาลโด',
      originCountry: 'เกาหลี',
      flavorPrices: { รสเผ็ดเกาหลี: '45', รสชีส: '52' },
    };
    const summary = computeFlavorSummary(records, ['รสเผ็ดเกาหลี', 'รสชีส']);
    const winner = findWinningFlavor(summary);
    expect(winner?.flavor).toBe('รสเผ็ดเกาหลี');

    const reasons = getTopReasons(records, 3);
    expect(reasons[0]).toEqual({ tag: 'เส้นนุ่ม', count: 2 });

    const lineText = buildLineSummaryText(records, summary, cfg);
    expect(lineText).toContain('พาลโด');
    expect(lineText).toContain('🏆 อันดับ 1: รสเผ็ดเกาหลี');
    expect(lineText).toContain('เส้นนุ่ม (2)');
  });

  it('generates blind sample codes A, B, C and exports deliciousness AVERAGEIFS formula when rated', () => {
    const flavors = ['รสเผ็ดเกาหลี', 'รสชีส', 'รสต้มยำกุ้ง'];
    expect(getBlindSampleCode(flavors, 'รสเผ็ดเกาหลี')).toBe('ตัวอย่าง A');
    expect(getBlindSampleCode(flavors, 'รสชีส')).toBe('ตัวอย่าง B');
    expect(getBlindSampleCode(flavors, 'รสต้มยำกุ้ง')).toBe('ตัวอย่าง C');

    const records: TasteRecord[] = [
      makeRecord({ id: '1', flavor: 'รสชีส', deliciousnessScore: 5, decision: 'ซื้อ' }),
      makeRecord({ id: '2', flavor: 'รสชีส', deliciousnessScore: 3, decision: 'ไม่ซื้อ' }),
    ];
    const cfg: ProjectConfig = {
      ...createDefaultConfig(),
      flavors,
      includePreferenceInExcel: 'never',
    };
    const res = buildTasteTestWorkbook(records, cfg);
    expect(res.includeDeliciousness).toBe(true);
    const ws = res.workbook.Sheets[EXCEL_SHEET_NAME];
    // H2 = ความอร่อย (1-5), I2 = ซื้อ/ไม่ซื้อ, J2 = เหตุผล, K = blank, L..Q = summary
    expect(ws['H2'].v).toBe('ความอร่อย (1-5)');
    expect(ws['Q2'].v).toBe('เฉลี่ยอร่อย');
    expect(ws['Q3'].f).toBe('IFERROR(AVERAGEIFS($H$3:$H$4, $A$3:$A$4, L3), 0)');
    expect(ws['Q3'].v).toBe(4);
  });

  it('round-trips QR setup URLs and multi-flavor customer response QR codes with Thai text', () => {
    const cfg: ProjectConfig = {
      ...createDefaultConfig(),
      brand: 'พาลโด',
      originCountry: 'เกาหลี',
      testDate: '2026-12-16',
      flavors: ['รสเผ็ดเกาหลี', 'รสชีส'],
      flavorPrices: { รสเผ็ดเกาหลี: '45', รสชีส: '52' },
      blindMode: true,
    };

    const url = buildSetupQrUrl(cfg, 'https://mrteephob-del.github.io/chimchim/');
    const hash = url.slice(url.indexOf('#'));
    const decodedCfg = decodeSetupFromHash(hash);
    expect(decodedCfg).not.toBeNull();
    expect(decodedCfg?.brand).toBe('พาลโด');
    expect(decodedCfg?.originCountry).toBe('เกาหลี');
    expect(decodedCfg?.flavors).toEqual(['รสเผ็ดเกาหลี', 'รสชีส']);
    expect(decodedCfg?.flavorPrices).toEqual({ รสเผ็ดเกาหลี: '45', รสชีส: '52' });
    expect(decodedCfg?.blindMode).toBe(true);

    const recs: TasteRecord[] = [
      makeRecord({ id: 'r1', flavor: 'รสเผ็ดเกาหลี', tasterName: 'พี่โม', gender: 'ญ', ageRange: '20-29', preference: 'ชอบ', deliciousnessScore: 5, decision: 'ซื้อ', reason: 'เส้นนุ่ม, เข้มข้น' }),
      makeRecord({ id: 'r2', flavor: 'รสชีส', tasterName: 'พี่โม', gender: 'ญ', ageRange: '20-29', preference: 'เฉยๆ', deliciousnessScore: 3, decision: 'ไม่ซื้อ', reason: 'แพงไป' }),
    ];

    const qrCodeText = encodeResponseQr(recs);
    expect(qrCodeText.startsWith('CHIM2:')).toBe(true);

    // Works even when pasted inside a LINE message with surrounding Thai text
    const decodedRecs = decodeResponseQr(`ส่งผลชิมครับ\n${qrCodeText}\nขอบคุณครับ`);
    expect(decodedRecs).toHaveLength(2);
    expect(decodedRecs?.[0]).toMatchObject({
      id: 'r1',
      flavor: 'รสเผ็ดเกาหลี',
      tasterName: 'พี่โม',
      preference: 'ชอบ',
      deliciousnessScore: 5,
      decision: 'ซื้อ',
    });
    expect(decodedRecs?.[1]).toMatchObject({
      id: 'r2',
      flavor: 'รสชีส',
      preference: 'เฉยๆ',
      deliciousnessScore: 3,
      decision: 'ไม่ซื้อ',
    });
  });
});
