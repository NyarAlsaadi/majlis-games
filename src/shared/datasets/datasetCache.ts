import type { CodenamesWordItem } from './codenamesWords';
import type { CourtCaseDef } from './alHadhbCourt';
import type { CategoryStopDef } from './categoriesStop';
import type { ChessClockPrompt } from './chessClock';
import type { ConvincingLiePrompt } from './convincingLies';
import type { ForensicTaggedEntry } from './crimeScene';
import type { FactOrRumorItem } from './factOrRumor';
import type { FrequencySpectrum } from './frequencySpectrums';
import type { GuessPlaceItem } from './guessPlaces';
import type { HerdMentalityPrompt } from './herdMentality';
import type { MillionaireQuestion } from './millionaireQuestions';
import type { MindReaderPrompt } from './mindReader';
import type { NoseyQuestionPair } from './noseyQuestions';
import type { PoisonHoneyPrompt } from './poisonHoney';
import type { TabooCard } from './tabooCards';
import type { TimeBombPrompt } from './timeBombPrompts';
import type { ConnectionsPuzzle } from '../../data/connectionsData';
import type { HigherLowerItem } from '../../data/higherLowerData';
import type { SpellingBeePuzzle } from '../../data/spellingBeeData';

export interface CrimeSceneDataset {
  forensicClueTiles: string[];
  toolEntries: ForensicTaggedEntry[];
  locationEntries: ForensicTaggedEntry[];
  motiveEntries: ForensicTaggedEntry[];
  evidenceEntries: ForensicTaggedEntry[];
}

export interface CategoriesStopDataset {
  list: CategoryStopDef[];
  defaultIds: [string, string, string, string];
  letters: string[];
}

export interface WordleDataset {
  targets: string[];
  dictionarySet: Set<string>;
}

