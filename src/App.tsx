import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { EntryForm, type EntryFormPayload } from './components/EntryForm';
import { Header } from './components/Header';
import {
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
  generateId,
  getRecentTasters,
  loadConfig,
  loadInitialSnapshot,
  loadRecords,
  saveConfig,
  saveRecord,
} from './db/storage';
import { type ProjectConfig, type TasteRecord } from './types';
import { exportTasteTestExcel } from './utils/excelExport';

export default function App() {
  const initial = useMemo(() => loadInitialSnapshot(), []);
  const [config, setConfig] = useState<ProjectConfig>(initial.config);
  const [records, setRecords] = useState<TasteRecord[]>(initial.records);

  const [activeTab, setActiveTab] = useState<ActiveTab>('entry');
  const [selectedFlavor, setSelectedFlavor] = useState<string>(
    initial.config.flavors[0] ?? ''
  );
  const [selectedCountry, setSelectedCountry] = useState<string>('');

  // Modal states
  const [showProjectSettings, setShowProjectSettings] = useState(false);
  const [showAddFlavor, setShowAddFlavor] = useState(false);
  const [showAddCountry, setShowAddCountry] = useState(false);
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
      }, undoRecordId ? 3600 : 2500);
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
      const newRecord: TasteRecord = {
        id: generateId(),
        flavor: payload.flavor,
        brand: payload.brand,
        originCountry: payload.originCountry,
        price: payload.price,
        gender: payload.gender,
        ageRange: payload.ageRange,
        tasterName: payload.tasterName,
        preference: payload.preference,
        decision: payload.decision,
        reason: payload.reason,
        createdAt: now,
        updatedAt: now,
      };
      setRecords((prev) => [newRecord, ...prev]);
      await saveRecord(newRecord);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(15);
        } catch {
          // Ignore unsupported vibrate
        }
      }
      showToast(
        `บันทึกแล้ว: ${payload.tasterName} — ${payload.flavor} (${payload.decision})`,
        'success',
        newRecord.id
      );
    },
    [showToast]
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
    async (flavorName: string) => {
      const exists = config.flavors.includes(flavorName);
      if (!exists) {
        const next = { ...config, flavors: [...config.flavors, flavorName] };
        await persistConfig(next);
      }
      setSelectedFlavor(flavorName);
      setShowAddFlavor(false);
      showToast(`เพิ่มรสชาติ "${flavorName}" แล้ว`, 'success');
    },
    [config, persistConfig, showToast]
  );

  const handleAddCountry = useCallback(
    async (countryName: string) => {
      const exists = config.countries.includes(countryName);
      if (!exists) {
        const next = { ...config, countries: [...config.countries, countryName] };
        await persistConfig(next);
      }
      setSelectedCountry(countryName);
      setShowAddCountry(false);
      showToast(`เพิ่มประเทศ "${countryName}" แล้ว`, 'success');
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

  const handleToggleShowPreference = useCallback(async () => {
    const next = { ...config, showPreferenceField: !config.showPreferenceField };
    await persistConfig(next);
  }, [config, persistConfig]);

  const handleSaveProjectSettings = useCallback(
    async (updated: ProjectConfig) => {
      await persistConfig(updated);
      if (!updated.flavors.includes(selectedFlavor)) {
        setSelectedFlavor(updated.flavors[0] ?? '');
      }
      if (selectedCountry && !updated.countries.includes(selectedCountry)) {
        setSelectedCountry('');
      }
      setShowProjectSettings(false);
      showToast('บันทึกการตั้งค่ารอบการชิมแล้ว', 'success');
    },
    [persistConfig, selectedFlavor, selectedCountry, showToast]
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

      <main className="app-main">
        {activeTab === 'entry' ? (
          <EntryForm
            config={config}
            recentTasters={recentTasters}
            selectedFlavor={selectedFlavor}
            selectedCountry={selectedCountry}
            onSelectFlavor={setSelectedFlavor}
            onSelectCountry={setSelectedCountry}
            onOpenAddFlavor={() => setShowAddFlavor(true)}
            onOpenAddCountry={() => setShowAddCountry(true)}
            onOpenAddQuickTag={() => setShowAddQuickTag(true)}
            onToggleShowPreference={handleToggleShowPreference}
            onSubmit={handleAddRecord}
            onValidationError={(msg) => showToast(msg, 'error')}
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
        <AddTextModal
          title="เพิ่มรสชาติ / สินค้าใหม่"
          placeholder="เช่น รสหม่าล่า, รสคาโบนาร่า..."
          submitLabel="เพิ่มรสชาติ"
          onConfirm={handleAddFlavor}
          onClose={() => setShowAddFlavor(false)}
        />
      )}

      {showAddCountry && (
        <AddTextModal
          title="เพิ่มประเทศนำเข้า"
          placeholder="เช่น มาเลเซีย, สหรัฐอเมริกา..."
          submitLabel="เพิ่มประเทศ"
          onConfirm={handleAddCountry}
          onClose={() => setShowAddCountry(false)}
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
