import { useState } from 'react';
import { ClipboardList, Pencil, Trash2 } from 'lucide-react';
import type { FlavorSummaryRow, TasteRecord } from '../types';
import { formatTimeShort } from '../utils/dateFormat';

interface SummaryTabProps {
  records: TasteRecord[];
  summaryRows: FlavorSummaryRow[];
  onEditRecord: (record: TasteRecord) => void;
  onDeleteRecord: (record: TasteRecord) => void;
  onRequestClearAll: () => void;
}

export function SummaryTab({
  records,
  summaryRows,
  onEditRecord,
  onDeleteRecord,
  onRequestClearAll,
}: SummaryTabProps) {
  const [flavorFilter, setFlavorFilter] = useState<string>('ALL');

  const totalCount = records.length;
  const totalBuy = records.filter((r) => r.decision === 'ซื้อ').length;
  const totalNoBuy = totalCount - totalBuy;
  const totalBuyPct = totalCount === 0 ? 0 : (totalBuy / totalCount) * 100;

  const filteredRecords =
    flavorFilter === 'ALL'
      ? records
      : records.filter((r) => r.flavor === flavorFilter);

  const uniqueFlavors = summaryRows.map((row) => row.flavor);

  return (
    <div className="tab-panel">
      {/* KPI strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-value">{totalCount}</div>
          <div className="kpi-label">ชิมทั้งหมด</div>
        </div>
        <div className="kpi-card kpi-buy">
          <div className="kpi-value green">{totalBuy}</div>
          <div className="kpi-label">ซื้อ</div>
        </div>
        <div className="kpi-card kpi-nobuy">
          <div className="kpi-value red">{totalNoBuy}</div>
          <div className="kpi-label">ไม่ซื้อ</div>
        </div>
        <div className="kpi-card kpi-pct">
          <div className="kpi-value teal">{totalBuyPct.toFixed(1)}%</div>
          <div className="kpi-label">% ซื้อรวม</div>
        </div>
      </div>

      {/* Real-time Flavor Summary Table */}
      <section className="section-card">
        <div className="section-header">
          <span className="section-label">ตารางสรุปยอดตามรสชาติ</span>
          <span className="section-sub">อัปเดต Real-time</span>
        </div>

        {summaryRows.length === 0 ? (
          <div className="empty-state" style={{ padding: '20px 12px' }}>
            <div className="empty-state-title">ยังไม่มีข้อมูลการชิม</div>
            <div>เริ่มบันทึกผลชิมในแท็บ &ldquo;บันทึกผลชิม&rdquo; ได้เลย</div>
          </div>
        ) : (
          <div className="summary-table-wrap">
            <table className="summary-table">
              <thead>
                <tr>
                  <th>รสชาติ</th>
                  <th>ซื้อ</th>
                  <th>ไม่ซื้อ</th>
                  <th>รวม</th>
                  <th>% ซื้อ</th>
                </tr>
              </thead>
              <tbody>
                {summaryRows.map((row) => {
                  const pct = row.buyPercent * 100;
                  return (
                    <tr key={row.flavor}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{row.flavor}</div>
                        <div className="pct-bar-track">
                          <div
                            className="pct-bar-fill"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </td>
                      <td style={{ color: '#16a34a', fontWeight: 700 }}>{row.buyCount}</td>
                      <td style={{ color: '#dc2626', fontWeight: 600 }}>{row.noBuyCount}</td>
                      <td style={{ fontWeight: 700 }}>{row.totalCount}</td>
                      <td className="pct-cell">{pct.toFixed(1)}%</td>
                    </tr>
                  );
                })}
                <tr className="total-row">
                  <td>รวมทั้งหมด</td>
                  <td style={{ color: '#16a34a' }}>{totalBuy}</td>
                  <td style={{ color: '#dc2626' }}>{totalNoBuy}</td>
                  <td>{totalCount}</td>
                  <td className="pct-cell">{totalBuyPct.toFixed(1)}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* All Recorded Entries */}
      <section className="section-card">
        <div className="section-header">
          <span className="section-label">รายการที่บันทึกไว้ ({filteredRecords.length})</span>
          <span className="section-sub">เรียงจากล่าสุด</span>
        </div>

        {uniqueFlavors.length > 1 && (
          <div className="filter-bar">
            <button
              type="button"
              className={`filter-pill ${flavorFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setFlavorFilter('ALL')}
            >
              ทั้งหมด ({records.length})
            </button>
            {uniqueFlavors.map((flavor) => {
              const count = records.filter((r) => r.flavor === flavor).length;
              return (
                <button
                  key={flavor}
                  type="button"
                  className={`filter-pill ${flavorFilter === flavor ? 'active' : ''}`}
                  onClick={() => setFlavorFilter(flavor)}
                >
                  {flavor} ({count})
                </button>
              );
            })}
          </div>
        )}

        {filteredRecords.length === 0 ? (
          <div className="empty-state">
            <ClipboardList size={36} strokeWidth={1.6} />
            <div className="empty-state-title">ยังไม่มีรายการบันทึก</div>
            <div>ข้อมูลที่บันทึกจะเก็บไว้ในเครื่องนี้อย่างปลอดภัย</div>
          </div>
        ) : (
          <div className="records-list">
            {filteredRecords.map((rec, idx) => (
              <article
                key={rec.id}
                className={`record-item ${rec.decision === 'ไม่ซื้อ' ? 'nobuy' : ''}`}
                style={{ animationDelay: `${Math.min(idx * 35, 220)}ms` }}
              >
                <div className="record-top">
                  <div className="record-badges">
                    <span className="badge-flavor">{rec.flavor}</span>
                    <span
                      className={`badge-decision ${
                        rec.decision === 'ซื้อ' ? 'buy' : 'nobuy'
                      }`}
                    >
                      {rec.decision}
                    </span>
                    {rec.preference && (
                      <span
                        className={`badge-pref ${
                          rec.preference === 'ไม่ชอบ' ? 'dislike' : ''
                        }`}
                      >
                        {rec.preference}
                      </span>
                    )}
                  </div>
                  <div className="record-actions">
                    <button
                      type="button"
                      className="icon-action-btn"
                      onClick={() => onEditRecord(rec)}
                      aria-label={`แก้ไขรายการของ ${rec.tasterName}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-action-btn danger"
                      onClick={() => onDeleteRecord(rec)}
                      aria-label={`ลบรายการของ ${rec.tasterName}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="record-person">
                  <span
                    className={`recent-gender-pill ${
                      rec.gender === 'ช' ? 'male' : 'female'
                    }`}
                  >
                    {rec.gender}
                  </span>
                  <span>{rec.tasterName}</span>
                  {rec.ageRange && (
                    <span className="meta-pill">{rec.ageRange} ปี</span>
                  )}
                  <span className="record-time">{formatTimeShort(rec.createdAt)}</span>
                </div>

                {(rec.brand || rec.originCountry || rec.price) && (
                  <div className="record-meta-row">
                    {rec.brand && <span className="meta-pill">แบรนด์: {rec.brand}</span>}
                    {rec.originCountry && (
                      <span className="meta-pill">นำเข้า: {rec.originCountry}</span>
                    )}
                    {rec.price && <span className="meta-pill">ราคา {rec.price} บาท</span>}
                  </div>
                )}

                {rec.reason && <div className="record-reason">{rec.reason}</div>}
              </article>
            ))}
          </div>
        )}

        {records.length > 0 && (
          <button
            type="button"
            className="clear-all-btn"
            onClick={onRequestClearAll}
          >
            <Trash2 size={16} />
            <span>ล้างข้อมูลทั้งหมด (เริ่มรอบทดสอบใหม่)</span>
          </button>
        )}
      </section>
    </div>
  );
}
