import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Crosshair,
  Film,
  ImagePlus,
  Loader2,
  MapPin,
  Trash2,
} from 'lucide-react';
import {
  COMPLAINT_CATEGORIES,
  Complaint,
  ComplaintAttachment,
  ComplaintCategory,
  ComplaintCoordinates,
  ComplaintUrgency,
  DAILY_COMPLAINT_LIMIT,
  NewComplaintInput,
  isSameLocalDay,
  isValidContactFormat,
  normalizeContactKey,
} from '../types/complaint';
import {
  LocationPickerModal,
  reverseGeocodeNominatim,
} from './LocationPickerModal';
import { CategoryIcon } from './StatusIndicator';

interface ComplaintFormProps {
  complaints?: Complaint[];
  onSubmit: (input: NewComplaintInput) => string;
  onViewTicket?: (ticketCode: string) => void;
}

interface FormErrors {
  reporterName?: string;
  reporterContact?: string;
  location?: string;
  title?: string;
  description?: string;
  truthConfirmed?: string;
}

const MAX_PHOTOS = 3;
const MAX_VIDEOS = 1;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB
const MAX_VIDEO_SECONDS = 30;

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readImageAsCompactDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Failed to process image'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Invalid image file'));
    };
    img.src = objectUrl;
  });
}

function getVideoDurationSeconds(file: File): Promise<{ url: string; duration: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      resolve({ url, duration });
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Format video tidak dapat dibaca.'));
    };
    video.src = url;
  });
}

