import { SEEN_JEEM_KIDS_CATEGORIES } from './seenJeemKidsData.ts';

export type SeenJeemPoints = 200 | 400 | 600;
export type SeenJeemGroup = 'kids' | 'saudi' | 'faith_history' | 'science_tech' | 'fun_sports';
export type SeenJeemAudience = 'kids' | 'family';
export type SeenJeemPerkId = 'double' | 'hint' | 'swap' | 'extra_time' | 'shield' | 'freeze';

export interface SeenJeemQuestion {
  id: string;
  points: SeenJeemPoints;
  question: string;
  answer: string;
  hint: string;
}

export interface SeenJeemCategory {
  id: string;
  title: string;
  emoji: string;
  group: SeenJeemGroup;
  audience: SeenJeemAudience;
  questions: SeenJeemQuestion[];
}

export interface SeenJeemPerkDef {
  id: SeenJeemPerkId;
  name: string;
  shortLabel: string;
  emoji: string;
  description: string;
  timing: 'before' | 'during';
  accentClass: string;
}

export interface SeenJeemGroupDef {
  id: SeenJeemGroup | 'all';
  label: string;
  emoji: string;
}

export interface SeenJeemTeamPalette {
  key: string;
  label: string;
  hex: string;
  softBg: string;
  border: string;
  text: string;
  solidBg: string;
  defaultIcon: string;
  defaultName: string;
}

export const SEEN_JEEM_GROUPS: SeenJeemGroupDef[] = [
  { id: 'all', label: 'الكل', emoji: '✨' },
  { id: 'kids', label: 'أطفال وصغار', emoji: '🧸' },
  { id: 'saudi', label: 'السعودية والخليج', emoji: '🇸🇦' },
  { id: 'faith_history', label: 'دين وتاريخ', emoji: '🕌' },
  { id: 'science_tech', label: 'علوم وتقنية', emoji: '🚀' },
  { id: 'fun_sports', label: 'ترفيه ورياضة', emoji: '⚽' }
];

export const SEEN_JEEM_PERKS: SeenJeemPerkDef[] = [
  {
    id: 'double',
    name: 'دبل النقاط ×٢',
    shortLabel: '×٢',
    emoji: '⚡',
    description: 'يضاعف قيمة السؤال المختار قبل فتحه.',
    timing: 'before',
    accentClass: 'border-[#E9C686]/55 bg-[#E9C686]/12 text-[#E9C686]'
  },
  {
    id: 'hint',
    name: 'تلميح ذكي',
    shortLabel: 'تلميح',
    emoji: '💡',
    description: 'يكشف تلميحاً مختصراً يساعد على الوصول للإجابة.',
    timing: 'during',
    accentClass: 'border-amber-400/50 bg-amber-400/12 text-amber-300'
  },
  {
    id: 'swap',
    name: 'تغيير السؤال',
    shortLabel: 'بديل',
    emoji: '🔄',
    description: 'يستبدل السؤال بآخر جديد من نفس الفئة والمستوى.',
    timing: 'during',
    accentClass: 'border-sky-400/50 bg-sky-400/12 text-sky-300'
  },
  {
    id: 'extra_time',
    name: 'اتصال بصديق +٣٠ث',
    shortLabel: '+٣٠ث',
    emoji: '📞',
    description: 'يضيف ٣٠ ثانية إضافية للمشاورة والبحث معاً.',
    timing: 'during',
    accentClass: 'border-emerald-400/50 bg-emerald-400/12 text-emerald-300'
  },
  {
    id: 'shield',
    name: 'الدرع (منع السرقة)',
    shortLabel: 'درع',
    emoji: '🛡️',
    description: 'يحمي السؤال من سرقة النقاط بواسطة الفرق الأخرى.',
    timing: 'before',
    accentClass: 'border-violet-400/50 bg-violet-400/12 text-violet-300'
  },
  {
    id: 'freeze',
    name: 'تجميد فريق منافس',
    shortLabel: 'تجميد',
    emoji: '❄️',
    description: 'يمنع فريقاً واحداً تختاره من الإجابة على هذا السؤال.',
    timing: 'during',
    accentClass: 'border-cyan-400/50 bg-cyan-400/12 text-cyan-300'
  }
];

export const SEEN_JEEM_PERK_MAP: Record<SeenJeemPerkId, SeenJeemPerkDef> = SEEN_JEEM_PERKS.reduce(
  (acc, perk) => {
    acc[perk.id] = perk;
    return acc;
  },
  {} as Record<SeenJeemPerkId, SeenJeemPerkDef>
);

export const SEEN_JEEM_TEAM_PALETTES: SeenJeemTeamPalette[] = [
  {
    key: 'gold',
    label: 'ذهبي',
    hex: '#E9C686',
    softBg: 'bg-[#D4A359]/12',
    border: 'border-[#D4A359]/60',
    text: 'text-[#E9C686]',
    solidBg: 'bg-[#E9C686] text-[#07080B]',
    defaultIcon: '🦁',
    defaultName: 'فريق الصقور'
  },
  {
    key: 'sky',
    label: 'سماوي',
    hex: '#38BDF8',
    softBg: 'bg-[#38BDF8]/12',
    border: 'border-[#38BDF8]/60',
    text: 'text-[#38BDF8]',
    solidBg: 'bg-[#38BDF8] text-[#07080B]',
    defaultIcon: '🦅',
    defaultName: 'فريق الموج'
  },
  {
    key: 'emerald',
    label: 'زمردي',
    hex: '#34D399',
    softBg: 'bg-emerald-500/12',
    border: 'border-emerald-400/60',
    text: 'text-emerald-300',
    solidBg: 'bg-emerald-400 text-[#07080B]',
    defaultIcon: '🌴',
    defaultName: 'فريق النخيل'
  },
  {
    key: 'rose',
    label: 'عنّابي',
    hex: '#FB7185',
    softBg: 'bg-rose-500/12',
    border: 'border-rose-400/60',
    text: 'text-rose-300',
    solidBg: 'bg-rose-400 text-[#07080B]',
    defaultIcon: '🔥',
    defaultName: 'فريق العزم'
  },
  {
    key: 'violet',
    label: 'بنفسجي',
    hex: '#A78BFA',
    softBg: 'bg-violet-500/12',
    border: 'border-violet-400/60',
    text: 'text-violet-300',
    solidBg: 'bg-violet-400 text-[#07080B]',
    defaultIcon: '⭐',
    defaultName: 'فريق النجوم'
  },
  {
    key: 'orange',
    label: 'كهرماني',
    hex: '#FB923C',
    softBg: 'bg-orange-500/12',
    border: 'border-orange-400/60',
    text: 'text-orange-300',
    solidBg: 'bg-orange-400 text-[#07080B]',
    defaultIcon: '🐪',
    defaultName: 'فريق الصحراء'
  }
];

