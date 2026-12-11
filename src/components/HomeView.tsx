import { useState } from 'react';
import {
  Brain,
  Compass,
  DoorOpen,
  Grid3X3,
  HelpCircle,
  Palette,
  Play,
  PlusCircle,
  Sparkles,
  Swords,
  Trophy,
  Zap,
  Hash,
  Crown
} from 'lucide-react';
import { AVATARS } from '../shared/types';
import {
  SOLO_GAMES_META,
  type SoloGameId,
  type SoloStatsMap
} from '../shared/soloTypes';

const SOLO_GAME_ICONS: Record<SoloGameId, React.ReactNode> = {
  wordle: <Sparkles className="h-5 w-5 text-emerald-400" />,
  sudoku: <Grid3X3 className="h-5 w-5 text-sky-400" />,
  dallah_2048: <Crown className="h-5 w-5 text-amber-400" />,
  chimp_test: <Brain className="h-5 w-5 text-violet-400" />,
  simon_says: <Zap className="h-5 w-5 text-cyan-400" />,
  stroop: <Palette className="h-5 w-5 text-rose-400" />,
  millionaire: <Trophy className="h-5 w-5 text-amber-300" />,
  guess_place: <Compass className="h-5 w-5 text-teal-400" />,
  fact_or_rumor: <HelpCircle className="h-5 w-5 text-fuchsia-400" />
};

interface HomeViewProps {
  initialRoomCode?: string;
  loading: boolean;
  error: string | null;
  soloStats: SoloStatsMap;
  onCreateRoom: (name: string, avatar: string) => void;
  onJoinRoom: (roomCode: string, name: string, avatar: string) => void;
  onOpenSolo: (gameId: SoloGameId) => void;
  onOpenDuelCreate: (gameId: SoloGameId) => void;
  onOpenDuelJoin: () => void;
}

export function HomeView({
  initialRoomCode = '',
  loading,
  error,
  soloStats,
  onCreateRoom,
  onJoinRoom,
  onOpenSolo,
  onOpenDuelCreate,
  onOpenDuelJoin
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

      {/* 9-Game Solo & 1v1 Head-to-Head Duel Suite */}
      <section
        aria-labelledby="solo-suite-heading"
        className="mt-10 rounded-3xl border border-slate-800 bg-slate-900/75 p-6 sm:p-8"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 id="solo-suite-heading" className="text-xl font-extrabold text-white sm:text-2xl">
              🧠 ألعاب سولو وتحدي ١ ضد ١ — ٩ ألعاب
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              العب فردياً لتسجيل أرقامك القياسية أو تحدَّ منافساً واحداً في نفس التوقيت وبنفس الأسئلة والمستويات
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenDuelJoin}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-sky-500/50 bg-sky-500/15 px-4 text-xs font-extrabold text-sky-300 transition-colors hover:bg-sky-500 hover:text-slate-950"
          >
            <Hash className="h-4 w-4" />
            <span>انضمام لتحدي بكود</span>
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SOLO_GAMES_META.map((game) => {
            const st = soloStats[game.id];
            const hasStats = st.gamesPlayed > 0 || st.bestScore > 0 || st.duelWins > 0;
            return (
              <div
                key={game.id}
                className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-950/90 p-5 transition-colors hover:border-slate-700"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900">
                      {SOLO_GAME_ICONS[game.id]}
                    </div>
                    <span className="text-[11px] font-bold text-slate-400">
                      {game.categoryLabel} · {game.modeNote}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-white">{game.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">{game.subtitle}</p>
                  <p className="mt-2.5 text-[11px] font-bold text-amber-300/90 tabular-nums">
                    {hasStats
                      ? `أفضل نتيجة: ${st.bestScore.toLocaleString('en-US')}${
                          st.bestStreak > 0 ? ` · سلسلة: ${st.bestStreak}` : ''
                        }${st.duelWins > 0 ? ` · انتصارات ١ ضد ١: ${st.duelWins}` : ''}`
                      : game.duelSummary}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenSolo(game.id)}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-amber-500/15 px-3 text-xs font-extrabold text-amber-400 transition-colors hover:bg-amber-500 hover:text-slate-950"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>العب سولو</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDuelCreate(game.id)}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-extrabold text-sky-300 transition-colors hover:bg-sky-500 hover:text-slate-950"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    <span>تحدي ١ ضد ١</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
