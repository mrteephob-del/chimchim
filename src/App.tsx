import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { ConfettiCanvas } from './components/ConfettiCanvas';
import { EntryForm, type EntryFormPayload } from './components/EntryForm';
import { Header } from './components/Header';
import { KioskMode, type KioskSubmitPayload } from './components/KioskMode';
import {
  AddFlavorModal,
  AddTasterModal,
  AddTextModal,
  BlindRevealModal,
  ConfirmClearModal,
  EditRecordModal,
  ProjectSettingsModal,
  ShareSummaryModal,
} from './components/Modals';
import {
  ScanResponseModal,
  ShareSetupQrModal,
  type ImportRecordsResult,
} from './components/QrModals';
import { SummaryTab } from './components/SummaryTab';
import { Toast, type ToastState } from './components/Toast';
import {
  clearAllRecords,
  computeFlavorSummary,
  deleteRecord,
  findNextUntastedFlavor,
  generateId,
  getRecentTasters,
  getTastedFlavorsForTaster,
  loadConfig,
  loadInitialSnapshot,
  loadRecords,
  saveConfig,
  saveRecord,
} from './db/storage';
import {
  getEffectiveFlavorPrice,
  type AgeRange,
  type Gender,
  type ProjectConfig,
  type SavedTaster,
  type TasteRecord,
} from './types';
import { exportTasteTestExcel } from './utils/excelExport';
import { decodeSetupFromHash } from './utils/qrCodec';
import {
  isSoundEnabled,
  playDelete,
  playFanfare,
  playSave,
  playTap,
  setSoundEnabled,
} from './utils/sound';
import {
  buildLineSummaryText,
  downloadSummaryPng,
  renderSummaryCardDataUrl,
} from './utils/summaryCard';

const LS_THEME_KEY = 'chimchim_theme_v1';

function loadInitialDarkMode(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(LS_THEME_KEY) === 'dark';
  } catch {
    return false;
  }
}

function isMilestoneCount(count: number): boolean {
  return count === 10 || count === 20 || count === 30 || count === 50 || (count >= 100 && count % 50 === 0);
}

