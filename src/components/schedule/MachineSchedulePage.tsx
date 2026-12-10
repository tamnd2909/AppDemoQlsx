import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Layers, Sparkles, Undo2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { ScheduleTask, OptimizationScopeMode } from '../../types/qtsx';
import {
  TODAY_STR,
  addDays,
  computeDayMetrics,
  formatDateVi,
  formatMinutesToDurationLabel,
  getWeekRange,
  runScheduleOptimization,
  sliceTaskForDay,
} from '../../utils/scheduleHelpers';
import { MachineGanttChart } from './MachineGanttChart';
import { ScheduleTaskDetailModal } from './ScheduleTaskDetailModal';
import { MergePlanModal } from './MergePlanModal';
import { OptimizationModal } from './OptimizationModal';

export const MachineSchedulePage: React.FC = () => {
  const {
    db,
    selectedScheduleDate,
    setSelectedScheduleDate,
    canUndoSchedule,
    undoSchedule,
    applyOptimizationTasks,
    showToast,
  } = useQtsx();

  const [searchText, setSearchText] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [machineFilter, setMachineFilter] = useState('all');

  const [selectedTask, setSelectedTask] = useState<ScheduleTask | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [optimizeConfirmOpen, setOptimizeConfirmOpen] = useState(false);

  // Filter machines (ALL matching machines shown, including empty lanes)
  const filteredMachines = useMemo(() => {
    return db.machines.filter((m) => {
      if (stageFilter !== 'all' && m.processStageId !== stageFilter) return false;
      if (machineFilter !== 'all' && m.id !== machineFilter) return false;
      return true;
    });
  }, [db.machines, stageFilter, machineFilter]);

  // Filter tasks by search text (partCode, partName, moldCode, planCode)
  const filteredTasks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return db.scheduleTasks;
    return db.scheduleTasks.filter(
      (t) =>
        t.partCode.toLowerCase().includes(q) ||
        t.partName.toLowerCase().includes(q) ||
        t.moldCode.toLowerCase().includes(q) ||
        t.planCode.toLowerCase().includes(q)
    );
  }, [db.scheduleTasks, searchText]);

  const dayTaskCount = useMemo(() => {
    const visibleMachineSet = new Set(filteredMachines.map((m) => m.id));
    return filteredTasks.filter(
      (t) => visibleMachineSet.has(t.machineId) && sliceTaskForDay(t, selectedScheduleDate) !== null
    ).length;
  }, [filteredTasks, filteredMachines, selectedScheduleDate]);

  const pendingDayTaskCount = useMemo(
    () =>
      db.scheduleTasks.filter(
        (t) =>
          t.status === 'Chưa thực hiện' && sliceTaskForDay(t, selectedScheduleDate) !== null
      ).length,
    [db.scheduleTasks, selectedScheduleDate]
  );

  const pendingWeekTaskCount = useMemo(() => {
    const { dates } = getWeekRange(selectedScheduleDate);
    return db.scheduleTasks.filter(
      (t) =>
        t.status === 'Chưa thực hiện' &&
        dates.some((d) => sliceTaskForDay(t, d) !== null)
    ).length;
  }, [db.scheduleTasks, selectedScheduleDate]);

  const metrics = useMemo(
    () => computeDayMetrics(filteredTasks, selectedScheduleDate, filteredMachines),
    [filteredTasks, selectedScheduleDate, filteredMachines]
  );

  const handleConfirmOptimize = (scopeMode: OptimizationScopeMode) => {
    const res = runScheduleOptimization(db.scheduleTasks, db.machines, db.molds, {
      targetDate: selectedScheduleDate,
      scopeMode,
      machineScope: 'all',
      goal: 'reduce_mold_changes',
      keepInProgressAndDone: true,
      respectStepOrder: true,
      suggestMergeCompatible: true,
      allowCompatibleMachineSwitch: true,
    });
    setOptimizeConfirmOpen(false);

    const { weekStart, weekEnd } = getWeekRange(selectedScheduleDate);
    const scopeLabel =
      scopeMode === 'week'
        ? `tuần ${formatDateVi(weekStart)} – ${formatDateVi(weekEnd)}`
        : `ngày ${formatDateVi(selectedScheduleDate)}`;

    if (res.adjustedCount === 0 && res.savedMinutes === 0) {
      showToast(
        'info',
        'Lịch gia công đã đạt trạng thái tối ưu',
        `Không có thay đổi bổ sung nào cho ${scopeLabel}.`
      );
      return;
    }
    applyOptimizationTasks(
      res.afterTasks,
      `Đã tối ưu ${scopeLabel}: điều chỉnh ${res.adjustedCount} kế hoạch, tiết kiệm ${res.savedMinutes} phút thay khuôn/chờ máy.`
    );
  };

  return (
    <div className="space-y-3">
      {/* Page Title & Quick Overview Strip */}
      <div className="bg-white border border-slate-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-[#1B3A6B]">
            Lịch phân bổ máy gia công (Ngày {formatDateVi(selectedScheduleDate)})
          </h2>
          <p className="text-[12.5px] text-slate-600 mt-0.5">
            Theo dõi biểu đồ Gantt 24 giờ trên tất cả các máy, gộp kế hoạch cùng khuôn và tối ưu trình tự gia công.
          </p>
        </div>

        {/* Compact 4-Metric Strip */}
        <div className="flex flex-wrap items-center gap-3 tabular-nums text-[12.5px]">
          <div className="px-3 py-1.5 bg-[#F4F7FB] border border-[#D8E3F0] rounded">
            <span className="text-slate-500 mr-1.5">Kế hoạch ngày:</span>
            <strong className="text-[#1B3A6B]">{dayTaskCount}</strong>
          </div>
          <div className="px-3 py-1.5 bg-[#F4F7FB] border border-[#D8E3F0] rounded">
            <span className="text-slate-500 mr-1.5">TG gia công:</span>
            <strong className="text-[#3265B4]">
              {formatMinutesToDurationLabel(metrics.totalMachiningMinutes)}
            </strong>
          </div>
          <div className="px-3 py-1.5 bg-[#F4F7FB] border border-[#D8E3F0] rounded">
            <span className="text-slate-500 mr-1.5">Thay khuôn ({metrics.setupCount} lần):</span>
            <strong className="text-amber-700">{metrics.totalMoldChangeMinutes} phút</strong>
          </div>
          <div className="px-3 py-1.5 bg-[#F4F7FB] border border-[#D8E3F0] rounded">
            <span className="text-slate-500 mr-1.5">TG chờ giữa ca:</span>
            <strong className="text-slate-800">{metrics.totalIdleMinutes} phút</strong>
          </div>
        </div>
      </div>

      {/* Toolbar: Date Nav + Filters + Action Buttons */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Date Selector & Quick Day Shift */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedScheduleDate(addDays(selectedScheduleDate, -1))}
              className="h-[34px] px-2 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
              title="Ngày trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedScheduleDate}
              onChange={(e) => e.target.value && setSelectedScheduleDate(e.target.value)}
              className="erp-input !w-[148px]"
            />
            <button
              type="button"
              onClick={() => setSelectedScheduleDate(addDays(selectedScheduleDate, 1))}
              className="h-[34px] px-2 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
              title="Ngày sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedScheduleDate(TODAY_STR)}
              className={`h-[34px] px-2.5 text-[12.5px] font-medium rounded border transition-colors ${
                selectedScheduleDate === TODAY_STR
                  ? 'bg-[#E6F0FA] border-[#3265B4] text-[#1B3A6B]'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Hôm nay
            </button>
          </div>

          {/* Search & Filters */}
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm mã chi tiết, khuôn, kế hoạch..."
            className="erp-input !w-[225px]"
          />

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="erp-select !w-[150px]"
            aria-label="Lọc công đoạn"
          >
            <option value="all">Tất cả công đoạn</option>
            {db.processStages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="erp-select !w-[185px]"
            aria-label="Lọc máy"
          >
            <option value="all">Tất cả máy ({db.machines.length})</option>
            {db.machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.machineCode} – {m.machineName}
              </option>
            ))}
          </select>
        </div>

        {/* Actions: Merge + Optimize + Undo */}
        <div className="flex items-center gap-2 shrink-0">
          {canUndoSchedule && (
            <button
              type="button"
              onClick={undoSchedule}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
              title="Hoàn tác thay đổi lịch gần nhất"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Hoàn tác</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMergeOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold text-[#3265B4] bg-[#EEF4FC] border border-[#3265B4]/40 rounded hover:bg-[#DFECFB] transition-colors whitespace-nowrap"
          >
            <Layers className="w-4 h-4" />
            <span>Gộp kế hoạch</span>
          </button>

          <button
            type="button"
            onClick={() => setOptimizeConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>Tối ưu gia công</span>
          </button>
        </div>
      </div>

      {/* Legend Bar */}
      <div className="bg-white border border-slate-200 rounded-md px-3.5 py-2 flex flex-wrap items-center justify-between gap-3 text-[12px] text-slate-700">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-slate-800">Chú giải thanh kế hoạch 3 phần:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-xs bg-[#F59E0B] border border-amber-700/40 inline-block" />
            <span>Lên khuôn</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-xs bg-[#DCEBFB] border border-[#3265B4] inline-block" />
            <span>Gia công</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-xs bg-[#94A3B8] border border-slate-500/40 inline-block" />
            <span>Xuống khuôn</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="px-1 rounded bg-[#3265B4] text-white text-[10px] font-bold">Gộp</span>
            <span>Kế hoạch gộp cùng khuôn</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="px-1 rounded bg-indigo-600 text-white text-[10px] font-bold">2L/NL</span>
            <span>Nhóm nhiều lòng</span>
          </span>
        </div>
        <span className="text-slate-500">
          Nhấn trực tiếp vào thanh kế hoạch để xem chi tiết hoặc điều chỉnh lịch
        </span>
      </div>

      {/* Main Gantt Chart */}
      <MachineGanttChart
        machines={filteredMachines}
        processStages={db.processStages}
        tasks={filteredTasks}
        targetDate={selectedScheduleDate}
        onSelectTask={setSelectedTask}
      />

      {/* Modals */}
      <ScheduleTaskDetailModal task={selectedTask} onClose={() => setSelectedTask(null)} />

      <MergePlanModal
        open={mergeOpen}
        targetDate={selectedScheduleDate}
        onClose={() => setMergeOpen(false)}
      />

      <OptimizationModal
        open={optimizeConfirmOpen}
        targetDate={selectedScheduleDate}
        pendingDayCount={pendingDayTaskCount}
        pendingWeekCount={pendingWeekTaskCount}
        onClose={() => setOptimizeConfirmOpen(false)}
        onConfirm={handleConfirmOptimize}
      />
    </div>
  );
};
