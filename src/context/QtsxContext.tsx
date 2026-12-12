import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  QtsxSimulationDb,
  MenuKey,
  Machine,
  Mold,
  ProductionPart,
  ProcessStage,
  MoldOperationGroup,
  ScheduleTask,
  FlattenedTreeRow,
  JobAssignmentNode,
  JobAssignmentRecord,
  Storage,
  StorageLocation,
  Floor,
} from '../types/qtsx';
import { createInitialSimulationDb } from '../data/seedData';
import {
  TODAY_STR,
  toEpochMinutes,
  fromEpochMinutes,
  findNextFreeSlot,
  hasMachineOverlap,
  buildMergedTask,
} from '../utils/scheduleHelpers';

const STORAGE_KEY = 'qtsx_job_assignment_sim_v2';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

interface QtsxContextValue {
  db: QtsxSimulationDb;
  activeMenu: MenuKey;
  setActiveMenu: (menu: MenuKey) => void;
  selectedScheduleDate: string;
  setSelectedScheduleDate: (date: string) => void;

  toasts: ToastMessage[];
  showToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;

  confirmDialog: ConfirmOptions | null;
  requestConfirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;

  resetSimulation: () => void;

  // Undo history for Schedule actions (merge, optimize, adjust)
  canUndoSchedule: boolean;
  undoSchedule: () => void;

  // Quantity update in Job Assignment table
  updatePartOrderQuantity: (partId: string, orderQuantity: number) => void;

  // Job Assignment confirmation -> creates JobAssignmentRecords + ScheduleTasks & updates status
  assignJobsToMachine: (
    scopeRows: FlattenedTreeRow[],
    machineId: string,
    targetDate: string,
    preferredStartTime: string
  ) => { createdCount: number; firstTaskStart: string };

  createJobAssignments: (
    entries: { assignmentType: 'assembly' | 'single'; rootNode: JobAssignmentNode }[],
    assignedDate: string,
    productionOrderId?: string
  ) => { createdAssignments: number; createdTasks: number; firstTaskStart: string };

  deleteJobAssignment: (assignmentId: string) => { ok: boolean; error?: string };

  // Schedule Task CRUD & Merge & Optimization
  updateScheduleTask: (
    taskId: string,
    updates: { machineId: string; startTime: string; setupMinutes: number; teardownMinutes: number }
  ) => { ok: boolean; error?: string };
  deleteScheduleTask: (taskId: string) => { ok: boolean; error?: string };
  mergeScheduleTasks: (taskIds: string[], targetMachineId?: string) => { ok: boolean; error?: string };
  applyOptimizationTasks: (newTasks: ScheduleTask[], description: string) => void;

  // Master Data CRUD
  saveMachine: (item: Machine, isNew: boolean) => { ok: boolean; error?: string };
  deleteMachine: (id: string) => { ok: boolean; error?: string };

  saveMold: (item: Mold, isNew: boolean) => { ok: boolean; error?: string };
  deleteMold: (id: string) => { ok: boolean; error?: string };

  savePart: (item: ProductionPart, isNew: boolean) => { ok: boolean; error?: string };
  deletePart: (id: string) => { ok: boolean; error?: string };

  saveProcessStage: (item: ProcessStage, isNew: boolean) => { ok: boolean; error?: string };
  deleteProcessStage: (id: string) => { ok: boolean; error?: string };

  saveOperationGroup: (item: MoldOperationGroup, isNew: boolean) => { ok: boolean; error?: string };
  deleteOperationGroup: (id: string) => { ok: boolean; error?: string };

  saveStorage: (item: Storage, isNew: boolean) => { ok: boolean; error?: string };
  deleteStorage: (id: string) => { ok: boolean; error?: string };

  saveStorageLocation: (item: StorageLocation, isNew: boolean) => { ok: boolean; error?: string };
  deleteStorageLocation: (id: string) => { ok: boolean; error?: string };

  saveFloor: (item: Floor, isNew: boolean) => { ok: boolean; error?: string };
  deleteFloor: (id: string) => { ok: boolean; error?: string };
}

const QtsxContext = createContext<QtsxContextValue | null>(null);

interface LegacyJobAssignmentRecord {
  id: string;
  assignmentCode: string;
  assignmentType: 'assembly' | 'single';
  machineId?: string;
  assignedDate: string;
  status: JobAssignmentRecord['status'];
  rootNode?: JobAssignmentNode & { totalPartQuantity?: number };
  linkedTaskIds: string[];
  partId?: string;
}

function normalizeLegacyNode(rawNode: JobAssignmentNode & { totalPartQuantity?: number }): JobAssignmentNode {
  const hasNewSchema = typeof rawNode.quantity === 'number';
  const quantity = hasNewSchema ? rawNode.quantity : (rawNode.orderQuantity ?? 1);
  const quantityPerSet = rawNode.quantityPerSet ?? 1;
  const orderQuantity = hasNewSchema
    ? rawNode.orderQuantity
    : (rawNode.totalPartQuantity ?? quantity * quantityPerSet);

  return {
    ...rawNode,
    quantity,
    quantityPerSet,
    orderQuantity,
    children: Array.isArray(rawNode.children)
      ? rawNode.children.map((ch) => normalizeLegacyNode(ch))
      : [],
  };
}

