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
  dallah_2048: '🫖',
  chimp_test: '🐒',
  simon_says: '🎵',
  stroop: '🎨',
  millionaire: '💰',
  guess_place: '🌍',
  fact_or_rumor: '📰'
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
  dallah_2048: {
    interactionMode: 'phone_only',
    overview:
      'أحجية دمج مستوحاة من الضيافة السعودية تبدأ بالفنجان والتمرة وتتصاعد حتى الدلة الذهبية ٢٠٤٨. في تحدي ١ ضد ١ يشتعل سباق الـ ٩٠ ثانية على نفس التوزيع.',
    howToPlaySteps: [
      'اسحب بإصبعك أو بالأسهم لتحريك كل العناصر في الاتجاه المختار.',
      'كل عنصرين متشابهين يندمجان إلى العنصر الأعلى وتُضاف قيمتهما لرصيدك.',
      'واصل الدمج حتى الوصول للدلة الذهبية أو تحقيق أعلى مجموع قبل انتهاء ٩٠ ثانية.'
    ],
    majlisVibe:
      'سحب سريع وحماسي باليد الواحدة ومنافسة نقطية مشتعلة في الثواني الأخيرة.'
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
      'موسوعة جغرافية من أكثر من ١٨٠ دولة ومدينة بتلميحات متدرجة من الأصعب إلى الأوضح. اكتب إجابتك مبكراً لحصد أعلى نقاط قبل كشف بقية التلميحات.',
    howToPlaySteps: [
      'اقرأ التلميح الأول (بقيمة ١٠٠ نقطة) وحاول تخمين الدولة أو المدينة.',
      'استخدم قائمة الإكمال التلقائي الذكية أو اطلب تلميحاً إضافياً عند الحاجة.',
      'كل جولة تمنحك ٣ محاولات؛ احسم الجولات الخمس بأعلى رصيد نقاط.'
    ],
    majlisVibe:
      'متعة الاكتشاف الجغرافي وتحدي الذاكرة الثقافية مع اقتراحات ذكية فورية.'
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
      scoringNote: s.duelSummary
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
