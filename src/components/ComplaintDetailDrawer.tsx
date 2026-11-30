import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckSquare,
  HelpCircle,
  History,
  MapPin,
  MessageSquareText,
  Phone,
  Send,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  COMPLAINT_KINDS,
  Complaint,
  ComplaintKind,
  RELATED_DIVISIONS,
  RelatedDivision,
  StatusChangeEntry,
  ValidationState,
  VerificationChecklist,
  findSimilarComplaints,
  formatContactForDisplay,
  formatIndonesianDateTime,
  formatReporterDisplayName,
} from '../types/complaint';
import {
  CategoryIcon,
  StatusIndicator,
  UrgencyIndicator,
} from './StatusIndicator';
import { StatusTimeline } from './StatusTimeline';
import { ComplaintLocationPreview } from './ComplaintLocationPreview';

interface ComplaintDetailDrawerProps {
  complaint: Complaint | null;
  allComplaints: Complaint[];
  isStaffMode: boolean;
  onToggleStaffMode: () => void;
  initialIntent?: 'tidak_valid' | null;
  onClearIntent?: () => void;
  onJumpToComplaint?: (id: string) => void;
  onClose: () => void;
  onSelectValidation: (
    id: string,
    state: ValidationState,
    options?: { reason?: string; checklist?: VerificationChecklist }
  ) => void;
  onAssignAndProcess: (
    id: string,
    kind: ComplaintKind,
    division: RelatedDivision
  ) => void;
  onAdvanceToDrafting: (id: string) => void;
  onCompleteAdditionalInfo: (id: string, additionalInfo: string) => void;
  onSendResponse: (id: string, message: string, isInfoRequest: boolean) => void;
  onSubmitRating: (id: string, score: number, comment: string) => void;
  onDelete: (id: string) => void;
}

const DEFAULT_CHECKLIST: VerificationChecklist = {
  locationClear: false,
  hasEvidence: false,
  contactReachable: false,
  notDuplicate: false,
};

const CHECKLIST_ITEMS: { key: keyof VerificationChecklist; label: string }[] = [
  { key: 'locationClear', label: 'Lokasi jelas' },
  { key: 'hasEvidence', label: 'Ada bukti foto atau video' },
  { key: 'contactReachable', label: 'Kontak pelapor bisa dihubungi' },
  { key: 'notDuplicate', label: 'Bukan duplikat' },
];

function deriveFallbackStatusHistory(complaint: Complaint): StatusChangeEntry[] {
  if (complaint.statusHistory && complaint.statusHistory.length > 0) {
    return complaint.statusHistory;
  }
  return complaint.timeline.map((event) => ({
    id: `hist-${event.id}`,
    timestamp: event.timestamp,
    actor: event.actor,
    change: event.title,
    note: event.detail,
  }));
}

function formatHistoryActor(
  actor: string,
  complaint: Complaint,
  isStaffMode: boolean
): string {
  if (isStaffMode) return actor;
  const trimmedName = complaint.reporterName.trim();
  const masked = formatReporterDisplayName(complaint.reporterName, {
    isStaffMode: false,
    isAnonymous: complaint.isAnonymous,
  });
  if (actor.includes('(Pelapor)')) {
    return `${masked} (Pelapor)`;
  }
  if (trimmedName && actor.toLowerCase() === trimmedName.toLowerCase()) {
    return masked;
  }
  return actor;
}