function migrateJobAssignments(
  rawList: (JobAssignmentRecord | LegacyJobAssignmentRecord)[],
  parts: ProductionPart[],
  machines: Machine[],
  tasks: ScheduleTask[]
): JobAssignmentRecord[] {
  const flatResult: JobAssignmentRecord[] = [];
  let seq = 1;

  for (const item of rawList) {
    const asFlat = item as JobAssignmentRecord;
    if (asFlat.partId && asFlat.partCode) {
      flatResult.push({
        ...asFlat,
        machineId: asFlat.machineId || machines[0]?.id || '',
      });
      seq += 1;
      continue;
    }

    const legacy = item as LegacyJobAssignmentRecord;
    if (!legacy.rootNode) continue;

    const root = normalizeLegacyNode(legacy.rootNode);
    const allNodes: JobAssignmentNode[] = [];
    const walk = (n: JobAssignmentNode) => {
      allNodes.push(n);
      n.children.forEach(walk);
    };
    walk(root);

    const manufacturable = allNodes.filter((n) => {
      if (n.children.length === 0) return true;
      const p = parts.find((x) => x.id === n.partId);
      if (!p) return false;
      return p.processes.some(
        (pr) => pr.steps.length > 0 && machines.some((m) => m.processStageId === pr.processStageId)
      );
    });
    const finalNodes = manufacturable.length > 0 ? manufacturable : [root];

    finalNodes.forEach((node, idx) => {
      const matchedTask = tasks.find(
        (t) => legacy.linkedTaskIds.includes(t.id) && t.partId === node.partId
      );
      flatResult.push({
        id: `${legacy.id}_flat_${idx + 1}`,
        assignmentCode: `GV-2612-${String(seq).padStart(3, '0')}`,
        batchId: legacy.id,
        batchCode: legacy.assignmentCode,
        assignmentType: legacy.assignmentType,
        sourceAssemblyPartId: legacy.assignmentType === 'assembly' ? root.partId : undefined,
        sourceAssemblyCode: legacy.assignmentType === 'assembly' ? root.partCode : undefined,
        sourceAssemblyName: legacy.assignmentType === 'assembly' ? root.partName : undefined,
        partId: node.partId,
        partCode: node.partCode,
        partName: node.partName,
        processStageId: node.processStageId,
        processStageName: node.processStageName,
        materialCode: node.materialCode,
        materialName: node.materialName,
        dimensions: node.dimensions,
        quantity: node.quantity,
        quantityPerSet: node.quantityPerSet,
        orderQuantity: node.orderQuantity,
        machineId: matchedTask?.machineId || legacy.machineId || machines[0]?.id || '',
        assignedDate: legacy.assignedDate,
        status: matchedTask?.status || legacy.status,
        linkedTaskIds: matchedTask ? [matchedTask.id] : [],
      });
      seq += 1;
    });
  }

  return flatResult;
}

function loadInitialDb(): QtsxSimulationDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as QtsxSimulationDb;
      if (
        parsed &&
        Array.isArray(parsed.parts) &&
        Array.isArray(parsed.scheduleTasks) &&
        Array.isArray(parsed.operationGroups)
      ) {
        if (!Array.isArray(parsed.productionOrders)) {
          parsed.productionOrders = createInitialSimulationDb().productionOrders;
        }
        if (!Array.isArray(parsed.jobAssignments)) {
          parsed.jobAssignments = createInitialSimulationDb().jobAssignments;
        } else {
          const seedAssignments = createInitialSimulationDb().jobAssignments;
          const seedOrderById = new Map(
            seedAssignments.map((s) => [s.id, { id: s.productionOrderId, code: s.productionOrderCode }])
          );
          const fallbackOrder = parsed.productionOrders[0];
          parsed.jobAssignments = migrateJobAssignments(
            parsed.jobAssignments as unknown as (JobAssignmentRecord | LegacyJobAssignmentRecord)[],
            parsed.parts,
            parsed.machines || [],
            parsed.scheduleTasks
          ).map((rec) => {
            if (rec.productionOrderCode) return rec;
            const seedOrder = seedOrderById.get(rec.id);
            return {
              ...rec,
              productionOrderId: rec.productionOrderId || seedOrder?.id || fallbackOrder?.id,
              productionOrderCode: seedOrder?.code || fallbackOrder?.orderCode,
            };
          });
        }
        if (!Array.isArray(parsed.storages)) {
          parsed.storages = createInitialSimulationDb().storages;
        }
        if (!Array.isArray(parsed.storageLocations)) {
          parsed.storageLocations = createInitialSimulationDb().storageLocations;
        }
        if (!Array.isArray(parsed.floors)) {
          parsed.floors = createInitialSimulationDb().floors;
        }
        return parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return createInitialSimulationDb();
}

