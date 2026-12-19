export type GameId =
  | 'photographer'
  | 'convincing_lie'
  | 'frequency'
  | 'time_bomb'
  | 'herd_mentality'
  | 'mind_reader'
  | 'categories_stop'
  | 'nosey'
  | 'crime_scene'
  | 'al_hadhb_court'
  | 'taboo'
  | 'codenames'
  | 'chess_clock'
  | 'poison_honey'
  | 'safe_crack';

export type LobbyCategoryGroup = 'individual' | 'mystery' | 'teams';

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
  | 'describer'
  | 'spymaster'
  | 'operative'
  | 'star'
  | 'player';

export type ConnectionState = 'ONLINE' | 'WEAK' | 'AWAY';

export interface AwayEligiblePlayer {
  id: string;
  name: string;
  avatar: string;
}

export interface PendingSeatReclaim {
  tempPlayerId: string;
  tempName: string;
  targetPlayerId: string;
  targetName: string;
  targetAvatar: string;
  requestedAt: number;
}

export interface BottleneckRecoveryAction {
  id: string;
  type: 'share_safe_clues' | 'reassign_role';
  label: string;
  targetPlayerId?: string;
  targetName?: string;
}

export interface SessionCupAward {
  key: string;
  title: string;
  emoji: string;
  playerId: string;
  playerName: string;
  avatar: string;
  detail: string;
}

export interface PlayerPublic {
  id: string;
  name: string;
  avatar: string;
  score: number;
  connected: boolean;
  connectionState?: ConnectionState;
  awaySince?: number | null;
  isHost: boolean;
  hasSubmitted: boolean;
  isEligible?: boolean;
}

