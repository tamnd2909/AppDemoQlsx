import React, { useMemo } from 'react';
import { Machine, ProcessStage, ScheduleTask as ScheduleTaskType } from '../../types/qtsx';
import { DaySlicedSegment, sliceTaskForDay } from '../../utils/scheduleHelpers';
import { ScheduleTask } from './ScheduleTask';

interface MachineGanttChartProps {
  machines: Machine[];
  processStages: ProcessStage[];
  tasks: ScheduleTaskType[];
  targetDate: string;
  compact?: boolean;
  maxHeightClass?: string;
  onSelectTask: (task: ScheduleTaskType) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export const MachineGanttChart: React.FC<MachineGanttChartProps> = ({
  machines,
  processStages,
  tasks,
  targetDate,
  compact = false,
  maxHeightClass = 'max-h-[calc(100vh-305px)]',
  onSelectTask,
}) => {
  const pxPerHour = compact ? 54 : 84;
  const pxPerMin = pxPerHour / 60;
  const timelineWidth = 24 * pxPerHour;
  const leftColWidth = compact ? 185 : 230;
  const rowHeight = compact ? 46 : 60;

  const stageMap = useMemo(() => {
    const m = new Map<string, string>();
    processStages.forEach((s) => m.set(s.id, s.name));
    return m;
  }, [processStages]);

  // Slice all tasks for the selected day and group by machineId
  const segmentsByMachine = useMemo(() => {
    const map = new Map<string, DaySlicedSegment[]>();
    machines.forEach((m) => map.set(m.id, []));
    tasks.forEach((t) => {
      const seg = sliceTaskForDay(t, targetDate);
      if (seg) {
        const list = map.get(t.machineId);
        if (list) list.push(seg);
      }
    });
    map.forEach((list) => list.sort((a, b) => a.dayStartMin - b.dayStartMin));
    return map;
  }, [machines, tasks, targetDate]);

  return (
    <div className="bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
      <div className={`overflow-auto ${maxHeightClass} min-h-[260px]`}>
        <div style={{ width: `${leftColWidth + timelineWidth}px` }}>
          {/* Sticky Top Timeline Header */}
          <div className="sticky top-0 z-30 flex bg-[#3265B4] text-white border-b border-[#275193]">
            {/* Sticky Top-Left Corner */}
            <div
              style={{ width: `${leftColWidth}px`, minWidth: `${leftColWidth}px` }}
              className="sticky left-0 z-40 bg-[#3265B4] px-3 py-2 border-r border-[#275193] flex items-center justify-between shadow-[2px_0_4px_-2px_rgba(0,0,0,0.22)]"
            >
              <span className="text-[12.5px] font-semibold">Máy gia công</span>
              <span className="text-[11px] opacity-85 font-mono-code">00–24h</span>
            </div>

            {/* 24-Hour Time Axis */}
            <div className="flex relative" style={{ width: `${timelineWidth}px` }}>
              {HOURS.map((hr) => (
                <div
                  key={hr}
                  style={{ width: `${pxPerHour}px` }}
                  className="shrink-0 py-2 px-1.5 border-r border-[#275193]/70 text-[11.5px] font-mono-code font-medium text-center"
                >
                  {String(hr).padStart(2, '0')}:00
                </div>
              ))}
            </div>
          </div>

          {/* Machine Rows (ALL machines rendered, including empty rows) */}
          {machines.length === 0 ? (
            <div className="px-6 py-10 text-center text-slate-500 text-[13px]">
              Không có máy nào phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            machines.map((machine, idx) => {
              const rowSegments = segmentsByMachine.get(machine.id) || [];
              const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFCFF]';
              const isMaint = machine.status === 'Bảo trì';

              return (
                <div
                  key={machine.id}
                  style={{ height: `${rowHeight}px` }}
                  className={`flex border-b border-slate-200 ${rowBg} hover:bg-[#F4F8FD] transition-colors`}
                >
                  {/* Sticky Left Machine Cell */}
                  <div
                    style={{ width: `${leftColWidth}px`, minWidth: `${leftColWidth}px` }}
                    className={`sticky left-0 z-20 ${rowBg} px-3 py-1.5 border-r border-slate-200 flex flex-col justify-center shadow-[2px_0_4px_-2px_rgba(15,23,42,0.12)]`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono-code text-[12px] font-bold text-[#1B3A6B]">
                        {machine.machineCode}
                      </span>
                      <span
                        className={`text-[10.5px] font-medium tabular-nums ${
                          rowSegments.length > 0 ? 'text-[#3265B4]' : 'text-slate-400'
                        }`}
                      >
                        {rowSegments.length} KH
                      </span>
                    </div>
                    <div className="text-[12px] font-medium text-slate-800 truncate" title={machine.machineName}>
                      {machine.machineName}
                    </div>
                    {!compact && (
                      <div className="flex items-center justify-between text-[10.5px] text-slate-500">
                        <span className="truncate">
                          {stageMap.get(machine.processStageId) || '—'} • {machine.tonnage}T
                        </span>
                        {isMaint && <span className="text-red-600 font-semibold">Bảo trì</span>}
                      </div>
                    )}
                  </div>

                  {/* Day Timeline Track (00:00 -> 24:00) */}
                  <div
                    className="relative shrink-0"
                    style={{ width: `${timelineWidth}px`, height: `${rowHeight}px` }}
                  >
                    {/* Subtle Shift Tint [07:00..22:00] */}
                    <div
                      className="absolute top-0 bottom-0 bg-[#F8FBFF]/60 pointer-events-none"
                      style={{ left: `${7 * pxPerHour}px`, width: `${15 * pxPerHour}px` }}
                    />

                    {/* Hourly Vertical Gridlines */}
                    <div className="absolute inset-0 flex pointer-events-none">
                      {HOURS.map((hr) => (
                        <div
                          key={hr}
                          style={{ width: `${pxPerHour}px` }}
                          className={`h-full border-r ${
                            hr === 7 || hr === 12 || hr === 17 || hr === 22
                              ? 'border-slate-300/80'
                              : 'border-slate-200/70'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Empty Lane Subtle Guide */}
                    {rowSegments.length === 0 && !compact && (
                      <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                        <span className="text-[11px] text-slate-400 italic">
                          Chưa có kế hoạch trong ngày
                        </span>
                      </div>
                    )}

                    {/* Task Blocks */}
                    {rowSegments.map((seg) => (
                      <ScheduleTask
                        key={`${seg.task.id}_${targetDate}`}
                        segment={seg}
                        pxPerMin={pxPerMin}
                        compact={compact}
                        onSelect={onSelectTask}
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
