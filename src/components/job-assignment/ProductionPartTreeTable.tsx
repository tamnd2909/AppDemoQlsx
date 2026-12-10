import React, { useMemo } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { FlattenedTreeRow, ProductionPart, ProcessStage } from '../../types/qtsx';

interface ProductionPartTreeTableProps {
  paginatedRoots: ProductionPart[];
  allParts: ProductionPart[];
  processStages: ProcessStage[];
  expandedKeys: Set<string>;
  onToggleExpand: (rowKey: string) => void;
  selectedRowKeys: Set<string>;
  allVisibleRows: FlattenedTreeRow[];
  onToggleRowSelect: (rowKey: string) => void;
  onToggleSelectAllVisible: () => void;
  onChangeOrderQuantity: (partId: string, qty: number) => void;
  onAssignRow: (row: FlattenedTreeRow) => void;
  currentPage: number;
  pageSize: number;
  totalRoots: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

const STATUS_BADGE_MAP: Record<string, string> = {
  'Chưa giao việc': 'bg-slate-100 text-slate-700 border-slate-300',
  'Đang giao một phần': 'bg-amber-50 text-amber-800 border-amber-300',
  'Đã giao việc': 'bg-emerald-50 text-emerald-800 border-emerald-300',
};

export const ProductionPartTreeTable: React.FC<ProductionPartTreeTableProps> = ({
  paginatedRoots,
  processStages,
  expandedKeys,
  onToggleExpand,
  selectedRowKeys,
  allVisibleRows,
  onToggleRowSelect,
  onToggleSelectAllVisible,
  onChangeOrderQuantity,
  onAssignRow,
  currentPage,
  pageSize,
  totalRoots,
  onPageChange,
  onPageSizeChange,
}) => {
  const stageNameMap = useMemo(() => {
    const map = new Map<string, string>();
    processStages.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [processStages]);

  const allChecked =
    allVisibleRows.length > 0 && allVisibleRows.every((r) => selectedRowKeys.has(r.rowKey));

  const totalPages = Math.max(1, Math.ceil(totalRoots / pageSize));
  const startRootIndex = (currentPage - 1) * pageSize;

  // Compute hierarchical STT (1, 1.1, 1.1.1, 2, ...)
  const sttMap = useMemo(() => {
    const map = new Map<string, string>();
    const childCounters = new Map<string, number>();

    let rootSeq = startRootIndex;
    for (const row of allVisibleRows) {
      if (row.level === 0 || !row.parentRowKey) {
        rootSeq += 1;
        map.set(row.rowKey, String(rootSeq));
      } else {
        const parentStt = map.get(row.parentRowKey) || '';
        const nextChildIdx = (childCounters.get(row.parentRowKey) || 0) + 1;
        childCounters.set(row.parentRowKey, nextChildIdx);
        map.set(row.rowKey, `${parentStt}.${nextChildIdx}`);
      }
    }
    return map;
  }, [allVisibleRows, startRootIndex]);

  const fmtNum = (n: number) => (n > 0 ? n.toLocaleString('vi-VN') : '—');

  return (
    <div className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
      {/* Scrollable Table Viewport (Horizontal + Vertical) */}
      <div className="overflow-auto max-h-[calc(100vh-268px)] min-h-[340px]">
        <table className="w-max min-w-full border-collapse text-[13px]">
          <thead className="sticky top-0 z-30">
            <tr className="bg-[#3265B4] text-white text-left">
              {/* Sticky Left 1: Checkbox (w: 44px, left: 0) */}
              <th className="sticky left-0 z-40 bg-[#3265B4] w-[44px] min-w-[44px] px-3 py-2.5 border-b border-r border-[#275193] text-center">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={onToggleSelectAllVisible}
                  className="w-3.5 h-3.5 rounded border-white accent-white cursor-pointer"
                  aria-label="Chọn tất cả dòng hiển thị"
                />
              </th>
              {/* Sticky Left 2: STT (w: 64px, left: 44px) */}
              <th className="sticky left-[44px] z-40 bg-[#3265B4] w-[64px] min-w-[64px] px-2.5 py-2.5 border-b border-r border-[#275193] text-center font-semibold whitespace-nowrap">
                STT
              </th>
              {/* Sticky Left 3: Mã chi tiết (w: 140px, left: 108px) */}
              <th className="sticky left-[108px] z-40 bg-[#3265B4] w-[140px] min-w-[140px] px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap">
                Mã chi tiết
              </th>
              {/* Sticky Left 4: Tên chi tiết (w: 250px, left: 248px) */}
              <th className="sticky left-[248px] z-40 bg-[#3265B4] w-[250px] min-w-[250px] px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap shadow-[2px_0_4px_-2px_rgba(0,0,0,0.22)]">
                Tên chi tiết
              </th>

              <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap min-w-[110px]">
                Công đoạn
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-center min-w-[92px]">
                Lần sửa đổi
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-center min-w-[92px]">
                Lần ban hành
              </th>
              <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap min-w-[140px]">
                Vật liệu
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[105px]">
                Chiều dài (mm)
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[105px]">
                Chiều rộng (mm)
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[105px]">
                Chiều dày (mm)
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[125px]">
                Đường kính ngoài (mm)
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[125px]">
                Đường kính trong (mm)
              </th>
              <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap min-w-[155px]">
                Quy cách tiết diện
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[125px]">
                Khối lượng/CT (kg)
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[100px]">
                Số lượng/bộ
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[130px]">
                Số lượng/đơn hàng
              </th>
              <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap text-right min-w-[120px]">
                Số lượng/chi tiết
              </th>
              <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap min-w-[140px]">
                Trạng thái
              </th>

              {/* Sticky Right: Thao tác */}
              <th className="sticky right-0 z-40 bg-[#3265B4] w-[116px] min-w-[116px] px-3 py-2.5 border-b border-l border-[#275193] text-center font-semibold whitespace-nowrap shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.22)]">
                Thao tác
              </th>
            </tr>
          </thead>

          <tbody>
            {allVisibleRows.length === 0 ? (
              <tr>
                <td colSpan={20} className="px-6 py-12 text-center text-slate-500">
                  Không có chi tiết hoặc cụm chi tiết nào phù hợp với điều kiện lọc hiện tại.
                </td>
              </tr>
            ) : (
              allVisibleRows.map((row) => {
                const { part, level, hasChildren, rowKey } = row;
                const isExpanded = expandedKeys.has(rowKey);
                const isSelected = selectedRowKeys.has(rowKey);
                const stt = sttMap.get(rowKey) || '';
                const stageName = stageNameMap.get(part.primaryProcessStageId) || '—';

                const rowBg = isSelected
                  ? 'bg-[#EEF4FC]'
                  : hasChildren && level === 0
                    ? 'bg-[#F8FAFD]'
                    : level > 0
                      ? 'bg-white'
                      : 'bg-white';

                const stickyBg = isSelected
                  ? 'bg-[#EEF4FC]'
                  : hasChildren && level === 0
                    ? 'bg-[#F8FAFD]'
                    : 'bg-white';

                return (
                  <tr
                    key={rowKey}
                    className={`${rowBg} hover:bg-[#F1F6FC] transition-colors border-b border-slate-200`}
                  >
                    {/* Checkbox */}
                    <td
                      className={`sticky left-0 z-20 ${stickyBg} w-[44px] min-w-[44px] px-3 py-2 border-r border-slate-200 text-center`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleRowSelect(rowKey)}
                        className="w-3.5 h-3.5 rounded border-slate-300 accent-[#3265B4] cursor-pointer"
                        aria-label={`Chọn ${part.partCode}`}
                      />
                    </td>

                    {/* STT */}
                    <td
                      className={`sticky left-[44px] z-20 ${stickyBg} w-[64px] min-w-[64px] px-2.5 py-2 border-r border-slate-200 text-center tabular-nums text-[12.5px] ${
                        level === 0 ? 'font-semibold text-slate-800' : 'text-slate-500'
                      }`}
                    >
                      {stt}
                    </td>

                    {/* Mã chi tiết */}
                    <td
                      className={`sticky left-[108px] z-20 ${stickyBg} w-[140px] min-w-[140px] px-3 py-2 border-r border-slate-200 font-mono-code text-[12.5px] whitespace-nowrap ${
                        hasChildren ? 'font-bold text-[#1B3A6B]' : 'font-medium text-slate-800'
                      }`}
                    >
                      <div
                        className="flex items-center gap-1"
                        style={{ paddingLeft: `${level * 14}px` }}
                      >
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() => onToggleExpand(rowKey)}
                            className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-[#3265B4] hover:bg-[#E6F0FA] shrink-0"
                            title={isExpanded ? 'Thu gọn cụm con' : 'Mở rộng cụm con'}
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                        ) : (
                          <span className="w-5 inline-flex items-center justify-center text-slate-300 shrink-0">
                            {level > 0 ? '└' : ''}
                          </span>
                        )}
                        <span className="truncate">{part.partCode}</span>
                      </div>
                    </td>

                    {/* Tên chi tiết */}
                    <td
                      className={`sticky left-[248px] z-20 ${stickyBg} w-[250px] min-w-[250px] px-3 py-2 border-r border-slate-200 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]`}
                    >
                      <div
                        className="flex items-center justify-between gap-2"
                        style={{ paddingLeft: `${level * 12}px` }}
                      >
                        <span
                          className={`truncate ${
                            hasChildren ? 'font-semibold text-slate-900' : 'text-slate-800'
                          }`}
                          title={part.partName}
                        >
                          {part.partName}
                        </span>
                        {hasChildren && (
                          <span className="shrink-0 text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#E6F0FA] text-[#1B3A6B] border border-[#C8DDF3]">
                            Cụm ({part.bomItems.length})
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Công đoạn */}
                    <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                      {stageName}
                    </td>

                    {/* Lần sửa đổi */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-center font-mono-code text-[12.5px] text-slate-700">
                      {part.revisionNo}
                    </td>

                    {/* Lần ban hành */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-center font-mono-code text-[12.5px] text-slate-700">
                      {part.issueNo}
                    </td>

                    {/* Vật liệu */}
                    <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                      <span className="font-mono-code text-[12px] text-slate-500 mr-1.5">
                        {part.materialCode}
                      </span>
                      <span>{part.materialName}</span>
                    </td>

                    {/* Chiều dài */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-700">
                      {fmtNum(part.partLength)}
                    </td>

                    {/* Chiều rộng */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-700">
                      {fmtNum(part.partWidth)}
                    </td>

                    {/* Chiều dày */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-700">
                      {fmtNum(part.partThickness)}
                    </td>

                    {/* Đường kính ngoài */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-700">
                      {fmtNum(part.outerDiameter)}
                    </td>

                    {/* Đường kính trong */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-700">
                      {fmtNum(part.interDiameter)}
                    </td>

                    {/* Quy cách tiết diện */}
                    <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                      {part.sectionSpec || '—'}
                    </td>

                    {/* Khối lượng/CT */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-700">
                      {part.unitWeightKg.toFixed(2)}
                    </td>

                    {/* Số lượng/bộ */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums font-medium text-slate-800">
                      {row.quantityPerSet.toLocaleString('vi-VN')}
                    </td>

                    {/* Số lượng/đơn hàng (editable on root rows) */}
                    <td className="px-2.5 py-1.5 border-r border-slate-200 text-right tabular-nums">
                      {level === 0 ? (
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={row.orderQuantity}
                          onChange={(e) =>
                            onChangeOrderQuantity(part.id, Number(e.target.value) || 1)
                          }
                          className="w-[88px] h-7 px-2 text-right text-[12.5px] font-semibold tabular-nums text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-[#3265B4]"
                          aria-label={`Số lượng đơn hàng cho ${part.partCode}`}
                        />
                      ) : (
                        <span className="text-slate-600">
                          {row.orderQuantity.toLocaleString('vi-VN')}
                        </span>
                      )}
                    </td>

                    {/* Số lượng/chi tiết */}
                    <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums font-bold text-[#1B3A6B]">
                      {row.totalPartQuantity.toLocaleString('vi-VN')}
                    </td>

                    {/* Trạng thái */}
                    <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11.5px] font-medium rounded border ${
                          STATUS_BADGE_MAP[part.assignmentStatus] ||
                          'bg-slate-100 text-slate-700 border-slate-300'
                        }`}
                      >
                        {part.assignmentStatus}
                      </span>
                    </td>

                    {/* Sticky Right: Thao tác */}
                    <td
                      className={`sticky right-0 z-20 ${stickyBg} w-[116px] min-w-[116px] px-2.5 py-1.5 border-l border-slate-200 text-center shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.12)]`}
                    >
                      <button
                        type="button"
                        onClick={() => onAssignRow(row)}
                        className="px-2.5 py-1 text-[12px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors whitespace-nowrap"
                      >
                        Giao việc
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination strictly below table */}
      <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-slate-600">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            Hiển thị{' '}
            <strong className="text-slate-800">
              {totalRoots === 0 ? 0 : startRootIndex + 1}–
              {Math.min(startRootIndex + paginatedRoots.length, totalRoots)}
            </strong>{' '}
            / <strong className="text-slate-800">{totalRoots}</strong> chi tiết gốc (
            <strong className="text-slate-800">{allVisibleRows.length}</strong> dòng đang mở)
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span>Số dòng/trang:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-7 px-2 border border-slate-300 rounded bg-white text-slate-800 text-[12.5px]"
            >
              {[5, 10, 20, 50].map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Trước
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={`w-7 h-7 rounded text-[12.5px] font-medium tabular-nums border transition-colors ${
                  p === currentPage
                    ? 'bg-[#3265B4] text-white border-[#3265B4]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Sau
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
