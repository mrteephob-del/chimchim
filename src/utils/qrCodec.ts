import QRCode from 'qrcode';
import {
  createDefaultConfig,
  DEFAULT_QUICK_TAGS,
  type AgeRange,
  type Gender,
  type Preference,
  type ProjectConfig,
  type PurchaseDecision,
  type TasteRecord,
} from '../types';
import { formatDateThaiDisplay, sanitizeFilenameSegment } from './dateFormat';

export const QR_HASH_PREFIX = '#q=';
export const QR_RESPONSE_PREFIX = 'CHIM2:';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const b64 = padded + '='.repeat(padLen);
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(b64, 'base64').toString('utf8');
}

interface CompactSetupPayload {
  v: 1;
  p?: string;
  d: string;
  b?: string;
  c?: string;
  f: string[];
  fp?: Record<string, string>;
  t?: string[];
  bm?: 1;
}

function isSameStringArray(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, idx) => v === b[idx]);
}

export function encodeSetupPayload(config: ProjectConfig): string {
  const payload: CompactSetupPayload = {
    v: 1,
    d: config.testDate,
    f: config.flavors,
  };
  if (config.projectName && config.projectName !== 'ผลการทดลองชิม') {
    payload.p = config.projectName;
  }
  if (config.brand.trim()) payload.b = config.brand.trim();
  if (config.originCountry.trim()) payload.c = config.originCountry.trim();

  const nonEmptyPrices: Record<string, string> = {};
  for (const f of config.flavors) {
    const pr = config.flavorPrices?.[f]?.trim();
    if (pr) nonEmptyPrices[f] = pr;
  }
  if (Object.keys(nonEmptyPrices).length > 0) {
    payload.fp = nonEmptyPrices;
  }

  if (!isSameStringArray(config.quickTags, DEFAULT_QUICK_TAGS)) {
    payload.t = config.quickTags;
  }
  if (config.blindMode) {
    payload.bm = 1;
  }

  return toBase64Url(JSON.stringify(payload));
}

export function buildSetupQrUrl(config: ProjectConfig, baseUrl?: string): string {
  const originAndPath =
    baseUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://mrteephob-del.github.io/chimchim/');
  return `${originAndPath}${QR_HASH_PREFIX}${encodeSetupPayload(config)}`;
}

export function decodeSetupFromHash(hash: string): ProjectConfig | null {
  if (!hash || !hash.startsWith(QR_HASH_PREFIX)) return null;
  const encoded = hash.slice(QR_HASH_PREFIX.length).trim();
  if (!encoded) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as Partial<CompactSetupPayload>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.f) || parsed.f.length === 0) {
      return null;
    }
    const base = createDefaultConfig();
    return {
      ...base,
      projectName: typeof parsed.p === 'string' && parsed.p.trim() ? parsed.p : base.projectName,
      testDate: typeof parsed.d === 'string' && parsed.d ? parsed.d : base.testDate,
      brand: typeof parsed.b === 'string' ? parsed.b : '',
      originCountry: typeof parsed.c === 'string' ? parsed.c : '',
      flavors: parsed.f.filter((x): x is string => typeof x === 'string' && x.trim().length > 0),
      flavorPrices:
        parsed.fp && typeof parsed.fp === 'object' ? { ...parsed.fp } : {},
      quickTags:
        Array.isArray(parsed.t) && parsed.t.length > 0 ? parsed.t : [...DEFAULT_QUICK_TAGS],
      blindMode: parsed.bm === 1,
    };
  } catch {
    return null;
  }
}

type CompactRecordTuple = [
  string,           // 0: id
  string,           // 1: flavor
  string,           // 2: price
  Preference,       // 3: preference
  number,           // 4: deliciousnessScore (0..5)
  PurchaseDecision, // 5: decision
  string,           // 6: reason
  number,           // 7: createdAt
];

interface CompactResponsePayload {
  v: 2;
  b?: string;
  c?: string;
  n: string;
  g: Gender;
  a?: AgeRange;
  r: CompactRecordTuple[];
}

