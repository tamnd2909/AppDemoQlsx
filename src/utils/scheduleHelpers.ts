import {
  ScheduleTask,
  Machine,
  Mold,
  MoldOperationGroup,
  ProductionPart,
  OptimizationConfig,
  OptimizationResult,
  OptimizationAdjustment,
  ScheduleMetrics,
} from '../types/qtsx';

export const TODAY_STR = '2026-12-10';

export function formatMinutesToDurationLabel(mins: number): string {
  const hours = mins / 60;
  if (Number.isInteger(hours)) {
    return `${hours} giờ`;
  }
  return `${hours.toFixed(1).replace('.', ',')} giờ`;
}

export function toEpochMinutes(isoDatetime: string): number {
  const [datePart, timePart] = isoDatetime.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = (timePart || '00:00').split(':').map(Number);
  const utc = Date.UTC(y, m - 1, d, hh, mm, 0);
  return Math.floor(utc / 60000);
}

export function fromEpochMinutes(epochMins: number): string {
  const dt = new Date(epochMins * 60000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const mm = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function formatTimeOnly(isoDatetime: string): string {
  return (isoDatetime.split('T')[1] || '00:00').slice(0, 5);
}

export function formatDateVi(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getWeekRange(dateStr: string): {
  weekStart: string;
  weekEnd: string;
  dates: string[];
} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0 (Sun) .. 6 (Sat)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = addDays(dateStr, diffToMonday);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = dates[dates.length - 1];
  return { weekStart, weekEnd, dates };
}

export function getTaskTotalMinutes(task: ScheduleTask): number {
  return task.setupMinutes + task.machiningMinutes + task.teardownMinutes;
}

export function getTaskEndEpoch(task: ScheduleTask): number {
  return toEpochMinutes(task.startTime) + getTaskTotalMinutes(task);
}

export interface DaySlicedSegment {
  task: ScheduleTask;
  /** Offset from 00:00 of targetDate in minutes [0..1440] */
  dayStartMin: number;
  dayEndMin: number;
  setupSliceMin: number;
  machiningSliceMin: number;
  teardownSliceMin: number;
  continuesFromPrevDay: boolean;
  continuesToNextDay: boolean;
}

/**
 * Slices a ScheduleTask onto a specific day [00:00..24:00].
 * Properly splits cross-day tasks WITHOUT duplicating setup or teardown!
 */
export function sliceTaskForDay(task: ScheduleTask, targetDate: string): DaySlicedSegment | null {
  const dayStartEpoch = toEpochMinutes(`${targetDate}T00:00`);
  const dayEndEpoch = dayStartEpoch + 1440;

  const taskStart = toEpochMinutes(task.startTime);
  const setupEnd = taskStart + task.setupMinutes;
  const machEnd = setupEnd + task.machiningMinutes;
  const taskEnd = machEnd + task.teardownMinutes;

  // Task chưa đủ dữ liệu khuôn/chu kỳ (tổng thời gian = 0, trạng thái Chờ phân bổ)
  if (taskEnd === taskStart) {
    if (taskStart >= dayStartEpoch && taskStart < dayEndEpoch) {
      const dayStartMin = taskStart - dayStartEpoch;
      return {
        task,
        dayStartMin,
        dayEndMin: Math.min(1440, dayStartMin + 45),
        setupSliceMin: 0,
        machiningSliceMin: 0,
        teardownSliceMin: 0,
        continuesFromPrevDay: false,
        continuesToNextDay: false,
      };
    }
    return null;
  }

  if (taskEnd <= dayStartEpoch || taskStart >= dayEndEpoch) {
    return null;
  }

  const visStart = Math.max(taskStart, dayStartEpoch);
  const visEnd = Math.min(taskEnd, dayEndEpoch);

  const overlap = (a1: number, a2: number, b1: number, b2: number) =>
    Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

  const setupSliceMin = overlap(taskStart, setupEnd, visStart, visEnd);
  const machiningSliceMin = overlap(setupEnd, machEnd, visStart, visEnd);
  const teardownSliceMin = overlap(machEnd, taskEnd, visStart, visEnd);

  return {
    task,
    dayStartMin: visStart - dayStartEpoch,
    dayEndMin: visEnd - dayStartEpoch,
    setupSliceMin,
    machiningSliceMin,
    teardownSliceMin,
    continuesFromPrevDay: taskStart < dayStartEpoch,
    continuesToNextDay: taskEnd > dayEndEpoch,
  };
}

/**
 * Checks whether a candidate time window overlaps any existing task on the same machine
 */
export function hasMachineOverlap(
  machineId: string,
  startEpoch: number,
  endEpoch: number,
  allTasks: ScheduleTask[],
  ignoreTaskId?: string
): ScheduleTask | null {
  for (const t of allTasks) {
    if (t.id === ignoreTaskId) continue;
    if (t.machineId !== machineId) continue;
    const tStart = toEpochMinutes(t.startTime);
    const tEnd = getTaskEndEpoch(t);
    if (startEpoch < tEnd && endEpoch > tStart) {
      return t;
    }
  }
  return null;
}

/**
 * Finds the earliest conflict-free start time on a machine starting from preferredStartEpoch
 */
export function findNextFreeSlot(
  machineId: string,
  preferredStartEpoch: number,
  durationMinutes: number,
  allTasks: ScheduleTask[]
): number {
  const machineTasks = allTasks
    .filter((t) => t.machineId === machineId)
    .map((t) => ({ start: toEpochMinutes(t.startTime), end: getTaskEndEpoch(t) }))
    .sort((a, b) => a.start - b.start);

  let candidate = preferredStartEpoch;
  for (const mt of machineTasks) {
    if (candidate + durationMinutes <= mt.start) {
      break;
    }
    if (candidate < mt.end) {
      candidate = mt.end;
    }
  }
  return candidate;
}

/**
 * Retrieve schedule tasks on targetDate using a given Mold via:
 * Mold -> MoldOperationGroup -> processStepIds -> ScheduleTask (plus explicit task.moldId).
 */
export function getTasksForMold(
  moldId: string,
  allTasks: ScheduleTask[],
  operationGroups: MoldOperationGroup[],
  targetDate: string
): ScheduleTask[] {
  if (!moldId) return [];
  const matchingGroups = operationGroups.filter((og) => og.moldId === moldId);
  const groupIds = new Set(matchingGroups.map((og) => og.id));
  const stepIds = new Set(matchingGroups.flatMap((og) => og.processStepIds));

  return allTasks
    .filter((t) => {
      if (sliceTaskForDay(t, targetDate) === null) return false;
      if (t.moldId && t.moldId !== moldId) return false;
      if (t.moldId === moldId) return true;
      if (t.operationGroupId && groupIds.has(t.operationGroupId)) return true;
      if (t.stepId && stepIds.has(t.stepId)) return true;
      return false;
    })
    .sort((a, b) => toEpochMinutes(a.startTime) - toEpochMinutes(b.startTime));
}

/**
 * Find compatible machines capable of executing ALL selected tasks with the given mold.
 */
export function getCompatibleMachinesForMoldTasks(
  selected: ScheduleTask[],
  mold: Mold | undefined,
  parts: ProductionPart[],
  machines: Machine[]
): Machine[] {
  if (!mold || selected.length === 0) return [];
  return machines.filter((m) => {
    if (m.status === 'Bảo trì') return false;
    if (mold.tonnageRequired > 0 && m.tonnage > 0 && m.tonnage < mold.tonnageRequired) {
      return false;
    }
    return selected.every((t) => {
      if (t.processStageId === m.processStageId) return true;
      const part = parts.find((p) => p.id === t.partId);
      if (!part) return false;
      return (
        part.primaryProcessStageId === m.processStageId ||
        part.processes.some((pg) => pg.processStageId === m.processStageId)
      );
    });
  });
}

/**
 * Checks mold-centric merge compatibility (allows different parts & different steps using the same mold).
 */
export function checkMoldMergeCompatibility(
  selected: ScheduleTask[],
  mold: Mold | undefined,
  chosenMachineId: string,
  allTasks: ScheduleTask[],
  parts: ProductionPart[],
  machines: Machine[]
): {
  compatible: boolean;
  needsMachineSelection: boolean;
  resolvedMachineId: string;
  compatibleMachines: Machine[];
  reason?: string;
} {
  if (!mold) {
    return {
      compatible: false,
      needsMachineSelection: false,
      resolvedMachineId: '',
      compatibleMachines: [],
      reason: 'Vui lòng chọn khuôn để thực hiện gộp kế hoạch.',
    };
  }
  if (selected.length < 2) {
    return {
      compatible: false,
      needsMachineSelection: false,
      resolvedMachineId: '',
      compatibleMachines: [],
      reason: 'Vui lòng chọn ít nhất 2 kế hoạch để gộp.',
    };
  }

  for (const t of selected) {
    if (t.status !== 'Chưa thực hiện') {
      return {
        compatible: false,
        needsMachineSelection: false,
        resolvedMachineId: '',
        compatibleMachines: [],
        reason: `Kế hoạch ${t.planCode} đang ở trạng thái "${t.status}", chỉ được gộp các kế hoạch "Chưa thực hiện".`,
      };
    }
    if (t.moldId && t.moldId !== mold.id) {
      return {
        compatible: false,
        needsMachineSelection: false,
        resolvedMachineId: '',
        compatibleMachines: [],
        reason: `Kế hoạch ${t.planCode} sử dụng khuôn ${t.moldCode}, không khớp khuôn ${mold.moldCode}.`,
      };
    }
  }

  const compatibleMachines = getCompatibleMachinesForMoldTasks(selected, mold, parts, machines);
  if (compatibleMachines.length === 0) {
    return {
      compatible: false,
      needsMachineSelection: false,
      resolvedMachineId: '',
      compatibleMachines: [],
      reason: `Không có máy thực hiện nào tương thích về công đoạn và tải trọng khuôn ${mold.moldCode} (${mold.tonnageRequired}T) cho các kế hoạch đã chọn.`,
    };
  }

  const uniqueMachineIds = Array.from(new Set(selected.map((t) => t.machineId).filter(Boolean)));
  const preferredCurrentMachine = uniqueMachineIds.find((id) =>
    compatibleMachines.some((cm) => cm.id === id)
  );
  const resolvedMachineId =
    (chosenMachineId && compatibleMachines.some((cm) => cm.id === chosenMachineId)
      ? chosenMachineId
      : '') ||
    preferredCurrentMachine ||
    compatibleMachines[0]?.id ||
    '';

  const targetMachine = machines.find((m) => m.id === resolvedMachineId);
  if (!targetMachine || !compatibleMachines.some((cm) => cm.id === resolvedMachineId)) {
    return {
      compatible: false,
      needsMachineSelection: false,
      resolvedMachineId,
      compatibleMachines,
      reason: `Không tìm thấy máy tương thích với toàn bộ kế hoạch và tải trọng khuôn ${mold.moldCode}.`,
    };
  }
  const needsMachineSelection = false;

  // Build candidate merged slot & validate step order / material readiness
  const { mergedTask } = buildMergedTask(selected, resolvedMachineId, allTasks);
  const mergedStartEpoch = toEpochMinutes(mergedTask.startTime);
  const selectedIdSet = new Set(selected.map((s) => s.id));
  const sortedSelected = [...selected].sort(
    (a, b) => toEpochMinutes(a.startTime) - toEpochMinutes(b.startTime)
  );

  let cursorEpoch = mergedStartEpoch + mergedTask.setupMinutes;
  for (const segTask of sortedSelected) {
    const part = parts.find((p) => p.id === segTask.partId);
    if (part && segTask.stepId) {
      let currentStepNo: number | null = null;
      for (const pg of part.processes) {
        const found = pg.steps.find((st) => st.id === segTask.stepId);
        if (found) {
          currentStepNo = found.stepNo;
          break;
        }
      }
      if (currentStepNo !== null) {
        const earlierSteps = new Set<string>();
        part.processes.forEach((pg) => {
          pg.steps.forEach((st) => {
            if (st.stepNo < currentStepNo!) earlierSteps.add(st.id);
          });
        });

        const blockingEarlier = allTasks.find(
          (ot) =>
            !selectedIdSet.has(ot.id) &&
            ot.partId === segTask.partId &&
            earlierSteps.has(ot.stepId) &&
            getTaskEndEpoch(ot) > cursorEpoch
        );
        if (blockingEarlier) {
          return {
            compatible: false,
            needsMachineSelection,
            resolvedMachineId,
            compatibleMachines,
            reason: `Vi phạm thứ tự bước gia công / thời gian có phôi: ${segTask.partCode} (${segTask.stepName}) bắt đầu lúc ${formatTimeOnly(fromEpochMinutes(cursorEpoch))} trước khi bước trước (${blockingEarlier.planCode}) hoàn thành lúc ${formatTimeOnly(fromEpochMinutes(getTaskEndEpoch(blockingEarlier)))}.`,
          };
        }
      }
    }
    cursorEpoch += segTask.machiningMinutes;
  }

  return {
    compatible: true,
    needsMachineSelection,
    resolvedMachineId,
    compatibleMachines,
  };
}

export function getCompatibleMachinesForMultiMoldTasks(
  selected: ScheduleTask[],
  molds: Mold[],
  parts: ProductionPart[],
  machines: Machine[]
): Machine[] {
  if (selected.length === 0) return [];
  const moldMap = new Map(molds.map((m) => [m.id, m]));

  return machines.filter((m) => {
    if (m.status === 'Bảo trì') return false;
    return selected.every((t) => {
      const mold = t.moldId ? moldMap.get(t.moldId) : undefined;
      if (mold && mold.tonnageRequired > 0 && m.tonnage > 0 && m.tonnage < mold.tonnageRequired) {
        return false;
      }
      if (t.processStageId === m.processStageId) return true;
      const part = parts.find((p) => p.id === t.partId);
      if (!part) return false;
      return (
        part.primaryProcessStageId === m.processStageId ||
        part.processes.some((pg) => pg.processStageId === m.processStageId)
      );
    });
  });
}

/**
 * Checks compatibility for merging plans from the same mold OR across multiple different molds.
 */
export function checkMultiMoldMergeCompatibility(
  selected: ScheduleTask[],
  molds: Mold[],
  chosenMachineId: string,
  allTasks: ScheduleTask[],
  parts: ProductionPart[],
  machines: Machine[]
): {
  compatible: boolean;
  needsMachineSelection: boolean;
  resolvedMachineId: string;
  compatibleMachines: Machine[];
  reason?: string;
} {
  if (selected.length < 2) {
    return {
      compatible: false,
      needsMachineSelection: false,
      resolvedMachineId: '',
      compatibleMachines: [],
      reason: 'Vui lòng chọn ít nhất 2 kế hoạch để gộp.',
    };
  }

  for (const t of selected) {
    if (t.status !== 'Chưa thực hiện') {
      return {
        compatible: false,
        needsMachineSelection: false,
        resolvedMachineId: '',
        compatibleMachines: [],
        reason: `Kế hoạch ${t.planCode} đang ở trạng thái "${t.status}", chỉ được gộp các kế hoạch "Chưa thực hiện".`,
      };
    }
  }

  const uniqueMoldCodes = Array.from(
    new Set(selected.map((t) => t.moldCode).filter(Boolean))
  );

  const compatibleMachines = getCompatibleMachinesForMultiMoldTasks(
    selected,
    molds,
    parts,
    machines
  );
  if (compatibleMachines.length === 0) {
    return {
      compatible: false,
      needsMachineSelection: false,
      resolvedMachineId: '',
      compatibleMachines: [],
      reason: `Không có máy thực hiện nào tương thích đồng thời công đoạn và tải trọng của các khuôn đã chọn (${uniqueMoldCodes.join(', ')}). Vui lòng chọn các kế hoạch có cùng công đoạn gia công.`,
    };
  }

  const uniqueMachineIds = Array.from(new Set(selected.map((t) => t.machineId).filter(Boolean)));
  const preferredCurrentMachine = uniqueMachineIds.find((id) =>
    compatibleMachines.some((cm) => cm.id === id)
  );
  const resolvedMachineId =
    (chosenMachineId && compatibleMachines.some((cm) => cm.id === chosenMachineId)
      ? chosenMachineId
      : '') ||
    preferredCurrentMachine ||
    compatibleMachines[0]?.id ||
    '';

  const targetMachine = machines.find((m) => m.id === resolvedMachineId);
  if (!targetMachine || !compatibleMachines.some((cm) => cm.id === resolvedMachineId)) {
    return {
      compatible: false,
      needsMachineSelection: false,
      resolvedMachineId,
      compatibleMachines,
      reason: `Không tìm thấy máy tương thích với toàn bộ kế hoạch và tải trọng các khuôn đã chọn.`,
    };
  }
  const needsMachineSelection = false;

  // Build candidate merged slot & validate step order / material readiness
  const { mergedTask } = buildMergedTask(selected, resolvedMachineId, allTasks);
  const mergedStartEpoch = toEpochMinutes(mergedTask.startTime);
  const selectedIdSet = new Set(selected.map((s) => s.id));
  const sortedSelected = [...selected].sort(
    (a, b) => toEpochMinutes(a.startTime) - toEpochMinutes(b.startTime)
  );

  let cursorEpoch = mergedStartEpoch + mergedTask.setupMinutes;
  for (const segTask of sortedSelected) {
    const part = parts.find((p) => p.id === segTask.partId);
    if (part && segTask.stepId) {
      let currentStepNo: number | null = null;
      for (const pg of part.processes) {
        const found = pg.steps.find((st) => st.id === segTask.stepId);
        if (found) {
          currentStepNo = found.stepNo;
          break;
        }
      }
      if (currentStepNo !== null) {
        const earlierSteps = new Set<string>();
        part.processes.forEach((pg) => {
          pg.steps.forEach((st) => {
            if (st.stepNo < currentStepNo!) earlierSteps.add(st.id);
          });
        });

        const blockingEarlier = allTasks.find(
          (ot) =>
            !selectedIdSet.has(ot.id) &&
            ot.partId === segTask.partId &&
            earlierSteps.has(ot.stepId) &&
            getTaskEndEpoch(ot) > cursorEpoch
        );
        if (blockingEarlier) {
          return {
            compatible: false,
            needsMachineSelection,
            resolvedMachineId,
            compatibleMachines,
            reason: `Vi phạm thứ tự bước gia công / thời gian có phôi: ${segTask.partCode} (${segTask.stepName}) bắt đầu lúc ${formatTimeOnly(fromEpochMinutes(cursorEpoch))} trước khi bước trước (${blockingEarlier.planCode}) hoàn thành lúc ${formatTimeOnly(fromEpochMinutes(getTaskEndEpoch(blockingEarlier)))}.`,
          };
        }
      }
    }
    cursorEpoch += segTask.machiningMinutes;
  }

  return {
    compatible: true,
    needsMachineSelection,
    resolvedMachineId,
    compatibleMachines,
  };
}

/**
 * Legacy helper kept for optimizer compatibility
 */
export function checkMergeCompatibility(selected: ScheduleTask[]): {
  compatible: boolean;
  reason?: string;
} {
  if (selected.length < 2) {
    return { compatible: false, reason: 'Vui lòng chọn ít nhất 2 kế hoạch để gộp.' };
  }
  const first = selected[0];
  for (const t of selected) {
    if (t.status !== 'Chưa thực hiện') {
      return {
        compatible: false,
        reason: `Kế hoạch ${t.planCode} ở trạng thái "${t.status}", chỉ được gộp kế hoạch "Chưa thực hiện".`,
      };
    }
    if (!first.moldId || !t.moldId || t.moldId !== first.moldId) {
      return {
        compatible: false,
        reason: `Các kế hoạch phải sử dụng cùng một khuôn (${t.planCode} không cùng khuôn ${first.moldCode || 'đã chọn'}).`,
      };
    }
  }
  return { compatible: true };
}

export function buildMergedTask(
  selected: ScheduleTask[],
  targetMachineId?: string,
  allTasks?: ScheduleTask[]
): {
  mergedTask: ScheduleTask;
  totalQty: number;
  beforeTotalMinutes: number;
  afterTotalMinutes: number;
  savedSetupCount: number;
  savedTeardownCount: number;
  savedMinutes: number;
} {
  const sorted = [...selected].sort(
    (a, b) => toEpochMinutes(a.startTime) - toEpochMinutes(b.startTime)
  );
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  const effectiveMachineId = targetMachineId || first.machineId;
  const totalQty = sorted.reduce((acc, t) => acc + t.quantity, 0);
  const totalMachining = sorted.reduce((acc, t) => acc + t.machiningMinutes, 0);
  const beforeTotalMinutes = sorted.reduce((acc, t) => acc + getTaskTotalMinutes(t), 0);

  const setupMin = first.setupMinutes;
  const teardownMin = last.teardownMinutes;
  const afterTotalMinutes = setupMin + totalMachining + teardownMin;

  const savedSetupCount = sorted.length - 1;
  const savedTeardownCount = sorted.length - 1;
  const savedMinutes = beforeTotalMinutes - afterTotalMinutes;

  const sources = sorted.flatMap((t) =>
    t.isMerged && t.mergedSources
      ? t.mergedSources.map((src) => ({
          ...src,
          moldId: src.moldId !== undefined ? src.moldId : t.moldId,
          moldCode: src.moldCode || t.moldCode,
        }))
      : [
          {
            id: t.id,
            planCode: t.planCode,
            partId: t.partId,
            partCode: t.partCode,
            partName: t.partName,
            stepId: t.stepId,
            stepName: t.stepName,
            moldId: t.moldId,
            moldCode: t.moldCode,
            quantity: t.quantity,
            machiningMinutes: t.machiningMinutes,
          },
        ]
  );

  // Place on effectiveMachineId without overlapping any remaining (non-selected) task
  const selectedIds = new Set(selected.map((s) => s.id));
  const preferredStartEpoch = toEpochMinutes(first.startTime);
  let mergedStartIso = first.startTime;
  if (allTasks && allTasks.length > 0) {
    const remainingTasks = allTasks.filter((t) => !selectedIds.has(t.id));
    const slotEpoch = findNextFreeSlot(
      effectiveMachineId,
      preferredStartEpoch,
      afterTotalMinutes,
      remainingTasks
    );
    mergedStartIso = fromEpochMinutes(slotEpoch);
  }

  const uniquePartCodes = Array.from(new Set(sources.map((s) => s.partCode)));
  const uniquePartNames = Array.from(new Set(sources.map((s) => s.partName)));
  const uniqueStepNames = Array.from(new Set(sources.map((s) => s.stepName)));
  const uniqueMoldCodes = Array.from(
    new Set(sources.map((s) => s.moldCode).filter((c): c is string => Boolean(c)))
  );
  const isMultiMold = uniqueMoldCodes.length > 1;
  const combinedMoldCode =
    uniqueMoldCodes.length > 0 ? uniqueMoldCodes.join(' + ') : first.moldCode;

  const mergedTask: ScheduleTask = {
    ...first,
    id: `merged_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    planCode: first.planCode.startsWith('GP-') ? first.planCode : `GP-${first.planCode}`,
    machineId: effectiveMachineId,
    moldId: isMultiMold ? first.moldId : first.moldId,
    moldCode: combinedMoldCode,
    partCode: uniquePartCodes.join(' + '),
    partName:
      uniquePartNames.length === 1
        ? uniquePartNames[0]
        : isMultiMold
          ? `Gộp ${uniquePartCodes.length} chi tiết (${uniqueMoldCodes.join(', ')})`
          : `Gộp ${uniquePartCodes.length} chi tiết cùng khuôn ${first.moldCode}`,
    stepName:
      uniqueStepNames.length === 1
        ? uniqueStepNames[0]
        : isMultiMold
          ? `${uniqueStepNames.length} bước gia công (${uniqueMoldCodes.join(', ')})`
          : `${uniqueStepNames.length} bước gia công cùng khuôn ${first.moldCode}`,
    quantity: totalQty,
    startTime: mergedStartIso,
    setupMinutes: setupMin,
    machiningMinutes: totalMachining,
    teardownMinutes: teardownMin,
    isMerged: true,
    mergedSources: sources,
    note: isMultiMold
      ? `Gộp từ ${sources.length} kế hoạch thuộc ${uniqueMoldCodes.length} khuôn ${uniqueMoldCodes.join(', ')} (${sources.map((s) => s.planCode).join(', ')})`
      : `Gộp từ ${sources.length} kế hoạch nguồn (${sources.map((s) => s.planCode).join(', ')})`,
  };

  return {
    mergedTask,
    totalQty,
    beforeTotalMinutes,
    afterTotalMinutes,
    savedSetupCount,
    savedTeardownCount,
    savedMinutes,
  };
}

export function computeDayMetrics(tasks: ScheduleTask[], targetDate: string, machines: Machine[]): ScheduleMetrics {
  const slices = tasks
    .map((t) => ({ task: t, slice: sliceTaskForDay(t, targetDate) }))
    .filter((x): x is { task: ScheduleTask; slice: DaySlicedSegment } => Boolean(x.slice));

  let totalMachiningMinutes = 0;
  let totalMoldChangeMinutes = 0;
  let setupCount = 0;
  let teardownCount = 0;

  for (const { slice } of slices) {
    totalMachiningMinutes += slice.machiningSliceMin;
    totalMoldChangeMinutes += slice.setupSliceMin + slice.teardownSliceMin;
    if (slice.setupSliceMin > 0) setupCount += 1;
    if (slice.teardownSliceMin > 0) teardownCount += 1;
  }

  // Idle time within working span [07:00..22:00] across active machines that have plans
  const activeMachineIds = new Set(slices.map((s) => s.task.machineId));
  let totalIdleMinutes = 0;
  for (const m of machines) {
    if (!activeMachineIds.has(m.id)) continue;
    const mSlices = slices
      .filter((s) => s.task.machineId === m.id)
      .sort((a, b) => a.slice.dayStartMin - b.slice.dayStartMin);
    if (mSlices.length > 0) {
      const firstStart = mSlices[0].slice.dayStartMin;
      const lastEnd = Math.max(...mSlices.map((s) => s.slice.dayEndMin));
      const busy = mSlices.reduce((acc, s) => acc + (s.slice.dayEndMin - s.slice.dayStartMin), 0);
      totalIdleMinutes += Math.max(0, lastEnd - firstStart - busy);
    }
  }

  return {
    totalMachiningMinutes,
    totalMoldChangeMinutes,
    totalIdleMinutes,
    setupCount,
    teardownCount,
  };
}

function computePeriodMetrics(
  tasks: ScheduleTask[],
  dates: string[],
  machines: Machine[]
): ScheduleMetrics {
  return dates.reduce<ScheduleMetrics>(
    (acc, d) => {
      const m = computeDayMetrics(tasks, d, machines);
      return {
        totalMachiningMinutes: acc.totalMachiningMinutes + m.totalMachiningMinutes,
        totalMoldChangeMinutes: acc.totalMoldChangeMinutes + m.totalMoldChangeMinutes,
        totalIdleMinutes: acc.totalIdleMinutes + m.totalIdleMinutes,
        setupCount: acc.setupCount + m.setupCount,
        teardownCount: acc.teardownCount + m.teardownCount,
      };
    },
    {
      totalMachiningMinutes: 0,
      totalMoldChangeMinutes: 0,
      totalIdleMinutes: 0,
      setupCount: 0,
      teardownCount: 0,
    }
  );
}

function findNextWorkingSlotInWeek(
  machineId: string,
  preferredStartEpoch: number,
  durationMinutes: number,
  allTasks: ScheduleTask[],
  minStartEpoch: number
): number {
  const machineTasks = allTasks
    .filter((t) => t.machineId === machineId)
    .map((t) => ({ start: toEpochMinutes(t.startTime), end: getTaskEndEpoch(t) }))
    .sort((a, b) => a.start - b.start);

  const SHIFT_START_MIN = 7 * 60; // 07:00
  const SHIFT_END_MIN = 22 * 60; // 22:00
  const MAX_SHIFT_SPAN = SHIFT_END_MIN - SHIFT_START_MIN; // 900 mins

  let candidate = Math.max(preferredStartEpoch, minStartEpoch);
  let guard = 0;

  while (guard < 400) {
    guard += 1;
    const dayStart = Math.floor(candidate / 1440) * 1440;
    const minuteOfDay = candidate - dayStart;

    if (minuteOfDay < SHIFT_START_MIN) {
      candidate = dayStart + SHIFT_START_MIN;
    } else if (durationMinutes <= MAX_SHIFT_SPAN && minuteOfDay + durationMinutes > SHIFT_END_MIN) {
      candidate = dayStart + 1440 + SHIFT_START_MIN;
      continue;
    }

    const blocking = machineTasks.find(
      (mt) => candidate < mt.end && candidate + durationMinutes > mt.start
    );
    if (!blocking) {
      return candidate;
    }
    candidate = blocking.end;
  }

  return findNextFreeSlot(machineId, Math.max(preferredStartEpoch, minStartEpoch), durationMinutes, allTasks);
}

/**
 * Optimization engine simulating real-world scheduling optimization on a day or full week
 */
export function runScheduleOptimization(
  allTasks: ScheduleTask[],
  machines: Machine[],
  _molds: Mold[],
  config: OptimizationConfig
): OptimizationResult {
  const {
    targetDate,
    scopeMode = 'day',
    machineScope,
    goal,
    keepInProgressAndDone,
    suggestMergeCompatible,
    allowCompatibleMachineSwitch,
  } = config;

  const isWeekly = scopeMode === 'week';
  const { weekStart, weekEnd, dates: weekDates } = getWeekRange(targetDate);
  const periodDates = isWeekly ? weekDates : [targetDate];
  const periodStartDate = isWeekly ? weekStart : targetDate;
  const effectiveScheduleStartDate = isWeekly
    ? weekStart < TODAY_STR && weekEnd >= TODAY_STR
      ? TODAY_STR
      : weekStart
    : targetDate;

  const scopedMachines =
    machineScope === 'all' ? machines : machines.filter((m) => m.id === machineScope);
  const scopedMachineIds = new Set(scopedMachines.map((m) => m.id));

  const isInScope = (t: ScheduleTask) =>
    scopedMachineIds.has(t.machineId) &&
    periodDates.some((d) => sliceTaskForDay(t, d) !== null);

  // Filter tasks appearing within target day/week & machine scope
  const scopedTasks = allTasks.filter(isInScope);
  const otherTasks = allTasks.filter((t) => !isInScope(t));

  const beforeMetrics = computePeriodMetrics(scopedTasks, periodDates, scopedMachines);

  // Separate fixed vs movable tasks
  const fixedTasks: ScheduleTask[] = [];
  let movableTasks: ScheduleTask[] = [];
  const periodStartEpoch = toEpochMinutes(`${periodStartDate}T00:00`);

  for (const t of scopedTasks) {
    const isCrossDayPrev = toEpochMinutes(t.startTime) < periodStartEpoch;
    if (
      isCrossDayPrev ||
      (keepInProgressAndDone && (t.status === 'Đang thực hiện' || t.status === 'Đã hoàn thành'))
    ) {
      fixedTasks.push({ ...t });
    } else {
      movableTasks.push({ ...t });
    }
  }

  const adjustments: OptimizationAdjustment[] = [];

  // Optional step 1: Merge compatible tasks (same mold + same part + same step, on compatible machine)
  if (suggestMergeCompatible) {
    const groups = new Map<string, ScheduleTask[]>();
    const ungrouped: ScheduleTask[] = [];
    for (const t of movableTasks) {
      if (t.moldId && t.status === 'Chưa thực hiện') {
        const key = isWeekly
          ? `${t.processStageId}__${t.moldId}__${t.partId}__${t.stepId}`
          : `${t.machineId}__${t.moldId}__${t.partId}__${t.stepId}`;
        const arr = groups.get(key) || [];
        arr.push(t);
        groups.set(key, arr);
      } else {
        ungrouped.push(t);
      }
    }

    const nextMovable: ScheduleTask[] = [...ungrouped];
    for (const [, grp] of groups) {
      if (grp.length >= 2) {
        const sortedGrp = [...grp].sort(
          (a, b) => toEpochMinutes(a.startTime) - toEpochMinutes(b.startTime)
        );
        const { mergedTask } = buildMergedTask(sortedGrp);
        nextMovable.push(mergedTask);
        const mCode = machines.find((m) => m.id === mergedTask.machineId)?.machineCode || '';
        adjustments.push({
          planCode: mergedTask.planCode,
          partCode: mergedTask.partCode,
          partName: mergedTask.partName,
          oldMachineCode: mCode,
          newMachineCode: mCode,
          oldStart: formatTimeOnly(sortedGrp[0].startTime),
          newStart: formatTimeOnly(mergedTask.startTime),
          oldEnd: formatTimeOnly(fromEpochMinutes(getTaskEndEpoch(sortedGrp[sortedGrp.length - 1]))),
          newEnd: formatTimeOnly(fromEpochMinutes(getTaskEndEpoch(mergedTask))),
          reason: `Gộp ${sortedGrp.length} kế hoạch cùng khuôn ${mergedTask.moldCode}`,
        });
      } else {
        nextMovable.push(...grp);
      }
    }
    movableTasks = nextMovable;
  }

  // Sort movable tasks based on optimization goal
  movableTasks.sort((a, b) => {
    if (goal === 'reduce_mold_changes') {
      const ma = `${a.moldId || 'zzz'}_${a.partCode}`;
      const mb = `${b.moldId || 'zzz'}_${b.partCode}`;
      return ma.localeCompare(mb);
    }
    if (goal === 'minimize_makespan' || goal === 'balance_load') {
      return getTaskTotalMinutes(b) - getTaskTotalMinutes(a);
    }
    return toEpochMinutes(a.startTime) - toEpochMinutes(b.startTime);
  });

  const placedTasks: ScheduleTask[] = [...fixedTasks];
  const scheduleStartEpoch = toEpochMinutes(`${effectiveScheduleStartDate}T07:00`);

  const getMachineLoad = (machineId: string) =>
    placedTasks
      .filter((t) => t.machineId === machineId)
      .reduce((acc, t) => acc + getTaskTotalMinutes(t), 0);

  for (const task of movableTasks) {
    let targetMachineId = task.machineId;
    const origMachine = machines.find((m) => m.id === task.machineId);

    // Optional compatible machine switch (same processStage & sufficient tonnage)
    if (allowCompatibleMachineSwitch && origMachine && scopedMachines.length > 1) {
      const compatibleMachines = scopedMachines.filter(
        (m) =>
          m.processStageId === origMachine.processStageId &&
          m.tonnage >= origMachine.tonnage &&
          m.status !== 'Bảo trì'
      );

      if (compatibleMachines.length > 1) {
        if (goal === 'balance_load') {
          compatibleMachines.sort((a, b) => getMachineLoad(a.id) - getMachineLoad(b.id));
          targetMachineId = compatibleMachines[0].id;
        } else if (goal === 'reduce_mold_changes' && task.moldId) {
          const sameMoldMachine = compatibleMachines.find((cm) =>
            placedTasks.some((pt) => pt.machineId === cm.id && pt.moldId === task.moldId)
          );
          if (sameMoldMachine) targetMachineId = sameMoldMachine.id;
        } else if (goal === 'minimize_makespan' || goal === 'reduce_idle_time') {
          let bestMachineId = targetMachineId;
          let bestStart = Infinity;
          for (const cm of compatibleMachines) {
            const slot = isWeekly
              ? findNextWorkingSlotInWeek(
                  cm.id,
                  scheduleStartEpoch,
                  getTaskTotalMinutes(task),
                  placedTasks,
                  scheduleStartEpoch
                )
              : findNextFreeSlot(
                  cm.id,
                  scheduleStartEpoch,
                  getTaskTotalMinutes(task),
                  placedTasks
                );
            if (slot < bestStart) {
              bestStart = slot;
              bestMachineId = cm.id;
            }
          }
          targetMachineId = bestMachineId;
        }
      }
    }

    // Group adjacent tasks with same mold when reducing mold changes
    let preferredStart = scheduleStartEpoch;
    if (goal === 'reduce_mold_changes' && task.moldId) {
      const sameMoldOnMachine = placedTasks
        .filter((pt) => pt.machineId === targetMachineId && pt.moldId === task.moldId)
        .sort((a, b) => getTaskEndEpoch(b) - getTaskEndEpoch(a));
      if (sameMoldOnMachine.length > 0) {
        preferredStart = Math.max(scheduleStartEpoch, getTaskEndEpoch(sameMoldOnMachine[0]));
      }
    }

    const totalDur = getTaskTotalMinutes(task);
    const chosenStartEpoch = isWeekly
      ? findNextWorkingSlotInWeek(
          targetMachineId,
          preferredStart,
          totalDur,
          placedTasks,
          scheduleStartEpoch
        )
      : findNextFreeSlot(targetMachineId, preferredStart, totalDur, placedTasks);

    const newStartIso = fromEpochMinutes(chosenStartEpoch);
    const newEndIso = fromEpochMinutes(chosenStartEpoch + totalDur);

    const updatedTask: ScheduleTask = {
      ...task,
      machineId: targetMachineId,
      startTime: newStartIso,
    };
    placedTasks.push(updatedTask);

    const oldMCode = origMachine?.machineCode || '';
    const newMCode = machines.find((m) => m.id === targetMachineId)?.machineCode || '';

    if (newStartIso !== task.startTime || targetMachineId !== task.machineId) {
      const reasons: string[] = [];
      if (targetMachineId !== task.machineId) reasons.push(`Chuyển máy cân bằng tải (${oldMCode} → ${newMCode})`);
      if (newStartIso !== task.startTime) reasons.push('Dồn lịch lấp khoảng trống chờ máy');
      if (goal === 'reduce_mold_changes') reasons.push('Xếp gần nhóm khuôn tương thích');

      adjustments.push({
        planCode: task.planCode,
        partCode: task.partCode,
        partName: task.partName,
        oldMachineCode: oldMCode,
        newMachineCode: newMCode,
        oldStart: formatTimeOnly(task.startTime),
        newStart: formatTimeOnly(newStartIso),
        oldEnd: formatTimeOnly(fromEpochMinutes(getTaskEndEpoch(task))),
        newEnd: formatTimeOnly(newEndIso),
        reason: reasons[0] || 'Tối ưu trình tự gia công',
      });
    }
  }

  const afterMetrics = computePeriodMetrics(placedTasks, periodDates, scopedMachines);
  const beforeTotalBusy = beforeMetrics.totalMoldChangeMinutes + beforeMetrics.totalIdleMinutes;
  const afterTotalBusy = afterMetrics.totalMoldChangeMinutes + afterMetrics.totalIdleMinutes;

  return {
    config,
    beforeTasks: scopedTasks,
    afterTasks: [...otherTasks, ...placedTasks],
    beforeMetrics,
    afterMetrics,
    adjustedCount: adjustments.length,
    savedMinutes: Math.max(0, beforeTotalBusy - afterTotalBusy),
    adjustments,
  };
}
