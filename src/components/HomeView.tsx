import { useState } from 'react';
import { DoorOpen, PlusCircle, Sparkles } from 'lucide-react';
import { AVATARS } from '../shared/types';

interface HomeViewProps {
  initialRoomCode?: string;
  loading: boolean;
  error: string | null;
  onCreateRoom: (name: string, avatar: string) => void;
  onJoinRoom: (roomCode: string, name: string, avatar: string) => void;
}

export function HomeView({
  initialRoomCode = '',
  loading,
  error,
  onCreateRoom,
  onJoinRoom
}: HomeViewProps) {
  const [mode, setMode] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('🦁');
  const [roomCode, setRoomCode] = useState(initialRoomCode.toUpperCase());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    if (mode === 'create') {
      onCreateRoom(trimmedName, avatar);
    } else {
      const trimmedCode = roomCode.trim();
      if (trimmedCode.length < 4) return;
      onJoinRoom(trimmedCode, trimmedName, avatar);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
      <div className="grid items-stretch gap-8 lg:grid-cols-12">
        {/* Hero / Intro Panel */}
        <section className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 lg:col-span-5">
          <div>
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-3xl">
              {avatar}
            </div>
            <h1 className="text-3xl font-extrabold leading-tight text-white sm:text-4xl [text-wrap:balance]">
              أهلاً بكم في مجلس الألعاب
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-300">
              ١٥ لعبة جماعية تفاعلية تُلعب مباشرة من جوال كل لاعب في نفس الوقت — ضحك، ذكاء، غموض، وتحديات جماعية بدون تحميل أي تطبيق.
            </p>
          </div>

          <div className="mt-8 space-y-3 border-t border-slate-800 pt-5 text-sm text-slate-400">
            <div className="flex items-center justify-between">
              <span>عدد اللاعبين</span>
              <span className="font-bold text-slate-200 tabular-nums">٣ إلى ١٥ لاعباً</span>
            </div>
            <div className="flex items-center justify-between">
              <span>تخزين الأسئلة</span>
              <span className="font-bold text-slate-200">بدون تكرار عبر الجلسات</span>
            </div>
            <div className="flex items-center justify-between">
              <span>الاتصال</span>
              <span className="font-bold text-emerald-400">خفيف وسريع جداً</span>
            </div>
          </div>
        </section>

        {/* Create / Join Form */}
        <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8 lg:col-span-7">
          <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-slate-950 p-1.5">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition-colors ${
                mode === 'create'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              <span>إنشاء غرفة جديدة</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('join')}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition-colors ${
                mode === 'join'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <DoorOpen className="h-4 w-4" />
              <span>انضمام لغرفة</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'join' && (
              <div>
                <label
                  htmlFor="room-code-input"
                  className="mb-2 block text-sm font-bold text-slate-200"
                >
                  كود الغرفة (٤ أحرف)
                </label>
                <input
                  id="room-code-input"
                  type="text"
                  enterKeyHint="next"
                  maxLength={4}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                  placeholder="مثال: ABCD"
                  dir="ltr"
                  className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-center text-2xl font-extrabold tracking-[0.35em] text-amber-400 placeholder:tracking-normal placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                  required
                />
              </div>
            )}

            <div>
              <label
                htmlFor="nickname-input"
                className="mb-2 block text-sm font-bold text-slate-200"
              >
                اسمك في المجلس
              </label>
              <input
                id="nickname-input"
                type="text"
                enterKeyHint="go"
                maxLength={20}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اكتب اسمك أو لقبك..."
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                required
              />
            </div>

            <div>
              <span className="mb-2 block text-sm font-bold text-slate-200">
                اختر شخصيتك
              </span>
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
                {AVATARS.map((emo) => (
                  <button
                    key={emo}
                    type="button"
                    onClick={() => setAvatar(emo)}
                    aria-label={`شخصية ${emo}`}
                    aria-pressed={avatar === emo}
                    className={`flex h-11 items-center justify-center rounded-xl border text-xl transition-transform active:scale-95 ${
                      avatar === emo
                        ? 'border-amber-400 bg-amber-500/20 scale-105'
                        : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                    }`}
                  >
                    {emo}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !name.trim() || (mode === 'join' && roomCode.trim().length < 4)}
              data-start="true"
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-5 w-5" />
              <span>
                {loading
                  ? 'جاري الاتصال...'
                  : mode === 'create'
                    ? 'إنشاء الغرفة والبدء'
                    : 'دخول الغرفة'}
              </span>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
