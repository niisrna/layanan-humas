export type ComplaintStatus = 'baru' | 'diproses' | 'tidak_valid' | 'selesai';

export type ValidationState = 'menunggu' | 'valid' | 'tidak_valid' | 'perlu_info';

export type FlowStepId =
  | 'diterima'
  | 'diverifikasi'
  | 'koordinasi'
  | 'tanggapan_disusun'
  | 'tanggapan_dikirim'
  | 'penilaian'
  | 'evaluasi';

export interface FlowStepDefinition {
  id: FlowStepId;
  label: string;
}

export const FLOW_STEPS: FlowStepDefinition[] = [
  { id: 'diterima', label: 'Keluhan diterima' },
  { id: 'diverifikasi', label: 'Diverifikasi' },
  { id: 'koordinasi', label: 'Koordinasi divisi terkait' },
  { id: 'tanggapan_disusun', label: 'Tanggapan disusun' },
  {
    id: 'tanggapan_dikirim',
    label: 'Tanggapan dan notifikasi dikirim ke pelapor',
  },
  { id: 'penilaian', label: 'Pelapor memberi penilaian' },
  { id: 'evaluasi', label: 'Evaluasi layanan' },
];

export type ComplaintCategory =
  | 'Infrastruktur & Jalan'
  | 'Pelayanan Publik'
  | 'Kebersihan & Lingkungan'
  | 'Lalu Lintas & Parkir'
  | 'Administrasi Kependudukan'
  | 'Lainnya';

export type ComplaintKind =
  | 'Kerusakan Infrastruktur'
  | 'Pengaduan Layanan Publik'
  | 'Kebersihan & Lingkungan'
  | 'Ketertiban & Lalu Lintas'
  | 'Administrasi & Kependudukan'
  | 'Permintaan Informasi';

export type RelatedDivision =
  | 'Dinas Pekerjaan Umum (PUPR)'
  | 'Dinas Perhubungan'
  | 'Dinas Lingkungan Hidup'
  | 'Dinas Kependudukan & Capil'
  | 'Bagian Pelayanan Publik'
  | 'Bagian Humas & Protokol';

export type ComplaintUrgency = 'normal' | 'prioritas';

export type TimelineStage =
  | 'masuk'
  | 'validasi'
  | 'tidak_valid'
  | 'info_tambahan'
  | 'diproses'
  | 'tanggapan'
  | 'penilaian'
  | 'selesai';

export interface TimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  detail?: string;
  actor: string;
  stage: TimelineStage;
}

export interface ComplaintRating {
  score: number; // 1 to 5
  comment?: string;
  submittedAt: string;
}

export interface ComplaintCoordinates {
  lat: number;
  lng: number;
}

export interface ComplaintAttachment {
  id: string;
  kind: 'image' | 'video';
  name: string;
  sizeBytes: number;
  durationSeconds?: number;
  url: string;
}

export interface VerificationChecklist {
  locationClear: boolean;
  hasEvidence: boolean;
  contactReachable: boolean;
  notDuplicate: boolean;
}

export interface StatusChangeEntry {
  id: string;
  timestamp: string;
  actor: string;
  change: string;
  note?: string;
}

export interface Complaint {
  id: string;
  ticketCode: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  nearestLandmark?: string;
  coordinates?: ComplaintCoordinates;
  attachments?: ComplaintAttachment[];
  reporterName: string;
  reporterContact: string;
  reporterPhone?: string;
  reporterEmail?: string;
  isAnonymous?: boolean;
  truthConfirmed?: boolean;
  status: ComplaintStatus;
  urgency: ComplaintUrgency;
  validationState: ValidationState;
  verificationChecklist?: VerificationChecklist;
  invalidReason?: string;
  /** 1-based index into FLOW_STEPS representing the active ("Sedang berjalan") step, or 8 when all 7 steps are completed */
  currentFlowStep: number;
  stepTimestamps: Partial<Record<FlowStepId, string>>;
  complaintKind?: ComplaintKind;
  assignedDivision?: RelatedDivision;
  createdAt: string;
  updatedAt: string;
  officerNote?: string;
  rating?: ComplaintRating;
  evaluationSummary?: string;
  timeline: TimelineEvent[];
  statusHistory?: StatusChangeEntry[];
}

