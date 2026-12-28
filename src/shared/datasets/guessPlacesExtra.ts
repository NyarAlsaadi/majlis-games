import type { GuessPlaceItem } from './guessPlaces';

/**
 * Rich Arabic & English spelling aliases merged onto existing GUESS_PLACES entries by ID.
 * Enables seamless typing like KSA, UAE, Egypt, Brazil, Ronaldo, الدون, Messi, ليونيل ميسي, etc.
 */
export const EXTRA_GUESS_ALIASES: Record<string, string[]> = {
  // دول الخليج والشرق الأوسط
  saudi_arabia: ['KSA', 'Saudi', 'Saudi Arabia', 'السعودية العربية', 'مملكة السعودية'],
  uae: ['UAE', 'Emirates', 'United Arab Emirates', 'الامارات', 'امارات', 'الإمارات'],
  kuwait: ['Kuwait', 'دولة الكويت', 'كويت'],
  qatar: ['Qatar', 'دولة قطر'],
  oman: ['Oman', 'سلطنة عمان', 'عمان'],
  bahrain: ['Bahrain', 'مملكة البحرين', 'بحرين'],
  riyadh: ['Riyadh', 'رياض'],
  jeddah: ['Jeddah', 'Jiddah', 'جده'],
  makkah: ['Makkah', 'Mecca', 'مكه', 'مكة'],
  madinah: ['Madinah', 'Medina', 'المدينه', 'مدينة الرسول'],
  dubai: ['Dubai', 'دبى'],
  abudhabi: ['Abu Dhabi', 'ابو ظبي', 'أبو ظبي'],
  doha: ['Doha', 'دوحه', 'الدوحه'],
  muscat: ['Muscat'],
  // دول عربية وعالمية شهيرة
  egypt: ['Egypt', 'جمهورية مصر العربية', 'مصر أم الدنيا'],
  morocco: ['Morocco', 'المملكة المغربية', 'مغرب'],
  jordan: ['Jordan', 'الأردن', 'اردن', 'المملكة الأردنية'],
  iraq: ['Iraq', 'عراق', 'جمهورية العراق'],
  syria: ['Syria', 'سوريه', 'سورية'],
  lebanon: ['Lebanon', 'لبنان'],
  tunisia: ['Tunisia', 'تونس الخضراء'],
  algeria: ['Algeria', 'جزائر'],
  yemen: ['Yemen', 'يمن'],
  sudan: ['Sudan', 'سودان'],
  palestine: ['Palestine', 'فلسطين'],
  turkey: ['Turkey', 'Turkiye', 'تركيا'],
  japan: ['Japan', 'اليابان', 'كوكب اليابان'],
  china: ['China', 'صين'],
  south_korea: ['South Korea', 'Korea', 'كوريا', 'كوريا الجنوبيه'],
  india: ['India', 'هند'],
  indonesia: ['Indonesia', 'اندونيسيا'],
  malaysia: ['Malaysia', 'ماليزيا'],
  thailand: ['Thailand', 'تايلند'],
  pakistan: ['Pakistan', 'باكستان'],
  france: ['France', 'فرنسا'],
  italy: ['Italy', 'ايطاليا', 'إيطاليا'],
  spain: ['Spain', 'اسبانيا', 'إسبانيا', 'أسبانيا'],
  uk: ['UK', 'Britain', 'England', 'Great Britain', 'United Kingdom', 'انجلترا', 'إنكلترا', 'المملكة المتحدة'],
  germany: ['Germany', 'المانيا', 'ألمانيا'],
  switzerland: ['Switzerland', 'سويسرا'],
  greece: ['Greece', 'يونان'],
  russia: ['Russia', 'روسيا'],
  netherlands: ['Netherlands', 'Holland', 'هولندا', 'الأراضي المنخفضة'],
  portugal: ['Portugal', 'برتغال'],
  usa: ['USA', 'US', 'America', 'United States', 'امريكا', 'أمريكا', 'الولايات المتحدة الامريكية'],
  canada: ['Canada', 'كندا'],
  brazil: ['Brazil', 'Brasil', 'برازيل', 'السيليساو'],
  argentina: ['Argentina', 'ارجنتين', 'أرجنتين', 'التانغو'],
  mexico: ['Mexico', 'مكسيك'],
  australia: ['Australia', 'استراليا', 'أستراليا'],
  kenya: ['Kenya', 'كينيا'],
  south_africa: ['South Africa', 'جنوب افريقيا'],
  norway: ['Norway', 'نرويج'],
  sweden: ['Sweden', 'سويد'],
  maldives: ['Maldives', 'جزر المالديف', 'مالديف'],
  cairo: ['Cairo', 'قاهرة'],
  istanbul: ['Istanbul', 'اسطنبول'],
  london: ['London'],
  paris: ['Paris'],
  tokyo: ['Tokyo'],
  new_york: ['New York', 'NYC', 'نيويورك'],
  rome: ['Rome', 'روما'],
  barcelona: ['Barcelona', 'برشلونه'],
  madrid: ['Madrid'],
  // نجوم وأندية كرة القدم
  fb_messi: ['Messi', 'Leo', 'Leo Messi', 'Lionel Messi', 'ليونيل ميسي', 'ليو ميسي', 'البرغوث', 'أبو تياغو'],
  fb_ronaldo: ['Ronaldo', 'Cristiano', 'Cristiano Ronaldo', 'CR7', 'الدون', 'كريستيانو', 'صاروخ ماديرا', 'كريس'],
  fb_salem_aldawsari: ['Salem', 'Salem Al-Dawsari', 'سالم الدوسري', 'التورنيدو'],
  fb_salah: ['Salah', 'Mo Salah', 'Mohamed Salah', 'محمد صلاح', 'مو صلاح', 'فخر العرب'],
  fb_mbappe: ['Mbappe', 'Kylian Mbappe', 'امبابي', 'مبابي'],
  fb_neymar: ['Neymar', 'Neymar Jr', 'نيمار جونيور'],
  fb_benzema: ['Benzema', 'Karim Benzema', 'الحكومة', 'بنزيما', 'كريم بنزيما'],
  fb_mahrez: ['Mahrez', 'Riyad Mahrez', 'رياض محرز'],
  fb_hakimi: ['Hakimi', 'Achraf Hakimi', 'أشرف حكيمي', 'اشرف حكيمي'],
  fb_alhilal: ['Al Hilal', 'Al-Hilal', 'Hilal', 'الزعيم', 'نادي الهلال', 'الموج الأزرق'],
  fb_alnassr: ['Al Nassr', 'Al-Nassr', 'Nassr', 'العالمي', 'نادي النصر'],
  fb_alittihad: ['Al Ittihad', 'Al-Ittihad', 'Ittihad', 'العميد', 'نادي الاتحاد', 'الإتي'],
  fb_alahli_sa: ['Al Ahli', 'Al-Ahli', 'الراقي', 'قلعة الكؤوس', 'نادي الأهلي'],
  fb_realmadrid: ['Real Madrid', 'Madrid', 'المرينغي', 'الملكي', 'الريال'],
  fb_barcelona: ['Barcelona', 'Barca', 'FCB', 'البرسا', 'البارسا', 'البلوغرانا'],
  fb_liverpool: ['Liverpool', 'LFC', 'الريدز'],
  fb_man_city: ['Man City', 'Manchester City', 'City', 'السيتي', 'المان سيتي'],
  fb_man_utd: ['Man Utd', 'Manchester United', 'United', 'اليونايتد', 'الشياطين الحمر'],
  fb_bayern: ['Bayern', 'Bayern Munich', 'البافاري'],
  fb_acmilan: ['AC Milan', 'Milan', 'الروسونيري'],
  fb_inter: ['Inter', 'Inter Milan', 'النيراتزوري'],
  fb_juventus: ['Juventus', 'Juve', 'السيدة العجوز', 'اليوفي'],
  fb_arsenal: ['Arsenal', 'المدفعجية', 'الغانرز'],
  fb_chelsea: ['Chelsea', 'البلوز'],
  fb_psg: ['PSG', 'Paris Saint Germain', 'بي اس جي', 'الباريسي'],
  fb_zidane: ['Zidane', 'Zizou', 'زين الدين زيدان', 'زيزو'],
  fb_modric: ['Modric', 'Luka Modric', 'لوكا مودريتش'],
  fb_haaland: ['Haaland', 'Erling Haaland', 'هالاند'],
  fb_vinicius: ['Vinicius', 'Vini', 'Vini Jr', 'فيني', 'فينيسيوس'],
  fb_bellingham: ['Bellingham', 'Jude Bellingham', 'جود بيلينغهام', 'بيلينجهام'],
  fb_debruyne: ['De Bruyne', 'KDB', 'كيفن دي بروين'],
  fb_iniesta: ['Iniesta', 'Andres Iniesta', 'الرسام', 'أندريس إنييستا'],
  fb_maradona: ['Maradona', 'Diego Maradona', 'دييغو مارادونا', 'مارادونا'],
  fb_pele: ['Pele', 'الجوهرة السوداء', 'بيليه'],
  fb_ronaldinho: ['Ronaldinho', 'الساحر', 'رونالدينيو'],
  fb_r9: ['R9', 'Ronaldo Nazario', 'الظاهرة', 'رونالدو البرازيلي'],
  fb_maldini: ['Maldini', 'Paolo Maldini', 'باولو مالديني'],
  fb_buffon: ['Buffon', 'Gianluigi Buffon', 'جيجي بوفون', 'بوفون'],
  fb_neuer: ['Neuer', 'Manuel Neuer', 'مانويل نوير'],
  fb_casillas: ['Casillas', 'Iker Casillas', 'إيكر كاسياس', 'القديس'],
  fb_kane: ['Kane', 'Harry Kane', 'هاري كين'],
  fb_lewandowski: ['Lewandowski', 'Lewa', 'ليفا', 'روبرت ليفاندوفسكي'],
  fb_suarez: ['Suarez', 'Luis Suarez', 'لويس سواريز', 'البيستوليرو'],
  fb_ramos: ['Ramos', 'Sergio Ramos', 'سيرجيو راموس'],
  fb_kroos: ['Kroos', 'Toni Kroos', 'توني كروس'],
  fb_kante: ['Kante', 'N\'Golo Kante', 'نغولو كانتي', 'كانتي'],
  fb_bounou: ['Bounou', 'Bono', 'ياسين بونو', 'بونو'],
  fb_totti: ['Totti', 'Francesco Totti', 'ملك روما', 'توتي'],
  fb_henry: ['Henry', 'Thierry Henry', 'تيري هنري', 'الغزال'],
  fb_majed: ['Majed', 'Majed Abdullah', 'ماجد عبدالله', 'بيليه الصحراء'],
  fb_sami: ['Sami', 'Sami Al-Jaber', 'سامي الجابر', 'الذئب'],
  colombia: ['Colombia', 'كولمبيا', 'جمهورية كولومبيا'],
  peru: ['Peru', 'البيرو'],
  chile: ['Chile', 'شيلي'],
  finland: ['Finland'],
  iceland: ['Iceland', 'ايسلندا', 'أيسلندا'],
  vietnam: ['Vietnam'],
  philippines: ['Philippines', 'فلبين'],
  nigeria: ['Nigeria'],
  ethiopia: ['Ethiopia', 'اثيوبيا', 'الحبشة'],
  romania: ['Romania']
};

