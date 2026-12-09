export type GameId =
  | 'photographer'
  | 'nosey'
  | 'convincing_lie'
  | 'frequency'
  | 'crime_scene'
  | 'trading_market'
  | 'al_hadhb_court';

export type PlayedHistory = Record<GameId, string[]>;

export type RoomStatus = 'lobby' | 'how_to_play' | 'playing' | 'podium';

export type RoleName =
  | 'photographer'
  | 'nosey'
  | 'transmitter'
  | 'murderer'
  | 'eyewitness'
  | 'detective'
  | 'judge'
  | 'plaintiff'
  | 'defendant'
  | 'lawyer_witness'
  | 'trader'
  | 'player';

export interface PlayerPublic {
  id: string;
  name: string;
  avatar: string;
  score: number;
  connected: boolean;
  isHost: boolean;
  hasSubmitted: boolean;
  isEligible?: boolean;
}

export interface GameMeta {
  id: GameId;
  title: string;
  subtitle: string;
  minPlayers: number;
  maxPlayers: number;
  accent: string;
  guideBullets: [string, string, string];
}

export const AVATARS: string[] = [
  '🦁', '🦊', '🐼', '🐯', '🦅', '🐪', '🦉', '🐙',
  '🐸', '🦄', '🐝', '🦈', '🐺', '🦚', '🦩', '🐧',
  '🤠', '🕵️', '🥷', '🧙', '👑', '🎭', '☕', '🌴'
];

export const GAMES_META: GameMeta[] = [
  {
    id: 'photographer',
    title: 'من المصوّر؟',
    subtitle: 'ارفع صورك واكشف مين التقطها بالتمويه',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'sky',
    guideBullets: [
      'يرفع كل لاعب صورة أو صورتين من جواله وتُضغط تلقائياً بأمان.',
      'تُعرض صورة عشوائية والكل يصوّت: من صاحب الصورة؟',
      'المصوّر الحقيقي يستخدم تصويت التمويه ليخدع الباقين ويجمع النقاط.'
    ]
  },
  {
    id: 'nosey',
    title: 'السؤال الملقوف',
    subtitle: 'كلهم نفس السؤال إلا الملقوف سؤاله مختلف!',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'amber',
    guideBullets: [
      'الجميع يجيبون برقم على نفس السؤال، إلا لاعب واحد (الملقوف) يصله سؤال مختلف.',
      'تظهر الأرقام مع السؤال الحقيقي فقط، ويبدأ التحقيق لكشف الملقوف.',
      'لو انكشف الملقوف، عنده فرصة أخيرة يخمن السؤال الحقيقي ويسرق نصف النقاط!'
    ]
  },
  {
    id: 'convincing_lie',
    title: 'كذبة مقنعة',
    subtitle: 'ألّف كذبة تشبه الحقيقة واخدع المجلس',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'emerald',
    guideBullets: [
      'تظهر معلومة غريبة أو مثل شعبي ناقص، وكل لاعب يكتب كذبة مقنعة.',
      'تُخلط الأكاذيب مع الإجابة الصحيحة، والهدف اكتشاف الحقيقة.',
      'اكسب نقاطاً باكتشاف الصح، ونقاطاً إضافية عن كل لاعب يصدّق كذبتك!'
    ]
  },
  {
    id: 'frequency',
    title: 'مقياس التردد',
    subtitle: 'اضبط المؤشر على نفس موجة المرسل',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'violet',
    guideBullets: [
      'يرى المرسل نسبة سرية من 0% إلى 100% بين صفتين متضادتين ويكتب تلميحاً.',
      'باقي اللاعبين يحرّكون المؤشر على جوالاتهم لتخمين نفس النسبة.',
      'كلما اقتربت من النسبة السرية زادت نقاطك، والمرسل يكسب متوسط نقاطكم.'
    ]
  },
  {
    id: 'crime_scene',
    title: 'مسرح الجريمة',
    subtitle: 'حلّ لغز الجريمة وسط تضليل المجرم',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'rose',
    guideBullets: [
      'المجرم والشاهد يعرفان أداة الجريمة، والبقية محققون أمام ملفات مشبوهة.',
      'يرسل الشاهد أدلة صامتة من اللوحة، لكن المجرم يقدر يبدّل دليلاً للتضليل!',
      'إذا كشف المحققون المجرم والأداة، يطلق المجرم رصاصة أخيرة لاغتيال الشاهد.'
    ]
  },
  {
    id: 'trading_market',
    title: 'سوق الشريطية',
    subtitle: 'بيع واشترِ بذكاء حسب التسريبات السرية',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'orange',
    guideBullets: [
      'يبدأ كل تاجر بـ 1000 ريال و4 سلع، مع تسريب سري مؤكد عن سعر إحدى السلع.',
      'تفاوض مع التجار مباشرة عبر الجوال: عروض كاش وسلع بقبول أو رفض فوري.',
      'عند إغلاق السوق تُكشف الأسعار الحقيقية ويفوز صاحب أعلى ثروة!'
    ]
  },
  {
    id: 'al_hadhb_court',
    title: 'محكمة الهضب',
    subtitle: 'قضايا شاطحة وأدلة مفاجئة تهزّ القاعة',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'teal',
    guideBullets: [
      'يترافع المدعي والمدعى عليه في قضية مفصّلة بأسماء لاعبي المجلس.',
      'الشهود والمحامون يرمون أدلة مفاجئة على الشاشة أثناء المرافعة!',
      'يحكم القاضي بالبراءة أو الإدانة، ويصوّت الكل بالنجوم لنجم المحكمة.'
    ]
  }
];