export interface NewComplaintInput {
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  nearestLandmark?: string;
  coordinates?: ComplaintCoordinates;
  attachments?: ComplaintAttachment[];
  reporterName: string;
  reporterContact: string;
  reporterPhone?: string;
  reporterEmail?: string;
  isAnonymous?: boolean;
  truthConfirmed: boolean;
  urgency: ComplaintUrgency;
}

export interface AppNotification {
  id: string;
  complaintId: string;
  ticketCode: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'masuk' | 'verifikasi' | 'tanggapan' | 'penilaian' | 'tidak_valid';
}

export const DAILY_COMPLAINT_LIMIT = 5;

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Infrastruktur & Jalan',
  'Pelayanan Publik',
  'Kebersihan & Lingkungan',
  'Lalu Lintas & Parkir',
  'Administrasi Kependudukan',
  'Lainnya',
];

export const COMPLAINT_KINDS: ComplaintKind[] = [
  'Kerusakan Infrastruktur',
  'Pengaduan Layanan Publik',
  'Kebersihan & Lingkungan',
  'Ketertiban & Lalu Lintas',
  'Administrasi & Kependudukan',
  'Permintaan Informasi',
];

export const RELATED_DIVISIONS: RelatedDivision[] = [
  'Dinas Pekerjaan Umum (PUPR)',
  'Dinas Perhubungan',
  'Dinas Lingkungan Hidup',
  'Dinas Kependudukan & Capil',
  'Bagian Pelayanan Publik',
  'Bagian Humas & Protokol',
];

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  baru: 'Baru',
  diproses: 'Diproses',
  tidak_valid: 'Tidak valid',
  selesai: 'Selesai',
};

export function normalizeContactKey(contact: string): string {
  const trimmed = contact.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    return `0${digits.slice(2)}`;
  }
  return digits || trimmed;
}

export function isValidPhoneFormat(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return false;
  const stripped = trimmed.replace(/[\s\-().+]/g, '');
  if (!/^\d{9,15}$/.test(stripped)) {
    return false;
  }
  return (
    stripped.startsWith('08') ||
    stripped.startsWith('628') ||
    stripped.startsWith('02') ||
    stripped.startsWith('62')
  );
}

export function isValidEmailFormat(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidContactFormat(contact: string): boolean {
  const trimmed = contact.trim();
  if (!trimmed) return false;
  if (trimmed.includes('@')) {
    return isValidEmailFormat(trimmed);
  }
  return isValidPhoneFormat(trimmed);
}

export function getComplaintContactsForLimit(complaint: {
  reporterContact?: string;
  reporterPhone?: string;
  reporterEmail?: string;
}): string[] {
  const keys = new Set<string>();
  if (complaint.reporterPhone?.trim()) {
    keys.add(normalizeContactKey(complaint.reporterPhone));
  }
  if (complaint.reporterEmail?.trim()) {
    keys.add(normalizeContactKey(complaint.reporterEmail));
  }
  if (complaint.reporterContact?.trim()) {
    const parts = complaint.reporterContact.split('·');
    for (const part of parts) {
      const cleaned = part.trim();
      if (cleaned) {
        keys.add(normalizeContactKey(cleaned));
      }
    }
  }
  return Array.from(keys);
}

export function maskNameToInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed.toLowerCase() === 'anonim') {
    return 'Anonim';
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'Anonim';
  return words
    .map((word) => {
      const firstChar = word.charAt(0).toUpperCase();
      return firstChar ? `${firstChar}.` : '';
    })
    .filter(Boolean)
    .join(' ');
}

