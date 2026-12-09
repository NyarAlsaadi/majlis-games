import { useEffect, useRef } from 'react';
import { Award, RotateCcw, Trophy } from 'lucide-react';
import type { RoomClientSnapshot } from '../shared/types';
import { soundFX } from '../utils/sound';

interface PodiumViewProps {
  room: RoomClientSnapshot;
  onReturnToLobby: () => void;
}

export function PodiumView({ room, onReturnToLobby }: PodiumViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isHost = room.hostId === room.myPlayerId;
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  const top3 = sorted.slice(0, 3);

  useEffect(() => {
    soundFX.playReveal();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#f59e0b', '#38bdf8', '#10b981', '#f43f5e', '#a855f7'];
    const particles = Array.from({ length: 70 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 3,
      vy: 2 + Math.random() * 3.5,
      size: 6 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2
    }));

    let rafId = 0;
    let frames = 0;
    const draw = () => {
      frames++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += 0.06;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      if (frames < 220) {
        rafId = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <main className="relative mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-4 sm:py-6">
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-40"
        aria-hidden="true"
      />

      <div className="animate-pop-in space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
            <Trophy className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">منصة التتويج</h1>
          <p className="mt-1 text-sm text-slate-400">نتائج الجولة النهائية في مجلس الألعاب</p>
        </div>

        {/* Animated Top 3 Podium */}
        <div className="grid grid-cols-3 items-end gap-3 pt-2 sm:gap-5">
          {podiumOrder.map((player) => {
            const rank = sorted.findIndex((p) => p.id === player.id) + 1;
            const heightClass =
              rank === 1 ? 'h-32 bg-amber-500/20 border-amber-400/60' : rank === 2 ? 'h-24 bg-slate-800 border-slate-600' : 'h-20 bg-orange-950/40 border-orange-500/40';
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉';

            return (
              <div key={player.id} className="flex flex-col items-center text-center">
                <span className="text-3xl sm:text-4xl">{player.avatar}</span>
                <span className="mt-1 max-w-full truncate text-sm font-extrabold text-white sm:text-base">
                  {player.name}
                </span>
                <span className="mb-2 text-xs font-bold text-amber-400 tabular-nums">
                  {player.score} نقطة
                </span>
                <div
                  className={`flex w-full flex-col items-center justify-center rounded-t-2xl border ${heightClass}`}
                >
                  <span className="text-2xl sm:text-3xl">{medal}</span>
                  <span className="text-xs font-bold text-slate-300">المركز {rank}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Full Standings */}
        <div className="rounded-2xl bg-slate-950 p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-300">
            <Award className="h-4 w-4 text-amber-400" />
            <span>الترتيب الكامل</span>
          </h2>
          <ul className="space-y-2">
            {sorted.map((p, idx) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-xl bg-slate-900 px-3.5 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 text-center font-extrabold text-slate-400 tabular-nums">
                    #{idx + 1}
                  </span>
                  <span className="text-lg">{p.avatar}</span>
                  <span className="font-bold text-white">{p.name}</span>
                </div>
                <span className="font-extrabold text-amber-400 tabular-nums">
                  {p.score} نقطة
                </span>
              </li>
            ))}
          </ul>
        </div>

        {isHost ? (
          <button
            type="button"
            onClick={onReturnToLobby}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            <RotateCcw className="h-5 w-5" />
            <span>العودة للوبي لاختيار لعبة أخرى</span>
          </button>
        ) : (
          <p className="text-center text-sm font-semibold text-slate-400">
            بانتظار المضيف للعودة إلى اللوبي...
          </p>
        )}
      </div>
    </main>
  );
}