export interface GameMeta {
  id: GameId;
  categoryGroup: LobbyCategoryGroup;
  title: string;
  subtitle: string;
  minPlayers: number;
  maxPlayers: number;
  accent: string;
  competitionBadge: string;
  interactionBadge: string;
  sessionGuide: string;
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
  // === SECTION 1: INDIVIDUAL (7) ===
  {
    id: 'photographer',
    categoryGroup: 'individual',
    title: 'من المصوّر / من راعي السالفة؟',
    subtitle: 'صور، سواليف، أو كوكتيل — واكشف صاحب البطاقة بالتمويه',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'sky',
    competitionBadge: '👤 فردي',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'ارفعوا الصور أو اكتبوا السواليف بهدوء على جوالاتكم، ثم ناقشوا كل بطاقة بصوتكم في المجلس قبل التصويت السري!',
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
    id: 'convincing_lie',
    categoryGroup: 'individual',
    title: 'كذبة مقنعة',
    subtitle: 'ألّف كذبة تشبه الحقيقة واخدع المجلس',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'emerald',
    competitionBadge: '👤 فردي',
    interactionBadge: '📱 بالكامل على الجوال',
    sessionGuide: 'كل اللعب والكتابة والتصويت يتم سراً على شاشاتكم — ركّزوا في صياغة كذبة تبدو حقيقية تماماً!',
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
    categoryGroup: 'individual',
    title: 'مقياس التردد',
    subtitle: 'اضبط المؤشر على نفس موجة المرسل بتحدي متدرج',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'violet',
    competitionBadge: '👤 فردي',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'يكتب المرسل تلميحه بصمت على الجوال، ثم يتشاور المجلس ويحرك كل لاعب مؤشره سراً على مقياس النسبة.',
    goal: 'قرّب مؤشرك لأقرب نسبة من الهدف السري الذي يشرحه المرسل بتلميح ذكي، مع تدرّج الصعوبة من جولة لأخرى.',
    howToPlay: 'يرى المرسل نسبة سرية ويفكّر في تلميح ذكي براحته، ثم يحرك البقية المؤشر الواضح بالعلامات بدون ضغط مؤقت. يدور دور المرسل على جميع اللاعبين.',
    scoring: '+100 نقطة (±6%)، +60 (±14%)، +30 (±22%) بالدقة الصافية، والمرسل يكسب متوسط نقاط الجميع!',
    guideBullets: [
      'عدد الجولات يتطابق تلقائياً مع عدد اللاعبين لكي يرسل كل لاعب مرة.',
      'يفكر المرسل بتلميحه بصمت دون ظهور مؤشر التقدم أو كشف هويته مسبقاً.',
      'الدقة الصافية تحكم النتيجة والمرسل يأخذ متوسط نقاط المجلس.'
    ]
  },
  {
    id: 'time_bomb',
    categoryGroup: 'individual',
    title: 'القنبلة الموقوتة',
    subtitle: 'اكتب إجابة سريعة غير مكررة ومرّر القنبلة قبل الانفجار!',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'rose',
    competitionBadge: '👤 فردي',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'عداد القنبلة (٢٨–٤٨ ثانية) يظهر للجميع وصوت التكتكة على جهاز الهوست فقط — أجب كتابةً ثم مررها بسرعة!',
    goal: 'اكتب إجابة صحيحة غير مكررة على جوالك ومرّر القنبلة الموقوتة قبل انتهاء العداد التنازلي المتزامن!',
    howToPlay: 'يظهر العداد التنازلي (٢٨–٤٨ ثانية) للجميع، وعلى حامل القنبلة كتابة إجابة عربية جديدة وغير مكررة لإتمام التمرير؛ يمنع النظام الإجابات المكررة أو المتشابهة تلقائياً مع حق النقض.',
    scoring: '+25 نقطة لجميع الناجين عند انفجار القنبلة في يد لاعب آخر، و-20 نقطة لمن تنفجر القنبلة بيده!',
    guideBullets: [
      'مؤقت ظاهر متزامن (٢٨–٤٨ ثانية) وتكتكة على جهاز المضيف فقط.',
      'الإدخال الكتابي إلزامي، ويمنع النظام تكرار الإجابات أو تقاربها الهجائي تلقائياً.',
      'بعد التمرير يملك المجلس ٢.٥ ثانية لرفض أي إجابة غير منطقية وإرجاع القنبلة.'
    ]
  },
  {
    id: 'herd_mentality',
    categoryGroup: 'individual',
    title: 'خلك مع القطيع',
    subtitle: 'لا تفكر بذكاء زايد — اكتب أكثر جواب يتفق عليه الأغلبية!',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'lime',
    competitionBadge: '👤 فردي',
    interactionBadge: '📱 بالكامل على الجوال',
    sessionGuide: 'الكل يكتب إجابته بصمت على الجوال؛ يتم توحيد الإجابات المتقاربة تلقائياً، وللهوست زر دمج الإجابات المتشابهة قبل إعلان النتيجة.',
    goal: 'خمّن الجواب الأكثر شيوعاً الذي سيكتبه أكبر عدد من لاعبي المجلس لتنضم للأغلبية وتكسب النقاط.',
    howToPlay: 'يظهر سؤال مجلس طريف ويكتب كل لاعب إجابة قصيرة براحته. يجمع النظام الإجابات المتشابهة إملائياً، ويمكن للهوست دمج أي مجموعتين متقاربتين ثم اعتماد النتيجة.',
    scoring: '+50 نقطة لكل لاعب ضمن المجموعة الأكبر (أو +40 نقطة لكل طرف في حال تعادل أكبر مجموعتين)!',
    guideBullets: [
      'اكتب أول جواب يخطر في بال الأغلبية وليس أذكى إجابة غريبة.',
      'محرك التطبيع العربي يوحّد الهمزات والتاء المربوطة و"ال" التعريف والأخطاء البسيطة.',
      'راجع المضيف المجموعات ويمكنه دمج المتشابهات قبل اعتماد النقاط.'
    ]
  },
  {
    id: 'mind_reader',
    categoryGroup: 'individual',
    title: 'قارئ الأفكار',
    subtitle: 'هل تعرف أصحابك فعلاً؟ خمّن خيار نجم الجولة!',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'fuchsia',
    competitionBadge: '👤 فردي',
    interactionBadge: '📱 بالكامل على الجوال',
    sessionGuide: 'يدور اللقب على كل لاعب ليكون "نجم الجولة ⭐". يختار النجم بصمت ثم يخمن الباقون على جوالاتهم من ٤ خيارات.',
    goal: 'اقرأ تفكير نجم الجولة واختر الخيار الذي يعبر عنه فعلاً من بين الخيارات الأربعة.',
    howToPlay: 'في كل جولة يكون أحد اللاعبين نجم الجولة ⭐ ويجيب سراً عن موقف طريف من ٤ خيارات، ثم يحاول الجميع تخمين اختياره الحقيقي بدون عدّ تنازلي.',
    scoring: '+60 نقطة لكل من يصيب اختيار النجم، و+20 نقطة للنجم عن كل لاعب يخمّن خياره صح!',
    guideBullets: [
      'يتساوى عدد الجولات تلقائياً مع عدد اللاعبين ليأخذ الجميع دور النجم.',
      'تختفي مؤشرات التقدم أثناء اختيار النجم حتى لا ينكشف وقت ضغطه.',
      'النجم الواضح يكسب أكثر لأن كل تخمين صحيح يمنحه +20 نقطة إضافية.'
    ]
  },
  {
    id: 'categories_stop',
    categoryGroup: 'individual',
    title: 'حرف وفئة — بس!',
    subtitle: 'املأ ٤ فئات بنفس الحرف واضغط "بس!" قبل الجميع',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'orange',
    competitionBadge: '👤 فردي',
    interactionBadge: '📱 بالكامل على الجوال',
    sessionGuide: 'تعبئة الكلمات والضغط على "بس! وقفوا اللعب ✋" ومراجعة الحروف تتم بالكامل على شاشاتكم بتسريع فوري وتلقائي.',
    goal: 'اكتب كلمة صحيحة تبدأ بالحرف المحدد لكل من الفئات الأربع وكن أسرع من ينهيها ليضغط "بس!".',
    howToPlay: 'يختار المضيف ٤ فئات من أصل ١٤ (أو يعتمد الفئات الافتراضية)، ويبدأ التحدي بحرف عربي عشوائي. أول من يُكمل جميع الخانات يضغط "بس! وقفوا اللعب ✋" فتظهر النتائج فوراً للمراجعة والاعتراض.',
    scoring: '+20 نقطة لكل كلمة منفردة صحيحة تبدأ بالحرف، +5 نقاط للكلمة المكررة مع لاعب آخر، و0 للمرفوض أو الخاطئ.',
    guideBullets: [
      'لا يظهر زر "بس!" إلا بعد تعبئة الخانات الأربع بالكامل منعاً للإيقاف المبكر.',
      'يتحقق النظام آلياً من بداية الحرف (مع مرونة الهمزات و"ال" التعريف) وتكرار الكلمات.',
      'مرحلة المراجعة تتيح للمجلس والهوست رفض الكلمات غير المنطقية قبل احتساب النقاط.'
    ]
  },

