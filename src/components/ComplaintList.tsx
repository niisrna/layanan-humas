import { FormEvent, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  HelpCircle,
  Inbox,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  COMPLAINT_CATEGORIES,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  ValidationState,
  formatIndonesianDate,
  getActiveFlowLabel,
} from '../types/complaint';
import { StatusIndicator, UrgencyIndicator } from './StatusIndicator';
import { CompactTimelineTrack } from './StatusTimeline';

interface ComplaintListProps {
  complaints: Complaint[];
  statusFilter: ComplaintStatus | 'semua';
  categoryFilter: ComplaintCategory | 'semua';
  externalTicketLookup?: string | null;
  onStatusFilterChange: (status: ComplaintStatus | 'semua') => void;
  onCategoryFilterChange: (category: ComplaintCategory | 'semua') => void;
  onSelectComplaint: (complaint: Complaint) => void;
  onValidateAction: (id: string, state: ValidationState) => void;
  onNavigateToForm: () => void;
}

function getPlainStatusPresentation(complaint: Complaint) {
  if (complaint.status === 'selesai') {
    return {
      label: 'Selesai',
      description:
        'Keluhan Anda sudah selesai ditangani dan catatan penyelesaiannya telah dicatat.',
      boxClass: 'bg-emerald-50 border-emerald-200 text-emerald-950',
      badgeClass: 'text-emerald-700',
      icon: CheckCircle2,
    };
  }
  if (complaint.status === 'tidak_valid') {
    return {
      label: 'Tidak valid · Butuh informasi tambahan',
      description:
        'Data aduan masih kurang jelas. Silakan buka rincian untuk melihat atau melengkapi informasi tambahan.',
      boxClass: 'bg-rose-50 border-rose-200 text-rose-950',
      badgeClass: 'text-rose-700',
      icon: AlertCircle,
    };
  }
  if (complaint.status === 'diproses') {
    return {
      label: 'Sedang ditangani',
      description: complaint.assignedDivision
        ? `Aduan Anda sedang ditangani oleh ${complaint.assignedDivision}.`
        : 'Aduan Anda sedang ditindaklanjuti oleh bagian terkait.',
      boxClass: 'bg-amber-50 border-amber-200 text-amber-950',
      badgeClass: 'text-amber-700',
      icon: Clock,
    };
  }
  if (complaint.validationState === 'perlu_info') {
    return {
      label: 'Butuh informasi tambahan',
      description:
        'Petugas meminta data tambahan agar aduan Anda bisa segera diperiksa kembali pada tahap Diverifikasi.',
      boxClass: 'bg-amber-50 border-amber-200 text-amber-950',
      badgeClass: 'text-amber-800',
      icon: HelpCircle,
    };
  }
  if (complaint.validationState === 'valid') {
    return {
      label: 'Sedang diperiksa',
      description:
        'Aduan Anda sudah dinyatakan valid dan sedang disiapkan untuk diteruskan ke bagian terkait.',
      boxClass: 'bg-indigo-50 border-indigo-200 text-indigo-950',
      badgeClass: 'text-indigo-700',
      icon: Clock,
    };
  }
  return {
    label: 'Diterima · Belum terverifikasi',
    description:
      'Aduan Anda sudah diterima sistem dan berstatus Belum terverifikasi hingga diperiksa oleh staf Humas.',
    boxClass: 'bg-blue-50 border-blue-200 text-blue-950',
    badgeClass: 'text-blue-700',
    icon: Inbox,
  };
}

