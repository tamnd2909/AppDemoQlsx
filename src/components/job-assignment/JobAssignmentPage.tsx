import React, { useState, useMemo, useEffect } from 'react';
import { CalendarClock, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { FlattenedTreeRow } from '../../types/qtsx';
import { buildTreeTableRows, collectModalScopeRows } from '../../utils/bomHelpers';
import { ProductionPartTreeTable } from './ProductionPartTreeTable';
import { JobAssignmentModal } from './JobAssignmentModal';

export const JobAssignmentPage: React.FC = () => {
  const { db, updatePartOrderQuantity, setActiveMenu, showToast } = useQtsx();

  // Filters
  const [searchText, setSearchText] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [materialFilter, setMaterialFilter] = useState('all');
  const [partTypeFilter, setPartTypeFilter] = useState<'all' | 'part' | 'assembly'>('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Pagination & Tree Expand & Row Selection
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    db.parts.forEach((p) => {
      if (p.bomItems.length > 0) initial.add(`root_${p.id}`);
    });
    return initial;
  });
  const [selectedRowKeys, setSelectedRowKeys] = useState<Set<string>>(new Set());

  // Assignment Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalScopeRows, setModalScopeRows] = useState<FlattenedTreeRow[]>([]);
  const [modalTitleContext, setModalTitleContext] = useState('');

  // Identify parts that appear as children inside another part's BOM, plus top-level display roots
  const childPartIds = useMemo(() => {
    const set = new Set<string>();
    db.parts.forEach((p) => p.bomItems.forEach((b) => set.add(b.childPartId)));
    return set;
  }, [db.parts]);

  // Helper: check if a part or any nested BOM descendant matches search/filters
  const partMatchesFilter = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const check = (partId: string, visited: Set<string>): boolean => {
      if (visited.has(partId)) return false;
      const p = db.parts.find((item) => item.id === partId);
      if (!p) return false;

      const textMatch =
        !q || p.partCode.toLowerCase().includes(q) || p.partName.toLowerCase().includes(q);
      const stageMatch = stageFilter === 'all' || p.primaryProcessStageId === stageFilter;
      const matMatch = materialFilter === 'all' || p.materialId === materialFilter;
      const statusMatch = statusFilter === 'all' || p.assignmentStatus === statusFilter;
      const isAsm = p.bomItems.length > 0;
      const typeMatch =
        partTypeFilter === 'all' ||
        (partTypeFilter === 'assembly' && isAsm) ||
        (partTypeFilter === 'part' && !isAsm);

      if (textMatch && stageMatch && matMatch && statusMatch && typeMatch) {
        return true;
      }

      // If filtering by assembly or part, only check children when assembly matches or searching
      if (p.bomItems.length > 0 && partTypeFilter !== 'part') {
        const nextVisited = new Set(visited);
        nextVisited.add(partId);
        return p.bomItems.some((b) => check(b.childPartId, nextVisited));
      }
      return false;
    };
    return check;
  }, [db.parts, searchText, stageFilter, materialFilter, partTypeFilter, statusFilter]);

  // Root list: top-level assemblies + independent parts (and if filtering strictly 'part', also allow leaf parts directly if not shown via assembly)
  const filteredRootParts = useMemo(() => {
    const roots = db.parts.filter((p) => {
      if (partTypeFilter === 'part') {
        return p.bomItems.length === 0;
      }
      return p.bomItems.length > 0 || !childPartIds.has(p.id);
    });
    return roots.filter((r) => partMatchesFilter(r.id, new Set()));
  }, [db.parts, childPartIds, partTypeFilter, partMatchesFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, stageFilter, materialFilter, partTypeFilter, statusFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredRootParts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedRoots = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRootParts.slice(start, start + pageSize);
  }, [filteredRootParts, safePage, pageSize]);

  const visibleRows = useMemo(
    () => buildTreeTableRows(paginatedRoots, db.parts, expandedKeys),
    [paginatedRoots, db.parts, expandedKeys]
  );

  // Full unpaginated tree rows (for batch lookup of selected keys & expand-all)
  const allExpandedTreeRows = useMemo(() => {
    const allKeys = new Set<string>();
    const collectKeys = (partId: string, prefix: string, visited: Set<string>) => {
      const p = db.parts.find((item) => item.id === partId);
      if (!p || visited.has(partId)) return;
      if (p.bomItems.length > 0) {
        allKeys.add(prefix);
        const nv = new Set(visited);
        nv.add(partId);
        p.bomItems.forEach((b, idx) => collectKeys(b.childPartId, `${prefix}__${b.childPartId}_${idx}`, nv));
      }
    };
    filteredRootParts.forEach((r) => collectKeys(r.id, `root_${r.id}`, new Set()));
    return { allKeys, rows: buildTreeTableRows(filteredRootParts, db.parts, expandedKeys) };
  }, [filteredRootParts, db.parts, expandedKeys]);

  const handleToggleExpand = (rowKey: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(rowKey)) next.delete(rowKey);
      else next.add(rowKey);
      return next;
    });
  };

  const handleExpandAll = () => {
    setExpandedKeys(new Set(allExpandedTreeRows.allKeys));
  };

  const handleCollapseAll = () => {
    setExpandedKeys(new Set());
  };

  const handleToggleRowSelect = (rowKey: string) => {
    setSelectedRowKeys((prev) => {
      const next = new Set(prev);
      if (next.has(rowKey)) next.delete(rowKey);
      else next.add(rowKey);
      return next;
    });
  };

  const handleToggleSelectAllVisible = () => {
    const allChecked =
      visibleRows.length > 0 && visibleRows.every((r) => selectedRowKeys.has(r.rowKey));
    setSelectedRowKeys((prev) => {
      const next = new Set(prev);
      if (allChecked) {
        visibleRows.forEach((r) => next.delete(r.rowKey));
      } else {
        visibleRows.forEach((r) => next.add(r.rowKey));
      }
      return next;
    });
  };

  const handleAssignSingleRow = (row: FlattenedTreeRow) => {
    const scope = collectModalScopeRows(row, db.parts);
    setModalScopeRows(scope);
    setModalTitleContext(
      row.hasChildren
        ? `Cụm chi tiết: ${row.part.partCode} – ${row.part.partName} (${scope.length} hạng mục)`
        : `Chi tiết: ${row.part.partCode} – ${row.part.partName}`
    );
    setModalOpen(true);
  };

  const handleAssignSelected = () => {
    const selectedRows = allExpandedTreeRows.rows.filter((r) => selectedRowKeys.has(r.rowKey));
    if (selectedRows.length === 0) {
      showToast('warning', 'Chưa chọn dòng giao việc', 'Vui lòng tích chọn ít nhất 1 chi tiết hoặc cụm chi tiết.');
      return;
    }

    // Deduplicate child rows if their parent assembly is already selected
    const selectedKeySet = new Set(selectedRows.map((r) => r.rowKey));
    const topSelected = selectedRows.filter((r) => {
      let cur = r.parentRowKey;
      while (cur) {
        if (selectedKeySet.has(cur)) return false;
        const parentObj = allExpandedTreeRows.rows.find((x) => x.rowKey === cur);
        cur = parentObj?.parentRowKey || null;
      }
      return true;
    });

    const combinedScope: FlattenedTreeRow[] = [];
    topSelected.forEach((row) => {
      combinedScope.push(...collectModalScopeRows(row, db.parts));
    });

    setModalScopeRows(combinedScope);
    setModalTitleContext(`Giao việc hàng loạt (${topSelected.length} dòng đã chọn → ${combinedScope.length} hạng mục)`);
    setModalOpen(true);
  };

  const selectedCount = selectedRowKeys.size;

  return (
    <div className="space-y-3">
      {/* Page Header & Quick Link */}
      <div className="bg-white border border-slate-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-[#1B3A6B]">
            Danh sách giao việc sản xuất
          </h2>
          <p className="text-[12.5px] text-slate-600 mt-0.5">
            Theo dõi cơ cấu cụm chi tiết đa cấp, điều chỉnh số lượng đơn hàng và giao việc gia công lên máy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveMenu('lich-phan-bo')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-[#3265B4] bg-[#EEF4FC] border border-[#C8DDF3] rounded hover:bg-[#E1ECFA] transition-colors"
          >
            <CalendarClock className="w-4 h-4" />
            <span>Xem Lịch phân bổ</span>
          </button>
        </div>
      </div>

      {/* Toolbar: Search + 4 Filters + Tree Controls + Batch Assign */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm theo mã hoặc tên chi tiết..."
            className="erp-input !w-[240px]"
          />

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="erp-select !w-[150px]"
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
            value={materialFilter}
            onChange={(e) => setMaterialFilter(e.target.value)}
            className="erp-select !w-[165px]"
            aria-label="Lọc vật liệu"
          >
            <option value="all">Tất cả vật liệu</option>
            {db.materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.materialCode} – {m.materialName}
              </option>
            ))}
          </select>

          <select
            value={partTypeFilter}
            onChange={(e) => setPartTypeFilter(e.target.value as 'all' | 'part' | 'assembly')}
            className="erp-select !w-[140px]"
            aria-label="Lọc loại chi tiết"
          >
            <option value="all">Loại: Tất cả</option>
            <option value="part">Chi tiết</option>
            <option value="assembly">Cụm chi tiết</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="erp-select !w-[175px]"
            aria-label="Lọc trạng thái giao việc"
          >
            <option value="all">Trạng thái: Tất cả</option>
            <option value="Chưa giao việc">Chưa giao việc</option>
            <option value="Đang giao một phần">Đang giao một phần</option>
            <option value="Đã giao việc">Đã giao việc</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExpandAll}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            title="Mở rộng toàn bộ cây BOM"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
            <span>Mở rộng</span>
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12.5px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            title="Thu gọn toàn bộ cây BOM"
          >
            <ChevronsDownUp className="w-3.5 h-3.5" />
            <span>Thu gọn</span>
          </button>

          <button
            type="button"
            onClick={handleAssignSelected}
            disabled={selectedCount === 0}
            className="px-3.5 py-1.5 text-[13px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            Giao việc cho các dòng được chọn {selectedCount > 0 ? `(${selectedCount})` : ''}
          </button>
        </div>
      </div>

      {/* Tree Table */}
      <ProductionPartTreeTable
        paginatedRoots={paginatedRoots}
        allParts={db.parts}
        processStages={db.processStages}
        expandedKeys={expandedKeys}
        onToggleExpand={handleToggleExpand}
        selectedRowKeys={selectedRowKeys}
        allVisibleRows={visibleRows}
        onToggleRowSelect={handleToggleRowSelect}
        onToggleSelectAllVisible={handleToggleSelectAllVisible}
        onChangeOrderQuantity={updatePartOrderQuantity}
        onAssignRow={handleAssignSingleRow}
        currentPage={safePage}
        pageSize={pageSize}
        totalRoots={filteredRootParts.length}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
      />

      {/* Job Assignment Modal */}
      <JobAssignmentModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedRowKeys(new Set());
        }}
        scopeRows={modalScopeRows}
        titleContext={modalTitleContext}
      />
    </div>
  );
};