export function encodeResponseQr(records: TasteRecord[]): string {
  if (records.length === 0) return '';
  const first = records[0];
  const payload: CompactResponsePayload = {
    v: 2,
    n: first.tasterName,
    g: first.gender,
    r: records.map((rec) => [
      rec.id,
      rec.flavor,
      rec.price || '',
      rec.preference || '',
      rec.deliciousnessScore ?? 0,
      rec.decision,
      rec.reason || '',
      rec.createdAt,
    ]),
  };
  if (first.brand) payload.b = first.brand;
  if (first.originCountry) payload.c = first.originCountry;
  if (first.ageRange) payload.a = first.ageRange;

  return `${QR_RESPONSE_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeResponseQr(rawText: string): TasteRecord[] | null {
  if (!rawText) return null;
  const idx = rawText.indexOf(QR_RESPONSE_PREFIX);
  if (idx < 0) return null;

  // Extract token right after CHIM2: up to first whitespace
  const after = rawText.slice(idx + QR_RESPONSE_PREFIX.length).trim();
  const token = after.split(/\s+/)[0];
  if (!token) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(token)) as Partial<CompactResponsePayload>;
    if (
      !parsed ||
      parsed.v !== 2 ||
      typeof parsed.n !== 'string' ||
      !parsed.n.trim() ||
      !Array.isArray(parsed.r) ||
      parsed.r.length === 0
    ) {
      return null;
    }

    const gender: Gender = parsed.g === 'ญ' ? 'ญ' : 'ช';
    const ageRange: AgeRange = parsed.a ?? '';
    const brand = typeof parsed.b === 'string' ? parsed.b : '';
    const originCountry = typeof parsed.c === 'string' ? parsed.c : '';

    const decoded: TasteRecord[] = [];
    for (const tuple of parsed.r) {
      if (!Array.isArray(tuple) || tuple.length < 8) continue;
      const [id, flavor, price, preference, score, decision, reason, createdAt] = tuple;
      if (typeof id !== 'string' || typeof flavor !== 'string' || !flavor.trim()) continue;
      const validPref: Preference =
        preference === 'ชอบ' || preference === 'เฉยๆ' || preference === 'ไม่ชอบ'
          ? preference
          : '';
      const validDecision: PurchaseDecision = decision === 'ไม่ซื้อ' ? 'ไม่ซื้อ' : 'ซื้อ';
      const validScore =
        typeof score === 'number' && score >= 1 && score <= 5 ? Math.round(score) : 0;
      const ts = typeof createdAt === 'number' && createdAt > 0 ? createdAt : Date.now();

      decoded.push({
        id,
        flavor,
        brand,
        originCountry,
        price: typeof price === 'string' ? price : '',
        gender,
        ageRange,
        tasterName: parsed.n.trim(),
        preference: validPref,
        deliciousnessScore: validScore,
        decision: validDecision,
        reason: typeof reason === 'string' ? reason : '',
        createdAt: ts,
        updatedAt: ts,
      });
    }

    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

export async function generateQrDataUrl(text: string, width = 340): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export async function renderSetupQrPosterDataUrl(
  qrDataUrl: string,
  config: ProjectConfig
): Promise<string> {
  const W = 900;
  const H = 1140;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const fontStack =
    '"Sukhumvit Set", "Thonburi", "Sarabun", -apple-system, BlinkMacSystemFont, "Noto Sans Thai", sans-serif';

  // Soft pastel gradient background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#fdf2f8');
  bg.addColorStop(0.5, '#ffffff');
  bg.addColorStop(1, '#f0fdf4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top badge
  ctx.textAlign = 'center';
  ctx.fillStyle = '#db2777';
  ctx.font = `800 30px ${fontStack}`;
  ctx.fillText('🍜  ชิมชิม · TASTE TEST', W / 2, 92);

  // Main title
  ctx.fillStyle = '#0f172a';
  ctx.font = `900 50px ${fontStack}`;
  ctx.fillText('สแกนเพื่อร่วมชิมสินค้า', W / 2, 166);

  // Subtitle (hide brand if blind mode!)
  ctx.fillStyle = '#475569';
  ctx.font = `700 30px ${fontStack}`;
  const subText = config.blindMode
    ? `🙈 โหมดปิดตา · ${config.flavors.length} ตัวอย่าง · ${formatDateThaiDisplay(config.testDate)}`
    : `${config.brand ? `${config.brand} · ` : ''}${config.flavors.length} รสชาติ · ${formatDateThaiDisplay(config.testDate)}`;
  ctx.fillText(subText, W / 2, 224, W - 96);

  // White QR card container
  const cardX = 140;
  const cardY = 278;
  const cardSize = 620;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardSize, cardSize, 42);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Draw QR image inside card
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, cardX + 36, cardY + 36, cardSize - 72, cardSize - 72);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = qrDataUrl;
  });

  // Footer instructions
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 32px ${fontStack}`;
  ctx.fillText('1. เปิดกล้องมือถือสแกน QR นี้เพื่อตอบแบบชิม', W / 2, 982);
  ctx.fillStyle = '#16a34a';
  ctx.font = `700 28px ${fontStack}`;
  ctx.fillText('2. ตอบเสร็จแล้วแสดงหน้าจอ QR ให้พนักงานสแกน', W / 2, 1038);

  return canvas.toDataURL('image/png');
}

export function downloadQrPosterPng(dataUrl: string, config: ProjectConfig): string {
  const slug = sanitizeFilenameSegment(config.brand || 'ชิมสินค้า');
  const filename = `QR_ชิมสินค้า_${slug}_${config.testDate}.png`;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return filename;
}
