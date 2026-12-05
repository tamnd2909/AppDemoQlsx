import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';

export const FeedbackOverlays: React.FC = () => {
  const { toasts, dismissToast, confirmDialog, closeConfirm } = useQtsx();

  return (
    <>
      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-[90] flex flex-col gap-2 w-[380px] max-w-[92vw] pointer-events-none">
        {toasts.map((toast) => {
          const styles = {
            success: 'bg-white border-emerald-200 text-slate-800',
            error: 'bg-white border-red-200 text-slate-800',
            warning: 'bg-white border-amber-200 text-slate-800',
            info: 'bg-white border-blue-200 text-slate-800',
          }[toast.type];

          const Icon = {
            success: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
            error: <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />,
            warning: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
            info: <Info className="w-4 h-4 text-[#3265B4] shrink-0 mt-0.5" />,
          }[toast.type];

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-md border shadow-md transition-all ${styles}`}
              role="status"
            >
              {Icon}
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-slate-900">{toast.title}</p>
                {toast.description && (
                  <p className="text-[12px] text-slate-600 mt-0.5">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
                aria-label="Đóng thông báo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirmation Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4">
          <div className="bg-white rounded-md border border-slate-200 w-full max-w-[440px] shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-[#EBF3FC] border-b border-[#D2E2F5] flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-slate-900">{confirmDialog.title}</h3>
              <button
                type="button"
                onClick={closeConfirm}
                className="p-1 text-slate-500 hover:text-slate-700 rounded"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 py-4 text-[13.5px] text-slate-700 leading-relaxed">
              {confirmDialog.message}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={closeConfirm}
                className="px-4 py-1.5 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmDialog.onConfirm();
                  closeConfirm();
                }}
                className={`px-4 py-1.5 text-[13px] font-medium text-white rounded transition-colors ${
                  confirmDialog.danger
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#3265B4] hover:bg-[#275193]'
                }`}
              >
                {confirmDialog.confirmLabel || 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
