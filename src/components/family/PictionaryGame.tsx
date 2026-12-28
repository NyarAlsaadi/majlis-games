import { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Eye, EyeOff, RotateCcw, Trash2, Undo2, Check, SkipForward } from 'lucide-react';
import { PICTIONARY_CARDS, PICTIONARY_PACKS, type PictionaryPackId } from '../../data/family/pictionaryData';
import { shuffleArray } from '../../engine/familyGamesLogic';
import { feedbackBuzzer, feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';

const BRUSH_COLORS = ['#F5EFE6', '#E9C686', '#EF4444', '#38BDF8', '#10B981', '#A855F7'];
const BRUSH_SIZES = [3, 6, 11];

export function PictionaryGame() {
  const [pack, setPack] = useState<PictionaryPackId>('all');
  const [durationSec, setDurationSec] = useState(60);
  const [phase, setPhase] = useState<'setup' | 'preview' | 'drawing' | 'done'>('setup');
  const [deck, setDeck] = useState(() => shuffleArray(PICTIONARY_CARDS));
  const [index, setIndex] = useState(0);
  const [team, setTeam] = useState<1 | 2>(1);
  const [scores, setScores] = useState({ 1: 0, 2: 0 });
  const [timeLeft, setTimeLeft] = useState(60);
  const [roundHits, setRoundHits] = useState(0);
  const [showWordInDraw, setShowWordInDraw] = useState(false);

  const [color, setColor] = useState('#F5EFE6');
  const [brushSize, setBrushSize] = useState(6);
  const [eraser, setEraser] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<string[]>([]);

  const pool = useMemo(
    () => (pack === 'all' ? PICTIONARY_CARDS : PICTIONARY_CARDS.filter((c) => c.pack === pack)),
    [pack]
  );

  const currentCard = deck[index % deck.length] ?? pool[0];

  useEffect(() => {
    if (phase !== 'drawing') return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          feedbackBuzzer();
          setPhase('done');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0D1017';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [];
  };

  useEffect(() => {
    if (phase === 'drawing') {
      initCanvas();
    }
  }, [phase]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    historyRef.current.push(canvas.toDataURL());
    if (historyRef.current.length > 20) historyRef.current.shift();
    canvas.setPointerCapture(e.pointerId);
    const p = getPoint(e);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = eraser ? '#0D1017' : color;
    ctx.lineWidth = eraser ? brushSize * 3 : brushSize;
    ctx.lineTo(p.x + 0.1, p.y + 0.1);
    ctx.stroke();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const p = getPoint(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const onPointerUp = () => {
    drawingRef.current = false;
  };

  const undo = () => {
    const canvas = canvasRef.current;
    const prev = historyRef.current.pop();
    if (!canvas || !prev) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0);
    img.src = prev;
    feedbackLockClick();
  };

  const startPreview = () => {
    setDeck(shuffleArray(pool));
    setIndex(0);
    setRoundHits(0);
    setTimeLeft(durationSec);
    setShowWordInDraw(false);
    setPhase('preview');
    feedbackLockClick();
  };

  const nextCard = (guessed: boolean) => {
    if (guessed) {
      feedbackSuccess();
      setScores((s) => ({ ...s, [team]: s[team] + 1 }));
      setRoundHits((h) => h + 1);
    } else {
      feedbackLockClick();
    }
    setIndex((i) => i + 1);
    initCanvas();
  };

  const finishAndSwap = () => {
    setTeam((t) => (t === 1 ? 2 : 1));
    setPhase('preview');
    setRoundHits(0);
    setTimeLeft(durationSec);
    setShowWordInDraw(false);
    setIndex((i) => i + 1);
    feedbackLockClick();
  };

  return (
    <div className="space-y-4">
      {/* Score Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`rounded-2xl border p-3.5 text-center transition-colors ${
            team === 1
              ? 'border-[#D4A359]/60 bg-[#D4A359]/10'
              : 'border-white/[0.08] bg-[#10141C]'
          }`}
        >
          <p className="text-xs font-bold text-[#9AA4B2]">الفريق الأول</p>
          <p className="text-2xl font-black text-[#E9C686] tabular-nums">{scores[1]}</p>
        </div>
        <div
          className={`rounded-2xl border p-3.5 text-center transition-colors ${
            team === 2
              ? 'border-[#38BDF8]/60 bg-[#38BDF8]/10'
              : 'border-white/[0.08] bg-[#10141C]'
          }`}
        >
          <p className="text-xs font-bold text-[#9AA4B2]">الفريق الثاني</p>
          <p className="text-2xl font-black text-[#38BDF8] tabular-nums">{scores[2]}</p>
        </div>
      </div>

      {phase === 'setup' && (
        <div className="rounded-3xl border border-white/[0.08] bg-[#10141C] p-5 space-y-5">
          <div>
            <p className="text-xs font-extrabold text-[#E9C686] mb-2.5">اختر فئة الرسم</p>
            <div className="flex flex-wrap gap-2">
              {PICTIONARY_PACKS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPack(p.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    pack === p.id
                      ? 'border-[#E9C686] bg-[#E9C686] text-[#07080B]'
                      : 'border-white/[0.09] bg-white/[0.03] text-[#CBD5E1]'
                  }`}
                >
                  {p.emoji} {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-extrabold text-[#E9C686] mb-2.5">مدة الدور</p>
            <div className="grid grid-cols-3 gap-2">
              {[45, 60, 90].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setDurationSec(sec)}
                  className={`min-h-[44px] rounded-xl border text-sm font-black tabular-nums cursor-pointer ${
                    durationSec === sec
                      ? 'border-[#E9C686] bg-[#D4A359]/15 text-[#E9C686]'
                      : 'border-white/[0.09] bg-white/[0.03] text-[#CBD5E1]'
                  }`}
                >
                  {sec} ثانية
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={startPreview}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-base font-black cursor-pointer"
          >
            ابدأ دور الفريق الأول 🎨
          </button>
        </div>
      )}

      {phase === 'preview' && currentCard && (
        <div className="rounded-3xl border border-[#D4A359]/35 bg-[#10141C] p-6 text-center space-y-4">
          <p className="text-xs font-extrabold text-[#9AA4B2]">
            دور الرسام من <span className="text-[#E9C686]">{team === 1 ? 'الفريق الأول' : 'الفريق الثاني'}</span> — أبعدوا عيونكم!
          </p>
          <div className="rounded-2xl border border-white/[0.08] bg-[#090B10] py-8 px-4 space-y-2">
            <p className="text-3xl font-black text-white">{currentCard.word}</p>
            <p className="text-xs font-semibold text-[#9AA4B2]">فكرة مساعدة: {currentCard.hint}</p>
          </div>
          <p className="text-xs text-[#CBD5E1]">ممنوع كتابة الحروف أو الأرقام — ارسم الشكل فقط!</p>
          <button
            type="button"
            onClick={() => {
              setPhase('drawing');
              feedbackLockClick();
            }}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-base font-black cursor-pointer"
          >
            حفظت الكلمة — افتح لوحة الرسم!
          </button>
        </div>
      )}

      {phase === 'drawing' && currentCard && (
        <div className="space-y-3">
          {/* Header Timer + Peek Word */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#10141C] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className={`text-xl font-black tabular-nums ${
                  timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-[#E9C686]'
                }`}
              >
                {timeLeft}ث
              </span>
              <span className="text-xs font-bold text-[#9AA4B2]">· الفريق {team === 1 ? 'الأول' : 'الثاني'}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowWordInDraw((v) => !v)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border border-white/[0.1] bg-white/[0.04] text-xs font-bold text-[#F5EFE6] cursor-pointer"
            >
              {showWordInDraw ? <EyeOff className="w-3.5 h-3.5 text-[#E9C686]" /> : <Eye className="w-3.5 h-3.5 text-[#E9C686]" />}
              <span>{showWordInDraw ? currentCard.word : 'إظهار الكلمة'}</span>
            </button>
          </div>

          {/* Drawing Canvas */}
          <div className="overflow-hidden rounded-2xl border border-[#D4A359]/35 bg-[#0D1017] touch-none">
            <canvas
              ref={canvasRef}
              width={640}
              height={460}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="block w-full aspect-[4/3] cursor-crosshair touch-none"
            />
          </div>

          {/* Compact Drawing Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#10141C] p-2.5">
            <div className="flex items-center gap-1.5">
              {BRUSH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setEraser(false);
                    setColor(c);
                  }}
                  aria-label={`لون ${c}`}
                  className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                    !eraser && color === c ? 'border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {BRUSH_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setBrushSize(sz)}
                  aria-label={`سمك ${sz}`}
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${
                    brushSize === sz
                      ? 'border-[#E9C686] bg-[#D4A359]/15'
                      : 'border-white/[0.08] bg-white/[0.03]'
                  }`}
                >
                  <span
                    className="rounded-full bg-[#F5EFE6]"
                    style={{ width: Math.min(sz + 4, 16), height: Math.min(sz + 4, 16) }}
                  />
                </button>
              ))}

              <button
                type="button"
                onClick={() => setEraser((e) => !e)}
                aria-label="ممحاة"
                className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${
                  eraser
                    ? 'border-[#E9C686] bg-[#E9C686] text-[#07080B]'
                    : 'border-white/[0.08] bg-white/[0.03] text-[#CBD5E1]'
                }`}
              >
                <Eraser className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={undo}
                aria-label="تراجع"
                className="w-9 h-9 rounded-xl border border-white/[0.08] bg-white/[0.03] text-[#CBD5E1] flex items-center justify-center cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={initCanvas}
                aria-label="مسح اللوحة"
                className="w-9 h-9 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Guess / Skip Controls */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => nextCard(false)}
              className="min-h-[48px] rounded-2xl border border-white/[0.1] bg-[#141923] text-sm font-extrabold text-[#CBD5E1] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
              <span>تخطي</span>
            </button>
            <button
              type="button"
              onClick={() => nextCard(true)}
              className="min-h-[48px] rounded-2xl bg-emerald-500 text-[#07080B] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>صح! (+١)</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'done' && (
        <div className="rounded-3xl border border-[#D4A359]/35 bg-[#10141C] p-6 text-center space-y-4">
          <p className="text-3xl">⏰</p>
          <h2 className="text-xl font-black text-white">انتهى الوقت!</h2>
          <p className="text-sm text-[#CBD5E1]">
            أصاب الفريق {team === 1 ? 'الأول' : 'الثاني'}{' '}
            <span className="font-black text-[#E9C686] tabular-nums">{roundHits}</span> رسمة في هذه الجولة.
          </p>
          <p className="text-xs text-[#9AA4B2]">الكلمة الأخيرة كانت: <strong className="text-white">{currentCard?.word}</strong></p>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setScores({ 1: 0, 2: 0 });
                setPhase('setup');
              }}
              className="min-h-[46px] rounded-xl border border-white/[0.12] bg-white/[0.04] text-sm font-bold text-[#F5EFE6] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعدادات جديدة</span>
            </button>
            <button
              type="button"
              onClick={finishAndSwap}
              className="min-h-[46px] rounded-xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-sm font-black cursor-pointer"
            >
              دور الفريق {team === 1 ? 'الثاني' : 'الأول'} ←
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
