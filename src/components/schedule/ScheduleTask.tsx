import React, { useState } from 'react';
import {
  DaySlicedSegment,
  formatTimeOnly,
  fromEpochMinutes,
  getTaskTotalMinutes,
  toEpochMinutes,
} from '../../utils/scheduleHelpers';
import { ScheduleTask as ScheduleTaskType } from '../../types/qtsx';

interface ScheduleTaskProps {
  segment: DaySlicedSegment;
  pxPerMin: number;
  compact?: boolean;
  onSelect: (task: ScheduleTaskType) => void;
}

export const ScheduleTask: React.FC<ScheduleTaskProps> = ({
  segment,
  pxPerMin,
  compact = false,
  onSelect,
}) => {
  const [hoveredPart, setHoveredPart] = useState<'setup' | 'machining' | 'teardown' | null>(null);

  const {
    task,
    dayStartMin,
    dayEndMin,
    setupSliceMin,
    machiningSliceMin,
    teardownSliceMin,
    continuesFromPrevDay,
    continuesToNextDay,
  } = segment;

  const leftPx = dayStartMin * pxPerMin;
  const totalWidthPx = Math.max(18, (dayEndMin - dayStartMin) * pxPerMin);

  const setupW = setupSliceMin * pxPerMin;
  const machW = machiningSliceMin * pxPerMin;
  const tearW = teardownSliceMin * pxPerMin;

  const startEpoch = toEpochMinutes(task.startTime);
  const setupStartStr = formatTimeOnly(task.startTime);
  const setupEndStr = formatTimeOnly(fromEpochMinutes(startEpoch + task.setupMinutes));
  const machEndStr = formatTimeOnly(
    fromEpochMinutes(startEpoch + task.setupMinutes + task.machiningMinutes)
  );
  const tearEndStr = formatTimeOnly(fromEpochMinutes(startEpoch + getTaskTotalMinutes(task)));

  const statusBorder =
    task.status === 'Đang thực hiện'
      ? 'ring-2 ring-emerald-500/70'
      : task.status === 'Đã hoàn thành'
        ? 'opacity-90'
        : '';

  const heightClass = compact ? 'h-[36px] top-[5px]' : 'h-[48px] top-[6px]';

  if (task.status === 'Chờ phân bổ' || (setupSliceMin === 0 && machiningSliceMin === 0 && teardownSliceMin === 0)) {
    return (
      <div
        className={`absolute ${heightClass} flex items-stretch select-none cursor-pointer group z-10 hover:z-30`}
        style={{ left: `${leftPx}px`, width: `${Math.max(130, totalWidthPx)}px` }}
        onClick={() => onSelect(task)}
      >
        <div className="w-full h-full flex flex-col justify-center px-2 rounded-[4px] border border-dashed border-amber-500 bg-amber-50 text-amber-900">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-mono-code text-[11px] font-bold truncate">{task.partCode}</span>
            <span className="text-[10px] font-semibold text-amber-700 shrink-0">Chờ phân bổ</span>
          </div>
          {!compact && (
            <div className="text-[10px] text-amber-800/85 truncate tabular-nums">
              SL: {task.quantity.toLocaleString('vi-VN')} • Thiếu khuôn/chu kỳ
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`absolute ${heightClass} flex items-stretch select-none cursor-pointer group z-10 hover:z-30`}
      style={{ left: `${leftPx}px`, width: `${totalWidthPx}px` }}
      onClick={() => onSelect(task)}
      onMouseLeave={() => setHoveredPart(null)}
    >
      <div
        className={`w-full h-full flex rounded-[4px] overflow-hidden border border-slate-400/70 shadow-xs transition-shadow group-hover:shadow-md ${statusBorder}`}
      >
        {/* 1. Lên khuôn (Amber / Orange) */}
        {setupSliceMin > 0 && (
          <div
            onMouseEnter={() => setHoveredPart('setup')}
            style={{ width: `${setupW}px` }}
            className="h-full bg-[#F59E0B] hover:bg-[#D97706] text-white flex flex-col justify-center items-center px-0.5 border-r border-amber-700/40 shrink-0 overflow-hidden"
          >
            {setupW >= 32 && (
              <span className="text-[10px] font-bold leading-tight truncate">
                {task.setupMinutes}p
              </span>
            )}
          </div>
        )}

        {/* 2. Gia công (Light Blue, segmented when merged) */}
        {machiningSliceMin > 0 && (
          <div
            onMouseEnter={() => setHoveredPart('machining')}
            style={{ width: `${machW}px` }}
            className={`h-full relative flex shrink-0 overflow-hidden transition-colors ${
              task.status === 'Đã hoàn thành'
                ? 'bg-[#E2EDF8] hover:bg-[#D2E3F5] text-slate-700'
                : task.status === 'Đang thực hiện'
                  ? 'bg-[#CBE2FC] hover:bg-[#B8D7FA] text-[#14305B]'
                  : 'bg-[#DCEBFB] hover:bg-[#C9E0F8] text-[#1B3A6B]'
            }`}
          >
            {task.isMerged && task.mergedSources && task.mergedSources.length > 1 ? (
              <div className="w-full h-full flex">
                {task.mergedSources.map((src, idx) => (
                  <div
                    key={src.id}
                    style={{ flexGrow: Math.max(1, src.machiningMinutes) }}
                    className={`h-full flex flex-col justify-center px-1.5 min-w-0 overflow-hidden ${
                      idx < task.mergedSources!.length - 1
                        ? 'border-r border-[#3265B4]/50'
                        : ''
                    } ${idx % 2 === 1 ? 'bg-[#CEE3FA]' : ''}`}
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      {idx === 0 && continuesFromPrevDay && (
                        <span className="text-[10px] font-bold text-[#3265B4] shrink-0">←</span>
                      )}
                      {idx === 0 && (
                        <span className="text-[9.5px] font-bold px-1 rounded bg-[#3265B4] text-white shrink-0">
                          Gộp
                        </span>
                      )}
                      <span className="font-mono-code text-[11px] font-bold truncate">
                        {src.partCode}
                      </span>
                    </div>
                    {!compact && (
                      <div className="text-[10px] leading-tight text-slate-700 truncate tabular-nums">
                        SL: {src.quantity.toLocaleString('vi-VN')} • {src.machiningMinutes}p
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="w-full h-full flex flex-col justify-center px-1.5 min-w-0">
                <div className="relative z-10 flex items-center justify-between gap-1 min-w-0">
                  <div className="flex items-center gap-1 min-w-0">
                    {continuesFromPrevDay && (
                      <span className="text-[10px] font-bold text-[#3265B4] shrink-0">←</span>
                    )}
                    {task.isMerged && (
                      <span className="text-[10px] font-bold px-1 rounded bg-[#3265B4] text-white shrink-0">
                        Gộp
                      </span>
                    )}
                    {(task.groupType === 1 || task.groupType === 2) && (
                      <span className="text-[10px] font-bold px-1 rounded bg-indigo-600 text-white shrink-0">
                        {task.groupType === 1 ? '2L' : 'NL'}
                      </span>
                    )}
                    <span className="font-mono-code text-[11.5px] font-bold truncate">
                      {task.partCode}
                    </span>
                    {!compact && machW >= 165 && (
                      <span className="text-[11px] font-medium truncate opacity-85">
                        – {task.partName}
                      </span>
                    )}
                  </div>
                  {continuesToNextDay && (
                    <span className="text-[10px] font-bold text-[#3265B4] shrink-0">→</span>
                  )}
                </div>

                {!compact && machW >= 65 && (
                  <div className="relative z-10 flex items-center gap-1.5 text-[10.5px] leading-tight text-slate-700 truncate mt-0.5 tabular-nums">
                    <span className="font-semibold">SL: {task.quantity.toLocaleString('vi-VN')}</span>
                    {machW >= 115 && <span className="truncate">• {task.moldCode}</span>}
                    {machW >= 200 && <span className="truncate opacity-80">• {task.stepName}</span>}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. Xuống khuôn (Neutral Gray) */}
        {teardownSliceMin > 0 && (
          <div
            onMouseEnter={() => setHoveredPart('teardown')}
            style={{ width: `${tearW}px` }}
            className="h-full bg-[#94A3B8] hover:bg-[#64748B] text-white flex flex-col justify-center items-center px-0.5 border-l border-slate-500/40 shrink-0 overflow-hidden"
          >
            {tearW >= 28 && (
              <span className="text-[10px] font-bold leading-tight truncate">
                {task.teardownMinutes}p
              </span>
            )}
          </div>
        )}
      </div>

      {/* Crisp Hover Tooltip */}
      {hoveredPart && (
        <div
          className="hidden group-hover:block absolute left-0 bottom-full mb-1.5 z-50 w-[305px] bg-slate-900 text-white rounded p-2.5 shadow-xl pointer-events-none text-[11.5px] leading-snug"
        >
          <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-slate-700">
            <span className="font-mono-code font-bold text-sky-300">
              {task.planCode} • {task.partCode}
            </span>
            <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
              {task.status}
            </span>
          </div>
          <div className="font-medium text-white truncate mb-1">{task.partName}</div>
          <div className="text-slate-300 text-[11px] mb-1.5">
            {task.stepName} • Khuôn: <strong className="text-white">{task.moldCode}</strong> • SL:{' '}
            <strong className="text-white tabular-nums">
              {task.quantity.toLocaleString('vi-VN')}
            </strong>
          </div>
          {task.isMerged && task.mergedSources && task.mergedSources.length > 1 && (
            <div className="space-y-0.5 text-[10.5px] text-sky-200 border-t border-slate-700 pt-1 mb-1">
              {task.mergedSources.map((src) => (
                <div key={src.id} className="truncate">
                  ▸ {src.partCode} ({src.stepName}): SL {src.quantity.toLocaleString('vi-VN')} – {src.machiningMinutes}p
                </div>
              ))}
            </div>
          )}
          <div className="space-y-0.5 text-[11px] tabular-nums border-t border-slate-700 pt-1">
            <div className={hoveredPart === 'setup' ? 'text-amber-300 font-semibold' : 'text-slate-300'}>
              • Lên khuôn: {setupStartStr} – {setupEndStr} ({task.setupMinutes} phút)
            </div>
            <div className={hoveredPart === 'machining' ? 'text-sky-300 font-semibold' : 'text-slate-300'}>
              • Gia công: {setupEndStr} – {machEndStr} ({task.machiningMinutes} phút)
            </div>
            <div className={hoveredPart === 'teardown' ? 'text-slate-100 font-semibold' : 'text-slate-300'}>
              • Xuống khuôn: {machEndStr} – {tearEndStr} ({task.teardownMinutes} phút)
            </div>
            {(continuesFromPrevDay || continuesToNextDay) && (
              <div className="text-amber-200 pt-0.5">
                {continuesFromPrevDay && '← Tiếp nối từ ngày hôm trước. '}
                {continuesToNextDay && 'Tiếp tục sang ngày hôm sau →'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
