export type Gender = 'ช' | 'ญ';
export type PurchaseDecision = 'ซื้อ' | 'ไม่ซื้อ';
export type Preference = 'ชอบ' | 'ไม่ชอบ' | '';
export type AgeRange = '20-29' | '30-39' | '40-49' | '50-59' | '60+' | '';

export const AGE_RANGES: Exclude<AgeRange, ''>[] = [
  '20-29',
  '30-39',
  '40-49',
  '50-59',
  '60+',
];

export interface TasteRecord {
  id: string;
  flavor: string;
  brand: string;
  originCountry: string;
  price: string; // numeric string e.g. "45" or "49.5", empty if omitted
  gender: Gender;
  ageRange: AgeRange;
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
  brand: string;
  originCountry: string;
  price: string; // default brand price
  flavors: string[];
  flavorPrices: Record<string, string>; // optional per-flavor price override
  countries: string[];
  quickTags: string[];
  showPreferenceField: boolean;
  includePreferenceInExcel: 'auto' | 'always' | 'never';
}

export interface RecentTaster {
  name: string;
  gender: Gender;
  ageRange: AgeRange;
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

export const DEFAULT_COUNTRIES: string[] = [
  'เกาหลี',
  'ญี่ปุ่น',
  'จีน',
  'ไทย',
  'ไต้หวัน',
  'เวียดนาม',
  'อินโดนีเซีย',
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

export function getEffectiveFlavorPrice(config: ProjectConfig, flavor: string): string {
  const override = config.flavorPrices?.[flavor]?.trim();
  if (override) return override;
  return config.price?.trim() ?? '';
}

export function createDefaultConfig(): ProjectConfig {
  return {
    projectName: 'สรุปผลการชิมบะหมี่พาลโด',
    testDate: getTodayISO(),
    brand: '',
    originCountry: '',
    price: '',
    flavors: [...DEFAULT_FLAVORS],
    flavorPrices: {},
    countries: [...DEFAULT_COUNTRIES],
    quickTags: [...DEFAULT_QUICK_TAGS],
    showPreferenceField: true,
    includePreferenceInExcel: 'auto',
  };
}
