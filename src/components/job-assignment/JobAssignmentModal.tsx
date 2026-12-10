import React, { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { JobAssignmentNode, ProductionPart } from '../../types/qtsx';
import { useQtsx } from '../../context/QtsxContext';
import { TODAY_STR } from '../../utils/scheduleHelpers';

interface JobAssignmentModalProps {
  open: boolean;
  onClose: () => void;
}

interface ModalAssignmentEntry {
  uid: string;
  assignmentType: 'assembly' | 'single';
  rootNode: JobAssignmentNode;
}

interface FlattenedModalRow {
  entryUid: string;
  entryType: 'assembly' | 'single';
  node: JobAssignmentNode;
  stt: string;
}

let modalUidSeq = 1;
function genNodeUid(prefix: string): string {
  modalUidSeq += 1;
  return `${prefix}_${Date.now()}_${modalUidSeq}`;
}

function formatPartDimensions(p: ProductionPart): string {
  if (p.outerDiameter > 0) {
    return `Ø${p.outerDiameter}${p.interDiameter > 0 ? `/Ø${p.interDiameter}` : ''} × ${p.partLength} mm`;
  }
  if (p.partLength > 0 && p.partWidth > 0) {
    return `${p.partLength} × ${p.partWidth} × ${p.partThickness} mm`;
  }
  return p.sectionSpec || '—';
}

function buildModalNodeTree(
  part: ProductionPart,
  allParts: ProductionPart[],
  stageMap: Map<string, string>,
  assignmentType: 'assembly' | 'single',
  level: number,
  bomFactor: number,
  parentQuantityPerSet: number,
  rootQuantity: number,
  visited: Set<string>
): JobAssignmentNode {
  const quantityPerSet = level === 0 ? 1 : parentQuantityPerSet * bomFactor;
  const nextVisited = new Set(visited);
  nextVisited.add(part.id);

  const children: JobAssignmentNode[] =
    assignmentType === 'assembly'
      ? part.bomItems
          .filter((b) => !nextVisited.has(b.childPartId) && allParts.some((x) => x.id === b.childPartId))
          .map((b) => {
            const childPart = allParts.find((x) => x.id === b.childPartId)!;
            return buildModalNodeTree(
              childPart,
              allParts,
              stageMap,
              'assembly',
              level + 1,
              b.quantityPerSet,
              quantityPerSet,
              rootQuantity,
              nextVisited
            );
          })
      : [];

  return {
    id: genNodeUid(`n_${part.id}`),
    partId: part.id,
    partCode: part.partCode,
    partName: part.partName,
    processStageId: part.primaryProcessStageId,
    processStageName: stageMap.get(part.primaryProcessStageId) || 'Chưa xác định',
    materialCode: part.materialCode,
    materialName: part.materialName,
    dimensions: formatPartDimensions(part),
    level,
    bomFactor,
    quantity: rootQuantity,
    quantityPerSet,
    orderQuantity: rootQuantity * quantityPerSet,
    isAssembly: children.length > 0,
    children,
  };
}

function recalculateSubtree(
  node: JobAssignmentNode,
  rootQuantity: number,
  nodeQuantityPerSet: number
): JobAssignmentNode {
  const safeQty = Math.max(0, Math.round(rootQuantity));
  const safePerSet = Math.max(0, Math.round(nodeQuantityPerSet));
  return {
    ...node,
    quantity: safeQty,
    quantityPerSet: safePerSet,
    orderQuantity: safeQty * safePerSet,
    children: node.children.map((ch) =>
      recalculateSubtree(ch, safeQty, safePerSet * ch.bomFactor)
    ),
  };
}

function parsePositiveIntInput(rawVal: string): number | null {
  if (rawVal === '') return 0;
  const digits = rawVal.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const parsed = parseInt(digits, 10);
  if (Number.isNaN(parsed)) return null;
  return parsed;
}

function blockNonIntegerKeys(e: React.KeyboardEvent<HTMLInputElement>) {
  if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
    e.preventDefault();
  }
}

