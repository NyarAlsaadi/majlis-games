import { GAMES_META, type GameId } from '../shared/types.ts';
import { SOLO_GAMES_META, type SoloGameId } from '../shared/soloTypes.ts';
import { normalizeArabicWord } from '../utils/arabicNormalize.ts';

export type CatalogCategory =
  | 'party_solo'
  | 'party_mystery'
  | 'party_teams'
  | 'solo_1v1';

export type InteractionMode = 'phone_only' | 'phone_and_majlis';

export type CatalogFilterTab = 'all' | CatalogCategory;
export type PlayerCountFilter = 'any' | '1-2' | '3' | '4+';

export interface CatalogGameEntry {
  id: GameId | SoloGameId;
  kind: 'party' | 'solo';
  title: string;
  icon: string;
  category: CatalogCategory;
  minPlayers: number;
  maxPlayers: number;
  interactionMode: InteractionMode;
  tagline: string;
  overview: string;
  howToPlaySteps: [string, string, string];
  majlisVibe: string;
  scoringNote: string;
  badge?: string;
}

export const CATALOG_CATEGORIES: Array<{
  id: CatalogFilterTab;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'الكل', shortLabel: 'الكل' },
  { id: 'party_solo', label: '👤 مجلس فردي', shortLabel: 'مجلس فردي' },
  { id: 'party_mystery', label: '🕵️ غموض ومحكمة', shortLabel: 'غموض ومحكمة' },
  { id: 'party_teams', label: '⚔️ فريق ضد فريق', shortLabel: 'فريق ضد فريق' },
  { id: 'solo_1v1', label: '🧠 سولو و ١ ضد ١', shortLabel: 'سولو و ١ ضد ١' }
];

export const PLAYER_COUNT_FILTERS: Array<{
  id: PlayerCountFilter;
  label: string;
}> = [
  { id: 'any', label: 'أي عدد' },
  { id: '1-2', label: '١–٢ لاعب' },
  { id: '3', label: '٣ لاعبين' },
  { id: '4+', label: '٤+ لاعبين' }
];

const PARTY_ICONS: Record<GameId, string> = {
  photographer: '📸',
  convincing_lie: '🤥',
  frequency: '📻',
  time_bomb: '💣',
  herd_mentality: '🐑',
  mind_reader: '🧠',
  categories_stop: '🔤',
  nosey: '🔍',
  crime_scene: '🕵️',
  al_hadhb_court: '⚖️',
  taboo: '🚫',
  codenames: '🗝️',
  chess_clock: '⏱️',
  poison_honey: '🍯',
  safe_crack: '🔐'
};

const SOLO_ICONS: Record<SoloGameId, string> = {
  wordle: '🟩',
  sudoku: '🔢',
  chimp_test: '🐒',
  simon_says: '🎵',
  stroop: '🎨',
  millionaire: '💰',
  guess_place: '🌍',
  fact_or_rumor: '📰',
  connections: '🧩',
  higher_lower: '⚖️',
  spelling_bee: '🐝'
};

const SOLO_DETAILS: Record<
  SoloGameId,
  {
    interactionMode: InteractionMode;
    overview: string;
    howToPlaySteps: [string, string, string];
    majlisVibe: string;
  }
