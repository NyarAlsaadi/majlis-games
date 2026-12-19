export type HigherLowerMetricGroup =
  | 'area_km2'
  | 'height_m'
  | 'river_km'
  | 'year_ce'
  | 'space_diameter_km';

export interface HigherLowerItem {
  id: string;
  metricGroup: HigherLowerMetricGroup;
  title: string;
  subtitle: string;
  numericValue: number; // Strictly unique within its metricGroup
  unitDisplay: 'كم²' | 'متر' | 'كم' | 'م';
  shortFact: string;
  icon: string;
}

/**
 * 112 verified timeless/immutable Arabic comparison entries across 5 strictly
 * single-unit metric groups.
 *
 * Timeliness Policy:
 * - ZERO current populations, followers, net worth, market values, living ages,
 *   or mutable sports statistics.
 * - Strictly unique numericValue within every metricGroup (zero equal collisions).
 */
export const HIGHER_LOWER_ITEMS: readonly HigherLowerItem[] = [
  // ==========================================================================
  // 1. area_km2 — مساحة الدول (كم²) — 26 entries
  // ==========================================================================
  {
    id: 'area_russia',
    metricGroup: 'area_km2',
    title: 'روسيا',
    subtitle: 'أكبر دولة في العالم مساحةً',
    numericValue: 17098246,
    unitDisplay: 'كم²',
    shortFact: 'تمتد روسيا عبر ١١ منطقة زمنية وتغطي نحو ١١٪ من مساحة اليابسة.',
    icon: '🇷🇺'
  },
  {
    id: 'area_canada',
    metricGroup: 'area_km2',
    title: 'كندا',
    subtitle: 'ثاني أكبر دولة في العالم',
    numericValue: 9984670,
    unitDisplay: 'كم²',
    shortFact: 'تمتلك كندا أطول خط ساحلي في العالم بأكثر من ٢٠٢ ألف كم.',
    icon: '🇨🇦'
  },
  {
    id: 'area_usa',
    metricGroup: 'area_km2',
    title: 'الولايات المتحدة',
    subtitle: 'قوة قارية في أمريكا الشمالية',
    numericValue: 9833517,
    unitDisplay: 'كم²',
    shortFact: 'تضم ٥٠ ولاية متباينة من صحراء أريزونا إلى جليد ألاسكا.',
    icon: '🇺🇸'
  },
  {
    id: 'area_china',
    metricGroup: 'area_km2',
    title: 'الصين',
    subtitle: 'عملاق شرق آسيا',
    numericValue: 9596961,
    unitDisplay: 'كم²',
    shortFact: 'تشترك الصين في حدود برية مع ١٤ دولة مختلفة.',
    icon: '🇨🇳'
  },
  {
    id: 'area_brazil',
    metricGroup: 'area_km2',
    title: 'البرازيل',
    subtitle: 'أكبر دولة في أمريكا الجنوبية',
    numericValue: 8515767,
    unitDisplay: 'كم²',
    shortFact: 'تحتضن نحو ٦٠٪ من غابات الأمازون المطيرة.',
    icon: '🇧🇷'
  },
  {
    id: 'area_australia',
    metricGroup: 'area_km2',
    title: 'أستراليا',
    subtitle: 'الدولة القارة في نصف الكرة الجنوبي',
    numericValue: 7692024,
    unitDisplay: 'كم²',
    shortFact: 'هي الدولة الوحيدة التي تشغل قارة كاملة بمفردها.',
    icon: '🇦🇺'
  },
  {
    id: 'area_india',
    metricGroup: 'area_km2',
    title: 'الهند',
    subtitle: 'شبه قارة جنوب آسيا',
    numericValue: 3287263,
    unitDisplay: 'كم²',
    shortFact: 'تُعد سابع أكبر دولة في العالم وتحدها جبال الهيمالايا شمالاً.',
    icon: '🇮🇳'
  },
  {
    id: 'area_algeria',
    metricGroup: 'area_km2',
    title: 'الجزائر',
    subtitle: 'أكبر دولة عربية وأفريقية',
    numericValue: 2381741,
    unitDisplay: 'كم²',
    shortFact: 'تشكل الصحراء الكبرى أكثر من ٨٠٪ من إجمالي مساحتها.',
    icon: '🇩🇿'
  },
  {
    id: 'area_saudi',
    metricGroup: 'area_km2',
    title: 'المملكة العربية السعودية',
    subtitle: 'أكبر دولة في شبه الجزيرة العربية',
    numericValue: 2149690,
    unitDisplay: 'كم²',
    shortFact: 'ثاني أكبر دولة عربية وتضم أكبر صحراء رملية متصلة (الربع الخالي).',
    icon: '🇸🇦'
  },
  {
    id: 'area_mexico',
    metricGroup: 'area_km2',
    title: 'المكسيك',
    subtitle: 'بوابة أمريكا الوسطى',
    numericValue: 1964375,
    unitDisplay: 'كم²',
    shortFact: 'تطل على المحيط الهادئ شرقاً أو غرباً وعلى خليج المكسيك.',
    icon: '🇲🇽'
  },
  {
    id: 'area_indonesia',
    metricGroup: 'area_km2',
    title: 'إندونيسيا',
    subtitle: 'أكبر دولة أرخبيلية في العالم',
    numericValue: 1904569,
    unitDisplay: 'كم²',
    shortFact: 'تتكون إندونيسيا من أكثر من ١٧ ألف جزيرة استوائية.',
    icon: '🇮🇩'
  },
  {
    id: 'area_libya',
    metricGroup: 'area_km2',
    title: 'ليبيا',
    subtitle: 'رابع أكبر دولة في أفريقيا',
    numericValue: 1759540,
    unitDisplay: 'كم²',
    shortFact: 'تمتلك أطول ساحل عربي على البحر الأبيض المتوسط.',
    icon: '🇱🇾'
  },
  {
    id: 'area_egypt',
    metricGroup: 'area_km2',
    title: 'مصر',
    subtitle: 'أم الدنيا ومهد الحضارة',
    numericValue: 1002450,
    unitDisplay: 'كم²',
    shortFact: 'تربط مصر قارتي أفريقيا وآسيا عبر شبه جزيرة سيناء وقناة السويس.',
    icon: '🇪🇬'
  },
  {
    id: 'area_france',
    metricGroup: 'area_km2',
    title: 'فرنسا (الأوروبية)',
    subtitle: 'أكبر دولة في الاتحاد الأوروبي مساحةً',
    numericValue: 551695,
    unitDisplay: 'كم²',
    shortFact: 'تُعرف فرنسا البرية باسم «السداسي» نسبة إلى شكلها الجغرافي.',
    icon: '🇫🇷'
  },
  {
    id: 'area_spain',
    metricGroup: 'area_km2',
    title: 'إسبانيا',
    subtitle: 'قلب شبه الجزيرة الإيبيرية',
    numericValue: 505992,
    unitDisplay: 'كم²',
    shortFact: 'تقع على بُعد نحو ١٤ كم فقط من الساحل المغربي عند مضيق جبل طارق.',
    icon: '🇪🇸'
  },
  {
    id: 'area_sweden',
    metricGroup: 'area_km2',
    title: 'السويد',
    subtitle: 'أكبر دولة في الدول الإسكندنافية',
    numericValue: 450295,
    unitDisplay: 'كم²',
    shortFact: 'تغطي الغابات والبحيرات معظم مساحة السويد.',
    icon: '🇸🇪'
  },
  {
    id: 'area_morocco',
    metricGroup: 'area_km2',
    title: 'المغرب',
    subtitle: 'بلاد الأطلس والمحيط الأطلسي',
    numericValue: 446550,
    unitDisplay: 'كم²',
    shortFact: 'تطل المملكة المغربية على البحر المتوسط والمحيط الأطلسي معاً.',
    icon: '🇲🇦'
  },
  {
    id: 'area_iraq',
    metricGroup: 'area_km2',
    title: 'العراق',
    subtitle: 'بلاد الرافدين دجلة والفرات',
    numericValue: 438317,
    unitDisplay: 'كم²',
    shortFact: 'يحتضن العراق أقدم الحضارات الإنسانية في التاريخ كسومر وبابل.',
    icon: '🇮🇶'
  },
  {
    id: 'area_japan',
    metricGroup: 'area_km2',
    title: 'اليابان',
    subtitle: 'أرخبيل الشرق الأقصى',
    numericValue: 377975,
    unitDisplay: 'كم²',
    shortFact: 'تتشكل اليابان من ٤ جزر رئيسية وآلاف الجزر الجبلية الصغيرة.',
    icon: '🇯🇵'
  },
  {
    id: 'area_germany',
    metricGroup: 'area_km2',
    title: 'ألمانيا',
    subtitle: 'قلب أوروبا الوسطى',
    numericValue: 357022,
    unitDisplay: 'كم²',
    shortFact: 'تحد ألمانيا ٩ دول أوروبية مختلفة في موقع مركزي فريد.',
    icon: '🇩🇪'
  },
  {
    id: 'area_italy',
    metricGroup: 'area_km2',
    title: 'إيطاليا',
    subtitle: 'شبه الجزيرة الشهيرة بشكل الحذاء',
    numericValue: 301340,
    unitDisplay: 'كم²',
    shortFact: 'تقع دولتان مستقلتان بالكامل داخل أراضيها: الفاتيكان وسان مارينو.',
    icon: '🇮🇹'
  },
  {
    id: 'area_uk',
    metricGroup: 'area_km2',
    title: 'المملكة المتحدة',
    subtitle: 'جزيرة بريطانيا العظمى وأيرلندا الشمالية',
    numericValue: 242495,
    unitDisplay: 'كم²',
    shortFact: 'أصغر مساحةً من إيطاليا رغم شهرتها التاريخية العالمية الواسعة.',
    icon: '🇬🇧'
  },
  {
    id: 'area_jordan',
    metricGroup: 'area_km2',
    title: 'الأردن',
    subtitle: 'موطن البتراء والبحر الميت',
    numericValue: 89342,
    unitDisplay: 'كم²',
    shortFact: 'يقع جزء من ساحل البحر الميت — أخفض نقطة على اليابسة — في الأردن.',
    icon: '🇯🇴'
  },
  {
    id: 'area_uae',
    metricGroup: 'area_km2',
    title: 'الإمارات العربية المتحدة',
    subtitle: 'اتحاد السبع إمارات على الخليج',
    numericValue: 83600,
    unitDisplay: 'كم²',
    shortFact: 'تطل على الخليج العربي وبحر عُمان عبر ٧ إمارات متحدة.',
    icon: '🇦🇪'
  },
  {
    id: 'area_kuwait',
    metricGroup: 'area_km2',
    title: 'الكويت',
    subtitle: 'لؤلؤة شمال الخليج العربي',
    numericValue: 17818,
    unitDisplay: 'كم²',
    shortFact: 'تضم الكويت ٩ جزر بحرية أبرزها بوبيان وفيلكا.',
    icon: '🇰🇼'
  },
  {
    id: 'area_qatar',
    metricGroup: 'area_km2',
    title: 'قطر',
    subtitle: 'شبه جزيرة في قلب الخليج العربي',
    numericValue: 11586,
    unitDisplay: 'كم²',
    shortFact: 'تمتد شبه جزيرة قطر داخل مياه الخليج العربي بطول نحو ١٦٠ كم.',
    icon: '🇶🇦'
  },

  // ==========================================================================
  // 2. height_m — ارتفاع المعالم والجبال (متر) — 22 entries
  // ==========================================================================
  {
    id: 'h_everest',
    metricGroup: 'height_m',
    title: 'جبل إفرست',
    subtitle: 'أعلى قمة جبلية على وجه الأرض',
    numericValue: 8849,
    unitDisplay: 'متر',
    shortFact: 'اعتُمد الارتفاع الرسمي ٨٨٤٨.٨٦ متراً فوق سطح البحر عام ٢٠٢٠.',
    icon: '🏔️'
  },
  {
    id: 'h_k2',
    metricGroup: 'height_m',
    title: 'جبل K2 (جودوين أوستن)',
    subtitle: 'ثاني أعلى قمة جبلية في العالم',
    numericValue: 8611,
    unitDisplay: 'متر',
    shortFact: 'يقع في سلسلة كاراكورام ويُعد من أصعب القمم تسلقاً.',
    icon: '⛰️'
  },
  {
    id: 'h_kilimanjaro',
    metricGroup: 'height_m',
    title: 'جبل كليمنجارو',
    subtitle: 'أعلى قمة جبلية في أفريقيا',
    numericValue: 5895,
    unitDisplay: 'متر',
    shortFact: 'يقع في تنزانيا وهو أطول جبل مستقل غير متصل بسلسلة في العالم.',
    icon: '🌋'
  },
  {
    id: 'h_mont_blanc',
    metricGroup: 'height_m',
    title: 'جبل مونت بلان',
    subtitle: 'أعلى قمة في جبال الألب',
    numericValue: 4808,
    unitDisplay: 'متر',
    shortFact: 'يمتد على الحدود الفرنسية الإيطالية ويغطيه الجليد طوال العام.',
    icon: '🏔️'
  },
  {
    id: 'h_toubkal',
    metricGroup: 'height_m',
    title: 'جبل توبقال',
    subtitle: 'أعلى قمة جبلية في العالم العربي',
    numericValue: 4167,
    unitDisplay: 'متر',
    shortFact: 'يقع في سلسلة جبال الأطلس الكبير بالمغرب.',
    icon: '⛰️'
  },
  {
    id: 'h_fuji',
    metricGroup: 'height_m',
    title: 'جبل فوجي',
    subtitle: 'الرمز البركاني الأشهر لليابان',
    numericValue: 3776,
    unitDisplay: 'متر',
    shortFact: 'مخروطه البركاني المتماثل جعله من أشهر معالم آسيا.',
    icon: '🗻'
  },
  {
    id: 'h_sawda',
    metricGroup: 'height_m',
    title: 'جبل السودة (عسير)',
    subtitle: 'أعلى قمة في المملكة العربية السعودية',
    numericValue: 3015,
    unitDisplay: 'متر',
    shortFact: 'تكسوه غابات العرعر والضباب صيفاً بالقرب من مدينة أبها.',
    icon: '🌲'
  },
  {
    id: 'h_jabal_shams',
    metricGroup: 'height_m',
    title: 'جبل شمس (عُمان)',
    subtitle: 'أعلى قمة في جبال الحجر',
    numericValue: 3009,
    unitDisplay: 'متر',
    shortFact: 'يُعد أعلى قمة في شرق شبه الجزيرة العربية.',
    icon: '⛰️'
  },
  {
    id: 'h_olympus',
    metricGroup: 'height_m',
    title: 'جبل أوليمبوس (اليونان)',
    subtitle: 'أعلى جبل في اليونان',
    numericValue: 2917,
    unitDisplay: 'متر',
    shortFact: 'سلسلة جبلية شهيرة مطلة على بحر إيجه في شمال اليونان.',
    icon: '🏛️'
  },
  {
    id: 'h_sinai',
    metricGroup: 'height_m',
    title: 'جبل كاترين (سيناء)',
    subtitle: 'أعلى قمة جبلية في مصر',
    numericValue: 2629,
    unitDisplay: 'متر',
    shortFact: 'تُغطى قمته بالثلوج أحياناً خلال فصل الشتاء في جنوب سيناء.',
    icon: '⛰️'
  },
  {
    id: 'h_burj_khalifa',
    metricGroup: 'height_m',
    title: 'برج خليفة (دبي)',
    subtitle: 'أطول ناطحة سحاب في العالم',
    numericValue: 828,
    unitDisplay: 'متر',
    shortFact: 'يضم ١٦٣ طابقاً مأهولاً واستغرق بناؤه نحو ٦ سنوات.',
    icon: '🏙️'
  },
  {
    id: 'h_merdeka_118',
    metricGroup: 'height_m',
    title: 'برج ميرديكا ١١٨ (ماليزيا)',
    subtitle: 'ثاني أطول برج في العالم',
    numericValue: 679,
    unitDisplay: 'متر',
    shortFact: 'يقع في كوالالمبور ويتفوق بارتفاعه على برج شنغهاي.',
    icon: '🏢'
  },
  {
    id: 'h_shanghai_tower',
    metricGroup: 'height_m',
    title: 'برج شنغهاي (الصين)',
    subtitle: 'أطول برج ملتوٍ في العالم',
    numericValue: 632,
    unitDisplay: 'متر',
    shortFact: 'تصميمه الحلزوني يقلل ضغط الرياح العاتية بنسبة ٢٤٪.',
    icon: '🗼'
  },
  {
    id: 'h_makkah_clock',
    metricGroup: 'height_m',
    title: 'برج الساعة (مكة المكرمة)',
    subtitle: 'أعلى ساعة برجية في العالم',
    numericValue: 601,
    unitDisplay: 'متر',
    shortFact: 'يبلغ قطر كل واجهة من واجهات الساعة الأربع ٤٣ متراً.',
    icon: '🕋'
  },
  {
    id: 'h_cn_tower',
    metricGroup: 'height_m',
    title: 'برج CN (تورونتو)',
    subtitle: 'برج الاتصالات الشهير في كندا',
    numericValue: 553,
    unitDisplay: 'متر',
    shortFact: 'ظل أطول مبنى قائم بذاته في العالم لأكثر من ٣٠ عاماً.',
    icon: '📡'
  },
  {
    id: 'h_taipei_101',
    metricGroup: 'height_m',
    title: 'برج تايبيه ١٠١',
    subtitle: 'أيقونة الهندسة المضادة للزلازل',
    numericValue: 508,
    unitDisplay: 'متر',
    shortFact: 'يحتوي على كرة فولاذية ضخمة معلقة لموازنة حركة الرياح والزلازل.',
    icon: '🏢'
  },
  {
    id: 'h_empire_state',
    metricGroup: 'height_m',
    title: 'مبنى إمباير ستيت (نيويورك)',
    subtitle: 'معلم أمريكي كلاسيكي من ١٩٣١',
    numericValue: 443,
    unitDisplay: 'متر',
    shortFact: 'شُيّد في زمن قياسي لم يتجاوز ٤١٠ أيام عمل.',
    icon: '🗽'
  },
  {
    id: 'h_eiffel',
    metricGroup: 'height_m',
    title: 'برج إيفل (باريس)',
    subtitle: 'السيدة الحديدية في قلب فرنسا',
    numericValue: 330,
    unitDisplay: 'متر',
    shortFact: 'يزداد ارتفاعه نحو ١٥ سم صيفاً بسبب تمدد الحديد بالحرارة.',
    icon: '🗼'
  },
  {
    id: 'h_kingdom_tower',
    metricGroup: 'height_m',
    title: 'برج المملكة (الرياض)',
    subtitle: 'أيقونة العاصمة السعودية',
    numericValue: 302,
    unitDisplay: 'متر',
    shortFact: 'يشتهر بقوسه السماوي وجسر المشاهدة الزجاجي في القمة.',
    icon: '🏙️'
  },
  {
    id: 'h_great_pyramid',
    metricGroup: 'height_m',
    title: 'الهرم الأكبر (خوفو)',
    subtitle: 'العجيبة الباقية من عجائب العالم القديم',
    numericValue: 138,
    unitDisplay: 'متر',
    shortFact: 'بُني أصلاً بارتفاع ١٤٦ متراً قبل تآكل قمته الحجرية عبر الآلاف من السنين.',
    icon: '🔺'
  },
  {
    id: 'h_statue_liberty',
    metricGroup: 'height_m',
    title: 'تمثال الحرية (مع القاعدة)',
    subtitle: 'هدية فرنسا إلى نيويورك ١٨٨٦',
    numericValue: 93,
    unitDisplay: 'متر',
    shortFact: 'يبلغ ارتفاع التمثال وحده ٤٦ متراً، ومع القاعدة الحجرية ٩٣ متراً.',
    icon: '🗽'
  },
  {
    id: 'h_leaning_pisa',
    metricGroup: 'height_m',
    title: 'برج بيزا المائل (إيطاليا)',
    subtitle: 'برج الجرس الرخامي الشهير بميلانه',
    numericValue: 56,
    unitDisplay: 'متر',
    shortFact: 'أكثر شهرة من ناطحات سحاب كثيرة لكنه أقصر من تمثال الحرية!',
    icon: '🇮🇹'
  },

  // ==========================================================================
  // 3. river_km — طول الأنهار (كم) — 20 entries
  // ==========================================================================
  {
    id: 'r_nile',
    metricGroup: 'river_km',
    title: 'نهر النيل',
    subtitle: 'شريان الحياة في شرق أفريقيا ومصر',
    numericValue: 6650,
    unitDisplay: 'كم',
    shortFact: 'يمر عبر ١١ دولة أفريقية ويصب في البحر الأبيض المتوسط.',
    icon: '🌊'
  },
  {
    id: 'r_amazon',
    metricGroup: 'river_km',
    title: 'نهر الأمازون',
    subtitle: 'أغزر أنهار الأرض تدفقاً للمياه',
    numericValue: 6400,
    unitDisplay: 'كم',
    shortFact: 'يضخ الأمازون في المحيط الأطلسي قرابة ٢٠٪ من مياه أنهار العالم مجتمعة.',
    icon: '🌳'
  },
  {
    id: 'r_yangtze',
    metricGroup: 'river_km',
    title: 'نهر اليانغتسي',
    subtitle: 'أطول نهر في قارة آسيا',
    numericValue: 6300,
    unitDisplay: 'كم',
    shortFact: 'يجري بالكامل داخل أراضي الصين ويُعد ثالث أطول أنهار الأرض.',
    icon: '🐉'
  },
  {
    id: 'r_mississippi',
    metricGroup: 'river_km',
    title: 'نهر المسيسيبي – ميزوري',
    subtitle: 'أضخم نظام نهري في أمريكا الشمالية',
    numericValue: 6275,
    unitDisplay: 'كم',
    shortFact: 'يعبر القلب الزراعي للولايات المتحدة ليصب في خليج المكسيك.',
    icon: '🚢'
  },
  {
    id: 'r_yellow',
    metricGroup: 'river_km',
    title: 'النهر الأصفر (هوانغ هي)',
    subtitle: 'مهد الحضارة الصينية القديمة',
    numericValue: 5464,
    unitDisplay: 'كم',
    shortFact: 'يستمد لونه الأصفر المميز من الرواسب الطميية التي يحملها.',
    icon: '🇨🇳'
  },
  {
    id: 'r_congo',
    metricGroup: 'river_km',
    title: 'نهر الكونغو',
    subtitle: 'أعمق نهر مكتشف في العالم',
    numericValue: 4700,
    unitDisplay: 'كم',
    shortFact: 'هو النهر الرئيسي الوحيد الذي يعبر خط الاستواء مرتين في مساره.',
    icon: '🌍'
  },
  {
    id: 'r_mekong',
    metricGroup: 'river_km',
    title: 'نهر ميكونغ',
    subtitle: 'شريان جنوب شرق آسيا',
    numericValue: 4350,
    unitDisplay: 'كم',
    shortFact: 'يعبر ٦ دول آسيوية بدءاً من هضبة التبت حتى دلتا فيتنام.',
    icon: '🛶'
  },
  {
    id: 'r_niger',
    metricGroup: 'river_km',
    title: 'نهر النيجر',
    subtitle: 'أكبر أنهار غرب أفريقيا',
    numericValue: 4180,
    unitDisplay: 'كم',
    shortFact: 'يشكل قوساً مذهلاً يقترب من الصحراء الكبرى قبل الانحدار نحو المحيط.',
    icon: '🌊'
  },
  {
    id: 'r_volga',
    metricGroup: 'river_km',
    title: 'نهر الفولغا',
    subtitle: 'أطول نهر في قارة أوروبا',
    numericValue: 3530,
    unitDisplay: 'كم',
    shortFact: 'يصب في بحر قزوين المغلق وهو أكبر بحيرة مالحة في العالم.',
    icon: '🏞️'
  },
  {
    id: 'r_indus',
    metricGroup: 'river_km',
    title: 'نهر السند',
    subtitle: 'نهر الحضارة القديمة في جنوب آسيا',
    numericValue: 3180,
    unitDisplay: 'كم',
    shortFact: 'ينبع من قرب جبال التبت ويقطع باكستان طولياً إلى بحر العرب.',
    icon: '💧'
  },
  {
    id: 'r_danube',
    metricGroup: 'river_km',
    title: 'نهر الدانوب',
    subtitle: 'ثاني أطول أنهار أوروبا',
    numericValue: 2850,
    unitDisplay: 'كم',
    shortFact: 'يمر عبر ٤ عواصم أوروبية مختلفة: فيينا وبراتيسلافا وبودابست وبلغراد.',
    icon: '🎻'
  },
  {
    id: 'r_euphrates',
    metricGroup: 'river_km',
    title: 'نهر الفرات',
    subtitle: 'أطول أنهار غرب آسيا والشرق الأوسط',
    numericValue: 2800,
    unitDisplay: 'كم',
    shortFact: 'يمر عبر تركيا وسوريا والعراق قبل التقائه بدجلة في شط العرب.',
    icon: '🌾'
  },
  {
    id: 'r_zambezi',
    metricGroup: 'river_km',
    title: 'نهر زامبيزي',
    subtitle: 'موطن شلالات فيكتوريا العظيمة',
    numericValue: 2574,
    unitDisplay: 'كم',
    shortFact: 'ينحدر عبر شلالات فيكتوريا التي تُعد من أكبر ستائر الماء على الأرض.',
    icon: '💦'
  },
  {
    id: 'r_ganges',
    metricGroup: 'river_km',
    title: 'نهر الغانج',
    subtitle: 'أشهر أنهار شمال الهند وبنغلاديش',
    numericValue: 2525,
    unitDisplay: 'كم',
    shortFact: 'يشترك مع نهر براهمابوترا في تكوين أكبر دلتا نهرية بالعالم.',
    icon: '🌊'
  },
  {
    id: 'r_tigris',
    metricGroup: 'river_km',
    title: 'نهر دجلة',
    subtitle: 'التوأم الشرقي لنهر الفرات',
    numericValue: 1850,
    unitDisplay: 'كم',
    shortFact: 'يخترق العاصمة العراقية بغداد وهو أقصر من الفرات لكنه أسرع جرياناً.',
    icon: '🇮🇶'
  },
  {
    id: 'r_rhine',
    metricGroup: 'river_km',
    title: 'نهر الراين',
    subtitle: 'الشريان التجاري لأوروبا الغربية',
    numericValue: 1230,
    unitDisplay: 'كم',
    shortFact: 'يعبر سويسرا وألمانيا وهولندا ويحمل كثافة ملاحية تاريخية عالية.',
    icon: '🏰'
  },
  {
    id: 'r_loire',
    metricGroup: 'river_km',
    title: 'نهر لوار',
    subtitle: 'أطول نهر في فرنسا',
    numericValue: 1006,
    unitDisplay: 'كم',
    shortFact: 'يشتهر وادي لوار بمئات القصور التاريخية المطلة على ضفافه.',
    icon: '🇫🇷'
  },
  {
    id: 'r_seine',
    metricGroup: 'river_km',
    title: 'نهر السين',
    subtitle: 'النهر الرومانسي العابر لباريس',
    numericValue: 777,
    unitDisplay: 'كم',
    shortFact: 'يجري عبر قلب العاصمة الفرنسية ويصب في بحر المانش.',
    icon: '🌉'
  },
  {
    id: 'r_thames',
    metricGroup: 'river_km',
    title: 'نهر التايمز',
    subtitle: 'النهر التاريخي العابر للندن',
    numericValue: 346,
    unitDisplay: 'كم',
    shortFact: 'رغم شهرته العالمية الهائلة إلا أنه أقصر بكثير من دجلة أو الراين!',
    icon: '🇬🇧'
  },
  {
    id: 'r_jordan',
    metricGroup: 'river_km',
    title: 'نهر الأردن',
    subtitle: 'النهر الشهير في بلاد الشام',
    numericValue: 251,
    unitDisplay: 'كم',
    shortFact: 'يجري نحو أخفض بقعة على سطح اليابسة ليصب في البحر الميت.',
    icon: '🇯🇴'
  },

  // ==========================================================================
  // 4. year_ce — تاريخ الاختراعات والمعالم (سنة م) — 26 entries
  // ==========================================================================
  {
    id: 'y_gutenberg',
    metricGroup: 'year_ce',
    title: 'اختراع المطبعة لغوتنبرغ',
    subtitle: 'ثورة نشر الكتب في أوروبا',
    numericValue: 1440,
    unitDisplay: 'م',
    shortFact: 'أتاحت الحروف المعدنية المتحركة طباعة الكتب بسرعة لم يسبق لها مثيل.',
    icon: '📜'
  },
  {
    id: 'y_taj_mahal',
    metricGroup: 'year_ce',
    title: 'اكتمال بناء تاج محل',
    subtitle: 'تحفة الرخام الأبيض في الهند',
    numericValue: 1648,
    unitDisplay: 'م',
    shortFact: 'استغرق تشييد الضريح والمجمع المحيط به أكثر من ٢٠ عاماً.',
    icon: '🕌'
  },
  {
    id: 'y_steam_watt',
    metricGroup: 'year_ce',
    title: 'تطوير المحرك البخاري لجيمس واط',
    subtitle: 'شرارة الثورة الصناعية الأولى',
    numericValue: 1769,
    unitDisplay: 'م',
    shortFact: 'أحدث نقلة كبرى في المصانع والقطارات والسفن البخارية.',
    icon: '🚂'
  },
  {
    id: 'y_suez_canal',
    metricGroup: 'year_ce',
    title: 'افتتاح قناة السويس للملاحة',
    subtitle: 'ربط البحر الأحمر بالمتوسط',
    numericValue: 1869,
    unitDisplay: 'م',
    shortFact: 'اختصرت رحلة السفن بين آسيا وأوروبا بآلاف الكيلومترات.',
    icon: '🚢'
  },
  {
    id: 'y_telephone',
    metricGroup: 'year_ce',
    title: 'براءة اختراع الهاتف (بيل)',
    subtitle: 'أول اتصال صوتي عبر الأسلاك',
    numericValue: 1876,
    unitDisplay: 'م',
    shortFact: 'سجّل ألكسندر غراهام بيل براءة الاختراع في مارس ١٨٧٦م.',
    icon: '☎️'
  },
  {
    id: 'y_lightbulb',
    metricGroup: 'year_ce',
    title: 'المصباح الكهربائي العملي (إديسون)',
    subtitle: 'إضاءة المنازل والشوارع كهربائياً',
    numericValue: 1879,
    unitDisplay: 'م',
    shortFact: 'اختبر توماس إديسون مئات الفتائل حتى نجح الفتيل طويل العمر.',
    icon: '💡'
  },
  {
    id: 'y_benz_car',
    metricGroup: 'year_ce',
    title: 'أول سيارة تعمل بالبنزين (بنز)',
    subtitle: 'بداية عصر السيارات الحديثة',
    numericValue: 1886,
    unitDisplay: 'م',
    shortFact: 'سارت مركبة كارل بنز الأولى على ٣ عجلات فقط.',
    icon: '🚗'
  },
  {
    id: 'y_eiffel_built',
    metricGroup: 'year_ce',
    title: 'افتتاح برج إيفل في باريس',
    subtitle: 'أيقونة المعرض العالمي بفرنسا',
    numericValue: 1889,
    unitDisplay: 'م',
    shortFact: 'بُني أصلاً ليكون معلماً مؤقتاً لمدة ٢٠ عاماً فقط!',
    icon: '🗼'
  },
  {
    id: 'y_modern_olympics',
    metricGroup: 'year_ce',
    title: 'أول ألعاب أولمبية حديثة (أثينا)',
    subtitle: 'إحياء الأولمبياد عالمياً',
    numericValue: 1896,
    unitDisplay: 'م',
    shortFact: 'شاركت فيها ١٤ دولة فقط وتُقام كل ٤ سنوات منذ ذلك الحين.',
    icon: '🏅'
  },
  {
    id: 'y_wright_flight',
    metricGroup: 'year_ce',
    title: 'أول طيران ناجح للأخوين رايت',
    subtitle: 'بداية عصر الطيران المأهول',
    numericValue: 1903,
    unitDisplay: 'م',
    shortFact: 'استمرت أول رحلة جوية في كيتي هوك ١٢ ثانية فقط لمسافة ٣٦ متراً.',
    icon: '✈️'
  },
  {
    id: 'y_fifa',
    metricGroup: 'year_ce',
    title: 'تأسيس الاتحاد الدولي لكرة القدم (FIFA)',
    subtitle: 'المظلة العالمية لكرة القدم',
    numericValue: 1904,
    unitDisplay: 'م',
    shortFact: 'تأسس الفيفا في باريس على يد ٧ اتحادات أوروبية فقط.',
    icon: '⚽'
  },
  {
    id: 'y_tv_demo',
    metricGroup: 'year_ce',
    title: 'أول عرض تلفزيوني حي (بيرد)',
    subtitle: 'ولادة الشاشة المنزلية',
    numericValue: 1926,
    unitDisplay: 'م',
    shortFact: 'عرض جون لوجي بيرد أول صورة متحركة بالأبيض والأسود في لندن.',
    icon: '📺'
  },
  {
    id: 'y_penicillin',
    metricGroup: 'year_ce',
    title: 'اكتشاف البنسلين (ألكسندر فلمنغ)',
    subtitle: 'أول مضاد حيوي غيّر الطب',
    numericValue: 1928,
    unitDisplay: 'م',
    shortFact: 'جاء الاكتشاف مصادفة عندما لاحظ فلمنغ أثراً لفطر يوقف نمو البكتيريا.',
    icon: '💊'
  },
  {
    id: 'y_world_cup',
    metricGroup: 'year_ce',
    title: 'إقامة أول بطولة كأس عالم',
    subtitle: 'النسخة الأولى في الأوروغواي',
    numericValue: 1930,
    unitDisplay: 'م',
    shortFact: 'شارك فيها ١٣ منتخباً وتوّجت الأوروغواي المستضيفة باللقب.',
    icon: '🏆'
  },
  {
    id: 'y_saudi_unification',
    metricGroup: 'year_ce',
    title: 'توحيد المملكة العربية السعودية',
    subtitle: 'إعلان الملك عبدالعزيز توحيد المملكة',
    numericValue: 1932,
    unitDisplay: 'م',
    shortFact: 'صدر المرسوم الملكي بتوحيد أرجاء المملكة في ٢٣ سبتمبر ١٩٣٢م.',
    icon: '🇸🇦'
  },
  {
    id: 'y_saudi_oil',
    metricGroup: 'year_ce',
    title: 'اكتشاف النفط تجارياً بالدمام (بئر ٧)',
    subtitle: 'نقطة تحول في تاريخ المنطقة',
    numericValue: 1938,
    unitDisplay: 'م',
    shortFact: 'تدفق النفط من بئر الخير (الدمام ٧) بكميات تجارية في مارس ١٩٣٨م.',
    icon: '🛢️'
  },
  {
    id: 'y_sputnik',
    metricGroup: 'year_ce',
    title: 'إطلاق أول قمر صناعي (سبوتنيك ١)',
    subtitle: 'بداية سباق الفضاء العالمي',
    numericValue: 1957,
    unitDisplay: 'م',
    shortFact: 'أرسل نبضات راديوية منتظمة أثناء دورانه حول الأرض لمدة ٣ أسابيع.',
    icon: '🛰️'
  },
  {
    id: 'y_moon_landing',
    metricGroup: 'year_ce',
    title: 'هبوط الإنسان على سطح القمر',
    subtitle: 'رحلة أبولو ١١ التاريخية',
    numericValue: 1969,
    unitDisplay: 'م',
    shortFact: 'أصبحت خطوات نيل أرمسترونغ الأولى على القمر حدثاً مشاهداً عالمياً.',
    icon: '🌕'
  },
  {
    id: 'y_first_email',
    metricGroup: 'year_ce',
    title: 'إرسال أول بريد إلكتروني بالرمز @',
    subtitle: 'ميلاد المراسلة الرقمية',
    numericValue: 1971,
    unitDisplay: 'م',
    shortFact: 'اختار راي توملينسون رمز @ للفصل بين اسم المستخدم واسم الجهاز.',
    icon: '📧'
  },
  {
    id: 'y_arab_astronaut',
    metricGroup: 'year_ce',
    title: 'أول رائد فضاء عربي (الأمير سلطان)',
    subtitle: 'رحلة المكوك ديسكفري',
    numericValue: 1985,
    unitDisplay: 'م',
    shortFact: 'أصبح الأمير سلطان بن سلمان أول عربي ومسلم يصل إلى الفضاء.',
    icon: '👨‍🚀'
  },
  {
    id: 'y_www_public',
    metricGroup: 'year_ce',
    title: 'إتاحة شبكة الويب (WWW) للعامة',
    subtitle: 'بداية الإنترنت كما نعرفه اليوم',
    numericValue: 1991,
    unitDisplay: 'م',
    shortFact: 'أطلق تيم بيرنرز لي الشبكة العالمية مجاناً لتصبح متاحة للجميع.',
    icon: '🌐'
  },
  {
    id: 'y_google_founded',
    metricGroup: 'year_ce',
    title: 'تأسيس محرك البحث جوجل',
    subtitle: 'الانطلاقة من مرآب في كاليفورنيا',
    numericValue: 1998,
    unitDisplay: 'م',
    shortFact: 'أسسه لاري بيج وسيرجي برين أثناء دراستهما في جامعة ستانفورد.',
    icon: '🔎'
  },
  {
    id: 'y_youtube',
    metricGroup: 'year_ce',
    title: 'إطلاق منصة يوتيوب',
    subtitle: 'بداية مشاركة الفيديو على نطاق واسع',
    numericValue: 2005,
    unitDisplay: 'م',
    shortFact: 'لم يتجاوز طول أول فيديو مرفوع على المنصة ١٩ ثانية.',
    icon: '▶️'
  },
  {
    id: 'y_first_iphone',
    metricGroup: 'year_ce',
    title: 'إطلاق أول هاتف آيفون',
    subtitle: 'ثورة الهواتف الذكية باللمس',
    numericValue: 2007,
    unitDisplay: 'م',
    shortFact: 'أحدث نقلة جذرية جمعت الهاتف والمتصفح والمشغل في شاشة لمسية واحدة.',
    icon: '📱'
  },
  {
    id: 'y_burj_khalifa_open',
    metricGroup: 'year_ce',
    title: 'افتتاح برج خليفة في دبي',
    subtitle: 'تسجيل الرقم القياسي العالمي للارتفاع',
    numericValue: 2010,
    unitDisplay: 'م',
    shortFact: 'افتُتح رسمياً في الرابع من يناير ٢٠١٠م بارتفاع ٨٢٨ متراً.',
    icon: '🏙️'
  },
  {
    id: 'y_jwst_launch',
    metricGroup: 'year_ce',
    title: 'إطلاق تلسكوب جيمس ويب الفضائي',
    subtitle: 'أقوى مرصد فضائي للأشعة تحت الحمراء',
    numericValue: 2021,
    unitDisplay: 'م',
    shortFact: 'أُطلق في ديسمبر ٢٠٢١م لرصد أولى المجرات في الكون المبكر.',
    icon: '🔭'
  },

  // ==========================================================================
  // 5. space_diameter_km — أقطار الكواكب والأقمار (كم) — 18 entries
  // ==========================================================================
  {
    id: 'sp_sun',
    metricGroup: 'space_diameter_km',
    title: 'الشمس',
    subtitle: 'النجم المركزي للمجموعة الشمسية',
    numericValue: 1392700,
    unitDisplay: 'كم',
    shortFact: 'يتسع حجم الشمس لأكثر من مليون كوكب بحجم الأرض بداخلها.',
    icon: '☀️'
  },
  {
    id: 'sp_jupiter',
    metricGroup: 'space_diameter_km',
    title: 'كوكب المشتري',
    subtitle: 'أضخم كواكب المجموعة الشمسية',
    numericValue: 139820,
    unitDisplay: 'كم',
    shortFact: 'يعادل قطر المشتري نحو ١١ ضعف قطر كوكب الأرض.',
    icon: '🪐'
  },
  {
    id: 'sp_saturn',
    metricGroup: 'space_diameter_km',
    title: 'كوكب زحل',
    subtitle: 'سيد الحلقات الجليدية المهيبة',
    numericValue: 116460,
    unitDisplay: 'كم',
    shortFact: 'رغم ضخامته إلا أن متوسط كثافته أقل من كثافة الماء!',
    icon: '🪐'
  },
  {
    id: 'sp_uranus',
    metricGroup: 'space_diameter_km',
    title: 'كوكب أورانوس',
    subtitle: 'العملاق الجليدي المائل على جانبه',
    numericValue: 50724,
    unitDisplay: 'كم',
    shortFact: 'يميل محور دورانه بنحو ٩٨ درجة وكأنه يتدحرج في مداره.',
    icon: '🔵'
  },
  {
    id: 'sp_neptune',
    metricGroup: 'space_diameter_km',
    title: 'كوكب نبتون',
    subtitle: 'أبعد كوكب رئيسي عن الشمس',
    numericValue: 49244,
    unitDisplay: 'كم',
    shortFact: 'يُعد أول كوكب يُكتشف عبر الحسابات الرياضية قبل رصده بالتلسكوب.',
    icon: '💙'
  },
  {
    id: 'sp_earth',
    metricGroup: 'space_diameter_km',
    title: 'كوكب الأرض',
    subtitle: 'أكبر الكواكب الصخرية في مجموعتنا',
    numericValue: 12742,
    unitDisplay: 'كم',
    shortFact: 'الكوكب الوحيد المعروف باحتضانه للحياة والماء السائل على سطحه.',
    icon: '🌍'
  },
  {
    id: 'sp_venus',
    metricGroup: 'space_diameter_km',
    title: 'كوكب الزهرة',
    subtitle: 'توأم الأرض من حيث الحجم',
    numericValue: 12104,
    unitDisplay: 'كم',
    shortFact: 'يدور حول محوره بعكس اتجاه معظم الكواكب وهو أشدها حرارة.',
    icon: '🟡'
  },
  {
    id: 'sp_mars',
    metricGroup: 'space_diameter_km',
    title: 'كوكب المريخ',
    subtitle: 'الكوكب الأحمر',
    numericValue: 6779,
    unitDisplay: 'كم',
    shortFact: 'قطر المريخ يقارب نصف قطر كوكب الأرض تقريباً.',
    icon: '🔴'
  },
  {
    id: 'sp_ganymede',
    metricGroup: 'space_diameter_km',
    title: 'قمر غانيميد (المشتري)',
    subtitle: 'أكبر قمر في المجموعة الشمسية',
    numericValue: 5268,
    unitDisplay: 'كم',
    shortFact: 'مفاجأة فلكية: قمر غانيميد أكبر قطراً من كوكب عطارد نفسه!',
    icon: '🌑'
  },
  {
    id: 'sp_titan',
    metricGroup: 'space_diameter_km',
    title: 'قمر تيتان (زحل)',
    subtitle: 'أكبر أقمار زحل وذو غلاف جوي كثيف',
    numericValue: 5150,
    unitDisplay: 'كم',
    shortFact: 'يمتلك غلافاً جوياً سميكاً وبحيرات سائلة من الميثان.',
    icon: '🟠'
  },
  {
    id: 'sp_mercury',
    metricGroup: 'space_diameter_km',
    title: 'كوكب عطارد',
    subtitle: 'أصغر كوكب رئيسي وأقربها للشمس',
    numericValue: 4879,
    unitDisplay: 'كم',
    shortFact: 'أصغر من قمري غانيميد وتيتان، ويكمل دورته حول الشمس في ٨٨ يوماً.',
    icon: '⚪'
  },
  {
    id: 'sp_callisto',
    metricGroup: 'space_diameter_km',
    title: 'قمر كاليستو (المشتري)',
    subtitle: 'أقدم أسطح المجموعة الشمسية فوهاتٍ',
    numericValue: 4821,
    unitDisplay: 'كم',
    shortFact: 'يعادل قطره تقريباً ٩٩٪ من قطر كوكب عطارد.',
    icon: '🌑'
  },
  {
    id: 'sp_io',
    metricGroup: 'space_diameter_km',
    title: 'قمر آيو (المشتري)',
    subtitle: 'أنشط الأجرام البركانية بالنظام الشمسي',
    numericValue: 3643,
    unitDisplay: 'كم',
    shortFact: 'يضم أكثر من ٤٠٠ بركان نشط بفعل جاذبية المشتري الهائلة.',
    icon: '🌋'
  },
  {
    id: 'sp_moon',
    metricGroup: 'space_diameter_km',
    title: 'القمر (تابع الأرض)',
    subtitle: 'أقرب جرم سماوي إلينا',
    numericValue: 3474,
    unitDisplay: 'كم',
    shortFact: 'يعادل قطر القمر نحو ربع قطر كوكب الأرض تقريباً.',
    icon: '🌕'
  },
  {
    id: 'sp_europa',
    metricGroup: 'space_diameter_km',
    title: 'قمر أوروبا (المشتري)',
    subtitle: 'عالم جليدي يخفي محيطاً شاسعاً',
    numericValue: 3122,
    unitDisplay: 'كم',
    shortFact: 'يُعتقد بوجود محيط مائي مالح عميق أسفل قشرته الجليدية.',
    icon: '🧊'
  },
  {
    id: 'sp_triton',
    metricGroup: 'space_diameter_km',
    title: 'قمر تريتون (نبتون)',
    subtitle: 'أكبر أقمار نبتون وأبردها',
    numericValue: 2707,
    unitDisplay: 'كم',
    shortFact: 'يدور عكس اتجاه دوران كوكب نبتون حول نفسه.',
    icon: '❄️'
  },
  {
    id: 'sp_pluto',
    metricGroup: 'space_diameter_km',
    title: 'الكوكب القزم بلوتو',
    subtitle: 'أشهر أجرام حزام كايبر الجليدية',
    numericValue: 2377,
    unitDisplay: 'كم',
    shortFact: 'قطر بلوتو أصغر من قطر قمر الأرض بنحو ألف كيلومتر!',
    icon: '🪐'
  },
  {
    id: 'sp_ceres',
    metricGroup: 'space_diameter_km',
    title: 'الكوكب القزم سيريس',
    subtitle: 'أكبر جرم في حزام الكويكبات',
    numericValue: 940,
    unitDisplay: 'كم',
    shortFact: 'يقع بين مداري المريخ والمشتري ويمثل ثلث كتلة حزام الكويكبات.',
    icon: '🪨'
  }
];