  // === SECTION 2: MYSTERY, ALLIANCES & COURT (3) ===
  {
    id: 'nosey',
    categoryGroup: 'mystery',
    title: 'السؤال الملقوف',
    subtitle: 'كلهم نفس السؤال إلا الملقوف سؤاله مختلف!',
    minPlayers: 3,
    maxPlayers: 15,
    accent: 'amber',
    competitionBadge: '🕵️ تحالفات سرية',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'يكتب كل لاعب رقمه سراً على الجوال، ثم تنكشف الأرقام للنقاش والاستجواب الشفهي لمدة ١٢٠ ثانية قبل التصويت.',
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
    id: 'crime_scene',
    categoryGroup: 'mystery',
    title: 'مسرح الجريمة',
    subtitle: 'المجرم يختار أداته وشاهد العيان يرسل أدلة صامتة!',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'rose',
    competitionBadge: '🕵️ تحالفات سرية',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'الكل ينظر لشاشاته في الليل؛ يختار المجرم أداته وأثره بحرية (دون كشف توقيت الضغط!)، ثم يستجوب المحققون الشبهات بصوتهم.',
    goal: 'على المحققين كشف القاتل الحقيقي وأداة جريمته بالاستنتاج من ملفات المشتبه بهم والأدلة الصامتة.',
    howToPlay: 'في الليل يختار المجرم أداة جريمته وأثره بحرية من بين ٤ أدوات و٤ آثار، ثم يرسل الشاهد الصامت الأدلة بهدوء (مع إخفاء عداد التقدم)، وبعد نقاش ١٢٠ ثانية يصوّت المحققون.',
    scoring: '+100 للمشتبه الصح و+50 للأداة الصح، و+150 للشاهد إذا نجحت العدالة، أو +250 للمجرم (وشريكه) إذا أفلت من العدالة!',
    guideBullets: [
      'في ٤–٧ لاعبين: مجرم وشاهد ومحققون؛ وفي ٨–١٥: ينضم شريك المجرم السري!',
      'المجرم يختار أداته وأثره بنفسه من ٨ خيارات لتناسب أسلوب تضليله.',
      'تختفي مؤشرات التقدم أثناء الليل واختيار الشاهد لضمان السرية التامة.'
    ]
  },
  {
    id: 'al_hadhb_court',
    categoryGroup: 'mystery',
    title: 'محكمة الهضب',
    subtitle: 'قضايا واقعية وأسانيد سرية ومرافعات أمام القاضي والمحلفين',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'teal',
    competitionBadge: '🕵️ تحالفات سرية',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'تُكتب المذكرات سراً على الجوالات، ثم تبدأ جلسة المرافعة الحية ١٥٠ ثانية بالمناقشة وطرح البيّنات والاعتراضات أمام القاضي.',
    goal: 'قدّم لائحة دعوى أو مذكرة دفاع محكمة، وافرز البيّنات السرية في الجلسة لإقناع القاضي وهيئة المحلفين بحقانية موقفك.',
    howToPlay: 'قاضٍ مستقل وهيئة محلفين وفريقا ادعاء ودفاع. تُجهّز المذكرات وسؤال القاضي بدون مؤقت، ثم مرافعة علنية ١٥٠ ثانية بالبيّنات والاعتراضات، يليها حكم القاضي (صوتان) والمحلفين.',
    scoring: '+80 نقطة لكل عضو في الفريق الفائز، +60 للقاضي، +50 للمحلفين الموافقين للأغلبية، و+30 بونص وسام أفضل مرافعة!',
    guideBullets: [
      'كل فريق يتسلم ٣ مستندات وبيّنات سرية من ملف القضية لإبرازها وقت المرافعة.',
      'القاضي يدير القاعة بالمطرقة ويوجه سؤال المحكمة المُلزم وله ثقل صوتين بالحكم.',
      'المحلفون والقاضي يحسمون الحكم ويمنحون وسام أفضل مرافعة 🏅 للمتميز.'
    ]
  },

