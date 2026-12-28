import { lazy, Suspense } from 'react';
import type { FamilyGameId } from '../../shared/familyTypes';

const CharadesGame = lazy(() => import('./CharadesGame').then((m) => ({ default: m.CharadesGame })));
const PictionaryGame = lazy(() => import('./PictionaryGame').then((m) => ({ default: m.PictionaryGame })));
const SeenJeemGame = lazy(() => import('./SeenJeemGame').then((m) => ({ default: m.SeenJeemGame })));
const MuhaibisGame = lazy(() => import('./MuhaibisGame').then((m) => ({ default: m.MuhaibisGame })));
const EmojiDecodeGame = lazy(() => import('./EmojiDecodeGame').then((m) => ({ default: m.EmojiDecodeGame })));
const SnakesLaddersGame = lazy(() => import('./SnakesLaddersGame').then((m) => ({ default: m.SnakesLaddersGame })));
const WouldYouRatherGame = lazy(() => import('./WouldYouRatherGame').then((m) => ({ default: m.WouldYouRatherGame })));
const ChainStoryGame = lazy(() => import('./ChainStoryGame').then((m) => ({ default: m.ChainStoryGame })));
const ConnectFourGame = lazy(() => import('./ConnectFourGame').then((m) => ({ default: m.ConnectFourGame })));
const MemoryMatchGame = lazy(() => import('./MemoryMatchGame').then((m) => ({ default: m.MemoryMatchGame })));
const DotsBoxesGame = lazy(() => import('./DotsBoxesGame').then((m) => ({ default: m.DotsBoxesGame })));
const BattleshipGame = lazy(() => import('./BattleshipGame').then((m) => ({ default: m.BattleshipGame })));

function LoadingFallback() {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-3 text-[#9AA4B2]">
      <div className="w-8 h-8 rounded-full border-2 border-[#D4A359]/30 border-t-[#E9C686] animate-spin" />
      <p className="text-sm font-bold">جاري تجهيز اللعبة…</p>
    </div>
  );
}

export function LazyFamilyGameRenderer({ gameId }: { gameId: FamilyGameId }) {
  return (
    <Suspense fallback={<LoadingFallback />}>
      {gameId === 'charades' && <CharadesGame />}
      {gameId === 'pictionary' && <PictionaryGame />}
      {gameId === 'seen_jeem' && <SeenJeemGame />}
      {gameId === 'muhaibis' && <MuhaibisGame />}
      {gameId === 'emoji_decode' && <EmojiDecodeGame />}
      {gameId === 'snakes_ladders' && <SnakesLaddersGame />}
      {gameId === 'would_you_rather' && <WouldYouRatherGame />}
      {gameId === 'chain_story' && <ChainStoryGame />}
      {gameId === 'connect_four' && <ConnectFourGame />}
      {gameId === 'memory_match' && <MemoryMatchGame />}
      {gameId === 'dots_boxes' && <DotsBoxesGame />}
      {gameId === 'battleship' && <BattleshipGame />}
    </Suspense>
  );
}