export default function App() {
  const initial = useMemo(() => loadInitialSnapshot(), []);
  const [config, setConfig] = useState<ProjectConfig>(initial.config);
  const [records, setRecords] = useState<TasteRecord[]>(initial.records);

  const [activeTab, setActiveTab] = useState<ActiveTab>('entry');
  const [formProgress, setFormProgress] = useState<number>(33);
  const [selectedFlavor, setSelectedFlavor] = useState<string>(
    initial.config.flavors[0] ?? ''
  );

  // Interactive delight states
  const [darkMode, setDarkMode] = useState<boolean>(loadInitialDarkMode);
  const [soundOn, setSoundOn] = useState<boolean>(isSoundEnabled);
  const [confettiKey, setConfettiKey] = useState<number>(0);
  const [shareImageUrl, setShareImageUrl] = useState<string | null>(null);
  const [kioskOpen, setKioskOpen] = useState<boolean>(false);
  const [showBlindReveal, setShowBlindReveal] = useState<boolean>(false);
  const [showSetupQr, setShowSetupQr] = useState<boolean>(false);
  const [showScanQr, setShowScanQr] = useState<boolean>(false);
  const [guestConfig, setGuestConfig] = useState<ProjectConfig | null>(() =>
    typeof window !== 'undefined' ? decodeSetupFromHash(window.location.hash) : null
  );

  const recordsRef = useRef<TasteRecord[]>(records);
  recordsRef.current = records;

  // Listen for QR setup URL hash changes (#q=...)
  useEffect(() => {
    const syncHash = () => {
      setGuestConfig(decodeSetupFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  // Modal states
  const [showProjectSettings, setShowProjectSettings] = useState(false);
  const [showAddFlavor, setShowAddFlavor] = useState(false);
  const [addTasterDraft, setAddTasterDraft] = useState<{
    name: string;
    gender: Gender | '';
    ageRange: AgeRange;
  } | null>(null);
  const [pendingSelectedTaster, setPendingSelectedTaster] = useState<SavedTaster | null>(null);
  const [showAddQuickTag, setShowAddQuickTag] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TasteRecord | null>(null);
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  // Toast state
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Apply Dark Mode to root element and theme-color meta tag
  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    try {
      localStorage.setItem(LS_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', darkMode ? '#0f172a' : '#ffffff');
    }
  }, [darkMode]);

  const showToast = useCallback(
    (
      message: string,
      tone: ToastState['tone'] = 'info',
      options?: { undoRecordId?: string; restoreRecord?: TasteRecord }
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        message,
        tone,
        undoRecordId: options?.undoRecordId,
        restoreRecord: options?.restoreRecord,
      });
      const hasAction = Boolean(options?.undoRecordId || options?.restoreRecord);
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, hasAction ? 4200 : 2500);
    },
    []
  );

  // Reconcile from IndexedDB on mount
  useEffect(() => {
    let active = true;
    Promise.all([loadConfig(), loadRecords()]).then(([loadedConfig, loadedRecords]) => {
      if (!active) return;
      setConfig(loadedConfig);
      setRecords(loadedRecords);
      setSelectedFlavor((prev) =>
        prev && loadedConfig.flavors.includes(prev) ? prev : (loadedConfig.flavors[0] ?? '')
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const recentTasters = useMemo(
    () => getRecentTasters(records, 20, config.savedTasters ?? []),
    [records, config.savedTasters]
  );
  const summaryRows = useMemo(
    () => computeFlavorSummary(records, config.flavors),
    [records, config.flavors]
  );

  const persistConfig = useCallback(async (next: ProjectConfig) => {
    setConfig(next);
    await saveConfig(next);
  }, []);

  const handleToggleDarkMode = useCallback(() => {
    playTap();
    setDarkMode((prev) => !prev);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      if (next) {
        playTap();
      }
      return next;
    });
  }, []);

  const handleToggleBlindMode = useCallback(async () => {
    const nextBlind = !config.blindMode;
    await persistConfig({ ...config, blindMode: nextBlind });
    showToast(
      nextBlind
        ? 'เปิดโหมดปิดตาแล้ว 🙈 (ซ่อนแบรนด์และชื่อรสเป็น ตัวอย่าง A, B...)'
        : 'ปิดโหมดปิดตาแล้ว — แสดงชื่อรสชาติจริง',
      'info'
    );
  }, [config, persistConfig, showToast]);

  const handleAddRecord = useCallback(
    async (payload: EntryFormPayload) => {
      const now = Date.now();
      const effectivePrice = getEffectiveFlavorPrice(config, payload.flavor);
      const newRecord: TasteRecord = {
        id: generateId(),
        flavor: payload.flavor,
        brand: config.brand,
        originCountry: config.originCountry,
        price: effectivePrice,
        gender: payload.gender,
        ageRange: payload.ageRange,
        tasterName: payload.tasterName,
        preference: payload.preference,
        deliciousnessScore: payload.deliciousnessScore,
        decision: payload.decision,
        reason: payload.reason,
        createdAt: now,
        updatedAt: now,
      };
      const nextRecords = [newRecord, ...records];
      setRecords(nextRecords);
      await saveRecord(newRecord);

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(15);
        } catch {
          // Ignore unsupported vibrate
        }
      }

      const hitMilestone = isMilestoneCount(nextRecords.length);

      if (payload.autoAdvance) {
        const tasted = getTastedFlavorsForTaster(nextRecords, payload.tasterName);
        const nextFlavor = findNextUntastedFlavor(config.flavors, payload.flavor, tasted);
        if (nextFlavor) {
          setSelectedFlavor(nextFlavor);
          if (hitMilestone) {
            playFanfare();
            setConfettiKey(Date.now());
            showToast(
              `ครบ ${nextRecords.length} รายการแล้ว! 🎉 เลื่อนไป "${nextFlavor}"`,
              'success',
              { undoRecordId: newRecord.id }
            );
          } else {
            playSave();
            showToast(
              `บันทึก ${payload.flavor} แล้ว → เลื่อนไป "${nextFlavor}"`,
              'success',
              { undoRecordId: newRecord.id }
            );
          }
        } else {
          playFanfare();
          setConfettiKey(Date.now());
          showToast(
            `🎉 ${payload.tasterName} ชิมครบทั้ง ${config.flavors.length} รสชาติแล้ว!`,
            'success',
            { undoRecordId: newRecord.id }
          );
        }
      } else if (hitMilestone) {
        playFanfare();
        setConfettiKey(Date.now());
        showToast(
          `🎉 ครบ ${nextRecords.length} รายการแล้ว! (${payload.tasterName} — ${payload.flavor})`,
          'success',
          { undoRecordId: newRecord.id }
        );
      } else {
        playSave();
        showToast(
          `บันทึกแล้ว: ${payload.tasterName} — ${payload.flavor} (${payload.decision})`,
          'success',
          { undoRecordId: newRecord.id }
        );
      }
    },
    [config, records, showToast]
  );

  const handleImportQrRecords = useCallback(
    (incoming: TasteRecord[]): ImportRecordsResult => {
      const existingIds = new Set(recordsRef.current.map((r) => r.id));
      const fresh = incoming.filter((r) => !existingIds.has(r.id));
      const duplicateCount = incoming.length - fresh.length;
      const tasterName = incoming[0]?.tasterName || 'ผู้ชิม';

      if (fresh.length > 0) {
        const merged = [...fresh, ...recordsRef.current].sort(
          (a, b) => b.createdAt - a.createdAt
        );
        recordsRef.current = merged;
        setRecords(merged);
        fresh.forEach((rec) => {
          saveRecord(rec).catch(() => {});
        });
        setConfettiKey(Date.now());
      }

      return {
        addedCount: fresh.length,
        duplicateCount,
        tasterName,
      };
    },
    []
  );

  const handleSaveKioskRecord = useCallback(
    async (payload: KioskSubmitPayload) => {
      const now = Date.now();
      const effectivePrice = getEffectiveFlavorPrice(config, payload.flavor);
      const newRecord: TasteRecord = {
        id: generateId(),
        flavor: payload.flavor,
        brand: config.brand,
        originCountry: config.originCountry,
        price: effectivePrice,
        gender: payload.gender,
        ageRange: payload.ageRange,
        tasterName: payload.tasterName,
        preference: payload.preference,
        deliciousnessScore: payload.deliciousnessScore,
        decision: payload.decision,
        reason: payload.reason,
        createdAt: now,
        updatedAt: now,
      };
      setRecords((prev) => [newRecord, ...prev]);
      await saveRecord(newRecord);
      setConfettiKey(Date.now());
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([15, 40, 20]);
        } catch {
          // Ignore unsupported vibrate
        }
      }
    },
    [config]
  );

  const handleUndoRecord = useCallback(
    async (recordId: string) => {
      playDelete();
      setRecords((prev) => prev.filter((r) => r.id !== recordId));
      await deleteRecord(recordId);
      showToast('ยกเลิกการบันทึกล่าสุดแล้ว', 'info');
    },
    [showToast]
  );

  const handleRestoreRecord = useCallback(
    async (record: TasteRecord) => {
      playSave();
      setRecords((prev) =>
        [record, ...prev.filter((r) => r.id !== record.id)].sort(
          (a, b) => b.createdAt - a.createdAt
        )
      );
      await saveRecord(record);
      showToast(`กู้คืนรายการของ ${record.tasterName} แล้ว`, 'success');
    },
    [showToast]
  );

  const handleUpdateRecord = useCallback(
    async (updated: TasteRecord) => {
      playSave();
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      await saveRecord(updated);
      setEditingRecord(null);
      showToast('อัปเดตรายการเรียบร้อยแล้ว', 'success');
    },
    [showToast]
  );

  const handleDeleteRecord = useCallback(
    async (record: TasteRecord) => {
      playDelete();
      setRecords((prev) => prev.filter((r) => r.id !== record.id));
      await deleteRecord(record.id);
      showToast(`ลบรายการของ ${record.tasterName} แล้ว`, 'info', {
        restoreRecord: record,
      });
    },
    [showToast]
  );

  const handleClearAll = useCallback(async () => {
    playDelete();
    setRecords([]);
    await clearAllRecords();
    setShowConfirmClear(false);
    showToast('ล้างข้อมูลทั้งหมดเรียบร้อย พร้อมเริ่มรอบใหม่', 'info');
  }, [showToast]);

  const handleAddFlavor = useCallback(
    async (flavorName: string, priceOverride: string) => {
      playSave();
      const nextFlavors = config.flavors.includes(flavorName)
        ? config.flavors
        : [...config.flavors, flavorName];
      const nextFlavorPrices = { ...(config.flavorPrices ?? {}) };
      if (priceOverride) {
        nextFlavorPrices[flavorName] = priceOverride;
      }
      await persistConfig({
        ...config,
        flavors: nextFlavors,
        flavorPrices: nextFlavorPrices,
      });
      setSelectedFlavor(flavorName);
      setShowAddFlavor(false);
      showToast(
        `เพิ่มรสชาติ "${flavorName}"${priceOverride ? ` (${priceOverride} บาท)` : ''} แล้ว`,
        'success'
      );
    },
    [config, persistConfig, showToast]
  );

  const handleAddSavedTaster = useCallback(
    async (taster: SavedTaster) => {
      playSave();
      const existing = config.savedTasters ?? [];
      const filtered = existing.filter(
        (x) => x.name.trim().toLowerCase() !== taster.name.trim().toLowerCase()
      );
      const nextSavedTasters = [taster, ...filtered];
      await persistConfig({ ...config, savedTasters: nextSavedTasters });
      setPendingSelectedTaster(taster);
      setAddTasterDraft(null);
      showToast(`เพิ่มชื่อ "${taster.name}" แล้ว`, 'success');
    },
    [config, persistConfig, showToast]
  );

  const handleAddQuickTag = useCallback(
    async (tag: string) => {
      playSave();
      if (!config.quickTags.includes(tag)) {
        const next = { ...config, quickTags: [...config.quickTags, tag] };
        await persistConfig(next);
      }
      setShowAddQuickTag(false);
      showToast(`เพิ่มแท็ก "${tag}" แล้ว`, 'success');
    },
    [config, persistConfig, showToast]
  );

  const handleSaveProjectSettings = useCallback(
    async (updated: ProjectConfig) => {
      playSave();
      await persistConfig(updated);
      if (!updated.flavors.includes(selectedFlavor)) {
        setSelectedFlavor(updated.flavors[0] ?? '');
      }
      setShowProjectSettings(false);
      showToast('บันทึกการตั้งค่าสินค้าและรอบการชิมแล้ว', 'success');
    },
    [persistConfig, selectedFlavor, showToast]
  );

  const handleExportExcel = useCallback(() => {
    if (records.length === 0) {
      showToast('ยังไม่มีข้อมูลสำหรับ Export', 'error');
      return;
    }
    try {
      playFanfare();
      const filename = exportTasteTestExcel(records, config);
      showToast(`ส่งออกไฟล์ ${filename} สำเร็จ`, 'success');
    } catch (err) {
      console.error('Excel export failed:', err);
      showToast('ไม่สามารถส่งออกไฟล์ Excel ได้ กรุณาลองใหม่', 'error');
    }
  }, [records, config, showToast]);

  const handleOpenShareCard = useCallback(() => {
    if (records.length === 0) {
      showToast('ยังไม่มีข้อมูลสำหรับสร้างการ์ดสรุป', 'error');
      return;
    }
    const dataUrl = renderSummaryCardDataUrl(records, summaryRows, config);
    setShareImageUrl(dataUrl);
  }, [records, summaryRows, config, showToast]);

  const handleDownloadSharePng = useCallback(() => {
    if (!shareImageUrl) return;
    playSave();
    const filename = downloadSummaryPng(shareImageUrl, config);
    showToast(`บันทึกรูป ${filename} แล้ว`, 'success');
  }, [shareImageUrl, config, showToast]);

  const handleCopyLineSummary = useCallback(async () => {
    if (records.length === 0) {
      showToast('ยังไม่มีข้อมูลสำหรับคัดลอก', 'error');
      return;
    }
    const text = buildLineSummaryText(records, summaryRows, config);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      playSave();
      showToast('คัดลอกสรุปพร้อมวางส่งใน LINE แล้ว!', 'success');
    } catch {
      showToast('ไม่สามารถคัดลอกข้อความได้', 'error');
    }
  }, [records, summaryRows, config, showToast]);

  // If opened from a customer Setup QR link (#q=...), show dedicated Guest QR Kiosk immediately
  if (guestConfig) {
    return (
      <div className="app-shell">
        <KioskMode
          mode="guest"
          config={guestConfig}
          recentTasters={[]}
          initialFlavor={guestConfig.flavors[0] ?? ''}
          onCelebrateReveal={() => setConfettiKey(Date.now())}
          onToastError={(msg) => showToast(msg, 'error')}
          onToastSuccess={(msg) => showToast(msg, 'success')}
        />
        <Toast toast={toast} />
        <ConfettiCanvas triggerKey={confettiKey} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Header
        config={config}
        recordCount={records.length}
        darkMode={darkMode}
        soundOn={soundOn}
        onToggleDarkMode={handleToggleDarkMode}
        onToggleSound={handleToggleSound}
        onEditProject={() => {
          playTap();
          setShowProjectSettings(true);
        }}
        onExportExcel={handleExportExcel}
      />

      {activeTab === 'entry' && (
        <div className="form-progress-track" aria-hidden="true">
          <div
            className={`form-progress-fill ${formProgress >= 100 ? 'complete' : ''}`}
            style={{ width: `${formProgress}%` }}
          />
        </div>
      )}

      <main className="app-main">
        {activeTab === 'entry' ? (
          <EntryForm
            config={config}
            records={records}
            recentTasters={recentTasters}
            selectedFlavor={selectedFlavor}
            onSelectFlavor={setSelectedFlavor}
            onToggleBlindMode={handleToggleBlindMode}
            onOpenBlindReveal={() => setShowBlindReveal(true)}
            onOpenProjectSettings={() => {
              playTap();
              setShowProjectSettings(true);
            }}
            onOpenKioskMode={() => {
              if (config.flavors.length === 0) {
                showToast('กรุณาเพิ่มรสชาติอย่างน้อย 1 รสชาติก่อนเปิดโหมดผู้ชิม', 'error');
                return;
              }
              setKioskOpen(true);
            }}
            onOpenSetupQr={() => {
              if (config.flavors.length === 0) {
                showToast('กรุณาเพิ่มรสชาติอย่างน้อย 1 รสชาติก่อนสร้าง QR', 'error');
                return;
              }
              setShowSetupQr(true);
            }}
            onOpenScanQr={() => setShowScanQr(true)}
            onOpenAddFlavor={() => {
              playTap();
              setShowAddFlavor(true);
            }}
            onOpenAddTaster={(draft) => setAddTasterDraft(draft)}
            onOpenAddQuickTag={() => {
              playTap();
              setShowAddQuickTag(true);
            }}
            selectedSavedTaster={pendingSelectedTaster}
            onConsumeSelectedSavedTaster={() => setPendingSelectedTaster(null)}
            onSubmit={handleAddRecord}
            onValidationError={(msg) => showToast(msg, 'error')}
            onProgressChange={setFormProgress}
          />
        ) : (
          <SummaryTab
            config={config}
            records={records}
            summaryRows={summaryRows}
            onEditRecord={(rec) => {
              playTap();
              setEditingRecord(rec);
            }}
            onDeleteRecord={handleDeleteRecord}
            onRequestClearAll={() => setShowConfirmClear(true)}
            onOpenShareCard={handleOpenShareCard}
            onCopyLineSummary={handleCopyLineSummary}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        recordCount={records.length}
        onChangeTab={setActiveTab}
      />

      <Toast
        toast={toast}
        onUndo={handleUndoRecord}
        onRestore={handleRestoreRecord}
      />

      <ConfettiCanvas triggerKey={confettiKey} />

      {showProjectSettings && (
        <ProjectSettingsModal
          config={config}
          onSave={handleSaveProjectSettings}
          onClose={() => setShowProjectSettings(false)}
        />
      )}

      {showAddFlavor && (
        <AddFlavorModal
          onConfirm={handleAddFlavor}
          onClose={() => setShowAddFlavor(false)}
        />
      )}

      {addTasterDraft && (
        <AddTasterModal
          initialName={addTasterDraft.name}
          initialGender={addTasterDraft.gender}
          initialAgeRange={addTasterDraft.ageRange}
          onConfirm={handleAddSavedTaster}
          onClose={() => setAddTasterDraft(null)}
        />
      )}

      {showAddQuickTag && (
        <AddTextModal
          title="เพิ่ม Quick Tag เหตุผล"
          placeholder="เช่น หอมเครื่องเทศ, เส้นเหนียวนุ่ม..."
          submitLabel="เพิ่มแท็ก"
          onConfirm={handleAddQuickTag}
          onClose={() => setShowAddQuickTag(false)}
        />
      )}

      {editingRecord && (
        <EditRecordModal
          record={editingRecord}
          flavors={config.flavors}
          countries={config.countries}
          onSave={handleUpdateRecord}
          onClose={() => setEditingRecord(null)}
        />
      )}

      {showConfirmClear && (
        <ConfirmClearModal
          count={records.length}
          onConfirm={handleClearAll}
          onClose={() => setShowConfirmClear(false)}
        />
      )}

      {shareImageUrl && (
        <ShareSummaryModal
          imageDataUrl={shareImageUrl}
          onDownloadPng={handleDownloadSharePng}
          onCopyLine={handleCopyLineSummary}
          onClose={() => setShareImageUrl(null)}
        />
      )}

      {showBlindReveal && (
        <BlindRevealModal
          config={config}
          summaryRows={summaryRows}
          onRevealAllCelebration={() => setConfettiKey(Date.now())}
          onClose={() => setShowBlindReveal(false)}
        />
      )}

      {showSetupQr && (
        <ShareSetupQrModal
          config={config}
          onOpenScanner={() => setShowScanQr(true)}
          onToastSuccess={(msg) => showToast(msg, 'success')}
          onToastError={(msg) => showToast(msg, 'error')}
          onClose={() => setShowSetupQr(false)}
        />
      )}

      {showScanQr && (
        <ScanResponseModal
          onImportRecords={handleImportQrRecords}
          onToastSuccess={(msg) => showToast(msg, 'success')}
          onToastError={(msg) => showToast(msg, 'error')}
          onClose={() => setShowScanQr(false)}
        />
      )}

      {kioskOpen && (
        <KioskMode
          config={config}
          recentTasters={recentTasters}
          initialFlavor={selectedFlavor}
          onSaveRecord={handleSaveKioskRecord}
          onCelebrateReveal={() => setConfettiKey(Date.now())}
          onExit={() => {
            setKioskOpen(false);
            showToast('กลับสู่โหมดผู้ดูแลแล้ว', 'info');
          }}
          onToastError={(msg) => showToast(msg, 'error')}
        />
      )}
    </div>
  );
}