> = {
  wordle: {
    interactionMode: 'phone_only',
    overview:
      'تحدي كلمات عربية خماسية يعتمد على الاستنتاج الدقيق من ألوان الحروف. في وضع ١ ضد ١ تتنافسان على نفس الكلمة السرية تماماً لكشفها في أقل عدد محاولات.',
    howToPlaySteps: [
      'اكتب كلمة عربية صحيحة من ٥ أحرف عبر لوحة المفاتيح واضغط إدخال.',
      'راقب الألوان: الأخضر يعني حرفاً في مكانه، والأصفر يعني موجوداً بمكان آخر.',
      'اكشف الكلمة خلال ٦ محاولات أو تفوّق على خصمك بأقل محاولات وأسرع وقت.'
    ],
    majlisVibe:
      'هدوء وتركيز تام على الشاشة، ومع نهاية التحدي قارن عدد محاولاتك مع خصمك.'
  },
  sudoku: {
    interactionMode: 'phone_only',
    overview:
      'شبكة سودوكو كلاسيكية ٩×٩ مولّدة رياضياً بحل فريد ومضمون وبثلاث درجات صعوبة. مثالية للتمرين الفردي أو سباق الذكاء ١ ضد ١ على نفس اللوحة.',
    howToPlaySteps: [
      'اختر درجة الصعوبة (سهل، متوسط، صعب) واضغط على أي خانة فارغة.',
      'استخدم الأرقام أو وضع الملاحظات لتجربة الاحتمالات التي تُمسح تلقائياً عند الحل.',
      'أكمل الشبكة كاملة بأقل من ٣ أخطاء لتسجيل أفضل زمن والفوز بالتحدي.'
    ],
    majlisVibe:
      'تحليل منطقي هادئ على الجوال مع متابعة حية لنسبة تقدم خصمك دون حرق الحل.'
  },
  chimp_test: {
    interactionMode: 'phone_only',
    overview:
      'اختبار الذاكرة البصرية الفوتوغرافية الشهير عبر شبكة ٤٠ خانة متدرجة الصعوبة. تختفي الأرقام بمجرد لمس الرقم ١ أو بعد ٣ ثوانٍ فقط لمنع التردد.',
    howToPlaySteps: [
      'ركّز سريعاً في مواضع الأرقام المتناثرة على الشبكة قبل اختفائها.',
      'اضغط على الرقم ١ لتختفي بقية الأرقام فوراً، ثم أكمل التسلسل تصاعدياً.',
      'كل مستوى ناجح يزيد رقماً إضافياً؛ حافظ على فرصك لبلوغ أعلى مستوى.'
    ],
    majlisVibe:
      'لحظات صمت وتركيز خاطف تتبعها شهقة مفاجأة عند استرجاع أماكن الأرقام.'
  },
  simon_says: {
    interactionMode: 'phone_only',
    overview:
      'لعبة تتابع الإشارات السمعية والبصرية حيث تتسارع النغمات والألوان من جولة لأخرى. يتسلم المتنافسان نفس التسلسل تماماً في تحدي ١ ضد ١.',
    howToPlaySteps: [
      'شاهد الإضاءة واستمع لنغمة الأزرار الأربعة بينما يكون الإدخال مقفلاً.',
      'بعد انتهاء العرض، كرّر نفس التسلسل بنفس الترتيب بدقة.',
      'يزداد طول التسلسل وسرعته تدريجياً، وأول خطأ ينهي جولتك ويسجل رقمك.'
    ],
    majlisVibe:
      'إيقاع تصاعدي مشوّق يختبر ذاكرتك القصيرة وسرعة استجابتك مع كل نغمة.'
  },
  stroop: {
    interactionMode: 'phone_only',
    overview:
      'اختبار خداع العقل وسرعة البديهة خلال ٤٥ ثانية متواصلة من الكلمات والألوان المتضاربة. اضغط لون الحبر الحقيقي وتجاهل ما تقرؤه عيناك.',
    howToPlaySteps: [
      'اقرأ الكلمة بعينيك لكن انتبه للون الحبر المكتوبة به فقط.',
      'اضغط على زر اللون المطابق للون الحبر لا لمعنى الكلمة المكتوبة.',
      'اجمع +١٠ لكل إجابة صحيحة وتجنّب عقوبة الخطأ والتأخير خلال ٤٥ ثانية.'
    ],
    majlisVibe:
      'تحدي سبرنت خاطف يربك الدماغ ويصنع ضحكات ومنافسة رقمية خلال أقل من دقيقة.'
  },
  millionaire: {
    interactionMode: 'phone_only',
    overview:
      'رحلة الـ ١٥ سؤالاً المتدرجة في الصعوبة نحو المليون مع ٣ وسائل مساعدة وملاذات أمان مضمونة. في ١ ضد ١ يجيب الطرفان على نفس الأسئلة الـ ١٥.',
    howToPlaySteps: [
      'أجب عن الأسئلة الخمسة عشر المتدرجة من الثقافة العامة والتاريخ والعلوم.',
      'استفد من وسائل المساعدة: ٥٠:٥٠، تبديل السؤال، أو تثبيت الرصيد الحالي.',
      'يمكنك الانسحاب برصيدك في أي وقت أو المواصلة حتى حسم أعلى رصيد مضمون.'
    ],
    majlisVibe:
      'توتّر استراتيجي ممتع في قرارات الانسحاب وتثبيت الرصيد خاصة في الأسئلة الصعبة.'
  },
  guess_place: {
    interactionMode: 'phone_only',
    overview:
      'موسوعة تفاعلية من أكثر من ٤٢٠ دولة ومدينة ولاعب كرة قدم ومعالم وتاريخ وسينما بتلميحات متدرجة. اختر فئاتك المفضلة واكتب إجابتك مبكراً أو استسلم لكشف المعلومة.',
    howToPlaySteps: [
      'اختر الفئة المناسبة (دول، لاعبين وأندية، معالم سعودية، شخصيات، سينما، أو كوكتيل).',
      'اقرأ التلميحات المتدرجة من ١٠٠ نقطة إلى ٢٠ نقطة واختر من الاقتراحات الذكية.',
      'إذا عجزت عن الإجابة اضغط استسلام لكشف المعلومة والانتقال للجولة التالية.'
    ],
    majlisVibe:
      'متعة الاكتشاف الشامل بين الجغرافيا والرياضة والتاريخ والسينما بمنافسة شيقة.'
  },
  fact_or_rumor: {
    interactionMode: 'phone_only',
    overview:
      'مواجهة معرفية سريعة بين الحقائق التاريخية والعلمية المذهلة والإشاعات المنتشرة. كل عبارة تأتي مع شرح موجز ومؤقت ١٢ ثانية في تحدي ١ ضد ١.',
    howToPlaySteps: [
      'اقرأ العبارة المعروضة وقرّر سريعاً هل هي حقيقة مؤكدة أم إشاعة متداولة.',
      'حافظ على سلسلة الإجابات المتتالية لكسب بونص النقاط المستمر.',
      'اطلع على التوضيح العلمي السريع بعد كل سؤال وتفوّق خلال ١٠ عبارات في التحدي.'
    ],
    majlisVibe:
      'إيقاع سريع ومعلومات صادمة تشعل الدهشة والنقاش حول الحقائق التي ظننتموها خطأ.'
  },
  connections: {
    interactionMode: 'phone_only',
    overview:
      'لغز ربط كلمات عربية 4×4 يجمع بين الثقافة اليومية والتلاعب اللفظي الذكي. اكتشف أربع مجموعات متدرجة الصعوبة (أصفر، أخضر، أزرق، بنفسجي) خلال ٤ محاولات فقط، مع تحدّي يوم موحّد أو سباق ١ ضد ١.',
    howToPlaySteps: [
      'اختر ٤ كلمات تشترك في رابط واحد واضغط تحقّق لتثبيت المجموعة.',
      'انتبه للكلمات المضللة؛ إذا كان ٣ من ٤ صحيحاً سيظهر تنبيه «باقي كلمة وحدة!».',
      'لديك ٤ محاولات خاطئة وتلميح واحد في السولو — أو تفوّق على خصمك بأقل أخطاء وأسرع وقت.'
    ],
    majlisVibe:
      'لحظة «آها!» ممتعة عند كشف الرابط الخفي، ونتيجة مربعات ملونة قابلة للمشاركة بلا حرق.'
  },
  higher_lower: {
    interactionMode: 'phone_only',
    overview:
      'لعبة مقارنات سريعة بيد واحدة تعتمد على حقائق ثابتة لا تتغير أبداً: مساحات الدول، ارتفاع المعالم والجبال، طول الأنهار، تواريخ الاختراعات، وأقطار الكواكب والأقمار.',
    howToPlaySteps: [
      'اقرأ القيمة المرجعية في البطاقة العلوية وقارنها بالبطاقة السفلية.',
      'اختر «أعلى / أقل» أو «أحدث (بعده) / أقدم (قبله)» في التواريخ بضغطة واحدة.',
      'حطّم أعلى سلسلة لك في السولو أو نافس صديقك ١ ضد ١ في ٣ أنظمة لعب مختلفة.'
    ],
    majlisVibe:
      'حماس فوري مع عدّاد الكشف السريع، ودهشة حقيقية عندما تكتشف أن التايمز أقصر من دجلة!'
  },
  spelling_bee: {
    interactionMode: 'phone_only',
    overview:
      'خلية الحروف الذهبية: كوّن أكبر عدد من الكلمات العربية المألوفة من ٧ حروف فقط بشرط استخدام الحرف الذهبي الأوسط في كل كلمة، وابحث عن الكلمة الشاملة لتعتلي عرش «ملك الخلية».',
    howToPlaySteps: [
      'اضغط الحروف في الخلية لتكوين كلمات من ٣ أحرف فأكثر (يُسمح بتكرار الحرف وبدون الـ).',
      'الحرف الذهبي الأوسط إجباري في كل كلمة، والكلمة الشاملة التي تضم كل الحروف تمنح +٧ نقاط إضافية.',
      'العب تحدّي اليوم أو جلسة مفتوحة محفوظة تلقائياً أو نافس خصمك ١ ضد ١ في سباق ٣ أو ٥ دقائق.'
    ],
    majlisVibe:
      'تركيز هادئ ومتعة لغوية دافئة — لحظة إيجاد «الكلمة الشاملة» تستحق تصفيق المجلس!'
  }
};

