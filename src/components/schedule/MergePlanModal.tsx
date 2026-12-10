import React, { useState, useMemo, useEffect } from 'react';
import { Check, ChevronDown, Eye } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { useQtsx } from '../../context/QtsxContext';
import { TaskExecutionStatus } from '../../types/qtsx';
import {
  buildMergedTask,
  checkMoldMergeCompatibility,
  formatDateVi,
  formatTimeOnly,
  fromEpochMinutes,
  getCompatibleMachinesForMoldTasks,
  getTaskEndEpoch,
  getTasksForMold,
} from '../../utils/scheduleHelpers';

interface MergePlanModalProps {
  open: boolean;
  targetDate: string;
  onClose: () => void;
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

  // Mold selector state
  const [selectedMoldId, setSelectedMoldId] = useState('');
  const [moldQuery, setMoldQuery] = useState('');
  const [moldDropdownOpen, setMoldDropdownOpen] = useState(false);

  // Plan table filters, selection & pagination
  const [searchText, setSearchText] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Unified machine when selected tasks span multiple machines
  const [chosenMachineId, setChosenMachineId] = useState('');

  // Preview visibility toggle
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedMoldId('');
      setMoldQuery('');
      setMoldDropdownOpen(false);
      setSearchText('');
      setSelectedIds([]);
      setCurrentPage(1);
      setPageSize(10);
      setChosenMachineId('');
      setShowPreview(false);
    }
  }, [open, targetDate]);

  const machineMap = useMemo(() => {
    const m = new Map<string, string>();
    db.machines.forEach((mc) => m.set(mc.id, `${mc.machineCode} – ${mc.machineName}`));
    return m;
  }, [db.machines]);

  // Count tasks on targetDate per mold (prioritize molds with plans in targetDate)
  const moldTaskCountMap = useMemo(() => {
    const map = new Map<string, number>();
    db.molds.forEach((mold) => {
      const list = getTasksForMold(mold.id, db.scheduleTasks, db.operationGroups, targetDate);
      map.set(mold.id, list.length);
    });
    return map;
  }, [db.molds, db.scheduleTasks, db.operationGroups, targetDate]);

  const prioritizedMolds = useMemo(() => {
    const q = moldQuery.trim().toLowerCase();
    const filtered = db.molds.filter((m) => {
      if (!q) return true;
      return (
        m.moldCode.toLowerCase().includes(q) ||
        m.moldName.toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      const countA = moldTaskCountMap.get(a.id) || 0;
      const countB = moldTaskCountMap.get(b.id) || 0;
      if (countA > 0 && countB === 0) return -1;
      if (countA === 0 && countB > 0) return 1;
      if (countB !== countA) return countB - countA;
      return a.moldCode.localeCompare(b.moldCode);
    });
  }, [db.molds, moldQuery, moldTaskCountMap]);

  const selectedMold = useMemo(
    () => db.molds.find((m) => m.id === selectedMoldId),
    [db.molds, selectedMoldId]
  );

  // Tasks retrieved via Mold -> MoldOperationGroup -> processStepIds -> ScheduleTask
  const moldTasks = useMemo(
    () => getTasksForMold(selectedMoldId, db.scheduleTasks, db.operationGroups, targetDate),
    [selectedMoldId, db.scheduleTasks, db.operationGroups, targetDate]
  );

  const uniquePartCountForMold = useMemo(
    () => new Set(moldTasks.map((t) => t.partId)).size,
    [moldTasks]
  );

  // Search filter within mold tasks
  const filteredMoldTasks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return moldTasks;
    return moldTasks.filter(
      (t) =>
        t.planCode.toLowerCase().includes(q) ||
        t.partCode.toLowerCase().includes(q) ||
        t.partName.toLowerCase().includes(q)
    );
  }, [moldTasks, searchText]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, pageSize, selectedMoldId]);

  const totalPages = Math.max(1, Math.ceil(filteredMoldTasks.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedTasks = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredMoldTasks.slice(start, start + pageSize);
  }, [filteredMoldTasks, safePage, pageSize]);

  const eligibleFilteredTasks = useMemo(
    () => filteredMoldTasks.filter((t) => t.status === 'Chưa thực hiện'),
    [filteredMoldTasks]
  );

  const allEligibleSelected =
    eligibleFilteredTasks.length > 0 &&
    eligibleFilteredTasks.every((t) => selectedIds.includes(t.id));

  const handleSelectMold = (moldId: string) => {
    const mold = db.molds.find((m) => m.id === moldId);
    setSelectedMoldId(moldId);
    setMoldQuery(mold ? `${mold.moldCode} – ${mold.moldName}` : '');
    setMoldDropdownOpen(false);
    setSearchText('');
    setSelectedIds([]);
    setChosenMachineId('');
    setShowPreview(false);
    setCurrentPage(1);
  };

  const toggleSelectTask = (taskId: string, eligible: boolean) => {
    if (!eligible) return;
    setSelectedIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const toggleSelectAllEligible = () => {
    if (allEligibleSelected) {
      const eligibleIds = new Set(eligibleFilteredTasks.map((t) => t.id));
      setSelectedIds((prev) => prev.filter((id) => !eligibleIds.has(id)));
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        eligibleFilteredTasks.forEach((t) => next.add(t.id));
        return Array.from(next);
      });
    }
  };

  const selectedTasks = useMemo(
    () => moldTasks.filter((t) => selectedIds.includes(t.id)),
    [moldTasks, selectedIds]
  );

  const uniqueMachineIds = useMemo(
    () => Array.from(new Set(selectedTasks.map((t) => t.machineId).filter(Boolean))),
    [selectedTasks]
  );

  const compatibleMachines = useMemo(
    () => getCompatibleMachinesForMoldTasks(selectedTasks, selectedMold, db.parts, db.machines),
    [selectedTasks, selectedMold, db.parts, db.machines]
  );

  // Clear chosenMachineId if selected tasks revert to a single machine or chosen machine is no longer compatible
  useEffect(() => {
    if (uniqueMachineIds.length <= 1) {
      setChosenMachineId('');
    } else if (chosenMachineId && !compatibleMachines.some((m) => m.id === chosenMachineId)) {
      setChosenMachineId('');
    }
  }, [uniqueMachineIds, chosenMachineId, compatibleMachines]);

  const compatibility = useMemo(
    () =>
      checkMoldMergeCompatibility(
        selectedTasks,
        selectedMold,
        chosenMachineId,
        db.scheduleTasks,
        db.parts,
        db.machines
      ),
    [selectedTasks, selectedMold, chosenMachineId, db.scheduleTasks, db.parts, db.machines]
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

  const handleConfirmMerge = () => {
    if (!compatibility.compatible || !preview) return;
    const res = mergeScheduleTasks(selectedIds, compatibility.resolvedMachineId);
    if (res.ok) {
      showToast(
        'success',
        `Đã gộp ${selectedIds.length} kế hoạch theo khuôn ${selectedMold?.moldCode || ''} thành ${preview.mergedTask.planCode}`,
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
      subtitle={`Ngày phân bổ đang xem: ${formatDateVi(targetDate)} • Chọn khuôn để truy xuất và gộp các kế hoạch sử dụng cùng khuôn`}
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
          {selectedMold && (
            <span>
              • Khuôn:{' '}
              <strong className="font-mono-code text-[#3265B4]">{selectedMold.moldCode}</strong>
            </span>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {/* ==================== PHẦN TRÊN: NGÀY PHÂN BỔ & SELECT CHỌN KHUÔN ==================== */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded-md p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-3">
              <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
                Ngày phân bổ đang xem
              </label>
              <div className="h-[34px] px-3 bg-white border border-slate-300 rounded flex items-center font-mono-code text-[13px] font-semibold text-[#1B3A6B]">
                {formatDateVi(targetDate)}
              </div>
            </div>

            <div className="md:col-span-9 relative">
              <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
                Chọn khuôn thực hiện gộp kế hoạch <span className="text-red-600">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={moldQuery}
                  onFocus={() => setMoldDropdownOpen(true)}
                  onChange={(e) => {
                    setMoldQuery(e.target.value);
                    setMoldDropdownOpen(true);
                    if (!e.target.value.trim()) {
                      setSelectedMoldId('');
                      setSelectedIds([]);
                      setChosenMachineId('');
                      setShowPreview(false);
                    }
                  }}
                  placeholder="Tìm kiếm theo mã khuôn hoặc tên khuôn..."
                  className="erp-input pr-8"
                />
                <button
                  type="button"
                  onClick={() => setMoldDropdownOpen((o) => !o)}
                  className="absolute right-0 top-0 bottom-0 px-2.5 text-slate-500 hover:text-slate-800"
                  aria-label="Mở danh sách khuôn"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              {moldDropdownOpen && (
                <div className="absolute left-0 right-0 mt-1 z-30 bg-white border border-slate-300 rounded shadow-lg max-h-[240px] overflow-y-auto">
                  {prioritizedMolds.length === 0 ? (
                    <div className="px-3 py-2.5 text-[12.5px] text-slate-500">
                      Không tìm thấy khuôn phù hợp.
                    </div>
                  ) : (
                    prioritizedMolds.map((m) => {
                      const active = m.id === selectedMoldId;
                      const dayCount = moldTaskCountMap.get(m.id) || 0;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectMold(m.id)}
                          className={`w-full px-3 py-2 text-left text-[12.5px] flex items-center justify-between gap-2 border-b border-slate-100 last:border-b-0 hover:bg-[#EEF4FC] ${
                            active ? 'bg-[#E6F0FA] font-semibold text-[#1B3A6B]' : 'text-slate-700'
                          }`}
                        >
                          <div className="truncate">
                            <span className="font-mono-code font-bold text-[#1B3A6B]">
                              {m.moldCode}
                            </span>{' '}
                            – <span>{m.moldName}</span>
                            <span className="ml-2 text-[11.5px] text-slate-500">
                              ({m.moldType} • {m.cavityCount} lòng)
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded border tabular-nums ${
                                dayCount > 0
                                  ? 'bg-[#EEF4FC] text-[#3265B4] border-[#B8D1EE]'
                                  : 'bg-slate-50 text-slate-400 border-slate-200'
                              }`}
                            >
                              {dayCount} KH ngày {formatDateVi(targetDate).slice(0, 5)}
                            </span>
                            {active && <Check className="w-4 h-4 text-[#3265B4]" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ==================== TRẠNG THÁI CHƯA CHỌN KHUÔN ==================== */}
        {!selectedMold ? (
          <div className="bg-white border border-dashed border-[#B8D1EE] rounded-md px-6 py-12 text-center">
            <p className="text-[13.5px] font-semibold text-[#1B3A6B]">
              Vui lòng chọn một khuôn ở phía trên để xem danh sách kế hoạch sử dụng khuôn
            </p>
            <p className="text-[12.5px] text-slate-500 mt-1">
              Hệ thống ưu tiên hiển thị các khuôn đang có kế hoạch gia công trong ngày{' '}
              {formatDateVi(targetDate)}.
            </p>
          </div>
        ) : (
          <>
            {/* ==================== THÔNG TIN KHUÔN ==================== */}
            <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded-md p-3.5">
              <h3 className="text-[13.5px] font-bold text-[#1B3A6B] mb-2.5">
                Thông tin khuôn đang chọn
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-[12.5px]">
                <div className="bg-white border border-slate-200 rounded px-3 py-2">
                  <div className="text-[11px] text-slate-500">Mã khuôn</div>
                  <div className="font-mono-code font-bold text-[#1B3A6B] mt-0.5">
                    {selectedMold.moldCode}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded px-3 py-2 md:col-span-2">
                  <div className="text-[11px] text-slate-500">Tên khuôn</div>
                  <div className="font-semibold text-slate-900 mt-0.5 truncate" title={selectedMold.moldName}>
                    {selectedMold.moldName}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded px-3 py-2">
                  <div className="text-[11px] text-slate-500">Loại khuôn</div>
                  <div className="font-medium text-slate-800 mt-0.5">{selectedMold.moldType}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded px-3 py-2">
                  <div className="text-[11px] text-slate-500">Số lòng khuôn</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    {selectedMold.cavityCount} lòng
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded px-3 py-2">
                  <div className="text-[11px] text-slate-500">Chi tiết / Kế hoạch</div>
                  <div className="font-bold text-[#3265B4] tabular-nums mt-0.5">
                    {uniquePartCountForMold} CT • {moldTasks.length} KH
                  </div>
                </div>
              </div>
            </div>

            {/* ==================== DANH SÁCH KẾ HOẠCH THUỘC KHUÔN ==================== */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
              <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Tìm theo mã kế hoạch, mã chi tiết, tên chi tiết..."
                    className="erp-input !w-[280px]"
                  />
                  <span className="text-[12.5px] text-slate-600 tabular-nums">
                    Tìm thấy <strong className="text-slate-900">{filteredMoldTasks.length}</strong> kế hoạch
                    (<strong className="text-[#3265B4]">{eligibleFilteredTasks.length}</strong> kế hoạch chưa thực hiện)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {compatibility.compatible && (
                    <button
                      type="button"
                      onClick={() => setShowPreview((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#3265B4] bg-[#EEF4FC] border border-[#3265B4]/50 rounded hover:bg-[#DFECFB] transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                      <span>{showPreview ? 'Ẩn xem trước kết quả gộp' : 'Xem trước kết quả gộp'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-auto max-h-[285px]">
                <table className="w-max min-w-full border-collapse text-[12.5px]">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-[#3265B4] text-white text-left">
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[44px]">
                        <input
                          type="checkbox"
                          checked={allEligibleSelected}
                          disabled={eligibleFilteredTasks.length === 0}
                          onChange={toggleSelectAllEligible}
                          className="w-3.5 h-3.5 accent-white cursor-pointer disabled:opacity-40"
                          title="Chọn tất cả kế hoạch đủ điều kiện (Chưa thực hiện)"
                        />
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[52px]">
                        STT
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                        Mã kế hoạch
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                        Mã chi tiết
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap min-w-[180px]">
                        Tên chi tiết
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                        Công đoạn
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] whitespace-nowrap min-w-[175px]">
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
                        <td colSpan={15} className="px-4 py-8 text-center text-slate-500">
                          Không có kế hoạch gia công nào sử dụng khuôn {selectedMold.moldCode} trong ngày{' '}
                          {formatDateVi(targetDate)}.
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
                              eligible ? 'cursor-pointer' : 'opacity-65 cursor-not-allowed bg-slate-50/70'
                            } ${checked ? 'bg-[#EEF4FC]' : eligible ? 'hover:bg-slate-50' : ''}`}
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
                            <td className="px-2.5 py-2 border-r border-slate-200 text-slate-800 max-w-[220px] truncate" title={t.partName}>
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
                                  STATUS_BADGE_MAP[t.status] || 'bg-slate-100 text-slate-700 border-slate-300'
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

              {/* Pagination strictly below table */}
              {filteredMoldTasks.length > 0 && (
                <div className="px-3.5 py-2 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[12px] text-slate-600">
                  <div className="tabular-nums">
                    Hiển thị{' '}
                    <strong className="text-slate-800">
                      {(safePage - 1) * pageSize + 1}–
                      {Math.min(safePage * pageSize, filteredMoldTasks.length)}
                    </strong>{' '}
                    / <strong className="text-slate-800">{filteredMoldTasks.length}</strong> kế hoạch
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span>Số dòng/trang:</span>
                      <select
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                        className="h-7 px-2 border border-slate-300 rounded bg-white text-slate-800 text-[12px]"
                      >
                        {[10, 20, 50, 100].map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                      >
                        Trước
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setCurrentPage(p)}
                          className={`w-7 h-7 rounded font-medium tabular-nums border ${
                            p === safePage
                              ? 'bg-[#3265B4] text-white border-[#3265B4]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                      >
                        Sau
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ==================== CHỌN MÁY CHUNG (NẾU KẾ HOẠCH NẰM TRÊN NHIỀU MÁY) ==================== */}
            {selectedTasks.length >= 2 && uniqueMachineIds.length > 1 && (
              <div className="bg-[#FFFBEB] border border-amber-300 rounded-md p-3.5">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  <div className="md:col-span-6 text-[12.5px] text-amber-950">
                    <div className="font-bold">
                      Các kế hoạch đang nằm trên {uniqueMachineIds.length} máy khác nhau
                    </div>
                    <div className="text-[12px] text-amber-800 mt-0.5">
                      Cần xác định một máy thực hiện chung tương thích công đoạn và tải trọng khuôn{' '}
                      <strong>{selectedMold.moldCode}</strong> ({selectedMold.tonnageRequired}T) để gia công liên tục.
                    </div>
                  </div>
                  <div className="md:col-span-6">
                    <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                      Máy thực hiện chung sau khi gộp <span className="text-red-600">*</span>
                    </label>
                    <select
                      value={chosenMachineId}
                      onChange={(e) => setChosenMachineId(e.target.value)}
                      className="erp-select"
                    >
                      <option value="">-- Chọn một máy thực hiện chung --</option>
                      {compatibleMachines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.machineCode} – {m.machineName} ({m.tonnage > 0 ? `${m.tonnage}T` : 'Chuẩn'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== THÔNG BÁO ĐIỀU KIỆN GỘP ==================== */}
            {selectedIds.length > 0 && !compatibility.compatible && (
              <div className="px-3.5 py-2.5 bg-amber-50 border border-amber-300 rounded text-[12.5px] text-amber-900 font-medium">
                {compatibility.reason}
              </div>
            )}

            {compatibility.compatible && !showPreview && (
              <div className="px-3.5 py-2.5 bg-[#EEF4FC] border border-[#B8D1EE] rounded flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
                <span className="text-[#1B3A6B] font-medium">
                  Đã đủ điều kiện gộp {selectedTasks.length} kế hoạch trên máy{' '}
                  <strong>{machineMap.get(compatibility.resolvedMachineId)}</strong>. Bấm để xem trực quan các đoạn gia công trước và sau khi gộp.
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors shrink-0"
                >
                  <Eye className="w-4 h-4" />
                  <span>Xem trước kết quả gộp</span>
                </button>
              </div>
            )}

            {/* ==================== XEM TRƯỚC KẾT QUẢ GỘP ==================== */}
            {showPreview && preview && (
              <div className="bg-[#F4F7FB] border border-[#C8DDF3] rounded-md p-3.5 space-y-3">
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

                {/* Visual Comparison: Before vs After */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11.5px]">
                  {/* Trước khi gộp */}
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

                  {/* Sau khi gộp */}
                  <div className="bg-white border border-slate-200 rounded p-3 flex flex-col justify-between space-y-2">
                    <div>
                      <div className="font-semibold text-[#1B3A6B] mb-2">
                        Sau khi gộp ({preview.mergedTask.planCode} – 1 đầu mút lên khuôn, {preview.mergedTask.mergedSources?.length || selectedTasks.length} đoạn gia công liên tục, 1 đầu mút xuống khuôn):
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

                        {(preview.mergedTask.mergedSources || []).map((src, idx) => (
                          <span
                            key={src.id}
                            style={{ flexGrow: src.machiningMinutes }}
                            className={`px-2 flex flex-col items-center justify-center truncate border-r border-[#3265B4]/45 ${
                              idx % 2 === 0
                                ? 'bg-[#DCEBFB] text-[#1B3A6B]'
                                : 'bg-[#C9E1FA] text-[#14305B]'
                            }`}
                            title={`${src.planCode}: Gia công ${src.partCode} – ${src.stepName} (${src.machiningMinutes} phút)`}
                          >
                            <span className="truncate font-bold">
                              Gia công {src.partCode}
                            </span>
                            <span className="text-[10px] font-medium opacity-85 truncate">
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

                    <div className="text-[11.5px] text-slate-600 pt-1 border-t border-slate-100">
                      Các đoạn gia công nối tiếp nhau không cần tháo lắp lại khuôn{' '}
                      <strong className="font-mono-code text-[#1B3A6B]">
                        {selectedMold.moldCode}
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
    </ModalShell>
  );
};