export interface PhotographerClientState {
  gameId: 'photographer';
  phase: 'upload' | 'reveal_discuss' | 'vote' | 'round_result';
  requiredPhotos: number;
  uploadedCount: number;
  totalUploadedPhotos: number;
  currentPhotoDataUrl?: string;
  currentPhotoIndex: number;
  totalPhotos: number;
  isActualPhotographer: boolean;
  myVoteTargetId?: string;
  roundResult?: {
    photographerId: string;
    photographerName: string;
    votes: Array<{ voterId: string; voterName: string; targetId: string; targetName: string; isDecoy: boolean }>;
    stealthBonus: boolean;
    pointsEarned: Record<string, number>;
  };
}

export interface NoseyClientState {
  gameId: 'nosey';
  phase: 'input' | 'interrogate' | 'vote' | 'turnaround' | 'round_result';
  myQuestion: string;
  isNosey: boolean;
  realQuestion?: string;
  submissions?: Array<{ playerId: string; playerName: string; avatar: string; value: number }>;
  myVoteTargetId?: string;
  turnaroundOptions?: string[];
  turnaroundSelected?: string;
  caughtNoseyId?: string;
  roundResult?: {
    noseyId: string;
    noseyName: string;
    realQuestion: string;
    decoyQuestion: string;
    wasCaught: boolean;
    guessedRealQuestion: boolean;
    turnaroundChoice?: string;
    votes: Array<{ voterId: string; targetId: string }>;
    pointsEarned: Record<string, number>;
  };
}

export interface ConvincingLieClientState {
  gameId: 'convincing_lie';
  phase: 'bluff' | 'vote' | 'round_result';
  prompt: string;
  category: string;
  myLie?: string;
  bluffError?: string;
  choices?: Array<{ id: string; text: string; isMine: boolean }>;
  myVoteChoiceId?: string;
  roundResult?: {
    realAnswer: string;
    entries: Array<{
      id: string;
      text: string;
      isTruth: boolean;
      authorId?: string;
      authorName?: string;
      voterNames: string[];
    }>;
    pointsEarned: Record<string, number>;
  };
}

export interface FrequencyClientState {
  gameId: 'frequency';
  phase: 'clue' | 'guess' | 'reveal';
  leftLabel: string;
  rightLabel: string;
  transmitterId: string;
  transmitterName: string;
  isTransmitter: boolean;
  secretTarget?: number;
  clue?: string;
  myGuess?: number;
  roundResult?: {
    secretTarget: number;
    clue: string;
    guesses: Array<{ playerId: string; playerName: string; avatar: string; value: number; points: number }>;
    transmitterPoints: number;
  };
}

