import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  QrCode,
  ScanLine,
  X,
} from 'lucide-react';
import type { ProjectConfig, TasteRecord } from '../types';
import {
  buildSetupQrUrl,
  decodeResponseQr,
  downloadQrPosterPng,
  generateQrDataUrl,
  renderSetupQrPosterDataUrl,
} from '../utils/qrCodec';
import { playBuy, playSave, playTap } from '../utils/sound';

export interface ImportRecordsResult {
  addedCount: number;
  duplicateCount: number;
  tasterName: string;
}

/* ---------- Staff Share Setup QR Modal ---------- */
interface ShareSetupQrModalProps {
  config: ProjectConfig;
  onOpenScanner: () => void;
  onToastSuccess: (msg: string) => void;
  onToastError: (msg: string) => void;
  onClose: () => void;
}

export function ShareSetupQrModal({
  config,
  onOpenScanner,
  onToastSuccess,
  onToastError,
  onClose,
}: ShareSetupQrModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [setupLink, setSetupLink] = useState<string>('');

  const requestClose = useCallback(() => {
    setIsOpen(false);
    window.setTimeout(() => onClose(), 280);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setIsOpen(true));
    });

    const url = buildSetupQrUrl(config);
    setSetupLink(url);
    generateQrDataUrl(url, 360)
      .then((dataUrl) => setQrUrl(dataUrl))
      .catch(() => onToastError('ไม่สามารถสร้าง QR Code ได้'));

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      document.body.style.overflow = prev;
    };
  }, [config, onToastError]);

  const handleCopyLink = async () => {
    if (!setupLink) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(setupLink);
      } else {
        const ta = document.createElement('textarea');
        ta.value = setupLink;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      playSave();
      onToastSuccess('คัดลอกลิงก์แบบชิมแล้ว! ส่งให้ผู้ชิมเปิดได้เลย');
    } catch {
      onToastError('ไม่สามารถคัดลอกลิงก์ได้');
    }
  };

  const handleDownloadPoster = async () => {
    if (!qrUrl) return;
    try {
      playSave();
      const posterUrl = await renderSetupQrPosterDataUrl(qrUrl, config);
      const filename = downloadQrPosterPng(posterUrl, config);
      onToastSuccess(`บันทึกรูปโปสเตอร์ ${filename} แล้ว`);
    } catch {
      onToastError('ไม่สามารถสร้างรูปโปสเตอร์ QR ได้');
    }
  };

  return (
    <div className={`modal-backdrop ${isOpen ? 'open' : ''}`} onClick={requestClose}>
      <div
        className={`modal-sheet ${isOpen ? 'open' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-handle" aria-hidden="true" />
        <div className="modal-header">
          <h2 className="modal-title">QR Code ให้ผู้ชิมสแกนตอบเอง</h2>
          <button type="button" className="modal-close-btn" onClick={requestClose} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ textAlign: 'center' }}>
          <div className="qr-meta-pills">
            {config.brand && <span className="product-summary-pill">{config.brand}</span>}
            <span className="product-summary-pill">{config.flavors.length} รสชาติ</span>
            {config.blindMode && <span className="blind-status-pill">🙈 โหมดปิดตา</span>}
          </div>

          <div className="qr-setup-frame">
            {qrUrl ? (
              <img src={qrUrl} alt="QR Code สำหรับผู้ชิม" className="qr-code-img large" />
            ) : (
              <div className="qr-loading-box">
                <QrCode size={36} />
                <span>กำลังสร้าง QR Code...</span>
              </div>
            )}
          </div>

          <div className="qr-steps-guide">
            <div>
              <strong>1.</strong> ให้ผู้ชิมใช้กล้องมือถือสแกน QR นี้เพื่อตอบบนมือถือตัวเอง
            </div>
            <div>
              <strong>2.</strong> ตอบเสร็จแล้วให้พนักงานกด <strong>สแกนรับผล</strong> เพื่อเก็บเข้าเครื่อง
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary ripple-btn"
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 14 }}
              onClick={handleCopyLink}
            >
              <Copy size={15} />
              <span>คัดลอกลิงก์</span>
            </button>
            <button
              type="button"
              className="btn-primary ripple-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                fontSize: 14,
                background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
              }}
              onClick={handleDownloadPoster}
              disabled={!qrUrl}
            >
              <Download size={15} />
              <span>เซฟรูปโปสเตอร์</span>
            </button>
          </div>
          <button
            type="button"
            className="btn-secondary ripple-btn"
            style={{
              width: '100%',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              fontSize: 14,
            }}
            onClick={() => {
              playTap();
              onClose();
              onOpenScanner();
            }}
          >
            <ScanLine size={16} />
            <span>เปิดกล้องสแกนรับผลจากผู้ชิมเลย</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Staff Live Camera QR Response Scanner Modal ---------- */
interface ScanResponseModalProps {
  onImportRecords: (records: TasteRecord[]) => ImportRecordsResult;
  onToastSuccess: (msg: string) => void;
  onToastError: (msg: string) => void;
  onClose: () => void;
}

export function ScanResponseModal({
  onImportRecords,
  onToastSuccess,
  onToastError,
  onClose,
}: ScanResponseModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'error'>('starting');
  const [cameraError, setCameraError] = useState('');
  const [sessionAdded, setSessionAdded] = useState(0);
  const [flashSuccess, setFlashSuccess] = useState(false);
  const [lastScannedNote, setLastScannedNote] = useState('');
  const [pasteInput, setPasteInput] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastRawRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const importRef = useRef(onImportRecords);
  importRef.current = onImportRecords;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const requestClose = useCallback(() => {
    stopCamera();
    setIsOpen(false);
    window.setTimeout(() => onClose(), 260);
  }, [onClose, stopCamera]);

  const handleDecodedRaw = useCallback(
    (rawText: string, fromCamera: boolean) => {
      const now = Date.now();
      if (
        fromCamera &&
        lastRawRef.current.text === rawText &&
        now - lastRawRef.current.at < 2400
      ) {
        return;
      }

      const decoded = decodeResponseQr(rawText);
      if (!decoded) {
        if (!fromCamera) {
          onToastError('ไม่พบรหัสผลชิมที่ถูกต้อง (ต้องมีข้อความขึ้นต้น CHIM2:)');
        }
        return;
      }

      lastRawRef.current = { text: rawText, at: now };
      const res = importRef.current(decoded);

      if (res.addedCount > 0) {
        playBuy();
        setSessionAdded((prev) => prev + res.addedCount);
        setLastScannedNote(`รับผลจาก "${res.tasterName}" +${res.addedCount} รายการแล้ว`);
        setFlashSuccess(true);
        window.setTimeout(() => setFlashSuccess(false), 650);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate([20, 40, 20]);
          } catch {
            // Ignore unsupported vibrate
          }
        }
        onToastSuccess(`รับผลชิมจาก "${res.tasterName}" (+${res.addedCount} รายการ) แล้ว!`);
      } else {
        playTap();
        setLastScannedNote(`สแกนข้อมูลของ "${res.tasterName}" ไปแล้ว (ไม่บันทึกซ้ำ)`);
        onToastSuccess(`ข้อมูลของ "${res.tasterName}" อยู่ในเครื่องแล้ว`);
      }
    },
    [onToastError, onToastSuccess]
  );

  // Start rear camera and continuous jsQR loop
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setIsOpen(true));
    });

    let active = true;
    let scanTimer: number | null = null;

    async function initCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (active) {
          setCameraState('error');
          setCameraError('เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง — สามารถวางรหัสจาก LINE ด้านล่างแทนได้');
        }
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraState('active');

        scanTimer = window.setInterval(() => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState < 2) return;
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          if (!vw || !vh) return;

          // Downscale to max 640px wide for fast 60fps mobile decoding
          const scale = Math.min(1, 640 / vw);
          const cw = Math.round(vw * scale);
          const ch = Math.round(vh * scale);
          if (canvas.width !== cw || canvas.height !== ch) {
            canvas.width = cw;
            canvas.height = ch;
          }
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(video, 0, 0, cw, ch);
          const imageData = ctx.getImageData(0, 0, cw, ch);
          const code = jsQR(imageData.data, cw, ch, { inversionAttempts: 'dontInvert' });
          if (code && code.data) {
            handleDecodedRaw(code.data, true);
          }
        }, 180);
      } catch {
        if (active) {
          setCameraState('error');
          setCameraError(
            'ไม่สามารถเปิดกล้องได้ (กรุณาอนุญาตสิทธิ์กล้อง หรือวางรหัสผลชิมจาก LINE ด้านล่างแทน)'
          );
        }
      }
    }

    initCamera();

    return () => {
      active = false;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (scanTimer) window.clearInterval(scanTimer);
      stopCamera();
      document.body.style.overflow = prev;
    };
  }, [handleDecodedRaw, stopCamera]);

  const handleManualPasteImport = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pasteInput.trim();
    if (!trimmed) return;
    handleDecodedRaw(trimmed, false);
    setPasteInput('');
  };

  return (
    <div className={`modal-backdrop ${isOpen ? 'open' : ''}`} onClick={requestClose}>
      <div
        className={`modal-sheet ${isOpen ? 'open' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-handle" aria-hidden="true" />
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <h2 className="modal-title">สแกนรับผลจากผู้ชิม</h2>
            {sessionAdded > 0 && (
              <span className="taster-progress-pill">+{sessionAdded} รายการ</span>
            )}
          </div>
          <button type="button" className="modal-close-btn" onClick={requestClose} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className={`scanner-viewport ${flashSuccess ? 'flash-ok' : ''}`}>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="scanner-video"
            />
            <canvas ref={canvasRef} style={{ display: 'none' }} />

            {cameraState === 'active' && (
              <div className="scanner-reticle" aria-hidden="true">
                <div className="scanner-laser" />
              </div>
            )}

            {cameraState === 'starting' && (
              <div className="scanner-overlay-msg">
                <Camera size={30} />
                <span>กำลังเปิดกล้องหลัง...</span>
              </div>
            )}

            {cameraState === 'error' && (
              <div className="scanner-overlay-msg">
                <Camera size={30} />
                <span>{cameraError}</span>
              </div>
            )}
          </div>

          {lastScannedNote && (
            <div className="scanner-status-bar">
              <CheckCircle2 size={16} />
              <span>{lastScannedNote}</span>
            </div>
          )}

          <form onSubmit={handleManualPasteImport} style={{ marginTop: 12 }}>
            <label className="form-field-label">
              หรือวางรหัสผลชิมที่ผู้ชิมส่งมาทาง LINE
            </label>
            <div className="modal-inline-add">
              <input
                type="text"
                className="text-input"
                style={{ flex: 1 }}
                placeholder="วางข้อความที่มี CHIM2:..."
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
              />
              <button
                type="submit"
                className="modal-add-icon-btn"
                disabled={!pasteInput.trim()}
                aria-label="นำเข้าจากรหัส"
                title="นำเข้า"
              >
                <ClipboardPaste size={18} />
              </button>
            </div>
          </form>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            onClick={requestClose}
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
}
