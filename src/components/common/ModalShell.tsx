import React from 'react';
import { X } from 'lucide-react';

export interface ModalTabItem {
  key: string;
  label: string;
  count?: number;
  hasError?: boolean;
}

interface ModalShellProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  tabs?: ModalTabItem[];
  activeTab?: string;
  onTabChange?: (tabKey: string) => void;
  size?: 'xl' | 'large' | 'medium' | 'small';
  readOnly?: boolean;
  onSave?: () => void;
  saveDisabled?: boolean;
  saveLabel?: string;
  cancelLabel?: string;
  footerExtra?: React.ReactNode;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  open,
  title,
  subtitle,
  onClose,
  tabs,
  activeTab,
  onTabChange,
  size = 'large',
  readOnly = false,
  onSave,
  saveDisabled = false,
  saveLabel = 'Lưu',
  cancelLabel = 'Hủy',
  footerExtra,
  children,
}) => {
  if (!open) return null;

  const sizeClass =
    size === 'xl'
      ? 'w-[94vw] max-w-[1680px] h-[92vh]'
      : size === 'large'
        ? 'w-[90vw] max-w-[1440px] h-[90vh]'
        : size === 'medium'
          ? 'w-[760px] max-w-[92vw] max-h-[86vh]'
          : 'w-[520px] max-w-[92vw] max-h-[85vh]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`bg-white rounded-md border border-slate-300 shadow-xl flex flex-col overflow-hidden ${sizeClass}`}
      >
        {/* Fixed Light Blue Modal Header */}
        <div className="shrink-0 px-5 py-3.5 bg-[#E6F0FA] border-b border-[#C8DDF3] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[#1B3A6B] truncate">{title}</h2>
            {subtitle && (
              <p className="text-[12.5px] text-slate-600 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-500 hover:text-slate-800 hover:bg-white/70 transition-colors shrink-0"
            aria-label="Đóng cửa sổ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Fixed Tab Strip (when tabs exist) */}
        {tabs && tabs.length > 0 && (
          <div className="shrink-0 bg-[#F8FAFC] border-b border-slate-200 px-5 flex items-center gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onTabChange?.(tab.key)}
                  className={`relative px-4 py-2.5 text-[13px] font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#3265B4] text-[#3265B4] bg-white'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span className="ml-1.5 font-mono-code text-[12px] opacity-80">
                      ({tab.count})
                    </span>
                  )}
                  {tab.hasError && (
                    <span className="ml-1.5 text-red-600 font-bold" title="Có trường chưa hợp lệ">
                      *
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Inner Content Area */}
        <div className="flex-1 overflow-y-auto p-5 bg-white">{children}</div>

        {/* Fixed Footer */}
        <div className="shrink-0 px-5 py-3 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-between gap-3">
          <div className="text-[12.5px] text-slate-500">{footerExtra}</div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {readOnly ? 'Đóng' : cancelLabel}
            </button>
            {!readOnly && onSave && (
              <button
                type="button"
                disabled={saveDisabled}
                onClick={onSave}
                className="px-5 py-1.5 text-[13px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                {saveLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
