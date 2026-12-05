import React, { useState, useMemo } from 'react';
import { ErpTable, ErpColumn } from './ErpTable';

export interface PickerFilterOption {
  value: string;
  label: string;
}

interface InlineMultiPickerProps<T> {
  open: boolean;
  title: string;
  items: T[];
  rowKey: (item: T) => string;
  searchMatcher: (item: T, query: string) => boolean;
  searchPlaceholder: string;
  stageFilterOptions?: PickerFilterOption[];
  stageExtractor?: (item: T) => string;
  columns: ErpColumn<T>[];
  itemNoun: string; // e.g. 'chi tiết' or 'cụm'
  onConfirm: (selectedIds: string[]) => void;
  onCancel: () => void;
}

export function InlineMultiPicker<T>({
  open,
  title,
  items,
  rowKey,
  searchMatcher,
  searchPlaceholder,
  stageFilterOptions,
  stageExtractor,
  columns,
  itemNoun,
  onConfirm,
  onCancel,
}: InlineMultiPickerProps<T>) {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (stageFilter && stageExtractor && stageExtractor(item) !== stageFilter) {
        return false;
      }
      if (q && !searchMatcher(item, q)) {
        return false;
      }
      return true;
    });
  }, [items, search, stageFilter, stageExtractor, searchMatcher]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePage, pageSize]);

  if (!open) return null;

  const handleToggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAllPage = (pageIds: string[], checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of pageIds) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const handleClearAll = () => {
    setSelectedIds(new Set());
  };

  const handleConfirm = () => {
    const ids = Array.from(selectedIds);
    setSelectedIds(new Set());
    setSearch('');
    setStageFilter('');
    setPage(1);
    onConfirm(ids);
  };

  const handleCancel = () => {
    setSelectedIds(new Set());
    setSearch('');
    setStageFilter('');
    setPage(1);
    onCancel();
  };

  return (
    <div className="mb-4 border border-[#B8D0EB] rounded-md bg-[#F4F8FD] overflow-hidden">
      <div className="px-4 py-2.5 bg-[#E6F0FA] border-b border-[#C8DDF3] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h4 className="text-[13.5px] font-semibold text-[#1B3A6B]">{title}</h4>
          <span className="text-[12.5px] text-slate-600 tabular-nums">
            Đang chọn: <strong className="text-[#3265B4]">{selectedIds.size}</strong> {itemNoun}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={handleClearAll}
            className="px-3 py-1 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Bỏ chọn tất cả
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="px-3 py-1 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={handleConfirm}
            className="px-3.5 py-1 text-[12.5px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Thêm {selectedIds.size} {itemNoun}
          </button>
        </div>
      </div>

      <div className="p-3.5 space-y-3">
        {/* Search & Filter Row (plain inputs, no inner decorative icons) */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex-1 min-w-[240px]">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
              className="erp-input"
            />
          </div>
          {stageFilterOptions && stageFilterOptions.length > 0 && (
            <div className="w-[210px]">
              <select
                value={stageFilter}
                onChange={(e) => {
                  setStageFilter(e.target.value);
                  setPage(1);
                }}
                className="erp-select"
              >
                <option value="">Tất cả công đoạn</option>
                {stageFilterOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <ErpTable
          columns={columns}
          data={pagedItems}
          rowKey={rowKey}
          page={safePage}
          pageSize={pageSize}
          totalItems={filteredItems.length}
          onPageChange={setPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setPage(1);
          }}
          pageSizeOptions={[5, 10, 20, 50]}
          compact
          selectable
          selectedIds={selectedIds}
          onToggleRow={handleToggleRow}
          onToggleAllPage={handleToggleAllPage}
          emptyText={`Không còn ${itemNoun} phù hợp để lựa chọn.`}
        />
      </div>
    </div>
  );
}
