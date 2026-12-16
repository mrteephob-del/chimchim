import { BarChart3, ClipboardEdit } from 'lucide-react';
import { playTap } from '../utils/sound';

export type ActiveTab = 'entry' | 'summary';

interface BottomNavProps {
  activeTab: ActiveTab;
  recordCount: number;
  onChangeTab: (tab: ActiveTab) => void;
}

export function BottomNav({ activeTab, recordCount, onChangeTab }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="แถบนำทางหลัก">
      <div className="bottom-nav-track">
        <span
          className={`nav-glider ${activeTab === 'summary' ? 'right' : ''}`}
          aria-hidden="true"
        />
        <button
          type="button"
          className={`nav-tab ripple-btn ${activeTab === 'entry' ? 'active' : ''}`}
          onClick={() => {
            if (activeTab !== 'entry') playTap();
            onChangeTab('entry');
          }}
        >
          <ClipboardEdit size={19} />
          <span>บันทึกผลชิม</span>
        </button>

        <button
          type="button"
          className={`nav-tab ripple-btn ${activeTab === 'summary' ? 'active' : ''}`}
          onClick={() => {
            if (activeTab !== 'summary') playTap();
            onChangeTab('summary');
          }}
        >
          <BarChart3 size={19} />
          <span>สรุปผลและรายการ</span>
          <span key={recordCount} className="nav-badge">
            {recordCount}
          </span>
        </button>
      </div>
    </nav>
  );
}