export function formatReporterDisplayName(
  reporterName: string,
  options: { isStaffMode: boolean; isAnonymous?: boolean }
): string {
  const trimmed = reporterName.trim();
  const isAnonName = !trimmed || trimmed.toLowerCase() === 'anonim';
  if (options.isStaffMode) {
    if (options.isAnonymous) {
      return isAnonName ? 'Anonim' : `${trimmed} (Anonim di publik)`;
    }
    return isAnonName ? 'Anonim' : trimmed;
  }
  if (options.isAnonymous || isAnonName) {
    return 'Anonim';
  }
  return maskNameToInitials(trimmed);
}

export function formatContactForDisplay(
  complaint: Pick<Complaint, 'reporterContact' | 'reporterPhone' | 'reporterEmail'>,
  isStaffMode: boolean
): string {
  if (!isStaffMode) {
    return 'Terlindungi (hanya terlihat petugas)';
  }
  const parts: string[] = [];
  if (complaint.reporterPhone?.trim()) {
    parts.push(complaint.reporterPhone.trim());
  }
  if (complaint.reporterEmail?.trim()) {
    parts.push(complaint.reporterEmail.trim());
  }
  if (parts.length > 0) {
    return parts.join(' · ');
  }
  return complaint.reporterContact;
}

export function isSameLocalDay(isoA: string, isoB: string): boolean {
  const a = new Date(isoA);
  const b = new Date(isoB);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const LOCATION_STOP_WORDS = new Set([
  'jl',
  'jln',
  'jalan',
  'no',
  'nomor',
  'kel',
  'kelurahan',
  'kec',
  'kecamatan',
  'rt',
  'rw',
  'blok',
  'km',
  'di',
  'dan',
  'yang',
  'kota',
  'dekat',
  'depan',
  'sisi',
  'arah',
  'titik',
  'koordinat',
]);

function extractLocationTokens(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !LOCATION_STOP_WORDS.has(word));
  return new Set(cleaned);
}

function haversineMeters(
  a: ComplaintCoordinates,
  b: ComplaintCoordinates
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function findSimilarComplaints(
  target: Complaint,
  allComplaints: Complaint[]
): Complaint[] {
  const targetTokens = extractLocationTokens(
    `${target.location} ${target.nearestLandmark ?? ''}`
  );
  const targetLocLower = target.location.trim().toLowerCase();

  return allComplaints.filter((other) => {
    if (other.id === target.id) return false;
    if (other.category !== target.category) return false;

    if (target.coordinates && other.coordinates) {
      if (haversineMeters(target.coordinates, other.coordinates) <= 450) {
        return true;
      }
    }

    const otherLocLower = other.location.trim().toLowerCase();
    if (
      targetLocLower.length >= 6 &&
      otherLocLower.length >= 6 &&
      (targetLocLower.includes(otherLocLower) ||
        otherLocLower.includes(targetLocLower))
    ) {
      return true;
    }

    const otherTokens = extractLocationTokens(
      `${other.location} ${other.nearestLandmark ?? ''}`
    );
    let overlapCount = 0;
    for (const token of targetTokens) {
      if (otherTokens.has(token)) {
        overlapCount += 1;
      }
    }
    return overlapCount >= 2;
  });
}

export function getActiveFlowLabel(complaint: Complaint): string {
  if (complaint.status === 'tidak_valid') {
    return 'Tidak valid · Perlu info tambahan';
  }
  if (complaint.status === 'baru' && complaint.validationState === 'menunggu') {
    return 'Belum terverifikasi';
  }
  if (complaint.status === 'baru' && complaint.validationState === 'perlu_info') {
    return 'Butuh informasi tambahan';
  }
  if (complaint.currentFlowStep > FLOW_STEPS.length) {
    return 'Evaluasi layanan selesai';
  }
  const idx = Math.max(0, Math.min(FLOW_STEPS.length - 1, complaint.currentFlowStep - 1));
  return FLOW_STEPS[idx].label;
}

export function formatIndonesianDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatIndonesianDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatIndonesianTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
