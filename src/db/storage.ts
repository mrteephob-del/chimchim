import {
  createDefaultConfig,
  LEGACY_DEFAULT_FLAVORS,
  type FlavorSummaryRow,
  type ProjectConfig,
  type RecentTaster,
  type SavedTaster,
  type TasteRecord,
} from '../types';

const DB_NAME = 'chimchim_taste_test_db';
const DB_VERSION = 1;
const STORE_RECORDS = 'records';
const STORE_META = 'meta';
const META_CONFIG_KEY = 'project_config';

// LocalStorage mirror keys for fallback & instant synchronous resilience
const LS_RECORDS_KEY = 'chimchim_records_v1';
const LS_CONFIG_KEY = 'chimchim_config_v1';
const LS_MIGRATE_EMPTY_FLAVORS_KEY = 'chimchim_cleared_default_flavors_v1';

function isExactLegacyDefaultFlavors(flavors: string[]): boolean {
  return (
    flavors.length === LEGACY_DEFAULT_FLAVORS.length &&
    LEGACY_DEFAULT_FLAVORS.every((f, idx) => flavors[idx] === f)
  );
}

function migrateLegacyDefaultFlavors(
  cfg: ProjectConfig,
  markMigrated: boolean
): { config: ProjectConfig; changed: boolean } {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(LS_MIGRATE_EMPTY_FLAVORS_KEY) === '1') {
      return { config: cfg, changed: false };
    }
    const matched = isExactLegacyDefaultFlavors(cfg.flavors);
    if (markMigrated && typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_MIGRATE_EMPTY_FLAVORS_KEY, '1');
    }
    if (matched) {
      return {
        config: { ...cfg, flavors: [], flavorPrices: {} },
        changed: true,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { config: cfg, changed: false };
}

function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('IndexedDB timeout')), 1500);
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        const store = db.createObjectStore(STORE_RECORDS, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('flavor', 'flavor', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      resolve(request.result);
    };
    request.onerror = () => {
      clearTimeout(timer);
      reject(request.error);
    };
    request.onblocked = () => {
      clearTimeout(timer);
      reject(new Error('IndexedDB blocked'));
    };
  });
}

function mirrorRecordsToLocalStorage(records: TasteRecord[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_RECORDS_KEY, JSON.stringify(records));
    }
  } catch {
    // Ignore storage quota errors on mirror
  }
}

function mirrorConfigToLocalStorage(config: ProjectConfig): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_CONFIG_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage quota errors on mirror
  }
}

function normalizeRecord(raw: Partial<TasteRecord>): TasteRecord {
  return {
    id: raw.id ?? generateId(),
    flavor: raw.flavor ?? '',
    brand: raw.brand ?? '',
    originCountry: raw.originCountry ?? '',
    price: raw.price ?? '',
    gender: raw.gender === 'ญ' ? 'ญ' : 'ช',
    ageRange: raw.ageRange ?? '',
    tasterName: raw.tasterName ?? '',
    preference: raw.preference ?? '',
    deliciousnessScore:
      typeof raw.deliciousnessScore === 'number' &&
      raw.deliciousnessScore >= 1 &&
      raw.deliciousnessScore <= 5
        ? Math.round(raw.deliciousnessScore)
        : 0,
    decision: raw.decision === 'ไม่ซื้อ' ? 'ไม่ซื้อ' : 'ซื้อ',
    reason: raw.reason ?? '',
    createdAt: raw.createdAt ?? Date.now(),
    updatedAt: raw.updatedAt ?? raw.createdAt ?? Date.now(),
  };
}

function readRecordsFromLocalStorage(): TasteRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LS_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeRecord) : [];
  } catch {
    return [];
  }
}

function readConfigFromLocalStorage(): ProjectConfig | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LS_CONFIG_KEY);
    if (!raw) return null;
    const merged = { ...createDefaultConfig(), ...JSON.parse(raw) };
    const { config, changed } = migrateLegacyDefaultFlavors(merged, false);
    if (changed) {
      mirrorConfigToLocalStorage(config);
    }
    return config;
  } catch {
    return null;
  }
}

export function loadInitialSnapshot(): { config: ProjectConfig; records: TasteRecord[] } {
  return {
    config: readConfigFromLocalStorage() ?? createDefaultConfig(),
    records: readRecordsFromLocalStorage().sort((a, b) => b.createdAt - a.createdAt),
  };
}

export async function loadRecords(): Promise<TasteRecord[]> {
  if (!isIndexedDBAvailable()) {
    return readRecordsFromLocalStorage().sort((a, b) => b.createdAt - a.createdAt);
  }
  try {
    const db = await openDatabase();
    return await new Promise<TasteRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_RECORDS, 'readonly');
      const store = tx.objectStore(STORE_RECORDS);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as Partial<TasteRecord>[])
          .map(normalizeRecord)
          .sort((a, b) => b.createdAt - a.createdAt);
        db.close();
        resolve(rows);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return readRecordsFromLocalStorage().sort((a, b) => b.createdAt - a.createdAt);
  }
}

export async function saveRecord(record: TasteRecord): Promise<void> {
  if (isIndexedDBAvailable()) {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_RECORDS, 'readwrite');
        tx.objectStore(STORE_RECORDS).put(record);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch {
      // Fallback handled by mirror below
    }
  }
  const existing = readRecordsFromLocalStorage();
  const idx = existing.findIndex((r) => r.id === record.id);
  if (idx >= 0) {
    existing[idx] = record;
  } else {
    existing.unshift(record);
  }
  mirrorRecordsToLocalStorage(existing);
}

