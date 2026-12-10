import React, { useState, useMemo, useEffect } from 'react';
import { CalendarClock, Plus, Trash2 } from 'lucide-react';
import { useQtsx } from '../../context/QtsxContext';
import { JobAssignmentRecord, TaskExecutionStatus } from '../../types/qtsx';
import { formatDateVi } from '../../utils/scheduleHelpers';
import { JobAssignmentModal } from './JobAssignmentModal';

interface ResolvedJobRow {
  record: JobAssignmentRecord;
  liveStatus: TaskExecutionStatus;
  liveMachineId: string;
  machineLabel: string;
  isMergedOnSchedule: boolean;
}

const STATUS_BADGE_MAP: Record<TaskExecutionStatus, string> = {
  'Chờ phân bổ': 'bg-amber-50 text-amber-800 border-amber-300',
  'Chưa thực hiện': 'bg-slate-100 text-slate-700 border-slate-300',
  'Đang thực hiện': 'bg-sky-50 text-[#1B3A6B] border-sky-300',
  'Đã hoàn thành': 'bg-emerald-50 text-emerald-800 border-emerald-300',
};

export const JobAssignmentPage: React.FC = () => {
  const {
    db,
    deleteJobAssignment,
    setActiveMenu,
    setSelectedScheduleDate,
    requestConfirm,
    showToast,
  } = useQtsx();

  // Toolbar filters
  const [searchText, setSearchText] = useState('');
  const [machineFilter, setMachineFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Add Assignment Modal
  const [addModalOpen, setAddModalOpen] = useState(false);

  const machineMap = useMemo(() => {
    const map = new Map<string, string>();
    db.machines.forEach((m) => {
      map.set(m.id, `${m.machineCode} – ${m.machineName}`);
    });
    return map;
  }, [db.machines]);

  const taskMap = useMemo(() => {
    const map = new Map<string, (typeof db.scheduleTasks)[number]>();
    db.scheduleTasks.forEach((t) => map.set(t.id, t));
    return map;
  }, [db.scheduleTasks]);

  const resolvedRows = useMemo<ResolvedJobRow[]>(() => {
    return db.jobAssignments.map((rec) => {
      const linkedTasks = rec.linkedTaskIds
        .map((tid) => taskMap.get(tid))
        .filter((t): t is NonNullable<typeof t> => Boolean(t));

      let liveStatus: TaskExecutionStatus = rec.status;
      if (linkedTasks.length > 0) {
        if (linkedTasks.some((t) => t.status === 'Đang thực hiện')) liveStatus = 'Đang thực hiện';
        else if (linkedTasks.every((t) => t.status === 'Đã hoàn thành')) liveStatus = 'Đã hoàn thành';
        else if (linkedTasks.some((t) => t.status === 'Chờ phân bổ')) liveStatus = 'Chờ phân bổ';
        else liveStatus = 'Chưa thực hiện';
      }

      const liveMachineId = linkedTasks[0]?.machineId || rec.machineId;
      const machineLabel = machineMap.get(liveMachineId) || 'Chưa gán máy';
      const isMergedOnSchedule = linkedTasks.some((t) => Boolean(t.isMerged));

      return {
        record: rec,
        liveStatus,
        liveMachineId,
        machineLabel,
        isMergedOnSchedule,
      };
    });
  }, [db.jobAssignments, taskMap, machineMap]);

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return resolvedRows.filter(({ record, liveStatus, liveMachineId }) => {
      if (q) {
        const matchCode = record.partCode.toLowerCase().includes(q);
        const matchName = record.partName.toLowerCase().includes(q);
        const matchJobCode = record.assignmentCode.toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchJobCode) return false;
      }
      if (machineFilter !== 'all' && liveMachineId !== machineFilter) return false;
      if (stageFilter !== 'all' && record.processStageId !== stageFilter) return false;
      if (dateFilter && record.assignedDate !== dateFilter) return false;
      if (statusFilter !== 'all' && liveStatus !== statusFilter) return false;
      return true;
    });
  }, [resolvedRows, searchText, machineFilter, stageFilter, dateFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, machineFilter, stageFilter, dateFilter, statusFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage, pageSize]);

  const handleViewOnSchedule = (rec: JobAssignmentRecord) => {
    setSelectedScheduleDate(rec.assignedDate);
    setActiveMenu('lich-phan-bo');
  };

  const handleDeleteAssignment = (rec: JobAssignmentRecord) => {
    requestConfirm({
      title: `Xóa công việc ${rec.assignmentCode}`,
      message: `Xác nhận xóa công việc "${rec.partCode} – ${rec.partName}" và kế hoạch tương ứng trên Lịch phân bổ?`,
      confirmLabel: 'Xóa',
      danger: true,
      onConfirm: () => {
        const res = deleteJobAssignment(rec.id);
        if (res.ok) showToast('success', `Đã xóa công việc ${rec.assignmentCode}`);
        else showToast('error', res.error || 'Không thể xóa công việc');
      },
    });
  };

  return (
    <div className="space-y-3">
      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-[#1B3A6B]">Quản lý giao việc</h2>
          <p className="text-[12.5px] text-slate-600 mt-0.5">
            Danh sách các công việc gia công chi tiết đã được tạo và đồng bộ trực tiếp sang Lịch phân bổ máy.
          </p>
        </div>
        <div className="text-[12.5px] text-slate-500 tabular-nums">
          Tổng số công việc: <strong className="text-slate-800">{filteredRows.length}</strong>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[300px]">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm theo mã chi tiết, tên chi tiết..."
            className="erp-input !w-[240px]"
          />

          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="erp-select !w-[205px]"
            aria-label="Lọc máy thực hiện"
          >
            <option value="all">Tất cả máy thực hiện</option>
            {db.machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.machineCode} – {m.machineName}
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="erp-select !w-[165px]"
            aria-label="Lọc công đoạn"
          >
            <option value="all">Tất cả công đoạn</option>
            {db.processStages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="erp-input !w-[150px]"
              aria-label="Lọc ngày giao việc"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="h-[34px] px-2 text-[12px] text-slate-600 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                title="Hiển thị tất cả ngày"
              >
                Tất cả ngày
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="erp-select !w-[165px]"
            aria-label="Lọc trạng thái"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="Chờ phân bổ">Chờ phân bổ</option>
            <option value="Chưa thực hiện">Chưa thực hiện</option>
            <option value="Đang thực hiện">Đang thực hiện</option>
            <option value="Đã hoàn thành">Đã hoàn thành</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 text-[13px] font-semibold text-white bg-[#3265B4] rounded hover:bg-[#275193] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm giao việc</span>
        </button>
      </div>

      {/* 14-Column Flat Job Assignment Table */}
      <div className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
        <div className="overflow-auto max-h-[calc(100vh-268px)] min-h-[340px]">
          <table className="w-max min-w-full border-collapse text-[13px]">
            <thead className="sticky top-0 z-30">
              <tr className="bg-[#3265B4] text-white text-left">
                <th className="sticky left-0 z-40 bg-[#3265B4] w-[56px] min-w-[56px] px-2.5 py-2.5 border-b border-r border-[#275193] text-center font-semibold">
                  STT
                </th>
                <th className="sticky left-[56px] z-40 bg-[#3265B4] w-[132px] min-w-[132px] px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap">
                  Mã giao việc
                </th>
                <th className="sticky left-[188px] z-40 bg-[#3265B4] w-[140px] min-w-[140px] px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap">
                  Mã chi tiết
                </th>
                <th className="sticky left-[328px] z-40 bg-[#3265B4] w-[235px] min-w-[235px] px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap shadow-[2px_0_4px_-2px_rgba(0,0,0,0.22)]">
                  Tên chi tiết
                </th>
                <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap">
                  Công đoạn
                </th>
                <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap">
                  Vật liệu
                </th>
                <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap">
                  Kích thước
                </th>
                <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold text-right whitespace-nowrap">
                  Số lượng chi tiết
                </th>
                <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold text-right whitespace-nowrap">
                  Số lượng/bộ
                </th>
                <th className="px-2.5 py-2.5 border-b border-r border-[#275193] font-semibold text-right whitespace-nowrap">
                  Số lượng/đơn hàng
                </th>
                <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap">
                  Máy thực hiện
                </th>
                <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold text-center whitespace-nowrap">
                  Ngày giao việc
                </th>
                <th className="px-3 py-2.5 border-b border-r border-[#275193] font-semibold whitespace-nowrap">
                  Trạng thái
                </th>
                <th className="sticky right-0 z-40 bg-[#3265B4] w-[104px] min-w-[104px] px-3 py-2.5 border-b border-l border-[#275193] text-center font-semibold whitespace-nowrap shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.22)]">
                  Thao tác
                </th>
              </tr>
            </thead>

            <tbody>
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-6 py-12 text-center text-slate-500">
                    Chưa có công việc nào được giao hoặc không khớp điều kiện lọc.
                  </td>
                </tr>
              ) : (
                paginatedRows.map(({ record, liveStatus, machineLabel, isMergedOnSchedule }, idx) => {
                  const rowNum = (safePage - 1) * pageSize + idx + 1;
                  const rowBg = idx % 2 === 1 ? 'bg-[#F9FBFD]' : 'bg-white';
                  const canDelete =
                    !isMergedOnSchedule &&
                    (liveStatus === 'Chưa thực hiện' || liveStatus === 'Chờ phân bổ');

                  const traceabilityHint = [
                    record.batchCode ? `Lần giao: ${record.batchCode}` : null,
                    record.sourceAssemblyCode
                      ? `Cụm gốc: ${record.sourceAssemblyCode}${
                          record.sourceAssemblyName ? ` – ${record.sourceAssemblyName}` : ''
                        }`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' • ');

                  return (
                    <tr
                      key={record.id}
                      className={`${rowBg} hover:bg-[#E7F0FB] transition-colors border-b border-slate-200`}
                    >
                      {/* STT */}
                      <td
                        className={`sticky left-0 z-20 ${rowBg} w-[56px] min-w-[56px] px-2.5 py-2 border-r border-slate-200 text-center tabular-nums text-[12.5px] text-slate-600`}
                      >
                        {rowNum}
                      </td>

                      {/* Mã giao việc */}
                      <td
                        className={`sticky left-[56px] z-20 ${rowBg} w-[132px] min-w-[132px] px-3 py-2 border-r border-slate-200 font-mono-code text-[12.5px] font-semibold text-[#1B3A6B] whitespace-nowrap`}
                        title={traceabilityHint || undefined}
                      >
                        {record.assignmentCode}
                      </td>

                      {/* Mã chi tiết */}
                      <td
                        className={`sticky left-[188px] z-20 ${rowBg} w-[140px] min-w-[140px] px-3 py-2 border-r border-slate-200 font-mono-code text-[12.5px] font-semibold text-slate-900 whitespace-nowrap`}
                      >
                        {record.partCode}
                      </td>

                      {/* Tên chi tiết */}
                      <td
                        className={`sticky left-[328px] z-20 ${rowBg} w-[235px] min-w-[235px] px-3 py-2 border-r border-slate-200 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)] text-slate-800`}
                      >
                        <div className="truncate" title={record.partName}>
                          {record.partName}
                        </div>
                      </td>

                      {/* Công đoạn */}
                      <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                        {record.processStageName}
                      </td>

                      {/* Vật liệu */}
                      <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                        {record.materialCode}
                      </td>

                      {/* Kích thước */}
                      <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap tabular-nums text-slate-700">
                        {record.dimensions}
                      </td>

                      {/* Số lượng chi tiết */}
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-800">
                        {record.quantity.toLocaleString('vi-VN')}
                      </td>

                      {/* Số lượng/bộ */}
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums text-slate-800">
                        {record.quantityPerSet.toLocaleString('vi-VN')}
                      </td>

                      {/* Số lượng/đơn hàng */}
                      <td className="px-2.5 py-2 border-r border-slate-200 text-right tabular-nums font-bold text-[#3265B4]">
                        {record.orderQuantity.toLocaleString('vi-VN')}
                      </td>

                      {/* Máy thực hiện */}
                      <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-800">
                        {machineLabel}
                      </td>

                      {/* Ngày giao việc */}
                      <td className="px-3 py-2 border-r border-slate-200 text-center font-mono-code text-[12.5px] text-slate-700 whitespace-nowrap">
                        {formatDateVi(record.assignedDate)}
                      </td>

                      {/* Trạng thái */}
                      <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11.5px] font-medium rounded border ${
                            STATUS_BADGE_MAP[liveStatus] ||
                            'bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {liveStatus}
                        </span>
                      </td>

                      {/* Thao tác */}
                      <td
                        className={`sticky right-0 z-20 ${rowBg} w-[104px] min-w-[104px] px-2.5 py-1.5 border-l border-slate-200 text-center shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.12)]`}
                      >
                        <div className="inline-flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleViewOnSchedule(record)}
                            className="p-1.5 text-[#3265B4] hover:bg-[#DCEBFB] rounded"
                            title="Xem trên Lịch phân bổ"
                          >
                            <CalendarClock className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAssignment(record)}
                              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                              title="Xóa công việc giao"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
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
          <div className="tabular-nums">
            Hiển thị{' '}
            <strong className="text-slate-800">
              {filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filteredRows.length)}
            </strong>{' '}
            / <strong className="text-slate-800">{filteredRows.length}</strong> công việc
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span>Số dòng/trang:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-7 px-2 border border-slate-300 rounded bg-white text-slate-800 text-[12.5px]"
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
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Trước
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCurrentPage(p)}
                  className={`w-7 h-7 rounded text-[12.5px] font-medium tabular-nums border ${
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
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Sau
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add Job Assignment Modal */}
      <JobAssignmentModal open={addModalOpen} onClose={() => setAddModalOpen(false)} />
    </div>
  );
};
