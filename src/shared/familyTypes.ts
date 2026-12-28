export type FamilyGameId =
  | 'charades'
  | 'pictionary'
  | 'seen_jeem'
  | 'muhaibis'
  | 'emoji_decode'
  | 'snakes_ladders'
  | 'would_you_rather'
  | 'chain_story'
  | 'connect_four'
  | 'memory_match'
  | 'dots_boxes'
  | 'battleship';

export type FamilyGameGroup = 'family' | 'solo_1v1';

export interface FamilyGameMeta {
  id: FamilyGameId;
  name: string;
  shortTagline: string;
  description: string;
  categoryGroup: FamilyGameGroup;
  minPlayers: number;
  maxPlayers: number;
  durationMinutes: string;
  playersBadge: string;
  modeBadge: string;
  emoji: string;
  accentHex: string;
  rulesSteps: string[];
  badge?: string;
}

export const FAMILY_GAMES_META: Record<FamilyGameId, FamilyGameMeta> = {
  charades: {
    id: 'charades',
    name: 'بدون كلام',
    shortTagline: 'تمثيل صامت يولّع ضحك العائلة',
    description:
      'قسّموا المجلس فريقين، ومثّل الكلمة بالإشارات والحركات فقط بدون ولا كلمة ولا صوت! أكثر من ٢٠٠ بطاقة من الأفلام والمسلسلات والأكلات والأفعال والمهن.',
    categoryGroup: 'family',
    minPlayers: 4,
    maxPlayers: 20,
    durationMinutes: '٥–١٥ دقيقة',
    playersBadge: '٤–٢٠ لاعب',
    modeBadge: 'تمثيل صامت · بدون إنترنت',
    emoji: '🎭',
    accentHex: '#F59E0B',
    badge: 'جديد',
    rulesSteps: [
      'قسّموا الحضور لفريقين واختروا الفئة ومدة الدور.',
      'الممثّل يرى الكلمة ويمثلها بالحركات فقط بدون كلام أو أصوات.',
      'إذا خمّن فريقه اضغط «صح»، وإذا صعبت اضغط «تخطي».'
    ]
  },
  pictionary: {
    id: 'pictionary',
    name: 'ارسم وخمّن',
    shortTagline: 'لوحة رسم حية بإصبعك مع ألوان ومؤقت',
    description:
      'ارسم الكلمة بإصبعك على لوحة OLED أنيقة بألوان وأحجام فرشاة متعددة، وخلّ فريقك يخمن قبل انتهاء الوقت بدون أي حروف أو أرقام! أكثر من ١٨٠ بطاقة جاهزة للرسم.',
    categoryGroup: 'family',
    minPlayers: 2,
    maxPlayers: 20,
    durationMinutes: '٥–١٥ دقيقة',
    playersBadge: '٢–٢٠ لاعب',
    modeBadge: 'لوحة رسم · فريقين',
    emoji: '🎨',
    accentHex: '#EC4899',
    badge: 'جديد',
    rulesSteps: [
      'شوف الكلمة سرّاً ثم اضغط «ابدأ الرسم» ليشتغل المؤقت وتظهر اللوحة.',
      'ارسم الكلمة فقط بدون كتابة أي حروف أو أرقام أو رموز.',
      'إذا خمّنها فريقك اضغط «صح!» واكسب نقطة للفريق قبل يخلص الوقت.'
    ]
  },
  seen_jeem: {
    id: 'seen_jeem',
    name: 'سين جيم — لوحة الفئات',
    shortTagline: 'لوحة المسابقات العائلية: ٢–٦ فرق، ٢٤ فئة و٢٨٨ سؤالاً',
    description:
      'النسخة المطوّرة من لوحة المجلس الأشهر! العب من ٢ إلى ٦ فرق بأسماء مخصّصة، اختر لوحة ٦×٣ سريعة أو ٦×٦ كاملة، مع ٨ فئات مخصّصة للأطفال والصغار وميزة «ليلة الصغار» بضغطة واحدة، و٦ مزايا استراتيجية يختار كل فريق ميزتين منها، وسجل نقاط كامل بالتراجع وتصحيح الأخطاء.',
    categoryGroup: 'family',
    minPlayers: 2,
    maxPlayers: 24,
    durationMinutes: '١٠–٣٠ دقيقة',
    playersBadge: '٢–٦ فرق',
    modeBadge: '٢٤ فئة · ٢٨٨ سؤال · مزايا',
    emoji: '📺',
    accentHex: '#38BDF8',
    badge: 'مطوّر',
    rulesSteps: [
      'أضف من ٢ إلى ٦ فرق بأسمائكم، واختر لكل فريق ميزتين من ٦ مزايا (دبل، تلميح، تغيير، +٣٠ث، درع، تجميد).',
      'اختر لوحة ٦×٣ (١٨ سؤال) أو ٦×٦ (٣٦ سؤال) وحدد ٦ فئات أو اضغط «ليلة الصغار» أو «سهرة العائلة».',
      'بعد كشف الإجابة حدد الفريق الفائز أو بلا نقاط، ويمكنك التراجع أو تعديل نقاط أي فريق أو سؤال بأي وقت.'
    ]
  },
  muhaibis: {
    id: 'muhaibis',
    name: 'المحيبس',
    shortTagline: 'خاتم المجلس التراثي بين الأيادي',
    description:
      'إرث السهرات الخليجية بأسلوب رقمي أنيق! خبّي الخاتم الذهبي تحت واحدة من الأيادي المغلقة، وخل الخصم يشكّ ويضرب «طاق» قبل يقول «جيبها»!',
    categoryGroup: 'family',
    minPlayers: 2,
    maxPlayers: 16,
    durationMinutes: '٥–١٥ دقيقة',
    playersBadge: 'فريقين',
    modeBadge: 'تراث خليجي · تشويق',
    emoji: '💍',
    accentHex: '#D4A359',
    badge: 'جديد',
    rulesSteps: [
      'الفريق الأول يخفي الخاتم تحت يد واحدة بسرّية ثم يغطّي الأيادي.',
      'الفريق الثاني يطلق «طاق» على الأيادي الفارغة لكشفها ورفع الحماس.',
      'إن أصاب «جيبها» كسب نقطة، وإن ضرب الخاتم بالغلط خسر الدور!'
    ]
  },
  emoji_decode: {
    id: 'emoji_decode',
    name: 'فك الإيموجي',
    shortTagline: 'شفرة الإيموجي للأكلات والأمثال والأفلام',
    description:
      'لعبة تجمع الجدّ والأحفاد على شاشة واحدة! خمّن المثل أو الأكلة السعودية أو الفيلم أو المعلم من تسلسل الإيموجي مع تلميحات ونظام نقاط فردي أو فريقين.',
    categoryGroup: 'family',
    minPlayers: 1,
    maxPlayers: 16,
    durationMinutes: '٥–١٥ دقيقة',
    playersBadge: '١–١٦ لاعب',
    modeBadge: 'شفرة بصرية · ١٦٠+ لغز',
    emoji: '😀',
    accentHex: '#10B981',
    badge: 'جديد',
    rulesSteps: [
      'اقرأ تسلسل الإيموجي وفكّ المعنى المقصود وراء الرموز.',
      'يمكنك طلب تلميح أو كتابة الجواب أو كشف الإجابة مباشرة.',
      'اختر اللعب الفردي أو التنافس بين فريقين بمجموع نقاط محفوظ.'
    ]
  },
  snakes_ladders: {
    id: 'snakes_ladders',
    name: 'السلم والثعبان',
    shortTagline: 'لوحة ١٠٠ خانة كلاسيكية مع نرد متحرك لـ ٤ لاعبين',
    description:
      'ذكريات الطفولة في كل بيت سعودي! العب من ١ إلى ٤ لاعبين على نفس الجوال بلوحة ١٠٠ خانة فاخرة مع سلالم صعود وثعابين هبوط ومؤثرات حركة ممتعة.',
    categoryGroup: 'family',
    minPlayers: 1,
    maxPlayers: 4,
    durationMinutes: '٨–١٥ دقيقة',
    playersBadge: '١–٤ لاعبين',
    modeBadge: 'لعبة لوح · نرد متحرك',
    emoji: '🎲',
    accentHex: '#22C55E',
    badge: 'جديد',
    rulesSteps: [
      'اختر عدد اللاعبين (١ إلى ٤) وأسماءهم أو العب ضد الكمبيوتر.',
      'اضغط «ارمِ النرد» في دورك ليتقدم حجرُك تلقائياً على اللوحة.',
      'اصعد من أسفل السلم وتجنّب رأس الثعبان — أول من يصل للخانة ١٠٠ يفوز!'
    ]
  },
  would_you_rather: {
    id: 'would_you_rather',
    name: 'لو خيروك؟',
    shortTagline: 'مواقف وخيارات سعودية تفجّر النقاش والضحك',
    description:
      'أكثر من ١٠٠ موقف عائلي طريف وذكي بدون نقاط ضاغطة! اختاروا بين خيارين محيّرين وسجّلوا تصويت المجلس المباشر مع سؤال «الشرط الإضافي» لإشعال النقاش.',
    categoryGroup: 'family',
    minPlayers: 2,
    maxPlayers: 20,
    durationMinutes: '٥–٢٠ دقيقة',
    playersBadge: '٢–٢٠ لاعب',
    modeBadge: 'نقاش وضحك · ١٠٠ موقف',
    emoji: '🤷',
    accentHex: '#A855F7',
    badge: 'جديد',
    rulesSteps: [
      'اختر الفئة (عائلية، أكل وسفر، مواقف طريفة، أو الكل).',
      'اقرأوا الخيارين بصوت عالٍ وصوّتوا للخيار اللي يفضّله كل شخص.',
      'افتح «الشرط الإضافي» لتعقيد القرار وزيادة الضحك بالمجلس!'
    ]
  },
  chain_story: {
    id: 'chain_story',
    name: 'قصتنا الجماعية',
    shortTagline: 'تأليف قصة عشوائية مع إخفاء السطور السابقة',
    description:
      'لعبة إبداع وضحك عائلية لا تُنسى! يكتب كل لاعب جملة واحدة فقط ولا يرى إلا آخر سطر كتبه اللي قبله — وعند النهاية تنكشف القصة كاملة من البداية للضحك المتواصل!',
    categoryGroup: 'family',
    minPlayers: 2,
    maxPlayers: 12,
    durationMinutes: '٥–١٢ دقيقة',
    playersBadge: '٢–١٢ لاعب',
    modeBadge: 'تمرير الجوال · تأليف مرح',
    emoji: '📖',
    accentHex: '#F97316',
    badge: 'جديد',
    rulesSteps: [
      'حددوا عدد الجولات واختروا جملة البداية أو اكتبوا بداية من عندكم.',
      'كل لاعب يقرأ السطر الأخير فقط ويكتب تكملته ثم يمرّر الجوال.',
      'عند الانتهاء اكشفوا القصة كاملة سطراً بسطر وشاركوها مع العائلة!'
    ]
  },
  connect_four: {
    id: 'connect_four',
    name: 'أربع في صف',
    shortTagline: 'استراتيجية الكلاسيك ضد خويك أو الذكاء الاصطناعي',
    description:
      'لوحة ٧×٦ بتفاعل لمسي ناعم وسقوط فيزيائي للأقراص! العب ضد شخص معك على نفس الجوال أو تحدَّ الذكاء الاصطناعي بـ ٣ مستويات (سهل، متوسط، صعب).',
    categoryGroup: 'solo_1v1',
    minPlayers: 1,
    maxPlayers: 2,
    durationMinutes: '٣–٨ دقائق',
    playersBadge: '١–٢ لاعب',
    modeBadge: 'استراتيجية · ضد AI أو ٢',
    emoji: '🔴',
    accentHex: '#EF4444',
    badge: 'جديد',
    rulesSteps: [
      'اختر اللعب ضد صديق على نفس الجهاز أو ضد الكمبيوتر.',
      'اضغط على أي عمود لإسقاط قرصك في أدنى خانة فارغة.',
      'أول من يصنع ٤ أقراص متتالية أفقياً أو عمودياً أو قطرياً يفوز!'
    ]
  },
  memory_match: {
    id: 'memory_match',
    name: 'تطابق البطاقات',
    shortTagline: 'اقلب الأزواج وتذكر أماكنها بأربع ثيمات سعودية',
    description:
      'لعبة أزواج محبوبة لجميع الأعمار! اختر المقاس (٤×٤، ٥×٤، ٦×٤) وثيم البطاقات (أكلات سعودية، معالم المملكة، حيوانات، إيموجي مرح) والعب فردي أو لاعبين.',
    categoryGroup: 'solo_1v1',
    minPlayers: 1,
    maxPlayers: 2,
    durationMinutes: '٢–٨ دقائق',
    playersBadge: '١–٢ لاعب',
    modeBadge: 'تطابق أزواج · فردي أو ٢',
    emoji: '🃏',
    accentHex: '#06B6D4',
    badge: 'جديد',
    rulesSteps: [
      'اقلب بطاقتين في كل دور وابحث عن الأزواج المتطابقة.',
      'إذا تطابقت البطاقتان تكسب نقطة ويستمر دورك!',
      'في الوضع الثنائي يتناوب اللاعبان حتى كشف كل الأزواج.'
    ]
  },
  dots_boxes: {
    id: 'dots_boxes',
    name: 'نقاط ومربعات',
    shortTagline: 'لعبة الدفتر الكلاسيكية — اقفل المربعات واكسب دوراً إضافياً',
    description:
      'نوستالجيا مدارسنا ودفاترنا بأناقة عصرية! ارسم الخطوط بين النقاط لإغلاق أكبر عدد من المربعات، وكل مربع تقفله يمنحك دوراً إضافياً متتالياً ضد خويك أو الكمبيوتر.',
    categoryGroup: 'solo_1v1',
    minPlayers: 1,
    maxPlayers: 2,
    durationMinutes: '٣–٨ دقائق',
    playersBadge: '١–٢ لاعب',
    modeBadge: 'تخطيط · ضد AI أو ٢',
    emoji: '⬜',
    accentHex: '#3B82F6',
    badge: 'جديد',
    rulesSteps: [
      'اختر حجم الشبكة (٣×٣ أو ٤×٤ مربعات) ووضع اللعب.',
      'اضغط على أي خط فاصل بين نقطتين لترسمه بلونك.',
      'عندما تغلق الضلع الرابع لأي مربع يُحسب لك وتأخذ لعباً إضافياً!'
    ]
  },
  battleship: {
    id: 'battleship',
    name: 'معركة الخليج',
    shortTagline: 'أسطول بحري مخفي ٧×٧ — اكشف السفن وأغرقها قبل خصمك',
    description:
      'معركة بحرية استراتيجية مشوّقة! رتّب أسطولك (حاملة، مدمرة، غواصة، قارب) وأطلق قذائفك على شبكة خصمك المخفية ضد ذكاء اصطناعي صيّاد أو لاعبين مع ستارة خصوصية.',
    categoryGroup: 'solo_1v1',
    minPlayers: 1,
    maxPlayers: 2,
    durationMinutes: '٥–١٢ دقيقة',
    playersBadge: '١–٢ لاعب',
    modeBadge: 'معركة بحرية · ضد AI أو ٢',
    emoji: '🚢',
    accentHex: '#0EA5E9',
    badge: 'جديد',
    rulesSteps: [
      'يتوزع أسطولك من ٤ سفن عشوائياً أو يمكنك إعادة الترتيب قبل البدء.',
      'اضغط على أي خانة في شبكة الخصم لإطلاق ضربة (إصابة أو ماء).',
      'الإصابة تعطيك رمية إضافية — وأول من يُغرق جميع سفن الخصم يفوز!'
    ]
  }
};

export const FAMILY_GAME_IDS = Object.keys(FAMILY_GAMES_META) as FamilyGameId[];
export const FAMILY_CATEGORY_GAME_IDS = FAMILY_GAME_IDS.filter(
  (id) => FAMILY_GAMES_META[id].categoryGroup === 'family'
);
export const SOLO_EXTRA_GAME_IDS = FAMILY_GAME_IDS.filter(
  (id) => FAMILY_GAMES_META[id].categoryGroup === 'solo_1v1'
);
