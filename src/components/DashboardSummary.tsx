import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  Star,
  Timer,
} from 'lucide-react';
import {
  COMPLAINT_CATEGORIES,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  ValidationState,
  formatIndonesianDate,
} from '../types/complaint';
import { StatusIndicator } from './StatusIndicator';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
}

function AnimatedNumber({ value, decimals = 0 }: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 'some' });
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(
    prefersReducedMotion ? value : 0
  );
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayValue(value);
      return;
    }
    if (!isInView) return;

    if (hasAnimatedRef.current) {
      setDisplayValue(value);
      return;
    }

    hasAnimatedRef.current = true;
    const durationMs = 700;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(value * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [isInView, value, prefersReducedMotion]);

  const formatted =
    decimals > 0
      ? displayValue.toFixed(decimals)
      : Math.round(displayValue).toString();

  return (
    <span ref={ref} className="tabular-nums">
      {formatted}
    </span>
  );
}

interface DashboardSummaryProps {
  complaints: Complaint[];
  onFilterByStatus: (status: ComplaintStatus | 'semua') => void;
  onFilterByCategory: (category: ComplaintCategory) => void;
  onSelectComplaint: (complaint: Complaint) => void;
  onValidateAction: (id: string, state: ValidationState) => void;
  onNavigateToForm: () => void;
}

