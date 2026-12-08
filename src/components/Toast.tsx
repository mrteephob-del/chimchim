export interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
  undoRecordId?: string;
}

interface ToastProps {
  toast: ToastState | null;
  onUndo?: (recordId: string) => void;
}

export function Toast({ toast, onUndo }: ToastProps) {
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
      </div>
    </div>
  );
}