export async function deleteRecord(id: string): Promise<void> {
  if (isIndexedDBAvailable()) {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_RECORDS, 'readwrite');
        tx.objectStore(STORE_RECORDS).delete(id);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch {
      // Fallback handled by mirror below
    }
  }
  const existing = readRecordsFromLocalStorage().filter((r) => r.id !== id);
  mirrorRecordsToLocalStorage(existing);
}

export async function clearAllRecords(): Promise<void> {
  if (isIndexedDBAvailable()) {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_RECORDS, 'readwrite');
        tx.objectStore(STORE_RECORDS).clear();
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch {
      // Fallback handled by mirror below
    }
  }
  mirrorRecordsToLocalStorage([]);
}

export async function loadConfig(): Promise<ProjectConfig> {
  const defaults = createDefaultConfig();
  if (!isIndexedDBAvailable()) {
    return readConfigFromLocalStorage() ?? defaults;
  }
  try {
    const db = await openDatabase();
    const stored = await new Promise<ProjectConfig | null>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(META_CONFIG_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(req.result?.value ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
    if (stored) {
      const merged = { ...defaults, ...stored };
      const { config, changed } = migrateLegacyDefaultFlavors(merged, true);
      if (changed) {
        await saveConfig(config);
      }
      return config;
    }
    return readConfigFromLocalStorage() ?? defaults;
  } catch {
    return readConfigFromLocalStorage() ?? defaults;
  }
}

export async function saveConfig(config: ProjectConfig): Promise<void> {
  mirrorConfigToLocalStorage(config);
  if (!isIndexedDBAvailable()) return;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key: META_CONFIG_KEY, value: config });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Already saved to LocalStorage mirror
  }
}

export function getRecentTasters(
  records: TasteRecord[],
  limit = 16,
  savedTasters: SavedTaster[] = []
): RecentTaster[] {
  const map = new Map<string, RecentTaster>();

  // Saved tasters first (always available even before any taste records or after clearing records)
  for (const st of savedTasters) {
    const normalized = st.name.trim();
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        name: normalized,
        gender: st.gender,
        ageRange: st.ageRange ?? '',
        lastUsedAt: 0,
      });
    }
  }

  // Merge recent tasters from records (ordered by latest timestamp)
  const sorted = [...records].sort((a, b) => b.createdAt - a.createdAt);
  for (const rec of sorted) {
    const normalized = rec.tasterName.trim();
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        name: normalized,
        gender: rec.gender,
        ageRange: rec.ageRange ?? '',
        lastUsedAt: rec.createdAt,
      });
    } else if (rec.createdAt > existing.lastUsedAt) {
      map.set(key, {
        name: existing.name,
        gender: rec.gender,
        ageRange: rec.ageRange || existing.ageRange,
        lastUsedAt: rec.createdAt,
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
    .slice(0, limit);
}

export function computeFlavorSummary(
  records: TasteRecord[],
  configuredFlavors: string[] = []
): FlavorSummaryRow[] {
  const map = new Map<
    string,
    { buy: number; noBuy: number; scoreSum: number; scoreCount: number }
  >();

  for (const r of records) {
    const entry = map.get(r.flavor) ?? { buy: 0, noBuy: 0, scoreSum: 0, scoreCount: 0 };
    if (r.decision === 'ซื้อ') {
      entry.buy += 1;
    } else {
      entry.noBuy += 1;
    }
    if (r.deliciousnessScore && r.deliciousnessScore >= 1 && r.deliciousnessScore <= 5) {
      entry.scoreSum += r.deliciousnessScore;
      entry.scoreCount += 1;
    }
    map.set(r.flavor, entry);
  }

  const orderedFlavors: string[] = [];
  for (const f of configuredFlavors) {
    if (map.has(f) && !orderedFlavors.includes(f)) {
      orderedFlavors.push(f);
    }
  }
  for (const f of map.keys()) {
    if (!orderedFlavors.includes(f)) {
      orderedFlavors.push(f);
    }
  }

  return orderedFlavors.map((flavor) => {
    const counts = map.get(flavor)!;
    const total = counts.buy + counts.noBuy;
    return {
      flavor,
      buyCount: counts.buy,
      noBuyCount: counts.noBuy,
      totalCount: total,
      buyPercent: total === 0 ? 0 : counts.buy / total,
      avgDeliciousness:
        counts.scoreCount > 0 ? counts.scoreSum / counts.scoreCount : null,
    };
  });
}

export function getTastedFlavorsForTaster(
  records: TasteRecord[],
  tasterName: string
): Set<string> {
  const normalized = tasterName.trim().toLowerCase();
  const tasted = new Set<string>();
  if (!normalized) return tasted;
  for (const r of records) {
    if (r.tasterName.trim().toLowerCase() === normalized) {
      tasted.add(r.flavor);
    }
  }
  return tasted;
}

export function findNextUntastedFlavor(
  flavors: string[],
  currentFlavor: string,
  tastedFlavors: Set<string>
): string | null {
  if (flavors.length === 0) return null;
  const startIdx = Math.max(0, flavors.indexOf(currentFlavor));
  for (let offset = 1; offset <= flavors.length; offset++) {
    const candidate = flavors[(startIdx + offset) % flavors.length];
    if (!tastedFlavors.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
