import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  HelpCircle,
  Inbox,
  ListChecks,
  MapPin,
  MessageSquareText,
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
  formatReporterDisplayName,
  getActiveFlowLabel,
  getComplaintContactsForLimit,
  normalizeContactKey,
} from '../types/complaint';
import { StatusIndicator, UrgencyIndicator } from './StatusIndicator';
import { CompactTimelineTrack } from './StatusTimeline';

interface ComplaintListProps {
  complaints: Complaint[];
  isStaffMode: boolean;
  onToggleStaffMode: () => void;
  activeSectionTab: 'daftar' | 'tindak_lanjut';
  onSectionTabChange: (tab: 'daftar' | 'tindak_lanjut') => void;
  myComplaintIds: string[];
  onClaimMyComplaints: (ids: string[]) => void;
  onRemoveMyComplaint: (id: string) => void;
  statusFilter: ComplaintStatus | 'semua';
  categoryFilter: ComplaintCategory | 'semua';
  externalTicketLookup?: string | null;
  onStatusFilterChange: (status: ComplaintStatus | 'semua') => void;
  onCategoryFilterChange: (category: ComplaintCategory | 'semua') => void;
  onSelectComplaint: (complaint: Complaint) => void;
  onValidateAction: (id: string, state: ValidationState) => void;
}

function getPlainStatusPresentation(complaint: Complaint) {
  if (complaint.status === 'selesai') {
    return {
      label: 'Selesai',
      description:
        'Keluhan Anda sudah selesai ditangani dan catatan penyelesaiannya telah dicatat.',
      boxClass:
        'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100',
      badgeClass: 'text-emerald-800 dark:text-emerald-300',
      icon: CheckCircle2,
    };
  }
  if (complaint.status === 'tidak_valid') {
    return {
      label: 'Tidak valid · Butuh informasi tambahan',
      description:
        'Data aduan masih kurang jelas. Silakan buka rincian untuk melihat atau melengkapi informasi tambahan.',
      boxClass:
        'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-950 dark:text-rose-100',
      badgeClass: 'text-rose-800 dark:text-rose-300',
      icon: AlertCircle,
    };
  }
  if (complaint.status === 'diproses') {
    return {
      label: 'Sedang ditangani',
      description: complaint.assignedDivision
        ? `Aduan Anda sedang ditangani oleh ${complaint.assignedDivision}.`
        : 'Aduan Anda sedang ditindaklanjuti oleh bagian terkait.',
      boxClass:
        'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100',
      badgeClass: 'text-amber-900 dark:text-amber-300',
      icon: Clock,
    };
  }
  if (complaint.validationState === 'perlu_info') {
    return {
      label: 'Butuh informasi tambahan',
      description:
        'Petugas meminta data tambahan agar aduan Anda bisa segera diperiksa kembali pada tahap Diverifikasi.',
      boxClass:
        'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100',
      badgeClass: 'text-amber-900 dark:text-amber-300',
      icon: HelpCircle,
    };
  }
  if (complaint.validationState === 'valid') {
    return {
      label: 'Sedang diperiksa',
      description:
        'Aduan Anda sudah dinyatakan valid dan sedang disiapkan untuk diteruskan ke bagian terkait.',
      boxClass:
        'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-950 dark:text-indigo-100',
      badgeClass: 'text-indigo-800 dark:text-indigo-300',
      icon: Clock,
    };
  }
  return {
    label: 'Diterima · Belum terverifikasi',
    description:
      'Aduan Anda sudah diterima sistem dan berstatus Belum terverifikasi hingga diperiksa oleh staf Humas.',
    boxClass:
      'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-950 dark:text-blue-100',
    badgeClass: 'text-blue-800 dark:text-blue-300',
    icon: Inbox,
  };
}

