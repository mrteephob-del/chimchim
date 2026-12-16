import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Meh,
  Mic,
  MicOff,
  Pin,
  Plus,
  QrCode,
  ScanLine,
  Settings2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from 'lucide-react';
import { getTastedFlavorsForTaster } from '../db/storage';
import {
  getBlindSampleCode,
  getEffectiveFlavorPrice,
  type AgeRange,
  type Gender,
  type Preference,
  type ProjectConfig,
  type PurchaseDecision,
  type RecentTaster,
  type SavedTaster,
  type TasteRecord,
} from '../types';
import { playBuy, playNoBuy, playTap } from '../utils/sound';
import { useThaiVoiceInput } from '../utils/voiceInput';
import { DeliciousnessSlider } from './DeliciousnessSlider';

export interface EntryFormPayload {
  flavor: string;
  gender: Gender;
  ageRange: AgeRange;
  tasterName: string;
  preference: Preference;
  deliciousnessScore: number;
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
  onToggleBlindMode: () => void;
  onOpenBlindReveal: () => void;
  onOpenProjectSettings: () => void;
  onOpenKioskMode: () => void;
  onOpenSetupQr: () => void;
  onOpenScanQr: () => void;
  onOpenAddFlavor: () => void;
  onOpenAddTaster: (draft: { name: string; gender: Gender | ''; ageRange: AgeRange }) => void;
  onOpenAddQuickTag: () => void;
  selectedSavedTaster?: SavedTaster | null;
  onConsumeSelectedSavedTaster?: () => void;
  onSubmit: (payload: EntryFormPayload) => void;
  onValidationError: (message: string) => void;
  onProgressChange?: (percent: number) => void;
}

const BURST_PARTICLES = [
  { bx: '-90px', by: '-44px', color: '#ff85b3', size: 8 },
  { bx: '-62px', by: '-68px', color: '#34d399', size: 7 },
  { bx: '-24px', by: '-76px', color: '#fbbf24', size: 6 },
  { bx: '24px', by: '-74px', color: '#f472b6', size: 8 },
  { bx: '64px', by: '-64px', color: '#a78bfa', size: 7 },
  { bx: '92px', by: '-40px', color: '#fb7185', size: 8 },
  { bx: '-82px', by: '18px', color: '#60a5fa', size: 6 },
  { bx: '84px', by: '16px', color: '#fcd34d', size: 6 },
  { bx: '-42px', by: '-52px', color: '#f9a8d4', size: 5 },
  { bx: '44px', by: '-50px', color: '#6ee7b7', size: 5 },
];

