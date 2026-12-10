import React, { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronRight, Eye, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useQtsx } from '../../context/QtsxContext';
import { Mold, ScheduleTask, TaskExecutionStatus } from '../../types/qtsx';
import {
  buildMergedTask,
  checkMultiMoldMergeCompatibility,
  formatDateVi,
  formatTimeOnly,
  fromEpochMinutes,
  getTaskEndEpoch,
  getTasksForMold,
  sliceTaskForDay,
  toEpochMinutes,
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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  // Mold list pagination
  const [moldListPage, setMoldListPage] = useState(1);
  const [moldListPageSize, setMoldListPageSize] = useState(5);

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

  // Reset modal state on open / date change; auto-expand initial molds with eligible plans
  useEffect(() => {
    if (!open) return;
    setGlobalQuery('');
    setSelectedIds([]);
    setShowPreview(false);
    setMoldListPage(1);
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
      allMoldEntries
        .filter((e) => e.tasks.length > 0)
        .slice(0, 2)
        .forEach((e) => initialExpanded.add(e.mold.id));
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

  const totalMoldListPages = Math.max(1, Math.ceil(visibleMoldEntries.length / moldListPageSize));
  const safeMoldListPage = Math.min(moldListPage, totalMoldListPages);
  const pagedMoldEntries = useMemo(
    () =>
      visibleMoldEntries.slice(
        (safeMoldListPage - 1) * moldListPageSize,
        safeMoldListPage * moldListPageSize
      ),
    [visibleMoldEntries, safeMoldListPage, moldListPageSize]
  );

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
    setExpandedMoldIds(new Set(pagedMoldEntries.map((e) => e.mold.id)));
  };

  const collapseAll = () => {
    setExpandedMoldIds(new Set());
  };

  // Resolve selected tasks across ANY molds (preserves selection across mold accordions and pages)
  const selectedTasks = useMemo(() => {
    if (selectedIds.length === 0) return [];
    const idSet = new Set(selectedIds);
    return db.scheduleTasks
      .filter((t) => idSet.has(t.id) && sliceTaskForDay(t, targetDate) !== null)
      .sort((a, b) => toEpochMinutes(a.startTime) - toEpochMinutes(b.startTime));
  }, [db.scheduleTasks, selectedIds, targetDate]);

  const selectedMoldCodes = useMemo(
    () =>
      Array.from(
        new Set(
          selectedTasks
            .map((t) => t.moldCode)
            .filter((code): code is string => Boolean(code && code !== 'Chưa gắn khuôn'))
        )
      ),
    [selectedTasks]
  );

  const compatibility = useMemo(
    () =>
      checkMultiMoldMergeCompatibility(
        selectedTasks,
        db.molds,
        '',
        db.scheduleTasks,
        db.parts,
        db.machines
      ),
    [selectedTasks, db.molds, db.scheduleTasks, db.parts, db.machines]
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

  const toggleSelectTask = (taskId: string, eligible: boolean) => {
    if (!eligible) return;
    setSelectedIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const toggleSelectAllForMold = (eligibleTasks: ScheduleTask[]) => {
    if (eligibleTasks.length === 0) return;
    const eligibleIds = eligibleTasks.map((t) => t.id);
    const allCheckedInMold = eligibleIds.every((id) => selectedIds.includes(id));

    if (allCheckedInMold) {
      setSelectedIds((prev) => prev.filter((id) => !eligibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...eligibleIds])));
    }
  };

  const handleConfirmMerge = () => {
    if (!compatibility.compatible || !preview) return;
    const res = mergeScheduleTasks(selectedIds, compatibility.resolvedMachineId);
    if (res.ok) {
      const moldLabel =
        selectedMoldCodes.length > 0 ? selectedMoldCodes.join(' + ') : preview.mergedTask.moldCode;
      showToast(
        'success',
        `Đã gộp ${selectedIds.length} kế hoạch (${moldLabel}) thành ${preview.mergedTask.planCode}`,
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
      title="Gộp kế hoạch gia công"
      subtitle={`Ngày phân bổ đang xem: ${formatDateVi(targetDate)} • Có thể chọn nhiều chi tiết trong cùng khuôn hoặc từ nhiều khuôn khác nhau`}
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
            <strong className="text-[#1B3A6B] tabular-nums">{selectedTasks.length}</strong> kế hoạch
          </span>
          {selectedMoldCodes.length > 0 && (
            <span>
              • Khuôn:{' '}
              <strong className="font-mono-code text-[#3265B4]">
                {selectedMoldCodes.join(', ')}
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
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setMoldListPage(1);
              }}
              placeholder="Tìm khuôn, mã kế hoạch, mã hoặc tên chi tiết..."
              className="erp-input !w-[300px]"
            />

            <span className="text-[12.5px] text-slate-600 tabular-nums">
              Tổng <strong className="text-[#1B3A6B]">{visibleMoldEntries.length}</strong> khuôn (
              <strong className="text-[#3265B4]">{moldsWithPlansCount}</strong> khuôn có kế hoạch trong ngày)
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={expandAllVisible}
              className="px-2.5 py-1 text-[12px] font-medium text-[#3265B4] bg-white border border-[#B8D1EE] rounded hover:bg-[#E6F0FA]"
            >
              Mở rộng trang này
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
            {pagedMoldEntries.map(({ mold, tasks, uniquePartCount, eligibleCount }) => {
              const isExpanded = expandedMoldIds.has(mold.id);
              const selectedInMoldCount = tasks.filter((t) => selectedIds.includes(t.id)).length;
              const hasSelectionInMold = selectedInMoldCount > 0;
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
                eligibleFiltered.length > 0 &&
                eligibleFiltered.every((t) => selectedIds.includes(t.id));

              return (
                <div
                  key={mold.id}
                  className={`border rounded-md overflow-hidden bg-white transition-colors ${
                    hasSelectionInMold ? 'border-[#3265B4]' : 'border-[#C8DDF3]'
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
                        {mold.tonnageRequired > 0 ? ` · Yêu cầu ${mold.tonnageRequired}T` : ''}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-[12px] tabular-nums shrink-0">
                      {hasSelectionInMold && (
                        <span className="px-2 py-0.5 rounded bg-[#3265B4] text-white font-semibold">
                          Đã chọn {selectedInMoldCount} KH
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
                          {/* Mold Local Search */}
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
                                      onChange={() => toggleSelectAllForMold(eligibleFiltered)}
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
                                    const checked = selectedIds.includes(t.id);
                                    const endIso = fromEpochMinutes(getTaskEndEpoch(t));
                                    const globalStt = (safePage - 1) * pageSize + idx + 1;

                                    return (
                                      <tr
                                        key={t.id}
                                        onClick={() => toggleSelectTask(t.id, eligible)}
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
                                            onChange={() => toggleSelectTask(t.id, eligible)}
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

                          {/* Per-Mold Task Table Pagination */}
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
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* ==================== PHÂN TRANG DANH SÁCH KHUÔN ==================== */}
            <div className="px-3.5 py-2 bg-[#F8FAFC] border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-slate-600">
              <div className="tabular-nums">
                Hiển thị khuôn{' '}
                <strong className="text-slate-900">
                  {(safeMoldListPage - 1) * moldListPageSize + 1}–
                  {Math.min(safeMoldListPage * moldListPageSize, visibleMoldEntries.length)}
                </strong>{' '}
                / <strong className="text-slate-900">{visibleMoldEntries.length}</strong> khuôn
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={moldListPageSize}
                  onChange={(e) => {
                    setMoldListPageSize(Number(e.target.value));
                    setMoldListPage(1);
                  }}
                  aria-label="Số khuôn mỗi trang"
                  className="h-7 px-2 border border-slate-300 rounded bg-white text-slate-800 text-[12px]"
                >
                  {[5, 10, 20, 50].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz} khuôn/trang
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safeMoldListPage <= 1}
                    onClick={() => setMoldListPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                  >
                    Trước
                  </button>
                  <span className="px-2 tabular-nums font-medium text-slate-800">
                    Trang {safeMoldListPage} / {totalMoldListPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeMoldListPage >= totalMoldListPages}
                    onClick={() => setMoldListPage((p) => Math.min(totalMoldListPages, p + 1))}
                    className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                  >
                    Sau
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TỔNG HỢP CHỌN & XEM TRƯỚC GỘP KẾ HOẠCH ==================== */}
        {selectedTasks.length > 0 && (
          <div className="border border-[#B8D1EE] bg-[#F4F8FD] rounded-md p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px] font-bold text-[#1B3A6B] tabular-nums">
                Danh sách kế hoạch đã chọn để gộp ({selectedTasks.length} kế hoạch
                {selectedMoldCodes.length > 0
                  ? ` • ${selectedMoldCodes.length} khuôn: ${selectedMoldCodes.join(', ')}`
                  : ''}
                )
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setShowPreview(false);
                }}
                className="text-[12px] font-medium text-slate-600 hover:text-rose-700 px-2 py-0.5 bg-white border border-slate-300 rounded"
              >
                Bỏ chọn tất cả
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {selectedTasks.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#B8D1EE] rounded text-[12px] text-slate-800"
                >
                  <span className="font-mono-code font-bold text-[#1B3A6B]">{t.planCode}</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono-code font-semibold text-[#3265B4]">{t.partCode}</span>
                  <span className="text-slate-500">({t.moldCode})</span>
                  <button
                    type="button"
                    onClick={() => toggleSelectTask(t.id, true)}
                    className="text-slate-400 hover:text-rose-600 ml-0.5"
                    title={`Bỏ chọn ${t.planCode}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>

            {selectedTasks.length === 1 && (
              <div className="px-3 py-2 bg-white border border-slate-200 rounded text-[12.5px] text-slate-600">
                Vui lòng chọn thêm ít nhất 1 kế hoạch nữa (cùng khuôn hoặc từ khuôn khác có cùng công đoạn) để tiến hành gộp.
              </div>
            )}

            {selectedTasks.length >= 2 && !compatibility.compatible && (
              <div className="px-3.5 py-2 bg-amber-50 border border-amber-300 rounded text-[12.5px] text-amber-900 font-medium">
                {compatibility.reason}
              </div>
            )}

            {selectedTasks.length >= 2 && compatibility.compatible && (
              <div className="px-3.5 py-2 bg-[#EEF4FC] border border-[#3265B4]/40 rounded flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
                <span className="text-[#1B3A6B] font-medium">
                  Đủ điều kiện gộp <strong>{selectedTasks.length}</strong> kế hoạch (
                  <strong className="font-mono-code">{selectedMoldCodes.join(' + ')}</strong>) trên máy{' '}
                  <strong>{machineMap.get(compatibility.resolvedMachineId)}</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors shrink-0"
                >
                  <Eye className="w-4 h-4" />
                  <span>{showPreview ? 'Ẩn xem trước kết quả gộp' : 'Xem trước kết quả gộp'}</span>
                </button>
              </div>
            )}

            {showPreview && preview && (
              <div className="bg-white border border-[#C8DDF3] rounded-md p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">
                    Xem trước kết quả gộp kế hoạch ({selectedTasks.length} kế hoạch → 1 kế hoạch tổng hợp)
                  </h3>
                  <div className="text-[12px] text-slate-600 tabular-nums">
                    Máy thực hiện:{' '}
                    <strong className="text-[#1B3A6B]">
                      {machineMap.get(preview.mergedTask.machineId)}
                    </strong>{' '}
                    • Dự kiến:{' '}
                    <strong className="font-mono-code text-[#3265B4]">
                      {formatTimeOnly(preview.mergedTask.startTime)} →{' '}
                      {formatTimeOnly(fromEpochMinutes(getTaskEndEpoch(preview.mergedTask)))}
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 tabular-nums">
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded p-2.5">
                    <div className="text-[11px] text-slate-500">Tổng SL gia công</div>
                    <div className="text-[15px] font-bold text-[#1B3A6B] mt-0.5">
                      {preview.totalQty.toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded p-2.5">
                    <div className="text-[11px] text-slate-500">Tổng TG trước gộp</div>
                    <div className="text-[15px] font-bold text-slate-700 mt-0.5">
                      {preview.beforeTotalMinutes} phút
                    </div>
                  </div>
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded p-2.5">
                    <div className="text-[11px] text-slate-500">Tổng TG sau gộp</div>
                    <div className="text-[15px] font-bold text-[#3265B4] mt-0.5">
                      {preview.afterTotalMinutes} phút
                    </div>
                  </div>
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded p-2.5">
                    <div className="text-[11px] text-slate-500">Số lần lên khuôn giảm</div>
                    <div className="text-[15px] font-bold text-amber-700 mt-0.5">
                      -{preview.savedSetupCount} lần
                    </div>
                  </div>
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded p-2.5">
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
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded p-3 space-y-2">
                    <div className="font-semibold text-slate-700">
                      Trước khi gộp ({selectedTasks.length} kế hoạch tách rời):
                    </div>
                    <div className="space-y-1.5">
                      {[...selectedTasks]
                        .sort((a, b) => a.startTime.localeCompare(b.startTime))
                        .map((t) => (
                          <div key={t.id} className="flex items-center gap-2">
                            <span className="font-mono-code text-[11px] text-slate-500 w-[124px] shrink-0 truncate">
                              {t.planCode} ({t.moldCode})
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

                  <div className="bg-[#F8FAFC] border border-slate-200 rounded p-3 flex flex-col justify-between space-y-2">
                    <div>
                      <div className="font-semibold text-[#1B3A6B] mb-2">
                        Sau khi gộp ({preview.mergedTask.planCode} – 1 đầu mút lên khuôn,{' '}
                        {preview.mergedTask.mergedSources?.length || selectedTasks.length} đoạn gia công liên tục, 1 đầu mút xuống khuôn):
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
                            title={`${src.planCode} (${src.moldCode || ''}): Gia công ${src.partCode} – ${src.stepName} (${src.machiningMinutes} phút)`}
                          >
                            <span className="truncate font-bold">
                              Gia công {src.partCode}
                            </span>
                            <span className="text-[10px] font-medium opacity-85 truncate">
                              {src.moldCode ? `${src.moldCode} • ` : ''}
                              {src.machiningMinutes}p • SL {src.quantity.toLocaleString('vi-VN')}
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

                    <div className="text-[11.5px] text-slate-600 pt-1 border-t border-slate-200">
                      Các đoạn gia công được gom nối tiếp nhau trên cùng máy{' '}
                      <strong className="text-[#1B3A6B]">
                        {machineMap.get(preview.mergedTask.machineId)}
                      </strong>
                      , tiết kiệm được{' '}
                      <strong className="text-emerald-700">{preview.savedMinutes} phút</strong> so với chạy tách rời.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
