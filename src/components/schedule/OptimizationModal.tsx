import React, { useState, useEffect } from 'react';
import { ModalShell } from '../common/ModalShell';
import { OptimizationConfig, OptimizationGoal } from '../../types/qtsx';
import { useQtsx } from '../../context/QtsxContext';

interface OptimizationModalProps {
  open: boolean;
  initialDate: string;
  onClose: () => void;
  onRunOptimize: (config: OptimizationConfig) => void;
}

const GOAL_OPTIONS: { value: OptimizationGoal; title: string; desc: string }[] = [
  {
    value: 'reduce_mold_changes',
    title: 'Giảm số lần thay khuôn (Lên/Xuống khuôn)',
    desc: 'Tự động gom các kế hoạch dùng cùng khuôn đứng liền kề hoặc gộp mẻ để giảm thời gian lên/xuống khuôn.',
  },
  {
    value: 'reduce_idle_time',
    title: 'Giảm thời gian chờ trống máy',
    desc: 'Dồn lịch các kế hoạch chưa thực hiện để lấp đầy các khoảng trống xen kẽ giữa các ca trong ngày.',
  },
  {
    value: 'minimize_makespan',
    title: 'Rút ngắn tổng thời gian hoàn thành (Makespan)',
    desc: 'Sắp xếp các lệnh lớn sớm nhất có thể và tận dụng máy trống cùng công đoạn để hoàn thành sớm trong ngày.',
  },
  {
    value: 'balance_load',
    title: 'Cân bằng tải giữa các máy cùng công đoạn',
    desc: 'Điều chuyển kế hoạch từ máy quá tải sang máy cùng công đoạn và đủ lực dập đang nhàn rỗi.',
  },
];

export const OptimizationModal: React.FC<OptimizationModalProps> = ({
  open,
  initialDate,
  onClose,
  onRunOptimize,
}) => {
  const { db } = useQtsx();

  const [targetDate, setTargetDate] = useState(initialDate);
  const [machineScope, setMachineScope] = useState<'all' | string>('all');
  const [goal, setGoal] = useState<OptimizationGoal>('reduce_mold_changes');
  const [keepInProgressAndDone, setKeepInProgressAndDone] = useState(true);
  const [respectStepOrder, setRespectStepOrder] = useState(true);
  const [suggestMergeCompatible, setSuggestMergeCompatible] = useState(true);
  const [allowCompatibleMachineSwitch, setAllowCompatibleMachineSwitch] = useState(true);

  useEffect(() => {
    if (open) {
      setTargetDate(initialDate);
    }
  }, [open, initialDate]);

  const handleRun = () => {
    onRunOptimize({
      targetDate,
      machineScope,
      goal,
      keepInProgressAndDone,
      respectStepOrder,
      suggestMergeCompatible,
      allowCompatibleMachineSwitch,
    });
  };

  return (
    <ModalShell
      open={open}
      title="Thiết lập tối ưu lịch gia công"
      subtitle="Cấu hình mục tiêu và ràng buộc để hệ thống đề xuất phương án sắp xếp tối ưu trước khi áp dụng"
      onClose={onClose}
      size="medium"
      onSave={handleRun}
      saveLabel="Chạy tối ưu gia công"
      cancelLabel="Hủy"
    >
      <div className="space-y-4">
        {/* Scope Configuration */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
              Ngày tối ưu lịch
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="erp-input"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
              Phạm vi máy áp dụng
            </label>
            <select
              value={machineScope}
              onChange={(e) => setMachineScope(e.target.value)}
              className="erp-select"
            >
              <option value="all">Toàn bộ danh sách máy ({db.machines.length} máy)</option>
              {db.machines.map((m) => (
                <option key={m.id} value={m.id}>
                  Chỉ máy {m.machineCode} – {m.machineName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Goal Selection */}
        <div className="border border-slate-200 rounded p-3.5">
          <h3 className="text-[13.5px] font-bold text-[#1B3A6B] mb-2.5">
            Mục tiêu ưu tiên tối ưu
          </h3>
          <div className="space-y-2">
            {GOAL_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={`flex items-start gap-2.5 p-2.5 rounded border cursor-pointer transition-colors ${
                  goal === opt.value
                    ? 'bg-[#EEF4FC] border-[#3265B4]'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="optGoal"
                  checked={goal === opt.value}
                  onChange={() => setGoal(opt.value)}
                  className="mt-0.5 accent-[#3265B4]"
                />
                <div>
                  <div className="text-[13px] font-semibold text-slate-900">{opt.title}</div>
                  <div className="text-[12px] text-slate-600 mt-0.5">{opt.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Constraints */}
        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-3.5">
          <h3 className="text-[13.5px] font-bold text-[#1B3A6B] mb-2.5">
            Ràng buộc điều độ sản xuất
          </h3>
          <div className="space-y-2 text-[13px] text-slate-800">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={keepInProgressAndDone}
                onChange={(e) => setKeepInProgressAndDone(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#3265B4]"
              />
              <span>Giữ nguyên các kế hoạch đang thực hiện hoặc đã hoàn thành</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={respectStepOrder}
                onChange={(e) => setRespectStepOrder(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#3265B4]"
              />
              <span>Không phá vỡ thứ tự bước gia công (Bước 1 → Bước 2 → ...)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={suggestMergeCompatible}
                onChange={(e) => setSuggestMergeCompatible(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#3265B4]"
              />
              <span>Tự động gộp các kế hoạch cùng khuôn, cùng chi tiết và bước gia công</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowCompatibleMachineSwitch}
                onChange={(e) => setAllowCompatibleMachineSwitch(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#3265B4]"
              />
              <span>Cho phép điều chuyển sang máy dự phòng cùng công đoạn và đủ tải trọng</span>
            </label>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