export function DashboardSummary({
  complaints,
  onFilterByStatus,
  onFilterByCategory,
  onSelectComplaint,
  onValidateAction,
  onNavigateToForm,
}: DashboardSummaryProps) {
  const totalCount = complaints.length;
  const baruCount = complaints.filter((c) => c.status === 'baru').length;
  const diprosesCount = complaints.filter((c) => c.status === 'diproses').length;
  const tidakValidCount = complaints.filter(
    (c) => c.status === 'tidak_valid'
  ).length;
  const selesaiCount = complaints.filter((c) => c.status === 'selesai').length;

  const ratedComplaints = complaints.filter(
    (c) => typeof c.rating?.score === 'number'
  );
  const averageSatisfaction =
    ratedComplaints.length > 0
      ? ratedComplaints.reduce((sum, c) => sum + (c.rating?.score ?? 0), 0) /
        ratedComplaints.length
      : null;

  const respondedComplaints = complaints.filter(
    (c) =>
      typeof c.stepTimestamps.tanggapan_dikirim === 'string' &&
      !Number.isNaN(new Date(c.stepTimestamps.tanggapan_dikirim).getTime()) &&
      !Number.isNaN(new Date(c.createdAt).getTime())
  );
  const averageResponseHours =
    respondedComplaints.length > 0
      ? respondedComplaints.reduce((sum, c) => {
          const start = new Date(c.createdAt).getTime();
          const end = new Date(c.stepTimestamps.tanggapan_dikirim!).getTime();
          const diffHours = Math.max(0.5, (end - start) / (1000 * 60 * 60));
          return sum + diffHours;
        }, 0) / respondedComplaints.length
      : null;

  const pct = (count: number) =>
    totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;

  const categoryCounts = COMPLAINT_CATEGORIES.map((category) => {
    const items = complaints.filter((c) => c.category === category);
    return {
      category,
      total: items.length,
      baru: items.filter((c) => c.status === 'baru').length,
      diproses: items.filter((c) => c.status === 'diproses').length,
      selesai: items.filter((c) => c.status === 'selesai').length,
    };
  }).filter((item) => item.total > 0);

  const recentComplaints = [...complaints]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-semibold text-blue-700 font-mono tabular-nums">
            02 — Ringkasan Aduan
          </div>
          <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Ringkasan Keluhan &amp; Kepuasan Layanan
          </h2>
          <p className="mt-1.5 text-base text-slate-600 max-w-2xl">
            Lihat jumlah keluhan, rata-rata waktu tanggapan petugas, serta nilai kepuasan masyarakat.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onFilterByStatus('semua')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 transition-colors duration-200 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>Lihat semua daftar keluhan</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* 6-Column KPI Summary Strip */}
      <div
        aria-label="Ringkasan jumlah keluhan, waktu tanggapan, dan kepuasan"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px sm:bg-slate-200 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => onFilterByStatus('semua')}
          className="bg-white p-5 text-left hover:bg-slate-50/80 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Total Aduan
            </span>
            <FileText
              className="w-4 h-4 text-slate-400 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              <AnimatedNumber value={totalCount} />
            </span>
            <span className="text-xs text-slate-500">laporan masuk</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFilterByStatus('baru')}
          className="bg-white p-5 text-left hover:bg-blue-50/40 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-blue-700">
              Aduan Baru
            </span>
            <Inbox
              className="w-4 h-4 text-blue-600 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              <AnimatedNumber value={baruCount} />
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {pct(baruCount)}% diperiksa
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFilterByStatus('diproses')}
          className="bg-white p-5 text-left hover:bg-amber-50/40 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-amber-700">
              Sedang Diproses
            </span>
            <Clock
              className="w-4 h-4 text-amber-600 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              <AnimatedNumber value={diprosesCount} />
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {pct(diprosesCount)}% ditindaklanjuti
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFilterByStatus('selesai')}
          className="bg-white p-5 text-left hover:bg-emerald-50/40 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-emerald-700">
              Aduan Selesai
            </span>
            <CheckCircle2
              className="w-4 h-4 text-emerald-600 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              <AnimatedNumber value={selesaiCount} />
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {pct(selesaiCount)}% tuntas
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFilterByStatus('diproses')}
          className="bg-white p-5 text-left hover:bg-slate-50/80 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              Rata-rata Waktu Tanggapan
            </span>
            <Timer
              className="w-4 h-4 text-blue-600 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {averageResponseHours !== null ? (
                <AnimatedNumber value={averageResponseHours} decimals={1} />
              ) : (
                '-'
              )}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {averageResponseHours !== null
                ? `jam (${respondedComplaints.length} tanggapan)`
                : 'Belum ada tanggapan'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onFilterByStatus('selesai')}
          className="bg-white p-5 text-left hover:bg-slate-50/80 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              Rata-rata Kepuasan
            </span>
            <Star
              className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {averageSatisfaction !== null ? (
                <AnimatedNumber value={averageSatisfaction} decimals={1} />
              ) : (
                '-'
              )}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {averageSatisfaction !== null
                ? `/ 5.0 (${ratedComplaints.length} nilai)`
                : 'Belum ada penilaian'}
            </span>
          </div>
        </button>
      </div>

      {/* Main Content Split: Status & Category Breakdown + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Status Proportion & Category Breakdown */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Proporsi Status Penanganan
              </h3>
              {tidakValidCount > 0 && (
                <button
                  type="button"
                  onClick={() => onFilterByStatus('tidak_valid')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline tabular-nums"
                >
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tidakValidCount} Tidak valid</span>
                </button>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Perbandingan aduan baru, diproses, tidak valid, dan selesai.
            </p>

            {/* Stacked Progress Bar */}
            <div className="mt-4 h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
              {totalCount > 0 && (
                <>
                  <div
                    style={{ width: `${(baruCount / totalCount) * 100}%` }}
                    className="bg-blue-600 transition-all duration-300"
                    title={`Baru: ${baruCount}`}
                  />
                  <div
                    style={{ width: `${(diprosesCount / totalCount) * 100}%` }}
                    className="bg-amber-500 transition-all duration-300"
                    title={`Diproses: ${diprosesCount}`}
                  />
                  <div
                    style={{
                      width: `${(tidakValidCount / totalCount) * 100}%`,
                    }}
                    className="bg-rose-500 transition-all duration-300"
                    title={`Tidak valid: ${tidakValidCount}`}
                  />
                  <div
                    style={{ width: `${(selesaiCount / totalCount) * 100}%` }}
                    className="bg-emerald-600 transition-all duration-300"
                    title={`Selesai: ${selesaiCount}`}
                  />
                </>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-blue-600 shrink-0"
                  aria-hidden="true"
                />
                Baru ({baruCount})
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-amber-500 shrink-0"
                  aria-hidden="true"
                />
                Diproses ({diprosesCount})
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-rose-500 shrink-0"
                  aria-hidden="true"
                />
                Tidak valid ({tidakValidCount})
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-emerald-600 shrink-0"
                  aria-hidden="true"
                />
                Selesai ({selesaiCount})
              </span>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h4 className="text-sm font-semibold text-slate-900">
              Sebaran per Kategori
            </h4>
            {categoryCounts.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Belum ada kategori keluhan yang tercatat.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {categoryCounts.map((item) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => onFilterByCategory(item.category)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-800 truncate">
                        {item.category}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {item.baru} baru · {item.diproses} diproses ·{' '}
                        {item.selesai} selesai
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                      {item.total}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Recent Complaints List */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Keluhan Terbaru Masuk
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Klik baris laporan untuk melihat timeline 7 tahap dan rincian penanganan.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToForm}
              className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              + Buat Aduan
            </button>
          </div>

          {recentComplaints.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600">
                Belum ada keluhan masyarakat yang tercatat saat ini.
              </p>
              <button
                type="button"
                onClick={onNavigateToForm}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Buat Aduan Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentComplaints.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectComplaint(item)}
                  className="px-5 py-3.5 hover:bg-slate-50/90 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">
                        {item.ticketCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums shrink-0">
                        {formatIndonesianDate(item.createdAt)}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {item.reporterName} · {item.location}
                    </div>
                  </div>
                  <div
                    className="flex flex-wrap items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {item.status === 'baru' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onValidateAction(item.id, 'valid')}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
                        >
                          Valid
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onValidateAction(item.id, 'tidak_valid')
                          }
                          className="px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md transition-colors whitespace-nowrap"
                        >
                          Tidak valid
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onValidateAction(item.id, 'perlu_info')
                          }
                          className="px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
                        >
                          Minta informasi tambahan
                        </button>
                      </>
                    ) : item.status === 'tidak_valid' ? (
                      <button
                        type="button"
                        onClick={() => onValidateAction(item.id, 'perlu_info')}
                        className="px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
                      >
                        Minta informasi tambahan
                      </button>
                    ) : (
                      <StatusIndicator
                        status={item.status}
                        validationState={item.validationState}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
