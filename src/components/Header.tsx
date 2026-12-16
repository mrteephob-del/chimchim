import {
  Calendar,
  FileSpreadsheet,
  Moon,
  Settings2,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ProjectConfig } from '../types';
import { formatDateThaiDisplay } from '../utils/dateFormat';

interface HeaderProps {
  config: ProjectConfig;
  recordCount: number;
  darkMode: boolean;
  soundOn: boolean;
  onToggleDarkMode: () => void;
  onToggleSound: () => void;
  onEditProject: () => void;
  onExportExcel: () => void;
}

export function Header({
  config,
  recordCount,
  darkMode,
  soundOn,
  onToggleDarkMode,
  onToggleSound,
  onEditProject,
  onExportExcel,
}: HeaderProps) {
  return (
    <header className="app-header">
      <div className="header-row">
        <button
          type="button"
          className="header-project-btn"
          onClick={onEditProject}
          aria-label="ตั้งค่ารอบการชิมและข้อมูลสินค้า"
        >
          <span className="header-brand-mark" aria-hidden="true">
            <img src="./logo.png" alt="" className="header-logo-img" />
          </span>
          <div className="header-title-wrap">
            <div className="header-title-line">
              <h1 className="header-title">ผลการทดลองชิม</h1>
            </div>
            <div className="header-meta">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Calendar size={12} />
                {formatDateThaiDisplay(config.testDate)}
              </span>
              <span className="offline-badge">
                <span className="offline-dot" />
                ออฟไลน์
              </span>
            </div>
          </div>
        </button>

        <div className="header-right-tools">
          <button
            type="button"
            className="header-tool-btn settings"
            onClick={onEditProject}
            aria-label="ตั้งค่าสินค้าและรอบการชิม"
            title="ตั้งค่า"
          >
            <Settings2 size={16} />
          </button>

          <button
            type="button"
            className={`header-tool-btn ${soundOn ? 'active' : ''}`}
            onClick={onToggleSound}
            aria-label={soundOn ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}
            title={soundOn ? 'ปิดเสียง' : 'เปิดเสียง'}
          >
            {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          <button
            type="button"
            className={`header-tool-btn ${darkMode ? 'active' : ''}`}
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดกลางคืน'}
            title={darkMode ? 'โหมดสว่าง' : 'โหมดกลางคืน'}
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            type="button"
            className="export-btn ripple-btn"
            onClick={onExportExcel}
            aria-label="ส่งออกไฟล์ Excel"
          >
            <FileSpreadsheet size={16} />
            <span className="export-btn-label">Excel</span>
            <span key={recordCount} className="export-count-badge">
              {recordCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
