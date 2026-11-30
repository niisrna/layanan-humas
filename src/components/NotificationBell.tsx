import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, CheckCheck } from 'lucide-react';
import { AppNotification, formatIndonesianDateTime } from '../types/complaint';

interface NotificationBellProps {
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onSelectNotification: (notification: AppNotification) => void;
}

export function NotificationBell({
  notifications,
  onMarkAllRead,
  onSelectNotification,
}: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={`Notifikasi pembaruan status (${unreadCount} belum dibaca)`}
        aria-expanded={isOpen}
        className="relative p-2 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50/80 dark:hover:bg-slate-800 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1.5 rounded-full bg-blue-600 dark:bg-blue-500 text-white text-sm font-bold tabular-nums flex items-center justify-center leading-none shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 6 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 4 }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            role="dialog"
            aria-label="Daftar notifikasi"
            className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden z-50"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/80">
              <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Notifikasi
                {unreadCount > 0 && (
                  <span className="ml-1.5 text-sm font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                    ({unreadCount} baru)
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onMarkAllRead}
                disabled={unreadCount === 0}
                className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-200 disabled:text-slate-500 dark:disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <CheckCheck className="w-4 h-4" aria-hidden="true" />
                <span>Tandai dibaca</span>
              </button>
            </div>

            {notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-600 dark:text-slate-300">
                Belum ada pembaruan status saat ini.
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-700/80">
                {notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => {
                      onSelectNotification(notif);
                      setIsOpen(false);
                    }}
                    className={`w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors space-y-1 ${
                      notif.read
                        ? 'bg-white dark:bg-slate-900'
                        : 'bg-blue-50/70 dark:bg-blue-950/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span
                        className={`font-semibold ${
                          notif.read
                            ? 'text-slate-800 dark:text-slate-200'
                            : 'text-blue-800 dark:text-blue-300'
                        }`}
                      >
                        {notif.title}
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                        {notif.ticketCode}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {notif.message}
                    </p>
                    <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                      <span>{formatIndonesianDateTime(notif.timestamp)}</span>
                      {!notif.read && (
                        <span className="text-blue-700 dark:text-blue-300 font-semibold">
                          Baru
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
