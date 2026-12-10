import React, { useState, useEffect, useMemo } from 'react';
import { Trash2, Lock } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { ScheduleTask } from '../../types/qtsx';
import { useQtsx } from '../../context/QtsxContext';
import {
  formatDateVi,
  formatTimeOnly,
  fromEpochMinutes,
  getTaskTotalMinutes,
  toEpochMinutes,
} from '../../utils/scheduleHelpers';

interface ScheduleTaskDetailModalProps {
  task: ScheduleTask | null;
  onClose: () => void;
}

export const ScheduleTaskDetailModal: React.FC<ScheduleTaskDetailModalProps> = ({
  task,
  onClose,
}) => {
  const { db, updateScheduleTask, deleteScheduleTask, requestConfirm, showToast } = useQtsx();

  const [machineId, setMachineId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [setupMinutes, setSetupMinutes] = useState(20);
  const [teardownMinutes, setTeardownMinutes] = useState(15);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (task) {
      setMachineId(task.machineId);
      const [d, t] = task.startTime.split('T');
      setStartDate(d || '2026-12-10');
      setStartTime((t || '07:30').slice(0, 5));
      setSetupMinutes(task.setupMinutes);
      setTeardownMinutes(task.teardownMinutes);
      setErrorMsg('');
    }
  }, [task]);

  const stageMap = useMemo(() => {
    const m = new Map<string, string>();
    db.processStages.forEach((s) => m.set(s.id, s.name));
    return m;
  }, [db.processStages]);

  if (!task) return null;

  const isLocked = task.status !== 'Chưa thực hiện';
  const currentMachine = db.machines.find((m) => m.id === task.machineId);

  const previewStartIso = `${startDate}T${startTime}`;
  const previewStartEpoch = toEpochMinutes(previewStartIso);
  const previewSetupEndEpoch = previewStartEpoch + setupMinutes;
  const previewMachEndEpoch = previewSetupEndEpoch + task.machiningMinutes;
  const previewTotalEndEpoch = previewMachEndEpoch + teardownMinutes;
  const totalMinutes = setupMinutes + task.machiningMinutes + teardownMinutes;

  const setupPct = totalMinutes > 0 ? (setupMinutes / totalMinutes) * 100 : 0;
  const machPct = totalMinutes > 0 ? (task.machiningMinutes / totalMinutes) * 100 : 0;
  const tearPct = totalMinutes > 0 ? (teardownMinutes / totalMinutes) * 100 : 0;

  const handleSave = () => {
    if (isLocked) return;
    if (setupMinutes < 0 || teardownMinutes < 0) {
      setErrorMsg('Thời gian lên/xuống khuôn không được âm.');
      return;
    }
    const res = updateScheduleTask(task.id, {
      machineId,
      startTime: previewStartIso,
      setupMinutes,
      teardownMinutes,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'Không thể cập nhật kế hoạch.');
      return;
    }
    showToast('success', `Đã cập nhật kế hoạch ${task.planCode}`);
    onClose();
  };

  const handleDelete = () => {
    if (isLocked) return;
    requestConfirm({
      title: `Xóa kế hoạch ${task.planCode}`,
      message: `Xác nhận gỡ bỏ kế hoạch gia công "${task.partCode} – ${task.partName}" khỏi lịch phân bổ máy?`,
      confirmLabel: 'Xóa kế hoạch',
      danger: true,
      onConfirm: () => {
        const res = deleteScheduleTask(task.id);
        if (res.ok) {
          showToast('success', `Đã xóa kế hoạch ${task.planCode}`);
          onClose();
        } else {
          showToast('error', res.error || 'Không thể xóa kế hoạch');
        }
      },
    });
  };

  const fmtDateTime = (epoch: number) => {
    const iso = fromEpochMinutes(epoch);
    const [d, t] = iso.split('T');
    return `${formatDateVi(d)} ${t}`;
  };

  return (
    <ModalShell
      open={Boolean(task)}
      title={`Chi tiết kế hoạch gia công: ${task.planCode}`}
      subtitle={`${task.partCode} – ${task.partName} • Máy ${currentMachine?.machineCode || ''}`}
      onClose={onClose}
      size="large"
      readOnly={isLocked}
      onSave={isLocked ? undefined : handleSave}
      saveLabel="Lưu thay đổi lịch"
      cancelLabel="Đóng"
      footerExtra={
        !isLocked ? (
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-[12.5px] font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa kế hoạch khỏi lịch</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
            <Lock className="w-3.5 h-3.5" />
            Kế hoạch đang ở trạng thái "{task.status}", không cho phép sửa thời gian/máy.
          </span>
        )
      }
    >
      <div className="space-y-4">
        {/* Summary Grid */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-3.5 grid grid-cols-2 md:grid-cols-4 gap-3 text-[13px]">
          <div>
            <div className="text-[11.5px] text-slate-500">Mã kế hoạch</div>
            <div className="font-mono-code font-bold text-[#1B3A6B]">{task.planCode}</div>
          </div>
          <div>
            <div className="text-[11.5px] text-slate-500">Mã / Tên chi tiết</div>
            <div className="font-semibold text-slate-900">
              <span className="font-mono-code text-[#3265B4]">{task.partCode}</span> – {task.partName}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-slate-500">Công đoạn / Bước gia công</div>
            <div className="font-medium text-slate-800">
              {task.processStageName} • {task.stepName}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-slate-500">Trạng thái thực hiện</div>
            <div className="font-semibold text-slate-900">{task.status}</div>
          </div>
          <div>
            <div className="text-[11.5px] text-slate-500">Máy thực hiện</div>
            <div className="font-medium text-slate-800">
              {currentMachine ? `${currentMachine.machineCode} – ${currentMachine.machineName}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-slate-500">Khuôn sử dụng</div>
            <div className="font-mono-code font-semibold text-slate-800">{task.moldCode}</div>
          </div>
          <div>
            <div className="text-[11.5px] text-slate-500">Số lượng gia công</div>
            <div className="font-bold text-[#1B3A6B] tabular-nums">
              {task.quantity.toLocaleString('vi-VN')} chi tiết
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-slate-500">Tổng thời lượng kế hoạch</div>
            <div className="font-bold text-slate-900 tabular-nums">
              {getTaskTotalMinutes(task)} phút ({(totalMinutes / 60).toFixed(1).replace('.', ',')} giờ)
            </div>
          </div>
        </div>

        {/* 3-Part Visual Bar & Breakdown Table */}
        <div className="border border-slate-200 rounded p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[#1B3A6B]">
              Cơ cấu thời gian thực hiện (Lên khuôn – Gia công – Xuống khuôn)
            </h3>
            <span className="text-[12px] text-slate-500 font-mono-code">
              {formatTimeOnly(previewStartIso)} → {formatTimeOnly(fromEpochMinutes(previewTotalEndEpoch))}
            </span>
          </div>

          <div className="h-8 w-full flex rounded overflow-hidden border border-slate-300 text-[11.5px] font-semibold">
            <div
              style={{ width: `${setupPct}%` }}
              className="bg-[#F59E0B] text-white flex items-center justify-center truncate px-1"
              title={`Lên khuôn: ${setupMinutes} phút`}
            >
              Lên khuôn ({setupMinutes}p)
            </div>
            <div
              style={{ width: `${machPct}%` }}
              className="bg-[#DCEBFB] text-[#1B3A6B] flex items-center justify-center truncate px-2 border-x border-slate-300"
              title={`Gia công: ${task.machiningMinutes} phút`}
            >
              Gia công chính ({task.machiningMinutes} phút)
            </div>
            <div
              style={{ width: `${tearPct}%` }}
              className="bg-[#94A3B8] text-white flex items-center justify-center truncate px-1"
              title={`Xuống khuôn: ${teardownMinutes} phút`}
            >
              Xuống khuôn ({teardownMinutes}p)
            </div>
          </div>

          <table className="w-full border-collapse text-[12.5px] border border-slate-200">
            <thead>
              <tr className="bg-[#3265B4] text-white text-left">
                <th className="px-3 py-2 border-r border-[#275193]">Hoạt động</th>
                <th className="px-3 py-2 border-r border-[#275193]">Bắt đầu</th>
                <th className="px-3 py-2 border-r border-[#275193]">Kết thúc</th>
                <th className="px-3 py-2 text-right">Thời lượng</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <tr className="border-b border-slate-200">
                <td className="px-3 py-2 border-r border-slate-200 font-medium text-amber-800">
                  1. Lên khuôn
                </td>
                <td className="px-3 py-2 border-r border-slate-200">{fmtDateTime(previewStartEpoch)}</td>
                <td className="px-3 py-2 border-r border-slate-200">{fmtDateTime(previewSetupEndEpoch)}</td>
                <td className="px-3 py-2 text-right font-semibold">{setupMinutes} phút</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="px-3 py-2 border-r border-slate-200 font-medium text-[#1B3A6B]">
                  2. Gia công
                </td>
                <td className="px-3 py-2 border-r border-slate-200">{fmtDateTime(previewSetupEndEpoch)}</td>
                <td className="px-3 py-2 border-r border-slate-200">{fmtDateTime(previewMachEndEpoch)}</td>
                <td className="px-3 py-2 text-right font-semibold">{task.machiningMinutes} phút</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="px-3 py-2 border-r border-slate-200 font-medium text-slate-700">
                  3. Xuống khuôn
                </td>
                <td className="px-3 py-2 border-r border-slate-200">{fmtDateTime(previewMachEndEpoch)}</td>
                <td className="px-3 py-2 border-r border-slate-200">{fmtDateTime(previewTotalEndEpoch)}</td>
                <td className="px-3 py-2 text-right font-semibold">{teardownMinutes} phút</td>
              </tr>
              <tr className="bg-[#F8FAFC] font-bold">
                <td className="px-3 py-2 border-r border-slate-200">Tổng thời gian</td>
                <td className="px-3 py-2 border-r border-slate-200">{fmtDateTime(previewStartEpoch)}</td>
                <td className="px-3 py-2 border-r border-slate-200">{fmtDateTime(previewTotalEndEpoch)}</td>
                <td className="px-3 py-2 text-right text-[#3265B4]">{totalMinutes} phút</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Merged Source Plans (if merged) */}
        {task.isMerged && task.mergedSources && task.mergedSources.length > 0 && (
          <div className="border border-slate-200 rounded p-3.5">
            <h3 className="text-[13.5px] font-bold text-[#1B3A6B] mb-2">
              Danh sách kế hoạch nguồn đã gộp ({task.mergedSources.length} kế hoạch)
            </h3>
            <table className="w-full border-collapse text-[12.5px] border border-slate-200">
              <thead>
                <tr className="bg-[#3265B4] text-white text-left">
                  <th className="px-3 py-1.5 border-r border-[#275193]">Mã kế hoạch nguồn</th>
                  <th className="px-3 py-1.5 border-r border-[#275193]">Khuôn</th>
                  <th className="px-3 py-1.5 border-r border-[#275193]">Mã chi tiết</th>
                  <th className="px-3 py-1.5 border-r border-[#275193]">Bước gia công</th>
                  <th className="px-3 py-1.5 border-r border-[#275193] text-right">SL gia công</th>
                  <th className="px-3 py-1.5 text-right">TG gia công (phút)</th>
                </tr>
              </thead>
              <tbody>
                {task.mergedSources.map((src) => (
                  <tr key={src.id} className="border-b border-slate-200">
                    <td className="px-3 py-1.5 border-r border-slate-200 font-mono-code font-semibold text-[#1B3A6B]">
                      {src.planCode}
                    </td>
                    <td className="px-3 py-1.5 border-r border-slate-200 font-mono-code text-slate-700">
                      {src.moldCode || task.moldCode}
                    </td>
                    <td className="px-3 py-1.5 border-r border-slate-200 font-mono-code">
                      {src.partCode}
                    </td>
                    <td className="px-3 py-1.5 border-r border-slate-200">{src.stepName}</td>
                    <td className="px-3 py-1.5 border-r border-slate-200 text-right tabular-nums">
                      {src.quantity.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {src.machiningMinutes} phút
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Multi-cavity Details (if groupType 1 or 2) */}
        {task.cavityDetails && task.cavityDetails.length > 0 && (
          <div className="border border-slate-200 rounded p-3.5">
            <h3 className="text-[13.5px] font-bold text-[#1B3A6B] mb-2">
              Sản lượng đầu ra nhóm khuôn nhiều lòng ({task.groupType === 1 ? 'Hai lòng' : 'Nhiều lòng'})
            </h3>
            <table className="w-full border-collapse text-[12.5px] border border-slate-200">
              <thead>
                <tr className="bg-[#3265B4] text-white text-left">
                  <th className="px-3 py-1.5 border-r border-[#275193]">Mã chi tiết</th>
                  <th className="px-3 py-1.5 border-r border-[#275193]">Tên chi tiết</th>
                  <th className="px-3 py-1.5 border-r border-[#275193]">Bước gia công</th>
                  <th className="px-3 py-1.5 border-r border-[#275193] text-right">Đầu ra/nhịp</th>
                  <th className="px-3 py-1.5 border-r border-[#275193] text-right">SL yêu cầu</th>
                  <th className="px-3 py-1.5 border-r border-[#275193] text-right">SL dự kiến</th>
                  <th className="px-3 py-1.5 text-right">SL dư</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {task.cavityDetails.map((cd) => (
                  <tr key={`${cd.partId}_${cd.stepId}`} className="border-b border-slate-200">
                    <td className="px-3 py-1.5 border-r border-slate-200 font-mono-code font-semibold">
                      {cd.partCode}
                    </td>
                    <td className="px-3 py-1.5 border-r border-slate-200">{cd.partName}</td>
                    <td className="px-3 py-1.5 border-r border-slate-200">{cd.stepName}</td>
                    <td className="px-3 py-1.5 border-r border-slate-200 text-right">{cd.outputPerCycle}</td>
                    <td className="px-3 py-1.5 border-r border-slate-200 text-right">
                      {cd.requiredQty.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-1.5 border-r border-slate-200 text-right font-semibold text-[#1B3A6B]">
                      {cd.projectedQty.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium text-amber-700">
                      +{cd.excessQty.toLocaleString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Editable Adjustment Section */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-3.5">
          <h3 className="text-[13.5px] font-bold text-[#1B3A6B] mb-2.5">
            Điều chỉnh thông số phân bổ
          </h3>

          {errorMsg && (
            <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded text-[12.5px] text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                Máy thực hiện
              </label>
              <select
                value={machineId}
                disabled={isLocked}
                onChange={(e) => setMachineId(e.target.value)}
                className="erp-select"
              >
                {db.machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.machineCode} – {m.machineName} ({stageMap.get(m.processStageId) || ''})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                Ngày bắt đầu
              </label>
              <input
                type="date"
                value={startDate}
                disabled={isLocked}
                onChange={(e) => setStartDate(e.target.value)}
                className="erp-input"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                Giờ bắt đầu
              </label>
              <input
                type="time"
                value={startTime}
                disabled={isLocked}
                onChange={(e) => setStartTime(e.target.value)}
                className="erp-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                  Lên khuôn (phút)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5}
                  value={setupMinutes}
                  disabled={isLocked}
                  onChange={(e) => setSetupMinutes(Number(e.target.value) || 0)}
                  className="erp-input text-right tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                  Xuống khuôn (phút)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5}
                  value={teardownMinutes}
                  disabled={isLocked}
                  onChange={(e) => setTeardownMinutes(Number(e.target.value) || 0)}
                  className="erp-input text-right tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
