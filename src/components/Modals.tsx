import { useState } from 'react';
import { AlertTriangle, Plus, ShoppingBag, ThumbsDown, ThumbsUp, X, XCircle } from 'lucide-react';
import {
  AGE_RANGES,
  type AgeRange,
  type Gender,
  type Preference,
  type ProjectConfig,
  type PurchaseDecision,
  type TasteRecord,
} from '../types';

/* ---------- Add Single Item Modal (Flavor / Country / Quick Tag) ---------- */
interface AddTextModalProps {
  title: string;
  placeholder: string;
  submitLabel: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
}

export function AddTextModal({
  title,
  placeholder,
  submitLabel,
  onConfirm,
  onClose,
}: AddTextModalProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <input
              type="text"
              className="text-input"
              placeholder={placeholder}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoFocus
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="btn-primary" disabled={!value.trim()}>
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function sanitizePriceInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
}

/* ---------- Add Flavor Modal (with optional per-flavor price) ---------- */
interface AddFlavorModalProps {
  defaultBrandPrice: string;
  onConfirm: (flavor: string, priceOverride: string) => void;
  onClose: () => void;
}

export function AddFlavorModal({
  defaultBrandPrice,
  onConfirm,
  onClose,
}: AddFlavorModalProps) {
  const [flavor, setFlavor] = useState('');
  const [priceOverride, setPriceOverride] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = flavor.trim();
    if (!trimmed) return;
    onConfirm(trimmed, priceOverride.trim());
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">เพิ่มรสชาติใหม่</h2>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-field-label">ชื่อรสชาติ</label>
            <input
              type="text"
              className="text-input"
              placeholder="เช่น รสหม่าล่า, รสจาจังมยอน..."
              value={flavor}
              onChange={(e) => setFlavor(e.target.value)}
              autoFocus
            />
          </div>
          <div className="form-field">
            <label className="form-field-label">
              ราคาเฉพาะรสนี้ (เว้นว่าง = ใช้ราคาแบรนด์{defaultBrandPrice ? ` ${defaultBrandPrice} บาท` : ''})
            </label>
            <div className="price-input-wrap">
              <input
                type="text"
                inputMode="decimal"
                className="price-input"
                placeholder={defaultBrandPrice || '0'}
                value={priceOverride}
                onChange={(e) => setPriceOverride(sanitizePriceInput(e.target.value))}
              />
              <span className="price-unit">บาท</span>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="btn-primary" disabled={!flavor.trim()}>
              เพิ่มรสชาติ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- Project Settings Modal ---------- */
interface ProjectSettingsModalProps {
  config: ProjectConfig;
  onSave: (updated: ProjectConfig) => void;
  onClose: () => void;
}

export function ProjectSettingsModal({
  config,
  onSave,
  onClose,
}: ProjectSettingsModalProps) {
  const [projectName, setProjectName] = useState(config.projectName);
  const [testDate, setTestDate] = useState(config.testDate);
  const [brand, setBrand] = useState(config.brand);
  const [price, setPrice] = useState(config.price);
  const [originCountry, setOriginCountry] = useState(config.originCountry);
  const [flavors, setFlavors] = useState<string[]>(config.flavors);
  const [flavorPrices, setFlavorPrices] = useState<Record<string, string>>(
    () => ({ ...(config.flavorPrices ?? {}) })
  );
  const [newFlavor, setNewFlavor] = useState('');
  const [newFlavorPrice, setNewFlavorPrice] = useState('');
  const [countries, setCountries] = useState<string[]>(config.countries);
  const [newCountry, setNewCountry] = useState('');
  const [quickTags, setQuickTags] = useState<string[]>(config.quickTags);
  const [includePref, setIncludePref] = useState<ProjectConfig['includePreferenceInExcel']>(
    config.includePreferenceInExcel
  );

  const handlePriceChange = (raw: string) => {
    setPrice(sanitizePriceInput(raw));
  };

  const handleAddFlavor = () => {
    const trimmed = newFlavor.trim();
    if (!trimmed) return;
    if (!flavors.includes(trimmed)) {
      setFlavors([...flavors, trimmed]);
    }
    const cleanedPrice = newFlavorPrice.trim();
    if (cleanedPrice) {
      setFlavorPrices((prev) => ({ ...prev, [trimmed]: cleanedPrice }));
    }
    setNewFlavor('');
    setNewFlavorPrice('');
  };

  const handleRemoveFlavor = (flavorName: string) => {
    setFlavors(flavors.filter((x) => x !== flavorName));
    setFlavorPrices((prev) => {
      const next = { ...prev };
      delete next[flavorName];
      return next;
    });
  };

  const handleFlavorPriceChange = (flavorName: string, raw: string) => {
    const cleaned = sanitizePriceInput(raw);
    setFlavorPrices((prev) => {
      const next = { ...prev };
      if (cleaned) {
        next[flavorName] = cleaned;
      } else {
        delete next[flavorName];
      }
      return next;
    });
  };

  const handleAddCountry = () => {
    const trimmed = newCountry.trim();
    if (!trimmed) return;
    if (!countries.includes(trimmed)) {
      setCountries([...countries, trimmed]);
    }
    setOriginCountry(trimmed);
    setNewCountry('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalFlavors = flavors.length > 0 ? flavors : config.flavors;
    const prunedPrices: Record<string, string> = {};
    for (const f of finalFlavors) {
      const p = flavorPrices[f]?.trim();
      if (p) prunedPrices[f] = p;
    }
    onSave({
      ...config,
      projectName: projectName.trim() || 'สรุปผลการชิมสินค้า',
      testDate: testDate || config.testDate,
      brand: brand.trim(),
      price: price.trim(),
      originCountry,
      flavors: finalFlavors,
      flavorPrices: prunedPrices,
      countries: countries.length > 0 ? countries : config.countries,
      quickTags,
      includePreferenceInExcel: includePref,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">ตั้งค่ารอบการชิมและข้อมูลสินค้า</h2>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-field-label">ชื่อโปรเจกต์ / หัวข้อรายงาน (Cell A1 ใน Excel)</label>
            <input
              type="text"
              className="text-input"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="เช่น สรุปผลการชิมบะหมี่พาลโด"
            />
          </div>

          <div className="form-field">
            <label className="form-field-label">วันที่ทดสอบ</label>
            <input
              type="date"
              className="text-input"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
            />
          </div>

          <div className="brand-price-row">
            <div>
              <label className="form-field-label">ชื่อแบรนด์หลักในรอบนี้</label>
              <input
                type="text"
                className="compact-input"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="เช่น พาลโด, มาม่า..."
              />
            </div>
            <div>
              <label className="form-field-label">ราคาเริ่มต้นแบรนด์</label>
              <div className="price-input-wrap">
                <input
                  type="text"
                  inputMode="decimal"
                  className="price-input"
                  value={price}
                  onChange={(e) => handlePriceChange(e.target.value)}
                  placeholder="0"
                />
                <span className="price-unit">บาท</span>
              </div>
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">
              สินค้านำเข้าจากประเทศ {originCountry ? `(เลือก: ${originCountry})` : '(แตะเพื่อเลือก)'}
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="text-input"
                placeholder="เพิ่มประเทศใหม่..."
                value={newCountry}
                onChange={(e) => setNewCountry(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCountry();
                  }
                }}
              />
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '0 16px', flexShrink: 0 }}
                onClick={handleAddCountry}
              >
                <Plus size={18} />
              </button>
            </div>
            <div className="manage-list">
              {countries.map((c) => {
                const isSelected = originCountry === c;
                return (
                  <span
                    key={c}
                    className={`manage-chip selectable ${isSelected ? 'selected' : ''}`}
                  >
                    <button
                      type="button"
                      className="manage-chip-label"
                      onClick={() => setOriginCountry(isSelected ? '' : c)}
                    >
                      {c}
                    </button>
                    {countries.length > 1 && (
                      <button
                        type="button"
                        className="manage-chip-del"
                        onClick={() => {
                          setCountries(countries.filter((x) => x !== c));
                          if (originCountry === c) setOriginCountry('');
                        }}
                        aria-label={`ลบประเทศ ${c}`}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">
              รายการรสชาติในแบรนด์นี้ (ปรับราคาแยกรสได้)
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="compact-input"
                style={{ flex: 1 }}
                placeholder="เพิ่มรสชาติใหม่..."
                value={newFlavor}
                onChange={(e) => setNewFlavor(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddFlavor();
                  }
                }}
              />
              <div className="inline-price-box" style={{ width: 88 }}>
                <input
                  type="text"
                  inputMode="decimal"
                  className="inline-price-input"
                  style={{ height: 44, borderRadius: 11 }}
                  placeholder={price || 'ราคา'}
                  value={newFlavorPrice}
                  onChange={(e) => setNewFlavorPrice(sanitizePriceInput(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddFlavor();
                    }
                  }}
                />
                <span className="inline-price-unit">฿</span>
              </div>
              <button
                type="button"
                className="btn-primary"
                style={{ minHeight: 44, padding: '0 14px', flexShrink: 0, borderRadius: 11 }}
                onClick={handleAddFlavor}
                aria-label="เพิ่มรสชาติ"
              >
                <Plus size={18} />
              </button>
            </div>
            <div className="flavor-price-list">
              {flavors.map((f) => (
                <div key={f} className="flavor-price-row">
                  <span className="flavor-price-name">{f}</span>
                  <div className="flavor-price-controls">
                    <div className="inline-price-box">
                      <input
                        type="text"
                        inputMode="decimal"
                        className="inline-price-input"
                        placeholder={price || '-'}
                        value={flavorPrices[f] ?? ''}
                        onChange={(e) => handleFlavorPriceChange(f, e.target.value)}
                        aria-label={`ราคา ${f}`}
                      />
                      <span className="inline-price-unit">฿</span>
                    </div>
                    {flavors.length > 1 && (
                      <button
                        type="button"
                        className="manage-chip-del"
                        onClick={() => handleRemoveFlavor(f)}
                        aria-label={`ลบรสชาติ ${f}`}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">คอลัมน์ &ldquo;ชอบ/ไม่ชอบ&rdquo; ในไฟล์ Excel</label>
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${includePref === 'auto' ? 'active' : ''}`}
                onClick={() => setIncludePref('auto')}
              >
                อัตโนมัติ
              </button>
              <button
                type="button"
                className={`segmented-btn ${includePref === 'always' ? 'active' : ''}`}
                onClick={() => setIncludePref('always')}
              >
                แสดงเสมอ
              </button>
              <button
                type="button"
                className={`segmented-btn ${includePref === 'never' ? 'active' : ''}`}
                onClick={() => setIncludePref('never')}
              >
                ไม่แสดง
              </button>
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">จัดการ Quick Tags เหตุผล</label>
            <div className="manage-list">
              {quickTags.map((t) => (
                <span key={t} className="manage-chip">
                  <span>{t}</span>
                  <button
                    type="button"
                    className="manage-chip-del"
                    onClick={() => setQuickTags(quickTags.filter((x) => x !== t))}
                    aria-label={`ลบแท็ก ${t}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="btn-primary">
              บันทึกการตั้งค่า
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- Edit Record Modal ---------- */
interface EditRecordModalProps {
  record: TasteRecord;
  flavors: string[];
  countries: string[];
  onSave: (updated: TasteRecord) => void;
  onClose: () => void;
}

export function EditRecordModal({
  record,
  flavors,
  countries,
  onSave,
  onClose,
}: EditRecordModalProps) {
  const [flavor, setFlavor] = useState(record.flavor);
  const [brand, setBrand] = useState(record.brand);
  const [originCountry, setOriginCountry] = useState(record.originCountry);
  const [price, setPrice] = useState(record.price);
  const [gender, setGender] = useState<Gender>(record.gender);
  const [ageRange, setAgeRange] = useState<AgeRange>(record.ageRange);
  const [tasterName, setTasterName] = useState(record.tasterName);
  const [preference, setPreference] = useState<Preference>(record.preference);
  const [decision, setDecision] = useState<PurchaseDecision>(record.decision);
  const [reason, setReason] = useState(record.reason);

  const allFlavors = flavors.includes(record.flavor) ? flavors : [record.flavor, ...flavors];
  const allCountries =
    record.originCountry && !countries.includes(record.originCountry)
      ? [record.originCountry, ...countries]
      : countries;

  const handlePriceChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    setPrice(parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tasterName.trim()) return;
    onSave({
      ...record,
      flavor,
      brand: brand.trim(),
      originCountry,
      price: price.trim(),
      gender,
      ageRange,
      tasterName: tasterName.trim(),
      preference,
      decision,
      reason: reason.trim(),
      updatedAt: Date.now(),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">แก้ไขรายการบันทึก</h2>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-field-label">รสชาติ / สินค้า</label>
            <div className="chips-grid">
              {allFlavors.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`flavor-chip ${flavor === f ? 'selected' : ''}`}
                  style={{ minHeight: 40, padding: '8px 12px', fontSize: 14 }}
                  onClick={() => setFlavor(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="brand-price-row">
            <div>
              <label className="form-field-label">ชื่อแบรนด์</label>
              <input
                type="text"
                className="compact-input"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="เช่น พาลโด"
              />
            </div>
            <div>
              <label className="form-field-label">ราคาสินค้า</label>
              <div className="price-input-wrap">
                <input
                  type="text"
                  inputMode="decimal"
                  className="price-input"
                  value={price}
                  onChange={(e) => handlePriceChange(e.target.value)}
                  placeholder="0"
                />
                <span className="price-unit">บาท</span>
              </div>
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">สินค้านำเข้าจากประเทศ</label>
            <div className="option-chips-wrap">
              {allCountries.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`option-chip ${originCountry === c ? 'selected' : ''}`}
                  onClick={() => setOriginCountry(originCountry === c ? '' : c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">เพศ</label>
            <div className="gender-row" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`gender-btn ${gender === 'ช' ? 'selected-male' : ''}`}
                style={{ minHeight: 46 }}
                onClick={() => setGender('ช')}
              >
                ช (ชาย)
              </button>
              <button
                type="button"
                className={`gender-btn ${gender === 'ญ' ? 'selected-female' : ''}`}
                style={{ minHeight: 46 }}
                onClick={() => setGender('ญ')}
              >
                ญ (หญิง)
              </button>
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">ช่วงอายุ (ปี)</label>
            <div className="age-grid">
              {AGE_RANGES.map((range) => (
                <button
                  key={range}
                  type="button"
                  className={`age-btn ${ageRange === range ? 'selected' : ''}`}
                  onClick={() => setAgeRange(ageRange === range ? '' : range)}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">ชื่อผู้ชิม</label>
            <input
              type="text"
              className="text-input"
              value={tasterName}
              onChange={(e) => setTasterName(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-field-label">ความชอบ (ตัวเลือกเสริม)</label>
            <div className="pref-row">
              <button
                type="button"
                className={`pref-btn ${preference === 'ชอบ' ? 'selected-like' : ''}`}
                onClick={() => setPreference((p) => (p === 'ชอบ' ? '' : 'ชอบ'))}
              >
                <ThumbsUp size={16} />
                <span>ชอบ</span>
              </button>
              <button
                type="button"
                className={`pref-btn ${preference === 'ไม่ชอบ' ? 'selected-dislike' : ''}`}
                onClick={() => setPreference((p) => (p === 'ไม่ชอบ' ? '' : 'ไม่ชอบ'))}
              >
                <ThumbsDown size={16} />
                <span>ไม่ชอบ</span>
              </button>
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">การตัดสินใจซื้อ</label>
            <div className="decision-grid">
              <button
                type="button"
                className={`decision-card buy ${decision === 'ซื้อ' ? 'selected' : ''}`}
                style={{ minHeight: 64, flexDirection: 'row', fontSize: 16 }}
                onClick={() => setDecision('ซื้อ')}
              >
                <ShoppingBag size={20} />
                <span>ซื้อ</span>
              </button>
              <button
                type="button"
                className={`decision-card nobuy ${decision === 'ไม่ซื้อ' ? 'selected' : ''}`}
                style={{ minHeight: 64, flexDirection: 'row', fontSize: 16 }}
                onClick={() => setDecision('ไม่ซื้อ')}
              >
                <XCircle size={20} />
                <span>ไม่ซื้อ</span>
              </button>
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">เหตุผล</label>
            <textarea
              className="reason-textarea"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="btn-primary" disabled={!tasterName.trim()}>
              บันทึกการแก้ไข
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- Confirm Clear All Modal ---------- */
interface ConfirmClearModalProps {
  count: number;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmClearModal({
  count,
  onConfirm,
  onClose,
}: ConfirmClearModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: '#fee2e2',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AlertTriangle size={26} />
          </div>
          <h2 className="modal-title">ล้างข้อมูลทั้งหมดใช่หรือไม่?</h2>
          <p style={{ margin: 0, color: '#475569', fontSize: 14 }}>
            รายการผลชิมทั้งหมด <strong>{count} รายการ</strong> จะถูกลบออกจากเครื่องถาวร
            แนะนำให้กด Export Excel เก็บไว้ก่อนเริ่มรอบใหม่
          </p>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            ยกเลิก
          </button>
          <button type="button" className="btn-danger" onClick={onConfirm}>
            ยืนยันล้างข้อมูล
          </button>
        </div>
      </div>
    </div>
  );
}
