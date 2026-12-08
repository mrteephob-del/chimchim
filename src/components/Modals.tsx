import { useState } from 'react';
import { AlertTriangle, Plus, ShoppingBag, ThumbsDown, ThumbsUp, X, XCircle } from 'lucide-react';
import type {
  Gender,
  Preference,
  ProjectConfig,
  PurchaseDecision,
  TasteRecord,
} from '../types';

/* ---------- Add Single Item Modal (Flavor / Quick Tag) ---------- */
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
  const [flavors, setFlavors] = useState<string[]>(config.flavors);
  const [newFlavor, setNewFlavor] = useState('');
  const [quickTags, setQuickTags] = useState<string[]>(config.quickTags);
  const [includePref, setIncludePref] = useState<ProjectConfig['includePreferenceInExcel']>(
    config.includePreferenceInExcel
  );

  const handleAddFlavor = () => {
    const trimmed = newFlavor.trim();
    if (!trimmed || flavors.includes(trimmed)) return;
    setFlavors([...flavors, trimmed]);
    setNewFlavor('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...config,
      projectName: projectName.trim() || 'สรุปผลการชิมสินค้า',
      testDate: testDate || config.testDate,
      flavors: flavors.length > 0 ? flavors : config.flavors,
      quickTags,
      includePreferenceInExcel: includePref,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">ตั้งค่ารอบการชิม</h2>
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
                ไม่แสดง (A-E)
              </button>
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label">จัดการรายการรสชาติ</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="text-input"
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
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '0 16px', flexShrink: 0 }}
                onClick={handleAddFlavor}
              >
                <Plus size={18} />
              </button>
            </div>
            <div className="manage-list">
              {flavors.map((f) => (
                <span key={f} className="manage-chip">
                  <span>{f}</span>
                  {flavors.length > 1 && (
                    <button
                      type="button"
                      className="manage-chip-del"
                      onClick={() => setFlavors(flavors.filter((x) => x !== f))}
                      aria-label={`ลบรสชาติ ${f}`}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              ))}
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
  onSave: (updated: TasteRecord) => void;
  onClose: () => void;
}

export function EditRecordModal({
  record,
  flavors,
  onSave,
  onClose,
}: EditRecordModalProps) {
  const [flavor, setFlavor] = useState(record.flavor);
  const [gender, setGender] = useState<Gender>(record.gender);
  const [tasterName, setTasterName] = useState(record.tasterName);
  const [preference, setPreference] = useState<Preference>(record.preference);
  const [decision, setDecision] = useState<PurchaseDecision>(record.decision);
  const [reason, setReason] = useState(record.reason);

  const allFlavors = flavors.includes(record.flavor) ? flavors : [record.flavor, ...flavors];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tasterName.trim()) return;
    onSave({
      ...record,
      flavor,
      gender,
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
