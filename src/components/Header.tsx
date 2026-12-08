import { Calendar, FileSpreadsheet, Pencil, Utensils } from 'lucide-react';
import type { ProjectConfig } from '../types';
import { formatDateThaiDisplay } from '../utils/dateFormat';

interface HeaderProps {
  config: ProjectConfig;
  recordCount: number;
  onEditProject: () => void;
  onExportExcel: () => void;
}

export function Header({
  config,
  recordCount,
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
            <Utensils size={18} strokeWidth={2.4} />
          </span>
          <div className="header-title-wrap">
            <div className="header-title-line">
              <h1 className="header-title">ผลการทดลองชิม</h1>
              <Pencil size={13} className="header-edit-icon" />
            </div>
            <div className="header-meta">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Calendar size={12} />
                {formatDateThaiDisplay(config.testDate)}
              </span>
              <span className="offline-badge">
                <span className="offline-dot" />
                ออฟไลน์ 100%
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          className="export-btn"
          onClick={onExportExcel}
          aria-label="ส่งออกไฟล์ Excel"
        >
          <FileSpreadsheet size={18} />
          <span>Export Excel</span>
          <span key={recordCount} className="export-count-badge">
            {recordCount}
          </span>
        </button>
      </div>
    </header>
  );
}
