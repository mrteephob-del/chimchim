import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Pin,
  Plus,
  Settings2,
  ShoppingBag,
  ThumbsDown,
  ThumbsUp,
  X,
  XCircle,
} from 'lucide-react';
import { getTastedFlavorsForTaster } from '../db/storage';
import {
  AGE_RANGES,
  getEffectiveFlavorPrice,
  type AgeRange,
  type Gender,
  type Preference,
  type ProjectConfig,
  type PurchaseDecision,
  type RecentTaster,
  type TasteRecord,
} from '../types';

export interface EntryFormPayload {
  flavor: string;
  gender: Gender;
  ageRange: AgeRange;
  tasterName: string;
  preference: Preference;
  decision: PurchaseDecision;
  reason: string;
  autoAdvance: boolean;
}

interface EntryFormProps {
  config: ProjectConfig;
  records: TasteRecord[];
  recentTasters: RecentTaster[];
  selectedFlavor: string;
  onSelectFlavor: (flavor: string) => void;
  onOpenProjectSettings: () => void;
  onOpenAddFlavor: () => void;
  onOpenAddQuickTag: () => void;
  onSubmit: (payload: EntryFormPayload) => void;
  onValidationError: (message: string) => void;
}

export function EntryForm({
  config,
  records,
  recentTasters,
  selectedFlavor,
  onSelectFlavor,
  onOpenProjectSettings,
  onOpenAddFlavor,
  onOpenAddQuickTag,
  onSubmit,
  onValidationError,
}: EntryFormProps) {
  const [gender, setGender] = useState<Gender | ''>('');
  const [ageRange, setAgeRange] = useState<AgeRange>('');
  const [tasterName, setTasterName] = useState('');
  const [pinTaster, setPinTaster] = useState(false);
  const [preference, setPreference] = useState<Preference>('');
  const [decision, setDecision] = useState<PurchaseDecision | ''>('');
  const [reason, setReason] = useState('');
  const [missingSection, setMissingSection] = useState<string | null>(null);

  const hasProductMeta = Boolean(config.brand || config.originCountry || config.price);
  const activeFlavorPrice = getEffectiveFlavorPrice(config, selectedFlavor);

  const tastedFlavors = useMemo(
    () => getTastedFlavorsForTaster(records, tasterName),
    [records, tasterName]
  );

  const tastedInConfiguredCount = useMemo(
    () => config.flavors.filter((f) => tastedFlavors.has(f)).length,
    [config.flavors, tastedFlavors]
  );

  const handleSelectRecent = (taster: RecentTaster) => {
    setTasterName(taster.name);
    setGender(taster.gender);
    if (taster.ageRange) {
      setAgeRange(taster.ageRange);
    }
    if (missingSection === 'person') setMissingSection(null);
  };

  const isTagActive = (tag: string): boolean => {
    const parts = reason
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.includes(tag);
  };

  const handleToggleQuickTag = (tag: string) => {
    const parts = reason
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.includes(tag)) {
      setReason(parts.filter((p) => p !== tag).join(', '));
    } else {
      setReason([...parts, tag].join(', '));
    }
  };

  const handleSave = () => {
    if (!selectedFlavor) {
      setMissingSection('flavor');
      onValidationError('กรุณาเลือกรสชาติที่ชิม');
      return;
    }
    if (!gender) {
      setMissingSection('person');
      onValidationError('กรุณาเลือกเพศ (ช / ญ)');
      return;
    }
    const trimmedName = tasterName.trim();
    if (!trimmedName) {
      setMissingSection('person');
      onValidationError('กรุณากรอกชื่อผู้ชิม');
      return;
    }
    if (!decision) {
      setMissingSection('decision');
      onValidationError('กรุณาเลือกการตัดสินใจ "ซื้อ" หรือ "ไม่ซื้อ"');
      return;
    }

    setMissingSection(null);
    onSubmit({
      flavor: selectedFlavor,
      gender,
      ageRange,
      tasterName: trimmedName,
      preference,
      decision,
      reason: reason.trim(),
      autoAdvance: pinTaster,
    });

    // Clear only reason, decision, and preference
    setReason('');
    setDecision('');
    setPreference('');
    if (!pinTaster) {
      setTasterName('');
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSave();
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
    >
      {/* Active Brand & Multi-Flavor Bar */}
      <section className={`section-card sample-strip-card ${missingSection === 'flavor' ? 'error-ring' : ''}`}>
        <div className="sample-strip-top">
          <div className="product-bar-summary">
            {hasProductMeta ? (
              <>
                {config.brand && <span className="product-summary-pill">{config.brand}</span>}
                {config.originCountry && (
                  <span className="product-summary-pill">{config.originCountry}</span>
                )}
                {!config.brand && !config.originCountry && config.price && (
                  <span className="product-summary-pill price">{config.price} บาท</span>
                )}
              </>
            ) : (
              <span className="product-summary-empty">ตั้งค่าแบรนด์ · ประเทศ · ราคา</span>
            )}
            {tasterName.trim() && tastedInConfiguredCount > 0 && (
              <span className="taster-progress-pill">
                ชิมแล้ว {tastedInConfiguredCount}/{config.flavors.length} รส
              </span>
            )}
          </div>
          <button
            type="button"
            className="product-bar-action"
            onClick={onOpenProjectSettings}
          >
            <Settings2 size={13} />
            <span>ตั้งค่าสินค้า</span>
          </button>
        </div>

        <div className="chips-grid">
          {config.flavors.map((flavor) => {
            const active = selectedFlavor === flavor;
            const tasted = tastedFlavors.has(flavor);
            const flavorPrice = getEffectiveFlavorPrice(config, flavor);
            return (
              <button
                key={flavor}
                type="button"
                className={`flavor-chip ${active ? 'selected' : ''} ${tasted ? 'tasted' : ''}`}
                onClick={() => {
                  onSelectFlavor(flavor);
                  if (missingSection === 'flavor') setMissingSection(null);
                }}
              >
                {active ? (
                  <Check size={14} strokeWidth={2.8} />
                ) : tasted ? (
                  <span className="tasted-dot" title="ผู้ชิมคนนี้ชิมรสนี้แล้ว" />
                ) : null}
                <span>{flavor}</span>
                {flavorPrice && <span className="flavor-chip-price">{flavorPrice}฿</span>}
              </button>
            );
          })}
          <button
            type="button"
            className="add-chip-btn"
            onClick={onOpenAddFlavor}
          >
            <Plus size={14} />
            <span>เพิ่มรส</span>
          </button>
        </div>
      </section>

      {/* 1. ผู้ชิม */}
      <section className={`section-card ${missingSection === 'person' ? 'error-ring' : ''}`}>
        <div className="section-header">
          <div className="section-title-group">
            <span className="step-num">1</span>
            <span className="section-label">ผู้ชิม</span>
          </div>
          <button
            type="button"
            className={`pin-taster-btn ${pinTaster ? 'active' : ''}`}
            onClick={() => setPinTaster((prev) => !prev)}
            title="คงชื่อผู้ชิมและเลื่อนไปรสชาติถัดไปที่ยังไม่ชิมอัตโนมัติหลังบันทึก"
          >
            <Pin size={12} />
            <span>{pinTaster ? 'ชิมหลายรส · เลื่อนรสอัตโนมัติ' : 'ชิมหลายรส?'}</span>
          </button>
        </div>

        {recentTasters.length > 0 && (
          <div className="recent-tasters-block">
            <div className="recent-chips-scroll">
              {recentTasters.map((taster) => {
                const isSelected =
                  tasterName.trim().toLowerCase() === taster.name.toLowerCase() &&
                  gender === taster.gender;
                return (
                  <button
                    key={`${taster.name}_${taster.gender}`}
                    type="button"
                    className={`recent-chip ${isSelected ? 'active' : ''}`}
                    onClick={() => handleSelectRecent(taster)}
                  >
                    <span
                      className={`recent-gender-pill ${
                        taster.gender === 'ช' ? 'male' : 'female'
                      }`}
                    >
                      {taster.gender}
                    </span>
                    <span>{taster.name}</span>
                    {taster.ageRange && (
                      <span style={{ opacity: 0.72, fontSize: 11 }}>{taster.ageRange}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="taster-inline-row">
          <div className="gender-inline-group">
            <button
              type="button"
              className={`gender-pill-btn ${gender === 'ช' ? 'selected-male' : ''}`}
              onClick={() => {
                setGender('ช');
                if (missingSection === 'person') setMissingSection(null);
              }}
              aria-label="ชาย"
            >
              ช
            </button>
            <button
              type="button"
              className={`gender-pill-btn ${gender === 'ญ' ? 'selected-female' : ''}`}
              onClick={() => {
                setGender('ญ');
                if (missingSection === 'person') setMissingSection(null);
              }}
              aria-label="หญิง"
            >
              ญ
            </button>
          </div>

          <div className="input-wrap">
            <input
              type="text"
              className="text-input"
              placeholder="ชื่อผู้ชิม..."
              value={tasterName}
              onChange={(e) => {
                setTasterName(e.target.value);
                if (missingSection === 'person') setMissingSection(null);
              }}
              autoComplete="off"
            />
            {tasterName && (
              <button
                type="button"
                className="input-clear-btn"
                onClick={() => setTasterName('')}
                aria-label="ล้างชื่อผู้ชิม"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div>
          <span className="sub-label">ช่วงอายุ (ปี)</span>
          <div className="age-grid">
            {AGE_RANGES.map((range) => {
              const active = ageRange === range;
              return (
                <button
                  key={range}
                  type="button"
                  className={`age-btn ${active ? 'selected' : ''}`}
                  onClick={() => setAgeRange(active ? '' : range)}
                >
                  {range}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. ความชอบ */}
      <section className="section-card">
        <div className="section-header">
          <div className="section-title-group">
            <span className="step-num">2</span>
            <span className="section-label">ความชอบ</span>
          </div>
          <span className="section-sub">แตะซ้ำเพื่อยกเลิก</span>
        </div>

        <div className="pref-row">
          <button
            type="button"
            className={`pref-btn ${preference === 'ชอบ' ? 'selected-like' : ''}`}
            onClick={() => setPreference((prev) => (prev === 'ชอบ' ? '' : 'ชอบ'))}
          >
            <ThumbsUp size={18} />
            <span>ชอบ</span>
          </button>
          <button
            type="button"
            className={`pref-btn ${preference === 'ไม่ชอบ' ? 'selected-dislike' : ''}`}
            onClick={() => setPreference((prev) => (prev === 'ไม่ชอบ' ? '' : 'ไม่ชอบ'))}
          >
            <ThumbsDown size={18} />
            <span>ไม่ชอบ</span>
          </button>
        </div>
      </section>

      {/* 3. เหตุผล */}
      <section className="section-card">
        <div className="section-header">
          <div className="section-title-group">
            <span className="step-num">3</span>
            <span className="section-label">เหตุผล</span>
          </div>
          {reason && (
            <button
              type="button"
              className="toggle-small-btn"
              onClick={() => setReason('')}
            >
              ล้าง
            </button>
          )}
        </div>

        <div className="quick-tags-wrap">
          {config.quickTags.map((tag) => {
            const active = isTagActive(tag);
            return (
              <button
                key={tag}
                type="button"
                className={`quick-tag ${active ? 'active' : ''}`}
                onClick={() => handleToggleQuickTag(tag)}
              >
                {active ? <Check size={13} /> : <Plus size={13} />}
                <span>{tag}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="quick-tag add-tag"
            onClick={onOpenAddQuickTag}
          >
            <Plus size={13} />
            <span>เพิ่มแท็ก</span>
          </button>
        </div>

        <textarea
          className="reason-textarea"
          rows={3}
          placeholder="กดเลือกแท็กด้านบน หรือพิมพ์เหตุผล..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </section>

      {/* 4. การตัดสินใจซื้อ */}
      <section className={`section-card ${missingSection === 'decision' ? 'error-ring' : ''}`}>
        <div className="section-header">
          <div className="section-title-group">
            <span className="step-num">4</span>
            <span className="section-label">การตัดสินใจซื้อ</span>
          </div>
          {(selectedFlavor || activeFlavorPrice) && (
            <span className="section-sub">
              {selectedFlavor}
              {activeFlavorPrice ? ` · ${activeFlavorPrice} บาท` : ''}
            </span>
          )}
        </div>

        <div className="decision-grid">
          <button
            type="button"
            className={`decision-card buy ${decision === 'ซื้อ' ? 'selected' : ''}`}
            onClick={() => {
              setDecision('ซื้อ');
              if (missingSection === 'decision') setMissingSection(null);
            }}
          >
            <ShoppingBag size={24} strokeWidth={2.5} />
            <span>ซื้อ</span>
          </button>

          <button
            type="button"
            className={`decision-card nobuy ${decision === 'ไม่ซื้อ' ? 'selected' : ''}`}
            onClick={() => {
              setDecision('ไม่ซื้อ');
              if (missingSection === 'decision') setMissingSection(null);
            }}
          >
            <XCircle size={24} strokeWidth={2.5} />
            <span>ไม่ซื้อ</span>
          </button>
        </div>
      </section>

      {/* Primary Save Button */}
      <button
        type="submit"
        className={`save-btn ${
          decision === 'ซื้อ' ? 'ready-buy' : decision === 'ไม่ซื้อ' ? 'ready-nobuy' : ''
        }`}
      >
        <CheckCircle2 size={21} />
        <span>บันทึกข้อมูล</span>
      </button>
    </form>
  );
}