// ============================================================================
// PARTY DATASETS CACHE
// ============================================================================
let noseyQuestionsCache: NoseyQuestionPair[] = [];
let convincingLiesCache: ConvincingLiePrompt[] = [];
let frequencySpectrumsCache: FrequencySpectrum[] = [];
let tabooCardsCache: TabooCard[] = [];
let timeBombPromptsCache: TimeBombPrompt[] = [];
let codenamesWordsCache: CodenamesWordItem[] = [];
let herdMentalityCache: HerdMentalityPrompt[] = [];
let mindReaderCache: MindReaderPrompt[] = [];
let chessClockCache: ChessClockPrompt[] = [];
let poisonHoneyCache: PoisonHoneyPrompt[] = [];
let courtCasesCache: CourtCaseDef[] = [];
let crimeSceneCache: CrimeSceneDataset = {
  forensicClueTiles: [],
  toolEntries: [],
  locationEntries: [],
  motiveEntries: [],
  evidenceEntries: []
};
let categoriesStopCache: CategoriesStopDataset = {
  list: [
    { id: 'girl', label: 'اسم بنت', placeholder: 'مثال: مريم' },
    { id: 'boy', label: 'اسم ولد', placeholder: 'مثال: محمد' },
    { id: 'animal', label: 'حيوان', placeholder: 'مثال: مها' },
    { id: 'city', label: 'مدينة / دولة', placeholder: 'مثال: مكة' }
  ],
  defaultIds: ['girl', 'boy', 'animal', 'city'],
  letters: ['ا', 'ب', 'ج', 'د', 'ر', 'س', 'ع', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و']
};

// ============================================================================
// SOLO / 1v1 DATASETS CACHE
// ============================================================================
let wordleCache: WordleDataset = {
  targets: [],
  dictionarySet: new Set<string>()
};
let millionaireCache: MillionaireQuestion[] = [];
let guessPlacesCache: GuessPlaceItem[] = [];
let factOrRumorCache: FactOrRumorItem[] = [];
let connectionsCache: ConnectionsPuzzle[] = [];
let higherLowerCache: HigherLowerItem[] = [];
let spellingBeeCache: SpellingBeePuzzle[] = [];

// Setters
export function setNoseyQuestionsCache(items: NoseyQuestionPair[]): void {
  noseyQuestionsCache = items;
}
export function setConvincingLiesCache(items: ConvincingLiePrompt[]): void {
  convincingLiesCache = items;
}
export function setFrequencySpectrumsCache(items: FrequencySpectrum[]): void {
  frequencySpectrumsCache = items;
}
export function setTabooCardsCache(items: TabooCard[]): void {
  tabooCardsCache = items;
}
export function setTimeBombPromptsCache(items: TimeBombPrompt[]): void {
  timeBombPromptsCache = items;
}
export function setCodenamesWordsCache(items: CodenamesWordItem[]): void {
  codenamesWordsCache = items;
}
export function setHerdMentalityCache(items: HerdMentalityPrompt[]): void {
  herdMentalityCache = items;
}
export function setMindReaderCache(items: MindReaderPrompt[]): void {
  mindReaderCache = items;
}
export function setChessClockCache(items: ChessClockPrompt[]): void {
  chessClockCache = items;
}
export function setPoisonHoneyCache(items: PoisonHoneyPrompt[]): void {
  poisonHoneyCache = items;
}
export function setCourtCasesCache(items: CourtCaseDef[]): void {
  courtCasesCache = items;
}
export function setCrimeSceneCache(data: CrimeSceneDataset): void {
  crimeSceneCache = data;
}
export function setCategoriesStopCache(data: CategoriesStopDataset): void {
  categoriesStopCache = data;
}
export function setWordleCache(data: WordleDataset): void {
  wordleCache = data;
}
export function setMillionaireCache(items: MillionaireQuestion[]): void {
  millionaireCache = items;
}
export function setGuessPlacesCache(items: GuessPlaceItem[]): void {
  guessPlacesCache = items;
}
export function setFactOrRumorCache(items: FactOrRumorItem[]): void {
  factOrRumorCache = items;
}
export function setConnectionsCache(items: ConnectionsPuzzle[]): void {
  connectionsCache = items;
}
export function setHigherLowerCache(items: HigherLowerItem[]): void {
  higherLowerCache = items;
}
export function setSpellingBeeCache(items: SpellingBeePuzzle[]): void {
  spellingBeeCache = items;
}

// Getters
export function getNoseyQuestions(): NoseyQuestionPair[] {
  return noseyQuestionsCache;
}
export function getConvincingLies(): ConvincingLiePrompt[] {
  return convincingLiesCache;
}
export function getFrequencySpectrums(): FrequencySpectrum[] {
  return frequencySpectrumsCache;
}
export function getTabooCards(): TabooCard[] {
  return tabooCardsCache;
}
export function getTimeBombPrompts(): TimeBombPrompt[] {
  return timeBombPromptsCache;
}
export function getCodenamesWords(): CodenamesWordItem[] {
  return codenamesWordsCache;
}
export function getHerdMentalityPrompts(): HerdMentalityPrompt[] {
  return herdMentalityCache;
}
export function getMindReaderPrompts(): MindReaderPrompt[] {
  return mindReaderCache;
}
export function getChessClockPrompts(): ChessClockPrompt[] {
  return chessClockCache;
}
export function getPoisonHoneyItems(): PoisonHoneyPrompt[] {
  return poisonHoneyCache;
}
export function getCourtCasesPool(): CourtCaseDef[] {
  return courtCasesCache;
}
export function getCrimeSceneDataset(): CrimeSceneDataset {
  return crimeSceneCache;
}
export function getCategoriesStopDataset(): CategoriesStopDataset {
  return categoriesStopCache;
}
export function getWordleDataset(): WordleDataset {
  return wordleCache;
}
export function getMillionaireQuestions(): MillionaireQuestion[] {
  return millionaireCache;
}
export function getGuessPlaces(): GuessPlaceItem[] {
  return guessPlacesCache;
}
export function getFactOrRumorItems(): FactOrRumorItem[] {
  return factOrRumorCache;
}
export function getConnectionsPuzzles(): ConnectionsPuzzle[] {
  return connectionsCache;
}
export function getHigherLowerItems(): HigherLowerItem[] {
  return higherLowerCache;
}
export function getSpellingBeePuzzles(): SpellingBeePuzzle[] {
  return spellingBeeCache;
}