export function ComplaintList({
  complaints,
  isStaffMode,
  onToggleStaffMode,
  activeSectionTab,
  onSectionTabChange,
  myComplaintIds,
  onClaimMyComplaints,
  onRemoveMyComplaint,
  statusFilter,
  categoryFilter,
  externalTicketLookup,
  onStatusFilterChange,
  onCategoryFilterChange,
  onSelectComplaint,
  onValidateAction,
}: ComplaintListProps) {
  const [ticketLookupInput, setTicketLookupInput] = useState('');
  const [checkedTicketCode, setCheckedTicketCode] = useState<string | null>(
    null
  );
  const [myClaimInput, setMyClaimInput] = useState('');
  const [myClaimFeedback, setMyClaimFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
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

  const myComplaints = useMemo(() => {
    const idSet = new Set(myComplaintIds);
    return complaints
      .filter((c) => idSet.has(c.id))
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  }, [complaints, myComplaintIds]);

  const staffFollowUpComplaints = useMemo(() => {
    return complaints
      .filter(
        (c) =>
          c.status === 'baru' ||
          c.status === 'diproses' ||
          c.validationState === 'perlu_info' ||
          c.status === 'tidak_valid'
      )
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  }, [complaints]);

  const sampleCitizenTickets = useMemo(() => {
    return complaints
      .filter((c) => c.status === 'diproses' || c.status === 'selesai')
      .slice(0, 3);
  }, [complaints]);

  const handleClaimSubmit = (e: FormEvent) => {
    e.preventDefault();
    const raw = myClaimInput.trim();
    if (!raw) {
      setMyClaimFeedback({
        type: 'error',
        message:
          'Masukkan nomor tiket (misal ADU-2026-040), nomor HP, atau email Anda.',
      });
      return;
    }

    const lower = raw.toLowerCase();
    const contactKey = normalizeContactKey(raw);

    const matched = complaints.filter((c) => {
      if (c.ticketCode.toLowerCase() === lower) return true;
      const contactKeys = getComplaintContactsForLimit(c);
      return contactKey.length >= 5 && contactKeys.includes(contactKey);
    });

    if (matched.length === 0) {
      setMyClaimFeedback({
        type: 'error',
        message:
          'Belum ditemukan aduan yang cocok dengan nomor tiket atau kontak tersebut.',
      });
      return;
    }

    onClaimMyComplaints(matched.map((item) => item.id));
    setMyClaimInput('');
    setMyClaimFeedback({
      type: 'success',
      message: `${matched.length} aduan Anda berhasil ditampilkan di daftar Tindak Lanjut.`,
    });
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
        const reporterMatch = isStaffMode
          ? item.reporterName.toLowerCase().includes(query)
          : formatReporterDisplayName(item.reporterName, {
              isStaffMode: false,
              isAnonymous: item.isAnonymous,
            })
              .toLowerCase()
              .includes(query);

        return (
          item.ticketCode.toLowerCase().includes(query) ||
          item.title.toLowerCase().includes(query) ||
          reporterMatch ||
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
  }, [complaints, statusFilter, categoryFilter, searchQuery, sortOrder, isStaffMode]);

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

  const followUpTabCount = isStaffMode
    ? staffFollowUpComplaints.length
    : myComplaints.length;

  return (
    <div className="space-y-5">
      {/* Header & Section View Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
            04 — {activeSectionTab === 'tindak_lanjut' ? 'Tindak Lanjut' : 'Cek Status'}
          </div>
          <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {activeSectionTab === 'tindak_lanjut'
              ? isStaffMode
                ? 'Tindak Lanjut Petugas'
                : 'Tindak Lanjut Aduan Saya'
              : 'Cek Status & Daftar Keluhan'}
          </h2>
          <p className="mt-1.5 text-base text-slate-700 dark:text-slate-300 max-w-2xl">
            {activeSectionTab === 'tindak_lanjut'
              ? isStaffMode
                ? 'Kelola aduan yang membutuhkan verifikasi, klasifikasi divisi, atau tanggapan resmi petugas.'
                : 'Pantau progres penanganan dan tanggapan resmi petugas khusus untuk aduan milik Anda.'
              : 'Masukkan nomor tiket Anda untuk melihat status dengan cepat, atau telusuri seluruh daftar keluhan di bawah ini.'}
          </p>
        </div>

        {/* Switcher: Cek Status & Daftar vs Tindak Lanjut */}
        <div
          role="tablist"
          aria-label="Pilih tampilan daftar atau tindak lanjut"
          className="inline-flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl self-start lg:self-auto shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSectionTab === 'daftar'}
            onClick={() => onSectionTabChange('daftar')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors duration-200 whitespace-nowrap ${
              activeSectionTab === 'daftar'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-800 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-700'
            }`}
          >
            {activeSectionTab === 'daftar' ? (
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>Cek Status &amp; Daftar</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSectionTab === 'tindak_lanjut'}
            onClick={() => onSectionTabChange('tindak_lanjut')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors duration-200 whitespace-nowrap ${
              activeSectionTab === 'tindak_lanjut'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-800 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-700'
            }`}
          >
            {activeSectionTab === 'tindak_lanjut' ? (
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ListChecks className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>Tindak Lanjut</span>
            <span
              className={`text-sm font-bold tabular-nums ${
                activeSectionTab === 'tindak_lanjut'
                  ? 'text-blue-100'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {followUpTabCount}
            </span>
          </button>
        </div>
      </div>

      {activeSectionTab === 'tindak_lanjut' ? (
        isStaffMode ? (
          /* TAB TINDAK LANJUT - MODE PETUGAS (Aksi petugas muncul di sini) */
          <div className="space-y-4">
            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-700 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-blue-950 dark:text-blue-100">
                Menampilkan <strong>{staffFollowUpComplaints.length} aduan</strong> yang memerlukan verifikasi atau tindak lanjut petugas.
              </div>
              <button
                type="button"
                onClick={onToggleStaffMode}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <span>Keluar dari Mode Petugas</span>
              </button>
            </div>

            {staffFollowUpComplaints.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center shadow-xs">
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Semua aduan telah selesai ditangani
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Tidak ada antrean verifikasi atau tindak lanjut yang tertunda saat ini.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {staffFollowUpComplaints.map((item) => {
                  const info = getPlainStatusPresentation(item);
                  return (
                    <article
                      key={item.id}
                      className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-4 sm:p-5 space-y-3 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                          <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {item.ticketCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <UrgencyIndicator urgency={item.urgency} />
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatIndonesianDate(item.createdAt)}
                          </span>
                        </div>
                        <StatusIndicator
                          status={item.status}
                          validationState={item.validationState}
                        />
                      </div>

                      <div
                        onClick={() => onSelectComplaint(item)}
                        className="space-y-1.5 cursor-pointer"
                      >
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-300 transition-colors break-words">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 break-words">
                          Pelapor:{' '}
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatReporterDisplayName(item.reporterName, {
                              isStaffMode: true,
                              isAnonymous: item.isAnonymous,
                            })}
                          </span>{' '}
                          ({item.reporterContact}) · {item.location}
                        </p>
                        {item.assignedDivision && (
                          <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                            {item.complaintKind} · {item.assignedDivision}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <CompactTimelineTrack complaint={item} />
                        <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          Tahap saat ini: {getActiveFlowLabel(item)} ({info.label})
                        </div>
                      </div>

                      {item.officerNote && (
                        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100">
                          <span className="font-semibold text-blue-900 dark:text-blue-200">
                            Tanggapan tercatat:{' '}
                          </span>
                          {item.officerNote}
                        </div>
                      )}

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectComplaint(item)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/70 border border-blue-300 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/70 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <span>Detail &amp; Timeline</span>
                          <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          {item.status === 'baru' && (
                            <>
                              <button
                                type="button"
                                onClick={() => onValidateAction(item.id, 'valid')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Valid</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onValidateAction(item.id, 'tidak_valid')
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700 hover:bg-rose-100 dark:hover:bg-rose-900/70 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Tidak valid</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onValidateAction(item.id, 'perlu_info')
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/70 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Minta informasi tambahan</span>
                              </button>
                            </>
                          )}

                          {item.status === 'tidak_valid' && (
                            <button
                              type="button"
                              onClick={() =>
                                onValidateAction(item.id, 'perlu_info')
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/70 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Minta informasi tambahan</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* TAB TINDAK LANJUT - TAMPILAN WARGA (Hanya progres & tanggapan aduan milik warga tersebut; ZERO tombol aksi petugas) */
          <div className="space-y-5">
            {/* Kotak Tautkan Aduan Milik Warga */}
            <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 space-y-3.5 shadow-xs">
              <form
                onSubmit={handleClaimSubmit}
                className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
              >
                <div className="flex-1">
                  <label
                    htmlFor="citizen-claim-input"
                    className="block text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5"
                  >
                    Tampilkan Aduan Milik Anda
                  </label>
                  <input
                    id="citizen-claim-input"
                    type="text"
                    value={myClaimInput}
                    onChange={(e) => {
                      setMyClaimInput(e.target.value);
                      if (myClaimFeedback) setMyClaimFeedback(null);
                    }}
                    placeholder="Nomor tiket (ADU-2026-040) atau No. HP / Email"
                    className="w-full px-3.5 py-2.5 text-base bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Tampilkan Progres
                </button>
              </form>

              {myClaimFeedback && (
                <p
                  role="status"
                  className={`text-sm font-medium ${
                    myClaimFeedback.type === 'error'
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {myClaimFeedback.message}
                </p>
              )}

              {sampleCitizenTickets.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  <span>Lihat contoh progres aduan warga:</span>
                  {sampleCitizenTickets.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => {
                        onClaimMyComplaints([sample.id]);
                        setMyClaimFeedback({
                          type: 'success',
                          message: `Menampilkan progres & tanggapan untuk ${sample.ticketCode}.`,
                        });
                      }}
                      className="font-semibold text-blue-700 dark:text-blue-400 hover:underline tabular-nums"
                    >
                      {sample.ticketCode} (
                      {formatReporterDisplayName(sample.reporterName, {
                        isStaffMode: false,
                        isAnonymous: sample.isAnonymous,
                      })}
                      )
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Daftar Progres & Tanggapan Aduan Milik Warga */}
            {myComplaints.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-8 sm:p-10 text-center space-y-2 shadow-xs">
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Belum ada aduan milik Anda yang ditampilkan di sini
                </p>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
                  Aduan yang Anda kirim dari perangkat ini otomatis muncul di halaman ini. Jika Anda melapor dari perangkat lain, masukkan nomor tiket atau nomor HP / email pada kolom di atas untuk melihat progres dan tanggapan resmi petugas.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {myComplaints.map((item) => {
                  const info = getPlainStatusPresentation(item);
                  const StatusIcon = info.icon;
                  const needsReply = item.validationState === 'perlu_info';
                  const canGiveRating =
                    item.currentFlowStep >= 6 && !item.rating;

                  return (
                    <article
                      key={item.id}
                      className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 space-y-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                          <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {item.ticketCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatIndonesianDate(item.createdAt)}
                          </span>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 text-sm font-bold ${info.badgeClass}`}
                        >
                          <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{info.label}</span>
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 break-words">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                          <MapPin
                            className="w-4 h-4 mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="break-words">{item.location}</span>
                        </p>
                      </div>

                      {/* Progres Penanganan */}
                      <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            Progres Penanganan: {getActiveFlowLabel(item)}
                          </span>
                          {item.assignedDivision && (
                            <span className="font-medium text-blue-700 dark:text-blue-400">
                              Unit terkait: {item.assignedDivision}
                            </span>
                          )}
                        </div>
                        <CompactTimelineTrack complaint={item} />
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {info.description}
                        </p>
                      </div>

                      {/* Tanggapan Resmi Petugas */}
                      {item.officerNote ? (
                        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-800 rounded-xl p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-sm font-semibold text-blue-950 dark:text-blue-200">
                            <MessageSquareText
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Tanggapan Resmi Petugas Humas</span>
                          </div>
                          <p className="text-sm sm:text-base text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                            {item.officerNote}
                          </p>
                        </div>
                      ) : item.status === 'tidak_valid' && item.invalidReason ? (
                        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-700 rounded-xl p-4 space-y-1 text-sm text-rose-950 dark:text-rose-200">
                          <div className="font-semibold">
                            Alasan belum dapat diproses:
                          </div>
                          <p className="leading-relaxed">{item.invalidReason}</p>
                        </div>
                      ) : (
                        <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                          Belum ada tanggapan resmi tertulis. Petugas Humas akan menyampaikan tanggapan setelah koordinasi dengan divisi terkait selesai.
                        </div>
                      )}

                      {item.rating && (
                        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                          <Star
                            className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            Penilaian Anda: {item.rating.score}/5 bintang
                            {item.rating.comment ? ` — "${item.rating.comment}"` : ''}
                          </span>
                        </div>
                      )}

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => onSelectComplaint(item)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <span>
                              {needsReply
                                ? 'Lengkapi Informasi Tambahan'
                                : canGiveRating
                                  ? 'Lihat Tanggapan & Beri Penilaian'
                                  : 'Lihat Progres & Timeline'}
                            </span>
                            <ChevronRight
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveMyComplaint(item.id)}
                          className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
                        >
                          Hapus dari daftar
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )
      ) : (
        <>
          {/* Quick Ticket Number Lookup */}
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 space-y-4 shadow-xs">
        <form
          onSubmit={handleCheckTicketSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1">
            <label
              htmlFor="ticket-lookup-input"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5"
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
              placeholder="ADU-2026-041"
              className="w-full px-3.5 py-2.5 text-base bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Cek Status Tiket
          </button>
        </form>

        {sampleTickets.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600 dark:text-slate-300">
            <span>Coba nomor tiket:</span>
            {sampleTickets.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setTicketLookupInput(sample.ticketCode);
                  setCheckedTicketCode(sample.ticketCode);
                }}
                className="font-semibold text-blue-700 dark:text-blue-400 hover:underline tabular-nums"
              >
                {sample.ticketCode}
              </button>
            ))}
          </div>
        )}

        {checkedTicketCode &&
          checkedComplaint &&
          (() => {
            const info = getPlainStatusPresentation(checkedComplaint);
            const StatusIcon = info.icon;
            return (
              <div
                className={`border rounded-xl p-4 sm:p-5 space-y-3.5 ${info.boxClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm min-w-0">
                    <span className="font-bold tabular-nums">
                      {checkedComplaint.ticketCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <UrgencyIndicator urgency={checkedComplaint.urgency} />
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums opacity-90">
                      {formatIndonesianDate(checkedComplaint.createdAt)}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-sm font-bold ${info.badgeClass}`}
                  >
                    <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{info.label}</span>
                  </span>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="text-base font-bold break-words">
                    {checkedComplaint.title}
                  </div>
                  <div className="flex items-start gap-1.5 text-sm opacity-95">
                    <MapPin
                      className="w-4 h-4 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="break-words">
                      {checkedComplaint.category} · {checkedComplaint.location}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-900/15 dark:border-white/15 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1 max-w-md">
                    <CompactTimelineTrack complaint={checkedComplaint} />
                    <div className="text-sm font-semibold break-words">
                      Tahap saat ini: {getActiveFlowLabel(checkedComplaint)}
                    </div>
                    <p className="text-sm leading-relaxed opacity-95 break-words">
                      {info.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectComplaint(checkedComplaint)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 w-full sm:w-auto"
                  >
                    <span>Detail &amp; Timeline</span>
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()}

        {checkedTicketCode && !checkedComplaint && (
          <div className="border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100 rounded-xl p-4 text-sm">
            Nomor tiket <strong>{checkedTicketCode}</strong> tidak ditemukan. Periksa kembali penulisan kode tiket Anda (contoh: ADU-2026-041).
          </div>
        )}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-4 space-y-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Pill Status Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter status keluhan"
            className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl lg:rounded-full"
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
                  className={`px-3.5 py-1.5 text-sm rounded-full transition-colors duration-200 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-blue-600 text-white font-semibold shadow-xs'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-700 font-medium'
                  }`}
                >
                  {active && (
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      active
                        ? 'text-blue-100'
                        : 'text-slate-600 dark:text-slate-300'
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
            <div className="relative flex-1 sm:w-60">
              <Search
                className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tiket, judul, lokasi..."
                aria-label="Cari keluhan"
                className="w-full pl-9 pr-8 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white p-0.5"
                >
                  <X className="w-4 h-4" />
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
              className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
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
              className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
            </select>
          </div>
        </div>

        {/* Result Summary & Staff Mode Toggle Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-sm text-slate-700 dark:text-slate-200 pt-2.5 border-t border-slate-200 dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums font-medium">
              Menampilkan {filteredComplaints.length} dari {complaints.length}{' '}
              keluhan
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold"
              >
                Reset filter
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleStaffMode}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap ${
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

      {/* Empty State */}
      {filteredComplaints.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center shadow-xs">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {complaints.length === 0
              ? 'Belum ada data keluhan'
              : 'Tidak ada keluhan yang sesuai pencarian'}
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            {complaints.length === 0
              ? 'Mulai catat laporan masyarakat pertama melalui formulir Buat Aduan.'
              : 'Coba periksa kembali nomor tiket atau atur ulang filter status dan kategori.'}
          </p>
          {hasActiveFilters && (
            <div className="mt-5 flex items-center justify-center">
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                Tampilkan Semua
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Laptop / Desktop Table */}
          <div className="hidden lg:block bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  <th className="w-[15%] py-3 px-3.5">No. Tiket</th>
                  <th className="w-[30%] py-3 px-3.5">Keluhan &amp; Lokasi</th>
                  <th className="w-[15%] py-3 px-3.5">Pelapor</th>
                  <th className="w-[20%] py-3 px-3.5">Status &amp; Tahap</th>
                  <th className="w-[20%] py-3 px-3.5 text-right">
                    {isStaffMode ? 'Tindak Lanjut' : 'Rincian'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80 text-sm">
                {filteredComplaints.map((item) => {
                  const displayReporter = formatReporterDisplayName(
                    item.reporterName,
                    { isStaffMode, isAnonymous: item.isAnonymous }
                  );
                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectComplaint(item)}
                      className="hover:bg-blue-50/50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-3.5 align-top">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate tabular-nums">
                          {item.ticketCode}
                        </div>
                        <div className="mt-1">
                          <UrgencyIndicator urgency={item.urgency} />
                        </div>
                        <div className="mt-1 text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatIndonesianDate(item.createdAt)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5 align-top min-w-0">
                        <div className="text-base font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors line-clamp-2 break-words leading-snug">
                          {item.title}
                        </div>
                        <div className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2 break-words leading-relaxed">
                          {item.category} · {item.location}
                        </div>
                        {(item.complaintKind || item.assignedDivision) && (
                          <div className="mt-1 text-sm font-medium text-blue-700 dark:text-blue-400 truncate">
                            {item.complaintKind ?? '-'} ·{' '}
                            {item.assignedDivision ?? '-'}
                          </div>
                        )}
                        {item.rating && (
                          <div className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                            <Star
                              className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item.rating.score}/5</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 align-top min-w-0">
                        <div className="text-slate-900 dark:text-slate-100 font-semibold line-clamp-2 break-words leading-snug">
                          {displayReporter}
                        </div>
                        {isStaffMode && (
                          <div
                            title={item.reporterContact}
                            className="mt-0.5 text-sm text-slate-600 dark:text-slate-300 truncate"
                          >
                            {item.reporterContact}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 align-top min-w-0">
                        <div className="space-y-1.5">
                          <StatusIndicator
                            status={item.status}
                            validationState={item.validationState}
                          />
                          <CompactTimelineTrack complaint={item} />
                          <div className="text-sm font-medium text-slate-700 dark:text-slate-300 line-clamp-2 break-words leading-snug">
                            {getActiveFlowLabel(item)}
                          </div>
                        </div>
                      </td>

                      <td
                        className="py-3.5 px-3.5 align-top text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex flex-col items-end gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectComplaint(item)}
                            className="inline-flex items-center gap-1 px-3 py-2 text-sm font-semibold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/70 border border-blue-300 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/70 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <span>Detail &amp; Timeline</span>
                            <ChevronRight
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                          </button>

                          {isStaffMode && item.status === 'baru' && (
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onValidateAction(item.id, 'valid')
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <ShieldCheck
                                  className="w-4 h-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Valid</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onValidateAction(item.id, 'tidak_valid')
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-semibold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700 hover:bg-rose-100 dark:hover:bg-rose-900/70 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <AlertCircle
                                  className="w-4 h-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Tidak valid</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onValidateAction(item.id, 'perlu_info')
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/70 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <HelpCircle
                                  className="w-4 h-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Minta info</span>
                              </button>
                            </div>
                          )}

                          {isStaffMode && item.status === 'tidak_valid' && (
                            <button
                              type="button"
                              onClick={() =>
                                onValidateAction(item.id, 'perlu_info')
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/70 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <HelpCircle
                                className="w-4 h-4 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Minta info tambahan</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* HP & Tablet Responsive Cards */}
          <div className="lg:hidden space-y-3">
            {filteredComplaints.map((item) => {
              const displayReporter = formatReporterDisplayName(
                item.reporterName,
                { isStaffMode, isAnonymous: item.isAnonymous }
              );
              return (
                <article
                  key={item.id}
                  className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-4 space-y-3 shadow-xs"
                >
                  <div
                    onClick={() => onSelectComplaint(item)}
                    className="space-y-2.5 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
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

                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                      {item.title}
                    </h3>

                    <div className="flex items-start gap-1.5 text-sm text-slate-700 dark:text-slate-300">
                      <MapPin
                        className="w-4 h-4 mt-0.5 text-slate-600 dark:text-slate-300 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="break-words">
                        {item.location} ·{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          {item.category}
                        </span>
                      </span>
                    </div>

                    {item.assignedDivision && (
                      <div className="text-sm font-medium text-blue-700 dark:text-blue-400 break-words">
                        {item.complaintKind} · {item.assignedDivision}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                      <span>Pelapor: {displayReporter}</span>
                      <span aria-hidden="true">·</span>
                      <UrgencyIndicator urgency={item.urgency} />
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <CompactTimelineTrack complaint={item} />
                      <div className="text-sm font-medium text-slate-700 dark:text-slate-200 break-words">
                        Tahap saat ini: {getActiveFlowLabel(item)}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectComplaint(item)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/70 border border-blue-300 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/70 rounded-lg transition-colors whitespace-nowrap w-full sm:w-auto"
                    >
                      <span>Detail &amp; Timeline</span>
                      <ChevronRight
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                    </button>

                    {isStaffMode && item.status === 'baru' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onValidateAction(item.id, 'valid')}
                          className="px-3 py-1.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                        >
                          Valid
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onValidateAction(item.id, 'tidak_valid')
                          }
                          className="px-3 py-1.5 text-sm font-semibold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700 hover:bg-rose-100 dark:hover:bg-rose-900/70 rounded-lg"
                        >
                          Tidak valid
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onValidateAction(item.id, 'perlu_info')
                          }
                          className="px-3 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/70 rounded-lg"
                        >
                          Minta informasi tambahan
                        </button>
                      </div>
                    )}

                    {isStaffMode && item.status === 'tidak_valid' && (
                      <button
                        type="button"
                        onClick={() => onValidateAction(item.id, 'perlu_info')}
                        className="px-3 py-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/70 rounded-lg self-start sm:self-auto"
                      >
                        Minta informasi tambahan
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
        </>
      )}
    </div>
  );
}
