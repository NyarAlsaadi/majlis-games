export type SoloGameId =
  | 'wordle'
  | 'sudoku'
  | 'chimp_test'
  | 'simon_says'
  | 'stroop'
  | 'millionaire'
  | 'guess_place'
  | 'fact_or_rumor'
  | 'connections'
  | 'higher_lower'
  | 'spelling_bee';

export interface SoloGameMeta {
  id: SoloGameId;
  title: string;
  subtitle: string;
  categoryLabel: string;
  modeNote: string;
  duelSummary: string;
  accent: string;
}

export const SOLO_GAMES_META: SoloGameMeta[] = [
  {
    id: 'wordle',
    title: 'ووردل عربي',
    subtitle: 'خمن الكلمة الخماسية خلال ٦ محاولات بدقة الألوان',
    categoryLabel: 'كلمات واستنتاج',
    modeNote: 'فردي أو ١ ضد ١',
    duelSummary: 'نفس الكلمة السرية — الأقل محاولات ثم الأسرع وقتاً يفوز',
    accent: 'emerald'
  },
  {
    id: 'sudoku',
    title: 'سودوكو',
    subtitle: 'شبكة ٩×٩ بحل فريد مع وضع الملاحظات والتدقيق',
    categoryLabel: 'منطق وأرقام',
    modeNote: 'سهل · متوسط · صعب',
    duelSummary: 'نفس الشبكة — من ينهيها أولاً بأقل من ٣ أخطاء يفوز',
    accent: 'sky'
  },
  {
    id: 'chimp_test',
    title: 'ذاكرة الشمبانزي',
    subtitle: 'احفظ مواضع الأرقام التصاعدية قبل اختفائها الفوري',
    categoryLabel: 'ذاكرة بصرية',
    modeNote: 'إخفاء خلال ٣ ثوانٍ',
    duelSummary: 'نفس الإحداثيات وبفرصتين — الأعلى مستوى يفوز',
    accent: 'violet'
  },
  {
    id: 'simon_says',
    title: 'تتابع الإشارات',
    subtitle: 'كرر سلسلة الألوان والنغمات المتسارعة بدون خطأ',
    categoryLabel: 'ذاكرة سمعية وبصرية',
    modeNote: 'سرعة متصاعدة',
    duelSummary: 'نفس التسلسل المرقم — صاحب أطول سلسلة يفوز',
    accent: 'cyan'
  },
  {
    id: 'stroop',
    title: 'تحدي الألوان المخادعة',
    subtitle: 'اضغط لون الحبر الحقيقي وتجاهل معنى الكلمة المكتوبة!',
    categoryLabel: 'سرعة بديهة',
    modeNote: 'تحدي ٤٥ ثانية',
    duelSummary: 'سباق ٤٥ ثانية بنفس البطاقات — أعلى نقاط يفوز',
    accent: 'rose'
  },
  {
    id: 'millionaire',
    title: 'تحدي المليون',
    subtitle: '١٥ سؤالاً متدرجاً مع ٣ وسائل مساعدة وملاذات أمان',
    categoryLabel: 'ثقافة ومعرفة',
    modeNote: '٥٠:٥٠ · تبديل · تثبيت',
    duelSummary: 'نفس الأسئلة الـ ١٥ — أعلى رصيد مضمون يفوز',
    accent: 'amber'
  },
  {
    id: 'guess_place',
    title: 'خمن الدولة واللاعب',
    subtitle: 'خمن دولاً ولاعبي كرة قدم ومعالم وتاريخاً وسينما من ٥ تلميحات',
    categoryLabel: 'موسوعة وتخمين',
    modeNote: '٦ فئات · ٥ جولات',
    duelSummary: '٥ جولات متطابقة حسب الفئة المختارة — أعلى مجموع نقاط يفوز',
    accent: 'teal'
  },
  {
    id: 'fact_or_rumor',
    title: 'حقيقة أم إشاعة؟',
    subtitle: 'ميّز الحقائق التاريخية والعلمية المذهلة من الإشاعات',
    categoryLabel: 'سرعة واستنتاج',
    modeNote: 'سلسلة نقاط ومؤقت ١٢ث',
    duelSummary: '١٠ عبارات بمؤقت ١٢ث لكل عبارة — أعلى نقاط يفوز',
    accent: 'fuchsia'
  },
  {
    id: 'connections',
    title: 'روابط',
    subtitle: 'قسّم ١٦ كلمة عربية إلى ٤ مجموعات ذكية قبل تخلص محاولاتك',
    categoryLabel: 'روابط واستنتاج',
    modeNote: 'تحدّي اليوم · ١ ضد ١',
    duelSummary: 'نفس اللغز — الأكثر مجموعات ثم الأقل أخطاءً ثم الأسرع يفوز',
    accent: 'amber'
  },
  {
    id: 'higher_lower',
    title: 'أعلى ولا أقل؟',
    subtitle: 'قارن بين المساحات والارتفاعات والتواريخ بضغطة واحدة',
    categoryLabel: 'مقارنات ومعرفة',
    modeNote: 'سلسلة · ١ ضد ١ (٣ أنظمة)',
    duelSummary: 'نفس المقارنات — أعلى نقاط ثم الأسرع وقتاً يفوز',
    accent: 'amber'
  },
  {
    id: 'spelling_bee',
    title: 'خلية الحروف',
    subtitle: 'كوّن أكبر عدد كلمات عربية من ٧ حروف مع الحرف الذهبي',
    categoryLabel: 'كلمات وتركيب',
    modeNote: 'تحدّي اليوم · ١ ضد ١',
    duelSummary: 'نفس الخلية — أعلى نقاط ثم الشاملة ثم الكلمات ثم الأسرع يفوز',
    accent: 'amber'
  }
];