export const QtsxProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<QtsxSimulationDb>(loadInitialDb);
  const [activeMenu, setActiveMenu] = useState<MenuKey>('giao-viec');
  const [selectedScheduleDate, setSelectedScheduleDate] = useState<string>(TODAY_STR);
  const [scheduleHistory, setScheduleHistory] = useState<ScheduleTask[][]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmOptions | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore storage quota
    }
  }, [db]);

  const showToast = useCallback((type: ToastMessage['type'], title: string, description?: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestConfirm = useCallback((options: ConfirmOptions) => {
    setConfirmDialog(options);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const resetSimulation = useCallback(() => {
    const fresh = createInitialSimulationDb();
    setDb(fresh);
    setScheduleHistory([]);
    setSelectedScheduleDate(TODAY_STR);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('success', 'Đã khôi phục dữ liệu mô phỏng mặc định');
  }, [showToast]);

  const pushScheduleSnapshot = (currentTasks: ScheduleTask[]) => {
    setScheduleHistory((prev) => [currentTasks.map((t) => ({ ...t })), ...prev].slice(0, 15));
  };

  const undoSchedule = useCallback(() => {
    if (scheduleHistory.length === 0) return;
    const [latest, ...rest] = scheduleHistory;
    setDb((prev) => ({ ...prev, scheduleTasks: latest }));
    setScheduleHistory(rest);
    showToast('info', 'Đã hoàn tác lịch phân bổ', 'Khôi phục trạng thái lịch trước thao tác gần nhất.');
  }, [scheduleHistory, showToast]);

  const updatePartOrderQuantity = useCallback((partId: string, orderQuantity: number) => {
    const safeQty = Math.max(1, Math.round(orderQuantity) || 1);
    setDb((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => (p.id === partId ? { ...p, orderQuantity: safeQty } : p)),
    }));
  }, []);

  const assignJobsToMachine = useCallback(
    (
      scopeRows: FlattenedTreeRow[],
      machineId: string,
      targetDate: string,
      preferredStartTime = '07:30'
    ) => {
      const existingTasks = [...db.scheduleTasks];
      const newTasks: ScheduleTask[] = [];
      const assignedPartIds = new Set<string>();
      const startEpochBase = toEpochMinutes(`${targetDate}T${preferredStartTime || '07:30'}`);
      const selectedMachine = db.machines.find((m) => m.id === machineId);
      let seqCounter = existingTasks.length + 1;

      // Schedule leaf manufacturable parts + assembly rows whose stage matches the machine
      const rowsToSchedule = scopeRows.filter((r) => {
        if (!r.hasChildren) return true;
        if (!selectedMachine) return r.part.processes.length > 0;
        return r.part.processes.some((pr) => pr.processStageId === selectedMachine.processStageId);
      });

      const finalRows = rowsToSchedule.length > 0 ? rowsToSchedule : scopeRows;

      for (const row of finalRows) {
        const part = row.part;
        assignedPartIds.add(part.id);

        // Prefer process group matching selected machine's stage, fallback to primaryProcessStageId
        const matchingProc = selectedMachine
          ? part.processes.find((pr) => pr.processStageId === selectedMachine.processStageId)
          : undefined;
        const primaryProc =
          matchingProc ||
          part.processes.find((pr) => pr.processStageId === part.primaryProcessStageId) ||
          part.processes[0];
        const firstStep = primaryProc?.steps[0];

        const opGroup = firstStep
          ? db.operationGroups.find((og) => og.isActive && og.processStepIds.includes(firstStep.id))
          : undefined;
        const mold = opGroup ? db.molds.find((m) => m.id === opGroup.moldId) : undefined;

        const hasCompleteTimingData = Boolean(
          firstStep && opGroup && mold && opGroup.cycleTimeSec > 0
        );

        let setupMin = 0;
        let teardownMin = 0;
        let machiningMin = 0;
        let status: ScheduleTask['status'] = 'Chờ phân bổ';
        let note: string | undefined =
          'Chưa đủ dữ liệu bước gia công, khuôn và chu kỳ — Chờ phân bổ';

        if (hasCompleteTimingData && opGroup && mold) {
          setupMin = mold.setupMinutes;
          teardownMin = mold.teardownMinutes;
          const outputPerCycle =
            opGroup.cavityOutputs?.[firstStep!.id] ||
            (opGroup.groupType === 2 ? 4 : opGroup.groupType === 1 ? 2 : 1);
          const cyclesNeeded = Math.ceil(row.totalPartQuantity / Math.max(1, outputPerCycle));
          machiningMin = Math.max(5, Math.round((cyclesNeeded * opGroup.cycleTimeSec) / 60));
          status = 'Chưa thực hiện';
          note = undefined;
        }

        const totalDuration = setupMin + machiningMin + teardownMin;
        const slotEpoch = findNextFreeSlot(
          machineId,
          startEpochBase,
          Math.max(15, totalDuration),
          [...existingTasks, ...newTasks]
        );

        const planCode = `KH-2612-${String(seqCounter).padStart(3, '0')}`;
        seqCounter += 1;

        newTasks.push({
          id: `sch_${Date.now()}_${seqCounter}`,
          planCode,
          machineId,
          partId: part.id,
          partCode: part.partCode,
          partName: part.partName,
          processStageId: primaryProc?.processStageId || part.primaryProcessStageId,
          processStageName: primaryProc?.processStageName || 'Chưa xác định',
          stepId: firstStep?.id || '',
          stepName: firstStep
            ? `Bước ${firstStep.stepNo}: ${firstStep.stepName}`
            : 'Chưa khai báo bước gia công',
          moldId: mold?.id || null,
          moldCode: mold ? mold.moldCode : 'Chưa gắn khuôn',
          operationGroupId: opGroup?.id,
          groupType: opGroup?.groupType ?? 0,
          quantity: row.totalPartQuantity,
          startTime: fromEpochMinutes(slotEpoch),
          setupMinutes: setupMin,
          machiningMinutes: machiningMin,
          teardownMinutes: teardownMin,
          status,
          note,
        });
      }

      pushScheduleSnapshot(db.scheduleTasks);
      setDb((prev) => ({
        ...prev,
        scheduleTasks: [...prev.scheduleTasks, ...newTasks],
        parts: prev.parts.map((p) =>
          assignedPartIds.has(p.id) ? { ...p, assignmentStatus: 'Đã giao việc' } : p
        ),
      }));

      return {
        createdCount: newTasks.length,
        firstTaskStart: newTasks[0]?.startTime || `${targetDate}T07:30`,
      };
    },
    [db.scheduleTasks, db.machines, db.operationGroups, db.molds]
  );

  const createJobAssignments = useCallback(
    (
      entries: { assignmentType: 'assembly' | 'single'; rootNode: JobAssignmentNode }[],
      assignedDate: string,
      productionOrderId?: string
    ) => {
      const existingTasks = [...db.scheduleTasks];
      const newTasks: ScheduleTask[] = [];
      const newAssignments: JobAssignmentRecord[] = [];
      const assignedPartIds = new Set<string>();
      const startEpochBase = toEpochMinutes(`${assignedDate}T07:30`);
      const selectedOrder = (db.productionOrders || []).find(
        (po) => po.id === productionOrderId
      );

      let taskSeq = existingTasks.length + 1;
      let assignSeq = db.jobAssignments.length + 1;
      const existingBatchCount = new Set(
        db.jobAssignments.map((j) => j.batchId || j.id)
      ).size;
      const batchId = `batch_${Date.now()}`;
      const batchCode = `DOT-2612-${String(existingBatchCount + 1).padStart(3, '0')}`;

      const flattenNodes = (node: JobAssignmentNode): JobAssignmentNode[] => {
        const list: JobAssignmentNode[] = [node];
        node.children.forEach((ch) => list.push(...flattenNodes(ch)));
        return list;
      };

      const pickCompatibleMachine = (
        part: ProductionPart,
        requiredTonnage: number,
        durationMin: number,
        allPlannedTasks: ScheduleTask[]
      ): { machineId: string; slotEpoch: number } | null => {
        const stageIds = Array.from(
          new Set([
            part.primaryProcessStageId,
            ...part.processes.map((pr) => pr.processStageId),
          ])
        );

        for (const stageId of stageIds) {
          let candidates = db.machines.filter(
            (m) =>
              m.processStageId === stageId &&
              m.status !== 'Bảo trì' &&
              (requiredTonnage === 0 || m.tonnage === 0 || m.tonnage >= requiredTonnage)
          );
          if (candidates.length === 0) {
            candidates = db.machines.filter(
              (m) => m.processStageId === stageId && m.status !== 'Bảo trì'
            );
          }
          if (candidates.length === 0) {
            candidates = db.machines.filter((m) => m.processStageId === stageId);
          }

          if (candidates.length > 0) {
            let best = candidates[0];
            let bestSlot = findNextFreeSlot(
              best.id,
              startEpochBase,
              durationMin,
              allPlannedTasks
            );
            for (let i = 1; i < candidates.length; i += 1) {
              const cand = candidates[i];
              const slot = findNextFreeSlot(
                cand.id,
                startEpochBase,
                durationMin,
                allPlannedTasks
              );
              if (slot < bestSlot) {
                best = cand;
                bestSlot = slot;
              }
            }
            return { machineId: best.id, slotEpoch: bestSlot };
          }
        }
        return null;
      };

      for (const entry of entries) {
        const allNodes = flattenNodes(entry.rootNode);

        // Include leaf parts + assemblies that have their own machine-supported process steps.
        // Pure grouping/assembly-only nodes without a machining process are excluded.
        const manufacturableNodes = allNodes.filter((n) => {
          const p = db.parts.find((x) => x.id === n.partId);
          if (!p) return false;
          if (n.children.length === 0) return true;
          return p.processes.some(
            (pr) =>
              pr.steps.length > 0 &&
              db.machines.some((m) => m.processStageId === pr.processStageId)
          );
        });

        const leafFallback = allNodes.filter((n) => n.children.length === 0);
        const finalNodes =
          manufacturableNodes.length > 0
            ? manufacturableNodes
            : leafFallback.length > 0
              ? leafFallback
              : [entry.rootNode];

        for (const node of finalNodes) {
          const part = db.parts.find((p) => p.id === node.partId);
          if (!part) continue;
          assignedPartIds.add(part.id);

          const primaryProc =
            part.processes.find((pr) => pr.processStageId === part.primaryProcessStageId) ||
            part.processes[0];
          const firstStep = primaryProc?.steps[0];
          const opGroup = firstStep
            ? db.operationGroups.find(
                (og) => og.isActive && og.processStepIds.includes(firstStep.id)
              )
            : undefined;
          const mold = opGroup ? db.molds.find((m) => m.id === opGroup.moldId) : undefined;

          const hasCompleteTimingData = Boolean(
            firstStep && opGroup && mold && opGroup.cycleTimeSec > 0
          );

          let setupMin = 0;
          let teardownMin = 0;
          let machiningMin = 0;
          let status: ScheduleTask['status'] = 'Chờ phân bổ';
          let note: string | undefined =
            'Chưa đủ dữ liệu bước gia công, khuôn và chu kỳ — Chờ phân bổ';

          if (hasCompleteTimingData && opGroup && mold) {
            setupMin = mold.setupMinutes;
            teardownMin = mold.teardownMinutes;
            const outputPerCycle =
              opGroup.cavityOutputs?.[firstStep!.id] ||
              (opGroup.groupType === 2 ? 4 : opGroup.groupType === 1 ? 2 : 1);
            const cyclesNeeded = Math.ceil(node.orderQuantity / Math.max(1, outputPerCycle));
            machiningMin = Math.max(5, Math.round((cyclesNeeded * opGroup.cycleTimeSec) / 60));
            status = 'Chưa thực hiện';
            note = undefined;
          }

          const totalDuration = setupMin + machiningMin + teardownMin;
          const combinedTasks = [...existingTasks, ...newTasks];
          const picked = pickCompatibleMachine(
            part,
            mold?.tonnageRequired || 0,
            Math.max(15, totalDuration),
            combinedTasks
          );

          const chosenMachineId = picked?.machineId || db.machines[0]?.id || '';
          const slotEpoch = picked
            ? picked.slotEpoch
            : findNextFreeSlot(
                chosenMachineId,
                startEpochBase,
                Math.max(15, totalDuration),
                combinedTasks
              );

          const taskId = `sch_${Date.now()}_${taskSeq}`;
          const planCode = `KH-2612-${String(taskSeq).padStart(3, '0')}`;
          taskSeq += 1;

          const resolvedStageId = primaryProc?.processStageId || part.primaryProcessStageId;
          const resolvedStageName = primaryProc?.processStageName || node.processStageName || 'Chưa xác định';

          newTasks.push({
            id: taskId,
            planCode,
            machineId: chosenMachineId,
            partId: part.id,
            partCode: part.partCode,
            partName: part.partName,
            processStageId: resolvedStageId,
            processStageName: resolvedStageName,
            stepId: firstStep?.id || '',
            stepName: firstStep
              ? `Bước ${firstStep.stepNo}: ${firstStep.stepName}`
              : 'Chưa khai báo bước gia công',
            moldId: mold?.id || null,
            moldCode: mold ? mold.moldCode : 'Chưa gắn khuôn',
            operationGroupId: opGroup?.id,
            groupType: opGroup?.groupType ?? 0,
            quantity: node.orderQuantity,
            startTime: fromEpochMinutes(slotEpoch),
            setupMinutes: setupMin,
            machiningMinutes: machiningMin,
            teardownMinutes: teardownMin,
            status,
            note,
          });

          const assignmentCode = `GV-2612-${String(assignSeq).padStart(3, '0')}`;
          assignSeq += 1;

          newAssignments.push({
            id: `gv_${Date.now()}_${assignSeq}`,
            assignmentCode,
            batchId,
            batchCode,
            productionOrderId: selectedOrder?.id,
            productionOrderCode: selectedOrder?.orderCode,
            assignmentType: entry.assignmentType,
            sourceAssemblyPartId:
              entry.assignmentType === 'assembly' ? entry.rootNode.partId : undefined,
            sourceAssemblyCode:
              entry.assignmentType === 'assembly' ? entry.rootNode.partCode : undefined,
            sourceAssemblyName:
              entry.assignmentType === 'assembly' ? entry.rootNode.partName : undefined,
            partId: node.partId,
            partCode: node.partCode,
            partName: node.partName,
            processStageId: resolvedStageId,
            processStageName: resolvedStageName,
            materialCode: node.materialCode,
            materialName: node.materialName,
            dimensions: node.dimensions,
            quantity: node.quantity,
            quantityPerSet: node.quantityPerSet,
            orderQuantity: node.orderQuantity,
            machineId: chosenMachineId,
            assignedDate,
            status,
            linkedTaskIds: [taskId],
          });
        }
      }

      pushScheduleSnapshot(db.scheduleTasks);
      setDb((prev) => ({
        ...prev,
        jobAssignments: [...newAssignments, ...prev.jobAssignments],
        scheduleTasks: [...prev.scheduleTasks, ...newTasks],
        parts: prev.parts.map((p) =>
          assignedPartIds.has(p.id) ? { ...p, assignmentStatus: 'Đã giao việc' } : p
        ),
      }));

      return {
        createdAssignments: newAssignments.length,
        createdTasks: newTasks.length,
        firstTaskStart: newTasks[0]?.startTime || `${assignedDate}T07:30`,
      };
    },
    [
      db.scheduleTasks,
      db.jobAssignments,
      db.machines,
      db.parts,
      db.operationGroups,
      db.molds,
      db.productionOrders,
    ]
  );

  const deleteJobAssignment = useCallback(
    (assignmentId: string) => {
      const target = db.jobAssignments.find((j) => j.id === assignmentId);
      if (!target) return { ok: false, error: 'Không tìm thấy công việc giao.' };

      const linkedTasks = db.scheduleTasks.filter((t) => target.linkedTaskIds.includes(t.id));
      if (linkedTasks.some((t) => t.status === 'Đang thực hiện' || t.status === 'Đã hoàn thành')) {
        return {
          ok: false,
          error: 'Không thể xóa công việc đã có kế hoạch đang thực hiện hoặc đã hoàn thành.',
        };
      }
      if (linkedTasks.some((t) => t.isMerged)) {
        return {
          ok: false,
          error: 'Kế hoạch đã được gộp trên Lịch phân bổ, không thể xóa trực tiếp tại đây.',
        };
      }

      const linkedSet = new Set(target.linkedTaskIds);
      pushScheduleSnapshot(db.scheduleTasks);
      setDb((prev) => ({
        ...prev,
        jobAssignments: prev.jobAssignments.filter((j) => j.id !== assignmentId),
        scheduleTasks: prev.scheduleTasks.filter((t) => !linkedSet.has(t.id)),
      }));
      return { ok: true };
    },
    [db.jobAssignments, db.scheduleTasks]
  );

  const updateScheduleTask = useCallback(
    (
      taskId: string,
      updates: { machineId: string; startTime: string; setupMinutes: number; teardownMinutes: number }
    ) => {
      const target = db.scheduleTasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, error: 'Không tìm thấy kế hoạch.' };
      if (target.status !== 'Chưa thực hiện') {
        return {
          ok: false,
          error: `Kế hoạch đang ở trạng thái "${target.status}", không cho phép điều chỉnh lịch.`,
        };
      }

      const startEpoch = toEpochMinutes(updates.startTime);
      const endEpoch = startEpoch + updates.setupMinutes + target.machiningMinutes + updates.teardownMinutes;
      const conflict = hasMachineOverlap(
        updates.machineId,
        startEpoch,
        endEpoch,
        db.scheduleTasks,
        taskId
      );
      if (conflict) {
        return {
          ok: false,
          error: `Trùng thời gian với kế hoạch ${conflict.planCode} (${conflict.partCode}) trên máy đã chọn.`,
        };
      }

      pushScheduleSnapshot(db.scheduleTasks);
      setDb((prev) => ({
        ...prev,
        scheduleTasks: prev.scheduleTasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                machineId: updates.machineId,
                startTime: updates.startTime,
                setupMinutes: updates.setupMinutes,
                teardownMinutes: updates.teardownMinutes,
              }
            : t
        ),
      }));
      return { ok: true };
    },
    [db.scheduleTasks]
  );

  const deleteScheduleTask = useCallback(
    (taskId: string) => {
      const target = db.scheduleTasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, error: 'Không tìm thấy kế hoạch.' };
      if (target.status !== 'Chưa thực hiện') {
        return { ok: false, error: `Không thể xóa kế hoạch "${target.status}".` };
      }
      pushScheduleSnapshot(db.scheduleTasks);
      setDb((prev) => ({
        ...prev,
        scheduleTasks: prev.scheduleTasks.filter((t) => t.id !== taskId),
      }));
      return { ok: true };
    },
    [db.scheduleTasks]
  );

  const mergeScheduleTasks = useCallback(
    (taskIds: string[], targetMachineId?: string) => {
      const selected = db.scheduleTasks.filter((t) => taskIds.includes(t.id));
      if (selected.length < 2) {
        return { ok: false, error: 'Cần chọn ít nhất 2 kế hoạch để gộp.' };
      }
      const { mergedTask } = buildMergedTask(selected, targetMachineId, db.scheduleTasks);
      const idSet = new Set(taskIds);

      pushScheduleSnapshot(db.scheduleTasks);
      setDb((prev) => ({
        ...prev,
        scheduleTasks: [...prev.scheduleTasks.filter((t) => !idSet.has(t.id)), mergedTask],
        jobAssignments: prev.jobAssignments.map((ja) => {
          const hasAny = ja.linkedTaskIds.some((tid) => idSet.has(tid));
          if (!hasAny) return ja;
          const nextLinked = ja.linkedTaskIds.filter((tid) => !idSet.has(tid));
          nextLinked.push(mergedTask.id);
          return { ...ja, linkedTaskIds: nextLinked };
        }),
      }));
      return { ok: true };
    },
    [db.scheduleTasks]
  );

  const applyOptimizationTasks = useCallback(
    (newTasks: ScheduleTask[], description: string) => {
      pushScheduleSnapshot(db.scheduleTasks);
      setDb((prev) => ({
        ...prev,
        scheduleTasks: newTasks,
      }));
      showToast('success', 'Đã áp dụng phương án tối ưu gia công', description);
    },
    [db.scheduleTasks, showToast]
  );

  // Master Data CRUD
  const saveMachine = useCallback(
    (item: Machine, isNew: boolean) => {
      if (db.machines.some((m) => m.machineCode.toLowerCase() === item.machineCode.toLowerCase() && m.id !== item.id)) {
        return { ok: false, error: `Mã máy "${item.machineCode}" đã tồn tại.` };
      }
      setDb((prev) => ({
        ...prev,
        machines: isNew ? [item, ...prev.machines] : prev.machines.map((m) => (m.id === item.id ? item : m)),
      }));
      return { ok: true };
    },
    [db.machines]
  );

  const deleteMachine = useCallback(
    (id: string) => {
      if (db.scheduleTasks.some((t) => t.machineId === id)) {
        return { ok: false, error: 'Không thể xóa máy đang có kế hoạch phân bổ.' };
      }
      setDb((prev) => ({ ...prev, machines: prev.machines.filter((m) => m.id !== id) }));
      return { ok: true };
    },
    [db.scheduleTasks]
  );

  const saveMold = useCallback(
    (item: Mold, isNew: boolean) => {
      if (db.molds.some((m) => m.moldCode.toLowerCase() === item.moldCode.toLowerCase() && m.id !== item.id)) {
        return { ok: false, error: `Mã khuôn "${item.moldCode}" đã tồn tại.` };
      }
      setDb((prev) => ({
        ...prev,
        molds: isNew ? [item, ...prev.molds] : prev.molds.map((m) => (m.id === item.id ? item : m)),
      }));
      return { ok: true };
    },
    [db.molds]
  );

  const deleteMold = useCallback(
    (id: string) => {
      if (db.operationGroups.some((og) => og.moldId === id)) {
        return { ok: false, error: 'Không thể xóa khuôn đang gắn trong Nhóm gia công.' };
      }
      setDb((prev) => ({ ...prev, molds: prev.molds.filter((m) => m.id !== id) }));
      return { ok: true };
    },
    [db.operationGroups]
  );

  const savePart = useCallback(
    (item: ProductionPart, isNew: boolean) => {
      if (db.parts.some((p) => p.partCode.toLowerCase() === item.partCode.toLowerCase() && p.id !== item.id)) {
        return { ok: false, error: `Mã chi tiết "${item.partCode}" đã tồn tại.` };
      }
      setDb((prev) => ({
        ...prev,
        parts: isNew ? [item, ...prev.parts] : prev.parts.map((p) => (p.id === item.id ? item : p)),
      }));
      return { ok: true };
    },
    [db.parts]
  );

  const deletePart = useCallback(
    (id: string) => {
      if (db.parts.some((p) => p.bomItems.some((b) => b.childPartId === id))) {
        return { ok: false, error: 'Không thể xóa chi tiết đang nằm trong cấu trúc BOM của cụm khác.' };
      }
      if (db.scheduleTasks.some((t) => t.partId === id)) {
        return { ok: false, error: 'Không thể xóa chi tiết đang có kế hoạch trên Lịch phân bổ.' };
      }
      setDb((prev) => ({ ...prev, parts: prev.parts.filter((p) => p.id !== id) }));
      return { ok: true };
    },
    [db.parts, db.scheduleTasks]
  );

  const saveProcessStage = useCallback(
    (item: ProcessStage, isNew: boolean) => {
      if (db.processStages.some((c) => c.code.toLowerCase() === item.code.toLowerCase() && c.id !== item.id)) {
        return { ok: false, error: `Mã công đoạn "${item.code}" đã tồn tại.` };
      }
      setDb((prev) => ({
        ...prev,
        processStages: isNew
          ? [item, ...prev.processStages]
          : prev.processStages.map((c) => (c.id === item.id ? item : c)),
      }));
      return { ok: true };
    },
    [db.processStages]
  );

  const deleteProcessStage = useCallback(
    (id: string) => {
      if (db.machines.some((m) => m.processStageId === id) || db.parts.some((p) => p.primaryProcessStageId === id)) {
        return { ok: false, error: 'Không thể xóa công đoạn đang được máy hoặc chi tiết sử dụng.' };
      }
      setDb((prev) => ({ ...prev, processStages: prev.processStages.filter((c) => c.id !== id) }));
      return { ok: true };
    },
    [db.machines, db.parts]
  );

  const saveOperationGroup = useCallback(
    (item: MoldOperationGroup, isNew: boolean) => {
      if (!item.name.trim()) return { ok: false, error: 'Vui lòng nhập tên nhóm gia công.' };
      if (!item.moldId) return { ok: false, error: 'Vui lòng chọn khuôn.' };
      if (item.processStepIds.length === 0) {
        return { ok: false, error: 'Vui lòng chọn ít nhất một bước gia công.' };
      }
      if (item.groupType === 0 && item.processStepIds.length !== 1) {
        return { ok: false, error: 'Nhóm một bước gia công (groupType = 0) chỉ được chọn đúng 1 bước.' };
      }
      if (item.groupType === 1 && item.processStepIds.length !== 2) {
        return { ok: false, error: 'Nhóm hai lòng (groupType = 1) cần chọn đúng 2 bước gia công.' };
      }
      setDb((prev) => ({
        ...prev,
        operationGroups: isNew
          ? [item, ...prev.operationGroups]
          : prev.operationGroups.map((g) => (g.id === item.id ? item : g)),
      }));
      return { ok: true };
    },
    []
  );

  const deleteOperationGroup = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      operationGroups: prev.operationGroups.filter((g) => g.id !== id),
    }));
    return { ok: true };
  }, []);

  const saveStorage = useCallback(
    (item: Storage, isNew: boolean) => {
      if (
        db.storages.some(
          (s) => s.code.toLowerCase() === item.code.trim().toLowerCase() && s.id !== item.id
        )
      ) {
        return { ok: false, error: `Mã kho "${item.code.trim()}" đã tồn tại.` };
      }
      const normalized: Storage = {
        ...item,
        code: item.code.trim(),
        name: item.name.trim(),
        description: item.description?.trim() || '',
      };
      setDb((prev) => ({
        ...prev,
        storages: isNew
          ? [normalized, ...prev.storages]
          : prev.storages.map((s) => (s.id === normalized.id ? normalized : s)),
      }));
      return { ok: true };
    },
    [db.storages]
  );

  const deleteStorage = useCallback(
    (id: string) => {
      if (db.storageLocations.some((l) => l.storageId === id)) {
        return { ok: false, error: 'Không thể xóa kho đang có kệ lưu trữ.' };
      }
      setDb((prev) => ({
        ...prev,
        storages: prev.storages.filter((s) => s.id !== id),
      }));
      return { ok: true };
    },
    [db.storageLocations]
  );

  const saveStorageLocation = useCallback(
    (item: StorageLocation, isNew: boolean) => {
      if (
        db.storageLocations.some(
          (l) =>
            l.storageId === item.storageId &&
            l.code.toLowerCase() === item.code.trim().toLowerCase() &&
            l.id !== item.id
        )
      ) {
        return { ok: false, error: `Mã kệ "${item.code.trim()}" đã tồn tại trong kho này.` };
      }
      const normalized: StorageLocation = {
        ...item,
        code: item.code.trim(),
        name: item.name.trim(),
        description: item.description?.trim() || '',
      };
      setDb((prev) => ({
        ...prev,
        storageLocations: isNew
          ? [normalized, ...prev.storageLocations]
          : prev.storageLocations.map((l) => (l.id === normalized.id ? normalized : l)),
      }));
      return { ok: true };
    },
    [db.storageLocations]
  );

  const deleteStorageLocation = useCallback(
    (id: string) => {
      if (db.floors.some((f) => f.storageLocationId === id)) {
        return { ok: false, error: 'Không thể xóa kệ đang có tầng lưu trữ.' };
      }
      setDb((prev) => ({
        ...prev,
        storageLocations: prev.storageLocations.filter((l) => l.id !== id),
      }));
      return { ok: true };
    },
    [db.floors]
  );

  const saveFloor = useCallback(
    (item: Floor, isNew: boolean) => {
      if (
        db.floors.some(
          (f) =>
            f.storageLocationId === item.storageLocationId &&
            f.code.toLowerCase() === item.code.trim().toLowerCase() &&
            f.id !== item.id
        )
      ) {
        return { ok: false, error: `Mã tầng "${item.code.trim()}" đã tồn tại trong kệ này.` };
      }
      const normalized: Floor = {
        ...item,
        code: item.code.trim(),
        name: item.name.trim(),
        description: item.description?.trim() || '',
      };
      setDb((prev) => ({
        ...prev,
        floors: isNew
          ? [normalized, ...prev.floors]
          : prev.floors.map((f) => (f.id === normalized.id ? normalized : f)),
      }));
      return { ok: true };
    },
    [db.floors]
  );

  const deleteFloor = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      floors: prev.floors.filter((f) => f.id !== id),
    }));
    return { ok: true };
  }, []);

  return (
    <QtsxContext.Provider
      value={{
        db,
        activeMenu,
        setActiveMenu,
        selectedScheduleDate,
        setSelectedScheduleDate,
        toasts,
        showToast,
        dismissToast,
        confirmDialog,
        requestConfirm,
        closeConfirm,
        resetSimulation,
        canUndoSchedule: scheduleHistory.length > 0,
        undoSchedule,
        updatePartOrderQuantity,
        assignJobsToMachine,
        createJobAssignments,
        deleteJobAssignment,
        updateScheduleTask,
        deleteScheduleTask,
        mergeScheduleTasks,
        applyOptimizationTasks,
        saveMachine,
        deleteMachine,
        saveMold,
        deleteMold,
        savePart,
        deletePart,
        saveProcessStage,
        deleteProcessStage,
        saveOperationGroup,
        deleteOperationGroup,
        saveStorage,
        deleteStorage,
        saveStorageLocation,
        deleteStorageLocation,
        saveFloor,
        deleteFloor,
      }}
    >
      {children}
    </QtsxContext.Provider>
  );
};

export function useQtsx(): QtsxContextValue {
  const ctx = useContext(QtsxContext);
  if (!ctx) throw new Error('useQtsx must be used within QtsxProvider');
  return ctx;
}