export function EntryForm({
  config,
  records,
  recentTasters,
  selectedFlavor,
  onSelectFlavor,
  onToggleBlindMode,
  onOpenBlindReveal,
  onOpenProjectSettings,
  onOpenKioskMode,
  onOpenSetupQr,
  onOpenScanQr,
  onOpenAddFlavor,
  onOpenAddTaster,
  onOpenAddQuickTag,
  selectedSavedTaster,
  onConsumeSelectedSavedTaster,
  onSubmit,
  onValidationError,
  onProgressChange,
}: EntryFormProps) {
  const [gender, setGender] = useState<Gender | ''>('');
  const [ageRange, setAgeRange] = useState<AgeRange>('');
  const [tasterName, setTasterName] = useState('');
  const [pinTaster, setPinTaster] = useState(false);
  const [preference, setPreference] = useState<Preference>('');
  const [deliciousnessScore, setDeliciousnessScore] = useState<number>(0);
  const [decision, setDecision] = useState<PurchaseDecision | ''>('');
  const [reason, setReason] = useState('');
  const [missingSection, setMissingSection] = useState<string | null>(null);
  const [burstKey, setBurstKey] = useState<number>(0);

  const flavorRef = useRef<HTMLElement>(null);
  const personRef = useRef<HTMLElement>(null);
  const prefRef = useRef<HTMLElement>(null);
  const reasonRef = useRef<HTMLElement>(null);
  const decisionRef = useRef<HTMLElement>(null);

  const isBlind = Boolean(config.blindMode);
  const hasProductMeta = Boolean(config.brand || config.originCountry);
  const activeFlavorPrice = getEffectiveFlavorPrice(config, selectedFlavor);
  const activeDisplayFlavor = selectedFlavor
    ? isBlind
      ? getBlindSampleCode(config.flavors, selectedFlavor)
      : selectedFlavor
    : '';

  const voice = useThaiVoiceInput({
    onFinalText: (spoken) => {
      playTap();
      setReason((prev) => {
        const trimmed = prev.trim();
        return trimmed ? `${trimmed}, ${spoken}` : spoken;
      });
    },
    onError: (msg) => onValidationError(msg),
  });

  const step1Done = Boolean(gender && tasterName.trim());
  const step2Done = Boolean(selectedFlavor);
  const step3Done = Boolean(preference || deliciousnessScore > 0);
  const step4Done = Boolean(reason.trim());
  const step5Done = Boolean(decision);

  useEffect(() => {
    if (!selectedSavedTaster) return;
    setTasterName(selectedSavedTaster.name);
    setGender(selectedSavedTaster.gender);
    if (selectedSavedTaster.ageRange) {
      setAgeRange(selectedSavedTaster.ageRange);
    }
    if (missingSection === 'person') setMissingSection(null);
    onConsumeSelectedSavedTaster?.();
  }, [selectedSavedTaster, missingSection, onConsumeSelectedSavedTaster]);

  useEffect(() => {
    if (!onProgressChange) return;
    let filled = 0;
    if (step1Done) filled += 1;
    if (step2Done) filled += 1;
    if (step5Done) filled += 1;
    onProgressChange(Math.round((filled / 3) * 100));
  }, [step1Done, step2Done, step5Done, onProgressChange]);

  const tastedFlavors = useMemo(
    () => getTastedFlavorsForTaster(records, tasterName),
    [records, tasterName]
  );

  const tastedInConfiguredCount = useMemo(
    () => config.flavors.filter((f) => tastedFlavors.has(f)).length,
    [config.flavors, tastedFlavors]
  );

  const triggerError = (section: 'flavor' | 'person' | 'decision', msg: string) => {
    setMissingSection(null);
    requestAnimationFrame(() => {
      setMissingSection(section);
      const refMap = { flavor: flavorRef, person: personRef, decision: decisionRef };
      refMap[section].current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    onValidationError(msg);
  };

  const handleSelectRecent = (taster: RecentTaster) => {
    playTap();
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
    playTap();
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
    if (!gender || !tasterName.trim()) {
      triggerError('person', 'กรุณาเลือกชื่อผู้ชิม หรือกด "+ เพิ่มชื่อ"');
      return;
    }
    if (!selectedFlavor) {
      triggerError('flavor', 'กรุณาเลือกรสชาติที่ชิม');
      return;
    }
    if (!decision) {
      triggerError('decision', 'กรุณาเลือกการตัดสินใจ "ซื้อ" หรือ "ไม่ซื้อ"');
      return;
    }

    setMissingSection(null);
    setBurstKey(Date.now());

    const trimmedName = tasterName.trim();
    onSubmit({
      flavor: selectedFlavor,
      gender,
      ageRange,
      tasterName: trimmedName,
      preference,
      deliciousnessScore,
      decision,
      reason: reason.trim(),
      autoAdvance: pinTaster,
    });

    // Clear only reason, decision, preference, and deliciousness score
    setReason('');
    setDecision('');
    setPreference('');
    setDeliciousnessScore(0);
    if (!pinTaster) {
      setTasterName('');
    }
  };

  const scrollToStep = (ref: React.RefObject<HTMLElement | null>) => {
    playTap();
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <form
      className="tab-panel"
      onSubmit={(e) => {
        e.preventDefault();
        handleSave();
      }}
    >
      {/* Compact Session Tools & QR Bar */}
      <section className={`section-card toolbar-strip-card ${isBlind ? 'blind-active-card' : ''}`}>
        <div className="sample-strip-top compact-top">
          <div className="product-bar-summary">
            {isBlind ? (
              <span className="blind-status-pill">🙈 โหมดปิดตา</span>
            ) : hasProductMeta ? (
              <>
                {config.brand && <span className="product-summary-pill">{config.brand}</span>}
                {config.originCountry && (
                  <span className="product-summary-pill">{config.originCountry}</span>
                )}
              </>
            ) : (
              <span className="product-summary-empty">ตั้งค่าแบรนด์ · ประเทศ · ราคา</span>
            )}
          </div>
          <div className="sample-strip-actions">
            <button
              type="button"
              className={`blind-toggle-btn ${isBlind ? 'active' : ''}`}
              onClick={() => {
                playTap();
                onToggleBlindMode();
              }}
              title={isBlind ? 'ปิดโหมดปิดตา' : 'เปิดโหมดชิมปิดตา (ซ่อนแบรนด์และชื่อรส)'}
            >
              {isBlind ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>ปิดตา</span>
            </button>
            {isBlind && config.flavors.length > 0 && (
              <button
                type="button"
                className="reveal-trigger-btn ripple-btn"
                onClick={() => {
                  playTap();
                  onOpenBlindReveal();
                }}
              >
                <Sparkles size={13} />
                <span>เฉลย</span>
              </button>
            )}
            <button
              type="button"
              className="kiosk-launch-btn ripple-btn"
              onClick={() => {
                playTap();
                voice.stop();
                onOpenKioskMode();
              }}
              title="เปิดโหมดส่งให้ผู้ชิมจิ้มเอง"
            >
              <Smartphone size={13} />
              <span>ผู้ชิม</span>
            </button>
            <button
              type="button"
              className="product-bar-action"
              onClick={onOpenProjectSettings}
              aria-label="ตั้งค่าสินค้า"
            >
              <Settings2 size={13} />
              <span>ตั้งค่า</span>
            </button>
          </div>
        </div>

        <div className="qr-quick-bar">
          <button
            type="button"
            className="qr-quick-btn ripple-btn"
            onClick={() => {
              playTap();
              onOpenSetupQr();
            }}
          >
            <QrCode size={15} />
            <span>สร้าง QR ให้ผู้ชิมสแกน</span>
          </button>
          <button
            type="button"
            className="qr-quick-btn scan ripple-btn"
            onClick={() => {
              playTap();
              onOpenScanQr();
            }}
          >
            <ScanLine size={15} />
            <span>สแกนรับผล</span>
          </button>
        </div>
      </section>

      {/* 5-Step Flow Overview Pills (Tap to jump) */}
      <nav className="flow-stepper" aria-label="ลำดับการบันทึกผลชิม">
        <button
          type="button"
          className={`flow-pill ${step1Done ? 'done' : 'current'}`}
          onClick={() => scrollToStep(personRef)}
        >
          <span className="flow-pill-num">{step1Done ? '✓' : '1'}</span>
          <span>ชื่อ</span>
        </button>
        <button
          type="button"
          className={`flow-pill ${step2Done ? 'done' : step1Done ? 'current' : ''}`}
          onClick={() => scrollToStep(flavorRef)}
        >
          <span className="flow-pill-num">{step2Done ? '✓' : '2'}</span>
          <span>รสชาติ</span>
        </button>
        <button
          type="button"
          className={`flow-pill ${step3Done ? 'done' : ''}`}
          onClick={() => scrollToStep(prefRef)}
        >
          <span className="flow-pill-num">{step3Done ? '✓' : '3'}</span>
          <span>ชอบ</span>
        </button>
        <button
          type="button"
          className={`flow-pill ${step4Done ? 'done' : ''}`}
          onClick={() => scrollToStep(reasonRef)}
        >
          <span className="flow-pill-num">{step4Done ? '✓' : '4'}</span>
          <span>เหตุผล</span>
        </button>
        <button
          type="button"
          className={`flow-pill ${step5Done ? 'done' : step1Done && step2Done ? 'current' : ''}`}
          onClick={() => scrollToStep(decisionRef)}
        >
          <span className="flow-pill-num">{step5Done ? '✓' : '5'}</span>
          <span>ซื้อ</span>
        </button>
      </nav>

      {/* 1. เลือกชื่อผู้ชิม */}
      <section
        ref={personRef}
        className={`section-card ${missingSection === 'person' ? 'error-ring' : ''}`}
      >
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step1Done ? 'done' : ''}`}>
              {step1Done ? <Check size={13} strokeWidth={3} /> : '1'}
            </span>
            <span className="section-label">เลือกชื่อผู้ชิม</span>
          </div>
          <button
            type="button"
            className={`pin-taster-btn ${pinTaster ? 'active' : ''}`}
            onClick={() => {
              playTap();
              setPinTaster((prev) => !prev);
            }}
            title="คงชื่อผู้ชิมและเลื่อนไปรสชาติถัดไปที่ยังไม่ชิมอัตโนมัติหลังบันทึก"
          >
            <Pin size={12} />
            <span>{pinTaster ? 'ชิมหลายรส · เลื่อนรสอัตโนมัติ' : 'ชิมหลายรส?'}</span>
          </button>
        </div>

        <div className="recent-tasters-block compact">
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
                    <span style={{ opacity: 0.78, fontSize: 12 }}>{taster.ageRange}</span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              className="recent-chip add-taster"
              onClick={() => {
                playTap();
                onOpenAddTaster({
                  name: '',
                  gender: '',
                  ageRange: '',
                });
              }}
            >
              <Plus size={17} />
              <span>เพิ่มชื่อ</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. เลือกรสชาติ */}
      <section
        ref={flavorRef}
        className={`section-card ${isBlind ? 'blind-active-card' : ''} ${
          missingSection === 'flavor' ? 'error-ring' : ''
        }`}
      >
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step2Done ? 'done' : ''}`}>
              {step2Done ? <Check size={13} strokeWidth={3} /> : '2'}
            </span>
            <span className="section-label">
              {isBlind ? 'เลือกตัวอย่างที่ชิม' : 'เลือกรสชาติ'}
            </span>
          </div>
          {tasterName.trim() && tastedInConfiguredCount > 0 ? (
            <span key={tastedInConfiguredCount} className="taster-progress-pill">
              ชิมแล้ว {tastedInConfiguredCount}/{config.flavors.length}
            </span>
          ) : (
            !isBlind &&
            activeFlavorPrice && (
              <span className="product-summary-pill price">{activeFlavorPrice} บาท</span>
            )
          )}
        </div>

        <div className="chips-grid">
          {config.flavors.map((flavor) => {
            const active = selectedFlavor === flavor;
            const tasted = tastedFlavors.has(flavor);
            const flavorPrice = getEffectiveFlavorPrice(config, flavor);
            const displayLabel = isBlind
              ? getBlindSampleCode(config.flavors, flavor)
              : flavor;
            return (
              <button
                key={flavor}
                type="button"
                className={`flavor-chip ${active ? 'selected' : ''} ${tasted ? 'tasted' : ''}`}
                onClick={() => {
                  playTap();
                  onSelectFlavor(flavor);
                  if (missingSection === 'flavor') setMissingSection(null);
                }}
              >
                {active ? (
                  <Check size={15} strokeWidth={2.8} />
                ) : tasted ? (
                  <span className="tasted-dot" title="ผู้ชิมคนนี้ชิมรสนี้แล้ว" />
                ) : null}
                <span>{displayLabel}</span>
                {!isBlind && flavorPrice && (
                  <span className="flavor-chip-price">{flavorPrice}฿</span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            className="add-chip-btn"
            onClick={onOpenAddFlavor}
          >
            <Plus size={16} />
            <span>{config.flavors.length === 0 ? 'เพิ่มรสชาติแรก' : 'เพิ่มรส'}</span>
          </button>
        </div>
      </section>

      {/* 3. ชอบหรือไม่ชอบ & ความอร่อย */}
      <section ref={prefRef} className="section-card">
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step3Done ? 'done' : ''}`}>
              {step3Done ? <Check size={13} strokeWidth={3} /> : '3'}
            </span>
            <span className="section-label">ชอบหรือไม่ชอบ</span>
          </div>
          <span className="section-sub">แตะซ้ำเพื่อยกเลิก</span>
        </div>

        <div className="pref-row" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={`pref-btn ${preference === 'ชอบ' ? 'selected-like' : ''}`}
            onClick={() => {
              playTap();
              setPreference((prev) => (prev === 'ชอบ' ? '' : 'ชอบ'));
            }}
          >
            <ThumbsUp size={17} />
            <span>ชอบ</span>
          </button>
          <button
            type="button"
            className={`pref-btn ${preference === 'เฉยๆ' ? 'selected-neutral' : ''}`}
            onClick={() => {
              playTap();
              setPreference((prev) => (prev === 'เฉยๆ' ? '' : 'เฉยๆ'));
            }}
          >
            <Meh size={17} />
            <span>เฉยๆ</span>
          </button>
          <button
            type="button"
            className={`pref-btn ${preference === 'ไม่ชอบ' ? 'selected-dislike' : ''}`}
            onClick={() => {
              playTap();
              setPreference((prev) => (prev === 'ไม่ชอบ' ? '' : 'ไม่ชอบ'));
            }}
          >
            <ThumbsDown size={17} />
            <span>ไม่ชอบ</span>
          </button>
        </div>

        <DeliciousnessSlider
          value={deliciousnessScore}
          onChange={setDeliciousnessScore}
        />
      </section>

      {/* 4. เหตุผล */}
      <section ref={reasonRef} className="section-card">
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step4Done ? 'done' : ''}`}>
              {step4Done ? <Check size={13} strokeWidth={3} /> : '4'}
            </span>
            <span className="section-label">เหตุผล</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className={`voice-mic-btn ${voice.isListening ? 'listening' : ''}`}
              onClick={() => {
                playTap();
                voice.toggle();
              }}
              aria-label={voice.isListening ? 'หยุดรับเสียง' : 'พูดแทนพิมพ์ภาษาไทย'}
              title="พูดภาษาไทยแทนพิมพ์"
            >
              {voice.isListening ? <MicOff size={14} /> : <Mic size={14} />}
              <span>{voice.isListening ? 'กำลังฟัง...' : 'พูดแทนพิมพ์'}</span>
            </button>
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
        </div>

        {voice.isListening && (
          <div className="voice-live-banner" role="status" aria-live="polite">
            <span className="voice-wave-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>
              {voice.interimText ? `"${voice.interimText}"` : 'กำลังฟังเสียงพูดภาษาไทย... พูดได้เลย'}
            </span>
          </div>
        )}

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

      {/* 5. การตัดสินใจซื้อ */}
      <section
        ref={decisionRef}
        className={`section-card decision-final-card ${missingSection === 'decision' ? 'error-ring' : ''}`}
      >
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step5Done ? 'done' : ''}`}>
              {step5Done ? <Check size={13} strokeWidth={3} /> : '5'}
            </span>
            <span className="section-label">การตัดสินใจซื้อ</span>
          </div>
          {(tasterName.trim() || activeDisplayFlavor || (!isBlind && activeFlavorPrice)) && (
            <span className="section-sub">
              {[
                tasterName.trim(),
                activeDisplayFlavor,
                !isBlind && activeFlavorPrice ? `${activeFlavorPrice}฿` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </div>

        <div className="decision-grid">
          <button
            type="button"
            className={`decision-card buy ripple-btn ${decision === 'ซื้อ' ? 'selected' : ''}`}
            onClick={() => {
              playBuy();
              setDecision('ซื้อ');
              if (missingSection === 'decision') setMissingSection(null);
            }}
          >
            <ShoppingBag size={24} strokeWidth={2.5} />
            <span>ซื้อ</span>
          </button>

          <button
            type="button"
            className={`decision-card nobuy ripple-btn ${decision === 'ไม่ซื้อ' ? 'selected' : ''}`}
            onClick={() => {
              playNoBuy();
              setDecision('ไม่ซื้อ');
              if (missingSection === 'decision') setMissingSection(null);
            }}
          >
            <XCircle size={24} strokeWidth={2.5} />
            <span>ไม่ซื้อ</span>
          </button>
        </div>
      </section>

      {/* Primary Save Button + Celebratory Particle Burst */}
      <div className="save-btn-wrap">
        {burstKey > 0 && (
          <div key={burstKey} className="burst-layer" aria-hidden="true">
            {BURST_PARTICLES.map((p, idx) => (
              <span
                key={idx}
                className="burst-dot"
                style={
                  {
                    '--bx': p.bx,
                    '--by': p.by,
                    background: p.color,
                    width: p.size,
                    height: p.size,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        )}
        <button
          type="submit"
          className={`save-btn ripple-btn ${
            decision === 'ซื้อ' ? 'ready-buy' : decision === 'ไม่ซื้อ' ? 'ready-nobuy' : ''
          }`}
        >
          <CheckCircle2 size={21} />
          <span>บันทึกข้อมูล</span>
        </button>
      </div>
    </form>
  );
}
