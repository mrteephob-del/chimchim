import { useEffect, useState } from 'react';
import { ClipboardList, Copy, Crown, Image as ImageIcon, Trash2, Trophy } from 'lucide-react';
import {
  getEffectiveFlavorPrice,
  type FlavorSummaryRow,
  type ProjectConfig,
  type TasteRecord,
} from '../types';
import { playTap } from '../utils/sound';
import { findWinningFlavor } from '../utils/summaryCard';
import { SwipeableRecordCard } from './SwipeableRecordCard';

interface SummaryTabProps {
  config: ProjectConfig;
  records: TasteRecord[];
  summaryRows: FlavorSummaryRow[];
  onEditRecord: (record: TasteRecord) => void;
  onDeleteRecord: (record: TasteRecord) => void;
  onRequestClearAll: () => void;
  onOpenShareCard: () => void;
  onCopyLineSummary: () => void;
}

function useCountUp(target: number, durationMs = 480): number {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(target * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

export function SummaryTab({
  config,
  records,
  summaryRows,
  onEditRecord,
  onDeleteRecord,
  onRequestClearAll,
  onOpenShareCard,
  onCopyLineSummary,
}: SummaryTabProps) {
  const [flavorFilter, setFlavorFilter] = useState<string>('ALL');

  const totalCount = records.length;
  const totalBuy = records.filter((r) => r.decision === 'ซื้อ').length;
  const totalNoBuy = totalCount - totalBuy;
  const totalBuyPct = totalCount === 0 ? 0 : (totalBuy / totalCount) * 100;

  const animTotal = Math.round(useCountUp(totalCount));
  const animBuy = Math.round(useCountUp(totalBuy));
  const animNoBuy = Math.round(useCountUp(totalNoBuy));
  const animPct = useCountUp(totalBuyPct);

  const winner = findWinningFlavor(summaryRows);

  const filteredRecords =
    flavorFilter === 'ALL'
      ? records
      : records.filter((r) => r.flavor === flavorFilter);

  const uniqueFlavors = summaryRows.map((row) => row.flavor);

  return (
    <div className="tab-panel">
      {/* KPI strip with Count-Up animation */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-value">{animTotal}</div>
          <div className="kpi-label">ชิมทั้งหมด</div>
        </div>
        <div className="kpi-card kpi-buy">
          <div className="kpi-value green">{animBuy}</div>
          <div className="kpi-label">ซื้อ</div>
        </div>
        <div className="kpi-card kpi-nobuy">
          <div className="kpi-value red">{animNoBuy}</div>
          <div className="kpi-label">ไม่ซื้อ</div>
        </div>
        <div className="kpi-card kpi-pct">
          <div className="kpi-value teal">{animPct.toFixed(1)}%</div>
          <div className="kpi-label">% ซื้อรวม</div>
        </div>
      </div>

      {/* Winner Crown Highlight Banner */}
      {winner && (
        <section className="winner-banner">
          <div className="winner-left">
            <span className="winner-trophy-badge" aria-hidden="true">
              <Trophy size={20} strokeWidth={2.4} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="winner-kicker">รสชาติยอดนิยมอันดับ 1</div>
              <div className="winner-name">{winner.flavor}</div>
            </div>
          </div>
          <div className="winner-stat">
            <div className="winner-pct">{(winner.buyPercent * 100).toFixed(1)}%</div>
            <div className="winner-sub">
              ซื้อ {winner.buyCount}/{winner.totalCount} คน
            </div>
          </div>
        </section>
      )}

      {/* Share Card PNG & Copy for LINE */}
      {records.length > 0 && (
        <div className="summary-share-row">
          <button
            type="button"
            className="summary-share-btn ripple-btn"
            onClick={() => {
              playTap();
              onOpenShareCard();
            }}
          >
            <ImageIcon size={16} />
            <span>การ์ดรูปสรุป PNG</span>
          </button>
          <button
            type="button"
            className="summary-share-btn primary ripple-btn"
            onClick={() => {
              playTap();
              onCopyLineSummary();
            }}
          >
            <Copy size={16} />
            <span>คัดลอกส่ง LINE</span>
          </button>
        </div>
      )}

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
                  const isWinner = winner && winner.flavor === row.flavor;
                  const price = getEffectiveFlavorPrice(config, row.flavor);
                  return (
                    <tr key={row.flavor}>
                      <td>
                        <div style={{ fontWeight: 700 }}>
                          {row.flavor}
                          {price && (
                            <span style={{ fontSize: 11, opacity: 0.65, marginLeft: 5 }}>
                              {price}฿
                            </span>
                          )}
                          {isWinner && (
                            <span className="crown-inline-pill">
                              <Crown size={10} />
                              อันดับ 1
                            </span>
                          )}
                          {row.avgDeliciousness !== null && (
                            <span className="score-inline-pill">
                              😋 {row.avgDeliciousness.toFixed(1)}
                            </span>
                          )}
                        </div>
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

      {/* All Recorded Entries (Swipe Right to Edit, Swipe Left to Delete) */}
      <section className="section-card">
        <div className="section-header">
          <span className="section-label">รายการที่บันทึกไว้ ({filteredRecords.length})</span>
          <span className="section-sub">ปัดขวาแก้ไข · ปัดซ้ายลบ</span>
        </div>

        {uniqueFlavors.length > 1 && (
          <div className="filter-bar">
            <button
              type="button"
              className={`filter-pill ${flavorFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => {
                playTap();
                setFlavorFilter('ALL');
              }}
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
                  onClick={() => {
                    playTap();
                    setFlavorFilter(flavor);
                  }}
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
              <SwipeableRecordCard
                key={rec.id}
                record={rec}
                index={idx}
                onEdit={onEditRecord}
                onDelete={onDeleteRecord}
              />
            ))}
          </div>
        )}

        {records.length > 0 && (
          <button
            type="button"
            className="clear-all-btn ripple-btn"
            onClick={() => {
              playTap();
              onRequestClearAll();
            }}
          >
            <Trash2 size={16} />
            <span>ล้างข้อมูลทั้งหมด (เริ่มรอบทดสอบใหม่)</span>
          </button>
        )}
      </section>
    </div>
  );
}
