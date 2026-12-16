import { useRef, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { getDeliciousnessEmoji, type TasteRecord } from '../types';
import { formatTimeShort } from '../utils/dateFormat';

interface SwipeableRecordCardProps {
  record: TasteRecord;
  index: number;
  onEdit: (record: TasteRecord) => void;
  onDelete: (record: TasteRecord) => void;
}

const SWIPE_THRESHOLD = 74;
const MAX_DRAG = 112;

export function SwipeableRecordCard({
  record,
  index,
  onEdit,
  onDelete,
}: SwipeableRecordCardProps) {
  const [offsetX, setOffsetX] = useState(0);
  const [swiping, setSwiping] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lockedDirRef = useRef<'none' | 'horizontal' | 'vertical'>('none');

  const handleTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const t = e.touches[0];
    startXRef.current = t.clientX;
    startYRef.current = t.clientY;
    lockedDirRef.current = 'none';
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const dx = t.clientX - startXRef.current;
    const dy = t.clientY - startYRef.current;

    if (lockedDirRef.current === 'none') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      lockedDirRef.current = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'horizontal' : 'vertical';
    }
    if (lockedDirRef.current !== 'horizontal') return;

    setSwiping(true);
    const clamped = Math.max(-MAX_DRAG, Math.min(MAX_DRAG, dx));
    setOffsetX(clamped);
  };

  const handleTouchEnd = () => {
    if (lockedDirRef.current === 'horizontal') {
      if (offsetX >= SWIPE_THRESHOLD) {
        onEdit(record);
      } else if (offsetX <= -SWIPE_THRESHOLD) {
        onDelete(record);
      }
    }
    lockedDirRef.current = 'none';
    setSwiping(false);
    setOffsetX(0);
  };

  return (
    <div
      className="swipe-card-shell"
      style={{ animationDelay: `${Math.min(index * 30, 180)}ms` }}
    >
      <div className="swipe-backdrop-actions" aria-hidden="true">
        <div className="swipe-side edit">
          <Pencil size={16} />
          <span>แก้ไข</span>
        </div>
        <div className="swipe-side delete">
          <span>ลบ</span>
          <Trash2 size={16} />
        </div>
      </div>

      <article
        className={`record-item swipe-foreground ${
          record.decision === 'ไม่ซื้อ' ? 'nobuy' : ''
        } ${swiping ? 'swiping' : ''}`}
        style={{
          transform: offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
          animation: 'none',
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <div className="record-top">
          <div className="record-badges">
            <span className="badge-flavor">{record.flavor}</span>
            <span
              className={`badge-decision ${
                record.decision === 'ซื้อ' ? 'buy' : 'nobuy'
              }`}
            >
              {record.decision}
            </span>
            {record.preference && (
              <span
                className={`badge-pref ${
                  record.preference === 'ไม่ชอบ'
                    ? 'dislike'
                    : record.preference === 'เฉยๆ'
                      ? 'neutral'
                      : ''
                }`}
              >
                {record.preference}
              </span>
            )}
            {record.deliciousnessScore ? (
              <span className="badge-score">
                {getDeliciousnessEmoji(record.deliciousnessScore)} {record.deliciousnessScore}/5
              </span>
            ) : null}
          </div>
          <div className="record-actions">
            <button
              type="button"
              className="icon-action-btn"
              onClick={() => onEdit(record)}
              aria-label={`แก้ไขรายการของ ${record.tasterName}`}
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="icon-action-btn danger"
              onClick={() => onDelete(record)}
              aria-label={`ลบรายการของ ${record.tasterName}`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        <div className="record-person">
          <span
            className={`recent-gender-pill ${
              record.gender === 'ช' ? 'male' : 'female'
            }`}
          >
            {record.gender}
          </span>
          <span>{record.tasterName}</span>
          {record.ageRange && <span className="meta-pill">{record.ageRange} ปี</span>}
          <span className="record-time">{formatTimeShort(record.createdAt)}</span>
        </div>

        {(record.brand || record.originCountry || record.price) && (
          <div className="record-meta-row">
            {record.brand && <span className="meta-pill">แบรนด์: {record.brand}</span>}
            {record.originCountry && (
              <span className="meta-pill">นำเข้า: {record.originCountry}</span>
            )}
            {record.price && <span className="meta-pill">ราคา {record.price} บาท</span>}
          </div>
        )}

        {record.reason && <div className="record-reason">{record.reason}</div>}
      </article>
    </div>
  );
}