export function ComplaintList({
  complaints,
  statusFilter,
  categoryFilter,
  externalTicketLookup,
  onStatusFilterChange,
  onCategoryFilterChange,
  onSelectComplaint,
  onValidateAction,
  onNavigateToForm,
}: ComplaintListProps) {
  const prefersReducedMotion = useReducedMotion();
  const [ticketLookupInput, setTicketLookupInput] = useState('');
  const [checkedTicketCode, setCheckedTicketCode] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  useEffect(() => {
    if (externalTicketLookup) {
      setTicketLookupInput(externalTicketLookup);
      setCheckedTicketCode(externalTicketLookup);
    }
  }, [externalTicketLookup]);

  const checkedComplaint = useMemo(() => {
    if (!checkedTicketCode) return null;
    const normalized = checkedTicketCode.trim().toLowerCase();
    return (
      complaints.find((c) => c.ticketCode.toLowerCase() === normalized) ?? null
    );
  }, [complaints, checkedTicketCode]);

  const handleCheckTicketSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = ticketLookupInput.trim();
    if (!cleaned) {
      setCheckedTicketCode(null);
      return;
    }
    setCheckedTicketCode(cleaned);
  };

  const counts = useMemo(
    () => ({
      semua: complaints.length,
      baru: complaints.filter((c) => c.status === 'baru').length,
      diproses: complaints.filter((c) => c.status === 'diproses').length,
      tidak_valid: complaints.filter((c) => c.status === 'tidak_valid').length,
      selesai: complaints.filter((c) => c.status === 'selesai').length,
    }),
    [complaints]
  );

  const filteredComplaints = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return complaints
      .filter((item) => {
        if (statusFilter !== 'semua' && item.status !== statusFilter) {
          return false;
        }
        if (categoryFilter !== 'semua' && item.category !== categoryFilter) {
          return false;
        }
        if (!query) {
          return true;
        }
        return (
          item.ticketCode.toLowerCase().includes(query) ||
          item.title.toLowerCase().includes(query) ||
          item.reporterName.toLowerCase().includes(query) ||
          item.location.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          (item.assignedDivision ?? '').toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const timeA = new Date(a.createdAt).getTime();
        const timeB = new Date(b.createdAt).getTime();
        return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
      });
  }, [complaints, statusFilter, categoryFilter, searchQuery, sortOrder]);

  const hasActiveFilters =
    statusFilter !== 'semua' ||
    categoryFilter !== 'semua' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setSearchQuery('');
    onStatusFilterChange('semua');
    onCategoryFilterChange('semua');
  };

  const tabs: {
    key: ComplaintStatus | 'semua';
    label: string;
    count: number;
  }[] = [
    { key: 'semua', label: 'Semua', count: counts.semua },
    { key: 'baru', label: 'Baru', count: counts.baru },
    { key: 'diproses', label: 'Diproses', count: counts.diproses },
    { key: 'tidak_valid', label: 'Tidak valid', count: counts.tidak_valid },
    { key: 'selesai', label: 'Selesai', count: counts.selesai },
  ];

  const sampleTickets = complaints.slice(0, 3);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-semibold text-blue-700 font-mono tabular-nums">
            04 — Cek Status
          </div>
          <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Cek Status &amp; Daftar Keluhan
          </h2>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
            Masukkan nomor tiket Anda untuk melihat status dengan cepat, atau telusuri seluruh daftar keluhan di bawah ini.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateToForm}
          className="px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          + Buat Aduan
        </button>
      </div>

      {/* Quick Ticket Number Lookup */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <form
          onSubmit={handleCheckTicketSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1">
            <label
              htmlFor="ticket-lookup-input"
              className="block text-sm font-semibold text-slate-900 mb-1.5"
            >
              Nomor Tiket Aduan
            </label>
            <input
              id="ticket-lookup-input"
              type="text"
              value={ticketLookupInput}
              onChange={(e) => {
                setTicketLookupInput(e.target.value);
                if (!e.target.value.trim()) {
                  setCheckedTicketCode(null);
                }
              }}
              placeholder="Contoh: ADU-2026-041"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Cek Status Tiket
          </button>
        </form>

        {sampleTickets.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>Coba nomor tiket:</span>
            {sampleTickets.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setTicketLookupInput(sample.ticketCode);
                  setCheckedTicketCode(sample.ticketCode);
                }}
                className="font-mono font-medium text-blue-700 hover:underline"
              >
                {sample.ticketCode}
              </button>
            ))}
          </div>
        )}

        {checkedTicketCode && checkedComplaint && (
          (() => {
            const info = getPlainStatusPresentation(checkedComplaint);
            const StatusIcon = info.icon;
            return (
              <div
                className={`border rounded-xl p-4 sm:p-5 space-y-3.5 ${info.boxClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                    <span className="font-mono font-semibold">
                      {checkedComplaint.ticketCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <UrgencyIndicator urgency={checkedComplaint.urgency} />
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums opacity-80">
                      {formatIndonesianDate(checkedComplaint.createdAt)}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${info.badgeClass}`}
                  >
                    <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{info.label}</span>
                  </span>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="text-sm sm:text-base font-bold break-words">
                    {checkedComplaint.title}
                  </div>
                  <div className="flex items-start gap-1.5 text-xs opacity-90">
                    <MapPin
                      className="w-3.5 h-3.5 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="break-words">
                      {checkedComplaint.category} · {checkedComplaint.location}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-black/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1 max-w-md">
                    <CompactTimelineTrack complaint={checkedComplaint} />
                    <div className="text-xs font-medium break-words">
                      Tahap saat ini: {getActiveFlowLabel(checkedComplaint)}
                    </div>
                    <p className="text-xs leading-relaxed opacity-90 break-words">
                      {info.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectComplaint(checkedComplaint)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-white border border-slate-300 text-slate-900 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 w-full sm:w-auto"
                  >
                    <span>Detail &amp; Timeline</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()
        )}

        {checkedTicketCode && !checkedComplaint && (
          <div className="border border-rose-200 bg-rose-50 text-rose-900 rounded-xl p-4 text-xs">
            Nomor tiket <strong className="font-mono">{checkedTicketCode}</strong> tidak ditemukan. Periksa kembali penulisan kode tiket Anda (contoh: <span className="font-mono">ADU-2026-041</span>).
          </div>
        )}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Interactive Pill Status Filter Tabs (wrap cleanly without horizontal scroll) */}
          <div
            role="tablist"
            aria-label="Filter status keluhan"
            className="flex flex-wrap items-center gap-1 p-1.5 bg-slate-100 rounded-2xl lg:rounded-full"
          >
            {tabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onStatusFilterChange(tab.key)}
                  className={`relative px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors duration-200 whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? 'text-blue-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="status-tab-active-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
                      }
                      className="absolute inset-0 bg-white rounded-full shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  <span
                    className={`relative z-10 text-[11px] font-semibold tabular-nums transition-colors duration-200 ${
                      active ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search + Category + Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor tiket, nama, lokasi..."
                aria-label="Cari keluhan"
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                onCategoryFilterChange(
                  e.target.value as ComplaintCategory | 'semua'
                )
              }
              aria-label="Filter kategori keluhan"
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="semua">Semua Kategori</option>
              {COMPLAINT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={(e) =>
                setSortOrder(e.target.value as 'newest' | 'oldest')
              }
              aria-label="Urutkan keluhan"
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
            </select>
          </div>
        </div>

        {/* Result Summary Line */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
          <span className="tabular-nums">
            Menampilkan {filteredComplaints.length} dari {complaints.length}{' '}
            keluhan
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-blue-700 hover:text-blue-800 font-medium"
            >
              Reset filter
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredComplaints.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            {complaints.length === 0
              ? 'Belum ada data keluhan'
              : 'Tidak ada keluhan yang sesuai pencarian'}
          </p>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            {complaints.length === 0
              ? 'Mulai catat laporan masyarakat pertama melalui formulir Buat Aduan.'
              : 'Coba periksa kembali nomor tiket atau atur ulang filter status dan kategori.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Tampilkan Semua
              </button>
            ) : null}
            <button
              type="button"
              onClick={onNavigateToForm}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              + Buat Aduan
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Laptop / Desktop Table (muat 100% lebar layar tanpa geser ke samping) */}
          <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="w-[13%] py-3 px-3.5">No. Tiket</th>
                  <th className="w-[31%] py-3 px-3.5">Keluhan &amp; Lokasi</th>
                  <th className="w-[14%] py-3 px-3.5">Pelapor</th>
                  <th className="w-[20%] py-3 px-3.5">Status &amp; Tahap</th>
                  <th className="w-[22%] py-3 px-3.5 text-right">
                    Tindak Lanjut
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredComplaints.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onSelectComplaint(item)}
                    className="hover:bg-blue-50/35 transition-colors cursor-pointer group"
                  >
                    <td className="py-3.5 px-3.5 align-top">
                      <div className="font-mono text-xs font-semibold text-slate-800 truncate">
                        {item.ticketCode}
                      </div>
                      <div className="mt-1">
                        <UrgencyIndicator urgency={item.urgency} />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                        {formatIndonesianDate(item.createdAt)}
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5 align-top min-w-0">
                      <div className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2 break-words leading-snug">
                        {item.title}
                      </div>
                      <div className="mt-1 text-xs text-slate-500 line-clamp-2 break-words leading-relaxed">
                        {item.category} · {item.location}
                      </div>
                      {(item.complaintKind || item.assignedDivision) && (
                        <div className="mt-1 text-xs text-blue-700 truncate">
                          {item.complaintKind ?? '-'} ·{' '}
                          {item.assignedDivision ?? '-'}
                        </div>
                      )}
                      {item.rating && (
                        <div className="mt-1 inline-flex items-center gap-1 text-xs text-amber-700 tabular-nums">
                          <Star
                            className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item.rating.score}/5</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3.5 align-top min-w-0">
                      <div className="text-slate-800 font-medium line-clamp-2 break-words leading-snug">
                        {item.reporterName}
                      </div>
                      <div
                        title={item.reporterContact}
                        className="mt-0.5 text-xs text-slate-500 truncate"
                      >
                        {item.reporterContact}
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5 align-top min-w-0">
                      <div className="space-y-1.5">
                        <StatusIndicator
                          status={item.status}
                          validationState={item.validationState}
                        />
                        <CompactTimelineTrack complaint={item} />
                        <div className="text-xs text-slate-600 line-clamp-2 break-words leading-snug">
                          {getActiveFlowLabel(item)}
                        </div>
                      </div>
                    </td>

                    <td
                      className="py-3.5 px-3.5 align-top text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-col items-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectComplaint(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                        >
                          <span>Detail &amp; Timeline</span>
                          <ChevronRight
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        </button>

                        {item.status === 'baru' && (
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onValidateAction(item.id, 'valid')}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
                            >
                              <ShieldCheck
                                className="w-3 h-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Valid</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onValidateAction(item.id, 'tidak_valid')
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md transition-colors whitespace-nowrap"
                            >
                              <AlertCircle
                                className="w-3 h-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Tidak valid</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onValidateAction(item.id, 'perlu_info')
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
                            >
                              <HelpCircle
                                className="w-3 h-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Minta info tambahan</span>
                            </button>
                          </div>
                        )}

                        {item.status === 'tidak_valid' && (
                          <button
                            type="button"
                            onClick={() =>
                              onValidateAction(item.id, 'perlu_info')
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
                          >
                            <HelpCircle
                              className="w-3 h-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Minta informasi tambahan</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* HP & Tablet Responsive Cards (tersusun ke bawah tanpa geser ke samping) */}
          <div className="lg:hidden space-y-3">
            {filteredComplaints.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div
                  onClick={() => onSelectComplaint(item)}
                  className="space-y-2.5 cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span className="font-mono font-semibold text-slate-800">
                        {item.ticketCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatIndonesianDate(item.createdAt)}</span>
                    </div>
                    <StatusIndicator
                      status={item.status}
                      validationState={item.validationState}
                    />
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 leading-snug break-words">
                    {item.title}
                  </h3>

                  <div className="flex items-start gap-1.5 text-xs text-slate-600">
                    <MapPin
                      className="w-3.5 h-3.5 mt-0.5 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="break-words">
                      {item.location} ·{' '}
                      <span className="text-slate-500">{item.category}</span>
                    </span>
                  </div>

                  {item.assignedDivision && (
                    <div className="text-xs text-blue-700 break-words">
                      {item.complaintKind} · {item.assignedDivision}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                    <span>Pelapor: {item.reporterName}</span>
                    <span aria-hidden="true">·</span>
                    <UrgencyIndicator urgency={item.urgency} />
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <CompactTimelineTrack complaint={item} />
                    <div className="text-xs font-medium text-slate-700 break-words">
                      Tahap saat ini: {getActiveFlowLabel(item)}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectComplaint(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap w-full sm:w-auto"
                  >
                    <span>Detail &amp; Timeline</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>

                  {item.status === 'baru' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onValidateAction(item.id, 'valid')}
                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                      >
                        Valid
                      </button>
                      <button
                        type="button"
                        onClick={() => onValidateAction(item.id, 'tidak_valid')}
                        className="px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md"
                      >
                        Tidak valid
                      </button>
                      <button
                        type="button"
                        onClick={() => onValidateAction(item.id, 'perlu_info')}
                        className="px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md"
                      >
                        Minta informasi tambahan
                      </button>
                    </div>
                  )}

                  {item.status === 'tidak_valid' && (
                    <button
                      type="button"
                      onClick={() => onValidateAction(item.id, 'perlu_info')}
                      className="px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md self-start sm:self-auto"
                    >
                      Minta informasi tambahan
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
