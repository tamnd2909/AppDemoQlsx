import React from 'react';
import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react';

export interface ErpColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  width?: string;
  render: (row: T, index: number) => React.ReactNode;
}

interface ErpTableProps<T> {
  columns: ErpColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  emptyText?: string;
  emptyAction?: React.ReactNode;
  compact?: boolean;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onToggleRow?: (id: string) => void;
  onToggleAllPage?: (pageIds: string[], checked: boolean) => void;
  maxHeightClass?: string;
}

export function ErpTable<T>({
  columns,
  data,
  rowKey,
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 20, 50],
  emptyText = 'Không có dữ liệu phù hợp.',
  emptyAction,
  compact = false,
  selectable = false,
  selectedIds,
  onToggleRow,
  onToggleAllPage,
  maxHeightClass,
}: ErpTableProps<T>) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;

  const pageIds = data.map(rowKey);
  const allOnPageSelected =
    selectable &&
    pageIds.length > 0 &&
    selectedIds !== undefined &&
    pageIds.every((id) => selectedIds.has(id));

  const someOnPageSelected =
    selectable &&
    pageIds.length > 0 &&
    selectedIds !== undefined &&
    pageIds.some((id) => selectedIds.has(id)) &&
    !allOnPageSelected;

  const cellPad = compact ? 'px-2.5 py-2' : 'px-3 py-2.5';

  return (
    <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
      <div className={`overflow-x-auto ${maxHeightClass ? `${maxHeightClass} overflow-y-auto` : ''}`}>
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[#3265B4] text-white">
              {selectable && (
                <th className="w-10 px-3 py-2.5 text-center border-b border-[#275193]">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someOnPageSelected;
                    }}
                    onChange={(e) => onToggleAllPage?.(pageIds, e.target.checked)}
                    className="w-3.5 h-3.5 accent-white cursor-pointer rounded"
                    aria-label="Chọn tất cả trên trang hiện tại"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={col.width ? { width: col.width } : undefined}
                  className={`${cellPad} text-[12.5px] font-semibold whitespace-nowrap border-b border-[#275193] ${
                    col.align === 'center'
                      ? 'text-center'
                      : col.align === 'right'
                        ? 'text-right'
                        : 'text-left'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-[13px] text-slate-700">
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="py-12 px-4 text-center"
                >
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                    <Inbox className="w-8 h-8 text-slate-300" />
                    <p className="text-[13.5px]">{emptyText}</p>
                    {emptyAction && <div className="mt-1">{emptyAction}</div>}
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => {
                const key = rowKey(row);
                const isSelected = selectable && selectedIds?.has(key);
                return (
                  <tr
                    key={key}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-[#EBF3FC]/70 hover:bg-[#EBF3FC]'
                        : idx % 2 === 1
                          ? 'bg-slate-50/50 hover:bg-[#F3F6FA]'
                          : 'bg-white hover:bg-[#F3F6FA]'
                    }`}
                  >
                    {selectable && (
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(isSelected)}
                          onChange={() => onToggleRow?.(key)}
                          className="w-3.5 h-3.5 accent-[#3265B4] cursor-pointer rounded"
                          aria-label={`Chọn dòng ${startIdx + idx + 1}`}
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`${cellPad} align-middle ${
                          col.align === 'center'
                            ? 'text-center'
                            : col.align === 'right'
                              ? 'text-right'
                              : 'text-left'
                        }`}
                      >
                        {col.render(row, startIdx + idx)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination & Total Records Footer */}
      <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-slate-600">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            Tổng số: <strong className="text-slate-900 font-semibold">{totalItems}</strong> bản ghi
          </span>
          {totalItems > 0 && (
            <span className="text-slate-400">
              · Hiển thị {startIdx + 1}–{Math.min(startIdx + data.length, totalItems)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {onPageSizeChange && (
            <div className="flex items-center gap-1.5">
              <span>Hiển thị</span>
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                className="h-7 px-2 border border-slate-300 rounded bg-white text-slate-800 text-[12.5px] focus:outline-none focus:border-[#3265B4]"
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt} / trang
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-1 tabular-nums">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              className="h-7 px-2 flex items-center justify-center border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Trang trước"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-slate-700 font-medium">
              Trang {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              className="h-7 px-2 flex items-center justify-center border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Trang sau"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
