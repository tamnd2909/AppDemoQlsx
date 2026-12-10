import React from 'react';
import { ModalShell } from '../common/ModalShell';
import { formatDateVi } from '../../utils/scheduleHelpers';

interface OptimizationModalProps {
  open: boolean;
  targetDate: string;
  pendingCount: number;
  onClose: () => void;
  onConfirm: () => void;
}

export const OptimizationModal: React.FC<OptimizationModalProps> = ({
  open,
  targetDate,
  pendingCount,
  onClose,
  onConfirm,
}) => {
  return (
    <ModalShell
      open={open}
      title="Xác nhận tối ưu gia công"
      subtitle={`Ngày phân bổ đang xem: ${formatDateVi(targetDate)}`}
      onClose={onClose}
      size="small"
      onSave={onConfirm}
      saveLabel="Xác nhận tối ưu"
      cancelLabel="Hủy"
    >
      <div className="space-y-3 text-[13.5px] text-slate-700 leading-relaxed">
        <p>
          Bạn có chắc chắn muốn thực hiện tối ưu lịch gia công tự động cho ngày{' '}
          <strong className="text-[#1B3A6B]">{formatDateVi(targetDate)}</strong>?
        </p>

        <div className="bg-[#F4F7FB] border border-[#D8E3F0] rounded p-3 text-[12.5px] text-slate-600 space-y-1">
          <div>
            • Số kế hoạch chưa thực hiện trong ngày:{' '}
            <strong className="text-[#3265B4] tabular-nums">{pendingCount} kế hoạch</strong>
          </div>
          <div>
            • Hệ thống tự động gom nhóm theo khuôn, lấp khoảng trống chờ máy và cân bằng tải mà vẫn giữ nguyên các kế hoạch đang thực hiện hoặc đã hoàn thành.
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