export interface SuspectProfile {
  playerId: string;
  playerName: string;
  avatar: string;
  tool: string;
  evidence: string;
  location: string;
  motive: string;
}

export interface CrimeSceneClientState {
  gameId: 'crime_scene';
  phase: 'night' | 'clue_1' | 'interrogate_1' | 'clue_2_sabotage' | 'dual_vote' | 'last_bullet' | 'round_result';
  myRole: 'murderer' | 'eyewitness' | 'detective';
  murdererId?: string;
  murdererName?: string;
  trueCrimeTool?: string;
  profiles: SuspectProfile[];
  forensicTiles: string[];
  selectedClues: string[];
  sabotageUsed: boolean;
  myVote?: { suspectId: string; tool: string };
  lastBulletTargetId?: string;
  roundResult?: {
    murdererId: string;
    murdererName: string;
    eyewitnessId: string;
    eyewitnessName: string;
    trueCrimeTool: string;
    detectivesCaughtMurdererAndTool: boolean;
    murdererShotEyewitness: boolean;
    sabotagedTileFrom?: string;
    sabotagedTileTo?: string;
    votes: Array<{ voterId: string; voterName: string; suspectId: string; tool: string }>;
    pointsEarned: Record<string, number>;
  };
}

export interface MarketItemDef {
  id: string;
  name: string;
  emoji: string;
  subtitle: string;
}

export interface TradeOffer {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  offerCash: number;
  offerItems: Record<string, number>;
  requestCash: number;
  requestItems: Record<string, number>;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
}

export interface TradingMarketClientState {
  gameId: 'trading_market';
  phase: 'leaks' | 'trading' | 'market_close';
  roundItems: MarketItemDef[];
  myLeak: { itemId: string; itemName: string; text: string };
  myCash: number;
  myInventory: Record<string, number>;
  allPortfolios: Array<{ playerId: string; playerName: string; avatar: string; itemCount: number }>;
  incomingOffers: TradeOffer[];
  outgoingOffers: TradeOffer[];
  roundResult?: {
    finalPrices: Record<string, number>;
    standings: Array<{
      playerId: string;
      playerName: string;
      avatar: string;
      cash: number;
      inventoryValue: number;
      totalWealth: number;
      pointsEarned: number;
      inventory: Record<string, number>;
    }>;
  };
}

export interface CourtEvidenceBomb {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  thrownAt: number;
}

export interface AlHadhbCourtClientState {
  gameId: 'al_hadhb_court';
  phase: 'indictment' | 'pleading' | 'evidence' | 'verdict' | 'round_result';
  myRole: 'judge' | 'plaintiff' | 'defendant' | 'lawyer_witness';
  judgeId: string;
  judgeName: string;
  plaintiffId: string;
  plaintiffName: string;
  defendantId: string;
  defendantName: string;
  chargeText: string;
  compensationText: string;
  myEvidenceCards: Array<{ id: string; text: string; thrown: boolean }>;
  thrownEvidence: CourtEvidenceBomb[];
  verdict?: 'guilty' | 'innocent';
  myRatingTargetId?: string;
  myRatingStars?: number;
  roundResult?: {
    verdict: 'guilty' | 'innocent';
    winnerRole: 'plaintiff' | 'defendant';
    winnerName: string;
    starOfCourtId?: string;
    starOfCourtName?: string;
    starAverage?: number;
    pointsEarned: Record<string, number>;
  };
}

export type ActiveGameClientState =
  | PhotographerClientState
  | NoseyClientState
  | ConvincingLieClientState
  | FrequencyClientState
  | CrimeSceneClientState
  | TradingMarketClientState
  | AlHadhbCourtClientState;

export interface RoomClientSnapshot {
  roomCode: string;
  hostId: string;
  myPlayerId: string;
  status: RoomStatus;
  selectedGameId: GameId | null;
  totalRounds: number;
  currentRound: number;
  phaseEndsAt: number | null;
  phaseTotalSeconds: number;
  players: PlayerPublic[];
  gameState: ActiveGameClientState | null;
  submissionProgress?: { submitted: number; total: number } | null;
  allDoneFlash?: boolean;
  systemNotice?: string | null;
  lastError?: string;
}