  // === SECTION 3: TEAM VS TEAM (4-15 PLAYERS) (5) ===
  {
    id: 'taboo',
    categoryGroup: 'teams',
    title: 'الكلمات الممنوعة',
    subtitle: 'اشرح الكلمة لفريقك دون نطق أي كلمة ممنوعة!',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'cyan',
    competitionBadge: '⚔️ فريقين (٤+)',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'يشرح المتحدث لفريقِه بصوته خلال ٧٥ ثانية، بينما يراقب الخصوم البطاقة على جوالاتهم لضغط زمارة المخالفة 🚨!',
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
    id: 'codenames',
    categoryGroup: 'teams',
    title: 'فك الشفرة',
    subtitle: 'اربط كلمات فريقك بتلميح واحد وتجنّب القنبلة السوداء',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'blue',
    competitionBadge: '⚔️ فريقين (٤+)',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'يكتب القائد تلميحاً من كلمة+رقم على جواله، ثم يتشاور أعضاء فريقه بصوت عالٍ قبل تثبيت كشف البطاقات على اللوحة.',
    goal: 'على القائد إعطاء تلميح من كلمة واحدة + عدد ليقود فريقه لكشف جميع كلماته قبل الخصم ودون لمس القنبلة السوداء!',
    howToPlay: 'شبكة ٥×٥ (٢٥ كلمة) أو ٥×٦ (٣٠ كلمة) عربية. يرى القائدان خريطة الألوان السرية، ويرسل القائد النشط كلمة واحدة + رقم، ثم يحدد العملاء ويكشفون البطاقات بتركيز واستراتيجية.',
    scoring: '+20 نقطة للفريق عن كل كلمة صحيحة، وإنهاء الجولة بالفوز بجميع الكلمات، بينما لمس القنبلة السوداء يمنح الخصم +100 نقطة فوزاً فورياً!',
    guideBullets: [
      'الفريق الأحمر 🔴 والفريق الأزرق 🔵 يتنافسان بمؤقت متدرج حسب مستوى الصعوبة لكل من القادة والعملاء.',
      'تلميح القائد كلمة واحدة بدون مسافات ولا تطابق أي كلمة مكشوفة أو مخفية.',
      'اختيار الكلمات يتم بنقرة تحديد ثم تأكيد الكشف، واحذروا القنبلة السوداء 💣!'
    ]
  },
  {
    id: 'chess_clock',
    categoryGroup: 'teams',
    title: 'ساعة الشطرنج — حوّل الدور!',
    subtitle: 'لكل فريق ٩٠ ثانية فقط — أجب وحوّل الساعة على خصمك!',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'amber',
    competitionBadge: '⚔️ فريقين (٤+)',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'مواجهة حية وجهاً لوجه! يذكر المتحدث النشط إجابة بصوته ثم يضغط "حوّل الدور!" لإيقاف ساعته وتشغيل ساعة الفريق الخصم فوراً.',
    goal: 'احمِ رصيد ساعتك البالغ ٩٠ ثانية وأجبر ساعة الفريق الخصم على الوصول إلى الصفر أولاً!',
    howToPlay: 'تبدأ الساعة بـ ٩٠ ثانية لكل فريق. يظهر تحدي سريع للمتحدث الحالي؛ يصرخ بإجابة صحيحة ويضغط "حوّل الدور! ⏱️" لتبدأ ساعة الخصم بالعد التنازلي مع إمكانية الاعتراض على الإجابة الخاطئة.',
    scoring: '+80 نقطة لكل لاعب في الفريق الصامد عند انتهاء ساعة الخصم!',
    guideBullets: [
      'فريقان (الذهبي 🟡 والبنفسجي 🟣) ولكل فريق عداد مستقل يبدأ من ٩٠ ثانية.',
      'فقط ساعة الفريق النشط تنقص، وبضغطة زر ينتقل السؤال والساعة للفريق الآخر.',
      'يمكن للخصوم رفض الإجابة المكررة أو الفارغة خلال ثوانٍ لإعادة الساعة للمخطئ!'
    ]
  },
  {
    id: 'poison_honey',
    categoryGroup: 'teams',
    title: 'دسّ السمّ في العسل',
    subtitle: 'اخفِ السمّ وسط ٦ خيارات وخدع خصمك يتذوق الفخ!',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'yellow',
    competitionBadge: '⚔️ فريقين (٤+)',
    interactionBadge: '📱+🗣️ جوال + نقاش وتفاعل حي',
    sessionGuide: 'يتشاور الفريق الزارع لوضع السم سراً على الجوال، ثم يتناقش الفريق المتذوق بصوتهم لاختيار البطاقات الآمنة أو التوقف لحفظ النقاط!',
    goal: 'تذوق أكبر عدد من بطاقات العسل الآمنة دون أن تلمس البطاقة المسمومة التي أخفاها الخصم!',
    howToPlay: 'تظهر ٦ إجابات حقيقية ومغرية لموضوع واحد. يزرع الفريق الأول السمّ سراً في خيار واحد (أو خيارين في ٨+ لاعبين)، ثم يفتح الفريق الخصم البطاقات واحدة تلو الأخرى أو يكتفي ويحفظ نقاطه!',
    scoring: '+30 نقطة لكل بطاقة عسل آمنة (+40 بونص لو كُشفت كلها!)، بينما لمس السم يمنح الفريق الزارع +40 نقطة ويصفر رصيد الدور غير المحفوظ!',
    guideBullets: [
      'جميع الخيارات الـ ٦ صحيحة ومضمونة (حتى في ٢ ضد ٢) فاللعبة نفسية بحتة!',
      'اختر "تذوق بطاقة" لربح +30 نقطة أو اضغط "اكتفينا واحفظوا النقاط 🏦" قبل الكارثة.',
      'في كل جولة يزرع كل فريق مرة ويتذوق مرة لتكافؤ الفرص التام.'
    ]
  },
  {
    id: 'safe_crack',
    categoryGroup: 'teams',
    title: 'كسر الخزنة',
    subtitle: 'كل زميل يملك طرف الخيط — تعاونوا لفك رمز الخزنة في ١٠٠ ثانية!',
    minPlayers: 4,
    maxPlayers: 15,
    accent: 'indigo',
    competitionBadge: '⚔️ فريقين (٤+)',
    interactionBadge: '📱 بالكامل على الجوال',
    sessionGuide: 'سباق ذكاء وتجميع أدلة موزع! كل عضو بالفريق يرى على جواله دليلاً منطقياً خاصاً به؛ اجمعوا الشروط لتخمين الرمز الرباعي أولاً.',
    goal: 'كن الفريق الأسرع في استنتاج الرمز السري المكوّن من ٤ أرقام مختلفة وكسر الخزنة قبل الفريق الخصم وانتهاء الـ ١٠٠ ثانية.',
    howToPlay: 'يحصل كل فريق على لغز خزنة من ٤ أرقام مختلفة له حل رياضي وحيد، وتتوزع الشروط بالتساوي على هواتف أعضاء الفريق. جربوا التخمينات وشاهدوا التلميحات الحية حتى ينكسر القفل!',
    scoring: '+100 نقطة لكل عضو في الفريق الذي يكسر الخزنة أولاً!',
    guideBullets: [
      'الأرقام الأربعة في الرمز مختلفة دائماً، ومجموعة الشروط تضمن حلاً وحيداً.',
      'يُعاد توزيع شروط أي عضو يغادر أو يُطرد تلقائياً على زملائه كي لا ينقطع الحل.',
      'كل محاولة تخمين تعطيكم عدد الأرقام الصحيحة بمكانها وبغير مكانها فوراً.'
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
  murdererToolOptions?: string[];
  murdererEvidenceOptions?: string[];
  murdererSelectedTool?: string;
  murdererSelectedEvidence?: string;
  murdererConfirmedCrime?: boolean;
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

export interface CourtTimelineEvent {
  id: string;
  kind: 'exhibit' | 'objection' | 'gavel' | 'spotlight';
  side?: CourtSide | 'judge';
  actorName: string;
  text: string;
  at: number;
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
  mySideExhibits: CourtExhibitItem[];
  presentedExhibits: CourtExhibitItem[];
  timelineEvents?: CourtTimelineEvent[];
  judgeQuestion?: string;
  judgeQuestionSpotlighted?: boolean;
  prosecutionBriefs: CourtBriefEntry[];
  defenseBriefs: CourtBriefEntry[];
  jurorNotes: CourtBriefEntry[];
  myBriefSubmitted: boolean;
  myBriefText?: string;
  lastObjection?: CourtObjectionBanner;
  myVerdictChoice?: CourtSide;
  myBestAdvocateId?: string;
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
  previousAnswers: Array<{ playerId: string; playerName: string; answer: string }>;
  lastPasserId?: string;
  lastPasserName?: string;
  lastAnswerText?: string;
  vetoActive: boolean;
  canVeto: boolean;
  vetoCount: number;
  vetoThreshold: number;
  alreadyVetoed: boolean;
  vetoAlert?: string;
  roundResult?: {
    loserId: string;
    loserName: string;
    prompt: string;
    answerHistory: Array<{ playerName: string; answer: string }>;
    pointsEarned: Record<string, number>;
  };
}

export type CodenamesTeam = 'red' | 'blue';
export type CodenamesCardColor = 'red' | 'blue' | 'neutral' | 'bomb';
export type CodenamesBoardSize = '5x5' | '5x6';
export type CodenamesDifficultySetting = 'AUTO' | 'EASY' | 'MEDIUM' | 'HARD';
export type CodenamesEffectiveDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface CodenamesBoardTileView {
  index: number;
  word: string;
  revealed: boolean;
  color?: CodenamesCardColor;
  selectedByIds: string[];
}

export interface CodenamesClueLogEntry {
  team: CodenamesTeam;
  word: string;
  number: number;
  authorName: string;
}

export interface CodenamesClientState {
  gameId: 'codenames';
  phase: 'setup' | 'clue' | 'guess' | 'round_result';
  boardSize: CodenamesBoardSize;
  difficultySetting: CodenamesDifficultySetting;
  effectiveDifficulty: CodenamesEffectiveDifficulty;
  codenamesMatchesPlayed: number;
  timerEnabled: boolean;
  turnDurationSeconds: number;
  timerPaused: boolean;
  pausedRemainingSeconds?: number;
  timeoutStampLabel?: string;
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
  neutralRemaining: number;
  activeClue?: { word: string; number: number; authorName: string };
  clueHistory?: CodenamesClueLogEntry[];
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

export interface HerdClusterView {
  clusterId: string;
  canonicalText: string;
  members: Array<{
    playerId: string;
    playerName: string;
    avatar: string;
    rawText: string;
  }>;
  count: number;
  isTopGroup: boolean;
}

export interface HerdMentalityClientState {
  gameId: 'herd_mentality';
  phase: 'answer' | 'cluster_review' | 'round_result';
  prompt: string;
  category: string;
  myAnswer?: string;
  clusters?: HerdClusterView[];
  roundResult?: {
    maxClusterSize: number;
    awardedPointsEach: number;
    isTieTop: boolean;
    clusters: HerdClusterView[];
    pointsEarned: Record<string, number>;
  };
}

export interface MindReaderClientState {
  gameId: 'mind_reader';
  phase: 'star_pick' | 'guess' | 'reveal';
  starId: string;
  starName: string;
  starAvatar: string;
  isStar: boolean;
  prompt: string;
  options: [string, string, string, string];
  myPickIndex?: number;
  roundResult?: {
    starPickIndex: number;
    starPickText: string;
    starPoints: number;
    guesses: Array<{
      playerId: string;
      playerName: string;
      avatar: string;
      pickIndex: number;
      correct: boolean;
      points: number;
    }>;
  };
}

export interface CategoriesReviewCellView {
  text: string;
  validLetter: boolean;
  shared: boolean;
  vetoed: boolean;
  points: number;
  rejectionReason?: string;
}

export interface CategoriesStopClientState {
  gameId: 'categories_stop';
  phase: 'setup' | 'play' | 'review' | 'round_result';
  letter: string;
  availableCategories: Array<{ id: string; label: string }>;
  selectedCategoryIds: string[];
  categories: Array<{ id: string; label: string; placeholder: string }>;
  myDraft: Record<string, string>;
  stoppedById?: string;
  stoppedByName?: string;
  reviewRows?: Array<{
    playerId: string;
    playerName: string;
    avatar: string;
    cells: Record<string, CategoriesReviewCellView>;
    roundTotal: number;
  }>;
  roundResult?: {
    letter: string;
    stoppedByName?: string;
    standings: Array<{
      playerId: string;
      playerName: string;
      avatar: string;
      points: number;
    }>;
  };
}

export type ChessClockTeam = 'gold' | 'purple';

export interface ChessClockClientState {
  gameId: 'chess_clock';
  phase: 'setup' | 'duel' | 'round_result';
  teams: Record<string, ChessClockTeam>;
  myTeam: ChessClockTeam;
  activeTeam: ChessClockTeam;
  activeSpeakerId: string;
  activeSpeakerName: string;
  isActiveSpeaker: boolean;
  prompt: string;
  clocksMs: Record<ChessClockTeam, number>;
  turnStartedAt: number;
  lastPasserTeam?: ChessClockTeam;
  rejectCooldownUntil: number;
  passCount: number;
  lastActionNotice?: string;
  roundResult?: {
    winnerTeam: ChessClockTeam;
    loserTeam: ChessClockTeam;
    finalClocksMs: Record<ChessClockTeam, number>;
    pointsEarned: Record<string, number>;
  };
}

export type PoisonHoneyTeam = 'honey' | 'wasp';

export interface PoisonHoneyClientState {
  gameId: 'poison_honey';
  phase: 'setup' | 'plant' | 'taste' | 'turn_result' | 'round_result';
  teams: Record<string, PoisonHoneyTeam>;
  myTeam: PoisonHoneyTeam;
  teamScores: Record<PoisonHoneyTeam, number>;
  placingTeam: PoisonHoneyTeam;
  tastingTeam: PoisonHoneyTeam;
  isPlacingTeam: boolean;
  isTastingTeam: boolean;
  prompt: string;
  category: string;
  poisonCountRequired: number;
  cards: Array<{
    index: number;
    text: string;
    revealed: boolean;
    isPoison?: boolean;
    selectedPoison?: boolean;
  }>;
  bankedTurnPoints: number;
  eatenSafeCount: number;
  totalSafeCount: number;
  hitPoison: boolean;
  lastActionNotice?: string;
  turnSummary?: {
    placingTeam: PoisonHoneyTeam;
    tastingTeam: PoisonHoneyTeam;
    hitPoison: boolean;
    tastingPointsEarned: number;
    placingPointsEarned: number;
  };
  roundResult?: {
    teamScores: Record<PoisonHoneyTeam, number>;
    winnerTeam: PoisonHoneyTeam | 'tie';
  };
}

export type SafeCrackTeam = 'red' | 'blue';

export interface SafeCrackClueView {
  id: string;
  text: string;
  redistributedFromName?: string;
}

export interface SafeCrackAttemptView {
  code: string;
  bulls: number;
  cows: number;
  byName: string;
}

export interface SafeCrackClientState {
  gameId: 'safe_crack';
  phase: 'setup' | 'race' | 'round_result';
  teams: Record<string, SafeCrackTeam>;
  myTeam: SafeCrackTeam;
  myClues: SafeCrackClueView[];
  redAttempts: SafeCrackAttemptView[];
  blueAttempts: SafeCrackAttemptView[];
  redCracked: boolean;
  blueCracked: boolean;
  turnNotice?: string;
  roundResult?: {
    winnerTeam: SafeCrackTeam | 'none';
    secretCode: string;
    redAttemptsCount: number;
    blueAttemptsCount: number;
    pointsEarned: Record<string, number>;
  };
}

export type ActiveGameClientState =
  | PhotographerClientState
  | NoseyClientState
  | ConvincingLieClientState
  | FrequencyClientState
  | CrimeSceneClientState
  | AlHadhbCourtClientState
  | TabooClientState
  | TimeBombClientState
  | CodenamesClientState
  | HerdMentalityClientState
  | MindReaderClientState
  | CategoriesStopClientState
  | ChessClockClientState
  | PoisonHoneyClientState
  | SafeCrackClientState;

import type { LobbyDuelState } from './soloTypes';

export interface RoomClientSnapshot {
  roomCode: string;
  hostId: string;
  myPlayerId: string;
  status: RoomStatus;
  selectedGameId: GameId | null;
  photographerMode: PhotographerMode;
  totalRounds: number | null;
  roundConfigMode?: 'AUTO' | 'CUSTOM' | 'UNLIMITED';
  currentRound: number;
  phaseEndsAt: number | null;
  phaseTotalSeconds: number;
  timerPaused?: boolean;
  pausedRemainingSeconds?: number;
  players: PlayerPublic[];
  readyPlayerIds?: string[];
  selectedGameCategories?: string[];
  gameState: ActiveGameClientState | null;
  activeDuel?: LobbyDuelState | null;
  submissionProgress?: { submitted: number; total: number } | null;
  hideSubmissionProgress?: boolean;
  allDoneFlash?: boolean;
  awayEligibleWaiting?: AwayEligiblePlayer[];
  pendingSeatReclaims?: PendingSeatReclaim[];
  bottleneckActions?: BottleneckRecoveryAction[];
  sessionCupEnabled?: boolean;
  sessionCupGamesPlayed?: number;
  sessionCupTotals?: Record<string, number>;
  sessionCupAwards?: SessionCupAward[];
  systemNotice?: string | null;
  lastError?: string;
}