export const SEEN_JEEM_FAMILY_CATEGORIES: SeenJeemCategory[] = [
  {
    id: 'saudi',
    title: 'المملكة والسعودية',
    emoji: '🇸🇦',
    group: 'saudi',
    audience: 'family',
    questions: [
      { id: 'sj_sa_1', points: 200, question: 'ما هي عاصمة المملكة العربية السعودية؟', answer: 'الرياض', hint: 'تقع في قلب نجد' },
      { id: 'sj_sa_2', points: 200, question: 'أي مدينة سعودية تُلقّب بعروس البحر الأحمر؟', answer: 'جدة', hint: 'بوابة الحرمين البحرية' },
      { id: 'sj_sa_3', points: 200, question: 'ما هو اليوم الوطني للمملكة العربية السعودية بالتاريخ الميلادي؟', answer: '٢٣ سبتمبر', hint: 'في أواخر شهر سبتمبر من كل عام' },
      { id: 'sj_sa_4', points: 200, question: 'ما هي المدينة التي تقع فيها الكعبة المشرفة؟', answer: 'مكة المكرمة', hint: 'قبلة المسلمين في صلاتهم' },
      { id: 'sj_sa_5', points: 400, question: 'في أي منطقة إدارية تقع مدينة العُلا الأثرية؟', answer: 'المدينة المنورة', hint: 'شمال غرب المملكة' },
      { id: 'sj_sa_6', points: 400, question: 'ما هي أعلى قمة جبلية في المملكة العربية السعودية؟', answer: 'جبل السودة', hint: 'يقع قرب مدينة أبها في عسير' },
      { id: 'sj_sa_7', points: 400, question: 'في أي تاريخ ميلادي يُحتفل بيوم التأسيس السعودي سنوياً؟', answer: '٢٢ فبراير', hint: 'في النصف الثاني من شهر فبراير' },
      { id: 'sj_sa_8', points: 400, question: 'ما اسم أكبر صحراء رملية متصلة في العالم وتمتد جنوب المملكة؟', answer: 'الربع الخالي', hint: 'تشغل ثلث شبه الجزيرة العربية' },
      { id: 'sj_sa_9', points: 600, question: 'ما الاسم التاريخي للحي المدرج باليونسكو في الدرعية؟', answer: 'حي الطريف', hint: 'عاصمة الدولة السعودية الأولى' },
      { id: 'sj_sa_10', points: 600, question: 'كم عدد المناطق الإدارية في المملكة العربية السعودية؟', answer: '١٣ منطقة إدارية', hint: 'بين ١١ و١٥ منطقة' },
      { id: 'sj_sa_11', points: 600, question: 'ما اسم الواحة الزراعية الشهيرة في الشرقية المدرجة باليونسكو؟', answer: 'واحة الأحساء', hint: 'تشتهر بكثرة النخيل وتمور الخلاص' },
      { id: 'sj_sa_12', points: 600, question: 'في أي مدينة سعودية تقع جزيرة المرجان وكورنيش الواجهة البحرية؟', answer: 'الدمام', hint: 'عاصمة المنطقة الشرقية' }
    ]
  },
  {
    id: 'gulf',
    title: 'الخليج العربي',
    emoji: '🌊',
    group: 'saudi',
    audience: 'family',
    questions: [
      { id: 'sj_gf_1', points: 200, question: 'ما هي عاصمة دولة الكويت؟', answer: 'مدينة الكويت', hint: 'نفس اسم الدولة' },
      { id: 'sj_gf_2', points: 200, question: 'في أي دولة خليجية يقع برج خليفة؟', answer: 'الإمارات (دبي)', hint: 'أطول برج في العالم' },
      { id: 'sj_gf_3', points: 200, question: 'ما هي عاصمة سلطنة عُمان؟', answer: 'مسقط', hint: 'تطل على خليج عُمان' },
      { id: 'sj_gf_4', points: 200, question: 'ما اسم الجسر الذي يربط السعودية بمملكة البحرين؟', answer: 'جسر الملك فهد', hint: 'افتُتح عام ١٩٨٦' },
      { id: 'sj_gf_5', points: 400, question: 'كم عدد دول مجلس التعاون لدول الخليج العربية؟', answer: '٦ دول', hint: 'السعودية والكويت وقطر والبحرين والإمارات وعُمان' },
      { id: 'sj_gf_6', points: 400, question: 'ما هي عاصمة مملكة البحرين؟', answer: 'المنامة', hint: 'مدينة نابضة بالخليج' },
      { id: 'sj_gf_7', points: 400, question: 'ما هي العملة الرسمية لدولة قطر؟', answer: 'الريال القطري', hint: 'تشبه تسمية العملة السعودية' },
      { id: 'sj_gf_8', points: 400, question: 'ما هي أشهر حرفة بحرية عاش عليها أهل الخليج قديماً قبل النفط؟', answer: 'الغوص بحثاً عن اللؤلؤ', hint: 'كان النهّام يغني على السفينة' },
      { id: 'sj_gf_9', points: 600, question: 'ما الاسم الذي أُطلق على قائد الغواصين على متن سفينة الغوص الخليجية؟', answer: 'النوخذة', hint: 'كلمة تراثية شهيرة بالخليج' },
      { id: 'sj_gf_10', points: 600, question: 'في أي عام ميلادي تأسس مجلس التعاون لدول الخليج العربية؟', answer: '١٩٨١ م', hint: 'في بداية الثمانينات بأبوظبي' },
      { id: 'sj_gf_11', points: 600, question: 'ما هي أعلى قمة جبلية في سلطنة عُمان؟', answer: 'جبل شمس', hint: 'اسمه مرتبط بنجم النهار' },
      { id: 'sj_gf_12', points: 600, question: 'ما اسم المنطقة الحرة الشهيرة بالمنطقة الصناعية والميناء في دبي؟', answer: 'جبل علي', hint: 'أكبر ميناء من صنع الإنسان بالشرق الأوسط' }
    ]
  },
  {
    id: 'heritage',
    title: 'تراث وأولين',
    emoji: '🏺',
    group: 'saudi',
    audience: 'family',
    questions: [
      { id: 'sj_ht_1', points: 200, question: 'ما اسم العباءة الصوفية التقليدية للرجال في المناسبات الرسمية؟', answer: 'البشت (المشلح)', hint: 'يُطرز بالزري الذهبي' },
      { id: 'sj_ht_2', points: 200, question: 'ما اسم الإناء النحاسي المستخدم لتقديم القهوة السعودية؟', answer: 'الدلّة', hint: 'تُمسك باليد اليسرى عند الصب' },
      { id: 'sj_ht_3', points: 200, question: 'ماذا نسمّي الجمل الصغير عند ولادته؟', answer: 'حُوار', hint: 'من الأسماء العربية الأصيلة للإبل' },
      { id: 'sj_ht_4', points: 200, question: 'ما اسم الجلسة الشعبية المفروشة في بيوت الأولين لاستقبال الضيوف؟', answer: 'المجلس (الديوانية)', hint: 'تُدار فيها القهوة والسوالف' },
      { id: 'sj_ht_5', points: 400, question: 'ما اسم الرقصة التراثية السعودية بالسيوف والطبول المدرجة باليونسكو؟', answer: 'العرضة السعودية', hint: 'تُؤدى في الأعياد والمناسبات الوطنية' },
      { id: 'sj_ht_6', points: 400, question: 'ما اسم الفتحة الصغيرة أو الفنجان الذي تُقدّم فيه القهوة السعودية؟', answer: 'الفنجال', hint: 'من عادات الصب ألا يُملأ بالكامل' },
      { id: 'sj_ht_7', points: 400, question: 'ما اسم قطعة القماش المربعة البيضاء أو الحمراء التي تُلبس على الرأس؟', answer: 'الشماغ أو الغترة', hint: 'يُثبّت بالعقال' },
      { id: 'sj_ht_8', points: 400, question: 'ما اسم الأداة القديمة التي يُستخدم فيها حجر لطحن القمح والبهارات؟', answer: 'الرحى', hint: 'قرصان حجريان فوق بعض' },
      { id: 'sj_ht_9', points: 600, question: 'ما اسم الأداة التي تُدق فيها القهوة والهيل قديماً بإيقاع معروف؟', answer: 'النجر (المهباش)', hint: 'صوته كان يدل على الكرم والترحيب' },
      { id: 'sj_ht_10', points: 600, question: 'ما هي أول عملة معدنية سعودية موحّدة صدرت في عهد الملك عبدالعزيز؟', answer: 'الريال العربي السعودي الفضي', hint: 'سُكّت من معدن ثمين أبيض' },
      { id: 'sj_ht_11', points: 600, question: 'ما الاسم التراثي لنافورة الهواء الطينية التي تبرد البيوت القديمة؟', answer: 'الملقف (البادجير)', hint: 'يُشبه المدخنة على سطح البيت' },
      { id: 'sj_ht_12', points: 600, question: 'ما اسم القربة الجلدية القديمة التي كان يُحفظ فيها الماء بارداً؟', answer: 'القربة (أو السقاء)', hint: 'تُصنع من الجلد الطبيعي' }
    ]
  },
  {
    id: 'food',
    title: 'أكلات ومطابخ',
    emoji: '🍽️',
    group: 'saudi',
    audience: 'family',
    questions: [
      { id: 'sj_fd_1', points: 200, question: 'ما المكونان الرئيسيان لطبق الجريش الشعبي؟', answer: 'القمح المجروش واللبن', hint: 'يُطهى ببطء حتى يصير قوامه ناعماً' },
      { id: 'sj_fd_2', points: 200, question: 'من أي فاكهة يُصنع الدبس الشعبي الحلو؟', answer: 'التمر', hint: 'مشهور بالأحساء والقصيم' },
      { id: 'sj_fd_3', points: 200, question: 'ما أشهر حلى شعبي مقلي يُقدّم على سفرة رمضان بالعسل أو الدبس؟', answer: 'اللقيمات', hint: 'كرات ذهبية مقرمشة' },
      { id: 'sj_fd_4', points: 200, question: 'ما هي الأكلة الحجازية الشعبية من الموز والخبز المفروم والعسل؟', answer: 'المعصوب', hint: 'تُزيّن غالباً بالقشطة' },
      { id: 'sj_fd_5', points: 400, question: 'أي بهار أصفر نادر يُضاف للقهوة السعودية والأرز؟', answer: 'الزعفران', hint: 'يُستخرج من خيوط زهرة ويُعد الأغلى عالمياً' },
      { id: 'sj_fd_6', points: 400, question: 'ما اسم الخبز الرقيق الذي تُحضّر منه أكلتا المرقوق والقرصان؟', answer: 'خبز القرصان', hint: 'يُخبز على الصاج الساخن' },
      { id: 'sj_fd_7', points: 400, question: 'من أي محصول تُحضّر حبوب الفلافل الشعبية؟', answer: 'الحمص (أو الفول)', hint: 'بقوليات تُنقع وتُفرم مع الكزبرة' },
      { id: 'sj_fd_8', points: 400, question: 'ما اسم الجبن الإيطالي المستخدم فوق البيتزا والذي يذوب ويمطّ؟', answer: 'الموزاريلا', hint: 'جبن أبيض طري' },
      { id: 'sj_fd_9', points: 600, question: 'ما الأكلة التراثية الجنوبية التي تُصنع من الدقيق والسمن والعسل وتؤكل دافئة؟', answer: 'العريكة (أو العصيدة)', hint: 'مشهورة في عسير والباحة وجازان' },
      { id: 'sj_fd_10', points: 600, question: 'ما الأصل التاريخي لطبق البرياني قبل انتشاره في الخليج؟', answer: 'شبه القارة الهندية', hint: 'الهند وباكستان' },
      { id: 'sj_fd_11', points: 600, question: 'من أي شجرة تُستخرج بهارات القرفة العطرية؟', answer: 'لحاء شجرة القرفة', hint: 'تُجفف على شكل أعواد ملتفة' },
      { id: 'sj_fd_12', points: 600, question: 'ما اسم الطبق الياباني الملفوف بأوراق الأعشاب البحرية مع الأرز؟', answer: 'السوشي', hint: 'يُقدّم مع الصويا صوص والواسابي' }
    ]
  },
  {
    id: 'islamic',
    title: 'ثقافة إسلامية',
    emoji: '🕌',
    group: 'faith_history',
    audience: 'family',
    questions: [
      { id: 'sj_is_1', points: 200, question: 'كم عدد أركان الإسلام؟', answer: '٥ أركان', hint: 'تبدأ بالشهادتين وتنتهي بالحج' },
      { id: 'sj_is_2', points: 200, question: 'ما هي السورة التي تسمّى «قلب القرآن»؟', answer: 'سورة يس', hint: 'ترتيبها ٣٦ في المصحف' },
      { id: 'sj_is_3', points: 200, question: 'في أي شهر هجري يصوم المسلمون؟', answer: 'شهر رمضان المبارك', hint: 'الشهر التاسع في التقويم الهجري' },
      { id: 'sj_is_4', points: 200, question: 'كم عدد ركعات صلاة الفجر المفروضة؟', answer: 'ركعتان', hint: 'أقل الصلوات المفروضة عدداً' },
      { id: 'sj_is_5', points: 400, question: 'ما هي السورة الوحيدة في القرآن التي لا تبدأ بالبسملة؟', answer: 'سورة التوبة', hint: 'تقع بعد سورة الأنفال مباشرة' },
      { id: 'sj_is_6', points: 400, question: 'من هو الصحابي الملقّب بـ «ذي النورين»؟', answer: 'عثمان بن عفان رضي الله عنه', hint: 'ثالث الخلفاء الراشدين' },
      { id: 'sj_is_7', points: 400, question: 'من هو الصحابي الملقّب بـ «الفاروق»؟', answer: 'عمر بن الخطاب رضي الله عنه', hint: 'ثاني الخلفاء الراشدين' },
      { id: 'sj_is_8', points: 400, question: 'ما هي أطول سورة في القرآن الكريم؟', answer: 'سورة البقرة', hint: 'عدد آياتها ٢٨٦ آية' },
      { id: 'sj_is_9', points: 600, question: 'في أي غزوة وقعت أول معركة فاصلة في الإسلام في السنة الثانية للهجرة؟', answer: 'غزوة بدر الكبرى', hint: 'وقعت في شهر رمضان' },
      { id: 'sj_is_10', points: 600, question: 'في أي سورة وردت آية الكرسي؟', answer: 'سورة البقرة (الآية ٢٥٥)', hint: 'في الجزء الثالث من المصحف' },
      { id: 'sj_is_11', points: 600, question: 'ما هي السورة التي ذُكرت فيها البسملة مرتين؟', answer: 'سورة النمل', hint: 'تضم قصة النبي سليمان عليه السلام' },
      { id: 'sj_is_12', points: 600, question: 'من هو النبي الذي أُلقي في النار فكانت برداً وسلاماً عليه؟', answer: 'إبراهيم عليه السلام', hint: 'يُلقّب بخليل الرحمن' }
    ]
  },
  {
    id: 'history',
    title: 'تاريخ عربي وعالمي',
    emoji: '📜',
    group: 'faith_history',
    audience: 'family',
    questions: [
      { id: 'sj_hs_1', points: 200, question: 'من هي الحضارة التي بنت الأهرامات في مصر؟', answer: 'الفراعنة (المصريون القدماء)', hint: 'حكموا ضفاف نهر النيل' },
      { id: 'sj_hs_2', points: 200, question: 'من هو القائد المسلم الذي فتح الأندلس؟', answer: 'طارق بن زياد', hint: 'سمّي باسمه مضيق جبل طارق' },
      { id: 'sj_hs_3', points: 200, question: 'من هو القائد الذي حرر القدس في معركة حطين؟', answer: 'صلاح الدين الأيوبي', hint: 'قائد شهير في القرن السادس الهجري' },
      { id: 'sj_hs_4', points: 200, question: 'أي حضارة قديمة اشتهرت ببناء سور الصين العظيم؟', answer: 'الحضارة الصينية', hint: 'يقع في شرق قارة آسيا' },
      { id: 'sj_hs_5', points: 400, question: 'في أي مدينة أسس هارون الرشيد دار العلم الشهيرة «بيت الحكمة»؟', answer: 'بغداد', hint: 'عاصمة الدولة العباسية' },
      { id: 'sj_hs_6', points: 400, question: 'ما اسم المدينة الوردية المنحوتة في الصخر في الأردن؟', answer: 'البتراء', hint: 'من عجائب الدنيا السبع الحديثة' },
      { id: 'sj_hs_7', points: 400, question: 'من هو الرحالة العربي الشهير الذي طاف العالم وكتب كتاب «تحفة النظار»؟', answer: 'ابن بطوطة', hint: 'رحالة مغربي من طنجة' },
      { id: 'sj_hs_8', points: 400, question: 'أي مدينة إسلامية أُطلق عليها «درة الأندلس» وكانت عاصمة الخلافة فيها؟', answer: 'قرطبة', hint: 'تشتهر بمسجدها الكبير ذي الأقواس' },
      { id: 'sj_hs_9', points: 600, question: 'في أي عام هجري وُحّدت المملكة العربية السعودية؟', answer: '١٣٥١ هـ (١٩٣٢ م)', hint: 'في ثلاثينات القرن العشرين الميلادي' },
      { id: 'sj_hs_10', points: 600, question: 'ما هي أقدم جامعة مستمرة في العالم أسستها فاطمة الفهرية؟', answer: 'جامعة القرويين بفاس', hint: 'تقع في دولة المغرب' },
      { id: 'sj_hs_11', points: 600, question: 'في أي عام ميلادي هبط أول إنسان على سطح القمر؟', answer: '١٩٦٩ م', hint: 'رحلة أبولو ١١' },
      { id: 'sj_hs_12', points: 600, question: 'ما اسم المعاهدة التي أنهت الحرب العالمية الأولى عام ١٩١٩؟', answer: 'معاهدة فرساي', hint: 'سُمّيت باسم قصر فرنسي' }
    ]
  },
  {
    id: 'arabic',
    title: 'لغة وأدب وأمثال',
    emoji: '📚',
    group: 'faith_history',
    audience: 'family',
    questions: [
      { id: 'sj_ar_1', points: 200, question: 'كم عدد حروف اللغة العربية؟', answer: '٢٨ حرفاً', hint: 'تبدأ بالألف وتنتهي بالياء' },
      { id: 'sj_ar_2', points: 200, question: 'ما هو جمع كلمة «بئر» في اللغة العربية؟', answer: 'آبار', hint: 'يبدأ بهمزة ممدودة (آ)' },
      { id: 'sj_ar_3', points: 200, question: 'أكمل المثل العربي: «خير الكلام ما قلّ و...»', answer: 'دلّ', hint: 'كلمة قصيرة من حرفين' },
      { id: 'sj_ar_4', points: 200, question: 'ما ضد كلمة «الشجاعة» في العربية؟', answer: 'الجُبن (أو الخوف)', hint: 'صفة عكس الإقدام' },
      { id: 'sj_ar_5', points: 400, question: 'من هو الشاعر الملقّب بـ «أمير الشعراء»؟', answer: 'أحمد شوقي', hint: 'شاعر مصري شهير بالقرن العشرين' },
      { id: 'sj_ar_6', points: 400, question: 'ما هو الحرف الذي تُعرف به اللغة العربية بـ «لغة...»؟', answer: 'الضاد', hint: 'يُقال إنه ينفرد بنطقه العرب' },
      { id: 'sj_ar_7', points: 400, question: 'ما هو جمع كلمة «دلو»؟', answer: 'دِلاء', hint: 'على وزن فِعال' },
      { id: 'sj_ar_8', points: 400, question: 'أكمل المثل الشعبي: «اللي ما يعرف الصقر...»', answer: 'يشويه', hint: 'عبارة شهيرة في الخليج' },
      { id: 'sj_ar_9', points: 600, question: 'من هو مؤلف الكتاب الأدبي الساخر «البخلاء»؟', answer: 'الجاحظ', hint: 'أديب عباسي عاش في البصرة وبغداد' },
      { id: 'sj_ar_10', points: 600, question: 'كم عدد بحور الشعر العربي؟', answer: '١٦ بحراً', hint: 'وضع الخليل ١٥ وزاد الأخفش المتدارك' },
      { id: 'sj_ar_11', points: 600, question: 'ما اسم القصيدة التي مطلعها «قفا نبكِ من ذكرى حبيبٍ ومنزلِ»؟', answer: 'معلقة امرئ القيس', hint: 'أشهر معلقات العصر الجاهلي' },
      { id: 'sj_ar_12', points: 600, question: 'ما هو مفرد كلمة «أكواب»؟', answer: 'كوب', hint: 'وعاء الشرب اليومي' }
    ]
  },
  {
    id: 'geography',
    title: 'جغرافيا وعواصم',
    emoji: '🌍',
    group: 'faith_history',
    audience: 'family',
    questions: [
      { id: 'sj_ge_1', points: 200, question: 'ما هي أكبر قارة في العالم من حيث المساحة؟', answer: 'آسيا', hint: 'تضم السعودية والصين والهند' },
      { id: 'sj_ge_2', points: 200, question: 'ما هي عاصمة المملكة الأردنية الهاشمية؟', answer: 'عمّان', hint: 'مدينة السبع جبال' },
      { id: 'sj_ge_3', points: 200, question: 'في أي دولة يقع برج إيفل؟', answer: 'فرنسا (باريس)', hint: 'عاصمتها مدينة الأنوار' },
      { id: 'sj_ge_4', points: 200, question: 'ما هي عاصمة دولة مصر؟', answer: 'القاهرة', hint: 'تُلقّب بأم الدنيا' },
      { id: 'sj_ge_5', points: 400, question: 'أي محيط هو الأكبر على وجه الأرض؟', answer: 'المحيط الهادئ', hint: 'يقع بين آسيا والأمريكيتين' },
      { id: 'sj_ge_6', points: 400, question: 'ما هو أطول نهر في قارة أفريقيا؟', answer: 'نهر النيل', hint: 'يمر بالسودان ومصر' },
      { id: 'sj_ge_7', points: 400, question: 'ما هي عاصمة اليابان؟', answer: 'طوكيو', hint: 'من أكبر مدن آسيا التقنية' },
      { id: 'sj_ge_8', points: 400, question: 'أي قارة لا يعيش فيها سكان دائمون وتغطيها الثلوج؟', answer: 'أنتاركتيكا (القارة القطبية الجنوبية)', hint: 'موطن البطاريق ومراكز البحث' },
      { id: 'sj_ge_9', points: 600, question: 'كم عدد الدول العربية في آسيا وأفريقيا مجتمعتين؟', answer: '٢٢ دولة عربية', hint: 'بين ٢٠ و٢٤ دولة' },
      { id: 'sj_ge_10', points: 600, question: 'ما هي أصغر دولة في العالم من حيث المساحة؟', answer: 'الفاتيكان', hint: 'تقع داخل مدينة روما بإيطاليا' },
      { id: 'sj_ge_11', points: 600, question: 'ما اسم المضيق الذي يفصل بين قارة أوروبا وقارة أفريقيا؟', answer: 'مضيق جبل طارق', hint: 'يربط المتوسط بالأطلسي' },
      { id: 'sj_ge_12', points: 600, question: 'ما هي عاصمة دولة كندا؟', answer: 'أوتاوا', hint: 'ليست تورونتو ولا فانكوفر!' }
    ]
  },
  {
    id: 'science',
    title: 'علوم وفضاء',
    emoji: '🚀',
    group: 'science_tech',
    audience: 'family',
    questions: [
      { id: 'sj_sc_1', points: 200, question: 'ما هو الكوكب المعروف باسم الكوكب الأحمر؟', answer: 'المريخ', hint: 'الرابع بعداً عن الشمس' },
      { id: 'sj_sc_2', points: 200, question: 'ما هو أكبر عضو في جسم الإنسان؟', answer: 'الجلد', hint: 'يغطي كامل الجسم من الخارج' },
      { id: 'sj_sc_3', points: 200, question: 'ما هو النجم الذي يدور حوله كوكب الأرض؟', answer: 'الشمس', hint: 'يمدّنا بالضوء والدفء' },
      { id: 'sj_sc_4', points: 200, question: 'في أي درجة مئوية يغلي الماء النقي؟', answer: '١٠٠ درجة مئوية', hint: 'يتحول بعدها إلى بخار' },
      { id: 'sj_sc_5', points: 400, question: 'ما هو الغاز الذي تمتصه النباتات أثناء البناء الضوئي؟', answer: 'ثاني أكسيد الكربون', hint: 'وتطلق بدلاً منه الأكسجين' },
      { id: 'sj_sc_6', points: 400, question: 'كم عدد كواكب المجموعة الشمسية؟', answer: '٨ كواكب', hint: 'من عطارد حتى نبتون' },
      { id: 'sj_sc_7', points: 400, question: 'ما اسم أكبر كوكب في المجموعة الشمسية؟', answer: 'المشتري', hint: 'كوكب غازي عملاق ذو بقعة حمراء' },
      { id: 'sj_sc_8', points: 400, question: 'ما هي الصيغة الكيميائية للماء؟', answer: 'H₂O', hint: 'ذرتا هيدروجين وذرة أكسجين' },
      { id: 'sj_sc_9', points: 600, question: 'ما هو المعدن الوحيد السائل في درجة حرارة الغرفة؟', answer: 'الزئبق', hint: 'كان يُستخدم في موازين الحرارة القديمة' },
      { id: 'sj_sc_10', points: 600, question: 'كم يستغرق ضوء الشمس تقريباً للوصول إلى الأرض؟', answer: '٨ دقائق و٢٠ ثانية', hint: 'أقل من عشر دقائق بقليل' },
      { id: 'sj_sc_11', points: 600, question: 'كم عدد عظام جسم الإنسان البالغ؟', answer: '٢٠٦ عظمات', hint: 'فوق ٢٠٠ عظمة بقليل' },
      { id: 'sj_sc_12', points: 600, question: 'ما اسم أول رائد فضاء عربي ومسلم صعد إلى الفضاء عام ١٩٨٥؟', answer: 'الأمير سلطان بن سلمان', hint: 'سعودي الجنسية' }
    ]
  },
  {
    id: 'tech',
    title: 'تقنية واختراعات',
    emoji: '💻',
    group: 'science_tech',
    audience: 'family',
    questions: [
      { id: 'sj_tc_1', points: 200, question: 'ما اسم الشبكة اللاسلكية المنزلية التي نتصل بها بالإنترنت؟', answer: 'Wi-Fi (واي فاي)', hint: 'مختصرها رمزان إنجليزيان شهيران' },
      { id: 'sj_tc_2', points: 200, question: 'من هي الشركة التي تطوّر نظام أندرويد للهواتف؟', answer: 'جوجل (Google)', hint: 'تملك أيضاً محرك البحث الأشهر ويوتيوب' },
      { id: 'sj_tc_3', points: 200, question: 'ما هو الجهاز الذي يحرّك المؤشر على شاشة الكمبيوتر؟', answer: 'الفأرة (الماوس)', hint: 'سُمّي باسم حيوان صغير' },
      { id: 'sj_tc_4', points: 200, question: 'ما هو اسم أول هاتف ذكي أطلقته شركة آبل؟', answer: 'آيفون (iPhone)', hint: 'ظهر لأول مرة بلمس كامل عام ٢٠٠٧' },
      { id: 'sj_tc_5', points: 400, question: 'كم بت (Bit) يوجد في البايت (Byte) الواحد؟', answer: '٨ بت', hint: 'مضاعف للرقم ٤' },
      { id: 'sj_tc_6', points: 400, question: 'من هو العالِم العربي الذي أُطلق اسمه على «الخوارزميات»؟', answer: 'محمد بن موسى الخوارزمي', hint: 'مؤسس علم الجبر' },
      { id: 'sj_tc_7', points: 400, question: 'من هو المخترع الذي ارتبط اسمه باختراع المصباح الكهربائي العملي؟', answer: 'توماس إديسون', hint: 'سجّل أكثر من ألف براءة اختراع' },
      { id: 'sj_tc_8', points: 400, question: 'ما اسم نظام تحديد المواقع العالمي عبر الأقمار الصناعية؟', answer: 'GPS', hint: 'ثلاثة أحرف إنجليزية في كل هاتف' },
      { id: 'sj_tc_9', points: 600, question: 'في أي سنة ميلادية طُرح أول هاتف آيفون في الأسواق؟', answer: '٢٠٠٧ م', hint: 'في النصف الثاني من العقد الأول بالألفينات' },
      { id: 'sj_tc_10', points: 600, question: 'ما معنى الحرف الأول P في اختصار ملفات PDF؟', answer: 'Portable (محمول)', hint: 'أي مستند قابل للنقل والعرض بنفس الشكل' },
      { id: 'sj_tc_11', points: 600, question: 'من هو مخترع الهاتف في القرن التاسع عشر؟', answer: 'ألكسندر جراهام بيل', hint: 'أجرى أول مكالمة عام ١٨٧٦' },
      { id: 'sj_tc_12', points: 600, question: 'من هو العالِم العربي مؤسس علم البصريات وصاحب «كتاب المناظر»؟', answer: 'الحسن بن الهيثم', hint: 'مهّد لاختراع الكاميرا الحديثة' }
    ]
  },
  {
    id: 'health_medicine',
    title: 'صحة وجسم الإنسان',
    emoji: '🩺',
    group: 'science_tech',
    audience: 'family',
    questions: [
      { id: 'sj_md_1', points: 200, question: 'كم عدد أسنان الإنسان البالغ الطبيعية (مع أضراس العقل)؟', answer: '٣٢ سناً', hint: '١٦ في الفك العلوي و١٦ بالسفلي' },
      { id: 'sj_md_2', points: 200, question: 'ما هو الفيتامين الذي نحصل عليه من التعرّض لأشعة الشمس الصباحية؟', answer: 'فيتامين د (D)', hint: 'ضروري جداً لصحة العظام' },
      { id: 'sj_md_3', points: 200, question: 'ما العضو المسؤول عن ضخ الدم إلى جميع أعضاء الجسم؟', answer: 'القلب', hint: 'حجمه قريب من قبضة اليد' },
      { id: 'sj_md_4', points: 200, question: 'ما هي فصيلة الدم التي تُعدّ «مانحاً عاماً» لباقي الفصائل؟', answer: 'O سالب (−O)', hint: 'تبدأ بالحرف الإنجليزي O' },
      { id: 'sj_md_5', points: 400, question: 'ما هو العنصر المعدني الذي يسبب نقصه فقر الدم (الأنيميا)؟', answer: 'الحديد', hint: 'موجود في السبانخ واللحوم والكبدة' },
      { id: 'sj_md_6', points: 400, question: 'كم لتراً تقريباً من الدم يوجد في جسم الإنسان البالغ؟', answer: '٥ إلى ٦ لترات', hint: 'أكثر من ٤ وأقل من ٧' },
      { id: 'sj_md_7', points: 400, question: 'ما هو الهرمون الذي ينظم مستوى السكر في الدم؟', answer: 'الأنسولين', hint: 'يفرزه البنكرياس' },
      { id: 'sj_md_8', points: 400, question: 'أي عضو في جسم الإنسان ينقّي الدم ويفرز العصارة الصفراوية؟', answer: 'الكبد', hint: 'أكبر عضو داخلي في الجسم' },
      { id: 'sj_md_9', points: 600, question: 'كم درجة حرارة جسم الإنسان الطبيعية تقريباً؟', answer: '٣٧ درجة مئوية', hint: 'بين ٣٦.٥ و٣٧.٢' },
      { id: 'sj_md_10', points: 600, question: 'ما اسم أصغر عظمة في جسم الإنسان وتقع داخل الأذن الوسطى؟', answer: 'عظمة الركاب', hint: 'مرتبطة بآلة الفروسية' },
      { id: 'sj_md_11', points: 600, question: 'ما اسم العالم الذي اكتشف البنسلين (أول مضاد حيوي)؟', answer: 'ألكسندر فلمنج', hint: 'عالم اسكتلندي عام ١٩٢٨' },
      { id: 'sj_md_12', points: 600, question: 'أي جزء من العين يعطيها لونها (بني، أخضر، أزرق)؟', answer: 'القزحية', hint: 'تحيط بحدقة العين السوداء' }
    ]
  },
  {
    id: 'nature',
    title: 'حيوانات وطبيعة',
    emoji: '🦁',
    group: 'science_tech',
    audience: 'family',
    questions: [
      { id: 'sj_nt_1', points: 200, question: 'ما هو أسرع حيوان بري في العالم؟', answer: 'الفهد (الشيتا)', hint: 'يصل إلى سرعة تتجاوز ١٠٠ كم/س' },
      { id: 'sj_nt_2', points: 200, question: 'ما هو أضخم حيوان بحري على وجه الأرض؟', answer: 'الحوت الأزرق', hint: 'أكبر من أي ديناصور عاش يوماً' },
      { id: 'sj_nt_3', points: 200, question: 'ما اسم الطائر المعروف بالوقوف طويلاً على رجل واحدة ولونه وردي؟', answer: 'الفلامنغو (النُحام)', hint: 'يكتسب لونه من غذائه البحري' },
      { id: 'sj_nt_4', points: 200, question: 'ما هي الشجرة التي يعتمد عليها حيوان الباندا في غذائه؟', answer: 'الخيزران (البامبو)', hint: 'سيقانها طويلة وخضراء ومجوفة' },
      { id: 'sj_nt_5', points: 400, question: 'ما هي أسرع طيور الأرض عند الانقضاض على فريستها؟', answer: 'الصقر (الشاهين)', hint: 'يرمز للقوة في الجزيرة العربية' },
      { id: 'sj_nt_6', points: 400, question: 'ما اسم الحيوان الذي ينام واقفاً أحياناً ويستطيع الجري يوم ولادته؟', answer: 'الحصان (أو الزرافة)', hint: 'رمز للسرعة والجمال' },
      { id: 'sj_nt_7', points: 400, question: 'أي حيوان صحراوي يتحمل العطش أياماً طويلة ويخزّن الدهون بسنامه؟', answer: 'الجمل', hint: 'يُعرف بسفينة الصحراء' },
      { id: 'sj_nt_8', points: 400, question: 'ما هو أكبر طائر حي على وجه الأرض ولا يستطيع الطيران؟', answer: 'النعامة', hint: 'تضع أكبر بيضة في العالم' },
      { id: 'sj_nt_9', points: 600, question: 'كم قلباً يملك الأخطبوط؟', answer: '٣ قلوب', hint: 'أكثر من قلب واحد وأقل من ٤' },
      { id: 'sj_nt_10', points: 600, question: 'ما هو الحيوان الثديي الوحيد القادر على الطيران الحقيقي؟', answer: 'الخفاش', hint: 'ينشط ليلاً ويستخدم الصدى' },
      { id: 'sj_nt_11', points: 600, question: 'ما هي الظاهرة الطبيعية التي يضيء فيها القمر باللون الأحمر أثناء اختفائه؟', answer: 'خسوف القمر الكلي', hint: 'تقع الأرض بين الشمس والقمر' },
      { id: 'sj_nt_12', points: 600, question: 'ما هو أطول شلال طبيعي في العالم ويقع في فنزويلا؟', answer: 'شلالات آنجل (Angel Falls)', hint: 'ارتفاعها يقارب كيلومتراً كاملاً' }
    ]
  },
  {
    id: 'sports',
    title: 'رياضة وكرة قدم',
    emoji: '⚽',
    group: 'fun_sports',
    audience: 'family',
    questions: [
      { id: 'sj_sp_1', points: 200, question: 'كم عدد لاعبي فريق كرة القدم الأساسيين داخل الملعب؟', answer: '١١ لاعباً', hint: '١٠ لاعبين وحارس مرمى' },
      { id: 'sj_sp_2', points: 200, question: 'كم مدة شوط واحد في مباراة كرة القدم؟', answer: '٤٥ دقيقة', hint: 'المباراة كاملة ٩٠ دقيقة' },
      { id: 'sj_sp_3', points: 200, question: 'ما هو عدد الحلقات في شعار الألعاب الأولمبية؟', answer: '٥ حلقات', hint: 'ترمز إلى القارات المأهولة' },
      { id: 'sj_sp_4', points: 200, question: 'في أي رياضة نستخدم مضرباً وكرة صفراء صغيرة وشبكة؟', answer: 'التنس الأرضي', hint: 'بطولتها الشهيرة ويمبلدون' },
      { id: 'sj_sp_5', points: 400, question: 'كم مرة حقق المنتخب السعودي كأس آسيا؟', answer: '٣ مرات', hint: 'أعوام ١٩٨٤ و١٩٨٨ و١٩٩٦' },
      { id: 'sj_sp_6', points: 400, question: 'من هو أول بلد عربي استضاف بطولة كأس العالم لكرة القدم؟', answer: 'قطر (٢٠٢٢)', hint: 'أقيمت البطولة في نوفمبر وديسمبر' },
      { id: 'sj_sp_7', points: 400, question: 'ما هو النادي السعودي الملقّب بـ «الزعيم»؟', answer: 'الهلال', hint: 'أكثر نادٍ آسيوي تحقيقاً لدوري أبطال آسيا' },
      { id: 'sj_sp_8', points: 400, question: 'كم نقطة تُحتسب للرمية الثلاثية في كرة السلة؟', answer: '٣ نقاط', hint: 'تُرمى من خارج القوس' },
      { id: 'sj_sp_9', points: 600, question: 'من اللاعب الذي سجّل هدف الفوز التاريخي للسعودية أمام الأرجنتين ٢٠٢٢؟', answer: 'سالم الدوسري', hint: 'حمل القميص رقم ١٠' },
      { id: 'sj_sp_10', points: 600, question: 'كم دقيقة مدة شوط واحد في مباريات كرة السلة الدولية؟', answer: '١٠ دقائق', hint: '١٢ دقيقة في دوري NBA' },
      { id: 'sj_sp_11', points: 600, question: 'أي منتخب هو الأكثر تتويجاً بكأس العالم لكرة القدم تاريخياً؟', answer: 'البرازيل (٥ مرات)', hint: 'ملبسه أصفر وأخضر' },
      { id: 'sj_sp_12', points: 600, question: 'كم عدد مربعات رقعة الشطرنج الكاملة؟', answer: '٦٤ مربعاً', hint: '٨ صفوف × ٨ أعمدة' }
    ]
  },
  {
    id: 'cinema',
    title: 'مسلسلات وكرتون الطيبين',
    emoji: '🎬',
    group: 'fun_sports',
    audience: 'family',
    questions: [
      { id: 'sj_cn_1', points: 200, question: 'ما المسلسل الرمضاني السعودي الكوميدي الأشهر في التسعينات والألفينات؟', answer: 'طاش ما طاش', hint: 'بطولة عبدالله السدحان وناصر القصبي' },
      { id: 'sj_cn_2', points: 200, question: 'في كرتون «توم وجيري»، من هو الفأر؟', answer: 'جيري', hint: 'الأصغر حجماً والأكثر ذكاءً' },
      { id: 'sj_cn_3', points: 200, question: 'في المسلسل السعودي «شباب البومب»، ما اسم بطل الحلقات الرئيسي؟', answer: 'عامر', hint: 'يُجسده فيصل العيسى' },
      { id: 'sj_cn_4', points: 200, question: 'في كرتون «أبطال الكرة» و«الكابتن ماجد»، ما هي الرياضة الرئيسية؟', answer: 'كرة القدم', hint: 'يسددون ركلات نارية للمرمى' },
      { id: 'sj_cn_5', points: 400, question: 'ما اسم بطل كرتون «الكابتن ماجد» في النسخة اليابانية الأصلية؟', answer: 'تسوباسا أوزورا', hint: 'أول كلمة تعني الأجنحة' },
      { id: 'sj_cn_6', points: 400, question: 'من هما الثنائي الشهير الذي قدّم «طاش ما طاش»؟', answer: 'عبدالله السدحان وناصر القصبي', hint: 'أبو مساعد وفؤاد' },
      { id: 'sj_cn_7', points: 400, question: 'ما اسم البرنامج التلفزيوني التربوي الخليجي الشهير بالأطفال في الثمانينات؟', answer: 'افتح يا سمسم', hint: 'شخصيات نعمان وأنيس وبدر' },
      { id: 'sj_cn_8', points: 400, question: 'في كرتون «المحقق كونان»، ما الاسم الحقيقي لكونان قبل تصغّره؟', answer: 'سينشي كودو', hint: 'محقق شاب بالمرحلة الثانوية' },
      { id: 'sj_cn_9', points: 600, question: 'ما اسم المدينة البحرية التي يعيش فيها سبونج بوب؟', answer: 'قاع الهامور (Bikini Bottom)', hint: 'فيها مطعم مقرمش سلطع' },
      { id: 'sj_cn_10', points: 600, question: 'ما اسم صديق عدنان المقرّب والمرح في كرتون «عدنان ولينا»؟', answer: 'عبسي', hint: 'يحب الأكل والضحك ورفيق عدنان الدائم' },
      { id: 'sj_cn_11', points: 600, question: 'ما اسم الساحر الشرير والقط الذي يطارد السنافر؟', answer: 'شرشبيل (وقطه هرهور)', hint: 'يكره قرية السنافر الزرقاء' },
      { id: 'sj_cn_12', points: 600, question: 'ما اسم الشخصية الرئيسية في كرتون «جريندايزر»؟', answer: 'دوق فليد (دايسكي)', hint: 'جاء من كوكب فليد للدفاع عن الأرض' }
    ]
  },
  {
    id: 'cars_brands',
    title: 'سيارات وشعارات وعلامات',
    emoji: '🚘',
    group: 'fun_sports',
    audience: 'family',
    questions: [
      { id: 'sj_cb_1', points: 200, question: 'في أي دولة تأسست شركة تويوتا للسيارات؟', answer: 'اليابان', hint: 'صانعة لاندكروزر وكامري' },
      { id: 'sj_cb_2', points: 200, question: 'ما هو الحيوان الظاهر على شعار سيارات فيراري؟', answer: 'حصان جامح', hint: 'فوق خلفية صفراء' },
      { id: 'sj_cb_3', points: 200, question: 'كم حلقة متداخلة توجد في شعار سيارات أودي (Audi)؟', answer: '٤ حلقات', hint: 'ترمز لاندماج ٤ شركات ألمانية' },
      { id: 'sj_cb_4', points: 200, question: 'ما الفاكهة المقضومة الموجودة على شعار شركة آبل؟', answer: 'تفاحة', hint: 'معنى الاسم بالإنجليزية' },
      { id: 'sj_cb_5', points: 400, question: 'أي دولة تشتهر بشركات السيارات مرسيدس وBMW وبورشه؟', answer: 'ألمانيا', hint: 'دولة أوروبية مشهورة بالهندسة' },
      { id: 'sj_cb_6', points: 400, question: 'ما اسم شركة السيارات الكهربائية التي يقودها إيلون ماسك؟', answer: 'تسلا (Tesla)', hint: 'تسمّت على اسم عالم كهرباء شهير' },
      { id: 'sj_cb_7', points: 400, question: 'ما هي الشركة الكورية التي تصنع سيارتي إلنترا وسوناتا؟', answer: 'هيونداي (Hyundai)', hint: 'شعارها حرف H مائل' },
      { id: 'sj_cb_8', points: 400, question: 'ما معنى شعار النجمة الثلاثية في سيارات مرسيدس-بنز؟', answer: 'البر والبحر والجو', hint: 'ترمز لانتشار محركاتها في ٣ مجالات' },
      { id: 'sj_cb_9', points: 600, question: 'ما اسم الماركة السعودية الوطنية الأولى للسيارات الكهربائية؟', answer: 'سير (Ceer)', hint: 'أُطلقت بدعم صندوق الاستثمارات العامة' },
      { id: 'sj_cb_10', points: 600, question: 'ما هما الحرفان في شعار سيارة «رولز رويس» الفاخرة؟', answer: 'RR', hint: 'الحرف الأول من المؤسسين' },
      { id: 'sj_cb_11', points: 600, question: 'في أي دولة تأسست شركة إيكيا (IKEA) للأثاث المنزلي؟', answer: 'السويد', hint: 'ألوان شعارها نفس علم الدولة' },
      { id: 'sj_cb_12', points: 600, question: 'ما اسم طراز تويوتا الشهير في الصحراء الخليجية المعروف بلقب «أبو شنب» قديماً؟', answer: 'لاندكروزر (الشاص / الربع)', hint: 'أسطورة البر والرحلات بالسعودية' }
    ]
  },
  {
    id: 'landmarks_wonders',
    title: 'معالم وعجائب العالم',
    emoji: '🏛️',
    group: 'fun_sports',
    audience: 'family',
    questions: [
      { id: 'sj_lm_1', points: 200, question: 'في أي مدينة توجد ساعة «بيغ بن» الشهيرة؟', answer: 'لندن (بريطانيا)', hint: 'تطل على نهر التايمز' },
      { id: 'sj_lm_2', points: 200, question: 'في أي دولة يقع تمثال الحرية؟', answer: 'الولايات المتحدة (نيويورك)', hint: 'كان هدية من فرنسا' },
      { id: 'sj_lm_3', points: 200, question: 'في أي بلد يوجد برج بيزا المائل؟', answer: 'إيطاليا', hint: 'بلد البيتزا والمعكرونة' },
      { id: 'sj_lm_4', points: 200, question: 'ما هو أشهر ضريح رخامي أبيض في الهند؟', answer: 'تاج محل', hint: 'يقع في مدينة أغرا' },
      { id: 'sj_lm_5', points: 400, question: 'ما اسم المسرح الدائري الأثري الشهير في روما؟', answer: 'الكولوسيوم', hint: 'من عجائب الدنيا السبع الحديثة' },
      { id: 'sj_lm_6', points: 400, question: 'في أي دولة عربية توجد أهرامات الجيزة وأبو الهول؟', answer: 'مصر', hint: 'قرب العاصمة القاهرة' },
      { id: 'sj_lm_7', points: 400, question: 'ما اسم القاعة الفنية الفريدة على شكل أشرعة بيضاء في أستراليا؟', answer: 'دار أوبرا سيدني', hint: 'تطل على ميناء سيدني' },
      { id: 'sj_lm_8', points: 400, question: 'ما اسم الجبل البركاني المقدس والشهير في اليابان؟', answer: 'جبل فوجي', hint: 'تعلوه قمة ثلجية متناظرة' },
      { id: 'sj_lm_9', points: 600, question: 'في أي دولة تقع مدينة «ماتشو بيتشو» الأثرية فوق جبال الأنديز؟', answer: 'بيرو', hint: 'في أمريكا الجنوبية' },
      { id: 'sj_lm_10', points: 600, question: 'ما اسم المسجد التاريخي في إسطنبول الذي يشتهر بمآذنه الست الزرقاء؟', answer: 'المسجد الأزرق (السلطان أحمد)', hint: 'مقابل آيا صوفيا' },
      { id: 'sj_lm_11', points: 600, question: 'ما اسم القصر الأندلسي الأشهر في مدينة غرناطة بإسبانيا؟', answer: 'قصر الحمراء', hint: 'تحفة معمارية إسلامية بلون دافئ' },
      { id: 'sj_lm_12', points: 600, question: 'في أي مدينة سعودية يقع مبنى «مرايا» المغطى بالمرايا بالكامل؟', answer: 'العُلا', hint: 'أكبر مبنى عاكس في العالم' }
    ]
  }
];

export const SEEN_JEEM_CATEGORIES: SeenJeemCategory[] = [
  ...SEEN_JEEM_FAMILY_CATEGORIES,
  ...SEEN_JEEM_KIDS_CATEGORIES
];

export const SEEN_JEEM_CATEGORY_MAP: Record<string, SeenJeemCategory> = SEEN_JEEM_CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  },
  {} as Record<string, SeenJeemCategory>
);
