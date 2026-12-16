import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  Eye,
  Meh,
  Plus,
  ShoppingBag,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
  XCircle,
} from 'lucide-react';
import {
  AGE_RANGES,
  getBlindSampleCode,
  getEffectiveFlavorPrice,
  type AgeRange,
  type FlavorSummaryRow,
  type Gender,
  type Preference,
  type ProjectConfig,
  type PurchaseDecision,
  type SavedTaster,
  type TasteRecord,
} from '../types';
import { playCardFlip, playFanfare } from '../utils/sound';
import { DeliciousnessSlider } from './DeliciousnessSlider';

function sanitizePriceInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
}

/* ---------- Smooth Slide-Up & Swipe-Down Bottom Sheet Wrapper ---------- */
interface BottomSheetModalProps {
  title?: string;
  onClose: () => void;
  children: (requestClose: () => void) => ReactNode;
}

function BottomSheetModal({ title, onClose, children }: BottomSheetModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [viewportBox, setViewportBox] = useState<{ top: number; height: number } | null>(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return null;
    return {
      top: window.visualViewport.offsetTop,
      height: window.visualViewport.height,
    };
  });
  const startYRef = useRef(0);
  const closingRef = useRef(false);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setIsDragging(false);
    setDragY(0);
    setIsOpen(false);
    window.setTimeout(() => {
      onClose();
    }, 310);
  }, [onClose]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Double rAF guarantees initial translate3d(0, 100%, 0) paints before sliding up smoothly
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setIsOpen(true));
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    // Keep bottom sheet cleanly lifted above iOS/Android virtual keyboard
    const vv = window.visualViewport;
    const syncViewport = () => {
      if (!vv) return;
      setViewportBox({
        top: vv.offsetTop,
        height: vv.height,
      });
    };
    if (vv) {
      syncViewport();
      vv.addEventListener('resize', syncViewport);
      vv.addEventListener('scroll', syncViewport);
    }

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.removeEventListener('keydown', handleKeyDown);
      if (vv) {
        vv.removeEventListener('resize', syncViewport);
        vv.removeEventListener('scroll', syncViewport);
      }
      document.body.style.overflow = prevOverflow;
    };
  }, [requestClose]);

  const handlePointerDown = (e: React.PointerEvent) => {
    // Ignore button clicks inside header (like close X)
    if ((e.target as HTMLElement).closest('button')) return;
    startYRef.current = e.clientY;
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const delta = e.clientY - startYRef.current;
    setDragY(delta > 0 ? delta : 0);
  };

  const handlePointerEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragY > 95) {
      requestClose();
    } else {
      setDragY(0);
    }
  };

  const backdropStyle = viewportBox
    ? {
        top: `${viewportBox.top}px`,
        height: `${viewportBox.height}px`,
        bottom: 'auto',
      }
    : undefined;

  const sheetStyle =
    isDragging || dragY > 0
      ? { transform: `translate3d(0, ${dragY}px, 0)` }
      : undefined;

  return (
    <div
      className={`modal-backdrop ${isOpen ? 'open' : ''}`}
      style={backdropStyle}
      onClick={requestClose}
    >
      <div
        className={`modal-sheet ${isOpen ? 'open' : ''} ${isDragging ? 'dragging' : ''}`}
        style={sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="modal-drag-zone"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          <div className="modal-handle" aria-hidden="true" />
          {title && (
            <div className="modal-header">
              <h2 className="modal-title">{title}</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={requestClose}
                aria-label="ปิด"
              >
                <X size={18} />
              </button>
            </div>
          )}
        </div>
        {children(requestClose)}
      </div>
    </div>
  );
}

/* ---------- Add Single Item Modal (Quick Tag) ---------- */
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
    <BottomSheetModal title={title} onClose={onClose}>
      {(requestClose) => (
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-field">
              <input
                type="text"
                className="text-input"
                placeholder={placeholder}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
              />
            </div>
          </div>
          <div className="modal-footer">
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={requestClose}>
                ยกเลิก
              </button>
              <button type="submit" className="btn-primary" disabled={!value.trim()}>
                {submitLabel}
              </button>
            </div>
          </div>
        </form>
      )}
    </BottomSheetModal>
  );
}

