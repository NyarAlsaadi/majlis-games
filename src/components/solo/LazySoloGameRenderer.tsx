import { lazy, Suspense, useEffect, useState } from 'react';
import type { SoloGameId } from '../../shared/soloTypes';
import { isSoloDatasetLoaded, preloadSoloGameData } from '../../shared/datasets/lazyLoaders';
import type { SoloGameComponentProps } from './soloGameProps';

const ArabicWordleGame = lazy(() =>
  import('./games/ArabicWordleGame').then((m) => ({ default: m.ArabicWordleGame }))
);
const SudokuGame = lazy(() =>
  import('./games/SudokuGame').then((m) => ({ default: m.SudokuGame }))
);
const MillionaireGame = lazy(() =>
  import('./games/MillionaireGame').then((m) => ({ default: m.MillionaireGame }))
);
const GuessPlaceGame = lazy(() =>
  import('./games/GuessPlaceGame').then((m) => ({ default: m.GuessPlaceGame }))
);
const FactOrRumorGame = lazy(() =>
  import('./games/FactOrRumorGame').then((m) => ({ default: m.FactOrRumorGame }))
);
const SpellingBeeGame = lazy(() =>
  import('./games/SpellingBeeGame').then((m) => ({ default: m.SpellingBeeGame }))
);

interface LazySoloGameRendererProps extends SoloGameComponentProps {
  gameId: SoloGameId;
}

export function LazySoloGameRenderer({ gameId, ...props }: LazySoloGameRendererProps) {
  const [dataReady, setDataReady] = useState<boolean>(() => isSoloDatasetLoaded(gameId));

  useEffect(() => {
    if (isSoloDatasetLoaded(gameId)) {
      setDataReady(true);
      return;
    }
    let cancelled = false;
    setDataReady(false);
    void preloadSoloGameData(gameId).then(() => {
      if (!cancelled) setDataReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  if (!dataReady) {
    return (
      <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center text-sm font-bold text-slate-300">
        جاري تحميل بيانات اللعبة...
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center text-sm font-bold text-slate-300">
          جاري تحميل اللعبة...
        </div>
      }
    >
      {gameId === 'wordle' && <ArabicWordleGame {...props} />}
      {gameId === 'sudoku' && <SudokuGame {...props} />}
      {gameId === 'millionaire' && <MillionaireGame {...props} />}
      {gameId === 'guess_place' && <GuessPlaceGame {...props} />}
      {gameId === 'fact_or_rumor' && <FactOrRumorGame {...props} />}
      {gameId === 'spelling_bee' && <SpellingBeeGame {...props} />}
    </Suspense>
  );
}
