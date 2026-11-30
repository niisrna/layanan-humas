import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';
import {
  ArrowUp,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Home,
  ListChecks,
  Mail,
  MapPin,
  Menu,
  Phone,
  Plus,
  RotateCcw,
  Shield,
  X,
} from 'lucide-react';
import {
  INITIAL_COMPLAINTS,
  INITIAL_NOTIFICATIONS,
} from './data/initialComplaints';
import {
  AppNotification,
  Complaint,
  ComplaintCategory,
  ComplaintKind,
  ComplaintStatus,
  DAILY_COMPLAINT_LIMIT,
  FlowStepId,
  NewComplaintInput,
  RelatedDivision,
  StatusChangeEntry,
  TimelineEvent,
  ValidationState,
  VerificationChecklist,
  formatReporterDisplayName,
  getComplaintContactsForLimit,
  isSameLocalDay,
} from './types/complaint';
import { DashboardSummary } from './components/DashboardSummary';
import { ComplaintList } from './components/ComplaintList';
import { ComplaintForm } from './components/ComplaintForm';
import { ComplaintDetailDrawer } from './components/ComplaintDetailDrawer';
import { NotificationBell } from './components/NotificationBell';
import { FaqSection } from './components/FaqSection';
import { StaffPinModal } from './components/StaffPinModal';

const STORAGE_KEY = 'aduan_humas_complaints_v3';
const STORAGE_NOTIF_KEY = 'aduan_humas_notifications_v3';
const STORAGE_MY_IDS_KEY = 'aduan_humas_my_ids_v1';

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore media query errors
  }
  return 'light';
}

function buildInitialStatusHistory(timeline: TimelineEvent[]): StatusChangeEntry[] {
  return timeline.map((event) => ({
    id: `hist-${event.id}`,
    timestamp: event.timestamp,
    actor: event.actor,
    change: event.title,
    note: event.detail,
  }));
}

function isChecklistComplete(checklist?: VerificationChecklist): boolean {
  if (!checklist) return false;
  return (
    checklist.locationClear &&
    checklist.hasEvidence &&
    checklist.contactReachable &&
    checklist.notDuplicate
  );
}

function normalizeComplaint(raw: Partial<Complaint>): Complaint {
  const createdAt = raw.createdAt ?? new Date().toISOString();
  const status: ComplaintStatus =
    raw.status === 'diproses' ||
    raw.status === 'selesai' ||
    raw.status === 'tidak_valid'
      ? raw.status
      : 'baru';
  const validationState: ValidationState =
    raw.validationState ??
    (status === 'baru'
      ? 'menunggu'
      : status === 'tidak_valid'
        ? 'tidak_valid'
        : 'valid');

  const inferredStep =
    typeof raw.currentFlowStep === 'number'
      ? raw.currentFlowStep
      : status === 'selesai'
        ? 8
        : status === 'diproses'
          ? 3
          : 2;

  const stepTimestamps: Partial<Record<FlowStepId, string>> =
    raw.stepTimestamps ?? {
      diterima: createdAt,
    };

  const defaultTimeline: TimelineEvent[] =
    Array.isArray(raw.timeline) && raw.timeline.length > 0
      ? raw.timeline
      : [
          {
            id: `tl-${raw.id ?? Date.now()}-1`,
            timestamp: createdAt,
            title: 'Keluhan diterima sistem',
            detail: `Laporan masuk dari ${raw.reporterName ?? 'Warga'}.`,
            actor: 'Pelapor',
            stage: 'masuk',
          },
        ];

  const statusHistory: StatusChangeEntry[] =
    Array.isArray(raw.statusHistory) && raw.statusHistory.length > 0
      ? raw.statusHistory
      : buildInitialStatusHistory(defaultTimeline);

  const seedMatch = INITIAL_COMPLAINTS.find((seed) => seed.id === raw.id);

  return {
    id: raw.id ?? `cmp-${Date.now()}`,
    ticketCode: raw.ticketCode ?? 'ADU-2026-000',
    title: raw.title ?? 'Keluhan tanpa judul',
    description: raw.description ?? '',
    category: raw.category ?? 'Lainnya',
    location: raw.location ?? '-',
    nearestLandmark: raw.nearestLandmark ?? seedMatch?.nearestLandmark,
    coordinates: raw.coordinates ?? seedMatch?.coordinates,
    attachments: Array.isArray(raw.attachments)
      ? raw.attachments.filter(
          (a) =>
            a &&
            typeof a.url === 'string' &&
            a.url.length > 0 &&
            !a.url.startsWith('blob:')
        )
      : undefined,
    reporterName: raw.reporterName ?? 'Anonim',
    reporterContact: raw.reporterContact ?? '-',
    reporterPhone: raw.reporterPhone,
    reporterEmail: raw.reporterEmail,
    isAnonymous: raw.isAnonymous,
    truthConfirmed: raw.truthConfirmed ?? true,
    status,
    urgency: raw.urgency === 'prioritas' ? 'prioritas' : 'normal',
    validationState,
    verificationChecklist: raw.verificationChecklist,
    invalidReason: raw.invalidReason,
    currentFlowStep: inferredStep,
    stepTimestamps,
    complaintKind: raw.complaintKind,
    assignedDivision: raw.assignedDivision,
    createdAt,
    updatedAt: raw.updatedAt ?? createdAt,
    officerNote: raw.officerNote,
    rating: raw.rating,
    evaluationSummary: raw.evaluationSummary,
    timeline: defaultTimeline,
    statusHistory,
  };
}

function loadStoredComplaints(): Complaint[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return INITIAL_COMPLAINTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => normalizeComplaint(item));
    }
    return INITIAL_COMPLAINTS;
  } catch {
    return INITIAL_COMPLAINTS;
  }
}

function loadStoredNotifications(): AppNotification[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_NOTIF_KEY);
    if (!raw) {
      return INITIAL_NOTIFICATIONS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return INITIAL_NOTIFICATIONS;
  } catch {
    return INITIAL_NOTIFICATIONS;
  }
}

function loadStoredMyIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_MY_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function generateNextTicketCode(complaints: Complaint[]): string {
  const year = new Date().getFullYear();
  let maxNumber = 41;
  for (const item of complaints) {
    const parts = item.ticketCode.split('-');
    const numeric = Number.parseInt(parts[parts.length - 1] ?? '', 10);
    if (!Number.isNaN(numeric) && numeric > maxNumber) {
      maxNumber = numeric;
    }
  }
  return `ADU-${year}-${String(maxNumber + 1).padStart(3, '0')}`;
}

const HOW_IT_WORKS_STEPS = [
  {
    number: '1',
    title: 'Tulis keluhan Anda',
    description:
      'Isi formulir singkat berisi lokasi kejadian dan cerita keluhan dengan bahasa sehari-hari.',
  },
  {
    number: '2',
    title: 'Kami periksa keluhan Anda',
    description:
      'Petugas Humas memverifikasi kejelasan laporan agar dapat ditindaklanjuti dengan tepat.',
  },
  {
    number: '3',
    title: 'Kami teruskan ke bagian terkait',
    description:
      'Keluhan yang sudah valid langsung diarahkan ke dinas atau unit yang berwenang.',
  },
  {
    number: '4',
    title: 'Anda menerima tanggapan dan bisa memberi penilaian',
    description:
      'Pantau perkembangan pada garis timeline, terima tanggapan resmi, lalu beri penilaian kepuasan Anda.',
  },
];

