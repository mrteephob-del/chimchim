import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Lock,
  Mic,
  MicOff,
  Plus,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { generateId } from '../db/storage';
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
  type TasteRecord,
} from '../types';
import { encodeResponseQr, generateQrDataUrl } from '../utils/qrCodec';
import { playBuy, playCardFlip, playFanfare, playNoBuy, playSave, playTap } from '../utils/sound';
import { useThaiVoiceInput } from '../utils/voiceInput';
import { DeliciousnessSlider } from './DeliciousnessSlider';

export interface KioskSubmitPayload {
  flavor: string;
  gender: Gender;
  ageRange: AgeRange;
  tasterName: string;
  preference: Preference;
  deliciousnessScore: number;
  decision: PurchaseDecision;
  reason: string;
}

interface KioskModeProps {
  mode?: 'staff' | 'guest';
  config: ProjectConfig;
  recentTasters: RecentTaster[];
  initialFlavor: string;
  onSaveRecord?: (payload: KioskSubmitPayload) => void;
  onCelebrateReveal?: () => void;
  onExit?: () => void;
  onToastError: (message: string) => void;
  onToastSuccess?: (message: string) => void;
}

type KioskStep = 1 | 2 | 3 | 4 | 'thanks';

const HOLD_TO_EXIT_MS = 1000;
const AUTO_RESET_MS = 2800;