export function ComplaintDetailDrawer({
  complaint,
  allComplaints,
  isStaffMode,
  onToggleStaffMode,
  initialIntent = null,
  onClearIntent,
  onJumpToComplaint,
  onClose,
  onSelectValidation,
  onAssignAndProcess,
  onAdvanceToDrafting,
  onCompleteAdditionalInfo,
  onSendResponse,
  onSubmitRating,
  onDelete,
}: ComplaintDetailDrawerProps) {
  const [selectedKind, setSelectedKind] = useState<ComplaintKind>(
    'Kerusakan Infrastruktur'
  );
  const [selectedDivision, setSelectedDivision] = useState<RelatedDivision>(
    'Dinas Pekerjaan Umum (PUPR)'
  );
  const [checklist, setChecklist] =
    useState<VerificationChecklist>(DEFAULT_CHECKLIST);
  const [showInvalidReasonForm, setShowInvalidReasonForm] = useState(false);
  const [invalidReasonInput, setInvalidReasonInput] = useState('');
  const [invalidReasonError, setInvalidReasonError] = useState<string | null>(
    null
  );
  const [responseText, setResponseText] = useState('');
  const [responseError, setResponseError] = useState<string | null>(null);
  const [additionalDataText, setAdditionalDataText] = useState('');
  const [additionalDataError, setAdditionalDataError] = useState<string | null>(
    null
  );
  const [ratingScore, setRatingScore] = useState<number>(5);
  const [hoverScore, setHoverScore] = useState<number | null>(null);
  const [ratingComment, setRatingComment] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const responseInputRef = useRef<HTMLTextAreaElement | null>(null);
  const invalidReasonInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (complaint) {
      setSelectedKind(complaint.complaintKind ?? 'Kerusakan Infrastruktur');
      setSelectedDivision(
        complaint.assignedDivision ?? 'Dinas Pekerjaan Umum (PUPR)'
      );
      setChecklist(
        complaint.verificationChecklist ?? {
          locationClear: false,
          hasEvidence: false,
          contactReachable: false,
          notDuplicate: false,
        }
      );
      setShowInvalidReasonForm(initialIntent === 'tidak_valid');
      setInvalidReasonInput(complaint.invalidReason ?? '');
      setInvalidReasonError(null);
      setResponseText('');
      setResponseError(null);
      setAdditionalDataText('');
      setAdditionalDataError(null);
      setRatingScore(5);
      setHoverScore(null);
      setRatingComment('');
      setConfirmDelete(false);
    }
  }, [complaint?.id, initialIntent]);

  useEffect(() => {
    if (showInvalidReasonForm && isStaffMode) {
      const timer = window.setTimeout(() => {
        invalidReasonInputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [showInvalidReasonForm, isStaffMode]);

  useEffect(() => {
    if (!complaint) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [complaint, onClose]);

  const similarComplaints = useMemo(() => {
    if (!complaint) return [];
    return findSimilarComplaints(complaint, allComplaints);
  }, [complaint, allComplaints]);

  if (!complaint) {
    return null;
  }

  const isVerificationPhase =
    complaint.status === 'baru' || complaint.status === 'tidak_valid';
  const isValidSelected = complaint.validationState === 'valid';
  const isTidakValid =
    complaint.status === 'tidak_valid' ||
    complaint.validationState === 'tidak_valid';
  const isInfoRequested = complaint.validationState === 'perlu_info';
  const canRate = complaint.currentFlowStep >= 6;
  const displayStars = hoverScore ?? ratingScore;

  const allChecklistChecked =
    checklist.locationClear &&
    checklist.hasEvidence &&
    checklist.contactReachable &&
    checklist.notDuplicate;

  const statusHistoryEntries = deriveFallbackStatusHistory(complaint);

  const handleToggleChecklistItem = (key: keyof VerificationChecklist) => {
    setChecklist((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleClickValid = () => {
    if (!allChecklistChecked && !isValidSelected) return;
    setShowInvalidReasonForm(false);
    onClearIntent?.();
    onSelectValidation(complaint.id, 'valid', { checklist });
  };

  const handleClickTidakValid = () => {
    setShowInvalidReasonForm(true);
    setInvalidReasonError(null);
  };

  const handleConfirmTidakValid = () => {
    const trimmed = invalidReasonInput.trim();
    if (!trimmed) {
      setInvalidReasonError(
        'Mohon isi alasan singkat mengapa keluhan ini ditandai tidak valid.'
      );
      invalidReasonInputRef.current?.focus();
      return;
    }
    setInvalidReasonError(null);
    setShowInvalidReasonForm(false);
    onClearIntent?.();
    onSelectValidation(complaint.id, 'tidak_valid', {
      reason: trimmed,
      checklist,
    });
  };

  const handleClickRequestInfo = () => {
    setShowInvalidReasonForm(false);
    onClearIntent?.();
    onSelectValidation(complaint.id, 'perlu_info');
    window.setTimeout(() => {
      responseInputRef.current?.focus();
    }, 50);
  };

  const handleSubmitClassification = () => {
    onAssignAndProcess(complaint.id, selectedKind, selectedDivision);
  };

  const handleSubmitResponse = () => {
    const trimmed = responseText.trim();
    if (!trimmed) {
      setResponseError('Mohon isi tanggapan sebelum mengirim.');
      responseInputRef.current?.focus();
      return;
    }
    onSendResponse(complaint.id, trimmed, isInfoRequested);
    setResponseText('');
    setResponseError(null);
  };

  const handleSubmitAdditionalData = () => {
    const trimmed = additionalDataText.trim();
    if (!trimmed) {
      setAdditionalDataError('Tuliskan data tambahan dari pelapor.');
      return;
    }
    onCompleteAdditionalInfo(complaint.id, trimmed);
    setAdditionalDataText('');
    setAdditionalDataError(null);
  };

  const handleRatingSubmit = () => {
    onSubmitRating(complaint.id, ratingScore, ratingComment.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 h-full border-l border-slate-300 dark:border-slate-700 flex flex-col shadow-xl">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-300 dark:border-slate-700 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {complaint.ticketCode}
              </span>
              <span aria-hidden="true">·</span>
              <UrgencyIndicator urgency={complaint.urgency} />
              <span aria-hidden="true">·</span>
              <StatusIndicator
                status={complaint.status}
                validationState={complaint.validationState}
              />
            </div>
            <h2
              id="drawer-title"
              className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              Detail &amp; Alur Penanganan Keluhan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail keluhan"
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Saklar Mode Tampilan: Warga (Publik) vs Petugas / Admin */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700">
            <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <Shield
                className={`w-4 h-4 shrink-0 ${
                  isStaffMode
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
                aria-hidden="true"
              />
              <span>
                {isStaffMode
                  ? 'Mode Petugas aktif (aksi verifikasi & tanggapan ditampilkan).'
                  : 'Tampilan Warga (aksi petugas & data pribadi disembunyikan).'}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleStaffMode}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isStaffMode
                  ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span>
                {isStaffMode ? 'Keluar dari Mode Petugas' : 'Masuk Petugas'}
              </span>
            </button>
          </div>

          {/* Peringatan Kemungkinan Duplikat (Khusus Mode Petugas / Admin) */}
          {isStaffMode && similarComplaints.length > 0 && (
            <div
              role="alert"
              className="bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="w-4 h-4 text-amber-800 dark:text-amber-300 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                    Mungkin sama dengan keluhan{' '}
                    {similarComplaints.map((s) => s.ticketCode).join(', ')}
                  </p>
                  <p className="text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
                    Ditemukan laporan lain dengan kategori dan lokasi yang mirip. Mohon periksa agar tidak terjadi penanganan ganda.
                  </p>
                  {onJumpToComplaint && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {similarComplaints.map((sim) => (
                        <button
                          key={sim.id}
                          type="button"
                          onClick={() => onJumpToComplaint(sim.id)}
                          className="text-sm font-semibold text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-900 border border-amber-400 dark:border-amber-600 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-lg px-3 py-1 transition-colors"
                        >
                          Lihat {sim.ticketCode}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Complaint Title & Body */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400">
              <CategoryIcon
                category={complaint.category}
                className="w-4 h-4 shrink-0"
              />
              <span>{complaint.category}</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {complaint.title}
            </h3>
            <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
              {complaint.description}
            </p>
          </div>

          {/* Structured Metadata */}
          <div className="border-t border-b border-slate-300 dark:border-slate-700 py-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
            <div className="flex items-start gap-2.5">
              <User
                className="w-4 h-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Pelapor
                </div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 break-words">
                  {formatReporterDisplayName(complaint.reporterName, {
                    isStaffMode,
                    isAnonymous: complaint.isAnonymous,
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone
                className="w-4 h-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Kontak Pelapor
                </div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 break-words">
                  {formatContactForDisplay(complaint, isStaffMode)}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin
                className="w-4 h-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Lokasi Kejadian
                </div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {complaint.location}
                </div>
                {complaint.nearestLandmark && (
                  <div className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                    Patokan: {complaint.nearestLandmark}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Calendar
                className="w-4 h-4 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="tabular-nums">
                <div className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Waktu Masuk
                </div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatIndonesianDateTime(complaint.createdAt)}
                </div>
              </div>
            </div>
          </div>

          {/* Peta Kecil Lokasi Kejadian & Tombol Buka di Google Maps */}
          <ComplaintLocationPreview
            location={complaint.location}
            nearestLandmark={complaint.nearestLandmark}
            coordinates={complaint.coordinates}
          />

          {/* Lampiran Foto & Video dari Pelapor */}
          {complaint.attachments && complaint.attachments.length > 0 && (
            <section
              aria-label="Lampiran bukti pelapor"
              className="space-y-2.5"
            >
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Lampiran Bukti ({complaint.attachments.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {complaint.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 bg-slate-50 dark:bg-slate-800/70 space-y-1.5"
                  >
                    {att.kind === 'image' ? (
                      <img
                        src={att.url}
                        alt={att.name}
                        className="w-full h-40 object-cover rounded-lg bg-slate-100 dark:bg-slate-900"
                      />
                    ) : (
                      <video
                        src={att.url}
                        controls
                        className="w-full h-40 rounded-lg bg-slate-900"
                      />
                    )}
                    <div className="text-sm text-slate-700 dark:text-slate-300 truncate tabular-nums">
                      {att.name}
                      {att.durationSeconds
                        ? ` · ${att.durationSeconds} detik`
                        : ''}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Informasi Status Untuk Warga Saat Bukan Mode Petugas */}
          {!isStaffMode && isTidakValid && complaint.invalidReason && (
            <section className="bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-700 rounded-xl p-4 space-y-1.5">
              <h4 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                Catatan Verifikasi
              </h4>
              <p className="text-sm text-rose-900 dark:text-rose-200 leading-relaxed">
                <span className="font-semibold">Alasan tidak valid: </span>
                {complaint.invalidReason}
              </p>
            </section>
          )}

          {!isStaffMode &&
            !isVerificationPhase &&
            (complaint.complaintKind || complaint.assignedDivision) && (
              <section className="bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl p-4 space-y-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Unit Penanganan Terkait
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  {complaint.complaintKind && (
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">
                        Jenis Keluhan
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                        {complaint.complaintKind}
                      </div>
                    </div>
                  )}
                  {complaint.assignedDivision && (
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">
                        Divisi Terkait
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                        {complaint.assignedDivision}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

          {!isStaffMode && complaint.officerNote && (
            <section className="bg-blue-50 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-800 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-blue-950 dark:text-blue-200">
                <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tanggapan Resmi Petugas Humas</span>
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                {complaint.officerNote}
              </p>
            </section>
          )}

          {/* Kolom Balasan Pelapor saat Butuh Informasi Tambahan (Tampil di Tampilan Warga maupun Mode Petugas) */}
          {!isStaffMode && isVerificationPhase && isInfoRequested && (
            <section
              aria-label="Balasan pelapor"
              className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-xl p-4 space-y-3"
            >
              <p className="text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                Status keluhan saat ini: <strong>Butuh informasi tambahan</strong>. Silakan lengkapi informasi di bawah ini agar laporan dapat kembali diperiksa.
              </p>
              <div className="space-y-2">
                <label
                  htmlFor="additional-data-input-public"
                  className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Kolom Balasan Pelapor (Informasi Tambahan)
                </label>
                <textarea
                  id="additional-data-input-public"
                  rows={3}
                  value={additionalDataText}
                  onChange={(e) => {
                    setAdditionalDataText(e.target.value);
                    if (additionalDataError) setAdditionalDataError(null);
                  }}
                  placeholder="Tulis detail tambahan atau patokan lokasi..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
                {additionalDataError && (
                  <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                    {additionalDataError}
                  </p>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSubmitAdditionalData}
                    className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200"
                  >
                    Kirim Balasan &amp; Kembali ke Diverifikasi
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Tahap Verifikasi: Daftar Periksa Staf + Valid / Tidak valid / Minta informasi tambahan (Khusus Mode Petugas / Admin) */}
          {isStaffMode && isVerificationPhase && (
            <section
              aria-label="Verifikasi keluhan"
              className="bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl p-4 space-y-4"
            >
              <div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Tahap Diverifikasi
                </h4>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                  Periksa kelengkapan laporan di bawah ini sebelum menyatakan keluhan valid, tidak valid, atau meminta informasi tambahan.
                </p>
              </div>

              {/* Daftar Periksa Verifikasi Staf */}
              <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <CheckSquare
                    className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Daftar Periksa Verifikasi Staf</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CHECKLIST_ITEMS.map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer py-1"
                    >
                      <input
                        type="checkbox"
                        checked={checklist[item.key]}
                        onChange={() => handleToggleChecklistItem(item.key)}
                        className="w-4 h-4 rounded border-slate-400 dark:border-slate-500 text-blue-600 focus:ring-blue-600 shrink-0"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
                {!allChecklistChecked && !isValidSelected && (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Centang keempat daftar periksa di atas untuk mengaktifkan tombol{' '}
                    <strong>Valid</strong>.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleClickValid}
                  disabled={!allChecklistChecked && !isValidSelected}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isValidSelected
                      ? 'bg-blue-600 text-white'
                      : allChecklistChecked
                        ? 'bg-white dark:bg-slate-900 text-blue-800 dark:text-blue-200 border border-blue-400 dark:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700 cursor-not-allowed'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Valid</span>
                </button>

                <button
                  type="button"
                  onClick={handleClickTidakValid}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isTidakValid || showInvalidReasonForm
                      ? 'bg-rose-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/60'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Tidak valid</span>
                </button>

                <button
                  type="button"
                  onClick={handleClickRequestInfo}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isInfoRequested
                      ? 'bg-amber-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 border border-amber-400 dark:border-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/60'
                  }`}
                >
                  <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Minta informasi tambahan</span>
                </button>
              </div>

              {/* Form Alasan Wajib Saat Memilih Tidak Valid */}
              {showInvalidReasonForm && (
                <div className="pt-3 border-t border-slate-300 dark:border-slate-700 space-y-2.5">
                  <label
                    htmlFor="invalid-reason-input"
                    className="block text-sm font-semibold text-rose-900 dark:text-rose-200"
                  >
                    Alasan Singkat Tidak Valid{' '}
                    <span className="text-rose-700 dark:text-rose-400">*</span>
                  </label>
                  <textarea
                    ref={invalidReasonInputRef}
                    id="invalid-reason-input"
                    rows={2}
                    value={invalidReasonInput}
                    onChange={(e) => {
                      setInvalidReasonInput(e.target.value);
                      if (invalidReasonError) setInvalidReasonError(null);
                    }}
                    placeholder="Tulis alasan singkat..."
                    className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      invalidReasonError
                        ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-300 dark:border-slate-600 focus:border-rose-500 focus:ring-rose-500/20'
                    }`}
                  />
                  {invalidReasonError && (
                    <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                      {invalidReasonError}
                    </p>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowInvalidReasonForm(false);
                        setInvalidReasonError(null);
                        onClearIntent?.();
                      }}
                      className="px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmTidakValid}
                      className="px-3.5 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Simpan Status Tidak Valid
                    </button>
                  </div>
                </div>
              )}

              {/* Jika Valid: tampilkan pilihan Jenis Keluhan & Divisi Terkait */}
              {isValidSelected && (
                <div className="pt-3 border-t border-slate-300 dark:border-slate-700 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="drawer-kind"
                        className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1"
                      >
                        Jenis Keluhan
                      </label>
                      <select
                        id="drawer-kind"
                        value={selectedKind}
                        onChange={(e) =>
                          setSelectedKind(e.target.value as ComplaintKind)
                        }
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                      >
                        {COMPLAINT_KINDS.map((kind) => (
                          <option key={kind} value={kind}>
                            {kind}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="drawer-division"
                        className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1"
                      >
                        Divisi Terkait
                      </label>
                      <select
                        id="drawer-division"
                        value={selectedDivision}
                        onChange={(e) =>
                          setSelectedDivision(e.target.value as RelatedDivision)
                        }
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                      >
                        {RELATED_DIVISIONS.map((div) => (
                          <option key={div} value={div}>
                            {div}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSubmitClassification}
                      className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Tetapkan &amp; Proses Keluhan
                    </button>
                  </div>
                </div>
              )}

              {/* Jika Tidak valid: tampilkan alasan tercatat & tombol Minta informasi tambahan */}
              {isTidakValid && !showInvalidReasonForm && (
                <div className="pt-3 border-t border-slate-300 dark:border-slate-700 space-y-2.5">
                  {complaint.invalidReason && (
                    <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 rounded-lg px-3 py-2 text-sm text-rose-950 dark:text-rose-200">
                      <span className="font-semibold">Alasan tidak valid: </span>
                      <span>{complaint.invalidReason}</span>
                    </div>
                  )}
                  <p className="text-sm text-rose-900 dark:text-rose-200 leading-relaxed">
                    Keluhan ditandai <strong>Tidak valid</strong> atau datanya belum lengkap. Tekan tombol <strong>Minta informasi tambahan</strong> agar status kembali ke tahap Diverifikasi sampai pelapor melengkapi data.
                  </p>
                  <button
                    type="button"
                    onClick={handleClickRequestInfo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-amber-950 dark:text-amber-100 bg-amber-100 dark:bg-amber-900/60 border border-amber-300 dark:border-amber-700 hover:bg-amber-200 dark:hover:bg-amber-900 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Minta informasi tambahan</span>
                  </button>
                </div>
              )}

              {/* Jika Minta informasi tambahan ditekan: status menjadi Butuh informasi tambahan & muncul kolom balasan pelapor */}
              {isInfoRequested && (
                <div className="pt-3 border-t border-slate-300 dark:border-slate-700 space-y-3">
                  <p className="text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                    Status keluhan saat ini: <strong>Butuh informasi tambahan</strong>. Setelah pelapor mengirim balasan di bawah ini, status akan kembali ke tahap <strong>Diverifikasi</strong>.
                  </p>
                  <div className="space-y-2">
                    <label
                      htmlFor="additional-data-input"
                      className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
                    >
                      Kolom Balasan Pelapor (Informasi Tambahan)
                    </label>
                    <textarea
                      id="additional-data-input"
                      rows={3}
                      value={additionalDataText}
                      onChange={(e) => {
                        setAdditionalDataText(e.target.value);
                        if (additionalDataError) setAdditionalDataError(null);
                      }}
                      placeholder="Tulis detail tambahan atau patokan lokasi..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                    />
                    {additionalDataError && (
                      <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                        {additionalDataError}
                      </p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleSubmitAdditionalData}
                        className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200"
                      >
                        Kirim Balasan &amp; Kembali ke Diverifikasi
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Koordinasi Divisi Terkait (Khusus Mode Petugas / Admin saat Diproses / Selesai) */}
          {isStaffMode && !isVerificationPhase && (
            <section className="bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Jenis Keluhan &amp; Divisi Terkait
                </h4>
                {complaint.currentFlowStep === 3 && (
                  <button
                    type="button"
                    onClick={() => onAdvanceToDrafting(complaint.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-blue-900 dark:text-blue-100 bg-blue-100 dark:bg-blue-900/60 border border-blue-300 dark:border-blue-700 hover:bg-blue-200 dark:hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>Selesai Koordinasi &amp; Susun Tanggapan</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="drawer-kind-active"
                    className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Jenis Keluhan
                  </label>
                  <select
                    id="drawer-kind-active"
                    value={selectedKind}
                    onChange={(e) => {
                      const nextKind = e.target.value as ComplaintKind;
                      setSelectedKind(nextKind);
                      onAssignAndProcess(
                        complaint.id,
                        nextKind,
                        selectedDivision
                      );
                    }}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  >
                    {COMPLAINT_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-division-active"
                    className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Divisi Terkait
                  </label>
                  <select
                    id="drawer-division-active"
                    value={selectedDivision}
                    onChange={(e) => {
                      const nextDiv = e.target.value as RelatedDivision;
                      setSelectedDivision(nextDiv);
                      onAssignAndProcess(complaint.id, selectedKind, nextDiv);
                    }}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  >
                    {RELATED_DIVISIONS.map((div) => (
                      <option key={div} value={div}>
                        {div}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>
          )}

          {/* Kolom Tanggapan & Tombol Kirim tanggapan (Khusus Mode Petugas / Admin) */}
          {isStaffMode && (
            <section className="space-y-2.5">
              <label
                htmlFor="tanggapan-textarea"
                className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                {isInfoRequested
                  ? 'Tanggapan / Permintaan Informasi Tambahan'
                  : 'Tanggapan Petugas Humas'}
              </label>
              <textarea
                ref={responseInputRef}
                id="tanggapan-textarea"
                rows={3}
                value={responseText}
                onChange={(e) => {
                  setResponseText(e.target.value);
                  if (responseError) setResponseError(null);
                }}
                placeholder={
                  isInfoRequested
                    ? 'Tulis informasi tambahan yang dibutuhkan...'
                    : 'Tulis tanggapan resmi untuk pelapor...'
                }
                className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 resize-y ${
                  responseError
                    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 dark:border-slate-600 focus:border-blue-600 focus:ring-blue-600/20'
                }`}
              />
              {responseError && (
                <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                  {responseError}
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSubmitResponse}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Kirim tanggapan</span>
                </button>
              </div>
            </section>
          )}

          {/* Penilaian Pelapor (muncul setelah tanggapan dikirim, mengisi tahap Evaluasi layanan) */}
          {canRate && (
            <section
              aria-label="Penilaian pelapor"
              className="bg-blue-50/70 dark:bg-blue-950/35 border border-blue-300 dark:border-blue-800 rounded-xl p-4 space-y-3.5"
            >
              <div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Penilaian Pelapor
                </h4>
                <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
                  {complaint.rating
                    ? 'Terima kasih, penilaian Anda telah tercatat untuk evaluasi layanan.'
                    : 'Tanggapan telah dikirim. Silakan beri nilai kepuasan 1 sampai 5 bintang dan komentar singkat.'}
                </p>
              </div>

              {complaint.rating ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= complaint.rating!.score
                            ? 'text-amber-500 fill-amber-400'
                            : 'text-slate-400 dark:text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                    <span className="ml-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {complaint.rating.score} / 5 bintang
                    </span>
                  </div>
                  {complaint.rating.comment && (
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      “{complaint.rating.comment}”
                    </p>
                  )}
                  {complaint.evaluationSummary && (
                    <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
                      {complaint.evaluationSummary}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingScore(star)}
                        onMouseEnter={() => setHoverScore(star)}
                        onMouseLeave={() => setHoverScore(null)}
                        aria-label={`Beri ${star} bintang`}
                        className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            star <= displayStars
                              ? 'text-amber-500 fill-amber-400'
                              : 'text-slate-400 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-sm font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      {displayStars} dari 5
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="rating-comment-input"
                      className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1"
                    >
                      Komentar Singkat (opsional)
                    </label>
                    <input
                      id="rating-comment-input"
                      type="text"
                      value={ratingComment}
                      onChange={(e) => setRatingComment(e.target.value)}
                      placeholder="Contoh: Penanganan cepat"
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleRatingSubmit}
                      className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Kirim Penilaian
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Timeline Vertikal 7 Tahap */}
          <section className="pt-4 border-t border-slate-300 dark:border-slate-700">
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Timeline Penanganan Keluhan (7 Tahap)
            </h4>
            <StatusTimeline complaint={complaint} />
          </section>

          {/* Riwayat Perubahan Status (Siapa, Kapan, Perubahan Apa) */}
          <section
            aria-label="Riwayat perubahan status"
            className="pt-4 border-t border-slate-300 dark:border-slate-700 space-y-3"
          >
            <div className="flex items-center gap-2">
              <History
                className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0"
                aria-hidden="true"
              />
              <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Riwayat Perubahan Status
              </h4>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              {statusHistoryEntries.map((entry) => (
                <div key={entry.id} className="p-3.5 space-y-1 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {entry.change}
                    </span>
                    <span className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                      {formatIndonesianDateTime(entry.timestamp)}
                    </span>
                  </div>
                  <div className="text-slate-700 dark:text-slate-300">
                    Oleh:{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {formatHistoryActor(entry.actor, complaint, isStaffMode)}
                    </span>
                  </div>
                  {entry.note && (
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed pt-0.5">
                      {entry.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/95 flex items-center justify-between gap-3 shrink-0">
          {isStaffMode ? (
            !confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Hapus Keluhan</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(complaint.id);
                    onClose();
                  }}
                  className="px-3 py-1.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                >
                  Batal
                </button>
              </div>
            )
          ) : (
            <span className="text-sm font-medium text-slate-600 dark:text-slate-400 tabular-nums">
              {complaint.ticketCode}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
