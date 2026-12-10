import React, { useState, useMemo, useEffect } from 'react';
import { Check, ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { FlattenedTreeRow, ProductionPart } from '../../types/qtsx';
import { useQtsx } from '../../context/QtsxContext';
import { TODAY_STR } from '../../utils/scheduleHelpers';

interface JobAssignmentModalProps {
  open: boolean;
  onClose: () => void;
}

interface AssignmentNode {
  uid: string;
  part: ProductionPart;
  level: number;
  bomFactor: number; // quantityPerSet relative to direct parent (1 for root)
  quantityPerSet: number; // cumulative SL/bộ
  orderQuantity: number; // SL/đơn hàng
  children: AssignmentNode[];
}

interface FlattenedAssignmentItem {
  node: AssignmentNode;
  stt: string;
  rootUid: string;
  totalPartQuantity: number;
}

let uidSeq = 1;
function nextUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}_${Date.now()}_${uidSeq}`;
}

function buildAssignmentNode(
  part: ProductionPart,
  allParts: ProductionPart[],
  level: number,
  bomFactor: number,
  parentCumulativePerSet: number,
  rootOrderQuantity: number,
  visited: Set<string>
): AssignmentNode {
  const cumulativePerSet = level === 0 ? 1 : parentCumulativePerSet * bomFactor;
  const nextVisited = new Set(visited);
  nextVisited.add(part.id);

  const children: AssignmentNode[] = [];
  if (part.bomItems.length > 0) {
    part.bomItems.forEach((bom) => {
      if (nextVisited.has(bom.childPartId)) return;
      const childPart = allParts.find((p) => p.id === bom.childPartId);
      if (!childPart) return;
      children.push(
        buildAssignmentNode(
          childPart,
          allParts,
          level + 1,
          bom.quantityPerSet,
          cumulativePerSet,
          rootOrderQuantity,
          nextVisited
        )
      );
    });
  }

  return {
    uid: nextUid(`node_${part.id}`),
    part,
    level,
    bomFactor,
    quantityPerSet: cumulativePerSet,
    orderQuantity: rootOrderQuantity,
    children,
  };
}

function recalculateSubtreePerSet(node: AssignmentNode, newPerSet: number): AssignmentNode {
  return {
    ...node,
    quantityPerSet: newPerSet,
    children: node.children.map((ch) =>
      recalculateSubtreePerSet(ch, newPerSet * ch.bomFactor)
    ),
  };
}

function recalculateSubtreeOrderQty(node: AssignmentNode, newOrderQty: number): AssignmentNode {
  return {
    ...node,
    orderQuantity: newOrderQty,
    children: node.children.map((ch) => recalculateSubtreeOrderQty(ch, newOrderQty)),
  };
}

function updateNodeInTree(
  nodes: AssignmentNode[],
  targetUid: string,
  updater: (node: AssignmentNode) => AssignmentNode
): AssignmentNode[] {
  return nodes.map((n) => {
    if (n.uid === targetUid) {
      return updater(n);
    }
    if (n.children.length > 0) {
      return { ...n, children: updateNodeInTree(n.children, targetUid, updater) };
    }
    return n;
  });
}

function removeNodeFromTree(nodes: AssignmentNode[], targetUid: string): AssignmentNode[] {
  return nodes
    .filter((n) => n.uid !== targetUid)
    .map((n) =>
      n.children.length > 0 ? { ...n, children: removeNodeFromTree(n.children, targetUid) } : n
    );
}

function flattenAssignmentTrees(trees: AssignmentNode[]): FlattenedAssignmentItem[] {
  const result: FlattenedAssignmentItem[] = [];

  const walk = (node: AssignmentNode, sttPrefix: string, rootUid: string) => {
    result.push({
      node,
      stt: sttPrefix,
      rootUid,
      totalPartQuantity: node.quantityPerSet * node.orderQuantity,
    });
    node.children.forEach((ch, idx) => {
      walk(ch, `${sttPrefix}.${idx + 1}`, rootUid);
    });
  };

  trees.forEach((root, idx) => {
    walk(root, String(idx + 1), root.uid);
  });

  return result;
}

export const JobAssignmentModal: React.FC<JobAssignmentModalProps> = ({ open, onClose }) => {
  const { db, assignJobsToMachine, setSelectedScheduleDate, showToast } = useQtsx();

  // Area 1: Part Picker state
  const [pickerExpanded, setPickerExpanded] = useState(true);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerStageFilter, setPickerStageFilter] = useState('all');
  const [pickerTypeFilter, setPickerTypeFilter] = useState<'all' | 'part' | 'assembly'>('all');
  const [pickerPage, setPickerPage] = useState(1);
  const [pickerPageSize, setPickerPageSize] = useState(10);
  const [pickedPartIds, setPickedPartIds] = useState<Set<string>>(new Set());

  // Area 2: Added Assignment Trees
  const [assignmentTrees, setAssignmentTrees] = useState<AssignmentNode[]>([]);

  // Area 3: Single Machine & Assignment Date
  const [selectedMachineId, setSelectedMachineId] = useState('');
  const [machineQuery, setMachineQuery] = useState('');
  const [machineDropdownOpen, setMachineDropdownOpen] = useState(false);
  const [targetDate, setTargetDate] = useState(TODAY_STR);

  const stageMap = useMemo(() => {
    const m = new Map<string, string>();
    db.processStages.forEach((s) => m.set(s.id, s.name));
    return m;
  }, [db.processStages]);

  // Reset modal cleanly on open
  useEffect(() => {
    if (!open) return;
    setPickerExpanded(true);
    setPickerSearch('');
    setPickerStageFilter('all');
    setPickerTypeFilter('all');
    setPickerPage(1);
    setPickerPageSize(10);
    setPickedPartIds(new Set());
    setAssignmentTrees([]);
    setSelectedMachineId('');
    setMachineQuery('');
    setMachineDropdownOpen(false);
    setTargetDate(TODAY_STR);
  }, [open]);

  // Parts already added at root level in Area 2 must NOT appear in Area 1 picker
  const addedRootPartIds = useMemo(
    () => new Set(assignmentTrees.map((n) => n.part.id)),
    [assignmentTrees]
  );

  // Filtered candidate parts for Area 1
  const filteredPickerParts = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return db.parts.filter((p) => {
      if (addedRootPartIds.has(p.id)) return false;
      if (q && !p.partCode.toLowerCase().includes(q) && !p.partName.toLowerCase().includes(q)) {
        return false;
      }
      if (pickerStageFilter !== 'all' && p.primaryProcessStageId !== pickerStageFilter) {
        return false;
      }
      const isAsm = p.bomItems.length > 0;
      if (pickerTypeFilter === 'part' && isAsm) return false;
      if (pickerTypeFilter === 'assembly' && !isAsm) return false;
      return true;
    });
  }, [db.parts, addedRootPartIds, pickerSearch, pickerStageFilter, pickerTypeFilter]);

  useEffect(() => {
    setPickerPage(1);
  }, [pickerSearch, pickerStageFilter, pickerTypeFilter, pickerPageSize]);

  const pickerTotalPages = Math.max(1, Math.ceil(filteredPickerParts.length / pickerPageSize));
  const safePickerPage = Math.min(pickerPage, pickerTotalPages);
  const pagedPickerParts = useMemo(() => {
    const start = (safePickerPage - 1) * pickerPageSize;
    return filteredPickerParts.slice(start, start + pickerPageSize);
  }, [filteredPickerParts, safePickerPage, pickerPageSize]);

  const allCurrentPageChecked =
    pagedPickerParts.length > 0 && pagedPickerParts.every((p) => pickedPartIds.has(p.id));

  const togglePickPart = (partId: string) => {
    setPickedPartIds((prev) => {
      const next = new Set(prev);
      if (next.has(partId)) next.delete(partId);
      else next.add(partId);
      return next;
    });
  };

  const togglePickAllCurrentPage = () => {
    setPickedPartIds((prev) => {
      const next = new Set(prev);
      if (allCurrentPageChecked) {
        pagedPickerParts.forEach((p) => next.delete(p.id));
      } else {
        pagedPickerParts.forEach((p) => next.add(p.id));
      }
      return next;
    });
  };

  const handleAddSelectedParts = () => {
    if (pickedPartIds.size === 0) return;

    const newTrees: AssignmentNode[] = [];
    db.parts.forEach((p) => {
      if (!pickedPartIds.has(p.id) || addedRootPartIds.has(p.id)) return;
      const defaultOrder = p.orderQuantity > 0 ? p.orderQuantity : 100;
      newTrees.push(
        buildAssignmentNode(p, db.parts, 0, 1, 1, defaultOrder, new Set())
      );
    });

    setAssignmentTrees((prev) => [...prev, ...newTrees]);
    setPickedPartIds(new Set());
    setPickerExpanded(false);
  };

  // Flattened rows for Area 2 Tree Table
  const flattenedRows = useMemo(
    () => flattenAssignmentTrees(assignmentTrees),
    [assignmentTrees]
  );

  // Quantity handlers
  const handleChangePerSet = (uid: string, rawVal: string) => {
    const val = rawVal === '' ? 0 : Math.max(0, Number(rawVal));
    if (Number.isNaN(val)) return;
    setAssignmentTrees((prev) =>
      updateNodeInTree(prev, uid, (node) => recalculateSubtreePerSet(node, val))
    );
  };

  const handleChangeOrderQty = (uid: string, rawVal: string) => {
    const val = rawVal === '' ? 0 : Math.max(0, Math.round(Number(rawVal)));
    if (Number.isNaN(val)) return;
    setAssignmentTrees((prev) =>
      updateNodeInTree(prev, uid, (node) => recalculateSubtreeOrderQty(node, val))
    );
  };

  const handleRemoveRow = (uid: string) => {
    setAssignmentTrees((prev) => removeNodeFromTree(prev, uid));
  };

  // Validate quantities
  const allQuantitiesValid = useMemo(() => {
    if (flattenedRows.length === 0) return false;
    return flattenedRows.every(
      (item) => item.node.quantityPerSet > 0 && item.node.orderQuantity > 0
    );
  }, [flattenedRows]);

  // Machine compatibility check
  const evaluateMachineCompatibility = useMemo(() => {
    return (machineId: string): { compatible: boolean; reason?: string } => {
      if (!machineId) {
        return { compatible: false, reason: 'Chưa chọn máy thực hiện.' };
      }
      const machine = db.machines.find((m) => m.id === machineId);
      if (!machine) {
        return { compatible: false, reason: 'Không tìm thấy thông tin máy.' };
      }
      if (machine.status === 'Bảo trì') {
        return {
          compatible: false,
          reason: `Máy ${machine.machineCode} (${machine.machineName}) đang ở trạng thái Bảo trì.`,
        };
      }
      if (flattenedRows.length === 0) {
        return { compatible: true };
      }

      // Check leaf/independent parts (and assembly if it has no children) against machine stage & tonnage
      const itemsToCheck = flattenedRows.filter((item) => item.node.children.length === 0);
      const effectiveItems = itemsToCheck.length > 0 ? itemsToCheck : flattenedRows;

      const stageName = stageMap.get(machine.processStageId) || '';
      for (const item of effectiveItems) {
        const part = item.node.part;
        const partSupportsStage =
          part.primaryProcessStageId === machine.processStageId ||
          part.processes.some((pg) => pg.processStageId === machine.processStageId);

        if (!partSupportsStage) {
          const partStages =
            part.processes.length > 0
              ? part.processes.map((pg) => pg.processStageName).join(', ')
              : stageMap.get(part.primaryProcessStageId) || 'Chưa xác định';
          return {
            compatible: false,
            reason: `Chi tiết ${part.partCode} (${partStages}) không tương thích với công đoạn "${stageName}" của máy ${machine.machineCode}.`,
          };
        }

        // Check mold required tonnage on matching process step if linked
        const matchingGroup =
          part.processes.find((pg) => pg.processStageId === machine.processStageId) ||
          part.processes[0];
        const stepId = matchingGroup?.steps[0]?.id;
        if (stepId) {
          const opGroup = db.operationGroups.find(
            (og) => og.isActive && og.processStepIds.includes(stepId)
          );
          const mold = opGroup ? db.molds.find((m) => m.id === opGroup.moldId) : undefined;
          if (mold && mold.tonnageRequired > 0 && machine.tonnage > 0 && machine.tonnage < mold.tonnageRequired) {
            return {
              compatible: false,
              reason: `Khuôn ${mold.moldCode} cho ${part.partCode} yêu cầu lực dập ${mold.tonnageRequired}T, vượt quá công suất máy ${machine.machineCode} (${machine.tonnage}T).`,
            };
          }
        }
      }

      return { compatible: true };
    };
  }, [db.machines, db.operationGroups, db.molds, flattenedRows, stageMap]);

  const selectedMachine = db.machines.find((m) => m.id === selectedMachineId);
  const machineCheck = useMemo(
    () => evaluateMachineCompatibility(selectedMachineId),
    [evaluateMachineCompatibility, selectedMachineId]
  );

  const filteredMachines = useMemo(() => {
    const q = machineQuery.trim().toLowerCase();
    if (!q) return db.machines;
    return db.machines.filter((m) => {
      const label = `${m.machineCode} – ${m.machineName}`.toLowerCase();
      return (
        label.includes(q) ||
        m.machineCode.toLowerCase().includes(q) ||
        m.machineName.toLowerCase().includes(q) ||
        (stageMap.get(m.processStageId) || '').toLowerCase().includes(q)
      );
    });
  }, [db.machines, machineQuery, stageMap]);

  const canConfirm =
    flattenedRows.length > 0 &&
    Boolean(selectedMachineId) &&
    Boolean(targetDate) &&
    allQuantitiesValid &&
    machineCheck.compatible;

  const handleConfirm = () => {
    if (!canConfirm) return;

    const scopeRows: FlattenedTreeRow[] = flattenedRows.map((item) => ({
      rowKey: item.node.uid,
      part: item.node.part,
      level: item.node.level,
      parentRowKey: null,
      rootPartId: item.rootUid,
      isAssembly: item.node.children.length > 0,
      hasChildren: item.node.children.length > 0,
      quantityPerSet: item.node.quantityPerSet,
      orderQuantity: item.node.orderQuantity,
      totalPartQuantity: item.totalPartQuantity,
    }));

    const res = assignJobsToMachine(scopeRows, selectedMachineId, targetDate, '07:30');
    setSelectedScheduleDate(targetDate);
    onClose();
    showToast(
      'success',
      `Đã giao ${res.createdCount} kế hoạch lên máy ${selectedMachine?.machineCode || ''}`,
      `Dữ liệu đã được đồng bộ sang Lịch phân bổ ngày ${targetDate.split('-').reverse().join('/')}.`
    );
  };

  const totalPartsQtySum = flattenedRows.reduce((acc, r) => acc + r.totalPartQuantity, 0);
  const fmtDim = (p: ProductionPart) =>
    `${p.partLength || 0} × ${p.partWidth || 0} × ${p.partThickness || 0}`;

  return (
    <ModalShell
      open={open}
      title="Giao việc"
      subtitle="Chọn chi tiết hoặc cụm chi tiết, khai báo số lượng và phân bổ lên máy thực hiện"
      onClose={onClose}
      size="xl"
      onSave={handleConfirm}
      saveDisabled={!canConfirm}
      saveLabel="Xác nhận giao việc"
      cancelLabel="Hủy"
      footerExtra={
        <span>
          Tổng số chi tiết đã thêm:{' '}
          <strong className="text-[#1B3A6B] tabular-nums">{flattenedRows.length}</strong> dòng
          {flattenedRows.length > 0 && (
            <>
              {' '}
              • Tổng SL gia công:{' '}
              <strong className="text-[#3265B4] tabular-nums">
                {totalPartsQtySum.toLocaleString('vi-VN')}
              </strong>
            </>
          )}
        </span>
      }
    >
      <div className="space-y-4">
        {/* ==================== KHU VỰC 1: CHỌN CHI TIẾT ==================== */}
        <div className="border border-[#C8DDF3] rounded-md overflow-hidden bg-[#F8FAFD]">
          <div
            onClick={() => setPickerExpanded((e) => !e)}
            className="px-4 py-2.5 bg-[#E6F0FA] border-b border-[#C8DDF3] flex items-center justify-between gap-3 cursor-pointer select-none"
          >
            <div className="flex items-center gap-2">
              {pickerExpanded ? (
                <ChevronDown className="w-4 h-4 text-[#1B3A6B]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#1B3A6B]" />
              )}
              <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">
                Chọn chi tiết từ danh mục
              </h3>
              <span className="text-[12px] text-slate-600 tabular-nums">
                ({filteredPickerParts.length} chi tiết khả dụng
                {pickedPartIds.size > 0 ? ` • Đang chọn ${pickedPartIds.size}` : ''})
              </span>
            </div>
            <span className="text-[12px] font-medium text-[#3265B4]">
              {pickerExpanded ? 'Thu gọn' : 'Mở rộng để chọn thêm'}
            </span>
          </div>

          {pickerExpanded && (
            <div className="p-3.5 space-y-3 bg-white">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Tìm theo mã hoặc tên chi tiết..."
                    className="erp-input !w-[260px]"
                  />

                  <select
                    value={pickerStageFilter}
                    onChange={(e) => setPickerStageFilter(e.target.value)}
                    className="erp-select !w-[175px]"
                    aria-label="Lọc công đoạn"
                  >
                    <option value="all">Tất cả công đoạn</option>
                    {db.processStages.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={pickerTypeFilter}
                    onChange={(e) =>
                      setPickerTypeFilter(e.target.value as 'all' | 'part' | 'assembly')
                    }
                    className="erp-select !w-[165px]"
                    aria-label="Lọc phân loại"
                  >
                    <option value="all">Phân loại: Tất cả</option>
                    <option value="part">Chi tiết</option>
                    <option value="assembly">Cụm chi tiết</option>
                  </select>
                </div>

                <div className="text-[12.5px] text-slate-600 tabular-nums">
                  Tổng số chi tiết đang được chọn:{' '}
                  <strong className="text-[#3265B4]">{pickedPartIds.size}</strong>
                </div>
              </div>

              {/* 10-Column Picker Table */}
              <div className="border border-slate-200 rounded overflow-auto max-h-[250px]">
                <table className="w-full border-collapse text-[12.5px]">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-[#3265B4] text-white text-left">
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[42px]">
                        <input
                          type="checkbox"
                          checked={allCurrentPageChecked}
                          onChange={togglePickAllCurrentPage}
                          className="w-3.5 h-3.5 accent-white cursor-pointer"
                          aria-label="Chọn tất cả dòng trên trang hiện tại"
                        />
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[54px]">
                        STT
                      </th>
                      <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                        Mã chi tiết
                      </th>
                      <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                        Tên chi tiết
                      </th>
                      <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                        Công đoạn
                      </th>
                      <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                        Vật liệu
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                        Chiều dài (mm)
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                        Chiều rộng (mm)
                      </th>
                      <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                        Chiều dày (mm)
                      </th>
                      <th className="px-2.5 py-2 border-b border-[#275193] text-right whitespace-nowrap">
                        Khối lượng/CT (kg)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedPickerParts.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                          Không có chi tiết khả dụng phù hợp với điều kiện lọc.
                        </td>
                      </tr>
                    ) : (
                      pagedPickerParts.map((p, idx) => {
                        const checked = pickedPartIds.has(p.id);
                        const globalIdx = (safePickerPage - 1) * pickerPageSize + idx + 1;
                        return (
                          <tr
                            key={p.id}
                            onClick={() => togglePickPart(p.id)}
                            className={`border-b border-slate-200 cursor-pointer transition-colors ${
                              checked ? 'bg-[#EEF4FC]' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td
                              className="px-2.5 py-1.5 border-r border-slate-200 text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePickPart(p.id)}
                                className="w-3.5 h-3.5 accent-[#3265B4] cursor-pointer"
                              />
                            </td>
                            <td className="px-2.5 py-1.5 border-r border-slate-200 text-center tabular-nums text-slate-500">
                              {globalIdx}
                            </td>
                            <td className="px-3 py-1.5 border-r border-slate-200 font-mono-code font-semibold text-[#1B3A6B] whitespace-nowrap">
                              {p.partCode}
                              {p.bomItems.length > 0 && (
                                <span className="ml-1.5 text-[10.5px] font-sans font-medium px-1 py-0.5 rounded bg-[#E6F0FA] text-[#1B3A6B]">
                                  Cụm ({p.bomItems.length})
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-1.5 border-r border-slate-200 text-slate-800">
                              {p.partName}
                            </td>
                            <td className="px-3 py-1.5 border-r border-slate-200 whitespace-nowrap text-slate-700">
                              {stageMap.get(p.primaryProcessStageId) || '—'}
                            </td>
                            <td className="px-3 py-1.5 border-r border-slate-200 whitespace-nowrap text-slate-700">
                              {p.materialCode}
                            </td>
                            <td className="px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums text-slate-700">
                              {p.partLength > 0 ? p.partLength.toLocaleString('vi-VN') : '—'}
                            </td>
                            <td className="px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums text-slate-700">
                              {p.partWidth > 0 ? p.partWidth.toLocaleString('vi-VN') : '—'}
                            </td>
                            <td className="px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums text-slate-700">
                              {p.partThickness > 0 ? p.partThickness.toLocaleString('vi-VN') : '—'}
                            </td>
                            <td className="px-2.5 py-1.5 text-right tabular-nums text-slate-700">
                              {p.unitWeightKg.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination + Add Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-slate-600">
                  <span className="tabular-nums">
                    Hiển thị{' '}
                    <strong className="text-slate-800">
                      {filteredPickerParts.length === 0
                        ? 0
                        : (safePickerPage - 1) * pickerPageSize + 1}
                      –
                      {Math.min(
                        safePickerPage * pickerPageSize,
                        filteredPickerParts.length
                      )}
                    </strong>{' '}
                    / <strong className="text-slate-800">{filteredPickerParts.length}</strong>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <span>Số bản ghi/trang:</span>
                    <select
                      value={pickerPageSize}
                      onChange={(e) => setPickerPageSize(Number(e.target.value))}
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
                      disabled={safePickerPage <= 1}
                      onClick={() => setPickerPage((p) => Math.max(1, p - 1))}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Trước
                    </button>
                    {Array.from({ length: pickerTotalPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPickerPage(p)}
                        className={`w-7 h-7 rounded text-[12px] font-medium tabular-nums border ${
                          p === safePickerPage
                            ? 'bg-[#3265B4] text-white border-[#3265B4]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={safePickerPage >= pickerTotalPages}
                      onClick={() => setPickerPage((p) => Math.min(pickerTotalPages, p + 1))}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Sau
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={pickedPartIds.size === 0}
                  onClick={handleAddSelectedParts}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-[13px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm ({pickedPartIds.size}) chi tiết</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ==================== KHU VỰC 2: DANH SÁCH CHI TIẾT GIAO VIỆC ==================== */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded-md p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[14px] font-bold text-[#1B3A6B]">
              Danh sách chi tiết giao việc ({flattenedRows.length})
            </h3>
            <button
              type="button"
              onClick={() => setPickerExpanded(true)}
              className="inline-flex items-center gap-1 px-3 py-1 text-[12.5px] font-semibold text-[#3265B4] bg-white border border-[#3265B4]/50 rounded hover:bg-[#E6F0FA] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm chi tiết</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded overflow-auto max-h-[300px]">
            <table className="w-full border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#3265B4] text-white text-left">
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[56px]">
                    STT
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap min-w-[155px]">
                    Mã chi tiết
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap min-w-[200px]">
                    Tên chi tiết
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                    Công đoạn
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                    Vật liệu
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                    Kích thước (Dài × Rộng × Dày)
                  </th>
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                    Khối lượng/CT (kg)
                  </th>
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap w-[110px]">
                    Số lượng/bộ
                  </th>
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap w-[125px]">
                    Số lượng/đơn hàng
                  </th>
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                    Số lượng/chi tiết
                  </th>
                  <th className="px-2.5 py-2 border-b border-[#275193] text-center whitespace-nowrap w-[76px]">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {flattenedRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                      Chưa có chi tiết nào trong danh sách giao việc. Hãy tích chọn chi tiết ở khu vực phía trên và bấm{' '}
                      <strong className="text-[#3265B4]">Thêm chi tiết</strong>.
                    </td>
                  </tr>
                ) : (
                  flattenedRows.map(({ node, stt, totalPartQuantity }) => {
                    const isChild = node.level > 0;
                    const isAssembly = node.children.length > 0;
                    return (
                      <tr
                        key={node.uid}
                        className={`border-b border-slate-200 ${
                          isAssembly && node.level === 0 ? 'bg-[#F8FAFD]' : 'bg-white'
                        } hover:bg-[#F2F6FC]`}
                      >
                        <td className="px-2.5 py-2 border-r border-slate-200 text-center tabular-nums text-slate-600">
                          {stt}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 font-mono-code whitespace-nowrap">
                          <span
                            className={
                              isAssembly
                                ? 'font-bold text-[#1B3A6B]'
                                : isChild
                                  ? 'font-medium text-slate-700'
                                  : 'font-semibold text-[#1B3A6B]'
                            }
                            style={{ paddingLeft: `${node.level * 16}px` }}
                          >
                            {isChild ? '↳ ' : ''}
                            {node.part.partCode}
                          </span>
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 text-slate-800">
                          <div
                            className="flex items-center justify-between gap-2"
                            style={{ paddingLeft: `${node.level * 12}px` }}
                          >
                            <span className={isAssembly ? 'font-semibold text-slate-900' : ''}>
                              {node.part.partName}
                            </span>
                            {isAssembly && (
                              <span className="shrink-0 text-[10.5px] font-medium px-1.5 py-0.5 rounded bg-[#E6F0FA] text-[#1B3A6B] border border-[#C8DDF3]">
                                Cụm
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                          {stageMap.get(node.part.primaryProcessStageId) || '—'}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                          {node.part.materialCode}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap tabular-nums text-slate-700">
                          {fmtDim(node.part)}
                        </td>
                        <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-700">
                          {node.part.unitWeightKg.toFixed(2)}
                        </td>
                        <td className="px-2 py-1.5 border-r border-slate-200 text-right">
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={node.quantityPerSet || ''}
                            onChange={(e) => handleChangePerSet(node.uid, e.target.value)}
                            className="w-[82px] h-7 px-2 text-right text-[12.5px] font-medium tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:border-[#3265B4]"
                            aria-label={`Số lượng/bộ cho ${node.part.partCode}`}
                          />
                        </td>
                        <td className="px-2 py-1.5 border-r border-slate-200 text-right">
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={node.orderQuantity || ''}
                            onChange={(e) => handleChangeOrderQty(node.uid, e.target.value)}
                            className="w-[96px] h-7 px-2 text-right text-[12.5px] font-medium tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:border-[#3265B4]"
                            aria-label={`Số lượng/đơn hàng cho ${node.part.partCode}`}
                          />
                        </td>
                        <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums font-bold text-[#1B3A6B]">
                          {totalPartQuantity.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(node.uid)}
                            className="p-1 text-slate-500 hover:text-red-600 rounded hover:bg-red-50"
                            title="Xóa chi tiết khỏi danh sách giao việc"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ==================== KHU VỰC 3: THÔNG TIN MÁY & NGÀY GIAO VIỆC ==================== */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded-md p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Máy thực hiện (*) */}
            <div className="md:col-span-8 relative">
              <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
                Máy thực hiện <span className="text-red-600">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={machineQuery}
                  onFocus={() => setMachineDropdownOpen(true)}
                  onChange={(e) => {
                    setMachineQuery(e.target.value);
                    setMachineDropdownOpen(true);
                    if (!e.target.value.trim()) setSelectedMachineId('');
                  }}
                  placeholder="Tìm và chọn máy thực hiện..."
                  className="erp-input pr-8"
                />
                <button
                  type="button"
                  onClick={() => setMachineDropdownOpen((o) => !o)}
                  className="absolute right-0 top-0 bottom-0 px-2.5 text-slate-500 hover:text-slate-800"
                  aria-label="Mở danh sách máy"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              {machineDropdownOpen && (
                <div className="absolute left-0 right-0 mt-1 z-30 bg-white border border-slate-300 rounded shadow-lg max-h-[210px] overflow-y-auto">
                  {filteredMachines.length === 0 ? (
                    <div className="px-3 py-2.5 text-[12.5px] text-slate-500">
                      Không tìm thấy máy phù hợp.
                    </div>
                  ) : (
                    filteredMachines.map((m) => {
                      const active = m.id === selectedMachineId;
                      const compat = evaluateMachineCompatibility(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedMachineId(m.id);
                            setMachineQuery(`${m.machineCode} – ${m.machineName}`);
                            setMachineDropdownOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left text-[12.5px] flex items-center justify-between gap-2 border-b border-slate-100 last:border-b-0 hover:bg-[#EEF4FC] ${
                            active ? 'bg-[#E6F0FA] font-semibold text-[#1B3A6B]' : 'text-slate-700'
                          }`}
                        >
                          <div className="truncate">
                            <span className="font-mono-code font-semibold">{m.machineCode}</span> –{' '}
                            <span>{m.machineName}</span>
                            <span className="ml-2 text-[11.5px] text-slate-500">
                              ({stageMap.get(m.processStageId) || 'Khác'}
                              {m.tonnage > 0 ? ` • ${m.tonnage}T` : ''})
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {flattenedRows.length > 0 && (
                              <span
                                className={`text-[11px] font-medium ${
                                  compat.compatible ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {compat.compatible ? 'Tương thích' : 'Không phù hợp'}
                              </span>
                            )}
                            {active && <Check className="w-4 h-4 text-[#3265B4]" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {selectedMachine && machineCheck.compatible && (
                <p className="mt-1.5 text-[12px] text-emerald-700 font-medium">
                  Máy {selectedMachine.machineCode} ({stageMap.get(selectedMachine.processStageId)}) tương thích với danh sách công việc đã chọn.
                </p>
              )}
              {selectedMachineId && !machineCheck.compatible && (
                <p className="mt-1.5 text-[12px] text-red-700 font-medium">
                  {machineCheck.reason}
                </p>
              )}
            </div>

            {/* Ngày giao việc (*) */}
            <div className="md:col-span-4">
              <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
                Ngày giao việc <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="erp-input"
              />
            </div>
          </div>

          {!allQuantitiesValid && flattenedRows.length > 0 && (
            <div className="mt-2.5 text-[12px] text-red-700 font-medium">
              Số lượng/bộ và Số lượng/đơn hàng phải lớn hơn 0 cho tất cả các dòng.
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
