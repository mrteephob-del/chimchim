import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
  X,
  XCircle,
} from 'lucide-react';
import { getTastedFlavorsForTaster } from '../db/storage';
import {
  AGE_RANGES,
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
  const [showManualTaster, setShowManualTaster] = useState(false);
  const [preference, setPreference] = useState<Preference>('');
  const [deliciousnessScore, setDeliciousnessScore] = useState<number>(0);
  const [decision, setDecision] = useState<PurchaseDecision | ''>('');
  const [reason, setReason] = useState('');
  const [missingSection, setMissingSection] = useState<string | null>(null);
  const [burstKey, setBurstKey] = useState<number>(0);

  const flavorRef = useRef<HTMLElement>(null);
  const personRef = useRef<HTMLElement>(null);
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
  const step2Done = Boolean(preference || deliciousnessScore > 0);
  const step3Done = Boolean(reason.trim());
  const step4Done = Boolean(decision);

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
    if (selectedFlavor) filled += 1;
    if (step1Done) filled += 1;
    if (step4Done) filled += 1;
    onProgressChange(Math.round((filled / 3) * 100));
  }, [selectedFlavor, step1Done, step4Done, onProgressChange]);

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
    if (!selectedFlavor) {
      triggerError('flavor', 'กรุณาเลือกรสชาติที่ชิม');
      return;
    }
    if (!gender || !tasterName.trim()) {
      triggerError('person', 'กรุณาเลือกชื่อผู้ชิม หรือกด "+ เพิ่มชื่อ"');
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

  return (
    <form
      className="tab-panel"
      onSubmit={(e) => {
        e.preventDefault();
        handleSave();
      }}
    >
      {/* Active Brand & Multi-Flavor Bar */}
      <section
        ref={flavorRef}
        className={`section-card sample-strip-card ${isBlind ? 'blind-active-card' : ''} ${
          missingSection === 'flavor' ? 'error-ring' : ''
        }`}
      >
        <div className="sample-strip-top">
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
            {tasterName.trim() && tastedInConfiguredCount > 0 && (
              <span key={tastedInConfiguredCount} className="taster-progress-pill">
                ชิมแล้ว {tastedInConfiguredCount}/{config.flavors.length}
              </span>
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
                  <Check size={14} strokeWidth={2.8} />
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
            <Plus size={14} />
            <span>{config.flavors.length === 0 ? 'เพิ่มรสชาติแรก' : 'เพิ่มรส'}</span>
          </button>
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

      {/* 1. ผู้ชิม */}
      <section
        ref={personRef}
        className={`section-card ${missingSection === 'person' ? 'error-ring' : ''}`}
      >
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step1Done ? 'done' : ''}`}>
              {step1Done ? <Check size={13} strokeWidth={3} /> : '1'}
            </span>
            <span className="section-label">ผู้ชิม</span>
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

        <div className={`recent-tasters-block ${showManualTaster ? '' : 'compact'}`}>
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
            <button
              type="button"
              className="recent-chip add-taster"
              onClick={() => {
                playTap();
                onOpenAddTaster({
                  name: showManualTaster ? tasterName.trim() : '',
                  gender: showManualTaster ? gender : '',
                  ageRange: showManualTaster ? ageRange : '',
                });
              }}
            >
              <Plus size={14} />
              <span>เพิ่มชื่อ</span>
            </button>
            <button
              type="button"
              className={`recent-chip manual-toggle ${showManualTaster ? 'expanded' : ''}`}
              onClick={() => {
                playTap();
                setShowManualTaster((prev) => !prev);
              }}
              aria-expanded={showManualTaster}
            >
              <span>{showManualTaster ? 'ซ่อนช่องกรอก' : 'กรอกเอง'}</span>
              {showManualTaster ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>

        {showManualTaster && (
          <div className="taster-manual-fields">
            <div className="taster-inline-row">
              <div className="gender-inline-group">
                <button
                  type="button"
                  className={`gender-pill-btn ${gender === 'ช' ? 'selected-male' : ''}`}
                  onClick={() => {
                    playTap();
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
                    playTap();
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
                      onClick={() => {
                        playTap();
                        setAgeRange(active ? '' : range);
                      }}
                    >
                      {range}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. ความชอบ & ระดับความอร่อย */}
      <section className="section-card">
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step2Done ? 'done' : ''}`}>
              {step2Done ? <Check size={13} strokeWidth={3} /> : '2'}
            </span>
            <span className="section-label">ความชอบ &amp; ความอร่อย</span>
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

      {/* 3. เหตุผล */}
      <section className="section-card">
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step3Done ? 'done' : ''}`}>
              {step3Done ? <Check size={13} strokeWidth={3} /> : '3'}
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

      {/* 4. การตัดสินใจซื้อ */}
      <section
        ref={decisionRef}
        className={`section-card ${missingSection === 'decision' ? 'error-ring' : ''}`}
      >
        <div className="section-header">
          <div className="section-title-group">
            <span className={`step-num ${step4Done ? 'done' : ''}`}>
              {step4Done ? <Check size={13} strokeWidth={3} /> : '4'}
            </span>
            <span className="section-label">การตัดสินใจซื้อ</span>
          </div>
          {(activeDisplayFlavor || (!isBlind && activeFlavorPrice)) && (
            <span className="section-sub">
              {activeDisplayFlavor}
              {!isBlind && activeFlavorPrice ? ` · ${activeFlavorPrice} บาท` : ''}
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
