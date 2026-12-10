import React, { useState, useMemo, useEffect } from 'react';
import { ModalShell } from '../common/ModalShell';
import { useQtsx } from '../../context/QtsxContext';
import {
  buildMergedTask,
  checkMergeCompatibility,
  formatDateVi,
  formatTimeOnly,
  fromEpochMinutes,
  getTaskEndEpoch,
  sliceTaskForDay,
} from '../../utils/scheduleHelpers';

interface MergePlanModalProps {
  open: boolean;
  targetDate: string;
  onClose: () => void;
}

export const MergePlanModal: React.FC<MergePlanModalProps> = ({
  open,
  targetDate,
  onClose,
}) => {
  const { db, mergeScheduleTasks, showToast } = useQtsx();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [onlyShowEligible, setOnlyShowEligible] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedIds([]);
      setOnlyShowEligible(false);
    }
  }, [open, targetDate]);

  const machineCodeMap = useMemo(() => {
    const m = new Map<string, string>();
    db.machines.forEach((mc) => m.set(mc.id, `${mc.machineCode} – ${mc.machineName}`));
    return m;
  }, [db.machines]);

  const dayTasks = useMemo(() => {
    const base = db.scheduleTasks
      .filter((t) => sliceTaskForDay(t, targetDate) !== null)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (onlyShowEligible) {
      return base.filter((t) => t.status === 'Chưa thực hiện' && t.moldId);
    }
    return base;
  }, [db.scheduleTasks, targetDate, onlyShowEligible]);

  const selectedTasks = useMemo(
    () => dayTasks.filter((t) => selectedIds.includes(t.id)),
    [dayTasks, selectedIds]
  );

  const compatibility = useMemo(() => checkMergeCompatibility(selectedTasks), [selectedTasks]);

  const preview = useMemo(() => {
    if (!compatibility.compatible || selectedTasks.length < 2) return null;
    return buildMergedTask(selectedTasks);
  }, [compatibility.compatible, selectedTasks]);

  // Quick-suggest groups (same machine + mold + part + step + Chưa thực hiện)
  const mergeableGroups = useMemo(() => {
    const map = new Map<string, string[]>();
    dayTasks.forEach((t) => {
      if (t.status === 'Chưa thực hiện' && t.moldId) {
        const key = `${t.machineId}__${t.moldId}__${t.partId}__${t.stepId}`;
        const arr = map.get(key) || [];
        arr.push(t.id);
        map.set(key, arr);
      }
    });
    return Array.from(map.entries())
      .filter(([, ids]) => ids.length >= 2)
      .map(([key, ids]) => {
        const sample = dayTasks.find((t) => t.id === ids[0])!;
        return {
          key,
          ids,
          label: `${sample.partCode} (${sample.moldCode} • ${ids.length} KH)`,
        };
      });
  }, [dayTasks]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirmMerge = () => {
    if (!compatibility.compatible) return;
    const res = mergeScheduleTasks(selectedIds);
    if (res.ok && preview) {
      showToast(
        'success',
        `Đã gộp ${selectedIds.length} kế hoạch thành ${preview.mergedTask.planCode}`,
        `Tiết kiệm ${preview.savedMinutes} phút thay khuôn (giảm ${preview.savedSetupCount} lần lên khuôn).`
      );
      onClose();
    } else if (!res.ok) {
      showToast('error', res.error || 'Không thể gộp kế hoạch');
    }
  };

  return (
    <ModalShell
      open={open}
      title="Gộp kế hoạch gia công cùng khuôn"
      subtitle={`Ngày phân bổ: ${formatDateVi(targetDate)} • Chỉ cho phép gộp các kế hoạch cùng máy, cùng khuôn, cùng chi tiết/bước gia công ở trạng thái "Chưa thực hiện"`}
      onClose={onClose}
      size="large"
      onSave={compatibility.compatible ? handleConfirmMerge : undefined}
      saveLabel="Xác nhận gộp kế hoạch"
      cancelLabel="Hủy"
      footerExtra={
        <span>
          Đã chọn: <strong className="text-[#1B3A6B] tabular-nums">{selectedIds.length}</strong>{' '}
          kế hoạch
        </span>
      }
    >
      <div className="space-y-4">
        {/* Quick Suggestion Bar */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="font-semibold text-[#1B3A6B]">Nhóm đủ điều kiện gộp trong ngày:</span>
            {mergeableGroups.length === 0 ? (
              <span className="text-slate-500">Không có cặp kế hoạch trùng khuôn đủ điều kiện.</span>
            ) : (
              mergeableGroups.map((grp) => (
                <button
                  key={grp.key}
                  type="button"
                  onClick={() => setSelectedIds(grp.ids)}
                  className="px-2.5 py-1 text-[12px] font-medium bg-white border border-[#3265B4]/40 text-[#3265B4] rounded hover:bg-[#E6F0FA] transition-colors"
                >
                  Chọn nhanh: {grp.label}
                </button>
              ))
            )}
          </div>

          <label className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyShowEligible}
              onChange={(e) => setOnlyShowEligible(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#3265B4]"
            />
            <span>Chỉ hiện kế hoạch "Chưa thực hiện" có dùng khuôn</span>
          </label>
        </div>

        {/* 13-Column Plan Selection Table */}
        <div className="border border-slate-200 rounded overflow-auto max-h-[290px]">
          <table className="w-max min-w-full border-collapse text-[12.5px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#3265B4] text-white text-left">
                <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[42px]">
                  Chọn
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                  Mã kế hoạch
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                  Mã chi tiết
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                  Tên chi tiết
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                  Máy thực hiện
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                  Mã khuôn
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                  Bước gia công
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                  SL gia công
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                  TG lên khuôn
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                  TG gia công
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                  TG xuống khuôn
                </th>
                <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                  Bắt đầu
                </th>
                <th className="px-2.5 py-2 border-b border-[#275193] whitespace-nowrap">
                  Kết thúc
                </th>
              </tr>
            </thead>
            <tbody>
              {dayTasks.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-8 text-center text-slate-500">
                    Không có kế hoạch nào trong ngày {formatDateVi(targetDate)}.
                  </td>
                </tr>
              ) : (
                dayTasks.map((t) => {
                  const checked = selectedIds.includes(t.id);
                  const endIso = fromEpochMinutes(getTaskEndEpoch(t));
                  const disabledStatus = t.status !== 'Chưa thực hiện';
                  return (
                    <tr
                      key={t.id}
                      onClick={() => toggleSelect(t.id)}
                      className={`border-b border-slate-200 cursor-pointer transition-colors ${
                        checked ? 'bg-[#EEF4FC]' : 'hover:bg-slate-50'
                      } ${disabledStatus ? 'opacity-65' : ''}`}
                    >
                      <td
                        className="px-2.5 py-2 border-r border-slate-200 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(t.id)}
                          className="w-3.5 h-3.5 accent-[#3265B4] cursor-pointer"
                        />
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 font-mono-code font-semibold text-[#1B3A6B] whitespace-nowrap">
                        {t.planCode}
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 font-mono-code whitespace-nowrap">
                        {t.partCode}
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 max-w-[190px] truncate">
                        {t.partName}
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 whitespace-nowrap">
                        {machineCodeMap.get(t.machineId) || '—'}
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 font-mono-code whitespace-nowrap">
                        {t.moldCode}
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 whitespace-nowrap">
                        {t.stepName}
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums font-semibold">
                        {t.quantity.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-amber-700">
                        {t.setupMinutes}p
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-[#1B3A6B] font-medium">
                        {t.machiningMinutes}p
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-600">
                        {t.teardownMinutes}p
                      </td>
                      <td className="px-2.5 py-2 border-r border-slate-200 font-mono-code whitespace-nowrap">
                        {formatTimeOnly(t.startTime)}
                      </td>
                      <td className="px-2.5 py-2 font-mono-code whitespace-nowrap">
                        {formatTimeOnly(endIso)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Compatibility Validation Message */}
        {selectedIds.length > 0 && !compatibility.compatible && (
          <div className="px-3.5 py-2.5 bg-amber-50 border border-amber-300 rounded text-[12.5px] text-amber-900 font-medium">
            {compatibility.reason}
          </div>
        )}

        {/* Live Before vs After Preview */}
        {preview && (
          <div className="bg-[#F4F7FB] border border-[#C8DDF3] rounded p-3.5 space-y-3">
            <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">
              Xem trước kết quả gộp kế hoạch ({selectedTasks.length} kế hoạch → 1 kế hoạch tổng hợp)
            </h3>

            {/* 6 Summary Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 tabular-nums">
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="text-[11px] text-slate-500">Tổng SL gia công</div>
                <div className="text-[15px] font-bold text-[#1B3A6B] mt-0.5">
                  {preview.totalQty.toLocaleString('vi-VN')}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="text-[11px] text-slate-500">Tổng TG trước gộp</div>
                <div className="text-[15px] font-bold text-slate-700 mt-0.5">
                  {preview.beforeTotalMinutes} phút
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="text-[11px] text-slate-500">Tổng TG sau gộp</div>
                <div className="text-[15px] font-bold text-[#3265B4] mt-0.5">
                  {preview.afterTotalMinutes} phút
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="text-[11px] text-slate-500">Số lần lên khuôn giảm</div>
                <div className="text-[15px] font-bold text-amber-700 mt-0.5">
                  -{preview.savedSetupCount} lần
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="text-[11px] text-slate-500">Số lần xuống khuôn giảm</div>
                <div className="text-[15px] font-bold text-slate-700 mt-0.5">
                  -{preview.savedTeardownCount} lần
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded p-2.5">
                <div className="text-[11px] text-emerald-700">Thời gian tiết kiệm</div>
                <div className="text-[15px] font-bold text-emerald-800 mt-0.5">
                  {preview.savedMinutes} phút
                </div>
              </div>
            </div>

            {/* Visual Comparison Bars */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11.5px]">
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-600 mb-1.5">
                  Trước khi gộp ({selectedTasks.length} lần lên/xuống khuôn tách rời):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex h-6 rounded overflow-hidden border border-slate-300 text-[10.5px] font-medium"
                    >
                      <span className="bg-[#F59E0B] text-white px-1.5 flex items-center">
                        {t.setupMinutes}p
                      </span>
                      <span className="bg-[#DCEBFB] text-[#1B3A6B] px-2 flex items-center">
                        {t.planCode} ({t.machiningMinutes}p)
                      </span>
                      <span className="bg-[#94A3B8] text-white px-1.5 flex items-center">
                        {t.teardownMinutes}p
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-[#1B3A6B] mb-1.5">
                  Sau khi gộp ({preview.mergedTask.planCode} – chỉ 1 lần lên/xuống khuôn):
                </div>
                <div className="flex h-6 w-full rounded overflow-hidden border border-[#3265B4] text-[10.5px] font-semibold">
                  <span
                    style={{ width: `${(preview.mergedTask.setupMinutes / preview.afterTotalMinutes) * 100}%` }}
                    className="bg-[#F59E0B] text-white px-1.5 flex items-center justify-center shrink-0"
                  >
                    {preview.mergedTask.setupMinutes}p
                  </span>
                  <span
                    style={{
                      width: `${(preview.mergedTask.machiningMinutes / preview.afterTotalMinutes) * 100}%`,
                    }}
                    className="bg-[#DCEBFB] text-[#1B3A6B] px-2 flex items-center justify-center truncate"
                  >
                    Gia công liên tục {preview.mergedTask.machiningMinutes}p (SL:{' '}
                    {preview.totalQty.toLocaleString('vi-VN')})
                  </span>
                  <span
                    style={{
                      width: `${(preview.mergedTask.teardownMinutes / preview.afterTotalMinutes) * 100}%`,
                    }}
                    className="bg-[#94A3B8] text-white px-1.5 flex items-center justify-center shrink-0"
                  >
                    {preview.mergedTask.teardownMinutes}p
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