/**
 * 20 brand-new timeless, verified entries (10 football legends + 10 countries).
 * Zero mutable "يلعب حالياً" phrasing.
 * Total GUESS_PLACES after merge: 411 -> 431.
 */
export const EXTRA_GUESS_PLACES: GuessPlaceItem[] = [
  // 10 أساطير كرة قدم معتزلين وخالدين (timeless!)
  {
    id: 'fb_xavi',
    canonicalName: 'تشافي هيرنانديز',
    kind: 'لاعب',
    category: 'football',
    region: 'إسبانيا',
    acceptedAliases: ['تشافي', 'Xavi', 'Xavi Hernandez', 'زافي'],
    clues: [
      'أحد أعظم لاعبي خط الوسط في التاريخ واشتهر بدقة التمرير الأسطورية.',
      'كان العقل المدبر لأسلوب «تيكي تاكا» مع منتخب بلاده وناديه.',
      'كوّن ثلاثياً تاريخياً مع إنييستا وبوسكيتس في وسط الملعب.',
      'تُوّج بكأس العالم ٢٠١٠ وبطولتي يورو ٢٠٠٨ و٢٠١٢ مع إسبانيا.',
      'أيقونة نادي برشلونة وقائده السابق قبل اعتزاله اللعب وتوجهه للتدريب.'
    ]
  },
  {
    id: 'fb_pirlo',
    canonicalName: 'أندريا بيرلو',
    kind: 'لاعب',
    category: 'football',
    region: 'إيطاليا',
    acceptedAliases: ['بيرلو', 'Pirlo', 'Andrea Pirlo', 'المهندس', 'المايسترو'],
    clues: [
      'لاعب وسط إيطالي لُقّب بالمهندس والمايسترو لهدوئه وأناقة لعبه.',
      'أعاد اختراع مركز صانع الألعاب المتأخر أمام خط الدفاع.',
      'تألق في الركلات الحرة والتمريرات الطويلة المقشرة بدقة.',
      'حصد لقب دوري أبطال أوروبا مرتين بقميص ميلان ثم هيمن محلياً مع يوفنتوس.',
      'قاد إيطاليا للتتويج بكأس العالم ٢٠٠٦ في ألمانيا.'
    ]
  },
  {
    id: 'fb_kaka',
    canonicalName: 'ريكاردو كاكا',
    kind: 'لاعب',
    category: 'football',
    region: 'البرازيل',
    acceptedAliases: ['كاكا', 'Kaka', 'Ricardo Kaka'],
    clues: [
      'صانع ألعاب برازيلي عُرف بأناقته وسرعته وانطلاقاته الحاسمة بالكرة.',
      'آخر لاعب فاز بالكرة الذهبية قبل بدء ثنائية ميسي ورونالدو الطويلة.',
      'تُوّج بدوري أبطال أوروبا ٢٠٠٧ كأفضل لاعب وهداف في البطولة.',
      'ارتدى قميص إيه سي ميلان في فترته الذهبية ثم انتقل إلى ريال مدريد.',
      'حقق لقب كأس العالم ٢٠٠٢ مع منتخب البرازيل في كوريا واليابان.'
    ]
  },
  {
    id: 'fb_beckham',
    canonicalName: 'ديفيد بيكهام',
    kind: 'لاعب',
    category: 'football',
    region: 'إنجلترا',
    acceptedAliases: ['بيكهام', 'Beckham', 'David Beckham'],
    clues: [
      'نجم إنجليزي تحول إلى أيقونة عالمية في الرياضة والموضة معاً.',
      'اشتهرت قدمه اليمنى بعرضيات متقنة وركلات حرة ساحرة من خارج المنطقة.',
      'كان ضمن جيل «دفعة ٩٢» الشهيرة وحقق الثلاثية التاريخية عام ١٩٩٩.',
      'لعب مع مانشستر يونايتد وريال مدريد ولوس أنجلوس غالاكسي وميلان.',
      'ارتدى القميص رقم ٧ وكان قائداً طويلاً لمنتخب إنجلترا.'
    ]
  },
  {
    id: 'fb_roberto_carlos',
    canonicalName: 'روبرتو كارلوس',
    kind: 'لاعب',
    category: 'football',
    region: 'البرازيل',
    acceptedAliases: ['Roberto Carlos', 'كارلوس'],
    clues: [
      'ظهير أيسر برازيلي هجومي اشتهر بتسديداته الصاروخية الخارقة.',
      'سجّل أحد أشهر الأهداف الحرة في التاريخ بانحناء فيزيائي مذهل ضد فرنسا عام ١٩٩٧.',
      'قضى ١١ موسماً تاريخياً بقميص ريال مدريد وحصد ٣ ألقاب لدوري الأبطال.',
      'عرفه الجمهور برأسه الحليق وسرعته الهائلة على الجبهة اليسرى.',
      'تُوّج مع البرازيل بلقب كأس العالم ٢٠٠٢.'
    ]
  },
  {
    id: 'fb_cruyff',
    canonicalName: 'يوهان كرويف',
    kind: 'لاعب',
    category: 'football',
    region: 'هولندا',
    acceptedAliases: ['كرويف', 'Cruyff', 'Johan Cruyff', 'الهولندي الطائر'],
    clues: [
      'أسطورة غيرت فلسفة كرة القدم الحديثة كلاعب ثم كمدرب.',
      'لُقّب بالهولندي الطائر واشتهر بمراوغة «الدوران» التي حملت اسمه.',
      'حصل على جائزة الكرة الذهبية ثلاث مرات في السبعينيات.',
      'قاد هولندا إلى نهائي كأس العالم ١٩٧٤ بأسلوب الكرة الشاملة.',
      'أيقونة أياكس أمستردام ونادي برشلونة وارتدى القميص رقم ١٤.'
    ]
  },
  {
    id: 'fb_drogba',
    canonicalName: 'ديدييه دروغبا',
    kind: 'لاعب',
    category: 'football',
    region: 'ساحل العاج',
    acceptedAliases: ['دروغبا', 'دروجبا', 'Drogba', 'Didier Drogba'],
    clues: [
      'مهاجم أفريقي ضخم عُرف بحضوره القوي في المباريات النهائية الكبرى.',
      'الهداف التاريخي لمنتخب ساحل العاج وأبرز أيقوناته الكروية.',
      'سجّل هدف التعادل التاريخي برأسه وركلة الترجيح الحاسمة في نهائي أبطال أوروبا ٢٠١٢.',
      'أصبح أسطورة حقيقية في ستامفورد بريدج وحقق الدوري الإنجليزي ٤ مرات.',
      'أبرز مهاجمي نادي تشيلسي في العصر الحديث.'
    ]
  },
  {
    id: 'fb_del_piero',
    canonicalName: 'أليساندرو ديل بييرو',
    kind: 'لاعب',
    category: 'football',
    region: 'إيطاليا',
    acceptedAliases: ['ديل بييرو', 'دل بييرو', 'Del Piero', 'Alessandro Del Piero'],
    clues: [
      'الهداف التاريخي لأكبر نادٍ في مدينة تورينو الإيطالية.',
      'اشتهر بتسديداته المقوسة من الزاوية اليسرى لمنطقة الجزاء.',
      'بقي وفياً لناديه رغم هبوطه إلى الدرجة الثانية عام ٢٠٠٦ ليعود به للقمة.',
      'حمل الرقم ١٠ وحصد دوري الأبطال ١٩٩٦ مع السيدة العجوز.',
      'أيقونة يوفنتوس ومنتخب إيطاليا المتوج بكأس العالم ٢٠٠٦.'
    ]
  },
  {
    id: 'fb_batistuta',
    canonicalName: 'غابرييل باتيستوتا',
    kind: 'لاعب',
    category: 'football',
    region: 'الأرجنتين',
    acceptedAliases: ['باتيستوتا', 'Batistuta', 'باتيغول', 'Batigol'],
    clues: [
      'مهاجم أرجنتيني هداف لُقّب بـ«باتيغول» لقوة تسديداته وحسمه.',
      'ظل الهداف التاريخي لمنتخب الأرجنتين لسنوات طويلة قبل أن يتجاوزه ميسي.',
      'سجّل ثلاثية في نسختين مختلفتين من كأس العالم (١٩٩٤ و١٩٩٨).',
      'صنع مجده الأكبر في الدوري الإيطالي بقميص فيورنتينا ثم حقق الدوري مع روما.',
      'عُرف باحتفاله الشهير وشعره الطويل خلال حقبة التسعينيات.'
    ]
  },
  {
    id: 'fb_puskas',
    canonicalName: 'فيرينتس بوشكاش',
    kind: 'لاعب',
    category: 'football',
    region: 'المجر',
    acceptedAliases: ['بوشكاش', 'Puskas', 'Ferenc Puskas'],
    clues: [
      'أسطورة مجرية في الخمسينيات سُميّت جائزة أجمل هدف في العالم باسمه.',
      'قاد منتخب بلاده المعروف بـ«المجر الذهبية» لسلسلة مباريات تاريخية دون خسارة.',
      'أحرز أكثر من ٥٠٠ هدف في مسيرته بقدم يسرى دقيقة وساحرة.',
      'لعب بجوار ألفريدو دي ستيفانو في العصر الذهبي لريال مدريد.',
      'حصد ٣ ألقاب لدوري الأبطال الأوروبي (كأس أوروبا) بقميص النادي الملكي.'
    ]
  },
  // 6 أساطير كرة قدم إضافية + 4 دول غير موجودة سابقاً (zero duplicates!)
  {
    id: 'fb_gerrard',
    canonicalName: 'ستيفن جيرارد',
    kind: 'لاعب',
    category: 'football',
    region: 'إنجلترا',
    acceptedAliases: ['جيرارد', 'Gerrard', 'Steven Gerrard'],
    clues: [
      'قضى ١٧ موسماً في الدوري الإنجليزي بقميص فريق طفولته دون أن يغادره لأي نادٍ أوروبي آخر.',
      'اشتهر بتسديداته الصاروخية البعيدة وتمريراته القطرية الطويلة.',
      'قاد واحدة من أعظم العودات في تاريخ كرة القدم في نهائي إسطنبول ٢٠٠٥.',
      'ارتدى القميص رقم ٨ وكان قائداً تاريخياً لليفربول ومنتخب إنجلترا.',
      'أيقونة ملعب أنفيلد ونادي ليفربول.'
    ]
  },
  {
    id: 'fb_rooney',
    canonicalName: 'واين روني',
    kind: 'لاعب',
    category: 'football',
    region: 'إنجلترا',
    acceptedAliases: ['روني', 'Rooney', 'Wayne Rooney', 'الفتى الذهبي'],
    clues: [
      'مهاجم إنجليزي موهوب ظهر في الدوري الممتاز بعمر ١٦ عاماً مع إيفرتون.',
      'سجّل أحد أشهر الأهداف المقصية في تاريخ ديربي مانشستر عام ٢٠١١.',
      'أصبح الهداف التاريخي لنادي مانشستر يونايتد برصيد ٢٥٣ هدفاً.',
      'تُوّج بالدوري الإنجليزي ٥ مرات وبدوري أبطال أوروبا عام ٢٠٠٨.',
      'الهداف الإنجليزي الشهير المرتبط بقميص الشياطين الحمر رقم ١٠.'
    ]
  },
  {
    id: 'fb_ibrahimovic',
    canonicalName: 'زلاتان إبراهيموفيتش',
    kind: 'لاعب',
    category: 'football',
    region: 'السويد',
    acceptedAliases: ['إبراهيموفيتش', 'زلاتان', 'Zlatan', 'Ibrahimovic', 'ابراهيموفيتش'],
    clues: [
      'مهاجم سويدي فارع الطول اشتهر بأهدافه الأكروباتية وتصريحاته الواثقة.',
      'فاز بألقاب الدوري في هولندا وإيطاليا وإسبانيا وفرنسا.',
      'سجّل هدفاً خيالياً بركلة مقصية من خارج المنطقة ضد إنجلترا نال به جائزة بوشكاش.',
      'ارتدى قمصان أياكس ويوفنتوس وإنتر وبرشلونة وميلان وباريس ومانشستر يونايتد.',
      'الهداف التاريخي لمنتخب السويد وأحد أبرز مهاجمي جيله.'
    ]
  },
  {
    id: 'fb_puyol',
    canonicalName: 'كارليس بويول',
    kind: 'لاعب',
    category: 'football',
    region: 'إسبانيا',
    acceptedAliases: ['بويول', 'Puyol', 'Carles Puyol', 'قلب الأسد'],
    clues: [
      'مدافع إسباني صلب عُرف بروحه القتالية العالية وشعره المجعد الطويل.',
      'قضى مسيرته الاحترافية الكاملة مع نادٍ واحد ولم يرتدِ قميصاً غيره.',
      'سجّل هدف الفوز التاريخي برأسه ضد ألمانيا في نصف نهائي مونديال ٢٠١٠.',
      'حمل شارة القيادة في العصر الذهبي لبرشلونة بجانب تشافي وإنييستا وميسي.',
      'لقبته الجماهير بقلب الأسد الكتالوني.'
    ]
  },
  {
    id: 'fb_etoo',
    canonicalName: 'صامويل إيتو',
    kind: 'لاعب',
    category: 'football',
    region: 'الكاميرون',
    acceptedAliases: ['إيتو', 'ايتو', 'Etoo', 'Samuel Etoo', 'الأسد الكاميروني'],
    clues: [
      'اللاعب الوحيد في التاريخ الذي حقق الثلاثية الأوروبية في موسمين متتاليين مع ناديين مختلفين.',
      'فاز بجائزة أفضل لاعب في أفريقيا ٤ مرات في مسيرته.',
      'تألق في هجوم برشلونة ٢٠٠٩ ثم انتقل إلى إنتر ميلان ٢٠١٠ مع مورينيو.',
      'الهداف التاريخي لبطولة كأس الأمم الأفريقية.',
      'الأسطورة الكاميرونية وأيقونة منتخب الأسود غير المروضة.'
    ]
  },
  {
    id: 'fb_aboutrika',
    canonicalName: 'محمد أبو تريكة',
    kind: 'لاعب',
    category: 'football',
    region: 'مصر',
    acceptedAliases: ['أبو تريكة', 'ابو تريكه', 'تريكة', 'Aboutrika', 'أمير القلوب'],
    clues: [
      'صانع ألعاب مصري عُرف بأخلاقه العالية وحبه الكبير من جماهير العرب.',
      'قاد النادي الأهلي للتتويج بدوري أبطال أفريقيا ٥ مرات وسجّل أهدافاً حاسمة في النهائيات.',
      'سجّل ركلة الترجيح الحاسمة في نهائي كأس الأمم الأفريقية ٢٠٠٦ بالقاهرة.',
      'حقق لقبي أمم أفريقيا ٢٠٠٦ و٢٠٠٨ مع منتخب الفراعنة.',
      'لُقّب بأمير القلوب والماجيكو وارتدى القميص رقم ٢٢.'
    ]
  },
  {
    id: 'uruguay',
    canonicalName: 'الأوروغواي',
    kind: 'دولة',
    category: 'countries',
    region: 'أمريكا الجنوبية',
    acceptedAliases: ['Uruguay', 'أوروغواي', 'اوروغواي'],
    clues: [
      'استضافت وفازت بأول بطولة كأس عالم في التاريخ عام ١٩٣٠.',
      'دولة صغيرة المساحة تقع بين العملاقين البرازيل والأرجنتين.',
      'فازت بلقب كأس العالم مرتين رغم قلة عدد سكانها.',
      'تشتهر باللون الأزرق السماوي لمنتخبها ومشروب المتة.',
      'عاصمتها الساحلية مونتيفيديو.'
    ]
  },
  {
    id: 'ghana',
    canonicalName: 'غانا',
    kind: 'دولة',
    category: 'countries',
    region: 'أفريقيا',
    acceptedAliases: ['Ghana', 'جمهورية غانا'],
    clues: [
      'عُرفت قديماً باسم «ساحل الذهب» وكانت من أوائل الدول الأفريقية استقلالاً عام ١٩٥٧.',
      'من أكبر منتجي الكاكاو والذهب في القارة الأفريقية.',
      'يُلقّب منتخبها الوطني لكرة القدم باسم «النجوم السوداء».',
      'تقع في غرب أفريقيا على خليج غينيا وتضم بحيرة فولتا الضخمة.',
      'عاصمتها أكرا.'
    ]
  },
  {
    id: 'cameroon',
    canonicalName: 'الكاميرون',
    kind: 'دولة',
    category: 'countries',
    region: 'أفريقيا',
    acceptedAliases: ['Cameroon', 'كاميرون'],
    clues: [
      'تُلقّب بـ«أفريقيا المصغرة» لتنوعها الجغرافي والثقافي الفريد.',
      'تقع في وسط غرب أفريقيا وتُعد اللغتان الفرنسية والإنجليزية رسميتين فيها.',
      'يُعرف منتخبها الكروي بلقب «الأسود غير المروضة» وتُوّج بأمم أفريقيا ٥ مرات.',
      'أخرجت أساطير كروية مثل روجيه ميلا وصامويل إيتو.',
      'عاصمتها ياوندي وأكبر مدنها المينائية دوالا.'
    ]
  },
  {
    id: 'mongolia',
    canonicalName: 'منغوليا',
    kind: 'دولة',
    category: 'countries',
    region: 'آسيا',
    acceptedAliases: ['Mongolia'],
    clues: [
      'دولة حبيسة شاسعة تقع في شرق آسيا بين روسيا والصين.',
      'موطن الإمبراطورية المغولية التاريخية وقائدها جنكيز خان.',
      'تشتهر بالسهوب المفتوحة وصحراء غوبي وخيولها البرية.',
      'يُعد خيمة «اليورت» أو «الغِر» الدائرية رمزاً للعيش التقليدي فيها.',
      'عاصمتها أولان باتور.'
    ]
  }
];