export function KioskMode({
  mode = 'staff',
  config,
  recentTasters,
  initialFlavor,
  onSaveRecord,
  onCelebrateReveal,
  onExit,
  onToastError,
  onToastSuccess,
}: KioskModeProps) {
  const isGuest = mode === 'guest';

  const [step, setStep] = useState<KioskStep>(1);
  const [flavor, setFlavor] = useState<string>(initialFlavor || config.flavors[0] || '');
  const [gender, setGender] = useState<Gender | ''>('');
  const [ageRange, setAgeRange] = useState<AgeRange>('');
  const [tasterName, setTasterName] = useState('');
  const [preference, setPreference] = useState<Preference>('');
  const [deliciousnessScore, setDeliciousnessScore] = useState<number>(0);
  const [reason, setReason] = useState('');
  const [lastCustomerName, setLastCustomerName] = useState('');
  const [kioskRevealed, setKioskRevealed] = useState(false);
  const [guestRevealedMap, setGuestRevealedMap] = useState<Record<string, boolean>>({});

  // Guest mode accumulated records & QR code
  const [guestRecords, setGuestRecords] = useState<TasteRecord[]>([]);
  const [responseQrUrl, setResponseQrUrl] = useState<string>('');
  const [responseQrCodeText, setResponseQrCodeText] = useState<string>('');

  // Staff long-press exit progress (0..100)
  const [exitHoldPct, setExitHoldPct] = useState(0);
  const holdStartRef = useRef<number | null>(null);
  const holdRafRef = useRef<number>(0);
  const autoResetTimerRef = useRef<number | null>(null);

  const isBlind = Boolean(config.blindMode);
  const activePrice = getEffectiveFlavorPrice(config, flavor);
  const displayFlavor = isBlind ? getBlindSampleCode(config.flavors, flavor) : flavor;
  const isMultiFlavorGuest = isGuest && config.flavors.length >= 2;
  const currentFlavorIndex = Math.max(0, config.flavors.indexOf(flavor));

  const guestTastedSet = useMemo(
    () => new Set(guestRecords.map((r) => r.flavor)),
    [guestRecords]
  );

  const remainingGuestFlavors = useMemo(
    () => config.flavors.filter((f) => !guestTastedSet.has(f)),
    [config.flavors, guestTastedSet]
  );

  const voice = useThaiVoiceInput({
    onFinalText: (spoken) => {
      playTap();
      setReason((prev) => {
        const trimmed = prev.trim();
        return trimmed ? `${trimmed}, ${spoken}` : spoken;
      });
    },
    onError: (msg) => onToastError(msg),
  });

  // Generate response QR whenever guestRecords updates
  useEffect(() => {
    if (!isGuest || guestRecords.length === 0) return;
    let active = true;
    const encoded = encodeResponseQr(guestRecords);
    setResponseQrCodeText(encoded);
    generateQrDataUrl(encoded, 320)
      .then((url) => {
        if (active) setResponseQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isGuest, guestRecords]);

  // Lock background scrolling while Kiosk Mode is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      if (autoResetTimerRef.current) window.clearTimeout(autoResetTimerRef.current);
      cancelAnimationFrame(holdRafRef.current);
    };
  }, []);

  const resetForNextCustomer = () => {
    if (autoResetTimerRef.current) {
      window.clearTimeout(autoResetTimerRef.current);
      autoResetTimerRef.current = null;
    }
    voice.stop();
    setGender('');
    setAgeRange('');
    setTasterName('');
    setPreference('');
    setDeliciousnessScore(0);
    setReason('');
    setKioskRevealed(false);
    setGuestRevealedMap({});
    setGuestRecords([]);
    setResponseQrUrl('');
    setResponseQrCodeText('');
    setFlavor(config.flavors[0] || '');
    setStep(1);
  };

  const handleFinishEarlyToQr = () => {
    if (guestRecords.length === 0) return;
    playFanfare();
    onCelebrateReveal?.();
    setStep('thanks');
  };

  // Auto-reset timer on Thank You screen (staff mode only, when NOT blind)
  useEffect(() => {
    if (isGuest || step !== 'thanks' || isBlind) return;
    autoResetTimerRef.current = window.setTimeout(() => {
      resetForNextCustomer();
    }, AUTO_RESET_MS);
    return () => {
      if (autoResetTimerRef.current) {
        window.clearTimeout(autoResetTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isBlind, isGuest]);

  // Hold-to-exit handlers for staff
  const startExitHold = () => {
    holdStartRef.current = performance.now();
    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(100, (elapsed / HOLD_TO_EXIT_MS) * 100);
      setExitHoldPct(pct);
      if (elapsed >= HOLD_TO_EXIT_MS) {
        holdStartRef.current = null;
        voice.stop();
        playTap();
        onExit?.();
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  const cancelExitHold = () => {
    holdStartRef.current = null;
    cancelAnimationFrame(holdRafRef.current);
    setExitHoldPct(0);
  };

  const handleSelectRecent = (taster: RecentTaster) => {
    playTap();
    setTasterName(taster.name);
    setGender(taster.gender);
    if (taster.ageRange) {
      setAgeRange(taster.ageRange);
    }
  };

  const handleStep1Next = () => {
    if (!gender) {
      onToastError('กรุณาเลือกเพศ (ช / ญ)');
      return;
    }
    if (!tasterName.trim()) {
      onToastError('กรุณาพิมพ์ชื่อเล่นของคุณ');
      return;
    }
    if (!flavor) {
      onToastError('กรุณาเลือกรสชาติที่ชิม');
      return;
    }
    playTap();
    setStep(2);
  };

  const handleChoosePreference = (pref: 'ชอบ' | 'เฉยๆ' | 'ไม่ชอบ') => {
    playTap();
    setPreference((prev) => (prev === pref ? '' : pref));
    if (deliciousnessScore === 0) {
      setDeliciousnessScore(pref === 'ชอบ' ? 4 : pref === 'เฉยๆ' ? 3 : 2);
    }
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

  const handleFinalDecision = (decision: PurchaseDecision) => {
    voice.stop();
    if (decision === 'ซื้อ') {
      playBuy();
    } else {
      playNoBuy();
    }
    const cleanName = tasterName.trim();
    setLastCustomerName(cleanName);
    setKioskRevealed(false);

    if (isGuest) {
      const now = Date.now();
      // Short unique ID keeps multi-flavor QR codes compact and fast to scan
      const compactId = `g${now.toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;
      const rec: TasteRecord = {
        id: compactId || generateId(),
        flavor,
        brand: config.brand,
        originCountry: config.originCountry,
        price: activePrice,
        gender: gender || 'ช',
        ageRange,
        tasterName: cleanName,
        preference,
        deliciousnessScore,
        decision,
        reason: reason.trim(),
        createdAt: now,
        updatedAt: now,
      };
      const updatedRecords = [...guestRecords.filter((x) => x.flavor !== flavor), rec];
      setGuestRecords(updatedRecords);

      // If there are remaining untasted flavors, move straight to the next flavor BEFORE showing the final QR
      const nextTastedSet = new Set(updatedRecords.map((r) => r.flavor));
      const nextUntasted = config.flavors.find((f) => !nextTastedSet.has(f));

      if (nextUntasted) {
        const nextDisplay = isBlind
          ? getBlindSampleCode(config.flavors, nextUntasted)
          : nextUntasted;
        playSave();
        setFlavor(nextUntasted);
        setPreference('');
        setDeliciousnessScore(0);
        setReason('');
        setStep(2);
        onToastSuccess?.(
          `บันทึก "${displayFlavor}" แล้ว (${updatedRecords.length}/${config.flavors.length}) → ต่อไปชิม "${nextDisplay}"`
        );
        return;
      }

      // All flavors completed — celebrate and show combined QR code!
      onCelebrateReveal?.();
      window.setTimeout(() => playFanfare(), 160);
      setStep('thanks');
      return;
    }

    onSaveRecord?.({
      flavor,
      gender: gender || 'ช',
      ageRange,
      tasterName: cleanName,
      preference,
      deliciousnessScore,
      decision,
      reason: reason.trim(),
    });

    window.setTimeout(() => playFanfare(), 160);
    setStep('thanks');
  };

  const handleCopyGuestCode = async () => {
    if (!responseQrCodeText) return;
    const shareText = `🍜 ผลชิมจาก ${lastCustomerName} (${guestRecords.length} รสชาติ)\n${responseQrCodeText}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      playSave();
      onToastSuccess?.('คัดลอกรหัสคำตอบแล้ว! วางส่งให้พนักงานใน LINE ได้เลย');
    } catch {
      onToastError('ไม่สามารถคัดลอกรหัสได้');
    }
  };

  const handleFlipKioskReveal = () => {
    playCardFlip();
    if (!kioskRevealed) {
      onCelebrateReveal?.();
    }
    setKioskRevealed((prev) => !prev);
  };

  const stepNumber = step === 'thanks' ? 4 : step;

  return (
    <div className="kiosk-overlay" role="dialog" aria-modal="true" aria-label="โหมดผู้ชิม">
      <div className="kiosk-shell">
        {/* Top Kiosk Bar */}
        <header className="kiosk-topbar">
          <div className="kiosk-sample-badge">
            <span className="kiosk-sample-dot" />
            <span className="kiosk-sample-text">
              {isBlind
                ? `🙈 โหมดปิดตา · ${displayFlavor}`
                : `${config.brand ? `${config.brand} · ` : ''}${flavor}${
                    activePrice ? ` · ${activePrice}฿` : ''
                  }`}
            </span>
          </div>

          {isGuest ? (
            <span className="guest-mode-pill">
              <QrCode size={12} />
              <span>
                {isMultiFlavorGuest && step !== 'thanks'
                  ? `รสที่ ${currentFlavorIndex + 1}/${config.flavors.length}`
                  : 'ชิมชิม'}
              </span>
            </span>
          ) : (
            <button
              type="button"
              className="kiosk-exit-hold-btn"
              onPointerDown={startExitHold}
              onPointerUp={cancelExitHold}
              onPointerLeave={cancelExitHold}
              onPointerCancel={cancelExitHold}
              aria-label="กดค้าง 1 วินาทีเพื่อออกจากโหมดผู้ชิม"
            >
              <span
                className="kiosk-exit-hold-fill"
                style={{ width: `${exitHoldPct}%` }}
                aria-hidden="true"
              />
              <Lock size={12} />
              <span>{exitHoldPct > 5 ? 'กำลังออก...' : 'กดค้างออก'}</span>
            </button>
          )}
        </header>

        {/* Step Progress Dots */}
        {step !== 'thanks' && (
          <div className="kiosk-progress-bar" aria-label={`ขั้นตอนที่ ${stepNumber} จาก 4`}>
            {[1, 2, 3, 4].map((num) => (
              <span
                key={num}
                className={`kiosk-progress-seg ${num <= stepNumber ? 'active' : ''}`}
              />
            ))}
          </div>
        )}

        {/* Step Views */}
        <div className="kiosk-body">
          {step === 1 && (
            <div key="step-1" className="kiosk-step-view">
              <div className="kiosk-hero-heading with-mascot">
                <div className="kiosk-mascot-wrap" aria-hidden="true">
                  <img src="./logo.png" alt="" className="kiosk-mascot-img" />
                </div>
                <div>
                  <div className="kiosk-step-kicker">✨ ขั้นตอน 1 / 4</div>
                  <h2 className="kiosk-question">สวัสดีครับ! ขอทราบข้อมูลผู้ชิมสั้นๆ 😊</h2>
                </div>
              </div>

              {!isGuest && recentTasters.length > 0 && (
                <div className="kiosk-field-group">
                  <span className="sub-label">เลือกชื่อที่เคยบันทึกไว้ (แตะครั้งเดียวเติมครบ)</span>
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

              <div className="kiosk-field-group">
                <span className="sub-label">🧸 เพศ</span>
                <div className="kiosk-gender-grid">
                  <button
                    type="button"
                    className={`kiosk-choice-card ${gender === 'ช' ? 'selected-male' : ''}`}
                    onClick={() => {
                      playTap();
                      setGender('ช');
                    }}
                  >
                    <span className="kiosk-choice-emoji">👨</span>
                    <span>ชาย (ช)</span>
                  </button>
                  <button
                    type="button"
                    className={`kiosk-choice-card ${gender === 'ญ' ? 'selected-female' : ''}`}
                    onClick={() => {
                      playTap();
                      setGender('ญ');
                    }}
                  >
                    <span className="kiosk-choice-emoji">👩</span>
                    <span>หญิง (ญ)</span>
                  </button>
                </div>
              </div>

              <div className="kiosk-field-group">
                <span className="sub-label">🎂 ช่วงอายุ (ปี)</span>
                <div className="age-grid">
                  {AGE_RANGES.map((range) => (
                    <button
                      key={range}
                      type="button"
                      className={`age-btn ${ageRange === range ? 'selected' : ''}`}
                      style={{ minHeight: 44 }}
                      onClick={() => {
                        playTap();
                        setAgeRange(ageRange === range ? '' : range);
                      }}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>

              <div className="kiosk-field-group">
                <span className="sub-label">✏️ ชื่อเล่นของคุณ</span>
                <input
                  type="text"
                  className="text-input kiosk-name-input"
                  placeholder="พิมพ์ชื่อเล่น เช่น โม, ต้น, เอ..."
                  value={tasterName}
                  onChange={(e) => setTasterName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleStep1Next();
                    }
                  }}
                />
              </div>

              {config.flavors.length > 1 && (
                <div className="kiosk-field-group">
                  <span className="sub-label">
                    {isBlind ? '🙈 ตัวอย่างที่คุณกำลังชิม' : '🍜 รสชาติที่คุณกำลังชิม'}
                  </span>
                  <div className="chips-grid">
                    {config.flavors.map((f) => {
                      const active = flavor === f;
                      const tasted = isGuest && guestTastedSet.has(f);
                      const p = getEffectiveFlavorPrice(config, f);
                      const label = isBlind ? getBlindSampleCode(config.flavors, f) : f;
                      return (
                        <button
                          key={f}
                          type="button"
                          className={`flavor-chip ${active ? 'selected' : ''} ${
                            tasted ? 'tasted' : ''
                          }`}
                          onClick={() => {
                            playTap();
                            setFlavor(f);
                          }}
                        >
                          {active ? (
                            <Check size={14} strokeWidth={2.8} />
                          ) : tasted ? (
                            <span className="tasted-dot" />
                          ) : null}
                          <span>{label}</span>
                          {!isBlind && p && <span className="flavor-chip-price">{p}฿</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="kiosk-nav-footer single">
                <button
                  type="button"
                  className="save-btn ripple-btn"
                  onClick={handleStep1Next}
                >
                  <span>ถัดไป</span>
                  <ArrowRight size={20} />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div key={`step-2-${flavor}`} className="kiosk-step-view centered">
              <div className="kiosk-hero-heading center">
                <div className="kiosk-step-kicker">
                  {isMultiFlavorGuest
                    ? `🍜 รสที่ ${currentFlavorIndex + 1} / ${config.flavors.length} · ขั้นตอน 2 / 4`
                    : '✨ ขั้นตอน 2 / 4'}
                </div>
                <h2 className="kiosk-question">
                  ชิม &ldquo;{displayFlavor}&rdquo; แล้วอร่อยแค่ไหนครับ? 😋
                </h2>
              </div>

              <div className="kiosk-big-emoji-grid compact-height three-cols">
                <button
                  type="button"
                  className={`kiosk-emoji-card like ripple-btn ${
                    preference === 'ชอบ' ? 'selected' : ''
                  }`}
                  onClick={() => handleChoosePreference('ชอบ')}
                >
                  <span className="kiosk-big-emoji small">😍</span>
                  <span className="kiosk-emoji-label">ชอบเลย!</span>
                </button>

                <button
                  type="button"
                  className={`kiosk-emoji-card neutral ripple-btn ${
                    preference === 'เฉยๆ' ? 'selected' : ''
                  }`}
                  onClick={() => handleChoosePreference('เฉยๆ')}
                >
                  <span className="kiosk-big-emoji small">😐</span>
                  <span className="kiosk-emoji-label">เฉยๆ</span>
                </button>

                <button
                  type="button"
                  className={`kiosk-emoji-card dislike ripple-btn ${
                    preference === 'ไม่ชอบ' ? 'selected' : ''
                  }`}
                  onClick={() => handleChoosePreference('ไม่ชอบ')}
                >
                  <span className="kiosk-big-emoji small">😅</span>
                  <span className="kiosk-emoji-label">ไม่ชอบ</span>
                </button>
              </div>

              <div className="kiosk-field-group">
                <DeliciousnessSlider
                  value={deliciousnessScore}
                  onChange={setDeliciousnessScore}
                  size="large"
                  allowClear={false}
                />
              </div>

              <div className="kiosk-nav-footer">
                <button
                  type="button"
                  className="btn-secondary kiosk-back-btn"
                  onClick={() => {
                    playTap();
                    setStep(1);
                  }}
                >
                  <ArrowLeft size={18} />
                  <span>ย้อนกลับ</span>
                </button>
                <button
                  type="button"
                  className="btn-primary kiosk-next-btn ripple-btn"
                  onClick={() => {
                    playTap();
                    setStep(3);
                  }}
                >
                  <span>ถัดไป</span>
                  <ArrowRight size={18} />
                </button>
              </div>

              {isMultiFlavorGuest && guestRecords.length > 0 && (
                <button
                  type="button"
                  className="kiosk-finish-early-btn"
                  onClick={handleFinishEarlyToQr}
                >
                  ส่งผลเท่าที่ชิมแล้วตอนนี้ ({guestRecords.length}/{config.flavors.length} รส) →
                </button>
              )}
            </div>
          )}

          {step === 3 && (
            <div key="step-3" className="kiosk-step-view">
              <div className="kiosk-hero-heading">
                <div className="kiosk-step-kicker">💬 ขั้นตอน 3 / 4</div>
                <h2 className="kiosk-question">บอกเหตุผลสั้นๆ ได้เลยครับ ✨</h2>
                <p className="kiosk-sub">แตะเลือกคำด้านล่าง หรือกดไมค์พูดได้เลย (เลือกได้หลายข้อ)</p>
              </div>

              <div className="quick-tags-wrap" style={{ gap: 8 }}>
                {config.quickTags.map((tag) => {
                  const active = isTagActive(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`quick-tag kiosk-tag ${active ? 'active' : ''}`}
                      onClick={() => handleToggleQuickTag(tag)}
                    >
                      {active ? <Check size={14} /> : <Plus size={14} />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
                <button
                  type="button"
                  className={`voice-mic-btn ${voice.isListening ? 'listening' : ''}`}
                  onClick={() => {
                    playTap();
                    voice.toggle();
                  }}
                >
                  {voice.isListening ? <MicOff size={15} /> : <Mic size={15} />}
                  <span>{voice.isListening ? 'กำลังฟัง...' : 'พูดแทนพิมพ์'}</span>
                </button>
              </div>

              {voice.isListening && (
                <div className="voice-live-banner" role="status" aria-live="polite">
                  <span className="voice-wave-bars" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span>
                    {voice.interimText ? `"${voice.interimText}"` : 'กำลังฟังเสียงพูดภาษาไทย...'}
                  </span>
                </div>
              )}

              <textarea
                className="reason-textarea"
                rows={3}
                placeholder="พิมพ์หรือพูดความเห็นเพิ่มเติม (ไม่บังคับ)..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />

              <div className="kiosk-nav-footer">
                <button
                  type="button"
                  className="btn-secondary kiosk-back-btn"
                  onClick={() => {
                    playTap();
                    voice.stop();
                    setStep(2);
                  }}
                >
                  <ArrowLeft size={18} />
                  <span>ย้อนกลับ</span>
                </button>
                <button
                  type="button"
                  className="btn-primary kiosk-next-btn ripple-btn"
                  onClick={() => {
                    playTap();
                    voice.stop();
                    setStep(4);
                  }}
                >
                  <span>ข้อสุดท้าย</span>
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div key="step-4" className="kiosk-step-view centered">
              <div className="kiosk-hero-heading center">
                <div className="kiosk-step-kicker">🛍️ ขั้นตอนสุดท้าย 4 / 4</div>
                <h2 className="kiosk-question">
                  {!isBlind && activePrice
                    ? `ถ้าวางขายราคา ${activePrice} บาท คุณจะซื้อไหมครับ? 💖`
                    : `คุณสนใจซื้อ "${displayFlavor}" ไหมครับ? 💖`}
                </h2>
              </div>

              <div className="kiosk-big-emoji-grid">
                <button
                  type="button"
                  className="kiosk-decision-hero buy ripple-btn"
                  onClick={() => handleFinalDecision('ซื้อ')}
                >
                  <span className="kiosk-big-emoji">🛍️</span>
                  <span className="kiosk-emoji-label">ซื้อแน่นอน!</span>
                </button>

                <button
                  type="button"
                  className="kiosk-decision-hero nobuy ripple-btn"
                  onClick={() => handleFinalDecision('ไม่ซื้อ')}
                >
                  <span className="kiosk-big-emoji">🙅</span>
                  <span className="kiosk-emoji-label">ยังไม่ซื้อ</span>
                </button>
              </div>

              <div className="kiosk-nav-footer single">
                <button
                  type="button"
                  className="btn-secondary kiosk-back-btn"
                  onClick={() => {
                    playTap();
                    setStep(3);
                  }}
                >
                  <ArrowLeft size={18} />
                  <span>ย้อนกลับแก้ไขเหตุผล</span>
                </button>
              </div>
            </div>
          )}

          {step === 'thanks' && (
            <div key="step-thanks" className="kiosk-thanks-view">
              {isGuest ? (
                <>
                  <div className="kiosk-mascot-wrap large" aria-hidden="true">
                    <img src="./logo.png" alt="" className="kiosk-mascot-img" />
                  </div>
                  <div className="kiosk-thanks-sparkles">
                    <Sparkles size={15} />
                    <span>
                      พร้อมส่งผลชิม ({guestRecords.length} รสชาติ)
                    </span>
                  </div>
                  <h2 className="kiosk-thanks-title" style={{ fontSize: 22 }}>
                    ขอบคุณคุณ {lastCustomerName}! 🥰
                  </h2>
                  <p className="kiosk-thanks-sub" style={{ fontSize: 13 }}>
                    ยื่น QR ด้านล่างให้พนักงานสแกนเพื่อบันทึกผลได้เลยครับ
                  </p>

                  {responseQrUrl && (
                    <div className="qr-response-card">
                      <img
                        src={responseQrUrl}
                        alt="QR คำตอบของคุณ"
                        className="qr-code-img"
                      />
                      <div className="qr-response-caption">
                        {guestRecords.map((r) => (isBlind ? getBlindSampleCode(config.flavors, r.flavor) : r.flavor)).join(' · ')}
                      </div>
                    </div>
                  )}

                  {isBlind && (
                    <div
                      className="reveal-cards-grid"
                      style={{
                        width: '100%',
                        maxWidth: guestRecords.length === 1 ? 260 : 380,
                        gridTemplateColumns:
                          guestRecords.length === 1 ? '1fr' : 'repeat(2, 1fr)',
                      }}
                    >
                      {guestRecords.map((rec) => {
                        const code = getBlindSampleCode(config.flavors, rec.flavor);
                        const flipped = Boolean(guestRevealedMap[rec.flavor]);
                        const recPrice = getEffectiveFlavorPrice(config, rec.flavor);
                        return (
                          <button
                            key={rec.flavor}
                            type="button"
                            className={`flip-card ${flipped ? 'flipped' : ''}`}
                            style={{ height: 132 }}
                            onClick={() => {
                              playCardFlip();
                              if (!flipped) onCelebrateReveal?.();
                              setGuestRevealedMap((prev) => ({
                                ...prev,
                                [rec.flavor]: !prev[rec.flavor],
                              }));
                            }}
                          >
                            <div className="flip-card-inner">
                              <div className="flip-face flip-front">
                                <span className="flip-front-emoji" style={{ fontSize: 26 }}>🙈</span>
                                <span className="flip-front-code" style={{ fontSize: 15 }}>{code}</span>
                                <span className="flip-front-tap">
                                  <Eye size={12} />
                                  แตะเฉลย
                                </span>
                              </div>
                              <div className="flip-face flip-back">
                                <span className="flip-back-code">{code} คือ</span>
                                <span className="flip-back-flavor" style={{ fontSize: 15 }}>{rec.flavor}</span>
                                {recPrice && (
                                  <div className="flip-back-meta">
                                    <span>{recPrice} บาท</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="guest-thanks-actions">
                    {remainingGuestFlavors.length > 0 && (
                      <button
                        type="button"
                        className="save-btn ready-buy ripple-btn"
                        style={{ minHeight: 48 }}
                        onClick={() => {
                          const next = remainingGuestFlavors[0];
                          if (!next) return;
                          playTap();
                          setFlavor(next);
                          setPreference('');
                          setDeliciousnessScore(0);
                          setReason('');
                          setStep(2);
                        }}
                      >
                        <span>
                          ชิมรสชาติที่เหลือ ({remainingGuestFlavors.length} รส)
                        </span>
                        <ArrowRight size={18} />
                      </button>
                    )}

                    <div className="modal-actions" style={{ width: '100%' }}>
                      <button
                        type="button"
                        className="btn-secondary ripple-btn"
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13 }}
                        onClick={handleCopyGuestCode}
                      >
                        <Copy size={15} />
                        <span>คัดลอกส่ง LINE</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary ripple-btn"
                        style={{ fontSize: 13 }}
                        onClick={() => {
                          playTap();
                          resetForNextCustomer();
                        }}
                      >
                        เริ่มผู้ชิมใหม่
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="kiosk-thanks-badge">
                    <CheckCircle2 size={50} strokeWidth={2.2} />
                  </div>
                  <div className="kiosk-thanks-sparkles">
                    <Sparkles size={16} />
                    <span>บันทึกเรียบร้อยแล้ว</span>
                  </div>
                  <h2 className="kiosk-thanks-title">
                    ขอบคุณคุณ {lastCustomerName} ที่ร่วมชิมครับ! 🙏
                  </h2>

                  {isBlind ? (
                    <div style={{ width: '100%', maxWidth: 320, margin: '8px 0' }}>
                      <button
                        type="button"
                        className={`flip-card kiosk-single-flip ${kioskRevealed ? 'flipped' : ''}`}
                        onClick={handleFlipKioskReveal}
                      >
                        <div className="flip-card-inner">
                          <div className="flip-face flip-front">
                            <span className="flip-front-emoji">🙈</span>
                            <span className="flip-front-code">{displayFlavor}</span>
                            <span className="flip-front-tap">
                              <Eye size={14} />
                              แตะเพื่อพลิกเฉลย!
                            </span>
                          </div>
                          <div className="flip-face flip-back">
                            <span className="flip-back-code">{displayFlavor} ที่คุณชิมคือ</span>
                            <span className="flip-back-flavor">{flavor}</span>
                            <div className="flip-back-meta">
                              {config.brand && <span>{config.brand}</span>}
                              {activePrice && <span>{activePrice} บาท</span>}
                            </div>
                          </div>
                        </div>
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="kiosk-thanks-sub">
                        ความคิดเห็นของคุณมีค่ามากสำหรับการพัฒนาสินค้าของเรา
                      </p>
                      <div className="kiosk-reset-track" aria-hidden="true">
                        <div className="kiosk-reset-fill" />
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    className="btn-primary kiosk-next-person-btn ripple-btn"
                    onClick={() => {
                      playTap();
                      resetForNextCustomer();
                    }}
                  >
                    <span>เริ่มผู้ชิมคนถัดไปเลย</span>
                    <ArrowRight size={18} />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
