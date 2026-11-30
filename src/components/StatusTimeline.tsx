import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Check, Clock } from 'lucide-react';
import {
  Complaint,
  FLOW_STEPS,
  formatIndonesianDateTime,
  formatIndonesianTime,
} from '../types/complaint';

interface StatusTimelineProps {
  complaint: Complaint;
}

function getProgressMeta(complaint: Complaint): {
  ratio: number;
  barColor: string;
} {
  if (complaint.status === 'tidak_valid') {
    return { ratio: 2 / 7, barColor: 'bg-rose-500' };
  }
  if (complaint.status === 'selesai' || complaint.currentFlowStep > 7) {
    return { ratio: 1, barColor: 'bg-emerald-600' };
  }
  const completedOrActive = Math.max(1, Math.min(7, complaint.currentFlowStep));
  return {
    ratio: completedOrActive / 7,
    barColor: 'bg-blue-600',
  };
}

function getVerticalLineRatio(complaint: Complaint): {
  ratio: number;
  colorClass: string;
} {
  const totalSegments = FLOW_STEPS.length - 1; // 6 segments between 7 dots
  if (complaint.status === 'tidak_valid') {
    return {
      ratio: 1 / totalSegments,
      colorClass: 'bg-rose-500',
    };
  }
  if (complaint.status === 'selesai' || complaint.currentFlowStep > 7) {
    return {
      ratio: 1,
      colorClass: 'bg-emerald-600',
    };
  }
  const activeIndex = Math.max(
    0,
    Math.min(totalSegments, complaint.currentFlowStep - 1)
  );
  return {
    ratio: activeIndex / totalSegments,
    colorClass: 'bg-blue-600',
  };
}

interface CompactTimelineTrackProps {
  complaint: Complaint;
}

export function CompactTimelineTrack({ complaint }: CompactTimelineTrackProps) {
  const prefersReducedMotion = useReducedMotion();
  const { ratio, barColor } = getProgressMeta(complaint);

  return (
    <div className="w-full space-y-1">
      <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
        <motion.div
          className={`h-full w-full origin-left rounded-full ${barColor}`}
          initial={false}
          animate={{ scaleX: ratio }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.45, ease: [0.16, 1, 0.3, 1] }
          }
        />
      </div>
    </div>
  );
}

