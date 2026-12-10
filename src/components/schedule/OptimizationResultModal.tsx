import React, { useMemo, useState } from 'react';
import { ModalShell } from '../common/ModalShell';
import { OptimizationResult } from '../../types/qtsx';
import { useQtsx } from '../../context/QtsxContext';
import { formatDateVi } from '../../utils/scheduleHelpers';
import { MachineGanttChart } from './MachineGanttChart';

interface OptimizationResultModalProps {
  result: OptimizationResult | null;
  onClose: () => void;
  onApply: (result: OptimizationResult) => void;
}

export const OptimizationResultModal: React.FC<OptimizationResultModalProps> = ({
  result,
  onClose,
  onApply,
}) => {
  const { db } = useQtsx();
  const [viewMode, setViewMode] = useState<'both' | 'after' | 'before'>('both');

  const scopedMachines = useMemo(() => {
    if (!result) return [];
    if (result.config.machineScope === 'all') return db.machines;
    return db.machines.filter((m) => m.id === result.config.machineScope);
  }, [db.machines, result]);

  if (!result) return null;

  const { beforeMetrics, afterMetrics, config, adjustments, savedMinutes, adjustedCount } = result;
  const setupDiff = beforeMetrics.setupCount - afterMetrics.setupCount;
  const moldTimeDiff = beforeMetrics.totalMoldChangeMinutes - afterMetrics.totalMoldChangeMinutes;
  const idleDiff = beforeMetrics.totalIdleMinutes - afterMetrics.totalIdleMinutes;

  return (
    <ModalShell
      open={Boolean(result)}
      title="Kết quả đề xuất tối ưu lịch gia công"
      subtitle={`Ngày ${formatDateVi(config.targetDate)} • So sánh phương án trước và sau tối ưu trước khi áp dụng`}
      onClose={onClose}
      size="large"
      onSave={() => onApply(result)}
      saveLabel="Áp dụng phương án tối ưu"
      cancelLabel="Hủy"
      footerExtra={
        <span>
          Số kế hoạch được điều chỉnh:{' '}
          <strong className="text-[#1B3A6B] tabular-nums">{adjustedCount}</strong> • Tổng thời
          gian tiết kiệm:{' '}
          <strong className="text-emerald-700 tabular-nums">{savedMinutes} phút</strong>
        </span>
      }
    >
      <div className="space-y-4">
        {/* Comparison Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 tabular-nums">
          <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-2.5">
            <div className="text-[11px] text-slate-600">TG lên/xuống khuôn</div>
            <div className="text-[14px] font-bold text-[#1B3A6B] mt-0.5">
              {beforeMetrics.totalMoldChangeMinutes}p → {afterMetrics.totalMoldChangeMinutes}p
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold">
              {moldTimeDiff >= 0 ? `Giảm ${moldTimeDiff} phút` : `Tăng ${Math.abs(moldTimeDiff)} phút`}
            </div>
          </div>

          <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-2.5">
            <div className="text-[11px] text-slate-600">TG chờ trống máy</div>
            <div className="text-[14px] font-bold text-[#1B3A6B] mt-0.5">
              {beforeMetrics.totalIdleMinutes}p → {afterMetrics.totalIdleMinutes}p
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold">
              {idleDiff >= 0 ? `Giảm ${idleDiff} phút` : `Thay đổi ${Math.abs(idleDiff)} phút`}
            </div>
          </div>

          <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-2.5">
            <div className="text-[11px] text-slate-600">Số lần lên khuôn</div>
            <div className="text-[14px] font-bold text-[#1B3A6B] mt-0.5">
              {beforeMetrics.setupCount} → {afterMetrics.setupCount} lần
            </div>
            <div className="text-[11px] text-amber-700 font-semibold">
              {setupDiff > 0 ? `Giảm ${setupDiff} lần thay khuôn` : 'Giữ ổn định'}
            </div>
          </div>

          <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-2.5">
            <div className="text-[11px] text-slate-600">Kế hoạch điều chỉnh</div>
            <div className="text-[16px] font-bold text-[#3265B4] mt-0.5">{adjustedCount}</div>
            <div className="text-[11px] text-slate-500">trên phạm vi máy đã chọn</div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded p-2.5">
            <div className="text-[11px] text-emerald-800">Tổng thời gian tiết kiệm</div>
            <div className="text-[16px] font-bold text-emerald-800 mt-0.5">{savedMinutes} phút</div>
            <div className="text-[11px] text-emerald-700">Có thể hoàn tác sau khi áp dụng</div>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center justify-between">
          <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">
            Biểu đồ Gantt so sánh trước và sau tối ưu
          </h3>
          <div className="inline-flex rounded border border-slate-300 overflow-hidden text-[12px]">
            {[
              { id: 'both', label: 'So sánh cả hai' },
              { id: 'after', label: 'Chỉ xem Sau tối ưu' },
              { id: 'before', label: 'Chỉ xem Trước tối ưu' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id as 'both' | 'after' | 'before')}
                className={`px-3 py-1 font-medium ${
                  viewMode === tab.id
                    ? 'bg-[#3265B4] text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Before & After Gantt Previews */}
        <div className="space-y-3">
          {(viewMode === 'both' || viewMode === 'before') && (
            <div className="border border-slate-300 rounded p-2.5 bg-slate-50">
              <div className="text-[12.5px] font-bold text-slate-700 mb-1.5">
                A. Lịch hiện tại (Trước tối ưu)
              </div>
              <MachineGanttChart
                machines={scopedMachines}
                processStages={db.processStages}
                tasks={result.beforeTasks}
                targetDate={config.targetDate}
                compact
                maxHeightClass="max-h-[250px]"
                onSelectTask={() => {}}
              />
            </div>
          )}

          {(viewMode === 'both' || viewMode === 'after') && (
            <div className="border border-[#3265B4]/40 rounded p-2.5 bg-[#F4F8FE]">
              <div className="text-[12.5px] font-bold text-[#1B3A6B] mb-1.5">
                B. Phương án đề xuất (Sau tối ưu)
              </div>
              <MachineGanttChart
                machines={scopedMachines}
                processStages={db.processStages}
                tasks={result.afterTasks}
                targetDate={config.targetDate}
                compact
                maxHeightClass="max-h-[250px]"
                onSelectTask={() => {}}
              />
            </div>
          )}
        </div>

        {/* Detailed Adjustments Table */}
        <div className="border border-slate-200 rounded overflow-hidden">
          <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[#1B3A6B]">
              Danh sách điều chỉnh chi tiết ({adjustments.length})
            </h4>
          </div>

          <div className="overflow-auto max-h-[220px]">
            <table className="w-full border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#3265B4] text-white text-left">
                  <th className="px-3 py-2 border-r border-[#275193]">Mã kế hoạch</th>
                  <th className="px-3 py-2 border-r border-[#275193]">Chi tiết</th>
                  <th className="px-3 py-2 border-r border-[#275193]">Máy (Cũ → Mới)</th>
                  <th className="px-3 py-2 border-r border-[#275193]">Bắt đầu (Cũ → Mới)</th>
                  <th className="px-3 py-2 border-r border-[#275193]">Kết thúc (Cũ → Mới)</th>
                  <th className="px-3 py-2">Lý do điều chỉnh</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {adjustments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      Lịch hiện tại đã đạt trạng thái tối ưu theo cấu hình đã chọn.
                    </td>
                  </tr>
                ) : (
                  adjustments.map((adj, idx) => (
                    <tr key={`${adj.planCode}_${idx}`} className="border-b border-slate-200">
                      <td className="px-3 py-2 border-r border-slate-200 font-mono-code font-semibold text-[#1B3A6B] whitespace-nowrap">
                        {adj.planCode}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-200">
                        <span className="font-mono-code font-medium">{adj.partCode}</span> –{' '}
                        {adj.partName}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-200 font-mono-code whitespace-nowrap">
                        {adj.oldMachineCode === adj.newMachineCode ? (
                          adj.newMachineCode
                        ) : (
                          <span className="text-[#3265B4] font-semibold">
                            {adj.oldMachineCode} → {adj.newMachineCode}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-200 font-mono-code whitespace-nowrap">
                        {adj.oldStart} → <strong className="text-[#1B3A6B]">{adj.newStart}</strong>
                      </td>
                      <td className="px-3 py-2 border-r border-slate-200 font-mono-code whitespace-nowrap">
                        {adj.oldEnd} → <strong className="text-[#1B3A6B]">{adj.newEnd}</strong>
                      </td>
                      <td className="px-3 py-2 text-slate-700">{adj.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