function mapCategoryGroup(group: 'individual' | 'mystery' | 'teams'): CatalogCategory {
  if (group === 'individual') return 'party_solo';
  if (group === 'mystery') return 'party_mystery';
  return 'party_teams';
}

export const GAMES_CATALOG: CatalogGameEntry[] = [
  ...GAMES_META.map((g): CatalogGameEntry => ({
    id: g.id,
    kind: 'party',
    title: g.title,
    icon: PARTY_ICONS[g.id],
    category: mapCategoryGroup(g.categoryGroup),
    minPlayers: g.minPlayers,
    maxPlayers: g.maxPlayers,
    interactionMode: g.interactionBadge.includes('نقاش') ? 'phone_and_majlis' : 'phone_only',
    tagline: g.subtitle,
    overview: g.goal,
    howToPlaySteps: g.guideBullets,
    majlisVibe: g.sessionGuide,
    scoringNote: g.scoring
  })),
  ...SOLO_GAMES_META.map((s): CatalogGameEntry => {
    const details = SOLO_DETAILS[s.id];
    return {
      id: s.id,
      kind: 'solo',
      title: s.title,
      icon: SOLO_ICONS[s.id],
      category: 'solo_1v1',
      minPlayers: 1,
      maxPlayers: 2,
      interactionMode: details.interactionMode,
      tagline: s.subtitle,
      overview: details.overview,
      howToPlaySteps: details.howToPlaySteps,
      majlisVibe: details.majlisVibe,
      scoringNote: s.duelSummary,
      ...(s.id === 'connections' || s.id === 'higher_lower' || s.id === 'spelling_bee'
        ? { badge: 'جديد' }
        : {})
    };
  })
];

