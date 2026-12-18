import { useEffect, useRef, useState } from 'react';
import { Heart, Sparkles, X } from 'lucide-react';

interface NawafLogoProps {
  size?: number;
  className?: string;
}

export function NawafLogo({ size = 40, className = '' }: NawafLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Octagonal Najdi geometric frame */}
      <polygon
        points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20"
        fill="#0E1117"
        stroke="#D4A359"
        strokeOpacity="0.6"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon
        points="22,8.5 42,8.5 55.5,22 55.5,42 42,55.5 22,55.5 8.5,42 8.5,22"
        stroke="#E9C686"
        strokeOpacity="0.32"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* Delicate inner corner ticks */}
      <path
        d="M20 4L22 8.5M44 4L42 8.5M60 20L55.5 22M60 44L55.5 42M44 60L42 55.5M20 60L22 55.5M4 44L8.5 42M4 20L8.5 22"
        stroke="#D4A359"
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Symmetrical Noon (ن) bowl */}
      <path
        d="M18.5 29.5C18.5 41.5 24.5 46.5 32 46.5C39.5 46.5 45.5 41.5 45.5 29.5"
        stroke="#D4A359"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Geometric Haa (ح) crest nested symmetrically */}
      <path
        d="M24 23.5H38C40 23.5 40.5 25.4 38.6 26.8L26.5 35.8"
        stroke="#E9C686"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Noon dot shaped as a tilted Majlis card diamond (♦) */}
      <path
        d="M32 13L35.2 16.5L32 20L28.8 16.5Z"
        fill="#E9C686"
        stroke="#D4A359"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface DeveloperCreditProps {
  variant?: 'footer' | 'micro';
}

export function DeveloperCredit({ variant = 'footer' }: DeveloperCreditProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [thankYouShown, setThankYouShown] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleImmediateClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const handleOpen = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setThankYouShown(false);
    setModalOpen(true);
  };

  const handleImmediateClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setThankYouShown(false);
    setModalOpen(false);
  };

  const handleBlessDismiss = () => {
    if (thankYouShown) return;
    setThankYouShown(true);
    closeTimerRef.current = window.setTimeout(() => {
      setModalOpen(false);
      setThankYouShown(false);
      closeTimerRef.current = null;
    }, 1250);
  };

  return (
    <>
      {variant === 'micro' ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-t border-white/[0.06] pt-4 text-center text-[11px] text-slate-400 pb-safe">
          <span className="inline-flex items-center gap-1.5">
            <NawafLogo size={20} className="shrink-0" />
            <span>جميع الحقوق محفوظة © {currentYear} نواف الحربي</span>
          </span>
          <button
            type="button"
            onClick={handleOpen}
            data-testid="developer-message-btn"
            className="font-bold text-[#E9C686] underline-offset-4 hover:underline"
          >
            كلمة من المطوّر
          </button>
        </div>
      ) : (
        <footer
          aria-label="حقوق التطوير"
          data-testid="developer-footer"
          className="mt-2 rounded-3xl border border-[#D4A359]/25 bg-[#0E1117]/90 px-4 py-4 pb-safe shadow-[inset_0_1px_0_rgba(212,163,89,0.14)] sm:px-6"
        >
          <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-right">
            <div className="flex min-w-0 flex-col items-center gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
              <NawafLogo size={40} className="shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-extrabold text-slate-100 sm:text-sm">
                  جميع الحقوق محفوظة © {currentYear} نواف الحربي
                </p>
                <p className="text-[11px] leading-relaxed text-slate-400 sm:text-xs">
                  تطبيق مجاني بالكامل للمتعة بين الأهل والأصدقاء • لا تنسونا من صالح الدعاء 🤍
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpen}
              data-testid="developer-message-btn"
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4A359]/40 bg-[#07080B] px-3.5 text-xs font-extrabold text-[#E9C686] transition-colors hover:border-[#D4A359] hover:bg-[#141821]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D4A359]" />
              <span>كلمة من المطوّر</span>
            </button>
          </div>
        </footer>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="developer-modal-title"
          data-testid="developer-modal"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4"
          onClick={handleImmediateClose}
        >
          <div
            className="animate-pop-in relative w-full max-w-md rounded-t-3xl border border-[#D4A359]/35 bg-[#0E1117] p-6 pb-safe text-center shadow-[0_24px_64px_rgba(0,0,0,0.8)] sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleImmediateClose}
              aria-label="إغلاق النافذة"
              className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#07080B] text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto inline-flex rounded-full border border-[#D4A359]/45 bg-[#07080B] p-2.5 shadow-[inset_0_1px_0_rgba(212,163,89,0.2)]">
              <NawafLogo size={64} />
            </div>

            <h2 id="developer-modal-title" className="mt-3.5 text-xl font-extrabold text-white">
              نواف الحربي
            </h2>
            <p className="mt-0.5 text-xs font-bold text-[#E9C686]">
              مطوّر ومؤسس «مجلس الألعاب»
            </p>

            <div className="mt-4 rounded-2xl border border-white/10 bg-[#07080B]/90 px-4 py-4 text-sm leading-relaxed text-slate-200">
              <p>
                هذا التطبيق <strong className="text-[#E9C686]">مجاني بالكامل</strong> لوجه الله وبلا
                أي مقابل؛ صُمّم ليكون سبباً في{' '}
                <strong className="text-white">المتعة والضحك وجمعة الأهل والأصدقاء</strong>. لا أطلب
                منكم إلا <strong className="text-[#E9C686]">صالح دعائكم لي بالتوفيق والنجاح والبركة</strong>.
              </p>
            </div>

            <p className="mt-3 text-[11px] font-semibold text-slate-500">
              © {currentYear} جميع الحقوق محفوظة لنواف الحربي
            </p>

            <div className="mt-4">
              {thankYouShown ? (
                <div
                  role="status"
                  data-testid="developer-thankyou-msg"
                  className="flex min-h-[48px] items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 text-sm font-extrabold text-emerald-300"
                >
                  جزاك الله خيراً على دعوتك الطيبة 🤍
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleBlessDismiss}
                  data-testid="developer-bless-btn"
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#D4A359]/50 bg-[#D4A359] px-5 text-sm font-extrabold text-[#07080B] transition-colors hover:bg-[#E9C686]"
                >
                  <Heart className="h-4 w-4 fill-current" />
                  <span>الله يوفقه ويسعده 🤍</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
