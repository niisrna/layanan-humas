import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  LayoutGrid,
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
  formatReporterDisplayName,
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
  isStaffMode: boolean;
  activeTab: 'ringkasan' | 'statistik';
  onTabChange: (tab: 'ringkasan' | 'statistik') => void;
  onToggleStaffMode: () => void;
  onFilterByStatus: (status: ComplaintStatus | 'semua') => void;
  onFilterByCategory: (category: ComplaintCategory) => void;
  onSelectComplaint: (complaint: Complaint) => void;
  onValidateAction: (id: string, state: ValidationState) => void;
}

export function DashboardSummary({
  complaints,
  isStaffMode,
  activeTab,
  onTabChange,
  onToggleStaffMode,
  onFilterByStatus,
  onFilterByCategory,
  onSelectComplaint,
  onValidateAction,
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
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="text-sm font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
            02 — {activeTab === 'ringkasan' ? 'Ringkasan Aduan' : 'Statistik Layanan'}
          </div>
          <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            {activeTab === 'ringkasan'
              ? 'Ringkasan Keluhan Masyarakat'
              : 'Statistik & Kepuasan Layanan'}
          </h2>
          <p className="mt-1.5 text-base text-slate-700 dark:text-slate-300 max-w-2xl">
            {activeTab === 'ringkasan'
              ? 'Pantau angka utama laporan warga dan tiga aduan terbaru yang masuk.'
              : 'Lihat rincian jumlah keluhan per status, rata-rata waktu tanggapan, kepuasan warga, dan sebaran kategori.'}
          </p>
        </div>

        {/* Segmented Tabs: Ringkasan vs Statistik */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            role="tablist"
            aria-label="Tampilan ringkasan atau statistik"
            className="inline-flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ringkasan'}
              onClick={() => onTabChange('ringkasan')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors duration-200 whitespace-nowrap ${
                activeTab === 'ringkasan'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-800 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-700'
              }`}
            >
              {activeTab === 'ringkasan' ? (
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>Ringkasan</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'statistik'}
              onClick={() => onTabChange('statistik')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors duration-200 whitespace-nowrap ${
                activeTab === 'statistik'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-800 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-700'
              }`}
            >
              {activeTab === 'statistik' ? (
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>Statistik</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'ringkasan' ? (
        /* RINGKASAN BERANDA: 3 Angka Ringkas + 3 Aduan Terbaru */
        <div className="space-y-6">
          <div
            aria-label="Ringkasan 3 angka utama keluhan"
            className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-700 overflow-hidden shadow-xs"
          >
            <button
              type="button"
              onClick={() => onFilterByStatus('semua')}
              className="p-5 sm:p-6 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Total Aduan
                </span>
                <FileText
                  className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  <AnimatedNumber value={totalCount} />
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  laporan masuk
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onFilterByStatus('diproses')}
              className="p-5 sm:p-6 text-left hover:bg-amber-50/60 dark:hover:bg-amber-950/30 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  Sedang Diproses
                </span>
                <Clock
                  className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  <AnimatedNumber value={diprosesCount} />
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {pct(diprosesCount)}% ditindaklanjuti
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onFilterByStatus('selesai')}
              className="p-5 sm:p-6 text-left hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                  Selesai
                </span>
                <CheckCircle2
                  className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  <AnimatedNumber value={selesaiCount} />
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {pct(selesaiCount)}% tuntas
                </span>
              </div>
            </button>
          </div>

          {/* 3 Aduan Terbaru */}
          <section className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  3 Keluhan Terbaru Masuk
                </h3>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                  Klik laporan untuk melihat rincian dan timeline penanganan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onToggleStaffMode}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    isStaffMode
                      ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isStaffMode
                        ? 'bg-emerald-300'
                        : 'bg-slate-500 dark:bg-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {isStaffMode ? 'Keluar dari Mode Petugas' : 'Masuk Petugas'}
                  </span>
                </button>
              </div>
            </div>

            {recentComplaints.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Belum ada keluhan masyarakat yang tercatat saat ini. Gunakan tombol Buat Aduan di atas untuk mengirim laporan baru.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-700/80">
                {recentComplaints.map((item) => {
                  const displayReporter = formatReporterDisplayName(
                    item.reporterName,
                    { isStaffMode, isAnonymous: item.isAnonymous }
                  );
                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelectComplaint(item)}
                      className="px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            {item.ticketCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums shrink-0">
                            {formatIndonesianDate(item.createdAt)}
                          </span>
                        </div>
                        <div className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </div>
                        <div className="text-sm text-slate-600 dark:text-slate-300 truncate">
                          {displayReporter} · {item.location}
                        </div>
                      </div>
                      <div
                        className="flex flex-wrap items-center gap-2 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isStaffMode && item.status === 'baru' ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onValidateAction(item.id, 'valid')
                              }
                              className="px-3 py-1.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                            >
                              Valid
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onValidateAction(item.id, 'tidak_valid')
                              }
                              className="px-3 py-1.5 text-sm font-semibold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700 hover:bg-rose-100 dark:hover:bg-rose-900/70 rounded-lg transition-colors whitespace-nowrap"
                            >
                              Tidak valid
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onValidateAction(item.id, 'perlu_info')
                              }
                              className="px-3 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/70 rounded-lg transition-colors whitespace-nowrap"
                            >
                              Minta informasi tambahan
                            </button>
                          </>
                        ) : isStaffMode && item.status === 'tidak_valid' ? (
                          <button
                            type="button"
                            onClick={() =>
                              onValidateAction(item.id, 'perlu_info')
                            }
                            className="px-3 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/70 rounded-lg transition-colors whitespace-nowrap"
                          >
                            Minta informasi tambahan
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectComplaint(item)}
                            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
                          >
                            <StatusIndicator
                              status={item.status}
                              validationState={item.validationState}
                            />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onTabChange('statistik')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
              >
                <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Lihat Statistik Lengkap</span>
              </button>

              <button
                type="button"
                onClick={() => onFilterByStatus('semua')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
              >
                <span>Lihat semua daftar keluhan</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      ) : (
        /* TAB STATISTIK LENGKAP: Semua angka, rata-rata waktu, kepuasan, proporsi, dan kategori */
        <div className="space-y-6">
          <div
            aria-label="Statistik lengkap jumlah keluhan, waktu tanggapan, dan kepuasan"
            className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px sm:bg-slate-300 dark:sm:bg-slate-700 overflow-hidden shadow-xs"
          >
            <button
              type="button"
              onClick={() => onFilterByStatus('semua')}
              className="bg-white dark:bg-slate-900 p-5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Total Aduan
                </span>
                <FileText
                  className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  <AnimatedNumber value={totalCount} />
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  laporan masuk
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onFilterByStatus('baru')}
              className="bg-white dark:bg-slate-900 p-5 text-left hover:bg-blue-50/60 dark:hover:bg-blue-950/40 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-blue-800 dark:text-blue-300">
                  Aduan Baru
                </span>
                <Inbox
                  className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  <AnimatedNumber value={baruCount} />
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {pct(baruCount)}% diperiksa
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onFilterByStatus('diproses')}
              className="bg-white dark:bg-slate-900 p-5 text-left hover:bg-amber-50/60 dark:hover:bg-amber-950/30 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  Sedang Diproses
                </span>
                <Clock
                  className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  <AnimatedNumber value={diprosesCount} />
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {pct(diprosesCount)}% ditindaklanjuti
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onFilterByStatus('selesai')}
              className="bg-white dark:bg-slate-900 p-5 text-left hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                  Aduan Selesai
                </span>
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  <AnimatedNumber value={selesaiCount} />
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {pct(selesaiCount)}% tuntas
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onFilterByStatus('diproses')}
              className="bg-white dark:bg-slate-900 p-5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Rata-rata Waktu Tanggapan
                </span>
                <Timer
                  className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  {averageResponseHours !== null ? (
                    <AnimatedNumber value={averageResponseHours} decimals={1} />
                  ) : (
                    '-'
                  )}
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {averageResponseHours !== null
                    ? `jam (${respondedComplaints.length} tanggapan)`
                    : 'Belum ada tanggapan'}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onFilterByStatus('selesai')}
              className="bg-white dark:bg-slate-900 p-5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Rata-rata Kepuasan
                </span>
                <Star
                  className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  {averageSatisfaction !== null ? (
                    <AnimatedNumber value={averageSatisfaction} decimals={1} />
                  ) : (
                    '-'
                  )}
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {averageSatisfaction !== null
                    ? `/ 5.0 (${ratedComplaints.length} nilai)`
                    : 'Belum ada penilaian'}
                </span>
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Proporsi Status Penanganan */}
            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 sm:p-6 space-y-5 shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Proporsi Status Penanganan
                  </h3>
                  {tidakValidCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onFilterByStatus('tidak_valid')}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-rose-800 dark:text-rose-300 hover:underline tabular-nums"
                    >
                      <AlertCircle className="w-4 h-4" aria-hidden="true" />
                      <span>{tidakValidCount} Tidak valid</span>
                    </button>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                  Perbandingan aduan baru, diproses, tidak valid, dan selesai.
                </p>

                <div className="mt-4 h-3.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex">
                  {totalCount > 0 && (
                    <>
                      <div
                        style={{ width: `${(baruCount / totalCount) * 100}%` }}
                        className="bg-blue-600 transition-all duration-300"
                        title={`Baru: ${baruCount}`}
                      />
                      <div
                        style={{
                          width: `${(diprosesCount / totalCount) * 100}%`,
                        }}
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
                        style={{
                          width: `${(selesaiCount / totalCount) * 100}%`,
                        }}
                        className="bg-emerald-600 transition-all duration-300"
                        title={`Selesai: ${selesaiCount}`}
                      />
                    </>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span
                      className="w-3 h-3 rounded-xs bg-blue-600 shrink-0"
                      aria-hidden="true"
                    />
                    Baru ({baruCount})
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span
                      className="w-3 h-3 rounded-xs bg-amber-500 shrink-0"
                      aria-hidden="true"
                    />
                    Diproses ({diprosesCount})
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span
                      className="w-3 h-3 rounded-xs bg-rose-500 shrink-0"
                      aria-hidden="true"
                    />
                    Tidak valid ({tidakValidCount})
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span
                      className="w-3 h-3 rounded-xs bg-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                    Selesai ({selesaiCount})
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => onFilterByStatus('semua')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <span>Buka daftar semua keluhan</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </section>

            {/* Sebaran per Kategori */}
            <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 sm:p-6 shadow-xs">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Sebaran per Kategori
              </h3>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                Klik kategori untuk menyaring daftar keluhan.
              </p>

              {categoryCounts.length === 0 ? (
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                  Belum ada kategori keluhan yang tercatat.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-700/80">
                  {categoryCounts.map((item) => (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() => onFilterByCategory(item.category)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.category}
                        </div>
                        <div className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                          {item.baru} baru · {item.diproses} diproses ·{' '}
                          {item.selesai} selesai
                        </div>
                      </div>
                      <span className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        {item.total}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