export function StatusTimeline({ complaint }: StatusTimelineProps) {
  const prefersReducedMotion = useReducedMotion();
  const { ratio, barColor } = getProgressMeta(complaint);
  const verticalLine = getVerticalLineRatio(complaint);
  const completedCount =
    complaint.currentFlowStep > 7
      ? 7
      : Math.max(0, complaint.currentFlowStep - 1);

  return (
    <div className="space-y-6">
      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">
            Progres Tahapan ({completedCount}/7 selesai)
          </span>
          <span className="font-medium text-slate-500 tabular-nums">
            {Math.round(ratio * 100)}%
          </span>
        </div>

        <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
          <motion.div
            key={`${complaint.id}-${complaint.currentFlowStep}-${complaint.status}`}
            className={`h-full w-full origin-left rounded-full ${barColor}`}
            initial={prefersReducedMotion ? { scaleX: ratio } : { scaleX: 0 }}
            animate={{ scaleX: ratio }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.7, ease: [0.16, 1, 0.3, 1] }
            }
          />
        </div>
      </div>

      {/* 7-Stage Vertical Timeline (matching Cara Kerja vertical line + glowing dots) */}
      <div className="relative">
        {/* Continuous vertical track spanning from step 1 dot center to step 7 dot center */}
        <div
          aria-hidden="true"
          className="absolute left-[13px] top-3.5 bottom-3.5 w-0.5 bg-slate-200 rounded-full overflow-hidden"
        >
          <motion.div
            key={`vline-${complaint.id}-${complaint.currentFlowStep}-${complaint.status}`}
            className={`w-full h-full origin-top rounded-full ${verticalLine.colorClass}`}
            initial={
              prefersReducedMotion
                ? { scaleY: verticalLine.ratio }
                : { scaleY: 0 }
            }
            animate={{ scaleY: verticalLine.ratio }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.75, ease: [0.16, 1, 0.3, 1] }
            }
          />
        </div>

        <ol className="relative space-y-5">
          {FLOW_STEPS.map((step, index) => {
            const stepNumber = index + 1;
            const isCompleted = stepNumber < complaint.currentFlowStep;
            const isCurrent = stepNumber === complaint.currentFlowStep;
            const isInvalidAtVerify =
              isCurrent &&
              step.id === 'diverifikasi' &&
              complaint.status === 'tidak_valid';
            const timestamp = complaint.stepTimestamps[step.id];

            const nodeDelay = prefersReducedMotion ? 0 : index * 0.08;

            return (
              <li key={step.id} className="relative flex items-start gap-3.5">
                {/* Stage Dot */}
                {isCompleted ? (
                  <motion.span
                    aria-label="Selesai"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { scale: 0.85, opacity: 0.6 }
                    }
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.25,
                      delay: nodeDelay,
                    }}
                    className="relative z-10 w-7 h-7 rounded-full bg-emerald-600 text-white ring-4 ring-white flex items-center justify-center shrink-0"
                  >
                    <Check
                      className="w-4 h-4 stroke-[2.5]"
                      aria-hidden="true"
                    />
                  </motion.span>
                ) : isInvalidAtVerify ? (
                  <motion.span
                    aria-label="Tidak valid"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { scale: 0.85, opacity: 0.6 }
                    }
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.25,
                      delay: nodeDelay,
                    }}
                    className="relative z-10 w-7 h-7 rounded-full bg-rose-600 text-white ring-4 ring-rose-100 flex items-center justify-center shrink-0"
                  >
                    <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  </motion.span>
                ) : isCurrent ? (
                  <motion.span
                    aria-label="Sedang berjalan"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { scale: 0.85, opacity: 0.6 }
                    }
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.25,
                      delay: nodeDelay,
                    }}
                    className="relative z-10 w-7 h-7 rounded-full bg-blue-700 text-white ring-4 ring-blue-100 flex items-center justify-center shrink-0"
                  >
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.span>
                ) : (
                  <span
                    aria-label="Menunggu"
                    className="relative z-10 w-7 h-7 rounded-full bg-slate-100 border border-slate-300 ring-4 ring-white text-slate-400 text-xs font-semibold tabular-nums flex items-center justify-center shrink-0"
                  >
                    {stepNumber}
                  </span>
                )}

                {/* Stage Text */}
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span
                      className={`text-sm leading-snug ${
                        isCompleted
                          ? 'font-semibold text-slate-900'
                          : isInvalidAtVerify
                            ? 'font-semibold text-rose-700'
                            : isCurrent
                              ? 'font-semibold text-blue-700'
                              : 'font-medium text-slate-400'
                      }`}
                    >
                      {step.label}
                    </span>

                    {isCompleted && timestamp && (
                      <span className="text-xs font-medium text-emerald-700 tabular-nums shrink-0">
                        {formatIndonesianTime(timestamp)} WIB
                      </span>
                    )}

                    {isInvalidAtVerify && (
                      <span className="text-xs font-semibold text-rose-700 shrink-0">
                        Tidak valid · Perlu info tambahan
                      </span>
                    )}

                    {isCurrent && !isInvalidAtVerify && (
                      <span className="text-xs font-semibold text-blue-700 shrink-0">
                        Sedang berjalan
                      </span>
                    )}

                    {!isCompleted && !isCurrent && (
                      <span className="text-xs text-slate-400 shrink-0">
                        Menunggu
                      </span>
                    )}
                  </div>

                  {/* Extra contextual info per stage */}
                  {isCompleted && timestamp && (
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      Selesai pada {formatIndonesianDateTime(timestamp)}
                    </div>
                  )}

                  {step.id === 'diverifikasi' &&
                    isCurrent &&
                    complaint.validationState === 'perlu_info' && (
                      <div className="mt-1 text-xs text-amber-700">
                        Menunggu pelapor melengkapi data tambahan yang diminta.
                      </div>
                    )}

                  {step.id === 'koordinasi' &&
                    (isCompleted || isCurrent) &&
                    complaint.assignedDivision && (
                      <div className="mt-1 text-xs text-slate-600">
                        Divisi:{' '}
                        <span className="font-medium text-slate-800">
                          {complaint.assignedDivision}
                        </span>
                        {complaint.complaintKind
                          ? ` · ${complaint.complaintKind}`
                          : ''}
                      </div>
                    )}

                  {step.id === 'tanggapan_dikirim' &&
                    isCompleted &&
                    complaint.officerNote && (
                      <p className="mt-1 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 leading-relaxed">
                        “{complaint.officerNote}”
                      </p>
                    )}

                  {step.id === 'penilaian' &&
                    isCompleted &&
                    complaint.rating && (
                      <div className="mt-1 text-xs text-slate-600">
                        Rating:{' '}
                        <span className="font-semibold text-amber-600 tabular-nums">
                          {complaint.rating.score}/5 bintang
                        </span>
                        {complaint.rating.comment
                          ? ` — “${complaint.rating.comment}”`
                          : ''}
                      </div>
                    )}

                  {step.id === 'evaluasi' &&
                    isCompleted &&
                    complaint.evaluationSummary && (
                      <div className="mt-1 text-xs text-emerald-700">
                        {complaint.evaluationSummary}
                      </div>
                    )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Activity Log */}
      {complaint.timeline.length > 0 && (
        <div className="pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-500 mb-2.5">
            Catatan Aktivitas ({complaint.timeline.length})
          </div>
          <div className="space-y-2">
            {[...complaint.timeline]
              .sort(
                (a, b) =>
                  new Date(b.timestamp).getTime() -
                  new Date(a.timestamp).getTime()
              )
              .map((event) => (
                <div
                  key={event.id}
                  className="text-xs bg-slate-50/80 border border-slate-200/80 rounded-lg px-3 py-2 space-y-0.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {event.title}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                      {formatIndonesianDateTime(event.timestamp)}
                    </span>
                  </div>
                  {event.detail && (
                    <p className="text-slate-600 leading-relaxed">
                      {event.detail}
                    </p>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
