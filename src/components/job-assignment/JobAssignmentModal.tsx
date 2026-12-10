import React, { useState, useMemo, useEffect } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { FlattenedTreeRow } from '../../types/qtsx';
import { useQtsx } from '../../context/QtsxContext';

interface JobAssignmentModalProps {
  open: boolean;
  onClose: () => void;
  scopeRows: FlattenedTreeRow[];
  titleContext: string;
}

export const JobAssignmentModal: React.FC<JobAssignmentModalProps> = ({
  open,
  onClose,
  scopeRows,
  titleContext,
}) => {
  const { db, selectedScheduleDate, assignJobsToMachine, showToast, setSelectedScheduleDate } =
    useQtsx();

  const [selectedMachineId, setSelectedMachineId] = useState<string>('');
  const [machineQuery, setMachineQuery] = useState<string>('');
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [targetDate, setTargetDate] = useState<string>(selectedScheduleDate);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const stageMap = useMemo(() => {
    const m = new Map<string, string>();
    db.processStages.forEach((s) => m.set(s.id, s.name));
    return m;
  }, [db.processStages]);

  // Reset form each time modal opens
  useEffect(() => {
    if (open) {
      setTargetDate(selectedScheduleDate);
      setErrorMsg('');
      setDropdownOpen(false);
      // Pre-fill machineQuery if empty, keep machine unassigned until user picks or preselect first compatible
      const primaryStage = scopeRows[0]?.part.primaryProcessStageId;
      const suggested =
        db.machines.find((m) => m.processStageId === primaryStage && m.status !== 'Bảo trì') ||
        db.machines[0];
      if (suggested) {
        setSelectedMachineId(suggested.id);
        setMachineQuery(`${suggested.machineCode} – ${suggested.machineName}`);
      } else {
        setSelectedMachineId('');
        setMachineQuery('');
      }
    }
  }, [open, selectedScheduleDate, scopeRows, db.machines]);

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

  const selectedMachine = db.machines.find((m) => m.id === selectedMachineId);

  const formatDimensions = (row: FlattenedTreeRow): string => {
    const p = row.part;
    if (p.outerDiameter > 0) {
      return `Ø${p.outerDiameter}${p.interDiameter > 0 ? `/Ø${p.interDiameter}` : ''} × ${p.partLength} mm`;
    }
    if (p.partLength > 0 && p.partWidth > 0) {
      return `${p.partLength} × ${p.partWidth} × ${p.partThickness} mm`;
    }
    return p.sectionSpec || '—';
  };

  const handleConfirm = () => {
    if (!selectedMachineId) {
      setErrorMsg('Vui lòng chọn Máy thực hiện trước khi xác nhận giao việc.');
      return;
    }
    if (!targetDate) {
      setErrorMsg('Vui lòng chọn Ngày dự kiến thực hiện.');
      return;
    }

    const res = assignJobsToMachine(scopeRows, selectedMachineId, targetDate, '07:30');
    setSelectedScheduleDate(targetDate);
    onClose();
    showToast(
      'success',
      `Đã giao ${res.createdCount} kế hoạch lên máy ${selectedMachine?.machineCode || ''}`,
      `Lịch phân bổ đã tự động đồng bộ từ ${res.firstTaskStart.replace('T', ' ')}.`
    );
  };

  const totalPartsCount = scopeRows.reduce((acc, r) => acc + r.totalPartQuantity, 0);

  return (
    <ModalShell
      open={open}
      title="Giao việc gia công cho máy"
      subtitle={titleContext}
      onClose={onClose}
      size="large"
      onSave={handleConfirm}
      saveLabel="Xác nhận giao việc"
      cancelLabel="Hủy"
      footerExtra={
        <span>
          Phạm vi: <strong className="text-slate-700">{scopeRows.length}</strong> dòng chi tiết •
          Tổng SL chi tiết:{' '}
          <strong className="text-[#1B3A6B] tabular-nums">
            {totalPartsCount.toLocaleString('vi-VN')}
          </strong>
        </span>
      }
    >
      <div className="space-y-4">
        {/* Read-only Scope Table */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">
              Danh sách chi tiết cần giao việc (Chỉ đọc)
            </h3>
            <span className="text-[12px] text-slate-600 tabular-nums">
              {scopeRows.length} hạng mục
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded overflow-auto max-h-[340px]">
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#3265B4] text-white text-left">
                  <th className="px-3 py-2 border-b border-r border-[#275193] text-center w-[56px]">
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
                  <th className="px-3 py-2 border-b border-r border-[#275193] whitespace-nowrap">
                    Kích thước
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                    Số lượng/bộ
                  </th>
                  <th className="px-3 py-2 border-b border-r border-[#275193] text-right whitespace-nowrap">
                    Số lượng/đơn hàng
                  </th>
                  <th className="px-3 py-2 border-b border-[#275193] text-right whitespace-nowrap">
                    Số lượng/chi tiết
                  </th>
                </tr>
              </thead>
              <tbody>
                {scopeRows.map((row, idx) => (
                  <tr
                    key={row.rowKey}
                    className={`border-b border-slate-200 ${
                      row.hasChildren ? 'bg-[#F8FAFD]' : 'bg-white'
                    }`}
                  >
                    <td className="px-3 py-2 border-r border-slate-200 text-center tabular-nums text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 font-mono-code font-semibold text-[#1B3A6B] whitespace-nowrap">
                      <span style={{ paddingLeft: `${row.level * 14}px` }}>
                        {row.level > 0 ? '└ ' : ''}
                        {row.part.partCode}
                      </span>
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 text-slate-800">
                      <span style={{ paddingLeft: `${row.level * 10}px` }}>
                        {row.part.partName}
                      </span>
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                      {stageMap.get(row.part.primaryProcessStageId) || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap text-slate-700">
                      {row.part.materialCode} – {row.part.materialName}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 whitespace-nowrap tabular-nums text-slate-700">
                      {formatDimensions(row)}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 text-right tabular-nums text-slate-800">
                      {row.quantityPerSet.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 text-right tabular-nums text-slate-800">
                      {row.orderQuantity.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-bold text-[#1B3A6B]">
                      {row.totalPartQuantity.toLocaleString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Single Machine Selector & Schedule Target outside the table */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-4">
          <h3 className="text-[13.5px] font-bold text-[#1B3A6B] mb-3">
            Thông tin phân bổ máy thực hiện
          </h3>

          {errorMsg && (
            <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded text-[12.5px] text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Searchable Single Select: Máy thực hiện * */}
            <div className="md:col-span-8 relative">
              <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
                Máy thực hiện <span className="text-red-600">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={machineQuery}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setMachineQuery(e.target.value);
                    setDropdownOpen(true);
                    if (!e.target.value.trim()) setSelectedMachineId('');
                  }}
                  placeholder="Nhập mã máy hoặc tên máy để tìm..."
                  className="erp-input pr-8"
                />
                <button
                  type="button"
                  onClick={() => setDropdownOpen((o) => !o)}
                  className="absolute right-0 top-0 bottom-0 px-2.5 text-slate-500 hover:text-slate-800"
                  aria-label="Mở danh sách máy"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              {dropdownOpen && (
                <div className="absolute left-0 right-0 mt-1 z-30 bg-white border border-slate-300 rounded shadow-lg max-h-[210px] overflow-y-auto">
                  {filteredMachines.length === 0 ? (
                    <div className="px-3 py-2.5 text-[12.5px] text-slate-500">
                      Không tìm thấy máy phù hợp.
                    </div>
                  ) : (
                    filteredMachines.map((m) => {
                      const active = m.id === selectedMachineId;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedMachineId(m.id);
                            setMachineQuery(`${m.machineCode} – ${m.machineName}`);
                            setDropdownOpen(false);
                            setErrorMsg('');
                          }}
                          className={`w-full px-3 py-2 text-left text-[12.5px] flex items-center justify-between gap-2 border-b border-slate-100 last:border-b-0 hover:bg-[#EEF4FC] ${
                            active ? 'bg-[#E6F0FA] font-semibold text-[#1B3A6B]' : 'text-slate-700'
                          }`}
                        >
                          <div className="truncate">
                            <span className="font-mono-code font-semibold">{m.machineCode}</span> –{' '}
                            <span>{m.machineName}</span>
                            <span className="ml-2 text-[11.5px] text-slate-500">
                              ({stageMap.get(m.processStageId) || 'Khác'} • {m.tonnage}T)
                            </span>
                          </div>
                          {active && <Check className="w-4 h-4 text-[#3265B4] shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {selectedMachine && (
                <p className="mt-1.5 text-[12px] text-slate-600">
                  Công đoạn máy:{' '}
                  <strong className="text-slate-800">
                    {stageMap.get(selectedMachine.processStageId) || '—'}
                  </strong>{' '}
                  • Công suất:{' '}
                  <strong className="text-slate-800 tabular-nums">
                    {selectedMachine.tonnage} tấn
                  </strong>{' '}
                  • Vị trí: {selectedMachine.location}
                </p>
              )}
            </div>

            <div className="md:col-span-4">
              <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
                Ngày thực hiện dự kiến <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="erp-input"
              />
              <p className="mt-1.5 text-[11.5px] text-slate-500">
                Hệ thống tự động xếp vào khung thời gian trống trên máy trong ngày đã chọn.
              </p>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