const NAV_ITEMS = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'cara-kerja', label: 'Cara Kerja' },
  { id: 'buat-aduan', label: 'Buat Aduan' },
  { id: 'cek-status', label: 'Cek Status' },
  { id: 'kontak', label: 'Kontak' },
];

const MOBILE_MENU_ITEMS = [
  { id: 'cara-kerja', label: 'Cara Kerja' },
  { id: 'buat-aduan', label: 'Buat Aduan' },
  { id: 'cek-status', label: 'Cek Status' },
  { id: 'faq', label: 'Pertanyaan Umum' },
  { id: 'kontak', label: 'Kontak' },
];

function RevealSection({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const isInView = useInView(ref, { once: true, amount: 'some' });
  const [hasRevealed, setHasRevealed] = useState(false);

  useEffect(() => {
    if (isInView) {
      setHasRevealed(true);
    }
  }, [isInView]);

  useEffect(() => {
    if (hasRevealed || prefersReducedMotion) return;
    const checkPosition = () => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight - 40 && rect.bottom > 0) {
        setHasRevealed(true);
      }
    };
    checkPosition();
    window.addEventListener('scroll', checkPosition, { passive: true });
    window.addEventListener('resize', checkPosition, { passive: true });
    return () => {
      window.removeEventListener('scroll', checkPosition);
      window.removeEventListener('resize', checkPosition);
    };
  }, [hasRevealed, prefersReducedMotion]);

  const isVisible = Boolean(prefersReducedMotion || hasRevealed || isInView);

  return (
    <motion.div
      ref={ref}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
      animate={isVisible ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      transition={{
        duration: prefersReducedMotion ? 0 : 0.5,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  const [complaints, setComplaints] =
    useState<Complaint[]>(loadStoredComplaints);
  const [notifications, setNotifications] = useState<AppNotification[]>(
    loadStoredNotifications
  );
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'semua'>(
    'semua'
  );
  const [categoryFilter, setCategoryFilter] = useState<
    ComplaintCategory | 'semua'
  >('semua');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(
    null
  );
  const [drawerIntent, setDrawerIntent] = useState<'tidak_valid' | null>(null);
  const [externalTicketLookup, setExternalTicketLookup] = useState<
    string | null
  >(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isStaffMode, setIsStaffMode] = useState(false);
  const [isStaffPinModalOpen, setIsStaffPinModalOpen] = useState(false);
  const [myComplaintIds, setMyComplaintIds] =
    useState<string[]>(loadStoredMyIds);
  const [listSectionTab, setListSectionTab] = useState<
    'daftar' | 'tindak_lanjut'
  >('daftar');
  const [activeSummaryTab, setActiveSummaryTab] = useState<
    'ringkasan' | 'statistik'
  >('ringkasan');
  const [theme, setTheme] = useState<'light' | 'dark'>(getSystemTheme);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [hideScrollHint, setHideScrollHint] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [isFooterVisible, setIsFooterVisible] = useState(false);

  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const footerRef = useRef<HTMLElement | null>(null);
  const caraKerjaRef = useRef<HTMLDivElement | null>(null);
  const caraKerjaInView = useInView(caraKerjaRef, {
    once: true,
    amount: 0.25,
  });
  const [caraKerjaRevealed, setCaraKerjaRevealed] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setTheme(mq.matches ? 'dark' : 'light');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handleMediaChange);
    return () => mq.removeEventListener('change', handleMediaChange);
  }, []);

  useEffect(() => {
    if (caraKerjaInView) {
      setCaraKerjaRevealed(true);
    }
  }, [caraKerjaInView]);

  useEffect(() => {
    if (caraKerjaRevealed || prefersReducedMotion) return;
    const checkCaraKerja = () => {
      const el = caraKerjaRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight - 120 && rect.bottom > 0) {
        setCaraKerjaRevealed(true);
      }
    };
    checkCaraKerja();
    window.addEventListener('scroll', checkCaraKerja, { passive: true });
    window.addEventListener('resize', checkCaraKerja, { passive: true });
    return () => {
      window.removeEventListener('scroll', checkCaraKerja);
      window.removeEventListener('resize', checkCaraKerja);
    };
  }, [caraKerjaRevealed, prefersReducedMotion]);

  const isCaraKerjaVisible = Boolean(
    prefersReducedMotion || caraKerjaRevealed || caraKerjaInView
  );

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setHasScrolled(y > 8);
      setHideScrollHint(y > 40);
      setShowBackToTop(y > 360);
      if (footerRef.current) {
        const rect = footerRef.current.getBoundingClientRect();
        setIsFooterVisible(rect.top < window.innerHeight - 24);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  useEffect(() => {
    const serializableComplaints = complaints.map((item) => {
      if (!item.attachments || item.attachments.length === 0) return item;
      const persistedAttachments = item.attachments.filter(
        (att) => !att.url.startsWith('blob:')
      );
      return {
        ...item,
        attachments:
          persistedAttachments.length > 0 ? persistedAttachments : undefined,
      };
    });

    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(serializableComplaints)
      );
    } catch {
      try {
        const withoutAttachments = serializableComplaints.map(
          ({ attachments: _dropped, ...rest }) => rest
        );
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(withoutAttachments)
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [complaints]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_NOTIF_KEY,
        JSON.stringify(notifications)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [notifications]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_MY_IDS_KEY,
        JSON.stringify(myComplaintIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [myComplaintIds]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const selectedComplaint =
    complaints.find((item) => item.id === selectedComplaintId) ?? null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  const toggleStaffMode = () => {
    if (isStaffMode) {
      setIsStaffMode(false);
      showToast(
        'Anda telah keluar dari Mode Petugas. Tampilan kembali ke mode warga.'
      );
    } else {
      setMobileMenuOpen(false);
      setIsStaffPinModalOpen(true);
    }
  };

  const handleConfirmStaffPin = () => {
    setIsStaffMode(true);
    setIsStaffPinModalOpen(false);
    showToast(
      'Mode Petugas aktif. Tombol verifikasi dan tindak lanjut kini ditampilkan.'
    );
  };

  const pushNotification = (
    notif: Omit<AppNotification, 'id' | 'read'>
  ) => {
    setNotifications((prev) => [
      {
        ...notif,
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        read: false,
      },
      ...prev,
    ]);
  };

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (!el) return;
    el.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const handleFilterByStatusFromSummary = (
    status: ComplaintStatus | 'semua'
  ) => {
    setListSectionTab('daftar');
    setStatusFilter(status);
    setCategoryFilter('semua');
    scrollToSection('cek-status');
  };

  const handleFilterByCategoryFromSummary = (category: ComplaintCategory) => {
    setListSectionTab('daftar');
    setStatusFilter('semua');
    setCategoryFilter(category);
    scrollToSection('cek-status');
  };

  const handleClaimMyComplaints = (ids: string[]) => {
    if (ids.length === 0) return;
    setMyComplaintIds((prev) => {
      const merged = new Set([...ids, ...prev]);
      return Array.from(merged);
    });
  };

  const handleRemoveMyComplaint = (id: string) => {
    setMyComplaintIds((prev) => prev.filter((itemId) => itemId !== id));
    showToast('Aduan dilepas dari daftar Tindak Lanjut Anda.');
  };

  const handleCreateComplaint = (input: NewComplaintInput): string => {
    const now = new Date().toISOString();
    const newContactKeys = getComplaintContactsForLimit(input);
    const maxTodayCount = newContactKeys.reduce((max, key) => {
      const countForKey = complaints.filter(
        (item) =>
          isSameLocalDay(item.createdAt, now) &&
          getComplaintContactsForLimit(item).includes(key)
      ).length;
      return Math.max(max, countForKey);
    }, 0);

    if (maxTodayCount >= DAILY_COMPLAINT_LIMIT) {
      showToast(
        'Mohon maaf, kontak ini sudah mencapai batas 5 aduan untuk hari ini. Silakan coba lagi besok.'
      );
      return '';
    }

    const ticketCode = generateNextTicketCode(complaints);
    const newId = `cmp-${Date.now()}`;
    const publicActorLabel = formatReporterDisplayName(input.reporterName, {
      isStaffMode: false,
      isAnonymous: input.isAnonymous,
    });
    const initialEvent: TimelineEvent = {
      id: `tl-${Date.now()}-1`,
      timestamp: now,
      title: 'Keluhan diterima sistem (Belum terverifikasi)',
      detail: `Laporan masuk dari ${publicActorLabel} dengan pernyataan kebenaran informasi dan menunggu pemeriksaan staf.`,
      actor: 'Pelapor',
      stage: 'masuk',
    };
    const initialHistory: StatusChangeEntry = {
      id: `hist-${Date.now()}-1`,
      timestamp: now,
      actor: `${input.reporterName} (Pelapor)`,
      change: 'Aduan masuk dengan label Belum terverifikasi',
      note: 'Pelapor mencentang pernyataan "Saya menyatakan informasi ini benar".',
    };

    const created: Complaint = {
      id: newId,
      ticketCode,
      ...input,
      status: 'baru',
      validationState: 'menunggu',
      currentFlowStep: 2,
      stepTimestamps: {
        diterima: now,
      },
      createdAt: now,
      updatedAt: now,
      timeline: [initialEvent],
      statusHistory: [initialHistory],
    };

    setComplaints((prev) => [created, ...prev]);
    setMyComplaintIds((prev) => (prev.includes(newId) ? prev : [newId, ...prev]));
    setStatusFilter('semua');
    setCategoryFilter('semua');
    setExternalTicketLookup(ticketCode);

    pushNotification({
      complaintId: newId,
      ticketCode,
      title: 'Keluhan baru masuk',
      message: `${publicActorLabel} melaporkan: ${input.title}`,
      timestamp: now,
      type: 'masuk',
    });

    showToast(
      `Terima kasih, aduan Anda sudah kami terima. Nomor tiket: ${ticketCode}.`
    );
    return ticketCode;
  };

  const handleSelectValidation = (
    id: string,
    state: ValidationState,
    options?: { reason?: string; checklist?: VerificationChecklist }
  ) => {
    const now = new Date().toISOString();
    const target = complaints.find((c) => c.id === id);

    if (state === 'valid') {
      const effectiveChecklist =
        options?.checklist ?? target?.verificationChecklist;
      if (!isChecklistComplete(effectiveChecklist)) {
        setDrawerIntent(null);
        setSelectedComplaintId(id);
        showToast(
          'Silakan centang 4 daftar periksa verifikasi di detail keluhan sebelum menandai Valid.'
        );
        return;
      }
    }

    if (state === 'tidak_valid' && !options?.reason?.trim()) {
      setDrawerIntent('tidak_valid');
      setSelectedComplaintId(id);
      showToast(
        'Mohon isi alasan singkat di halaman detail sebelum menandai Tidak valid.'
      );
      return;
    }

    setComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (item.validationState === state && state === 'valid') return item;

        const baseHistory =
          item.statusHistory && item.statusHistory.length > 0
            ? item.statusHistory
            : buildInitialStatusHistory(item.timeline);

        if (state === 'tidak_valid') {
          const reasonText = options?.reason?.trim() ?? '';
          const timelineEvent: TimelineEvent = {
            id: `tl-${Date.now()}`,
            timestamp: now,
            title: 'Keluhan ditandai Tidak valid',
            detail: reasonText
              ? `Alasan: ${reasonText}`
              : 'Laporan belum memenuhi kelengkapan data. Tekan "Minta informasi tambahan" agar pelapor melengkapi data.',
            actor: 'Petugas Humas',
            stage: 'tidak_valid',
          };
          const historyEntry: StatusChangeEntry = {
            id: `hist-${Date.now()}`,
            timestamp: now,
            actor: 'Petugas Humas',
            change: 'Status diubah menjadi Tidak valid',
            note: reasonText ? `Alasan: ${reasonText}` : undefined,
          };
          return {
            ...item,
            status: 'tidak_valid',
            validationState: 'tidak_valid',
            verificationChecklist:
              options?.checklist ?? item.verificationChecklist,
            invalidReason: reasonText || item.invalidReason,
            currentFlowStep: 2,
            updatedAt: now,
            timeline: [...item.timeline, timelineEvent],
            statusHistory: [...baseHistory, historyEntry],
          };
        }

        if (state === 'perlu_info') {
          const timelineEvent: TimelineEvent = {
            id: `tl-${Date.now()}`,
            timestamp: now,
            title: 'Minta informasi tambahan (kembali ke Diverifikasi)',
            detail:
              'Status kembali ke tahap Diverifikasi sampai pelapor melengkapi data yang diperlukan.',
            actor: 'Petugas Humas',
            stage: 'info_tambahan',
          };
          const historyEntry: StatusChangeEntry = {
            id: `hist-${Date.now()}`,
            timestamp: now,
            actor: 'Petugas Humas',
            change: 'Status diubah menjadi Butuh informasi tambahan',
            note: 'Menunggu pelapor melengkapi data tambahan.',
          };
          return {
            ...item,
            status: 'baru',
            validationState: 'perlu_info',
            currentFlowStep: 2,
            updatedAt: now,
            timeline: [...item.timeline, timelineEvent],
            statusHistory: [...baseHistory, historyEntry],
          };
        }

        const timelineEvent: TimelineEvent = {
          id: `tl-${Date.now()}`,
          timestamp: now,
          title: 'Keluhan ditandai valid',
          detail:
            'Daftar periksa verifikasi lengkap. Menunggu penentuan jenis keluhan dan divisi terkait.',
          actor: 'Petugas Humas',
          stage: 'validasi',
        };
        const historyEntry: StatusChangeEntry = {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: 'Petugas Humas',
          change: 'Keluhan dinyatakan Valid (daftar periksa verifikasi lengkap)',
          note: 'Lokasi jelas, ada bukti, kontak dapat dihubungi, bukan duplikat.',
        };

        return {
          ...item,
          status: 'baru',
          validationState: 'valid',
          verificationChecklist:
            options?.checklist ?? item.verificationChecklist,
          invalidReason: undefined,
          currentFlowStep: 2,
          updatedAt: now,
          timeline: [...item.timeline, timelineEvent],
          statusHistory: [...baseHistory, historyEntry],
        };
      })
    );

    if (target) {
      if (state === 'tidak_valid') {
        const reasonText = options?.reason?.trim();
        pushNotification({
          complaintId: id,
          ticketCode: target.ticketCode,
          title: 'Status keluhan: Tidak valid',
          message: reasonText
            ? `Alasan: ${reasonText}`
            : 'Data keluhan belum lengkap, perlu informasi tambahan.',
          timestamp: now,
          type: 'tidak_valid',
        });
        showToast(
          `${target.ticketCode} ditandai Tidak valid beserta alasan singkat.`
        );
      } else if (state === 'perlu_info') {
        pushNotification({
          complaintId: id,
          ticketCode: target.ticketCode,
          title: 'Butuh informasi tambahan',
          message:
            'Petugas meminta informasi tambahan agar laporan dapat dilanjutkan ke tahap Diverifikasi.',
          timestamp: now,
          type: 'verifikasi',
        });
        showToast(
          `${target.ticketCode} berstatus Butuh informasi tambahan. Silakan isi balasan pelapor.`
        );
      } else if (state === 'valid') {
        showToast(
          `${target.ticketCode} dinyatakan Valid. Silakan pilih jenis keluhan dan divisi terkait.`
        );
      }
    }

    setDrawerIntent(null);
    setSelectedComplaintId(id);
  };

  const handleCompleteAdditionalInfo = (id: string, additionalInfo: string) => {
    const now = new Date().toISOString();
    const target = complaints.find((c) => c.id === id);

    setComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const baseHistory =
          item.statusHistory && item.statusHistory.length > 0
            ? item.statusHistory
            : buildInitialStatusHistory(item.timeline);
        const event: TimelineEvent = {
          id: `tl-${Date.now()}`,
          timestamp: now,
          title: 'Pelapor melengkapi data tambahan',
          detail: additionalInfo,
          actor: item.reporterName,
          stage: 'info_tambahan',
        };
        const historyEntry: StatusChangeEntry = {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: `${item.reporterName} (Pelapor)`,
          change: 'Data tambahan dilengkapi, kembali ke tahap Diverifikasi',
          note: additionalInfo,
        };
        return {
          ...item,
          description: `${item.description}\n\n[Data tambahan pelapor]: ${additionalInfo}`,
          status: 'baru',
          validationState: 'menunggu',
          currentFlowStep: 2,
          updatedAt: now,
          timeline: [...item.timeline, event],
          statusHistory: [...baseHistory, historyEntry],
        };
      })
    );

    if (target) {
      pushNotification({
        complaintId: id,
        ticketCode: target.ticketCode,
        title: 'Data tambahan diterima',
        message: `${target.reporterName} telah melengkapi data untuk verifikasi ulang.`,
        timestamp: now,
        type: 'verifikasi',
      });
      showToast(
        `Data tambahan untuk ${target.ticketCode} tersimpan. Silakan periksa kembali dan klik Valid.`
      );
    }
  };

  const handleAssignAndProcess = (
    id: string,
    kind: ComplaintKind,
    division: RelatedDivision
  ) => {
    const now = new Date().toISOString();
    let ticketCode = '';
    let movedToProcessing = false;

    setComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        ticketCode = item.ticketCode;
        const wasVerification = item.currentFlowStep <= 2;
        movedToProcessing = wasVerification;

        const baseHistory =
          item.statusHistory && item.statusHistory.length > 0
            ? item.statusHistory
            : buildInitialStatusHistory(item.timeline);

        const nextStep = wasVerification ? 3 : item.currentFlowStep;
        const nextTimestamps = {
          ...item.stepTimestamps,
          diverifikasi: item.stepTimestamps.diverifikasi ?? now,
        };

        const event: TimelineEvent = {
          id: `tl-${Date.now()}`,
          timestamp: now,
          title: wasVerification
            ? 'Diverifikasi & masuk koordinasi divisi terkait'
            : 'Jenis keluhan & divisi terkait diperbarui',
          detail: `Jenis: ${kind} · Divisi: ${division}.`,
          actor: 'Petugas Humas',
          stage: wasVerification ? 'diproses' : 'validasi',
        };
        const historyEntry: StatusChangeEntry = {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: 'Petugas Humas',
          change: wasVerification
            ? `Status diubah menjadi Diproses · Diteruskan ke ${division}`
            : `Klasifikasi diperbarui ke ${division}`,
          note: `Jenis keluhan: ${kind}.`,
        };

        return {
          ...item,
          validationState: 'valid',
          complaintKind: kind,
          assignedDivision: division,
          status: item.status === 'selesai' ? 'selesai' : 'diproses',
          currentFlowStep: nextStep,
          stepTimestamps: nextTimestamps,
          updatedAt: now,
          timeline: [...item.timeline, event],
          statusHistory: [...baseHistory, historyEntry],
        };
      })
    );

    if (ticketCode) {
      if (movedToProcessing) {
        pushNotification({
          complaintId: id,
          ticketCode,
          title: 'Keluhan diverifikasi',
          message: `Diteruskan ke ${division} (${kind}).`,
          timestamp: now,
          type: 'verifikasi',
        });
      }
      showToast(
        movedToProcessing
          ? `${ticketCode} diverifikasi & diteruskan ke ${division}.`
          : `Klasifikasi ${ticketCode} diperbarui.`
      );
    }
  };

  const handleAdvanceToDrafting = (id: string) => {
    const now = new Date().toISOString();
    const target = complaints.find((c) => c.id === id);

    setComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const baseHistory =
          item.statusHistory && item.statusHistory.length > 0
            ? item.statusHistory
            : buildInitialStatusHistory(item.timeline);
        const event: TimelineEvent = {
          id: `tl-${Date.now()}`,
          timestamp: now,
          title: 'Koordinasi divisi terkait selesai',
          detail: `Tanggapan sedang disusun bersama ${item.assignedDivision ?? 'unit terkait'}.`,
          actor: item.assignedDivision ?? 'Petugas Humas',
          stage: 'diproses',
        };
        const historyEntry: StatusChangeEntry = {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: item.assignedDivision ?? 'Petugas Humas',
          change: 'Masuk tahap Tanggapan disusun',
          note: 'Koordinasi divisi terkait selesai.',
        };
        return {
          ...item,
          currentFlowStep: Math.max(item.currentFlowStep, 4),
          stepTimestamps: {
            ...item.stepTimestamps,
            koordinasi: item.stepTimestamps.koordinasi ?? now,
          },
          updatedAt: now,
          timeline: [...item.timeline, event],
          statusHistory: [...baseHistory, historyEntry],
        };
      })
    );

    if (target) {
      showToast(`${target.ticketCode} masuk tahap Tanggapan disusun.`);
    }
  };

  const handleSendResponse = (
    id: string,
    message: string,
    isInfoRequest: boolean
  ) => {
    const now = new Date().toISOString();
    let ticketCode = '';

    setComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        ticketCode = item.ticketCode;
        const baseHistory =
          item.statusHistory && item.statusHistory.length > 0
            ? item.statusHistory
            : buildInitialStatusHistory(item.timeline);

        if (isInfoRequest) {
          const event: TimelineEvent = {
            id: `tl-${Date.now()}`,
            timestamp: now,
            title: 'Permintaan informasi tambahan dikirim',
            detail: message,
            actor: 'Petugas Humas',
            stage: 'info_tambahan',
          };
          const historyEntry: StatusChangeEntry = {
            id: `hist-${Date.now()}`,
            timestamp: now,
            actor: 'Petugas Humas',
            change: 'Mengirim permintaan informasi tambahan ke pelapor',
            note: message,
          };
          return {
            ...item,
            status: 'baru',
            validationState: 'perlu_info',
            currentFlowStep: 2,
            officerNote: message,
            updatedAt: now,
            timeline: [...item.timeline, event],
            statusHistory: [...baseHistory, historyEntry],
          };
        }

        const nextTimestamps: Partial<Record<FlowStepId, string>> = {
          ...item.stepTimestamps,
          diverifikasi: item.stepTimestamps.diverifikasi ?? now,
          koordinasi: item.stepTimestamps.koordinasi ?? now,
          tanggapan_disusun: item.stepTimestamps.tanggapan_disusun ?? now,
          tanggapan_dikirim: now,
        };

        const event: TimelineEvent = {
          id: `tl-${Date.now()}`,
          timestamp: now,
          title: 'Tanggapan dan notifikasi dikirim ke pelapor',
          detail: message,
          actor: 'Petugas Humas',
          stage: 'tanggapan',
        };
        const historyEntry: StatusChangeEntry = {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: 'Petugas Humas',
          change: 'Tanggapan resmi dan notifikasi dikirim ke pelapor',
          note: message,
        };

        return {
          ...item,
          status: item.status === 'selesai' ? 'selesai' : 'diproses',
          validationState: 'valid',
          currentFlowStep: Math.max(item.currentFlowStep, 6),
          stepTimestamps: nextTimestamps,
          officerNote: message,
          updatedAt: now,
          timeline: [...item.timeline, event],
          statusHistory: [...baseHistory, historyEntry],
        };
      })
    );

    if (ticketCode) {
      pushNotification({
        complaintId: id,
        ticketCode,
        title: isInfoRequest
          ? 'Permintaan informasi tambahan dikirim'
          : 'Tanggapan terkirim ke pelapor',
        message,
        timestamp: now,
        type: isInfoRequest ? 'verifikasi' : 'tanggapan',
      });

      showToast(
        isInfoRequest
          ? `Permintaan informasi tambahan untuk ${ticketCode} dikirim.`
          : `Tanggapan & notifikasi untuk ${ticketCode} dikirim. Pelapor kini dapat memberi penilaian.`
      );
    }
  };

  const handleSubmitRating = (id: string, score: number, comment: string) => {
    const now = new Date().toISOString();
    const target = complaints.find((c) => c.id === id);

    setComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const baseHistory =
          item.statusHistory && item.statusHistory.length > 0
            ? item.statusHistory
            : buildInitialStatusHistory(item.timeline);
        const evaluationText = comment
          ? `Kepuasan ${score}/5 bintang ("${comment}"). Layanan dievaluasi tuntas.`
          : `Kepuasan ${score}/5 bintang. Layanan dievaluasi tuntas.`;

        const event: TimelineEvent = {
          id: `tl-${Date.now()}`,
          timestamp: now,
          title: 'Pelapor memberi penilaian & evaluasi layanan selesai',
          detail: evaluationText,
          actor: item.reporterName,
          stage: 'penilaian',
        };
        const historyEntry: StatusChangeEntry = {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: `${item.reporterName} (Pelapor)`,
          change: 'Status diubah menjadi Selesai · Penilaian diterima',
          note: evaluationText,
        };

        return {
          ...item,
          status: 'selesai',
          currentFlowStep: 8,
          stepTimestamps: {
            ...item.stepTimestamps,
            penilaian: now,
            evaluasi: now,
          },
          rating: {
            score,
            comment: comment || undefined,
            submittedAt: now,
          },
          evaluationSummary: evaluationText,
          updatedAt: now,
          timeline: [...item.timeline, event],
          statusHistory: [...baseHistory, historyEntry],
        };
      })
    );

    if (target) {
      pushNotification({
        complaintId: id,
        ticketCode: target.ticketCode,
        title: `Penilaian diterima (${score}/5)`,
        message: comment
          ? `${target.reporterName}: "${comment}"`
          : `${target.reporterName} memberi nilai ${score} dari 5 bintang.`,
        timestamp: now,
        type: 'penilaian',
      });
      showToast(
        `Terima kasih! Penilaian ${score}/5 untuk ${target.ticketCode} tercatat di Evaluasi layanan.`
      );
    }
  };

  const handleDeleteComplaint = (id: string) => {
    const target = complaints.find((item) => item.id === id);
    setComplaints((prev) => prev.filter((item) => item.id !== id));
    setMyComplaintIds((prev) => prev.filter((itemId) => itemId !== id));
    setNotifications((prev) => prev.filter((n) => n.complaintId !== id));
    if (target) {
      showToast(`Keluhan ${target.ticketCode} telah dihapus.`);
    }
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleSelectNotification = (notif: AppNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
    );
    const exists = complaints.some((c) => c.id === notif.complaintId);
    if (exists) {
      setDrawerIntent(null);
      setSelectedComplaintId(notif.complaintId);
    }
  };

  const handleResetDemoData = () => {
    const validIds = new Set(INITIAL_COMPLAINTS.map((c) => c.id));
    setComplaints(INITIAL_COMPLAINTS);
    setMyComplaintIds((prev) => prev.filter((id) => validIds.has(id)));
    setNotifications(INITIAL_NOTIFICATIONS);
    setStatusFilter('semua');
    setCategoryFilter('semua');
    showToast('Data contoh dan notifikasi berhasil dipulihkan.');
  };

  const newUnverifiedCount = complaints.filter(
    (c) => c.status === 'baru' && c.validationState !== 'perlu_info'
  ).length;

  const followUpPendingCount = complaints.filter(
    (c) =>
      c.status === 'diproses' ||
      c.validationState === 'perlu_info' ||
      (c.currentFlowStep === 6 && !c.rating)
  ).length;

  const myComplaintsCount = complaints.filter((c) =>
    myComplaintIds.includes(c.id)
  ).length;
  const followUpNavBadgeCount = isStaffMode
    ? followUpPendingCount
    : myComplaintsCount;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0">
        {/* Garis progres tipis berwarna biru di paling atas */}
        <motion.div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[3px] bg-blue-600 dark:bg-blue-500 origin-left z-50 pointer-events-none"
          style={{
            scaleX: prefersReducedMotion ? scrollYProgress : smoothProgress,
          }}
        />

        {/* Sticky Pill Top Navbar */}
        <header className="sticky top-3 z-40 px-3 sm:px-6 pointer-events-none">
          <div
            className={`pointer-events-auto max-w-6xl mx-auto rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border px-4 sm:px-5 h-14 flex items-center justify-between gap-3 transition-all duration-200 ${
              hasScrolled
                ? 'border-slate-300 dark:border-slate-700 shadow-md'
                : 'border-slate-300/80 dark:border-slate-700/80 shadow-xs'
            }`}
          >
            {/* Zone 1: Brand Logo */}
            <a
              href="#beranda"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('beranda');
              }}
              className="flex items-center gap-2 text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-full"
            >
              <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-4"
                  aria-hidden="true"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  <path d="M8 9h8" />
                  <path d="M8 13h5" />
                </svg>
              </span>
              <span className="text-base font-bold tracking-tight">
                Aduan <span className="text-blue-600 dark:text-blue-400">Humas</span>
              </span>
            </a>

            {/* Zone 2: Laptop & Layar Lebar Menu Links */}
            <nav
              aria-label="Menu navigasi utama"
              className="hidden lg:flex items-center gap-3 xl:gap-5 text-sm font-medium text-slate-700 dark:text-slate-200 min-w-0"
            >
              <a
                href="#beranda"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('beranda');
                }}
                className="hover:text-blue-700 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors duration-200 whitespace-nowrap shrink-0"
              >
                Beranda
              </a>
              <a
                href="#cara-kerja"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('cara-kerja');
                }}
                className="hover:text-blue-700 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors duration-200 whitespace-nowrap shrink-0"
              >
                Cara Kerja
              </a>
              <a
                href="#cek-status"
                onClick={(e) => {
                  e.preventDefault();
                  setListSectionTab('daftar');
                  setStatusFilter('semua');
                  setCategoryFilter('semua');
                  scrollToSection('cek-status');
                }}
                className="hover:text-blue-700 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors duration-200 whitespace-nowrap shrink-0"
              >
                Cek Status
              </a>
              <button
                type="button"
                onClick={() => {
                  setListSectionTab('daftar');
                  setStatusFilter('baru');
                  setCategoryFilter('semua');
                  scrollToSection('cek-status');
                }}
                className="inline-flex items-center gap-1.5 hover:text-blue-700 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors duration-200 whitespace-nowrap shrink-0"
              >
                <span>Keluhan</span>
                {newUnverifiedCount > 0 && (
                  <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-blue-600 text-white text-sm font-bold tabular-nums inline-flex items-center justify-center leading-none">
                    {newUnverifiedCount > 99 ? '99+' : newUnverifiedCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setListSectionTab('tindak_lanjut');
                  scrollToSection('cek-status');
                }}
                className="inline-flex items-center gap-1.5 hover:text-blue-700 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors duration-200 whitespace-nowrap shrink-0"
              >
                <span>Tindak Lanjut</span>
                {followUpNavBadgeCount > 0 && (
                  <span
                    className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-white text-sm font-bold tabular-nums inline-flex items-center justify-center leading-none ${
                      isStaffMode ? 'bg-amber-600' : 'bg-blue-600'
                    }`}
                  >
                    {followUpNavBadgeCount > 99 ? '99+' : followUpNavBadgeCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSummaryTab('statistik');
                  scrollToSection('ringkasan');
                }}
                className="hover:text-blue-700 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors duration-200 whitespace-nowrap shrink-0"
              >
                Statistik
              </button>
            </nav>

            {/* Zone 3: Kontak, Mode Petugas, Notification Bell, Mobile Menu Button */}
            <div className="flex items-center gap-2 xl:gap-3 shrink-0">
              <a
                href="#kontak"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('kontak');
                }}
                className="hidden lg:inline-flex items-center text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors duration-200 whitespace-nowrap shrink-0 lg:border-l lg:border-slate-300 dark:lg:border-slate-700 lg:pl-3"
              >
                Kontak
              </a>

              {isStaffMode ? (
                <span
                  aria-label="Mode Petugas aktif"
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-full bg-blue-600 text-white whitespace-nowrap shrink-0"
                >
                  <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Mode Petugas</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={toggleStaffMode}
                  title="Masuk ke Mode Petugas (memerlukan PIN)"
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-full border bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors duration-200 whitespace-nowrap shrink-0"
                >
                  <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Masuk Petugas</span>
                </button>
              )}

              <NotificationBell
                notifications={notifications}
                onMarkAllRead={handleMarkAllNotificationsRead}
                onSelectNotification={handleSelectNotification}
              />

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
                aria-expanded={mobileMenuOpen}
                className="lg:hidden p-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors duration-200"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Banner Status Mode Petugas di Header saat Aktif */}
          {isStaffMode && (
            <div
              role="region"
              aria-label="Status Mode Petugas"
              className="pointer-events-auto max-w-6xl mx-auto mt-2 rounded-2xl bg-blue-50/95 dark:bg-slate-900/95 backdrop-blur-md border border-blue-300 dark:border-blue-700 px-4 py-2 shadow-sm flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="flex flex-wrap items-center gap-2 text-sm text-blue-950 dark:text-blue-100">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-semibold">
                  <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Mode Petugas</span>
                </span>
                <span className="hidden sm:inline text-slate-700 dark:text-slate-300">
                  Tombol verifikasi, tindak lanjut, dan rincian pelapor aktif.
                </span>
              </div>

              <button
                type="button"
                onClick={toggleStaffMode}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold text-blue-900 dark:text-blue-100 bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-600 hover:bg-blue-100 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>Keluar dari Mode Petugas</span>
              </button>
            </div>
          )}

          {/* Mobile & Tablet Navigation Panel */}
          {mobileMenuOpen && (
            <nav
              aria-label="Menu navigasi seluler dan tablet"
              className="pointer-events-auto lg:hidden mt-2 max-w-6xl mx-auto rounded-2xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-lg px-4 py-3 space-y-1"
            >
              {MOBILE_MENU_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileMenuOpen(false);
                    if (item.id === 'cek-status') {
                      setListSectionTab('daftar');
                      setStatusFilter('semua');
                      setCategoryFilter('semua');
                    }
                    scrollToSection(item.id);
                  }}
                  className="block px-3 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-xl transition-colors duration-200"
                >
                  {item.label}
                </a>
              ))}

              <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-700 px-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    toggleStaffMode();
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-xl border transition-colors ${
                    isStaffMode
                      ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isStaffMode ? 'Keluar dari Mode Petugas' : 'Masuk Petugas'}
                  </span>
                </button>
              </div>
            </nav>
          )}
        </header>

        {/* Main Content */}
        <main className="flex-1">
          {/* 1. Beranda / Hero Section */}
          <section
            id="beranda"
            className="relative -mt-14 pt-14 bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800"
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-12 sm:pt-24 sm:pb-20 text-center">
              <motion.h1
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: 20 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.5,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance"
              >
                Aduan <span className="text-blue-700 dark:text-blue-400">Humas</span>
              </motion.h1>

              <motion.p
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: 20 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.5,
                  delay: prefersReducedMotion ? 0 : 0.15,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="mt-5 text-lg sm:text-xl text-slate-700 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed"
              >
                Sampaikan keluhan Anda dengan mudah, kami bantu tindak lanjuti.
              </motion.p>

              <motion.div
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: 20 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.5,
                  delay: prefersReducedMotion ? 0 : 0.3,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 sm:gap-4"
              >
                <button
                  type="button"
                  onClick={() => scrollToSection('buat-aduan')}
                  className="px-8 py-4 text-base font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors duration-200 whitespace-nowrap"
                >
                  Buat Aduan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setListSectionTab('daftar');
                    scrollToSection('cek-status');
                  }}
                  className="px-8 py-4 text-base font-semibold text-blue-900 dark:text-blue-100 bg-blue-100 dark:bg-blue-950/70 hover:bg-blue-200 dark:hover:bg-blue-900 border border-blue-300 dark:border-blue-700 rounded-xl transition-colors duration-200 whitespace-nowrap"
                >
                  Cek Status Aduan
                </button>
              </motion.div>

              {/* Panah kecil "Scroll ke bawah" */}
              <div className="mt-10 sm:mt-14 h-10 flex items-center justify-center">
                <motion.button
                  type="button"
                  onClick={() => scrollToSection('cara-kerja')}
                  initial={false}
                  animate={
                    hideScrollHint
                      ? { opacity: 0, pointerEvents: 'none' }
                      : { opacity: 1, pointerEvents: 'auto' }
                  }
                  transition={{ duration: 0.2 }}
                  className="inline-flex flex-col items-center gap-1 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md px-2 py-1"
                >
                  <span>Scroll ke bawah</span>
                  <motion.span
                    animate={
                      prefersReducedMotion || hideScrollHint
                        ? { y: 0 }
                        : { y: [0, 5, 0] }
                    }
                    transition={
                      prefersReducedMotion || hideScrollHint
                        ? { duration: 0 }
                        : {
                            duration: 2.1,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }
                    }
                    aria-hidden="true"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </motion.span>
                </motion.button>
              </div>
            </div>
          </section>

          {/* 2. Section 01 — Cara Kerja (Garis Vertikal & Titik Menyala Berurutan) */}
          <section
            id="cara-kerja"
            className="py-14 sm:py-20 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <RevealSection className="max-w-2xl">
                <div className="text-sm font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                  01 — Cara Kerja
                </div>
                <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                  Empat Langkah Mudah Melapor
                </h2>
                <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300">
                  Ikuti alur sederhana berikut dari saat Anda menulis keluhan hingga menerima penyelesaian.
                </p>
              </RevealSection>

              <div ref={caraKerjaRef} className="relative max-w-3xl">
                {/* Garis vertikal latar dan garis biru yang terisi perlahan sekali saja */}
                <div
                  aria-hidden="true"
                  className="absolute left-[17px] top-4 bottom-4 w-0.5 bg-slate-300 dark:bg-slate-700 rounded-full overflow-hidden"
                >
                  <motion.div
                    className="w-full h-full bg-blue-600 dark:bg-blue-500 origin-top rounded-full"
                    initial={
                      prefersReducedMotion ? { scaleY: 1 } : { scaleY: 0 }
                    }
                    animate={{ scaleY: isCaraKerjaVisible ? 1 : 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 1.05, ease: [0.16, 1, 0.3, 1] }
                    }
                  />
                </div>

                <ol className="relative space-y-8">
                  {HOW_IT_WORKS_STEPS.map((step, index) => {
                    const stepDelay = prefersReducedMotion ? 0 : index * 0.22;
                    const inactiveBg = theme === 'dark' ? '#0f172a' : '#ffffff';
                    const inactiveBorder = theme === 'dark' ? '#475569' : '#94a3b8';
                    const inactiveColor = theme === 'dark' ? '#cbd5e1' : '#475569';
                    return (
                      <motion.li
                        key={step.number}
                        initial={
                          prefersReducedMotion ? false : { opacity: 0, y: 18 }
                        }
                        animate={
                          isCaraKerjaVisible
                            ? { opacity: 1, y: 0 }
                            : { opacity: 0, y: 18 }
                        }
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.48,
                          delay: stepDelay,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="relative flex items-start gap-5"
                      >
                        <motion.span
                          initial={
                            prefersReducedMotion
                              ? {
                                  backgroundColor: '#2563eb',
                                  borderColor: '#2563eb',
                                  color: '#ffffff',
                                  scale: 1,
                                }
                              : {
                                  backgroundColor: inactiveBg,
                                  borderColor: inactiveBorder,
                                  color: inactiveColor,
                                  scale: 0.92,
                                }
                          }
                          animate={
                            isCaraKerjaVisible
                              ? {
                                  backgroundColor: '#2563eb',
                                  borderColor: '#2563eb',
                                  color: '#ffffff',
                                  scale: 1,
                                }
                              : {
                                  backgroundColor: inactiveBg,
                                  borderColor: inactiveBorder,
                                  color: inactiveColor,
                                  scale: 0.92,
                                }
                          }
                          transition={{
                            duration: prefersReducedMotion ? 0 : 0.35,
                            delay: stepDelay,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="relative z-10 w-9 h-9 rounded-full border-2 ring-4 ring-slate-50 dark:ring-slate-950 flex items-center justify-center text-sm font-bold tabular-nums shrink-0"
                        >
                          {step.number}
                        </motion.span>

                        <div className="pt-1 pb-1 space-y-1">
                          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
                            {step.title}
                          </h3>
                          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                            {step.description}
                          </p>
                        </div>
                      </motion.li>
                    );
                  })}
                </ol>
              </div>
            </div>
          </section>

          {/* 3. Section 02 — Ringkasan Keluhan & Statistik */}
          <section
            id="ringkasan"
            className="py-14 sm:py-20 bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800"
          >
            <RevealSection className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <DashboardSummary
                complaints={complaints}
                isStaffMode={isStaffMode}
                activeTab={activeSummaryTab}
                onTabChange={setActiveSummaryTab}
                onToggleStaffMode={toggleStaffMode}
                onFilterByStatus={handleFilterByStatusFromSummary}
                onFilterByCategory={handleFilterByCategoryFromSummary}
                onSelectComplaint={(c) => {
                  setDrawerIntent(null);
                  setSelectedComplaintId(c.id);
                }}
                onValidateAction={handleSelectValidation}
              />
            </RevealSection>
          </section>

          {/* 4. Section 03 — Buat Aduan */}
          <section
            id="buat-aduan"
            className="py-14 sm:py-20 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800"
          >
            <RevealSection className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <ComplaintForm
                complaints={complaints}
                onSubmit={handleCreateComplaint}
                onViewTicket={(ticket) => {
                  setListSectionTab('daftar');
                  setExternalTicketLookup(ticket);
                  scrollToSection('cek-status');
                }}
              />
            </RevealSection>
          </section>

          {/* 5. Section 04 — Cek Status, Daftar Keluhan & Tindak Lanjut */}
          <section
            id="cek-status"
            className="py-14 sm:py-20 bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800"
          >
            <RevealSection className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <ComplaintList
                complaints={complaints}
                isStaffMode={isStaffMode}
                onToggleStaffMode={toggleStaffMode}
                activeSectionTab={listSectionTab}
                onSectionTabChange={setListSectionTab}
                myComplaintIds={myComplaintIds}
                onClaimMyComplaints={handleClaimMyComplaints}
                onRemoveMyComplaint={handleRemoveMyComplaint}
                statusFilter={statusFilter}
                categoryFilter={categoryFilter}
                externalTicketLookup={externalTicketLookup}
                onStatusFilterChange={setStatusFilter}
                onCategoryFilterChange={setCategoryFilter}
                onSelectComplaint={(c) => {
                  setDrawerIntent(null);
                  setSelectedComplaintId(c.id);
                }}
                onValidateAction={handleSelectValidation}
              />
            </RevealSection>
          </section>

          {/* 6. Section 05 — Pertanyaan yang Sering Diajukan (FAQ Accordion) */}
          <section
            id="faq"
            className="py-14 sm:py-20 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800"
          >
            <RevealSection className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <FaqSection />
            </RevealSection>
          </section>

          {/* 7. Section 06 — Kontak */}
          <section
            id="kontak"
            className="pt-14 pb-16 sm:pt-20 sm:pb-24 bg-white dark:bg-slate-950"
          >
            <RevealSection className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <div className="text-sm font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                    06 — Kontak
                  </div>
                  <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    Butuh Bantuan Langsung?
                  </h2>
                  <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300">
                    Jika Anda mengalami kesulitan mengirim aduan atau ingin berkonsultasi langsung, silakan hubungi petugas Humas kami.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleResetDemoData}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors duration-200 self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Pulihkan Data Contoh</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 space-y-2 shadow-xs">
                  <Phone
                    className="w-5 h-5 text-blue-700 dark:text-blue-400"
                    aria-hidden="true"
                  />
                  <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Telepon &amp; WhatsApp
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    (021) 500-241
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Layanan cepat pengaduan warga
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 space-y-2 shadow-xs">
                  <Mail
                    className="w-5 h-5 text-blue-700 dark:text-blue-400"
                    aria-hidden="true"
                  />
                  <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Email Resmi Humas
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    humas@layananwarga.id
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Dibalas pada jam kerja
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 space-y-2 shadow-xs">
                  <Clock
                    className="w-5 h-5 text-blue-700 dark:text-blue-400"
                    aria-hidden="true"
                  />
                  <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Jam Layanan Petugas
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Senin – Jumat, 08.00 – 16.00
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Laporan daring tetap diterima 24 jam
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-5 space-y-2 shadow-xs">
                  <MapPin
                    className="w-5 h-5 text-blue-700 dark:text-blue-400"
                    aria-hidden="true"
                  />
                  <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Loket Tatap Muka
                  </div>
                  <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Balai Layanan Publik Lt. 1
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Jl. Merdeka No. 1, Pusat Kota
                  </p>
                </div>
              </div>
            </RevealSection>
          </section>
        </main>

        {/* Quiet Footer with generous bottom clearance above mobile/tablet bottom nav */}
        <footer
          ref={footerRef}
          className="bg-slate-50 dark:bg-slate-900 border-t border-slate-300 dark:border-slate-700 py-8 sm:py-10 pb-10 lg:pb-12"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 text-sm text-slate-700 dark:text-slate-300">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="font-medium text-center sm:text-left">
                Aduan Humas · Layanan Pengelolaan Keluhan Masyarakat
              </span>
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                {NAV_ITEMS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(item.id);
                    }}
                    className="hover:text-blue-700 dark:hover:text-blue-400 transition-colors duration-200 whitespace-nowrap"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-center sm:justify-between gap-3">
              <button
                type="button"
                onClick={toggleStaffMode}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border transition-colors ${
                  isStaffMode
                    ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                    : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {isStaffMode ? 'Keluar dari Mode Petugas' : 'Masuk Petugas'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('beranda')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <ArrowUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke atas</span>
              </button>
            </div>
          </div>
        </footer>

        {/* Bottom Navigation for HP & Tablet */}
        <nav
          aria-label="Navigasi bawah seluler dan tablet"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 min-h-16 h-auto pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-300 dark:border-slate-700 px-1.5 flex items-center justify-around"
        >
          <button
            type="button"
            onClick={() => scrollToSection('beranda')}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 active:text-blue-700 transition-colors duration-200"
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-full">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setListSectionTab('daftar');
              setStatusFilter('baru');
              scrollToSection('cek-status');
            }}
            className="flex-1 min-w-0 relative flex flex-col items-center justify-center gap-0.5 py-1 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 active:text-blue-700 transition-colors duration-200"
          >
            <span className="relative">
              <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
              {newUnverifiedCount > 0 && (
                <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-sm font-bold tabular-nums flex items-center justify-center leading-none">
                  {newUnverifiedCount > 99 ? '99+' : newUnverifiedCount}
                </span>
              )}
            </span>
            <span className="truncate max-w-full">Keluhan</span>
          </button>

          <div className="shrink-0 px-1.5 flex items-center justify-center">
            <button
              type="button"
              onClick={() => scrollToSection('buat-aduan')}
              aria-label="Buat aduan baru"
              className="w-12 h-12 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-md flex items-center justify-center transition-colors duration-200"
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setListSectionTab('tindak_lanjut');
              scrollToSection('cek-status');
            }}
            className="flex-1 min-w-0 relative flex flex-col items-center justify-center gap-0.5 py-1 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 active:text-blue-700 transition-colors duration-200"
          >
            <span className="relative">
              <ListChecks className="w-4 h-4 shrink-0" aria-hidden="true" />
              {followUpNavBadgeCount > 0 && (
                <span
                  className={`absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full text-white text-sm font-bold tabular-nums flex items-center justify-center leading-none ${
                    isStaffMode ? 'bg-amber-600' : 'bg-blue-600'
                  }`}
                >
                  {followUpNavBadgeCount > 99 ? '99+' : followUpNavBadgeCount}
                </span>
              )}
            </span>
            <span className="truncate max-w-full">Tindak Lanjut</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSummaryTab('statistik');
              scrollToSection('ringkasan');
            }}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 active:text-blue-700 transition-colors duration-200"
          >
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-full">Statistik</span>
          </button>
        </nav>

        {/* Detail, Workflow & 7-Stage Timeline Drawer */}
        <ComplaintDetailDrawer
          complaint={selectedComplaint}
          allComplaints={complaints}
          isStaffMode={isStaffMode}
          onToggleStaffMode={toggleStaffMode}
          initialIntent={drawerIntent}
          onClearIntent={() => setDrawerIntent(null)}
          onJumpToComplaint={(targetId) => {
            setDrawerIntent(null);
            setSelectedComplaintId(targetId);
          }}
          onClose={() => {
            setDrawerIntent(null);
            setSelectedComplaintId(null);
          }}
          onSelectValidation={handleSelectValidation}
          onAssignAndProcess={handleAssignAndProcess}
          onAdvanceToDrafting={handleAdvanceToDrafting}
          onCompleteAdditionalInfo={handleCompleteAdditionalInfo}
          onSendResponse={handleSendResponse}
          onSubmitRating={handleSubmitRating}
          onDelete={handleDeleteComplaint}
        />

        {/* Modal PIN Sederhana untuk Masuk Mode Petugas */}
        <StaffPinModal
          isOpen={isStaffPinModalOpen}
          onClose={() => setIsStaffPinModalOpen(false)}
          onSuccess={handleConfirmStaffPin}
        />

        {/* Tombol Bulat Kecil "Kembali ke atas" (ditempatkan agar tidak menutupi tombol/teks penting di pojok kanan bawah) */}
        <AnimatePresence>
          {showBackToTop && !isFooterVisible && (
            <motion.button
              type="button"
              onClick={() => scrollToSection('beranda')}
              initial={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }
              }
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Kembali ke atas"
              title="Kembali ke atas"
              className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-3.5 sm:left-5 lg:left-auto lg:bottom-5 lg:right-5 xl:bottom-6 xl:right-6 z-30 w-10 h-10 rounded-full bg-white/95 dark:bg-slate-800/95 hover:bg-blue-50 dark:hover:bg-slate-700 text-blue-700 dark:text-blue-300 border border-slate-300 dark:border-slate-600 shadow-md flex items-center justify-center transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ArrowUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>

        {/* Non-blocking Confirmation Toast */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-[calc(8.25rem+env(safe-area-inset-bottom))] lg:bottom-20 right-4 sm:right-6 z-50 max-w-sm bg-slate-900 dark:bg-slate-800 border border-slate-700 dark:border-slate-600 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 text-sm"
          >
            <CheckCircle2
              className="w-4 h-4 text-blue-400 shrink-0"
              aria-hidden="true"
            />
            <span className="flex-1">{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Tutup notifikasi"
              className="text-slate-300 hover:text-white p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
