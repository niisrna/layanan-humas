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
  Phone,
  Send,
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
  formatIndonesianDateTime,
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

export function ComplaintDetailDrawer({
  complaint,
  allComplaints,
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
    if (showInvalidReasonForm) {
      const timer = window.setTimeout(() => {
        invalidReasonInputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [showInvalidReasonForm]);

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
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-800">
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
              className="mt-1 text-base font-bold text-slate-900 truncate"
            >
              Detail &amp; Alur Penanganan Keluhan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail keluhan"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Peringatan Kemungkinan Duplikat */}
          {similarComplaints.length > 0 && (
            <div
              role="alert"
              className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="w-4 h-4 text-amber-700 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-amber-950">
                    Mungkin sama dengan keluhan{' '}
                    {similarComplaints.map((s) => s.ticketCode).join(', ')}
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Ditemukan laporan lain dengan kategori dan lokasi yang mirip. Mohon periksa agar tidak terjadi penanganan ganda.
                  </p>
                  {onJumpToComplaint && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {similarComplaints.map((sim) => (
                        <button
                          key={sim.id}
                          type="button"
                          onClick={() => onJumpToComplaint(sim.id)}
                          className="text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg px-2.5 py-1 transition-colors"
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
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
              <CategoryIcon category={complaint.category} className="w-3.5 h-3.5 shrink-0" />
              <span>{complaint.category}</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 leading-snug">
              {complaint.title}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {complaint.description}
            </p>
          </div>

          {/* Structured Metadata */}
          <div className="border-t border-b border-slate-200 py-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
            <div className="flex items-start gap-2.5">
              <User
                className="w-4 h-4 text-slate-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Pelapor</div>
                <div className="font-medium text-slate-900 truncate">
                  {complaint.reporterName}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone
                className="w-4 h-4 text-slate-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Kontak Pelapor</div>
                <div className="font-medium text-slate-900 truncate">
                  {complaint.reporterContact}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin
                className="w-4 h-4 text-slate-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Lokasi Kejadian</div>
                <div className="font-medium text-slate-900">
                  {complaint.location}
                </div>
                {complaint.nearestLandmark && (
                  <div className="mt-0.5 text-xs text-slate-600">
                    Patokan: {complaint.nearestLandmark}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Calendar
                className="w-4 h-4 text-slate-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div className="tabular-nums">
                <div className="text-xs text-slate-500">Waktu Masuk</div>
                <div className="font-medium text-slate-900">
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
              <div className="text-xs font-semibold text-slate-700">
                Lampiran Bukti ({complaint.attachments.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {complaint.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/70 space-y-1.5"
                  >
                    {att.kind === 'image' ? (
                      <img
                        src={att.url}
                        alt={att.name}
                        className="w-full h-40 object-cover rounded-lg bg-slate-100"
                      />
                    ) : (
                      <video
                        src={att.url}
                        controls
                        className="w-full h-40 rounded-lg bg-slate-900"
                      />
                    )}
                    <div className="text-[11px] text-slate-600 truncate tabular-nums">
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

          {/* Tahap Verifikasi: Daftar Periksa Staf + Valid / Tidak valid / Minta informasi tambahan */}
          {isVerificationPhase && (
            <section
              aria-label="Verifikasi keluhan"
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4"
            >
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Tahap Diverifikasi
                </h4>
                <p className="mt-0.5 text-xs text-slate-600">
                  Periksa kelengkapan laporan di bawah ini sebelum menyatakan keluhan valid, tidak valid, atau meminta informasi tambahan.
                </p>
              </div>

              {/* Daftar Periksa Verifikasi Staf */}
              <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <CheckSquare
                    className="w-4 h-4 text-blue-700 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Daftar Periksa Verifikasi Staf</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CHECKLIST_ITEMS.map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer py-1"
                    >
                      <input
                        type="checkbox"
                        checked={checklist[item.key]}
                        onChange={() => handleToggleChecklistItem(item.key)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
                {!allChecklistChecked && !isValidSelected && (
                  <p className="text-[11px] text-slate-500">
                    Centang keempat daftar periksa di atas untuk mengaktifkan tombol <strong>Valid</strong>.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleClickValid}
                  disabled={!allChecklistChecked && !isValidSelected}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isValidSelected
                      ? 'bg-blue-700 text-white'
                      : allChecklistChecked
                        ? 'bg-white text-blue-700 border border-blue-200 hover:bg-blue-50'
                        : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Valid</span>
                </button>

                <button
                  type="button"
                  onClick={handleClickTidakValid}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isTidakValid || showInvalidReasonForm
                      ? 'bg-rose-600 text-white'
                      : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Tidak valid</span>
                </button>

                <button
                  type="button"
                  onClick={handleClickRequestInfo}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isInfoRequested
                      ? 'bg-amber-600 text-white'
                      : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Minta informasi tambahan</span>
                </button>
              </div>

              {/* Form Alasan Wajib Saat Memilih Tidak Valid */}
              {showInvalidReasonForm && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <label
                    htmlFor="invalid-reason-input"
                    className="block text-xs font-semibold text-rose-900"
                  >
                    Alasan Singkat Tidak Valid <span className="text-rose-600">*</span>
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
                    placeholder="Contoh: Lokasi belum menyebutkan nama jalan/patokan, atau foto bukti belum jelas."
                    className={`w-full px-3 py-2 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      invalidReasonError
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-200 focus:border-rose-500 focus:ring-rose-500/15'
                    }`}
                  />
                  {invalidReasonError && (
                    <p className="text-xs text-rose-600">{invalidReasonError}</p>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowInvalidReasonForm(false);
                        setInvalidReasonError(null);
                        onClearIntent?.();
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmTidakValid}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Simpan Status Tidak Valid
                    </button>
                  </div>
                </div>
              )}

              {/* Jika Valid: tampilkan pilihan Jenis Keluhan & Divisi Terkait */}
              {isValidSelected && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="drawer-kind"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Jenis Keluhan
                      </label>
                      <select
                        id="drawer-kind"
                        value={selectedKind}
                        onChange={(e) =>
                          setSelectedKind(e.target.value as ComplaintKind)
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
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
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Divisi Terkait
                      </label>
                      <select
                        id="drawer-division"
                        value={selectedDivision}
                        onChange={(e) =>
                          setSelectedDivision(e.target.value as RelatedDivision)
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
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
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Tetapkan &amp; Proses Keluhan
                    </button>
                  </div>
                </div>
              )}

              {/* Jika Tidak valid: tampilkan alasan tercatat & tombol Minta informasi tambahan */}
              {isTidakValid && !showInvalidReasonForm && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  {complaint.invalidReason && (
                    <div className="bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-xs text-rose-900">
                      <span className="font-semibold">Alasan tidak valid: </span>
                      <span>{complaint.invalidReason}</span>
                    </div>
                  )}
                  <p className="text-xs text-rose-800 leading-relaxed">
                    Keluhan ditandai <strong>Tidak valid</strong> atau datanya belum lengkap. Tekan tombol <strong>Minta informasi tambahan</strong> agar status kembali ke tahap Diverifikasi sampai pelapor melengkapi data.
                  </p>
                  <button
                    type="button"
                    onClick={handleClickRequestInfo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Minta informasi tambahan</span>
                  </button>
                </div>
              )}

              {/* Jika Minta informasi tambahan ditekan: status menjadi Butuh informasi tambahan & muncul kolom balasan pelapor */}
              {isInfoRequested && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Status keluhan saat ini: <strong>Butuh informasi tambahan</strong>. Setelah pelapor mengirim balasan di bawah ini, status akan kembali ke tahap <strong>Diverifikasi</strong>.
                  </p>
                  <div className="space-y-2">
                    <label
                      htmlFor="additional-data-input"
                      className="block text-xs font-semibold text-slate-800"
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
                      placeholder="Contoh: Patokan di seberang minimarket RT 03, jalan berlubang sejak hujan minggu lalu..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                    />
                    {additionalDataError && (
                      <p className="text-xs text-rose-600">
                        {additionalDataError}
                      </p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleSubmitAdditionalData}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200"
                      >
                        Kirim Balasan &amp; Kembali ke Diverifikasi
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Koordinasi Divisi Terkait (saat Diproses / Selesai) */}
          {!isVerificationPhase && (
            <section className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  Jenis Keluhan &amp; Divisi Terkait
                </h4>
                {complaint.currentFlowStep === 3 && (
                  <button
                    type="button"
                    onClick={() => onAdvanceToDrafting(complaint.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-100 hover:bg-blue-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>Selesai Koordinasi &amp; Susun Tanggapan</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="drawer-kind-active"
                    className="block text-xs font-medium text-slate-600 mb-1"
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
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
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
                    className="block text-xs font-medium text-slate-600 mb-1"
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
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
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

          {/* Kolom Tanggapan & Tombol Kirim tanggapan */}
          <section className="space-y-2.5">
            <label
              htmlFor="tanggapan-textarea"
              className="block text-sm font-semibold text-slate-900"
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
                  ? 'Tuliskan informasi tambahan yang dibutuhkan dari pelapor (misalnya patokan alamat atau detail kejadian)...'
                  : 'Susun tanggapan resmi untuk dikirim beserta notifikasi kepada pelapor...'
              }
              className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 resize-y ${
                responseError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                  : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
              }`}
            />
            {responseError && (
              <p className="text-xs text-rose-600">{responseError}</p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSubmitResponse}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Kirim tanggapan</span>
              </button>
            </div>
          </section>

          {/* Penilaian Pelapor (muncul setelah tanggapan dikirim, mengisi tahap Evaluasi layanan) */}
          {canRate && (
            <section
              aria-label="Penilaian pelapor"
              className="bg-blue-50/50 border border-blue-200 rounded-xl p-4 space-y-3.5"
            >
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Penilaian Pelapor
                </h4>
                <p className="mt-0.5 text-xs text-slate-600">
                  {complaint.rating
                    ? 'Terima kasih, penilaian Anda telah tercatat untuk evaluasi layanan.'
                    : 'Tanggapan telah dikirim. Silakan beri nilai kepuasan 1 sampai 5 bintang dan komentar singkat.'}
                </p>
              </div>

              {complaint.rating ? (
                <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= complaint.rating!.score
                            ? 'text-amber-500 fill-amber-400'
                            : 'text-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                    <span className="ml-1.5 text-xs font-semibold text-slate-800 tabular-nums">
                      {complaint.rating.score} / 5 bintang
                    </span>
                  </div>
                  {complaint.rating.comment && (
                    <p className="text-xs text-slate-700 leading-relaxed">
                      “{complaint.rating.comment}”
                    </p>
                  )}
                  {complaint.evaluationSummary && (
                    <p className="text-xs font-medium text-emerald-700">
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
                        className="p-1.5 rounded-lg hover:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            star <= displayStars
                              ? 'text-amber-500 fill-amber-400'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-semibold text-slate-700 tabular-nums">
                      {displayStars} dari 5
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="rating-comment-input"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Komentar Singkat (opsional)
                    </label>
                    <input
                      id="rating-comment-input"
                      type="text"
                      value={ratingComment}
                      onChange={(e) => setRatingComment(e.target.value)}
                      placeholder="Contoh: Penanganan cepat dan petugas ramah."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleRatingSubmit}
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Kirim Penilaian
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Timeline Vertikal 7 Tahap */}
          <section className="pt-4 border-t border-slate-200">
            <h4 className="text-sm font-semibold text-slate-900 mb-4">
              Timeline Penanganan Keluhan (7 Tahap)
            </h4>
            <StatusTimeline complaint={complaint} />
          </section>

          {/* Riwayat Perubahan Status (Siapa, Kapan, Perubahan Apa) */}
          <section
            aria-label="Riwayat perubahan status"
            className="pt-4 border-t border-slate-200 space-y-3"
          >
            <div className="flex items-center gap-2">
              <History
                className="w-4 h-4 text-blue-700 shrink-0"
                aria-hidden="true"
              />
              <h4 className="text-sm font-semibold text-slate-900">
                Riwayat Perubahan Status
              </h4>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-slate-50/50">
              {statusHistoryEntries.map((entry) => (
                <div key={entry.id} className="p-3.5 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {entry.change}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatIndonesianDateTime(entry.timestamp)}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    Oleh: <span className="font-medium text-slate-800">{entry.actor}</span>
                  </div>
                  {entry.note && (
                    <p className="text-slate-600 leading-relaxed pt-0.5">
                      {entry.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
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
                className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Batal
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
