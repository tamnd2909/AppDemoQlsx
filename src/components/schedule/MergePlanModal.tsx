import React, { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronRight, Eye } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useQtsx } from '../../context/QtsxContext';
import { Mold, ScheduleTask, TaskExecutionStatus } from '../../types/qtsx';
import {
  buildMergedTask,
  checkMoldMergeCompatibility,
  formatDateVi,
  formatTimeOnly,
  fromEpochMinutes,
  getTaskEndEpoch,
  getTasksForMold,
} from '../../utils/scheduleHelpers';

interface MergePlanModalProps {
  open: boolean;
  targetDate: string;
  onClose: () => void;
}

interface MoldEntry {
  mold: Mold;
  tasks: ScheduleTask[];
  uniquePartCount: number;
  eligibleCount: number;
}

const STATUS_BADGE_MAP: Record<TaskExecutionStatus, string> = {
  'Chờ phân bổ': 'bg-amber-50 text-amber-800 border-amber-300',
  'Chưa thực hiện': 'bg-slate-100 text-slate-700 border-slate-300',
  'Đang thực hiện': 'bg-sky-50 text-[#1B3A6B] border-sky-300',
  'Đã hoàn thành': 'bg-emerald-50 text-emerald-800 border-emerald-300',
};

export const MergePlanModal: React.FC<MergePlanModalProps> = ({
  open,
  targetDate,
  onClose,
}) => {
  const { db, mergeScheduleTasks, showToast } = useQtsx();

  const [globalQuery, setGlobalQuery] = useState('');
  const [expandedMoldIds, setExpandedMoldIds] = useState<Set<string>>(new Set());
  const [activeMoldId, setActiveMoldId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  // Per-mold local table search & pagination state
  const [moldSearchMap, setMoldSearchMap] = useState<Record<string, string>>({});
  const [moldPageMap, setMoldPageMap] = useState<Record<string, number>>({});
  const [moldPageSizeMap, setMoldPageSizeMap] = useState<Record<string, number>>({});

  const machineMap = useMemo(() => {
    const m = new Map<string, string>();
    db.machines.forEach((mc) => m.set(mc.id, `${mc.machineCode} – ${mc.machineName}`));
    return m;
  }, [db.machines]);

  // Build entries for ALL molds, prioritizing molds with plans in targetDate
  const allMoldEntries = useMemo<MoldEntry[]>(() => {
    const entries = db.molds.map((mold) => {
      const tasks = getTasksForMold(mold.id, db.scheduleTasks, db.operationGroups, targetDate);
      const uniquePartCount = new Set(tasks.map((t) => t.partId)).size;
      const eligibleCount = tasks.filter((t) => t.status === 'Chưa thực hiện').length;
      return {
        mold,
        tasks,
        uniquePartCount,
        eligibleCount,
      };
    });

    return entries.sort((a, b) => {
      if (a.tasks.length > 0 && b.tasks.length === 0) return -1;
      if (a.tasks.length === 0 && b.tasks.length > 0) return 1;
      if (b.tasks.length !== a.tasks.length) return b.tasks.length - a.tasks.length;
      return a.mold.moldCode.localeCompare(b.mold.moldCode);
    });
  }, [db.molds, db.scheduleTasks, db.operationGroups, targetDate]);

  // Reset modal state on open / date change; auto-expand molds with >= 2 eligible plans
  useEffect(() => {
    if (!open) return;
    setGlobalQuery('');
    setActiveMoldId('');
    setSelectedIds([]);
    setShowPreview(false);
    setMoldSearchMap({});
    setMoldPageMap({});
    setMoldPageSizeMap({});

    const initialExpanded = new Set<string>();
    allMoldEntries.forEach((entry) => {
      if (entry.eligibleCount >= 2) {
        initialExpanded.add(entry.mold.id);
      }
    });
    if (initialExpanded.size === 0) {
      const firstWithTasks = allMoldEntries.find((e) => e.tasks.length > 0);
      if (firstWithTasks) initialExpanded.add(firstWithTasks.mold.id);
    }
    setExpandedMoldIds(initialExpanded);
  }, [open, targetDate]);

  const visibleMoldEntries = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return allMoldEntries;
    return allMoldEntries.filter(({ mold, tasks }) => {
      if (
        mold.moldCode.toLowerCase().includes(q) ||
        mold.moldName.toLowerCase().includes(q) ||
        mold.moldType.toLowerCase().includes(q)
      ) {
        return true;
      }
      return tasks.some(
        (t) =>
          t.planCode.toLowerCase().includes(q) ||
          t.partCode.toLowerCase().includes(q) ||
          t.partName.toLowerCase().includes(q)
      );
    });
  }, [allMoldEntries, globalQuery]);

  const moldsWithPlansCount = useMemo(
    () => allMoldEntries.filter((e) => e.tasks.length > 0).length,
    [allMoldEntries]
  );

  const toggleMoldExpand = (moldId: string) => {
    setExpandedMoldIds((prev) => {
      const next = new Set(prev);
      if (next.has(moldId)) next.delete(moldId);
      else next.add(moldId);
      return next;
    });
  };

  const expandAllVisible = () => {
    setExpandedMoldIds(new Set(visibleMoldEntries.map((e) => e.mold.id)));
  };

  const collapseAll = () => {
    setExpandedMoldIds(new Set());
  };

  const activeMoldEntry = useMemo(
    () => allMoldEntries.find((e) => e.mold.id === activeMoldId),
    [allMoldEntries, activeMoldId]
  );

  const selectedTasks = useMemo(() => {
    if (!activeMoldEntry) return [];
    return activeMoldEntry.tasks.filter((t) => selectedIds.includes(t.id));
  }, [activeMoldEntry, selectedIds]);

  const compatibility = useMemo(
    () =>
      checkMoldMergeCompatibility(
        selectedTasks,
        activeMoldEntry?.mold,
        '',
        db.scheduleTasks,
        db.parts,
        db.machines
      ),
    [selectedTasks, activeMoldEntry, db.scheduleTasks, db.parts, db.machines]
  );

  useEffect(() => {
    if (!compatibility.compatible) {
      setShowPreview(false);
    }
  }, [compatibility.compatible]);

  const preview = useMemo(() => {
    if (!compatibility.compatible || selectedTasks.length < 2) return null;
    return buildMergedTask(selectedTasks, compatibility.resolvedMachineId, db.scheduleTasks);
  }, [compatibility.compatible, compatibility.resolvedMachineId, selectedTasks, db.scheduleTasks]);

  const toggleSelectTask = (moldId: string, taskId: string, eligible: boolean) => {
    if (!eligible) return;
    if (activeMoldId !== moldId) {
      setActiveMoldId(moldId);
      setSelectedIds([taskId]);
      setShowPreview(false);
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const toggleSelectAllForMold = (moldId: string, eligibleTasks: ScheduleTask[]) => {
    if (eligibleTasks.length === 0) return;
    const eligibleIds = eligibleTasks.map((t) => t.id);
    const allCheckedInMold =
      activeMoldId === moldId && eligibleIds.every((id) => selectedIds.includes(id));

    if (allCheckedInMold) {
      setSelectedIds((prev) => prev.filter((id) => !eligibleIds.includes(id)));
      return;
    }

    if (activeMoldId !== moldId) {
      setActiveMoldId(moldId);
      setSelectedIds(eligibleIds);
      setShowPreview(false);
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...eligibleIds])));
    }
  };

  const handleConfirmMerge = () => {
    if (!compatibility.compatible || !preview || !activeMoldEntry) return;
    const res = mergeScheduleTasks(selectedIds, compatibility.resolvedMachineId);
    if (res.ok) {
      showToast(
        'success',
        `Đã gộp ${selectedIds.length} kế hoạch theo khuôn ${activeMoldEntry.mold.moldCode} thành ${preview.mergedTask.planCode}`,
        `Thực hiện trên máy ${machineMap.get(compatibility.resolvedMachineId) || ''}, tiết kiệm ${preview.savedMinutes} phút thay khuôn.`
      );
      onClose();
    } else {
      showToast('error', res.error || 'Không thể gộp kế hoạch');
    }
  };

  return (
    <ModalShell
      open={open}
      title="Gộp kế hoạch gia công theo khuôn"
      subtitle={`Ngày phân bổ đang xem: ${formatDateVi(targetDate)} • Mở từng cụm khuôn để xem chi tiết và chọn các kế hoạch cùng khuôn cần gộp`}
      onClose={onClose}
      size="xl"
      onSave={handleConfirmMerge}
      saveDisabled={!compatibility.compatible}
      saveLabel="Xác nhận gộp kế hoạch"
      cancelLabel="Hủy"
      footerExtra={
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Đã chọn:{' '}
            <strong className="text-[#1B3A6B] tabular-nums">{selectedIds.length}</strong> kế hoạch
          </span>
          {activeMoldEntry && selectedIds.length > 0 && (
            <span>
              • Khuôn:{' '}
              <strong className="font-mono-code text-[#3265B4]">
                {activeMoldEntry.mold.moldCode}
              </strong>
            </span>
          )}
        </div>
      }
    >
      <div className="space-y-3.5">
        {/* ==================== THANH CÔNG CỤ TRÊN CÙNG ==================== */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-[12.5px]">
              <span className="font-semibold text-slate-700">Ngày phân bổ:</span>
              <span className="px-2.5 py-1 bg-white border border-slate-300 rounded font-mono-code font-semibold text-[#1B3A6B]">
                {formatDateVi(targetDate)}
              </span>
            </div>

            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Tìm khuôn, mã kế hoạch, mã hoặc tên chi tiết..."
              className="erp-input !w-[300px]"
            />

            <span className="text-[12.5px] text-slate-600 tabular-nums">
              Hiển thị <strong className="text-[#1B3A6B]">{visibleMoldEntries.length}</strong> khuôn (
              <strong className="text-[#3265B4]">{moldsWithPlansCount}</strong> khuôn có kế hoạch trong ngày)
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={expandAllVisible}
              className="px-2.5 py-1 text-[12px] font-medium text-[#3265B4] bg-white border border-[#B8D1EE] rounded hover:bg-[#E6F0FA]"
            >
              Mở rộng tất cả
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1 text-[12px] font-medium text-slate-600 bg-white border border-slate-300 rounded hover:bg-slate-50"
            >
              Thu gọn tất cả
            </button>
          </div>
        </div>

        {/* ==================== DANH SÁCH CÁC CỤM KHUÔN (COLLAPSE) ==================== */}
        {visibleMoldEntries.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-md px-6 py-10 text-center text-[13px] text-slate-500">
            Không tìm thấy khuôn hoặc kế hoạch phù hợp với từ khóa tìm kiếm.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleMoldEntries.map(({ mold, tasks, uniquePartCount, eligibleCount }) => {
              const isExpanded = expandedMoldIds.has(mold.id);
              const isActiveMold = activeMoldId === mold.id && selectedIds.length > 0;
              const moldSearch = (moldSearchMap[mold.id] || '').trim().toLowerCase();

              const filteredTasks = moldSearch
                ? tasks.filter(
                    (t) =>
                      t.planCode.toLowerCase().includes(moldSearch) ||
                      t.partCode.toLowerCase().includes(moldSearch) ||
                      t.partName.toLowerCase().includes(moldSearch)
                  )
                : tasks;

              const pageSize = moldPageSizeMap[mold.id] || 10;
              const totalPages = Math.max(1, Math.ceil(filteredTasks.length / pageSize));
              const safePage = Math.min(moldPageMap[mold.id] || 1, totalPages);
              const pagedTasks = filteredTasks.slice(
                (safePage - 1) * pageSize,
                safePage * pageSize
              );

              const eligibleFiltered = filteredTasks.filter((t) => t.status === 'Chưa thực hiện');
              const allEligibleChecked =
                isActiveMold &&
                eligibleFiltered.length > 0 &&
                eligibleFiltered.every((t) => selectedIds.includes(t.id));

              return (
                <div
                  key={mold.id}
                  className={`border rounded-md overflow-hidden bg-white transition-colors ${
                    isActiveMold ? 'border-[#3265B4]' : 'border-[#C8DDF3]'
                  }`}
                >
                  {/* Mold Collapse Header */}
                  <div
                    onClick={() => toggleMoldExpand(mold.id)}
                    className={`px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none border-b ${
                      isExpanded
                        ? 'bg-[#E6F0FA] border-[#C8DDF3]'
                        : tasks.length > 0
                          ? 'bg-[#F4F8FD] border-transparent hover:bg-[#EAF2FC]'
                          : 'bg-slate-50 border-transparent hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-[#1B3A6B] shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#1B3A6B] shrink-0" />
                      )}

                      <span className="font-mono-code font-bold text-[13.5px] text-[#1B3A6B] shrink-0">
                        {mold.moldCode}
                      </span>
                      <span className="font-semibold text-[13.5px] text-slate-900 truncate">
                        {mold.moldName}
                      </span>
                      <span className="text-[12px] text-slate-500 whitespace-nowrap">
                        · {mold.moldType} · {mold.cavityCount} lòng
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-[12px] tabular-nums shrink-0">
                      {isActiveMold && (
                        <span className="px-2 py-0.5 rounded bg-[#3265B4] text-white font-semibold">
                          Đang chọn {selectedIds.length} KH
                        </span>
                      )}
                      <span className="text-slate-600">
                        <strong className="text-slate-900">{uniquePartCount}</strong> chi tiết
                        {' · '}
                        <strong className={tasks.length > 0 ? 'text-[#3265B4]' : 'text-slate-500'}>
                          {tasks.length}
                        </strong>{' '}
                        kế hoạch
                        {eligibleCount > 0 && (
                          <span className="text-slate-500">
                            {' '}
                            ({eligibleCount} chưa thực hiện)
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Mold Expanded Detail Panel */}
                  {isExpanded && (
                    <div className="p-3 space-y-3 bg-white">
                      {tasks.length === 0 ? (
                        <div className="py-4 text-center text-[12.5px] text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded">
                          Không có kế hoạch gia công nào sử dụng khuôn{' '}
                          <strong className="font-mono-code text-slate-700">{mold.moldCode}</strong>{' '}
                          trong ngày {formatDateVi(targetDate)}.
                        </div>
                      ) : (
                        <>
                          {/* Mold Local Search & Actions */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={moldSearchMap[mold.id] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setMoldSearchMap((prev) => ({ ...prev, [mold.id]: val }));
                                  setMoldPageMap((prev) => ({ ...prev, [mold.id]: 1 }));
                                }}
                                placeholder={`Lọc kế hoạch khuôn ${mold.moldCode}...`}
                                className="erp-input !w-[240px]"
                              />
                              <span className="text-[12px] text-slate-600 tabular-nums">
                                <strong className="text-slate-800">{filteredTasks.length}</strong> kế hoạch (
                                <strong className="text-[#3265B4]">{eligibleFiltered.length}</strong> chưa thực hiện)
                              </span>
                            </div>

                            {isActiveMold && compatibility.compatible && (
                              <button
                                type="button"
                                onClick={() => setShowPreview((v) => !v)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-[#3265B4] bg-[#EEF4FC] border border-[#3265B4]/50 rounded hover:bg-[#DFECFB] transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                                <span>
                                  {showPreview
                                    ? 'Ẩn xem trước kết quả gộp'
                                    : 'Xem trước kết quả gộp'}
                                </span>
                              </button>
                            )}
                          </div>

                          {/* Per-Mold 15-Column Detail Table */}
                          <div className="border border-slate-200 rounded overflow-auto max-h-[260px]">
                            <table className="w-max min-w-full border-collapse text-[12.5px]">
                              <thead className="sticky top-0 z-10">
                                <tr className="bg-[#3265B4] text-white text-left">
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[42px]">
                                    <input
                                      type="checkbox"
                                      checked={allEligibleChecked}
                                      disabled={eligibleFiltered.length === 0}
                                      onChange={() =>
                                        toggleSelectAllForMold(mold.id, eligibleFiltered)
                                      }
                                      className="w-3.5 h-3.5 accent-white cursor-pointer disabled:opacity-40"
                                      title="Chọn tất cả kế hoạch đủ điều kiện của khuôn này"
                                    />
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[48px]">
                                    STT
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                                    Mã kế hoạch
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                                    Mã chi tiết
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap min-w-[175px]">
                                    Tên chi tiết
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                                    Công đoạn
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap min-w-[170px]">
                                    Bước gia công
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                                    Máy thực hiện
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                                    Số lượng gia công
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                                    Thời gian lên khuôn
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                                    Thời gian gia công
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                                    Thời gian xuống khuôn
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center whitespace-nowrap">
                                    Thời gian bắt đầu
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center whitespace-nowrap">
                                    Thời gian kết thúc
                                  </th>
                                  <th className="px-2.5 py-2 border-b border-[#275193] whitespace-nowrap">
                                    Trạng thái
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {pagedTasks.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={15}
                                      className="px-4 py-6 text-center text-slate-500"
                                    >
                                      Không có kế hoạch nào khớp bộ lọc trong khuôn{' '}
                                      {mold.moldCode}.
                                    </td>
                                  </tr>
                                ) : (
                                  pagedTasks.map((t, idx) => {
                                    const eligible = t.status === 'Chưa thực hiện';
                                    const checked =
                                      activeMoldId === mold.id && selectedIds.includes(t.id);
                                    const endIso = fromEpochMinutes(getTaskEndEpoch(t));
                                    const globalStt = (safePage - 1) * pageSize + idx + 1;

                                    return (
                                      <tr
                                        key={t.id}
                                        onClick={() => toggleSelectTask(mold.id, t.id, eligible)}
                                        className={`border-b border-slate-200 transition-colors ${
                                          eligible
                                            ? 'cursor-pointer'
                                            : 'opacity-65 cursor-not-allowed bg-slate-50/70'
                                        } ${
                                          checked
                                            ? 'bg-[#EEF4FC]'
                                            : eligible
                                              ? 'hover:bg-slate-50'
                                              : ''
                                        }`}
                                      >
                                        <td
                                          className="px-2.5 py-2 border-r border-slate-200 text-center"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            disabled={!eligible}
                                            onChange={() =>
                                              toggleSelectTask(mold.id, t.id, eligible)
                                            }
                                            className="w-3.5 h-3.5 accent-[#3265B4] cursor-pointer disabled:cursor-not-allowed"
                                          />
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 text-center tabular-nums text-slate-500">
                                          {globalStt}
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 font-mono-code font-semibold text-[#1B3A6B] whitespace-nowrap">
                                          {t.planCode}
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 font-mono-code font-semibold whitespace-nowrap">
                                          {t.partCode}
                                        </td>
                                        <td
                                          className="px-2.5 py-2 border-r border-slate-200 text-slate-800 max-w-[215px] truncate"
                                          title={t.partName}
                                        >
                                          {t.partName}
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                                          {t.processStageName}
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                                          {t.stepName}
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 whitespace-nowrap text-slate-800">
                                          {machineMap.get(t.machineId) || '—'}
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums font-semibold">
                                          {t.quantity.toLocaleString('vi-VN')}
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-amber-700">
                                          {t.setupMinutes} phút
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-[#1B3A6B] font-medium">
                                          {t.machiningMinutes} phút
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-600">
                                          {t.teardownMinutes} phút
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 text-center font-mono-code whitespace-nowrap">
                                          {formatTimeOnly(t.startTime)}
                                        </td>
                                        <td className="px-2.5 py-2 border-r border-slate-200 text-center font-mono-code whitespace-nowrap">
                                          {formatTimeOnly(endIso)}
                                        </td>
                                        <td className="px-2.5 py-2 whitespace-nowrap">
                                          <span
                                            className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded border ${
                                              STATUS_BADGE_MAP[t.status] ||
                                              'bg-slate-100 text-slate-700 border-slate-300'
                                            }`}
                                          >
                                            {t.status}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })
                                )}
                              </tbody>
                            </table>
                          </div>

                          {/* Per-Mold Pagination (below table) */}
                          {filteredTasks.length > pageSize && (
                            <div className="px-3 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-600">
                              <div className="tabular-nums">
                                Hiển thị{' '}
                                <strong className="text-slate-800">
                                  {(safePage - 1) * pageSize + 1}–
                                  {Math.min(safePage * pageSize, filteredTasks.length)}
                                </strong>{' '}
                                / <strong className="text-slate-800">{filteredTasks.length}</strong> kế hoạch
                              </div>
                              <div className="flex items-center gap-2">
                                <select
                                  value={pageSize}
                                  onChange={(e) => {
                                    const sz = Number(e.target.value);
                                    setMoldPageSizeMap((prev) => ({ ...prev, [mold.id]: sz }));
                                    setMoldPageMap((prev) => ({ ...prev, [mold.id]: 1 }));
                                  }}
                                  className="h-7 px-2 border border-slate-300 rounded bg-white text-slate-800 text-[12px]"
                                >
                                  {[10, 20, 50, 100].map((sz) => (
                                    <option key={sz} value={sz}>
                                      {sz}/trang
                                    </option>
                                  ))}
                                </select>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={safePage <= 1}
                                    onClick={() =>
                                      setMoldPageMap((prev) => ({
                                        ...prev,
                                        [mold.id]: Math.max(1, safePage - 1),
                                      }))
                                    }
                                    className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                                  >
                                    Trước
                                  </button>
                                  <span className="px-2 tabular-nums">
                                    {safePage}/{totalPages}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={safePage >= totalPages}
                                    onClick={() =>
                                      setMoldPageMap((prev) => ({
                                        ...prev,
                                        [mold.id]: Math.min(totalPages, safePage + 1),
                                      }))
                                    }
                                    className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                                  >
                                    Sau
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Active Mold Compatibility & Merge Preview */}
                          {isActiveMold && !compatibility.compatible && (
                            <div className="px-3.5 py-2 bg-amber-50 border border-amber-300 rounded text-[12.5px] text-amber-900 font-medium">
                              {compatibility.reason}
                            </div>
                          )}

                          {isActiveMold && compatibility.compatible && !showPreview && (
                            <div className="px-3.5 py-2 bg-[#EEF4FC] border border-[#B8D1EE] rounded flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
                              <span className="text-[#1B3A6B] font-medium">
                                Đã đủ điều kiện gộp {selectedTasks.length} kế hoạch thuộc khuôn{' '}
                                <strong className="font-mono-code">{mold.moldCode}</strong> trên máy{' '}
                                <strong>{machineMap.get(compatibility.resolvedMachineId)}</strong>.
                              </span>
                              <button
                                type="button"
                                onClick={() => setShowPreview(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors shrink-0"
                              >
                                <Eye className="w-4 h-4" />
                                <span>Xem trước kết quả gộp</span>
                              </button>
                            </div>
                          )}

                          {isActiveMold && showPreview && preview && (
                            <div className="bg-[#F4F7FB] border border-[#C8DDF3] rounded-md p-3.5 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">
                                  Xem trước kết quả gộp kế hoạch khuôn {mold.moldCode} ({selectedTasks.length} kế hoạch → 1 kế hoạch tổng hợp)
                                </h3>
                                <div className="text-[12px] text-slate-600 tabular-nums">
                                  Máy thực hiện:{' '}
                                  <strong className="text-[#1B3A6B]">
                                    {machineMap.get(preview.mergedTask.machineId)}
                                  </strong>{' '}
                                  • Dự kiến:{' '}
                                  <strong className="font-mono-code text-[#3265B4]">
                                    {formatTimeOnly(preview.mergedTask.startTime)} →{' '}
                                    {formatTimeOnly(
                                      fromEpochMinutes(getTaskEndEpoch(preview.mergedTask))
                                    )}
                                  </strong>
                                </div>
                              </div>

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

                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11.5px]">
                                <div className="bg-white border border-slate-200 rounded p-3 space-y-2">
                                  <div className="font-semibold text-slate-700">
                                    Trước khi gộp ({selectedTasks.length} kế hoạch tách rời):
                                  </div>
                                  <div className="space-y-1.5">
                                    {[...selectedTasks]
                                      .sort((a, b) => a.startTime.localeCompare(b.startTime))
                                      .map((t) => (
                                        <div key={t.id} className="flex items-center gap-2">
                                          <span className="font-mono-code text-[11px] text-slate-500 w-[86px] shrink-0">
                                            {t.planCode}
                                          </span>
                                          <div className="flex flex-1 h-7 rounded overflow-hidden border border-slate-300 text-[11px] font-medium">
                                            <span className="bg-[#F59E0B] text-white px-2 flex items-center shrink-0">
                                              Lên khuôn {t.setupMinutes}p
                                            </span>
                                            <span className="bg-[#DCEBFB] text-[#1B3A6B] px-2.5 flex-1 flex items-center truncate border-x border-slate-300">
                                              Gia công {t.partCode} ({t.machiningMinutes}p)
                                            </span>
                                            <span className="bg-[#94A3B8] text-white px-2 flex items-center shrink-0">
                                              Xuống khuôn {t.teardownMinutes}p
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                  </div>
                                </div>

                                <div className="bg-white border border-slate-200 rounded p-3 flex flex-col justify-between space-y-2">
                                  <div>
                                    <div className="font-semibold text-[#1B3A6B] mb-2">
                                      Sau khi gộp ({preview.mergedTask.planCode} – 1 đầu mút lên khuôn,{' '}
                                      {preview.mergedTask.mergedSources?.length ||
                                        selectedTasks.length}{' '}
                                      đoạn gia công liên tục, 1 đầu mút xuống khuôn):
                                    </div>
                                    <div className="flex h-10 w-full rounded overflow-hidden border border-[#3265B4] text-[11px] font-semibold">
                                      <span
                                        style={{
                                          flexGrow: preview.mergedTask.setupMinutes,
                                          minWidth: '82px',
                                        }}
                                        className="bg-[#F59E0B] text-white px-2 flex items-center justify-center shrink-0 border-r border-amber-700/40"
                                        title={`Lên khuôn: ${preview.mergedTask.setupMinutes} phút`}
                                      >
                                        Lên khuôn {preview.mergedTask.setupMinutes}p
                                      </span>

                                      {(preview.mergedTask.mergedSources || []).map((src, sIdx) => (
                                        <span
                                          key={src.id}
                                          style={{ flexGrow: src.machiningMinutes }}
                                          className={`px-2 flex flex-col items-center justify-center truncate border-r border-[#3265B4]/45 ${
                                            sIdx % 2 === 0
                                              ? 'bg-[#DCEBFB] text-[#1B3A6B]'
                                              : 'bg-[#C9E1FA] text-[#14305B]'
                                          }`}
                                          title={`${src.planCode}: Gia công ${src.partCode} – ${src.stepName} (${src.machiningMinutes} phút)`}
                                        >
                                          <span className="truncate font-bold">
                                            Gia công {src.partCode}
                                          </span>
                                          <span className="text-[10px] font-medium opacity-85 truncate">
                                            {src.machiningMinutes}p • SL{' '}
                                            {src.quantity.toLocaleString('vi-VN')}
                                          </span>
                                        </span>
                                      ))}

                                      <span
                                        style={{
                                          flexGrow: preview.mergedTask.teardownMinutes,
                                          minWidth: '88px',
                                        }}
                                        className="bg-[#94A3B8] text-white px-2 flex items-center justify-center shrink-0 border-l border-slate-500/40"
                                        title={`Xuống khuôn: ${preview.mergedTask.teardownMinutes} phút`}
                                      >
                                        Xuống khuôn {preview.mergedTask.teardownMinutes}p
                                      </span>
                                    </div>
                                  </div>

                                  <div className="text-[11.5px] text-slate-600 pt-1 border-t border-slate-100">
                                    Các đoạn gia công nối tiếp nhau không cần tháo lắp lại khuôn{' '}
                                    <strong className="font-mono-code text-[#1B3A6B]">
                                      {mold.moldCode}
                                    </strong>
                                    .
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