export type SudokuDifficulty = 'easy' | 'medium' | 'hard';

export type DuelPacingMode = 'INDEPENDENT' | 'BUZZ_RACE' | 'SYNC_ROUND';

export const DUEL_PACING_SUPPORTED_GAMES: readonly SoloGameId[] = [
  'guess_place',
  'millionaire',
  'fact_or_rumor',
  'higher_lower'
];

export function isDuelPacingSupported(gameId: SoloGameId): boolean {
  return (
    gameId === 'guess_place' ||
    gameId === 'millionaire' ||
    gameId === 'fact_or_rumor' ||
    gameId === 'higher_lower'
  );
}

export interface DuelProgressUpdate {
  stageLabel: string;
  score: number;
  finished: boolean;
  won?: boolean;
  /** Used for ranking tie-breakers: higher is always better (or negated attempts/time) */
  tieValue?: number;
  elapsedMs?: number;
  detailText?: string;
  gaveUp?: boolean;
  solved?: boolean;
  attempts?: number;
  mistakes?: number;
  filledCells?: number;
  /** Anti-leak: populated ONLY once finished === true for post-duel side-by-side comparison */
  foundWords?: string[];
  pangramCount?: number;
  lastScoreAtMs?: number;
}

export interface DuelSubmissionPayload {
  roundSeq: number;
  playerId: string;
  answer?: string | number | boolean | null;
  isCorrect: boolean;
  isPass: boolean;
  elapsedMs: number;
  scoreDelta?: number;
  clueIndex?: number;
}

export interface DuelPlayerRoundSubmission {
  isCorrect: boolean;
  isPass: boolean;
  scoreDelta: number;
  elapsedMs: number;
}

export interface DuelRoundResolvedPayload {
  roundSeq: number;
  winnerPlayerId: string | null;
  winnerName?: string | null;
  correctAnswer: string;
  correctIndex?: number;
  correctBool?: boolean;
  fact?: string;
  reason: 'buzzed' | 'both_resolved' | 'timeout' | 'both_passed';
  scores: Record<string, number>;
  elapsedTotals: Record<string, number>;
  submissions: Record<string, DuelPlayerRoundSubmission>;
  nextAdvanceAt: number;
}

export interface DuelSyncSnapshot {
  duelMode: DuelPacingMode;
  roundSeq: number;
  totalQuestions: number;
  phase: 'active' | 'round_resolved' | 'grace_countdown' | 'finished';
  roundStartedAt: number;
  roundEndsAt: number | null;
  serverNow: number;
  submittedPlayerIds: string[];
  passedPlayerIds: string[];
  lockedWrongPlayerIds: string[];
  resolved: DuelRoundResolvedPayload | null;
  graceTriggeredById?: string;
  graceTriggeredByName?: string;
  graceStartedAt?: number | null;
  graceEndsAt?: number | null;
  scores: Record<string, number>;
  elapsedTotals: Record<string, number>;
  correctCounts: Record<string, number>;
}

export interface LobbyDuelState {
  duelId: string;
  gameId: SoloGameId;
  matchSeed: number;
  duelMode?: DuelPacingMode;
  difficulty?: SudokuDifficulty;
  selectedCategories?: string[];
  totalRounds?: number | null;
  challengerId: string;
  challengerName: string;
  challengerAvatar: string;
  opponentId: string;
  opponentName: string;
  opponentAvatar: string;
  status: 'pending' | 'active' | 'finished';
  startedAt?: number;
  challengerProgress: DuelProgressUpdate;
  opponentProgress: DuelProgressUpdate;
  syncState?: DuelSyncSnapshot;
  winnerId?: string | 'draw';
  winReason?: 'normal' | 'forfeit' | 'draw';
}

export interface SoloPerGameStats {
  bestScore: number;
  bestStreak: number;
  gamesPlayed: number;
  duelWins: number;
  duelLosses: number;
}

export type SoloStatsMap = Record<SoloGameId, SoloPerGameStats>;
