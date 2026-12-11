export type SoloGameId =
  | 'wordle'
  | 'sudoku'
  | 'dallah_2048'
  | 'chimp_test'
  | 'simon_says'
  | 'stroop'
  | 'millionaire'
  | 'guess_place'
  | 'fact_or_rumor';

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
    id: 'dallah_2048',
    title: 'دمج الدلال',
    subtitle: 'ادمج عناصر الضيافة حتى تصل إلى الدلة الذهبية ٢٠٤٨',
    categoryLabel: 'أحاجي سريعة',
    modeNote: 'فردي أو سباق ٩٠ث',
    duelSummary: 'سباق ٩٠ ثانية بنفس التوزيع — أعلى مجموع نقاط يفوز',
    accent: 'amber'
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
    title: 'خمّن الدولة أو المدينة',
    subtitle: 'اكتشف الدولة أو المدينة من ٥ تلميحات متدرجة',
    categoryLabel: 'جغرافيا ومعلومات',
    modeNote: '٥ جولات متدرجة',
    duelSummary: '٥ دول/مدن متطابقة — أعلى مجموع نقاط يفوز',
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
  }
];

export type SudokuDifficulty = 'easy' | 'medium' | 'hard';

export interface DuelProgressUpdate {
  stageLabel: string;
  score: number;
  finished: boolean;
  won?: boolean;
  /** Used for ranking tie-breakers: higher is always better (or negated attempts/time) */
  tieValue?: number;
  elapsedMs?: number;
  detailText?: string;
}

export interface LobbyDuelState {
  duelId: string;
  gameId: SoloGameId;
  matchSeed: number;
  difficulty?: SudokuDifficulty;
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
