export type GameId =
  | 'photographer'
  | 'nosey'
  | 'convincing_lie'
  | 'frequency'
  | 'crime_scene'
  | 'trading_market'
  | 'al_hadhb_court'
  | 'taboo'
  | 'time_bomb'
  | 'whisper_chain'
  | 'codenames';

export type PhotographerMode = 'photos' | 'stories' | 'cocktail';

export type PlayedHistory = Record<GameId, string[]>;

export type RoomStatus = 'lobby' | 'how_to_play' | 'playing' | 'podium';

export type RoleName =
  | 'photographer'
  | 'nosey'
  | 'transmitter'
  | 'murderer'
  | 'accomplice'
  | 'eyewitness'
  | 'detective'
  | 'judge'
  | 'prosecution'
  | 'defense'
  | 'juror'
  | 'trader'
  | 'describer'
  | 'spymaster'
  | 'operative'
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
  goal: string;
  howToPlay: string;
  scoring: string;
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
    title: 'من المصوّر / من راعي السالفة؟',
    subtitle: 'صور، سواليف، أو كوكتيل — واكشف صاحب البطاقة بالتمويه',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'sky',
    goal: 'اكتشف من بين لاعبي المجلس صاحب الصورة أو السالفة المعروضة على الشاشة، أو اخدع الجميع إذا كانت بطاقتك هي المعروضة!',
    howToPlay: 'يرفع أو يكتب كل لاعب بطاقاته براحته بدون مؤقت مزعج، ثم تُعرض كل بطاقة للنقاش المفتوح وبعدها يفتح المضيف التصويت، بينما يصوّت صاحب البطاقة بتصويت تمويه.',
    scoring: '+100 نقطة لكل من يخمن صاحب البطاقة صح، و+50 نقطة لصاحب البطاقة عن كل لاعب ينخدع، و+150 نقطة بونص إذا لم يكشفه أحد!',
    guideBullets: [
      'يرفع أو يكتب كل لاعب بطاقاته (صور / سواليف / كوكتيل) بأمان وبدون ضغط وقت.',
      'تُعرض البطاقات واحدة تلو الأخرى للنقاش ثم يطلق المضيف التصويت.',
      'صاحب البطاقة الحقيقي يستخدم تصويت التمويه ليخدع الباقين ويجمع النقاط.'
    ]
  },
  {
    id: 'nosey',
    title: 'السؤال الملقوف',
    subtitle: 'كلهم نفس السؤال إلا الملقوف سؤاله مختلف!',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'amber',
    goal: 'اكشفوا الملاقيف الذين وصلهم سؤال مختلف بنفس المقياس والوحدة بناءً على أرقامهم وتبريراتهم.',
    howToPlay: 'يفكّر الجميع ويكتبون أرقامهم براحتهم، ثم يناقش المجلس الأرقام لمدة ١٢٠ ثانية (مع تحكم الهوست)، وبعدها يصوّت المحققون على المشتبهين بهدوء.',
    scoring: '+40 نقطة للمحقق عن كل ملقوف يصيبه (-10 عن كل بريء)، و+75 نقطة لكل ملقوف لم يقع ضمن أكثر المصوّت ضدهم!',
    guideBullets: [
      'عدد الملاقيف يتدرج ذكياً (١ في ٣–٥ لاعبين، ٢ في ٦–٩، ٣ في ١٠–١٥ ويعرفون بعضهم سراً).',
      'الأسئلة متطابقة تماماً بالوحدة والمدى المنطقي لضمان التمويه العادل.',
      'نقاش المجلس ١٢٠ ثانية ثم تصويت هادئ لاختيار المشتبهين بعدد الملاقيف.'
    ]
  },
  {
    id: 'convincing_lie',
    title: 'كذبة مقنعة',
    subtitle: 'ألّف كذبة تشبه الحقيقة واخدع المجلس',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'emerald',
    goal: 'اكتشف الإجابة الحقيقية الصحيحة وسط أكاذيب أصدقائك، واقنع أكبر عدد منهم أن كذبتك هي الصح.',
    howToPlay: 'تظهر معلومة غريبة أو مثل شعبي ناقص، يبدع كل لاعب في صياغة كذبة مقنعة براحته، ثم تُخلط مع الحقيقة ليصوّت الجميع على الصح وأذكى كذبة 🤣.',
    scoring: '+60 نقطة لاكتشاف الحقيقة، +50 نقطة عن كل لاعب يصدّق كذبتك، و+15 نقطة بونص لأذكى كذبة 🤣!',
    guideBullets: [
      'صياغة الكذبة والتصويت كلاهما بدون مؤقت لإعطاء مساحة للإبداع.',
      'تُخلط الأكاذيب مع الإجابة الصحيحة بنفس التنسيق لاكتشاف الحقيقة.',
      'اكسب نقاطاً باكتشاف الصح (+60)، وعن كل من صدّق كذبتك (+50)، وبونص +15!'
    ]
  },
  {
    id: 'frequency',
    title: 'مقياس التردد',
    subtitle: 'اضبط المؤشر على نفس موجة المرسل بتحدي متدرج',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'violet',
    goal: 'قرّب مؤشرك لأقرب نسبة من الهدف السري الذي يشرحه المرسل بتلميح ذكي، مع تدرّج الصعوبة من جولة لأخرى.',
    howToPlay: 'يرى المرسل نسبة سرية ويفكّر في تلميح ذكي براحته، ثم يحرك البقية المؤشر الواضح بالعلامات بدون ضغط مؤقت. تتدرج المقاييس من السهل إلى التحدي العميق.',
    scoring: '+100 نقطة (±6%)، +60 (±14%)، +30 (±22%) بالدقة الصافية، والمرسل يكسب متوسط نقاط الجميع!',
    guideBullets: [
      'تبدأ الجولة ١ بمقياس سهل ومباشر، وتتصاعد الصعوبة في الجولة ٢ و٣+.',
      'يفكر المرسل بتلميحه وبقية المجلس يضبطون المؤشر براحتهم دون عدّ تنازلي.',
      'الدقة الصافية تحكم النتيجة دون مضاعفات، والمرسل يأخذ متوسط نقاط المجلس.'
    ]
  },
  {
    id: 'crime_scene',
    title: 'مسرح الجريمة',
    subtitle: 'حلّ لغز الجريمة وسط تمويه الشريك',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'rose',
    goal: 'على المحققين كشف القاتل الحقيقي وأداة جريمته بالاستنتاج من ملفات المشتبه بهم والأدلة الصامتة.',
    howToPlay: 'يؤكد الجميع أدوارهم، ثم يختار الشاهد الصامت الأدلة الأولى بهدوء، ويناقش المجلس ١٢٠ ثانية، وبعدها يرسل الدليل الأخير ويصوّت المحققون.',
    scoring: '+100 للمشتبه الصح و+50 للأداة الصح، و+150 للشاهد إذا نجحت العدالة، أو +250 للمجرم (وشريكه) إذا أفلت من العدالة!',
    guideBullets: [
      'في ٤–٧ لاعبين: مجرم وشاهد ومحققون؛ وفي ٨–١٥: ينضم شريك المجرم السري!',
      'يرسل الشاهد ٣ أدلة صامتة ثم يناقش المجلس ١٢٠ ثانية قبل الاتهام المزدوج.',
      'اختيار الأدلة والتصويت النهائي يتم بهدوء كامل دون عد تنازلي.'
    ]
  },
  {
    id: 'trading_market',
    title: 'سوق الشريطية',
    subtitle: 'بيع واشترِ بذكاء حسب التسريبات السرية',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'orange',
    goal: 'اجمع أعلى ثروة ممكنة (كاش + قيمة السلع عند الإغلاق) من خلال التفاوض الذكي واستغلال التسريبات.',
    howToPlay: 'يقرأ كل تاجر تسريبه السري بهدوء ثم تنطلق جلسة تداول حيّة لمدة ١٣٥ ثانية لبيع وشراء السلع بعروض مباشرة حتى إغلاق السوق.',
    scoring: '+300 نقطة لصاحب المركز الأول بالثروة، +200 للثاني، +100 للثالث، و+50 لبقية التجار.',
    guideBullets: [
      'يبدأ كل تاجر بـ 1000 ريال و4 سلع مع تسريب سري مؤكد عن سعر سلعة.',
      'جلسة التفاوض المباشر تمتد ١٣٥ ثانية مع شريط أخبار السوق وعروض سريعة.',
      'عند الإغلاق تُكشف الأسعار الحقيقية ويفوز صاحب أعلى ثروة!'
    ]
  },
  {
    id: 'al_hadhb_court',
    title: 'محكمة الهضب',
    subtitle: 'قضايا واقعية وأسانيد سرية ومرافعات أمام القاضي والمحلفين',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'teal',
    goal: 'قدّم لائحة دعوى أو مذكرة دفاع محكمة، وافرز البيّنات السرية في الجلسة لإقناع القاضي وهيئة المحلفين بحقانية موقفك.',
    howToPlay: 'قاضٍ مستقل وهيئة محلفين وفريقا ادعاء ودفاع. تُجهّز المذكرات وسؤال القاضي بدون مؤقت، ثم مرافعة علنية ١٥٠ ثانية بالبيّنات والاعتراضات، يليها حكم القاضي (صوتان) والمحلفين.',
    scoring: '+80 نقطة لكل عضو في الفريق الفائز، +60 للقاضي، +50 للمحلفين الموافقين للأغلبية، و+30 بونص وسام أفضل مرافعة!',
    guideBullets: [
      'كل فريق يتسلم ٣ مستندات وبيّنات سرية من ملف القضية لإبرازها وقت المرافعة.',
      'القاضي يدير القاعة بالمطرقة ويوجه سؤال المحكمة المُلزم وله ثقل صوتين بالحكم.',
      'المحلفون والقاضي يحسمون الحكم ويمنحون وسام أفضل مرافعة 🏅 للمتميز.'
    ]
  },
  {
    id: 'taboo',
    title: 'الكلمات الممنوعة',
    subtitle: 'اشرح الكلمة لفريقك دون نطق أي كلمة ممنوعة!',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'cyan',
    goal: 'اجمع لفريقك أكبر عدد من الكلمات الصحيحة خلال ٧٥ ثانية دون الوقوع في الكلمات الممنوعة أو فخ زمارة الخصم!',
    howToPlay: 'ينقسم المجلس لفريق الصقور 🦅 وفريق الذيابة 🐺. يرى المتحدث الكلمة و٤ كلمات ممنوعة ويشرح بصوته لمدة ٧٥ ثانية، ويراقب الخصوم البطاقة لضغط زمارة المخالفة!',
    scoring: '+1 نقطة لكل كلمة تُخمن صح، -1 نقطة عند المخالفة (زمارة الخصم)، ولكل متحدث ٣ تخطيات مجانية بالدور.',
    guideBullets: [
      'متحدث واحد يشرح خلال ٧٥ ثانية وزملاؤه يخمنون بينما الخصوم يراقبون الممنوعات.',
      'إذا نطق المتحدث كلمة ممنوعة يضغط الخصوم زمارة المخالفة 🚨 (-1 نقطة).',
      'ملخص الدور والنتائج يتوقفان حتى يضغط المضيف على الانتقال للدور التالي.'
    ]
  },
  {
    id: 'time_bomb',
    title: 'القنبلة الموقوتة',
    subtitle: 'أجب ومرّر القنبلة قبل أن تنفجر في يدك!',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'rose',
    goal: 'فكّر بسرعة وأجب عن المطلوب ثم مرّر القنبلة الموقوتة قبل انتهاء الفتيل السري!',
    howToPlay: 'يسمع صوت التكتكة على جهاز المضيف فقط لعدم كشف الحامل! الفتيل السري (٢٨–٤٨ ثانية) يتطلب إجابة صحيحة قبل التمرير، وللمجلس حق نقض الإجابة المكررة خلال ٢.٥ث.',
    scoring: '+25 نقطة لجميع الناجين عند انفجار القنبلة في يد لاعب آخر، و-20 نقطة لمن تنفجر القنبلة بيده!',
    guideBullets: [
      'فتيل سري عشوائي (٢٨–٤٨ ثانية) وتكتكة على جهاز المضيف فقط.',
      'مرّر للي بعدك أو ارمِ القنبلة على أي لاعب فوراً بعد نطق إجابة صحيحة.',
      'إذا رفض المجلس الإجابة المكررة خلال ٢.٥ ثانية، ترتد القنبلة للممرّر فوراً!'
    ]
  },
  {
    id: 'whisper_chain',
    title: 'حرب الإشاعات',
    subtitle: 'احفظ الإشاعة في ١٤ ثانية وأعد صياغتها من الذاكرة',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'indigo',
    goal: 'حاول حفظ الإشاعة كما وصلتك وأعد كتابتها، ثم شاهد كيف تحرفت الإشاعات عبر المجلس وصوّت للأطرف والأدق!',
    howToPlay: 'يكتب كل لاعب إشاعة أولية براحته، ثم يشاهد كل مستلم الإشاعة في نافذة خاطفة لمدة ١٤ ثانية (أو يضغط جاهز للكتابة فوراً) ليعيد صياغتها من الذاكرة بدون استعجال.',
    scoring: '+40 نقطة لصاحب أكثر إشاعة تحرّفت 🤣، و+40 نقطة لصاحب أقوى ذاكرة 🧠!',
    guideBullets: [
      'كتابة الإشاعات وإعادة صياغتها والتصويت تتم بهدوء بدون مؤقت عام.',
      'عرض الإشاعة الواردة يختفي تلقائياً بعد ١٤ ثانية لاختبار دقة الذاكرة.',
      'تُكشف السلاسل خطوة بخطوة بيد المضيف وتُمنح جوائز التحريف والذاكرة.'
    ]
  },
  {
    id: 'codenames',
    title: 'فك الشفرة',
    subtitle: 'اربط كلمات فريقك بتلميح واحد وتجنّب القنبلة السوداء',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'blue',
    goal: 'على القائد إعطاء تلميح من كلمة واحدة + عدد ليقود فريقه لكشف جميع كلماته قبل الخصم ودون لمس القنبلة السوداء!',
    howToPlay: 'شبكة ٥×٥ من ٢٥ كلمة عربية. يرى القائدان خريطة الألوان السرية، ويرسل القائد النشط كلمة واحدة + رقم براحته، ثم يحدد العملاء ويكشفون البطاقات بتأنٍ واستراتيجية.',
    scoring: '+20 نقطة للفريق عن كل كلمة صحيحة، وإنهاء الجولة بالفوز بجميع الكلمات، بينما لمس القنبلة السوداء يمنح الخصم +100 نقطة فوزاً فورياً!',
    guideBullets: [
      'الفريق الأحمر 🔴 والفريق الأزرق 🔵 يتناوبون التخطيط والتفكير دون ضغط مؤقت.',
      'تلميح القائد كلمة واحدة بدون مسافات ولا تطابق أي كلمة مكشوفة أو مخفية.',
      'اختيار الكلمات يتم بنقرة تحديد ثم تأكيد الكشف، واحذروا القنبلة السوداء 💣!'
    ]
  }
];

