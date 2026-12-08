import type { TasteRecord } from '../types';

export interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
  undoRecordId?: string;
  restoreRecord?: TasteRecord;
}

interface ToastProps {
  toast: ToastState | null;
  onUndo?: (recordId: string) => void;
  onRestore?: (record: TasteRecord) => void;
}

export function Toast({ toast, onUndo, onRestore }: ToastProps) {
  if (!toast) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      <div className={`toast-pill ${toast.tone}`}>
        <span>{toast.message}</span>
        {toast.undoRecordId && onUndo && (
          <button
            type="button"
            className="toast-undo-btn"
            onClick={() => onUndo(toast.undoRecordId!)}
          >
            เลิกทำ
          </button>
        )}
        {toast.restoreRecord && onRestore && (
          <button
            type="button"
            className="toast-undo-btn"
            onClick={() => onRestore(toast.restoreRecord!)}
          >
            กู้คืน
          </button>
        )}
      </div>
    </div>
  );
}
