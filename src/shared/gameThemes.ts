import type { GameId } from './types';
import type { SoloGameId } from './soloTypes';

export interface GameStageTheme {
  /** Background gradient/backdrop for the full-viewport 100dvh stage. Secret-role games strictly remain uniform dark-slate. */
  stageBgClass: string;
  /** Subtle top stage header accent border/tint */
  headerClass: string;
  /** Accent text class for title / badge */
  accentTextClass: string;
  /** Subtle framed board wrapper */
  frameClass: string;
}

const STEALTH_DARK_STAGE: GameStageTheme = {
  stageBgClass: 'bg-[#0f172a]',
  headerClass: 'border-slate-800 bg-slate-950/90',
  accentTextClass: 'text-amber-400',
  frameClass: 'border-slate-800 bg-slate-900'
};

export function getPartyStageTheme(gameId: GameId | null): GameStageTheme {
  switch (gameId) {
    // STRICT SAME-ROOM STEALTH: uniform dark slate, zero role/game-revealing color leaks
    case 'nosey':
    case 'crime_scene':
    case 'poison_honey':
      return STEALTH_DARK_STAGE;

    case 'al_hadhb_court':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#1a120b] via-[#111827] to-[#0f172a]',
        headerClass: 'border-amber-800/50 bg-[#18110c]/95',
        accentTextClass: 'text-amber-300',
        frameClass: 'border-amber-900/40 bg-slate-900/95'
      };
    case 'time_bomb':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#1d0f14] via-[#111827] to-[#0f172a]',
        headerClass: 'border-rose-800/50 bg-[#170d12]/95',
        accentTextClass: 'text-rose-400',
        frameClass: 'border-rose-900/40 bg-slate-900/95'
      };
    case 'chess_clock':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#19140b] via-[#111827] to-[#0f172a]',
        headerClass: 'border-amber-700/45 bg-[#15110a]/95',
        accentTextClass: 'text-amber-400',
        frameClass: 'border-amber-800/35 bg-slate-900/95'
      };
    case 'codenames':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#0b1526] via-[#0f172a] to-[#0b1120]',
        headerClass: 'border-sky-800/50 bg-slate-950/95',
        accentTextClass: 'text-sky-400',
        frameClass: 'border-sky-900/40 bg-slate-900/95'
      };
    case 'taboo':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#0a1b22] via-[#0f172a] to-[#0c1322]',
        headerClass: 'border-cyan-800/50 bg-slate-950/95',
        accentTextClass: 'text-cyan-400',
        frameClass: 'border-cyan-900/40 bg-slate-900/95'
      };
    case 'safe_crack':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#111428] via-[#0f172a] to-[#0b1020]',
        headerClass: 'border-indigo-700/50 bg-slate-950/95',
        accentTextClass: 'text-indigo-400',
        frameClass: 'border-indigo-900/40 bg-slate-900/95'
      };
    case 'categories_stop':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#1c140e] via-[#0f172a] to-[#0c1322]',
        headerClass: 'border-orange-700/45 bg-slate-950/95',
        accentTextClass: 'text-orange-400',
        frameClass: 'border-orange-900/35 bg-slate-900/95'
      };
    default:
      return STEALTH_DARK_STAGE;
  }
}

export function getSoloStageTheme(gameId: SoloGameId | null): GameStageTheme {
  switch (gameId) {
    case 'millionaire':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#0c1633] via-[#0b132b] to-[#060a18]',
        headerClass: 'border-amber-500/40 bg-[#0b142d]/95',
        accentTextClass: 'text-amber-300',
        frameClass: 'border-amber-500/25 bg-[#0e1736]/95'
      };
    case 'wordle':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#0b1b18] via-[#0f172a] to-[#0b1220]',
        headerClass: 'border-emerald-700/45 bg-slate-950/95',
        accentTextClass: 'text-emerald-400',
        frameClass: 'border-emerald-900/40 bg-slate-900/95'
      };
    case 'sudoku':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#0b1728] via-[#0f172a] to-[#0b1220]',
        headerClass: 'border-sky-700/45 bg-slate-950/95',
        accentTextClass: 'text-sky-400',
        frameClass: 'border-sky-900/40 bg-slate-900/95'
      };
    case 'guess_place':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#091c1e] via-[#0f172a] to-[#0b1220]',
        headerClass: 'border-teal-700/45 bg-slate-950/95',
        accentTextClass: 'text-teal-400',
        frameClass: 'border-teal-900/40 bg-slate-900/95'
      };
    case 'fact_or_rumor':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#1b1026] via-[#0f172a] to-[#0b1220]',
        headerClass: 'border-fuchsia-700/45 bg-slate-950/95',
        accentTextClass: 'text-fuchsia-400',
        frameClass: 'border-fuchsia-900/40 bg-slate-900/95'
      };
    case 'stroop':
      return {
        stageBgClass: 'bg-gradient-to-b from-[#1e1018] via-[#0f172a] to-[#0b1220]',
        headerClass: 'border-rose-700/45 bg-slate-950/95',
        accentTextClass: 'text-rose-400',
        frameClass: 'border-rose-900/40 bg-slate-900/95'
      };
    case 'connections':
      return {
        stageBgClass: 'bg-[#07080B]',
        headerClass: 'border-[#D4A359]/25 bg-[#0A0D13]/95',
        accentTextClass: 'text-[#E9C686]',
        frameClass: 'border-white/10 bg-[#0E1117]'
      };
    case 'higher_lower':
      return {
        stageBgClass: 'bg-[#07080B]',
        headerClass: 'border-[#D4A359]/25 bg-[#0A0D13]/95',
        accentTextClass: 'text-[#E9C686]',
        frameClass: 'border-white/10 bg-[#0E1117]'
      };
    case 'spelling_bee':
      return {
        stageBgClass: 'bg-[#07080B]',
        headerClass: 'border-[#D4A359]/30 bg-[#0A0D13]/95',
        accentTextClass: 'text-[#E9C686]',
        frameClass: 'border-[#D4A359]/15 bg-[#0E1117]'
      };
    default:
      return STEALTH_DARK_STAGE;
  }
}
