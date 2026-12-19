import type { GameId } from '../types';
import type { SoloGameId } from '../soloTypes';
import {
  setCategoriesStopCache,
  setChessClockCache,
  setCodenamesWordsCache,
  setConnectionsCache,
  setConvincingLiesCache,
  setCourtCasesCache,
  setCrimeSceneCache,
  setFactOrRumorCache,
  setFrequencySpectrumsCache,
  setGuessPlacesCache,
  setHerdMentalityCache,
  setHigherLowerCache,
  setMillionaireCache,
  setMindReaderCache,
  setNoseyQuestionsCache,
  setPoisonHoneyCache,
  setSpellingBeeCache,
  setTabooCardsCache,
  setTimeBombPromptsCache,
  setWordleCache
} from './datasetCache';

const loadedParty = new Set<GameId>();
const pendingParty = new Map<GameId, Promise<void>>();

const loadedSolo = new Set<SoloGameId>();
const pendingSolo = new Map<SoloGameId, Promise<void>>();

export function isPartyDatasetLoaded(gameId: GameId): boolean {
  if (gameId === 'photographer' || gameId === 'safe_crack') return true;
  return loadedParty.has(gameId);
}

export function isSoloDatasetLoaded(gameId: SoloGameId): boolean {
  if (
    gameId === 'sudoku' ||
    gameId === 'chimp_test' ||
    gameId === 'simon_says' ||
    gameId === 'stroop'
  ) {
    return true;
  }
  return loadedSolo.has(gameId);
}

export async function preloadPartyGameData(gameId: GameId): Promise<void> {
  if (isPartyDatasetLoaded(gameId)) return;
  const inflight = pendingParty.get(gameId);
  if (inflight) return inflight;

  const task = (async () => {
    switch (gameId) {
      case 'nosey': {
        const mod = await import('./noseyQuestions');
        setNoseyQuestionsCache(mod.NOSEY_QUESTIONS);
        break;
      }
      case 'convincing_lie': {
        const mod = await import('./convincingLies');
        setConvincingLiesCache(mod.CONVINCING_LIES);
        break;
      }
      case 'frequency': {
        const mod = await import('./frequencySpectrums');
        setFrequencySpectrumsCache(mod.FREQUENCY_SPECTRUMS);
        break;
      }
      case 'crime_scene': {
        const mod = await import('./crimeScene');
        setCrimeSceneCache({
          forensicClueTiles: mod.FORENSIC_CLUE_TILES,
          toolEntries: mod.CRIME_TOOL_ENTRIES,
          locationEntries: mod.CRIME_LOCATION_ENTRIES,
          motiveEntries: mod.CRIME_MOTIVE_ENTRIES,
          evidenceEntries: mod.CRIME_EVIDENCE_ENTRIES
        });
        break;
      }
      case 'al_hadhb_court': {
        const mod = await import('./alHadhbCourt');
        setCourtCasesCache(mod.COURT_CASES_POOL);
        break;
      }
      case 'taboo': {
        const mod = await import('./tabooCards');
        setTabooCardsCache(mod.TABOO_CARDS);
        break;
      }
      case 'time_bomb': {
        const mod = await import('./timeBombPrompts');
        setTimeBombPromptsCache(mod.TIME_BOMB_PROMPTS);
        break;
      }
      case 'codenames': {
        const mod = await import('./codenamesWords');
        setCodenamesWordsCache(mod.CODENAMES_WORDS);
        break;
      }
      case 'herd_mentality': {
        const mod = await import('./herdMentality');
        setHerdMentalityCache(mod.HERD_MENTALITY_PROMPTS);
        break;
      }
      case 'mind_reader': {
        const mod = await import('./mindReader');
        setMindReaderCache(mod.MIND_READER_PROMPTS);
        break;
      }
      case 'categories_stop': {
        const mod = await import('./categoriesStop');
        setCategoriesStopCache({
          list: mod.CATEGORIES_STOP_LIST,
          defaultIds: mod.DEFAULT_CATEGORY_IDS,
          letters: mod.CATEGORIES_LETTERS
        });
        break;
      }
      case 'chess_clock': {
        const mod = await import('./chessClock');
        setChessClockCache(mod.CHESS_CLOCK_PROMPTS);
        break;
      }
      case 'poison_honey': {
        const mod = await import('./poisonHoney');
        setPoisonHoneyCache(mod.POISON_HONEY_ITEMS);
        break;
      }
      case 'photographer':
      case 'safe_crack':
        break;
    }
    loadedParty.add(gameId);
  })().finally(() => {
    pendingParty.delete(gameId);
  });

  pendingParty.set(gameId, task);
  return task;
}

export async function preloadSoloGameData(gameId: SoloGameId): Promise<void> {
  if (isSoloDatasetLoaded(gameId)) return;
  const inflight = pendingSolo.get(gameId);
  if (inflight) return inflight;

  const task = (async () => {
    switch (gameId) {
      case 'wordle': {
        const mod = await import('./wordleWords');
        setWordleCache({
          targets: mod.WORDLE_TARGETS,
          dictionarySet: mod.WORDLE_DICTIONARY_SET
        });
        break;
      }
      case 'millionaire': {
        const mod = await import('./millionaireQuestions');
        setMillionaireCache(mod.MILLIONAIRE_QUESTIONS);
        break;
      }
      case 'guess_place': {
        const mod = await import('./guessPlaces');
        setGuessPlacesCache(mod.GUESS_PLACES);
        break;
      }
      case 'fact_or_rumor': {
        const mod = await import('./factOrRumor');
        setFactOrRumorCache(mod.FACT_OR_RUMOR_ITEMS);
        break;
      }
      case 'connections': {
        const mod = await import('../../data/connectionsData');
        setConnectionsCache([...mod.CONNECTIONS_PUZZLES]);
        break;
      }
      case 'higher_lower': {
        const mod = await import('../../data/higherLowerData');
        setHigherLowerCache([...mod.HIGHER_LOWER_ITEMS]);
        break;
      }
      case 'spelling_bee': {
        const mod = await import('../../data/spellingBeeData');
        setSpellingBeeCache([...mod.SPELLING_BEE_PUZZLES]);
        break;
      }
      case 'sudoku':
      case 'chimp_test':
      case 'simon_says':
      case 'stroop':
        break;
    }
    loadedSolo.add(gameId);
  })().finally(() => {
    pendingSolo.delete(gameId);
  });

  pendingSolo.set(gameId, task);
  return task;
}

export async function preloadAllDatasetsForTests(): Promise<void> {
  const partyIds: GameId[] = [
    'nosey',
    'convincing_lie',
    'frequency',
    'crime_scene',
    'al_hadhb_court',
    'taboo',
    'time_bomb',
    'codenames',
    'herd_mentality',
    'mind_reader',
    'categories_stop',
    'chess_clock',
    'poison_honey'
  ];
  const soloIds: SoloGameId[] = [
    'wordle',
    'millionaire',
    'guess_place',
    'fact_or_rumor',
    'connections',
    'higher_lower',
    'spelling_bee'
  ];
  await Promise.all([
    ...partyIds.map((id) => preloadPartyGameData(id)),
    ...soloIds.map((id) => preloadSoloGameData(id))
  ]);
}
