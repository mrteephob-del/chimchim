import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { EntryForm, type EntryFormPayload } from './components/EntryForm';
import { Header } from './components/Header';
import {
  AddFlavorModal,
  AddTextModal,
  ConfirmClearModal,
  EditRecordModal,
  ProjectSettingsModal,
} from './components/Modals';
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
  type ProjectConfig,
  type TasteRecord,
} from './types';
import { exportTasteTestExcel } from './utils/excelExport';

export default function App() {
  const initial = useMemo(() => loadInitialSnapshot(), []);
  const [config, setConfig] = useState<ProjectConfig>(initial.config);
  const [records, setRecords] = useState<TasteRecord[]>(initial.records);

  const [activeTab, setActiveTab] = useState<ActiveTab>('entry');
  const [formProgress, setFormProgress] = useState<number>(33);
  const [selectedFlavor, setSelectedFlavor] = useState<string>(
    initial.config.flavors[0] ?? ''
  );

  // Modal states
  const [showProjectSettings, setShowProjectSettings] = useState(false);
  const [showAddFlavor, setShowAddFlavor] = useState(false);
  const [showAddQuickTag, setShowAddQuickTag] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TasteRecord | null>(null);
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  // Toast state
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, tone: ToastState['tone'] = 'info', undoRecordId?: string) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), message, tone, undoRecordId });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, undoRecordId ? 3800 : 2500);
    },
    []
  );

  // Reconcile from IndexedDB on mount (instant UI already hydrated from LocalStorage)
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

  const recentTasters = useMemo(() => getRecentTasters(records, 12), [records]);
  const summaryRows = useMemo(
    () => computeFlavorSummary(records, config.flavors),
    [records, config.flavors]
  );

  const persistConfig = useCallback(async (next: ProjectConfig) => {
    setConfig(next);
    await saveConfig(next);
  }, []);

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

      if (payload.autoAdvance) {
        const tasted = getTastedFlavorsForTaster(nextRecords, payload.tasterName);
        const nextFlavor = findNextUntastedFlavor(config.flavors, payload.flavor, tasted);
        if (nextFlavor) {
          setSelectedFlavor(nextFlavor);
          showToast(
            `บันทึก ${payload.flavor} แล้ว → เลื่อนไป "${nextFlavor}"`,
            'success',
            newRecord.id
          );
        } else {
          showToast(
            `บันทึกแล้ว! ${payload.tasterName} ชิมครบทั้ง ${config.flavors.length} รสชาติแล้ว`,
            'success',
            newRecord.id
          );
        }
      } else {
        showToast(
          `บันทึกแล้ว: ${payload.tasterName} — ${payload.flavor} (${payload.decision})`,
          'success',
          newRecord.id
        );
      }
    },
    [config, records, showToast]
  );

  const handleUndoRecord = useCallback(
    async (recordId: string) => {
      setRecords((prev) => prev.filter((r) => r.id !== recordId));
      await deleteRecord(recordId);
      showToast('ยกเลิกการบันทึกล่าสุดแล้ว', 'info');
    },
    [showToast]
  );

  const handleUpdateRecord = useCallback(
    async (updated: TasteRecord) => {
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      await saveRecord(updated);
      setEditingRecord(null);
      showToast('อัปเดตรายการเรียบร้อยแล้ว', 'success');
    },
    [showToast]
  );

  const handleDeleteRecord = useCallback(
    async (record: TasteRecord) => {
      setRecords((prev) => prev.filter((r) => r.id !== record.id));
      await deleteRecord(record.id);
      showToast(`ลบรายการของ ${record.tasterName} แล้ว`, 'info');
    },
    [showToast]
  );

  const handleClearAll = useCallback(async () => {
    setRecords([]);
    await clearAllRecords();
    setShowConfirmClear(false);
    showToast('ล้างข้อมูลทั้งหมดเรียบร้อย พร้อมเริ่มรอบใหม่', 'info');
  }, [showToast]);

  const handleAddFlavor = useCallback(
    async (flavorName: string, priceOverride: string) => {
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

  const handleAddQuickTag = useCallback(
    async (tag: string) => {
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
      const filename = exportTasteTestExcel(records, config);
      showToast(`ส่งออกไฟล์ ${filename} สำเร็จ`, 'success');
    } catch (err) {
      console.error('Excel export failed:', err);
      showToast('ไม่สามารถส่งออกไฟล์ Excel ได้ กรุณาลองใหม่', 'error');
    }
  }, [records, config, showToast]);

  return (
    <div className="app-shell">
      <Header
        config={config}
        recordCount={records.length}
        onEditProject={() => setShowProjectSettings(true)}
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
            onOpenProjectSettings={() => setShowProjectSettings(true)}
            onOpenAddFlavor={() => setShowAddFlavor(true)}
            onOpenAddQuickTag={() => setShowAddQuickTag(true)}
            onSubmit={handleAddRecord}
            onValidationError={(msg) => showToast(msg, 'error')}
            onProgressChange={setFormProgress}
          />
        ) : (
          <SummaryTab
            records={records}
            summaryRows={summaryRows}
            onEditRecord={(rec) => setEditingRecord(rec)}
            onDeleteRecord={handleDeleteRecord}
            onRequestClearAll={() => setShowConfirmClear(true)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        recordCount={records.length}
        onChangeTab={setActiveTab}
      />

      <Toast toast={toast} onUndo={handleUndoRecord} />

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
    </div>
  );
}