/* ---------- Add Flavor Modal (with per-flavor price) ---------- */
interface AddFlavorModalProps {
  onConfirm: (flavor: string, priceOverride: string) => void;
  onClose: () => void;
}

export function AddFlavorModal({ onConfirm, onClose }: AddFlavorModalProps) {
  const [flavor, setFlavor] = useState('');
  const [priceOverride, setPriceOverride] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = flavor.trim();
    if (!trimmed) return;
    onConfirm(trimmed, priceOverride.trim());
  };

  return (
    <BottomSheetModal title="เพิ่มรสชาติใหม่" onClose={onClose}>
      {(requestClose) => (
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-field">
              <label className="form-field-label">ชื่อรสชาติ</label>
              <input
                type="text"
                className="text-input"
                placeholder="เช่น รสหม่าล่า, รสจาจังมยอน..."
                value={flavor}
                onChange={(e) => setFlavor(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
              />
            </div>
            <div className="form-field">
              <label className="form-field-label">ราคาสินค้า</label>
              <div className="price-input-wrap">
                <input
                  type="text"
                  inputMode="decimal"
                  className="price-input"
                  placeholder="0"
                  value={priceOverride}
                  onChange={(e) => setPriceOverride(sanitizePriceInput(e.target.value))}
                />
                <span className="price-unit">บาท</span>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={requestClose}>
                ยกเลิก
              </button>
              <button type="submit" className="btn-primary" disabled={!flavor.trim()}>
                เพิ่มรสชาติ
              </button>
            </div>
          </div>
        </form>
      )}
    </BottomSheetModal>
  );
}

/* ---------- Add Taster Profile Modal (+ เพิ่มชื่อ) ---------- */
interface AddTasterModalProps {
  initialName?: string;
  initialGender?: Gender | '';
  initialAgeRange?: AgeRange;
  onConfirm: (taster: SavedTaster) => void;
  onClose: () => void;
}

export function AddTasterModal({
  initialName = '',
  initialGender = '',
  initialAgeRange = '',
  onConfirm,
  onClose,
}: AddTasterModalProps) {
  const [name, setName] = useState(initialName);
  const [gender, setGender] = useState<Gender | ''>(initialGender);
  const [ageRange, setAgeRange] = useState<AgeRange>(initialAgeRange);

  const canSubmit = Boolean(name.trim() && gender);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !gender) return;
    onConfirm({
      name: trimmed,
      gender,
      ageRange,
    });
  };

  return (
    <BottomSheetModal title="เพิ่มรายชื่อผู้ชิม" onClose={onClose}>
      {(requestClose) => (
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-field">
              <label className="form-field-label">ชื่อผู้ชิม</label>
              <input
                type="text"
                className="text-input"
                placeholder="เช่น พี่โม, จิน, ต้น..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
              />
            </div>

            <div className="form-field">
              <label className="form-field-label">เพศ</label>
              <div className="gender-row" style={{ marginBottom: 0 }}>
                <button
                  type="button"
                  className={`gender-btn ${gender === 'ช' ? 'selected-male' : ''}`}
                  onClick={() => setGender('ช')}
                >
                  ช (ชาย)
                </button>
                <button
                  type="button"
                  className={`gender-btn ${gender === 'ญ' ? 'selected-female' : ''}`}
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
          </div>

          <div className="modal-footer">
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={requestClose}>
                ยกเลิก
              </button>
              <button type="submit" className="btn-primary" disabled={!canSubmit}>
                เพิ่มชื่อผู้ชิม
              </button>
            </div>
          </div>
        </form>
      )}
    </BottomSheetModal>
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
  const [savedTasters, setSavedTasters] = useState<SavedTaster[]>(
    () => [...(config.savedTasters ?? [])]
  );
  const [includePref, setIncludePref] = useState<ProjectConfig['includePreferenceInExcel']>(
    config.includePreferenceInExcel
  );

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
    const prunedPrices: Record<string, string> = {};
    for (const f of flavors) {
      const p = flavorPrices[f]?.trim();
      if (p) prunedPrices[f] = p;
    }
    onSave({
      ...config,
      projectName: projectName.trim() || 'ผลการทดลองชิม',
      testDate: testDate || config.testDate,
      brand: brand.trim(),
      price: '',
      originCountry,
      flavors,
      flavorPrices: prunedPrices,
      countries: countries.length > 0 ? countries : config.countries,
      quickTags,
      savedTasters,
      includePreferenceInExcel: includePref,
    });
  };

  return (
    <BottomSheetModal title="ตั้งค่ารอบการชิมและข้อมูลสินค้า" onClose={onClose}>
      {(requestClose) => (
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-field">
              <label className="form-field-label">ชื่อโปรเจกต์ / หัวข้อรายงาน (Cell A1 ใน Excel)</label>
              <input
                type="text"
                className="text-input"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="ผลการทดลองชิม"
              />
            </div>

            <div className="form-field">
              <label className="form-field-label">วันที่ทดสอบ</label>
              <input
                type="date"
                className="date-input"
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-field-label">ชื่อแบรนด์หลักในรอบนี้</label>
              <input
                type="text"
                className="text-input"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="เช่น พาลโด, มาม่า..."
              />
            </div>

            <div className="form-field">
              <label className="form-field-label">
                สินค้านำเข้าจากประเทศ {originCountry ? `(เลือก: ${originCountry})` : '(แตะเพื่อเลือก)'}
              </label>
              <div className="modal-inline-add">
                <input
                  type="text"
                  className="text-input"
                  style={{ flex: 1 }}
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
                  className="modal-add-icon-btn"
                  onClick={handleAddCountry}
                  aria-label="เพิ่มประเทศ"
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
              <div className="modal-inline-add">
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
                <div className="inline-price-box">
                  <input
                    type="text"
                    inputMode="decimal"
                    className="inline-price-input"
                    style={{ height: 44, borderRadius: 12 }}
                    placeholder="ราคา"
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
                  className="modal-add-icon-btn"
                  onClick={handleAddFlavor}
                  aria-label="เพิ่มรสชาติ"
                >
                  <Plus size={18} />
                </button>
              </div>
              <div className="flavor-price-list">
                {flavors.length === 0 ? (
                  <div
                    style={{
                      fontSize: 13,
                      color: 'var(--text-muted)',
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'var(--bg-subtle)',
                      border: '1px dashed var(--border-strong)',
                      textAlign: 'center',
                    }}
                  >
                    ยังไม่มีรายการรสชาติ — พิมพ์ชื่อรสชาติด้านบนแล้วกด + เพื่อเพิ่มเองได้เลย
                  </div>
                ) : (
                  flavors.map((f) => (
                    <div key={f} className="flavor-price-row">
                      <span className="flavor-price-name">{f}</span>
                      <div className="flavor-price-controls">
                        <div className="inline-price-box">
                          <input
                            type="text"
                            inputMode="decimal"
                            className="inline-price-input"
                            placeholder="ราคา"
                            value={flavorPrices[f] ?? ''}
                            onChange={(e) => handleFlavorPriceChange(f, e.target.value)}
                            aria-label={`ราคา ${f}`}
                          />
                          <span className="inline-price-unit">฿</span>
                        </div>
                        <button
                          type="button"
                          className="manage-chip-del"
                          onClick={() => handleRemoveFlavor(f)}
                          aria-label={`ลบรสชาติ ${f}`}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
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

            {savedTasters.length > 0 && (
              <div className="form-field">
                <label className="form-field-label">รายชื่อผู้ชิมที่บันทึกไว้</label>
                <div className="manage-list">
                  {savedTasters.map((st) => (
                    <span key={st.name.toLowerCase()} className="manage-chip">
                      <span>
                        {st.gender} {st.name}
                        {st.ageRange ? ` (${st.ageRange})` : ''}
                      </span>
                      <button
                        type="button"
                        className="manage-chip-del"
                        onClick={() =>
                          setSavedTasters(
                            savedTasters.filter(
                              (x) => x.name.toLowerCase() !== st.name.toLowerCase()
                            )
                          )
                        }
                        aria-label={`ลบชื่อผู้ชิม ${st.name}`}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={requestClose}>
                ยกเลิก
              </button>
              <button type="submit" className="btn-primary">
                บันทึกการตั้งค่า
              </button>
            </div>
          </div>
        </form>
      )}
    </BottomSheetModal>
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
  const [deliciousnessScore, setDeliciousnessScore] = useState<number>(
    record.deliciousnessScore ?? 0
  );
  const [decision, setDecision] = useState<PurchaseDecision>(record.decision);
  const [reason, setReason] = useState(record.reason);

  const allFlavors = flavors.includes(record.flavor) ? flavors : [record.flavor, ...flavors];
  const allCountries =
    record.originCountry && !countries.includes(record.originCountry)
      ? [record.originCountry, ...countries]
      : countries;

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
      deliciousnessScore,
      decision,
      reason: reason.trim(),
      updatedAt: Date.now(),
    });
  };

  return (
    <BottomSheetModal title="แก้ไขรายการบันทึก" onClose={onClose}>
      {(requestClose) => (
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-body">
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
                    onChange={(e) => setPrice(sanitizePriceInput(e.target.value))}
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
                  <ThumbsUp size={15} />
                  <span>ชอบ</span>
                </button>
                <button
                  type="button"
                  className={`pref-btn ${preference === 'เฉยๆ' ? 'selected-neutral' : ''}`}
                  onClick={() => setPreference((p) => (p === 'เฉยๆ' ? '' : 'เฉยๆ'))}
                >
                  <Meh size={15} />
                  <span>เฉยๆ</span>
                </button>
                <button
                  type="button"
                  className={`pref-btn ${preference === 'ไม่ชอบ' ? 'selected-dislike' : ''}`}
                  onClick={() => setPreference((p) => (p === 'ไม่ชอบ' ? '' : 'ไม่ชอบ'))}
                >
                  <ThumbsDown size={15} />
                  <span>ไม่ชอบ</span>
                </button>
              </div>
            </div>

            <div className="form-field">
              <label className="form-field-label">ระดับความอร่อย (1–5)</label>
              <DeliciousnessSlider
                value={deliciousnessScore}
                onChange={setDeliciousnessScore}
              />
            </div>

            <div className="form-field">
              <label className="form-field-label">การตัดสินใจซื้อ</label>
              <div className="decision-grid">
                <button
                  type="button"
                  className={`decision-card buy ${decision === 'ซื้อ' ? 'selected' : ''}`}
                  style={{ minHeight: 64, fontSize: 16 }}
                  onClick={() => setDecision('ซื้อ')}
                >
                  <ShoppingBag size={20} />
                  <span>ซื้อ</span>
                </button>
                <button
                  type="button"
                  className={`decision-card nobuy ${decision === 'ไม่ซื้อ' ? 'selected' : ''}`}
                  style={{ minHeight: 64, fontSize: 16 }}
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
          </div>

          <div className="modal-footer">
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={requestClose}>
                ยกเลิก
              </button>
              <button type="submit" className="btn-primary" disabled={!tasterName.trim()}>
                บันทึกการแก้ไข
              </button>
            </div>
          </div>
        </form>
      )}
    </BottomSheetModal>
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
    <BottomSheetModal onClose={onClose}>
      {(requestClose) => (
        <>
          <div className="modal-body" style={{ paddingTop: 14 }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 10,
              }}
            >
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
              <h2 className="modal-title" style={{ whiteSpace: 'normal' }}>
                ล้างข้อมูลทั้งหมดใช่หรือไม่?
              </h2>
              <p style={{ margin: 0, color: '#475569', fontSize: 14 }}>
                รายการผลชิมทั้งหมด <strong>{count} รายการ</strong> จะถูกลบออกจากเครื่องถาวร
                แนะนำให้กด Export Excel เก็บไว้ก่อนเริ่มรอบใหม่
              </p>
            </div>
          </div>

          <div className="modal-footer">
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={requestClose}>
                ยกเลิก
              </button>
              <button type="button" className="btn-danger" onClick={onConfirm}>
                ยืนยันล้างข้อมูล
              </button>
            </div>
          </div>
        </>
      )}
    </BottomSheetModal>
  );
}

/* ---------- Shareable Summary Card PNG Modal ---------- */
interface ShareSummaryModalProps {
  imageDataUrl: string;
  onDownloadPng: () => void;
  onCopyLine: () => void;
  onClose: () => void;
}

export function ShareSummaryModal({
  imageDataUrl,
  onDownloadPng,
  onCopyLine,
  onClose,
}: ShareSummaryModalProps) {
  return (
    <BottomSheetModal title="การ์ดสรุปผลพร้อมแชร์" onClose={onClose}>
      {() => (
        <>
          <div className="modal-body">
            <img
              src={imageDataUrl}
              alt="การ์ดสรุปผลการทดลองชิม"
              className="share-preview-img"
            />
          </div>
          <div className="modal-footer">
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary ripple-btn"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={onCopyLine}
              >
                <Copy size={16} />
                <span>คัดลอกส่ง LINE</span>
              </button>
              <button
                type="button"
                className="btn-primary ripple-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                }}
                onClick={onDownloadPng}
              >
                <Download size={16} />
                <span>บันทึกรูป PNG</span>
              </button>
            </div>
          </div>
        </>
      )}
    </BottomSheetModal>
  );
}

/* ---------- 3D Flip Blind Taste Test Reveal Modal ---------- */
interface BlindRevealModalProps {
  config: ProjectConfig;
  summaryRows: FlavorSummaryRow[];
  onRevealAllCelebration?: () => void;
  onClose: () => void;
}

export function BlindRevealModal({
  config,
  summaryRows,
  onRevealAllCelebration,
  onClose,
}: BlindRevealModalProps) {
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const allRevealed =
    config.flavors.length > 0 && config.flavors.every((f) => Boolean(revealed[f]));

  const toggleCard = (flavor: string) => {
    playCardFlip();
    setRevealed((prev) => ({ ...prev, [flavor]: !prev[flavor] }));
  };

  const handleRevealAll = () => {
    if (allRevealed) {
      setRevealed({});
      return;
    }
    playFanfare();
    onRevealAllCelebration?.();
    config.flavors.forEach((f, idx) => {
      window.setTimeout(() => {
        setRevealed((prev) => ({ ...prev, [f]: true }));
      }, idx * 120);
    });
  };

  return (
    <BottomSheetModal title="เฉลยรหัสตัวอย่าง (Blind Test)" onClose={onClose}>
      {(requestClose) => (
        <>
          <div className="modal-body">
            <p className="reveal-hint">
              แตะทีละการ์ดเพื่อพลิกเฉลยแบบ 3D หรือกดปุ่มด้านล่างเพื่อเปิดเฉลยพร้อมกันทั้งหมด
            </p>

            {config.flavors.length === 0 ? (
              <div className="empty-state">ยังไม่มีรายการรสชาติ</div>
            ) : (
              <div className="reveal-cards-grid">
                {config.flavors.map((flavor) => {
                  const code = getBlindSampleCode(config.flavors, flavor);
                  const isFlipped = Boolean(revealed[flavor]);
                  const price = getEffectiveFlavorPrice(config, flavor);
                  const row = summaryRows.find((r) => r.flavor === flavor);

                  return (
                    <button
                      key={flavor}
                      type="button"
                      className={`flip-card ${isFlipped ? 'flipped' : ''}`}
                      onClick={() => toggleCard(flavor)}
                    >
                      <div className="flip-card-inner">
                        {/* Mystery Front */}
                        <div className="flip-face flip-front">
                          <span className="flip-front-emoji">🙈</span>
                          <span className="flip-front-code">{code}</span>
                          <span className="flip-front-tap">
                            <Eye size={13} />
                            แตะเพื่อเฉลย
                          </span>
                        </div>

                        {/* Revealed Back */}
                        <div className="flip-face flip-back">
                          <span className="flip-back-code">{code} คือ</span>
                          <span className="flip-back-flavor">{flavor}</span>
                          <div className="flip-back-meta">
                            {config.brand && <span>{config.brand}</span>}
                            {price && <span>{price} บาท</span>}
                          </div>
                          {row && (
                            <span className="flip-back-stat">
                              ซื้อ {(row.buyPercent * 100).toFixed(0)}% ({row.buyCount}/{row.totalCount})
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={requestClose}>
                ปิด
              </button>
              <button
                type="button"
                className="btn-primary ripple-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  background: allRevealed
                    ? undefined
                    : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                }}
                onClick={handleRevealAll}
                disabled={config.flavors.length === 0}
              >
                <Sparkles size={16} />
                <span>{allRevealed ? 'คว่ำการ์ดทั้งหมด' : 'เฉลยทั้งหมด!'}</span>
              </button>
            </div>
          </div>
        </>
      )}
    </BottomSheetModal>
  );
}