export function ComplaintForm({
  complaints = [],
  onSubmit,
  onViewTicket,
}: ComplaintFormProps) {
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>(
    'Infrastruktur & Jalan'
  );
  const [location, setLocation] = useState('');
  const [nearestLandmark, setNearestLandmark] = useState('');
  const [coordinates, setCoordinates] = useState<
    ComplaintCoordinates | undefined
  >(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<ComplaintUrgency>('normal');
  const [attachments, setAttachments] = useState<ComplaintAttachment[]>([]);
  const [truthConfirmed, setTruthConfirmed] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [hasAttemptedReview, setHasAttemptedReview] = useState(false);

  const [isReviewStep, setIsReviewStep] = useState(false);
  const [submittedTicketCode, setSubmittedTicketCode] = useState<string | null>(
    null
  );
  const [isLocating, setIsLocating] = useState(false);
  const [locationHelperMessage, setLocationHelperMessage] = useState<
    string | null
  >(null);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const imageAttachments = attachments.filter((a) => a.kind === 'image');
  const videoAttachments = attachments.filter((a) => a.kind === 'video');

  const todayIso = new Date().toISOString();
  const normalizedContact = normalizeContactKey(reporterContact);
  const todayComplaintsForContact =
    reporterContact.trim() && isValidContactFormat(reporterContact)
      ? complaints.filter(
          (item) =>
            isSameLocalDay(item.createdAt, todayIso) &&
            normalizeContactKey(item.reporterContact) === normalizedContact
        ).length
      : 0;
  const isDailyLimitReached =
    todayComplaintsForContact >= DAILY_COMPLAINT_LIMIT;

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    const trimmedName = reporterName.trim();
    if (!trimmedName) {
      nextErrors.reporterName =
        'Mohon isi nama lengkap Anda agar petugas mengetahui siapa yang melapor.';
    } else if (trimmedName.length < 2 || !/[a-zA-ZÀ-ÿ]/.test(trimmedName)) {
      nextErrors.reporterName =
        'Mohon tulis nama lengkap yang valid (minimal 2 huruf, bukan angka saja).';
    }

    const trimmedContact = reporterContact.trim();
    if (!trimmedContact) {
      nextErrors.reporterContact =
        'Mohon isi nomor HP, WhatsApp, atau email yang bisa dihubungi.';
    } else if (!isValidContactFormat(trimmedContact)) {
      nextErrors.reporterContact =
        'Format kontak belum sesuai. Masukkan nomor HP Indonesia (contoh: 0812-3456-7890) atau alamat email yang benar (contoh: nama@email.id).';
    } else if (isDailyLimitReached) {
      nextErrors.reporterContact =
        'Mohon maaf, kontak ini sudah mencapai batas 5 aduan untuk hari ini. Anda dapat melapor kembali besok.';
    }

    if (!location.trim()) {
      nextErrors.location = 'Mohon isi lokasi kejadian.';
    }
    if (!title.trim() || title.trim().length < 5) {
      nextErrors.title =
        'Mohon tulis judul singkat keluhan (minimal 5 huruf) agar mudah dikenali.';
    }
    if (!description.trim() || description.trim().length < 15) {
      nextErrors.description =
        'Mohon ceritakan keluhan Anda sedikit lebih jelas (minimal 15 huruf).';
    }
    if (!truthConfirmed) {
      nextErrors.truthConfirmed =
        'Mohon centang pernyataan bahwa informasi ini benar sebelum melanjutkan.';
    }
    return nextErrors;
  };

  const resetForm = () => {
    for (const att of attachments) {
      if (att.url.startsWith('blob:')) {
        URL.revokeObjectURL(att.url);
      }
    }
    setReporterName('');
    setReporterContact('');
    setCategory('Infrastruktur & Jalan');
    setLocation('');
    setNearestLandmark('');
    setCoordinates(undefined);
    setTitle('');
    setDescription('');
    setUrgency('normal');
    setAttachments([]);
    setTruthConfirmed(false);
    setErrors({});
    setHasAttemptedReview(false);
    setIsReviewStep(false);
    setLocationHelperMessage(null);
    setAttachmentError(null);
  };

  const handleUseCurrentLocation = () => {
    setLocationHelperMessage(null);
    if (!('geolocation' in navigator)) {
      setLocationHelperMessage(
        'Perangkat Anda belum mendukung pengambilan lokasi otomatis. Silakan ketik alamat atau pilih di peta.'
      );
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const address = await reverseGeocodeNominatim(lat, lng);
        setLocation(address);
        setCoordinates({ lat, lng });
        setErrors((prev) => ({ ...prev, location: undefined }));
        setLocationHelperMessage(
          'Lokasi Anda berhasil diisi. Anda dapat melengkapinya dengan patokan sekitar.'
        );
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setLocationHelperMessage(
          'Izin lokasi belum diberikan. Tidak apa-apa, Anda tetap dapat mengetik alamat langsung atau memilih titik melalui tombol "Tidak tahu alamatnya? Pilih di peta".'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleConfirmMapLocation = (
    address: string,
    coords: ComplaintCoordinates
  ) => {
    setLocation(address);
    setCoordinates(coords);
    setErrors((prev) => ({ ...prev, location: undefined }));
    setLocationHelperMessage(
      'Titik lokasi dari peta berhasil dimasukkan ke kolom alamat.'
    );
  };

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setAttachmentError(null);
    setIsProcessingMedia(true);

    const files = Array.from(fileList);
    let currentImages = imageAttachments.length;
    let currentVideos = videoAttachments.length;
    const added: ComplaintAttachment[] = [];
    const errorMessages: string[] = [];

    for (const file of files) {
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');

      if (!isImage && !isVideo) {
        errorMessages.push(
          `File "${file.name}" tidak didukung. Mohon pilih foto (JPG, PNG, WebP) atau video (MP4, WebM, MOV).`
        );
        continue;
      }

      if (isImage) {
        if (currentImages >= MAX_PHOTOS) {
          errorMessages.push(
            'Maksimal 3 foto yang dapat dilampirkan. Hapus salah satu foto jika ingin mengganti.'
          );
          continue;
        }
        if (file.size > MAX_PHOTO_BYTES) {
          errorMessages.push(
            `Foto "${file.name}" terlalu besar. Mohon pilih foto dengan ukuran maksimal 10 MB.`
          );
          continue;
        }
        try {
          const dataUrl = await readImageAsCompactDataUrl(file);
          added.push({
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'image',
            name: file.name,
            sizeBytes: file.size,
            url: dataUrl,
          });
          currentImages += 1;
        } catch {
          errorMessages.push(
            `Foto "${file.name}" gagal dibaca. Mohon pilih foto lain.`
          );
        }
      }

      if (isVideo) {
        if (currentVideos >= MAX_VIDEOS) {
          errorMessages.push(
            'Maksimal 1 video pendek yang dapat dilampirkan. Hapus video sebelumnya terlebih dahulu.'
          );
          continue;
        }
        if (file.size > MAX_VIDEO_BYTES) {
          errorMessages.push(
            'Video terlalu besar. Mohon pilih video yang lebih pendek atau berukuran maksimal 20 MB.'
          );
          continue;
        }
        try {
          const { url, duration } = await getVideoDurationSeconds(file);
          if (duration > MAX_VIDEO_SECONDS) {
            URL.revokeObjectURL(url);
            errorMessages.push(
              'Video terlalu panjang (lebih dari 30 detik). Mohon pilih video yang lebih pendek.'
            );
            continue;
          }
          added.push({
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'video',
            name: file.name,
            sizeBytes: file.size,
            durationSeconds: duration > 0 ? Math.round(duration) : undefined,
            url,
          });
          currentVideos += 1;
        } catch {
          errorMessages.push(
            'Format video tidak didukung atau tidak dapat diputar. Mohon pilih video MP4 atau WebM.'
          );
        }
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
    }
    if (errorMessages.length > 0) {
      setAttachmentError(errorMessages[0]);
    }

    setIsProcessingMedia(false);
    e.target.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target && target.url.startsWith('blob:')) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((item) => item.id !== id);
    });
    setAttachmentError(null);
  };

  const handleGoToReview = (e: FormEvent) => {
    e.preventDefault();
    setHasAttemptedReview(true);
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      const firstErrorFieldId = validationErrors.reporterName
        ? 'reporterName'
        : validationErrors.reporterContact
          ? 'reporterContact'
          : validationErrors.location
            ? 'location'
            : validationErrors.title
              ? 'title'
              : validationErrors.description
                ? 'description'
                : 'truthConfirmed';
      document.getElementById(firstErrorFieldId)?.focus();
      return;
    }

    setErrors({});
    setIsReviewStep(true);
  };

  const handleFinalSubmit = () => {
    if (isDailyLimitReached) {
      setIsReviewStep(false);
      setErrors({
        reporterContact:
          'Mohon maaf, kontak ini sudah mencapai batas 5 aduan untuk hari ini. Anda dapat melapor kembali besok.',
      });
      return;
    }

    const createdTicket = onSubmit({
      reporterName: reporterName.trim(),
      reporterContact: reporterContact.trim(),
      category,
      location: location.trim(),
      nearestLandmark: nearestLandmark.trim() || undefined,
      coordinates,
      attachments: attachments.length > 0 ? attachments : undefined,
      title: title.trim(),
      description: description.trim(),
      truthConfirmed: true,
      urgency,
    });

    // Clear state without revoking URLs that were just passed into the new complaint
    setReporterName('');
    setReporterContact('');
    setCategory('Infrastruktur & Jalan');
    setLocation('');
    setNearestLandmark('');
    setCoordinates(undefined);
    setTitle('');
    setDescription('');
    setUrgency('normal');
    setAttachments([]);
    setTruthConfirmed(false);
    setErrors({});
    setHasAttemptedReview(false);
    setIsReviewStep(false);
    setLocationHelperMessage(null);
    setAttachmentError(null);
    setSubmittedTicketCode(createdTicket);
  };

  const hasValidationErrors = Object.values(errors).some(Boolean);

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <div className="text-xs font-semibold text-blue-700 font-mono tabular-nums">
          03 — Buat Aduan
        </div>
        <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
          Sampaikan Keluhan Anda
        </h2>
        <p className="mt-1.5 text-base text-slate-600">
          Isi formulir singkat di bawah ini dengan bahasa sehari-hari. Sebelum dikirim, Anda bisa memeriksa kembali ringkasan laporan Anda.
        </p>
      </div>

      {submittedTicketCode && (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 sm:p-6 max-w-4xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="w-6 h-6 text-emerald-700 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="text-base font-semibold text-emerald-950">
                Terima kasih, aduan Anda sudah kami terima. Nomor tiket:{' '}
                <span className="font-mono font-bold">
                  {submittedTicketCode}
                </span>
                .
              </p>
              <p className="mt-1 text-sm text-emerald-900">
                Catat atau salin nomor tiket di atas untuk memantau perkembangan penanganan kapan saja.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {onViewTicket && (
              <button
                type="button"
                onClick={() => onViewTicket(submittedTicketCode)}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200 whitespace-nowrap"
              >
                Cek Status Tiket
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubmittedTicketCode(null)}
              className="px-3.5 py-2.5 text-sm font-medium text-emerald-900 bg-white border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors duration-200 whitespace-nowrap"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Layar Ringkasan Sebelum Mengirim Aduan */}
      {isReviewStep ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 max-w-4xl">
          <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
            <CheckCircle2
              className="w-5 h-5 text-blue-700 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Periksa Ringkasan Aduan Anda
              </h3>
              <p className="mt-0.5 text-sm text-slate-600">
                Pastikan data diri, lokasi, dan cerita keluhan sudah benar sebelum menekan tombol <strong>Kirim Aduan</strong>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Nama Pelapor
              </div>
              <div className="mt-1 font-semibold text-slate-900">
                {reporterName}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">
                Kontak yang Bisa Dihubungi
              </div>
              <div className="mt-1 font-semibold text-slate-900">
                {reporterContact}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">
                Kategori Keluhan
              </div>
              <div className="mt-1 font-semibold text-slate-900 inline-flex items-center gap-2">
                <CategoryIcon
                  category={category}
                  className="w-4 h-4 text-blue-700 shrink-0"
                />
                <span>{category}</span>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">
                Tingkat Urgensi
              </div>
              <div className="mt-1 font-semibold text-slate-900">
                {urgency === 'prioritas'
                  ? 'Segera / Prioritas'
                  : 'Biasa / Normal'}
              </div>
            </div>

            <div className="sm:col-span-2">
              <div className="text-xs font-medium text-slate-500">
                Lokasi Kejadian
              </div>
              <div className="mt-1 font-semibold text-slate-900">
                {location}
              </div>
              {nearestLandmark.trim() && (
                <div className="mt-0.5 text-sm text-slate-700">
                  Patokan terdekat: {nearestLandmark.trim()}
                </div>
              )}
              {coordinates && (
                <div className="mt-0.5 text-xs font-mono text-slate-500 tabular-nums">
                  Titik peta: {coordinates.lat.toFixed(5)},{' '}
                  {coordinates.lng.toFixed(5)}
                </div>
              )}
            </div>

            <div className="sm:col-span-2 pt-3 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500">
                Judul Keluhan
              </div>
              <div className="mt-1 text-base font-bold text-slate-900">
                {title}
              </div>
            </div>

            <div className="sm:col-span-2">
              <div className="text-xs font-medium text-slate-500">
                Uraian Keluhan
              </div>
              <p className="mt-1 text-slate-700 leading-relaxed whitespace-pre-line">
                {description}
              </p>
            </div>

            <div className="sm:col-span-2 pt-3 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500 mb-2">
                Lampiran Bukti
              </div>
              {attachments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Tidak ada foto atau video yang dilampirkan.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="border border-slate-200 rounded-lg p-2.5 bg-slate-50/70 space-y-2"
                    >
                      {att.kind === 'image' ? (
                        <img
                          src={att.url}
                          alt={att.name}
                          className="w-full h-36 object-cover rounded-md bg-slate-100"
                        />
                      ) : (
                        <video
                          src={att.url}
                          controls
                          className="w-full h-36 rounded-md bg-slate-900"
                        />
                      )}
                      <div className="text-xs text-slate-600 truncate tabular-nums">
                        {att.name} · {formatFileSize(att.sizeBytes)}
                        {att.durationSeconds
                          ? ` · ${att.durationSeconds} dtk`
                          : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sm:col-span-2 pt-3 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500">
                Pernyataan Pelapor
              </div>
              <div className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Saya menyatakan informasi ini benar</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Aduan baru akan berstatus <strong>Belum terverifikasi</strong> sampai diperiksa oleh petugas Humas.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsReviewStep(false)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Ubah Isian</span>
            </button>
            <button
              type="button"
              onClick={handleFinalSubmit}
              className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Kirim Aduan
            </button>
          </div>
        </div>
      ) : (
        /* Step 1: Form Isian Aduan */
        <form
          onSubmit={handleGoToReview}
          noValidate
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 max-w-4xl"
        >
          {/* Identitas Pelapor */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
              1. Data Diri Pelapor
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reporterName"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Nama Lengkap <span className="text-rose-600">*</span>
                </label>
                <input
                  id="reporterName"
                  type="text"
                  value={reporterName}
                  onChange={(e) => {
                    setReporterName(e.target.value);
                    if (errors.reporterName) {
                      setErrors((prev) => ({
                        ...prev,
                        reporterName: undefined,
                      }));
                    }
                  }}
                  placeholder="Contoh: Agus Hermawan"
                  className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                    errors.reporterName
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                      : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                  }`}
                />
                {errors.reporterName && (
                  <p className="mt-1.5 text-xs text-rose-600 flex items-start gap-1">
                    <AlertCircle
                      className="w-3.5 h-3.5 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{errors.reporterName}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reporterContact"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Nomor HP / WhatsApp / Email{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="reporterContact"
                  type="text"
                  value={reporterContact}
                  onChange={(e) => {
                    setReporterContact(e.target.value);
                    if (errors.reporterContact) {
                      setErrors((prev) => ({
                        ...prev,
                        reporterContact: undefined,
                      }));
                    }
                  }}
                  placeholder="Contoh: 0812-3456-7890"
                  className={`w-full px-3.5 py-2.5 text-base rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                    errors.reporterContact
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                      : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                  }`}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Masukkan nomor HP aktif (08...) atau email yang benar agar petugas dapat menghubungi Anda. Maksimal 5 aduan per kontak per hari.
                </p>
                {todayComplaintsForContact > 0 && !isDailyLimitReached && (
                  <p className="mt-1 text-xs text-blue-700 font-medium tabular-nums">
                    Kontak ini sudah mengirim {todayComplaintsForContact} dari batas {DAILY_COMPLAINT_LIMIT} aduan hari ini.
                  </p>
                )}
                {isDailyLimitReached && (
                  <p className="mt-1.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-start gap-1.5">
                    <AlertCircle
                      className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>
                      Mohon maaf, kontak ini sudah mencapai batas 5 aduan untuk hari ini. Silakan kirim aduan baru kembali besok agar seluruh warga mendapat giliran yang adil.
                    </span>
                  </p>
                )}
                {errors.reporterContact && !isDailyLimitReached && (
                  <p className="mt-1.5 text-xs text-rose-600 flex items-start gap-1">
                    <AlertCircle
                      className="w-3.5 h-3.5 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{errors.reporterContact}</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Kategori dengan Ikon Sederhana & Urgensi */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
              2. Pilih Kategori &amp; Lokasi Kejadian
            </h3>

            <div>
              <span
                id="category-group-label"
                className="block text-sm font-medium text-slate-800 mb-2"
              >
                Kategori Keluhan
              </span>
              <div
                role="radiogroup"
                aria-labelledby="category-group-label"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
              >
                {COMPLAINT_CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCategory(cat)}
                      className={`px-3.5 py-2.5 rounded-lg border text-left flex items-center gap-2.5 text-sm transition-colors ${
                        selected
                          ? 'bg-blue-50/80 border-blue-600 text-blue-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <CategoryIcon
                        category={cat}
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      />
                      <span className="leading-snug">{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-w-sm">
              <span className="block text-sm font-medium text-slate-800 mb-1.5">
                Seberapa Mendesak?
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setUrgency('normal')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                    urgency === 'normal'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Biasa / Normal
                </button>
                <button
                  type="button"
                  onClick={() => setUrgency('prioritas')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                    urgency === 'prioritas'
                      ? 'bg-white text-rose-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Segera / Prioritas
                </button>
              </div>
            </div>

            {/* Lokasi Kejadian dengan 3 Cara Mengisi */}
            <div className="space-y-2.5">
              <label
                htmlFor="location"
                className="block text-sm font-medium text-slate-800"
              >
                Lokasi kejadian <span className="text-rose-600">*</span>
              </label>
              <input
                id="location"
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  if (errors.location) {
                    setErrors((prev) => ({ ...prev, location: undefined }));
                  }
                }}
                placeholder="Ketik alamat atau patokan, misalnya: Jl. Merdeka No. 12, dekat Balai Desa"
                className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.location
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                }`}
              />

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={isLocating}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  {isLocating ? (
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Crosshair
                      className="w-3.5 h-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {isLocating ? 'Mengambil lokasi...' : 'Gunakan lokasi saya'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsMapOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
                >
                  <MapPin
                    className="w-3.5 h-3.5 text-blue-700 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Tidak tahu alamatnya? Pilih di peta</span>
                </button>
              </div>

              {coordinates && (
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    Titik peta: {coordinates.lat.toFixed(5)},{' '}
                    {coordinates.lng.toFixed(5)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCoordinates(undefined)}
                    className="text-slate-600 hover:text-rose-700 underline underline-offset-2"
                  >
                    Hapus titik peta
                  </button>
                </div>
              )}

              {locationHelperMessage && (
                <p className="text-xs text-slate-600">
                  {locationHelperMessage}
                </p>
              )}

              {errors.location && (
                <p className="text-xs text-rose-600 flex items-start gap-1">
                  <AlertCircle
                    className="w-3.5 h-3.5 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{errors.location}</span>
                </p>
              )}

              {/* Kolom Opsional: Patokan Terdekat */}
              <div className="pt-1">
                <label
                  htmlFor="nearestLandmark"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Patokan terdekat{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (opsional)
                  </span>
                </label>
                <input
                  id="nearestLandmark"
                  type="text"
                  value={nearestLandmark}
                  onChange={(e) => setNearestLandmark(e.target.value)}
                  placeholder="Contoh: dekat SMPN 3 atau seberang minimarket"
                  className="w-full px-3.5 py-2.5 text-base rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Isi patokan yang mudah dikenali warga agar petugas lebih cepat menemukan titik lokasi.
                </p>
              </div>
            </div>
          </div>

          {/* Uraian & Lampiran Bukti */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
              3. Cerita Keluhan &amp; Lampiran Bukti
            </h3>

            <div>
              <label
                htmlFor="title"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Judul Singkat Keluhan <span className="text-rose-600">*</span>
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) {
                    setErrors((prev) => ({ ...prev, title: undefined }));
                  }
                }}
                placeholder="Contoh: Lampu jalan padam di persimpangan utama"
                className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.title
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                }`}
              />
              {errors.title && (
                <p className="mt-1.5 text-xs text-rose-600 flex items-start gap-1">
                  <AlertCircle
                    className="w-3.5 h-3.5 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{errors.title}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Ceritakan Keluhan Anda <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="description"
                rows={4}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) {
                    setErrors((prev) => ({ ...prev, description: undefined }));
                  }
                }}
                placeholder="Jelaskan kondisi yang terjadi, sejak kapan berlangsung, dan dampaknya bagi warga..."
                className={`w-full px-3.5 py-2.5 text-base rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 resize-y ${
                  errors.description
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                }`}
              />
              <p className="mt-1 text-xs text-slate-500">
                Tulis secara singkat dengan bahasa sehari-hari agar petugas cepat memahami masalahnya.
              </p>
              {errors.description && (
                <p className="mt-1.5 text-xs text-rose-600 flex items-start gap-1">
                  <AlertCircle
                    className="w-3.5 h-3.5 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{errors.description}</span>
                </p>
              )}
            </div>

            {/* Kolom Opsional: Lampirkan foto atau video (maksimal 3 foto & 1 video pendek) */}
            <div className="space-y-3 pt-1">
              <label
                htmlFor="media-attachment-input"
                className="block text-sm font-medium text-slate-800"
              >
                Lampirkan foto atau video{' '}
                <span className="text-xs font-normal text-slate-500">
                  (opsional)
                </span>
              </label>

              <input
                ref={fileInputRef}
                id="media-attachment-input"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                multiple
                onChange={handleFilesSelected}
                className="sr-only"
              />

              <div className="border border-dashed border-slate-300 rounded-xl p-4 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-sm font-medium text-slate-800">
                    Unggah foto kondisi lapangan atau video pendek
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Foto terpasang: {imageAttachments.length}/3 · Video terpasang:{' '}
                    {videoAttachments.length}/1
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={
                    isProcessingMedia ||
                    (imageAttachments.length >= MAX_PHOTOS &&
                      videoAttachments.length >= MAX_VIDEOS)
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {isProcessingMedia ? (
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {isProcessingMedia ? 'Memproses file...' : 'Unggah Foto / Video'}
                  </span>
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Batas lampiran: maksimal 3 foto (JPG/PNG) dan 1 video pendek (maksimal 30 detik atau ukuran 20 MB).
              </p>

              {attachmentError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 flex items-start gap-2">
                  <AlertCircle
                    className="w-4 h-4 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{attachmentError}</span>
                </p>
              )}

              {/* Pratinjau Foto & Video yang Dipilih */}
              {attachments.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="border border-slate-200 rounded-xl p-3 bg-white space-y-2.5"
                    >
                      {att.kind === 'image' ? (
                        <img
                          src={att.url}
                          alt={att.name}
                          className="w-full h-40 object-cover rounded-lg bg-slate-100"
                        />
                      ) : (
                        <div className="relative">
                          <video
                            src={att.url}
                            controls
                            className="w-full h-40 rounded-lg bg-slate-900"
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-800 truncate flex items-center gap-1.5">
                            {att.kind === 'video' && (
                              <Film
                                className="w-3.5 h-3.5 text-blue-700 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate">{att.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {formatFileSize(att.sizeBytes)}
                            {att.durationSeconds
                              ? ` · ${att.durationSeconds} detik`
                              : ''}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att.id)}
                          aria-label={`Hapus ${att.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pernyataan Kebenaran Informasi */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <label
              htmlFor="truthConfirmed"
              className="flex items-start gap-3 cursor-pointer"
            >
              <input
                id="truthConfirmed"
                type="checkbox"
                checked={truthConfirmed}
                onChange={(e) => {
                  setTruthConfirmed(e.target.checked);
                  if (errors.truthConfirmed) {
                    setErrors((prev) => ({
                      ...prev,
                      truthConfirmed: undefined,
                    }));
                  }
                }}
                className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
              />
              <span className="space-y-1">
                <span className="block text-sm font-semibold text-slate-900">
                  Saya menyatakan informasi ini benar{' '}
                  <span className="text-rose-600">*</span>
                </span>
                <span className="block text-xs text-slate-600 leading-relaxed">
                  Mohon pastikan keterangan, lokasi, dan bukti yang Anda kirim sesuai kejadian sebenarnya agar tim Humas dapat menindaklanjuti dengan tepat.
                </span>
              </span>
            </label>
            {errors.truthConfirmed && (
              <p className="pl-7 text-xs text-rose-600 flex items-start gap-1">
                <AlertCircle
                  className="w-3.5 h-3.5 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{errors.truthConfirmed}</span>
              </p>
            )}
          </div>

          {hasAttemptedReview && hasValidationErrors && (
            <div
              role="alert"
              className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5"
            >
              Masih ada kolom wajib bertanda <strong>*</strong> atau pernyataan yang belum lengkap. Mohon periksa pesan di bawah kolom terkait.
            </div>
          )}

          {/* Actions */}
          <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Anda akan melihat ringkasan isian terlebih dahulu sebelum aduan dikirim.
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                Bersihkan Isian
              </button>
              <button
                type="submit"
                disabled={isDailyLimitReached}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
              >
                Periksa Ringkasan
              </button>
            </div>
          </div>
        </form>
      )}

      {/* OpenStreetMap Leaflet Modal */}
      <LocationPickerModal
        isOpen={isMapOpen}
        initialCoordinates={coordinates}
        onClose={() => setIsMapOpen(false)}
        onConfirm={handleConfirmMapLocation}
      />
    </div>
  );
}