export interface PhotographerQueueItemView {
  id: string;
  kind: 'photo' | 'story';
  content: string;
}

export interface PhotographerClientState {
  gameId: 'photographer';
  mode: PhotographerMode;
  phase: 'upload' | 'reveal_discuss' | 'vote' | 'round_result';
  requiredPhotos: number;
  uploadedCount: number;
  uploadedPhotoCount: number;
  uploadedStoryCount: number;
  totalUploadedPhotos: number;
  currentItemKind?: 'photo' | 'story';
  currentPhotoDataUrl?: string;
  currentStoryText?: string;
  currentPhotoIndex: number;
  totalPhotos: number;
  isActualPhotographer: boolean;
  myVoteTargetId?: string;
  roundResult?: {
    itemKind: 'photo' | 'story';
    photographerId: string;
    photographerName: string;
    votes: Array<{ voterId: string; voterName: string; targetId: string; targetName: string; isDecoy: boolean }>;
    stealthBonus: boolean;
    pointsEarned: Record<string, number>;
  };
}

export interface NoseyClientState {
  gameId: 'nosey';
  phase: 'input' | 'interrogate' | 'vote' | 'round_result';
  myQuestion: string;
  isNosey: boolean;
  outsiderCount: number;
  fellowNoseyNames?: string[];
  realQuestion?: string;
  submissions?: Array<{ playerId: string; playerName: string; avatar: string; value: number }>;
  stats?: { average: number; median: number; min: number; max: number };
  myVoteTargetIds?: string[];
  roundResult?: {
    outsiderIds: string[];
    outsiderNames: string[];
    caughtOutsiderIds: string[];
    escapedOutsiderIds: string[];
    escapedByTie?: boolean;
    realQuestion: string;
    decoyQuestion: string;
    votes: Array<{ voterId: string; targetIds: string[] }>;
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
  myFunnyChoiceId?: string;
  roundResult?: {
    realAnswer: string;
    entries: Array<{
      id: string;
      text: string;
      isTruth: boolean;
      authorId?: string;
      authorName?: string;
      isMine: boolean;
      voterNames: string[];
      funnyVotes: number;
      isFunniest?: boolean;
    }>;
    pointsEarned: Record<string, number>;
  };
}

export interface FrequencyClientState {
  gameId: 'frequency';
  phase: 'clue' | 'guess' | 'reveal';
  difficulty: 1 | 2 | 3;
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
    guesses: Array<{
      playerId: string;
      playerName: string;
      avatar: string;
      value: number;
      points: number;
    }>;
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
  phase: 'night' | 'clue_1' | 'interrogate_1' | 'clue_2' | 'dual_vote' | 'round_result';
  myRole: 'murderer' | 'accomplice' | 'eyewitness' | 'detective';
  hasAccomplice: boolean;
  murdererId?: string;
  murdererName?: string;
  accompliceId?: string;
  accompliceName?: string;
  trueCrimeTool?: string;
  profiles: SuspectProfile[];
  forensicTiles: string[];
  selectedClues: string[];
  myVote?: { suspectId: string; tool: string };
  roundResult?: {
    murdererId: string;
    murdererName: string;
    accompliceId?: string;
    accompliceName?: string;
    eyewitnessId: string;
    eyewitnessName: string;
    trueCrimeTool: string;
    detectivesCaughtMurdererAndTool: boolean;
    escapedByTie?: boolean;
    votes: Array<{ voterId: string; voterName: string; suspectId: string; tool: string; isDecoy?: boolean }>;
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
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
  createdAt: number;
  expiresAt: number;
}

export interface MarketTickerItem {
  id: string;
  text: string;
  ts: number;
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
  tradeFeed: MarketTickerItem[];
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

export type CourtRole = 'judge' | 'prosecution' | 'defense' | 'juror';
export type CourtSide = 'prosecution' | 'defense';

export interface CourtExhibitItem {
  id: string;
  side: CourtSide;
  index: number;
  text: string;
  presentedById?: string;
  presentedByName?: string;
  presentedAt?: number;
}

export interface CourtBriefEntry {
  playerId: string;
  playerName: string;
  role: CourtRole;
  text: string;
  submittedAt: number;
}

export interface CourtObjectionBanner {
  id: string;
  side: CourtSide;
  authorName: string;
  createdAt: number;
}

export interface AlHadhbCourtClientState {
  gameId: 'al_hadhb_court';
  phase: 'indictment' | 'pleading' | 'verdict' | 'round_result';
  myRole: CourtRole;
  caseId: string;
  caseCategory: string;
  caseNumber: string;
  caseTitle: string;
  caseFacts: string;
  judgeId: string;
  judgeName: string;
  prosecutionTeam: Array<{ id: string; name: string; avatar: string }>;
  defenseTeam: Array<{ id: string; name: string; avatar: string }>;
  jurors: Array<{ id: string; name: string; avatar: string }>;
  // Confidential exhibits only populated for your own side (or both once round_result)
  mySideExhibits: CourtExhibitItem[];
  presentedExhibits: CourtExhibitItem[];
  // Confidential team briefs visible to own team/judge during indictment, and public during pleading+
  judgeQuestion?: string;
  judgeQuestionSpotlighted?: boolean;
  prosecutionBriefs: CourtBriefEntry[];
  defenseBriefs: CourtBriefEntry[];
  jurorNotes: CourtBriefEntry[];
  myBriefSubmitted: boolean;
  myBriefText?: string;
  lastObjection?: CourtObjectionBanner;
  // Stage 3 Verdict
  myVerdictChoice?: CourtSide;
  myBestAdvocateId?: string;
  // Stage 4 Round Result
  roundResult?: {
    winningSide: CourtSide;
    prosecutionWeightedVotes: number;
    defenseWeightedVotes: number;
    judgeVote?: CourtSide;
    jurorVotes: Array<{ voterId: string; voterName: string; choice: CourtSide }>;
    bestAdvocateId?: string;
    bestAdvocateName?: string;
    pointsEarned: Record<string, number>;
    allProsecutionExhibits: string[];
    allDefenseExhibits: string[];
  };
}

export type TabooTeam = 'falcons' | 'wolves';

export interface TabooClientState {
  gameId: 'taboo';
  phase: 'setup' | 'turn' | 'turn_result' | 'round_result';
  teams: Record<string, TabooTeam>;
  myTeam: TabooTeam;
  teamScores: Record<TabooTeam, number>;
  activeTeam: TabooTeam;
  describerId: string;
  describerName: string;
  isDescriber: boolean;
  isOpponent: boolean;
  skipsUsed: number;
  maxSkips: number;
  turnPoints: number;
  buzzerLockedUntil: number;
  lastActionNotice?: string;
  card?: {
    id: string;
    word: string;
    forbidden: [string, string, string, string];
  };
  turnSummary?: {
    team: TabooTeam;
    describerName: string;
    pointsEarned: number;
    correctCount: number;
    buzzCount: number;
  };
  roundResult?: {
    teamScores: Record<TabooTeam, number>;
    winnerTeam: TabooTeam | 'tie';
  };
}

export interface TimeBombClientState {
  gameId: 'time_bomb';
  phase: 'active' | 'exploded';
  bombHolderId: string;
  bombHolderName: string;
  amIHolder: boolean;
  prompt: string;
  passCount: number;
  canPassNow: boolean;
  vetoActive: boolean;
  canVeto: boolean;
  vetoCount: number;
  vetoThreshold: number;
  alreadyVetoed: boolean;
  lastPasserId?: string;
  lastPasserName?: string;
  vetoAlert?: string;
  roundResult?: {
    loserId: string;
    loserName: string;
    prompt: string;
    pointsEarned: Record<string, number>;
  };
}

export interface WhisperChainStepView {
  stepIndex: number;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
}

export interface WhisperChainView {
  chainId: string;
  originPlayerId: string;
  originPlayerName: string;
  steps: WhisperChainStepView[];
}

export interface WhisperChainClientState {
  gameId: 'whisper_chain';
  phase: 'write_rumor' | 'relay_step' | 'reveal_chains' | 'vote_awards' | 'round_result';
  currentStep: number;
  totalSteps: number;
  myRumor?: string;
  incomingText?: string;
  flashOpenedAt?: number;
  flashExpiresAt?: number;
  myStepSubmitted: boolean;
  revealedChains?: WhisperChainView[];
  revealChainIndex: number;
  myDistortedVoteChainId?: string;
  myMemoryVotePlayerId?: string;
  roundResult?: {
    chains: WhisperChainView[];
    bestDistortedChainId?: string;
    bestDistortedOwnerName?: string;
    bestMemoryPlayerId?: string;
    bestMemoryPlayerName?: string;
    pointsEarned: Record<string, number>;
  };
}

export type CodenamesTeam = 'red' | 'blue';
export type CodenamesCardColor = 'red' | 'blue' | 'neutral' | 'bomb';

export interface CodenamesBoardTileView {
  index: number;
  word: string;
  revealed: boolean;
  color?: CodenamesCardColor; // Only visible to Spymasters or once revealed
  selectedByIds: string[];
}

export interface CodenamesClientState {
  gameId: 'codenames';
  phase: 'setup' | 'clue' | 'guess' | 'round_result';
  teams: Record<string, CodenamesTeam>;
  myTeam: CodenamesTeam;
  redSpymasterId: string;
  redSpymasterName: string;
  blueSpymasterId: string;
  blueSpymasterName: string;
  isSpymaster: boolean;
  activeTeam: CodenamesTeam;
  board: CodenamesBoardTileView[];
  redRemaining: number;
  blueRemaining: number;
  activeClue?: { word: string; number: number; authorName: string };
  guessesMadeThisTurn: number;
  guessesAllowedThisTurn: number;
  turnNotice?: string;
  roundResult?: {
    winnerTeam: CodenamesTeam;
    reason: 'words' | 'bomb';
    bombTriggeredByTeam?: CodenamesTeam;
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
  | AlHadhbCourtClientState
  | TabooClientState
  | TimeBombClientState
  | WhisperChainClientState
  | CodenamesClientState;

export interface RoomClientSnapshot {
  roomCode: string;
  hostId: string;
  myPlayerId: string;
  status: RoomStatus;
  selectedGameId: GameId | null;
  photographerMode: PhotographerMode;
  totalRounds: number;
  currentRound: number;
  phaseEndsAt: number | null;
  phaseTotalSeconds: number;
  players: PlayerPublic[];
  readyPlayerIds?: string[];
  gameState: ActiveGameClientState | null;
  submissionProgress?: { submitted: number; total: number } | null;
  allDoneFlash?: boolean;
  systemNotice?: string | null;
  lastError?: string;
}
