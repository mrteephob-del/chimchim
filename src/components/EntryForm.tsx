import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Pin,
  Plus,
  ShoppingBag,
  ThumbsDown,
  ThumbsUp,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Gender,
  Preference,
  ProjectConfig,
  PurchaseDecision,
  RecentTaster,
} from '../types';

export interface EntryFormPayload {
  flavor: string;
  gender: Gender;
  tasterName: string;
  preference: Preference;
  decision: PurchaseDecision;
  reason: string;
}

interface EntryFormProps {
  config: ProjectConfig;
  recentTasters: RecentTaster[];
  selectedFlavor: string;
  onSelectFlavor: (flavor: string) => void;
  onOpenAddFlavor: () => void;
  onOpenAddQuickTag: () => void;
  onToggleShowPreference: () => void;
  onSubmit: (payload: EntryFormPayload) => void;
  onValidationError: (message: string) => void;
}

export function EntryForm({
  config,
  recentTasters,
  selectedFlavor,
  onSelectFlavor,
  onOpenAddFlavor,
  onOpenAddQuickTag,
  onToggleShowPreference,
  onSubmit,
  onValidationError,
}: EntryFormProps) {
  const [gender, setGender] = useState<Gender | ''>('');
  const [tasterName, setTasterName] = useState('');
  const [pinTaster, setPinTaster] = useState(false);
  const [preference, setPreference] = useState<Preference>('');
  const [decision, setDecision] = useState<PurchaseDecision | ''>('');
  const [reason, setReason] = useState('');
  const [missingSection, setMissingSection] = useState<string | null>(null);

  const handleSelectRecent = (taster: RecentTaster) => {
    setTasterName(taster.name);
    setGender(taster.gender);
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
      onValidationError('กรุณาเลือกรสชาติ / สินค้า');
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
      tasterName: trimmedName,
      preference,
      decision,
      reason: reason.trim(),
    });

    // Clear only reason, decision, and preference — keep flavor selected for rapid entry
    // If "คงชื่อไว้" is OFF, clear taster name so the next person can be typed immediately
    // (the saved person immediately appears first in "รายชื่อผู้ชิมล่าสุด" for 1-tap reuse)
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
      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      {/* 1. Flavor Selection */}
      <section className={`section-card ${missingSection === 'flavor' ? 'error-ring' : ''}`}>
        <div className="section-header">
          <div className="section-title-group">
            <span className="step-badge">1</span>
            <span className="section-label">เลือกรสชาติ / สินค้า</span>
          </div>
          {selectedFlavor && <span className="section-sub">เลือกแล้ว</span>}
        </div>
        <div className="chips-grid">
          {config.flavors.map((flavor) => {
            const active = selectedFlavor === flavor;
            return (
              <button
                key={flavor}
                type="button"
                className={`flavor-chip ${active ? 'selected' : ''}`}
                onClick={() => {
                  onSelectFlavor(flavor);
                  if (missingSection === 'flavor') setMissingSection(null);
                }}
              >
                {active && <Check size={16} strokeWidth={2.8} />}
                <span>{flavor}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="add-chip-btn"
            onClick={onOpenAddFlavor}
          >
            <Plus size={16} />
            <span>เพิ่มรสชาติ</span>
          </button>
        </div>
      </section>

      {/* 2. Gender & Taster Name */}
      <section className={`section-card ${missingSection === 'person' ? 'error-ring' : ''}`}>
        <div className="section-header">
          <div className="section-title-group">
            <span className="step-badge">2</span>
            <span className="section-label">เพศ และ ชื่อผู้ชิม</span>
          </div>
          <button
            type="button"
            className={`pin-taster-btn ${pinTaster ? 'active' : ''}`}
            onClick={() => setPinTaster((prev) => !prev)}
            title="คงชื่อผู้ชิมไว้หลังบันทึก (เหมาะสำหรับชิมหลายรสต่อเนื่อง)"
          >
            <Pin size={12} />
            <span>{pinTaster ? 'คงชื่อไว้' : 'ชิมหลายรส?'}</span>
          </button>
        </div>

        <div className="gender-row">
          <button
            type="button"
            className={`gender-btn ${gender === 'ช' ? 'selected-male' : ''}`}
            onClick={() => {
              setGender('ช');
              if (missingSection === 'person') setMissingSection(null);
            }}
          >
            <span>ช</span>
            <span className="gender-sub">ชาย</span>
          </button>
          <button
            type="button"
            className={`gender-btn ${gender === 'ญ' ? 'selected-female' : ''}`}
            onClick={() => {
              setGender('ญ');
              if (missingSection === 'person') setMissingSection(null);
            }}
          >
            <span>ญ</span>
            <span className="gender-sub">หญิง</span>
          </button>
        </div>

        <div className="input-wrap">
          <input
            type="text"
            className="text-input"
            placeholder="พิมพ์ชื่อผู้ชิม เช่น พี่ต้น, นุ่น, คุณเอ..."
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
              <X size={16} />
            </button>
          )}
        </div>

        {recentTasters.length > 0 && (
          <div className="recent-tasters-block">
            <div className="recent-label">รายชื่อผู้ชิมล่าสุด (แตะเพื่อเลือกซ้ำทันที)</div>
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
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Optional Preference */}
      <section className="section-card">
        <div className="section-header" style={{ marginBottom: config.showPreferenceField ? 11 : 0 }}>
          <div className="section-title-group">
            <span className="step-badge optional">3</span>
            <span className="section-label">ความชอบ</span>
            <span className="section-sub">(ตัวเลือกเสริม)</span>
          </div>
          <button
            type="button"
            className="toggle-small-btn"
            onClick={onToggleShowPreference}
          >
            {config.showPreferenceField ? 'ซ่อน' : 'แสดง'}
          </button>
        </div>

        {config.showPreferenceField && (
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
        )}
      </section>

      {/* 4. Purchase Decision */}
      <section className={`section-card ${missingSection === 'decision' ? 'error-ring' : ''}`}>
        <div className="section-header">
          <div className="section-title-group">
            <span className="step-badge">4</span>
            <span className="section-label">การตัดสินใจซื้อ</span>
          </div>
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
            <ShoppingBag size={28} strokeWidth={2.4} />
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
            <XCircle size={28} strokeWidth={2.4} />
            <span>ไม่ซื้อ</span>
          </button>
        </div>
      </section>

      {/* 5. Reason & Quick Tags */}
      <section className="section-card">
        <div className="section-header">
          <div className="section-title-group">
            <span className="step-badge optional">5</span>
            <span className="section-label">เหตุผล / ความคิดเห็น</span>
          </div>
          {reason && (
            <button
              type="button"
              className="toggle-small-btn"
              onClick={() => setReason('')}
            >
              ล้างข้อความ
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
          placeholder="กดเลือกแท็กด้านบน หรือพิมพ์เหตุผลเพิ่มเติม..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </section>

      {/* 6. Primary Save Button */}
      <button
        type="submit"
        className={`save-btn ${
          decision === 'ซื้อ' ? 'ready-buy' : decision === 'ไม่ซื้อ' ? 'ready-nobuy' : ''
        }`}
      >
        <CheckCircle2 size={22} />
        <span>บันทึกข้อมูล</span>
      </button>
    </form>
  );
}
