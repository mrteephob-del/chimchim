import { BarChart3, ClipboardEdit } from 'lucide-react';

export type ActiveTab = 'entry' | 'summary';

interface BottomNavProps {
  activeTab: ActiveTab;
  recordCount: number;
  onChangeTab: (tab: ActiveTab) => void;
}

export function BottomNav({ activeTab, recordCount, onChangeTab }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="แถบนำทางหลัก">
      <button
        type="button"
        className={`nav-tab ${activeTab === 'entry' ? 'active' : ''}`}
        onClick={() => onChangeTab('entry')}
      >
        <ClipboardEdit size={19} />
        <span>บันทึกผลชิม</span>
      </button>

      <button
        type="button"
        className={`nav-tab ${activeTab === 'summary' ? 'active' : ''}`}
        onClick={() => onChangeTab('summary')}
      >
        <BarChart3 size={19} />
        <span>สรุปผลและรายการ</span>
        <span key={recordCount} className="nav-badge">
          {recordCount}
        </span>
      </button>
    </nav>
  );
}