export const JobAssignmentModal: React.FC<JobAssignmentModalProps> = ({ open, onClose }) => {
  const { db, createJobAssignments, setSelectedScheduleDate, showToast } = useQtsx();

  // Area 1: Part Picker
  const [pickerExpanded, setPickerExpanded] = useState(true);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerStageFilter, setPickerStageFilter] = useState('all');
  const [pickerTypeFilter, setPickerTypeFilter] = useState<'all' | 'part' | 'assembly'>('all');
  const [pickerPage, setPickerPage] = useState(1);
  const [pickerPageSize, setPickerPageSize] = useState(10);
  const [pickedPartIds, setPickedPartIds] = useState<Set<string>>(new Set());

  // Area 2: Added Entries
  const [entries, setEntries] = useState<ModalAssignmentEntry[]>([]);

  // Area 2/3: Production Order & Assignment Date
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [targetDate, setTargetDate] = useState(TODAY_STR);

  const stageMap = useMemo(() => {
    const m = new Map<string, string>();
    db.processStages.forEach((s) => m.set(s.id, s.name));
    return m;
  }, [db.processStages]);

  useEffect(() => {
    if (!open) return;
    setPickerExpanded(true);
    setPickerSearch('');
    setPickerStageFilter('all');
    setPickerTypeFilter('all');
    setPickerPage(1);
    setPickerPageSize(10);
    setPickedPartIds(new Set());
    setEntries([]);
    setSelectedOrderId('');
    setTargetDate(TODAY_STR);
  }, [open]);

  // Root parts already added cannot be picked twice
  const addedRootPartIds = useMemo(
    () => new Set(entries.map((e) => e.rootNode.partId)),
    [entries]
  );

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

    const newEntries: ModalAssignmentEntry[] = [];
    db.parts.forEach((p) => {
      if (!pickedPartIds.has(p.id) || addedRootPartIds.has(p.id)) return;
      const entryType: 'assembly' | 'single' = p.bomItems.length > 0 ? 'assembly' : 'single';
      const defaultQuantity = p.orderQuantity > 0 ? Math.round(p.orderQuantity) : 100;
      const rootNode = buildModalNodeTree(
        p,
        db.parts,
        stageMap,
        entryType,
        0,
        1,
        1,
        defaultQuantity,
        new Set()
      );
      newEntries.push({
        uid: genNodeUid(`entry_${p.id}`),
        assignmentType: entryType,
        rootNode,
      });
    });

    setEntries((prev) => [...prev, ...newEntries]);
    setPickedPartIds(new Set());
    setPickerExpanded(false);
  };

  // Flatten entries for Area 2 Tree Table
  const flattenedRows = useMemo<FlattenedModalRow[]>(() => {
    const list: FlattenedModalRow[] = [];
    const walk = (
      entryUid: string,
      entryType: 'assembly' | 'single',
      node: JobAssignmentNode,
      stt: string
    ) => {
      list.push({ entryUid, entryType, node, stt });
      node.children.forEach((ch, idx) => {
        walk(entryUid, entryType, ch, `${stt}.${idx + 1}`);
      });
    };

    entries.forEach((entry, idx) => {
      walk(entry.uid, entry.assignmentType, entry.rootNode, String(idx + 1));
    });
    return list;
  }, [entries]);

  const handleRootQuantityChange = (entryUid: string, rawVal: string) => {
    const val = parsePositiveIntInput(rawVal);
    if (val === null) return;
    setEntries((prev) =>
      prev.map((e) =>
        e.uid === entryUid
          ? {
              ...e,
              rootNode: recalculateSubtree(e.rootNode, val, e.rootNode.quantityPerSet),
            }
          : e
      )
    );
  };

  const handleRootQuantityPerSetChange = (entryUid: string, rawVal: string) => {
    const val = parsePositiveIntInput(rawVal);
    if (val === null) return;
    setEntries((prev) =>
      prev.map((e) =>
        e.uid === entryUid
          ? {
              ...e,
              rootNode: recalculateSubtree(e.rootNode, e.rootNode.quantity, val),
            }
          : e
      )
    );
  };

  const handleRemoveEntry = (entryUid: string) => {
    setEntries((prev) => prev.filter((e) => e.uid !== entryUid));
  };

  // Quantities check: must be positive integers (>= 1)
  const allQuantitiesValid = useMemo(() => {
    if (entries.length === 0) return false;
    return entries.every(
      (e) =>
        Number.isInteger(e.rootNode.quantity) &&
        e.rootNode.quantity >= 1 &&
        Number.isInteger(e.rootNode.quantityPerSet) &&
        e.rootNode.quantityPerSet >= 1
    );
  }, [entries]);

  const canConfirm =
    entries.length > 0 &&
    Boolean(selectedOrderId) &&
    Boolean(targetDate) &&
    allQuantitiesValid;

  const handleConfirm = () => {
    if (!canConfirm) return;
    const payload = entries.map((e) => ({
      assignmentType: e.assignmentType,
      rootNode: e.rootNode,
    }));
    const res = createJobAssignments(payload, targetDate, selectedOrderId);
    setSelectedScheduleDate(targetDate);
    onClose();
    showToast(
      'success',
      `Đã tạo ${res.createdAssignments} công việc giao`,
      `Đã đồng bộ ${res.createdTasks} kế hoạch sang Lịch phân bổ ngày ${targetDate.split('-').reverse().join('/')}.`
    );
  };

  const totalOrderQtySum = flattenedRows.reduce((acc, r) => acc + r.node.orderQuantity, 0);

  return (
    <ModalShell
      open={open}
      title="Thêm giao việc"
      subtitle="Chọn cụm chi tiết hoặc chi tiết riêng lẻ, khai báo số lượng, lệnh sản xuất và ngày giao việc"
      onClose={onClose}
      size="xl"
      onSave={handleConfirm}
      saveDisabled={!canConfirm}
      saveLabel="Xác nhận giao việc"
      cancelLabel="Hủy"
      footerExtra={
        <span>
          Đã thêm:{' '}
          <strong className="text-[#1B3A6B] tabular-nums">{entries.length}</strong> hạng mục giao
          việc ({flattenedRows.length} dòng chi tiết)
          {flattenedRows.length > 0 && (
            <>
              {' '}
              • Tổng SL/đơn hàng:{' '}
              <strong className="text-[#3265B4] tabular-nums">
                {totalOrderQtySum.toLocaleString('vi-VN')}
              </strong>
            </>
          )}
        </span>
      }
    >
      <div className="space-y-4">
        {/* ==================== KHU VỰC 1: DANH SÁCH CHI TIẾT ĐỂ LỰA CHỌN ==================== */}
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
                Danh sách chi tiết để lựa chọn
              </h3>
              <span className="text-[12px] text-slate-600 tabular-nums">
                ({filteredPickerParts.length} chi tiết khả dụng
                {pickedPartIds.size > 0 ? ` • Đang chọn ${pickedPartIds.size}` : ''})
              </span>
            </div>
            <span className="text-[12px] font-medium text-[#3265B4]">
              {pickerExpanded ? 'Thu gọn' : 'Mở rộng danh sách chọn'}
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
                  Đang tích chọn:{' '}
                  <strong className="text-[#3265B4]">{pickedPartIds.size}</strong> chi tiết
                </div>
              </div>

              {/* Picker Table */}
              <div className="border border-slate-200 rounded overflow-auto max-h-[245px]">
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

              {/* Pagination strictly below table + Thêm chi tiết button */}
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
                    <span>Số dòng/trang:</span>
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
                  <span>Thêm chi tiết {pickedPartIds.size > 0 ? `(${pickedPartIds.size})` : ''}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ==================== KHU VỰC 2: DANH SÁCH CHI TIẾT ĐƯỢC CHỌN ĐỂ GIAO VIỆC ==================== */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded-md p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[14px] font-bold text-[#1B3A6B]">
                Danh sách chi tiết được chọn để giao việc ({flattenedRows.length})
              </h3>
              <p className="text-[12px] text-slate-500 mt-0.5">
                Cụm chi tiết chỉ nhập Số lượng chi tiết và Số lượng/bộ tại dòng cha gốc; chi tiết riêng lẻ cho phép nhập trực tiếp; Số lượng/đơn hàng luôn tự động tính.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="job-assignment-production-order"
                  className="text-[12.5px] font-semibold text-slate-700 whitespace-nowrap"
                >
                  Lệnh sản xuất <span className="text-red-600">*</span>
                </label>
                <select
                  id="job-assignment-production-order"
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  required
                  className={`erp-select !w-[235px] ${
                    entries.length > 0 && !selectedOrderId
                      ? '!border-amber-500 focus:!border-[#3265B4]'
                      : ''
                  }`}
                >
                  <option value="">-- Chọn lệnh sản xuất --</option>
                  {(db.productionOrders || []).map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.orderCode} – {po.orderName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="job-assignment-target-date"
                  className="text-[12.5px] font-semibold text-slate-700 whitespace-nowrap"
                >
                  Ngày giao việc <span className="text-red-600">*</span>
                </label>
                <input
                  id="job-assignment-target-date"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="erp-input !w-[152px]"
                />
              </div>
              <button
                type="button"
                onClick={() => setPickerExpanded(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-[12.5px] font-semibold text-[#3265B4] bg-white border border-[#3265B4]/50 rounded hover:bg-[#E6F0FA] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm chi tiết</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded overflow-auto max-h-[300px]">
            <table className="w-full border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#3265B4] text-white text-left">
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-center w-[58px]">
                    STT
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap min-w-[165px]">
                    Mã chi tiết
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap min-w-[210px]">
                    Tên chi tiết
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                    Công đoạn
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                    Vật liệu
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                    Kích thước
                  </th>
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap w-[124px]">
                    Số lượng chi tiết
                  </th>
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap w-[112px]">
                    Số lượng/bộ
                  </th>
                  <th className="px-2.5 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap w-[128px]">
                    Số lượng/đơn hàng
                  </th>
                  <th className="px-2.5 py-2 border-b border-[#275193] text-center whitespace-nowrap w-[78px]">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {flattenedRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                      Chưa có chi tiết nào được chọn. Hãy tích chọn ở bảng phía trên và bấm{' '}
                      <strong className="text-[#3265B4]">Thêm chi tiết</strong>.
                    </td>
                  </tr>
                ) : (
                  flattenedRows.map(({ entryUid, entryType, node, stt }) => {
                    const isRoot = node.level === 0;
                    const isAssemblyEntry = entryType === 'assembly';
                    const isParentAssembly = isAssemblyEntry && isRoot;
                    const isChildInAssembly = isAssemblyEntry && !isRoot;

                    // Root assembly & standalone single part (level === 0) edit BOTH Số lượng chi tiết & Số lượng/bộ.
                    // BOM child rows (level > 0) are plain text ONLY and inherit/compute from parent.
                    const canEditQuantity = isRoot;
                    const canEditPerSet = isRoot;
                    const canDeleteRow = isRoot;

                    const invalidQty = canEditQuantity && node.quantity < 1;
                    const invalidPerSet = canEditPerSet && node.quantityPerSet < 1;

                    const rowBg = isParentAssembly
                      ? 'bg-[#EAF2FC]'
                      : isChildInAssembly && node.isAssembly
                        ? 'bg-[#F5F9FF]'
                        : 'bg-white';

                    return (
                      <tr
                        key={node.id}
                        className={`border-b border-slate-200 ${rowBg} hover:bg-[#F1F6FC] transition-colors`}
                      >
                        <td className="px-2.5 py-2 border-r border-slate-200 text-center tabular-nums text-slate-600">
                          {stt}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 font-mono-code whitespace-nowrap">
                          <span
                            className={
                              isRoot
                                ? 'font-bold text-[#1B3A6B]'
                                : node.isAssembly
                                  ? 'font-semibold text-[#1B3A6B]'
                                  : 'font-medium text-slate-700'
                            }
                            style={{ paddingLeft: `${node.level * 18}px` }}
                          >
                            {!isRoot ? '↳ ' : ''}
                            {node.partCode}
                          </span>
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 text-slate-800">
                          <div
                            className="flex items-center justify-between gap-2"
                            style={{ paddingLeft: `${node.level * 12}px` }}
                          >
                            <span className={isRoot ? 'font-semibold text-slate-900' : ''}>
                              {node.partName}
                            </span>
                            {isParentAssembly && (
                              <span className="shrink-0 text-[10.5px] font-medium px-1.5 py-0.5 rounded bg-white text-[#1B3A6B] border border-[#B8D1EE]">
                                Cụm gốc
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                          {node.processStageName}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                          {node.materialCode}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap tabular-nums text-slate-700">
                          {node.dimensions}
                        </td>

                        {/* Số lượng chi tiết */}
                        <td className="px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums">
                          {canEditQuantity ? (
                            <input
                              type="number"
                              min={1}
                              step={1}
                              onKeyDown={blockNonIntegerKeys}
                              value={node.quantity > 0 ? node.quantity : ''}
                              onChange={(e) =>
                                handleRootQuantityChange(entryUid, e.target.value)
                              }
                              className={`w-[98px] h-7 px-2 text-right text-[12.5px] font-semibold tabular-nums text-slate-900 bg-white border rounded focus:outline-none ${
                                invalidQty
                                  ? 'border-red-500 focus:border-red-600'
                                  : 'border-[#95B6E2] focus:border-[#3265B4]'
                              }`}
                              aria-label={`Số lượng chi tiết cho ${node.partCode}`}
                            />
                          ) : (
                            <span className="text-slate-700 font-medium">
                              {node.quantity.toLocaleString('vi-VN')}
                            </span>
                          )}
                        </td>

                        {/* Số lượng/bộ */}
                        <td className="px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums">
                          {canEditPerSet ? (
                            <input
                              type="number"
                              min={1}
                              step={1}
                              onKeyDown={blockNonIntegerKeys}
                              value={node.quantityPerSet > 0 ? node.quantityPerSet : ''}
                              onChange={(e) =>
                                handleRootQuantityPerSetChange(entryUid, e.target.value)
                              }
                              className={`w-[86px] h-7 px-2 text-right text-[12.5px] font-semibold tabular-nums text-slate-900 bg-white border rounded focus:outline-none ${
                                invalidPerSet
                                  ? 'border-red-500 focus:border-red-600'
                                  : 'border-[#95B6E2] focus:border-[#3265B4]'
                              }`}
                              aria-label={`Số lượng/bộ cho ${node.partCode}`}
                            />
                          ) : (
                            <span className="text-slate-700 font-medium">
                              {node.quantityPerSet.toLocaleString('vi-VN')}
                            </span>
                          )}
                        </td>

                        {/* Số lượng/đơn hàng (luôn tự động tính = Số lượng chi tiết × Số lượng/bộ, hiển thị text đậm xanh dương) */}
                        <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums font-bold text-[#3265B4]">
                          {node.orderQuantity.toLocaleString('vi-VN')}
                        </td>

                        {/* Thao tác */}
                        <td className="px-2 py-1.5 text-center">
                          {canDeleteRow ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveEntry(entryUid)}
                              className="p-1 text-slate-500 hover:text-red-600 rounded hover:bg-red-50"
                              title={
                                isParentAssembly
                                  ? 'Xóa cụm chi tiết khỏi danh sách giao việc'
                                  : 'Xóa chi tiết khỏi danh sách giao việc'
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-slate-300 text-[11px]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {entries.length > 0 && !selectedOrderId && (
            <div className="text-[12px] text-amber-800 bg-amber-50 border border-amber-300 rounded px-3 py-1.5 font-medium">
              Vui lòng chọn <strong className="text-amber-900">Lệnh sản xuất</strong> bắt buộc trước khi xác nhận giao việc.
            </div>
          )}
          {!allQuantitiesValid && entries.length > 0 && (
            <div className="text-[12px] text-red-700 font-medium">
              Số lượng chi tiết và Số lượng/bộ phải là số nguyên dương (lớn hơn hoặc bằng 1).
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
