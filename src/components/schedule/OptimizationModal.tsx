import React, { useEffect, useState } from 'react';
import { CalendarDays, CalendarRange } from 'lucide-react';
import { OptimizationScopeMode } from '../../types/qtsx';
import { ModalShell } from '../common/ModalShell';
import { formatDateVi, getWeekRange } from '../../utils/scheduleHelpers';

interface OptimizationModalProps {
  open: boolean;
  targetDate: string;
  pendingDayCount: number;
  pendingWeekCount: number;
  onClose: () => void;
  onConfirm: (scopeMode: OptimizationScopeMode) => void;
}

export const OptimizationModal: React.FC<OptimizationModalProps> = ({
  open,
  targetDate,
  pendingDayCount,
  pendingWeekCount,
  onClose,
  onConfirm,
}) => {
  const [scopeMode, setScopeMode] = useState<OptimizationScopeMode>('day');

  useEffect(() => {
    if (open) {
      setScopeMode('day');
    }
  }, [open]);

  const { weekStart, weekEnd } = getWeekRange(targetDate);

  return (
    <ModalShell
      open={open}
      title="Tối ưu lịch gia công"
      subtitle={`Ngày phân bổ đang xem: ${formatDateVi(targetDate)}`}
      onClose={onClose}
      size="medium"
      onSave={() => onConfirm(scopeMode)}
      saveLabel="Xác nhận tối ưu"
      cancelLabel="Hủy"
    >
      <div className="space-y-3.5 text-[13.5px] text-slate-700 leading-relaxed">
        <div>
          <label className="block text-[13px] font-semibold text-slate-800 mb-2">
            Chọn phạm vi tối ưu <span className="text-rose-600">*</span>
          </label>

          <div className="grid grid-cols-1 gap-2.5">
            {/* Option 1: Optimize by Day */}
            <label
              className={`flex items-start gap-3 p-3 rounded border cursor-pointer transition-colors ${
                scopeMode === 'day'
                  ? 'border-[#3265B4] bg-[#EEF4FC]'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="optimization-scope"
                value="day"
                checked={scopeMode === 'day'}
                onChange={() => setScopeMode('day')}
                className="mt-1 w-4 h-4 accent-[#3265B4] cursor-pointer shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-semibold text-[#1B3A6B]">
                    <CalendarDays className="w-4 h-4 text-[#3265B4]" />
                    <span>Tối ưu theo ngày</span>
                  </div>
                  <span className="text-[12px] font-semibold text-[#3265B4] tabular-nums">
                    {pendingDayCount} kế hoạch chưa thực hiện
                  </span>
                </div>
                <div className="text-[12.5px] text-slate-600 mt-1">
                  Ngày áp dụng: <strong className="text-slate-800">{formatDateVi(targetDate)}</strong>
                </div>
                <div className="text-[12px] text-slate-500 mt-0.5">
                  Sắp xếp lại trình tự và gom nhóm theo khuôn cho các kế hoạch trong ngày đang xem.
                </div>
              </div>
            </label>

            {/* Option 2: Optimize by Week */}
            <label
              className={`flex items-start gap-3 p-3 rounded border cursor-pointer transition-colors ${
                scopeMode === 'week'
                  ? 'border-[#3265B4] bg-[#EEF4FC]'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="optimization-scope"
                value="week"
                checked={scopeMode === 'week'}
                onChange={() => setScopeMode('week')}
                className="mt-1 w-4 h-4 accent-[#3265B4] cursor-pointer shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-semibold text-[#1B3A6B]">
                    <CalendarRange className="w-4 h-4 text-[#3265B4]" />
                    <span>Tối ưu theo tuần</span>
                  </div>
                  <span className="text-[12px] font-semibold text-[#3265B4] tabular-nums">
                    {pendingWeekCount} kế hoạch chưa thực hiện
                  </span>
                </div>
                <div className="text-[12.5px] text-slate-600 mt-1">
                  Tuần áp dụng:{' '}
                  <strong className="text-slate-800">
                    {formatDateVi(weekStart)} – {formatDateVi(weekEnd)}
                  </strong>
                </div>
                <div className="text-[12px] text-slate-500 mt-0.5">
                  Gom nhóm các kế hoạch cùng khuôn giữa các ngày trong tuần, lấp khoảng trống và cân bằng tải toàn bộ máy.
                </div>
              </div>
            </label>
          </div>
        </div>

        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-3 text-[12.5px] text-slate-600">
          Hệ thống giữ nguyên các kế hoạch đang thực hiện hoặc đã hoàn thành và tự động điều chỉnh các kế hoạch chưa thực hiện để giảm thời gian thay khuôn, chờ máy.
        </div>
      </div>
    </ModalShell>
  );
};