export function filterCatalogGames(
  games: CatalogGameEntry[],
  options: {
    search?: string;
    category?: CatalogFilterTab;
    playerFilter?: PlayerCountFilter;
  }
): CatalogGameEntry[] {
  const { search = '', category = 'all', playerFilter = 'any' } = options;
  const normSearch = normalizeArabicWord(search, { stripAl: false });
  const stemSearch = normalizeArabicWord(search, { stripAl: true });

  return games.filter((game) => {
    if (category !== 'all' && game.category !== category) {
      return false;
    }

    if (playerFilter === '1-2' && game.minPlayers > 2) {
      return false;
    }
    if (playerFilter === '3' && (game.minPlayers > 3 || game.maxPlayers < 3)) {
      return false;
    }
    if (playerFilter === '4+' && game.maxPlayers < 4) {
      return false;
    }

    if (normSearch) {
      const haystack = normalizeArabicWord(
        `${game.title} ${game.tagline} ${game.overview} ${game.majlisVibe}`,
        { stripAl: false }
      );
      const stemHaystack = normalizeArabicWord(
        `${game.title} ${game.tagline} ${game.overview} ${game.majlisVibe}`,
        { stripAl: true }
      );
      if (
        !haystack.includes(normSearch) &&
        !(stemSearch && stemHaystack.includes(stemSearch))
      ) {
        return false;
      }
    }

    return true;
  });
}

export function getCatalogCategoryLabel(category: CatalogCategory): string {
  switch (category) {
    case 'party_solo':
      return 'مجلس فردي';
    case 'party_mystery':
      return 'غموض ومحكمة';
    case 'party_teams':
      return 'فريق ضد فريق';
    case 'solo_1v1':
      return 'سولو و ١ ضد ١';
  }
}

export function getInteractionModeLabel(mode: InteractionMode): string {
  return mode === 'phone_only' ? '📱 بالجوال فقط' : '📱+🗣️ جوال + نقاش حي';
}
