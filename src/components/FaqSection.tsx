import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Bagaimana cara membuat aduan?',
    answer:
      'Klik tombol "Buat Aduan", lalu isi nama Anda, nomor telepon atau email yang bisa dihubungi, lokasi kejadian, dan ceritakan keluhan Anda secara singkat. Setelah menekan "Kirim Keluhan", laporan langsung masuk dan Anda mendapat nomor tiket.',
  },
  {
    question: 'Berapa lama aduan saya ditanggapi?',
    answer:
      'Petugas Humas memeriksa aduan yang masuk maksimal dalam 1 hari kerja. Setelah dinyatakan valid, aduan langsung diteruskan ke bagian terkait agar segera ditindaklanjuti.',
  },
  {
    question: 'Bagaimana cara mengecek status aduan?',
    answer:
      'Buka bagian "Cek Status", lalu ketik nomor tiket, nama pelapor, atau lokasi pada kotak pencarian. Klik baris keluhan untuk melihat tujuh tahap perkembangan pada timeline beserta jam selesainya.',
  },
  {
    question: 'Apa arti status "Tidak valid" atau "Minta informasi tambahan"?',
    answer:
      'Status ini muncul jika keterangan lokasi, foto, atau uraian keluhan masih kurang jelas untuk ditindaklanjuti. Petugas akan meminta informasi tambahan agar laporan Anda kembali diperiksa dan diproses.',
  },
  {
    question: 'Apakah saya bisa memberi penilaian setelah aduan selesai?',
    answer:
      'Bisa. Setelah petugas mengirim tanggapan dan notifikasi, Anda dapat membuka detail aduan untuk memberi nilai bintang 1 sampai 5 beserta komentar singkat guna membantu evaluasi layanan kami.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const prefersReducedMotion = useReducedMotion();

  const toggleItem = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <div className="text-sm font-semibold text-blue-700 dark:text-blue-400">
          05 — Pertanyaan Umum
        </div>
        <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Pertanyaan yang Sering Diajukan
        </h2>
        <p className="mt-1.5 text-base text-slate-700 dark:text-slate-300">
          Jawaban singkat untuk hal-hal yang paling sering ditanyakan warga saat melapor.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl divide-y divide-slate-200 dark:divide-slate-700 max-w-4xl overflow-hidden">
        {FAQ_ITEMS.map((item, index) => {
          const isOpen = openIndex === index;
          const panelId = `faq-panel-${index}`;
          const buttonId = `faq-button-${index}`;

          return (
            <div key={item.question}>
              <h3>
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleItem(index)}
                  className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                >
                  <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {index + 1}. {item.question}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                      isOpen
                        ? 'rotate-180 text-blue-700 dark:text-blue-400'
                        : 'rotate-0 text-slate-600 dark:text-slate-300'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </h3>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 1, height: 'auto' }
                        : { opacity: 0, height: 0 }
                    }
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, height: 0 }
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.24, ease: [0.16, 1, 0.3, 1] }
                    }
                    className="overflow-hidden"
                  >
                    <div className="px-5 sm:px-6 pb-5 pt-0.5 text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      {item.answer}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
