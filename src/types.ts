export type Gender = 'ช' | 'ญ';
export type PurchaseDecision = 'ซื้อ' | 'ไม่ซื้อ';
export type Preference = 'ชอบ' | 'ไม่ชอบ' | '';

export interface TasteRecord {
  id: string;
  flavor: string;
  gender: Gender;
  tasterName: string;
  preference: Preference;
  decision: PurchaseDecision;
  reason: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectConfig {
  projectName: string;
  testDate: string; // YYYY-MM-DD
  flavors: string[];
  quickTags: string[];
  showPreferenceField: boolean;
  includePreferenceInExcel: 'auto' | 'always' | 'never';
}

export interface RecentTaster {
  name: string;
  gender: Gender;
  lastUsedAt: number;
}

export interface FlavorSummaryRow {
  flavor: string;
  buyCount: number;
  noBuyCount: number;
  totalCount: number;
  buyPercent: number; // 0 to 1
}

export const DEFAULT_FLAVORS: string[] = [
  'รสเผ็ดเกาหลี',
  'รสดั้งเดิม',
  'รสชีส',
  'รสต้มยำกุ้ง',
];

export const DEFAULT_QUICK_TAGS: string[] = [
  'เส้นนุ่ม',
  'รสชาติดี',
  'คุ้มค่ากับราคา',
  'ไม่เผ็ดเกินไป',
  'เข้มข้น',
  'แพงไป',
  'เผ็ดเกินไป',
  'จืดไป',
];

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultConfig(): ProjectConfig {
  return {
    projectName: 'สรุปผลการชิมบะหมี่พาลโด',
    testDate: getTodayISO(),
    flavors: [...DEFAULT_FLAVORS],
    quickTags: [...DEFAULT_QUICK_TAGS],
    showPreferenceField: true,
    includePreferenceInExcel: 'auto',
  };
}
