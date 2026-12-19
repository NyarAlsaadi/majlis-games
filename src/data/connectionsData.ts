import { normalizeArabicWord } from '../utils/arabicNormalize';
import { mulberry32 } from '../utils/seededRandom';
import { drawFromPersistentDeck } from '../engine/smartRandom';

export interface ConnectionGroup {
  id: string;
  tier: 1 | 2 | 3 | 4; // 1=🟡 أصفر (سهل), 2=🟢 أخضر (متوسط), 3=🔵 أزرق (ذكي), 4=🟣 بنفسجي (خداع/تلاعب لفظي)
  title: string;
  explanation?: string;
  words: [string, string, string, string];
}

export interface ConnectionsPuzzle {
  id: string;
  groups: [ConnectionGroup, ConnectionGroup, ConnectionGroup, ConnectionGroup];
}

export const CONNECTIONS_BAG_KEY = 'connections_puzzles';

/**
 * 26 handcrafted Arabic Connections puzzles.
 * Verified invariants:
 * - Exactly 4 groups per puzzle with tiers {1, 2, 3, 4}
 * - Exactly 4 concise words/short phrases per group (16 strictly unique normalized words per puzzle)
 * - Unique puzzle IDs and unique group titles across the entire bank
 * - Zero volatile or time-sensitive facts
 */
export const CONNECTIONS_PUZZLES: readonly ConnectionsPuzzle[] = [
  // Puzzle 1 — القهوة والمجلس والوقت
  {
    id: 'conn_01',
    groups: [
      {
        id: 'c01_g1',
        tier: 1,
        title: 'مكونات القهوة السعودية',
        explanation: 'أبرز المكونات الأساسية في الدلة السعودية',
        words: ['هيل', 'زعفران', 'قرنفل', 'زنجبيل']
      },
      {
        id: 'c01_g2',
        tier: 2,
        title: 'أدوات في مجلس الضيافة',
        explanation: 'أغراض معتادة تُقدم فيها القهوة والعود',
        words: ['دلة', 'فنجان', 'مبخرة', 'بيالة']
      },
      {
        id: 'c01_g3',
        tier: 3,
        title: 'أنواع التمور المشهورة',
        explanation: 'أصناف تمور عربية معروفة بطعمها المميز',
        words: ['سكري', 'عجوة', 'خلاص', 'برحي']
      },
      {
        id: 'c01_g4',
        tier: 4,
        title: 'ملامح كوب القهوة المختصة أو الجلسة',
        explanation: 'صبّة، تحميص، رغوة، مزاج — تفاصيل يصف بها محبو القهوة فنجانهم',
        words: ['صبّة', 'تحميص', 'رغوة', 'مزاج']
      }
    ]
  },
  // Puzzle 2 — السعودية ومدنها وتضاريسها
  {
    id: 'conn_02',
    groups: [
      {
        id: 'c02_g1',
        tier: 1,
        title: 'مدن ساحلية على البحر الأحمر',
        words: ['جدة', 'ينبع', 'جازان', 'ضباء']
      },
      {
        id: 'c02_g2',
        tier: 2,
        title: 'جبال وهضاب شهيرة بالجزيرة العربية',
        words: ['طويق', 'السودة', 'أجا', 'سلمى']
      },
      {
        id: 'c02_g3',
        tier: 3,
        title: 'ألوان تُطلق على بحار أو تضاريس',
        words: ['الأحمر', 'الأسود', 'الأبيض', 'الميت']
      },
      {
        id: 'c02_g4',
        tier: 4,
        title: 'مسميات لمناطق داخلية وساحلية وحدودية',
        explanation: 'الشرقية، الوسطى، الحدود، القصيم — تسميات جغرافية وإدارية شهيرة بالمملكة',
        words: ['الشرقية', 'الوسطى', 'الحدود', 'القصيم']
      }
    ]
  },
  // Puzzle 3 — المطبخ الخليجي والعربي
  {
    id: 'conn_03',
    groups: [
      {
        id: 'c03_g1',
        tier: 1,
        title: 'أطباق أرز شعبية بالخليج',
        words: ['كبسة', 'مندي', 'مجبوس', 'مظبي']
      },
      {
        id: 'c03_g2',
        tier: 2,
        title: 'بهارات دافئة للطبخ',
        words: ['كمون', 'كركم', 'كزبرة', 'قرفة']
      },
      {
        id: 'c03_g3',
        tier: 3,
        title: 'حلويات شعبية مرتبطة بالشتاء ورمضان',
        words: ['لقيمات', 'عصيدة', 'حنيني', 'كنافة']
      },
      {
        id: 'c03_g4',
        tier: 4,
        title: 'كلمات تُسبق عادةً بكلمة «خبز»',
        explanation: 'خبز تنور، خبز تميس، خبز رقاق، خبز صاج',
        words: ['تنور', 'تميس', 'رقاق', 'صاج']
      }
    ]
  },
  // Puzzle 4 — البيت والأثاث والمفاتيح
  {
    id: 'conn_04',
    groups: [
      {
        id: 'c04_g1',
        tier: 1,
        title: 'قطع أثاث في غرفة الجلوس',
        words: ['كنبة', 'طاولة', 'سجادة', 'ستارة']
      },
      {
        id: 'c04_g2',
        tier: 2,
        title: 'أجهزة كهربائية في المطبخ',
        words: ['خلاط', 'غسالة', 'محمصة', 'غلاية']
      },
      {
        id: 'c04_g3',
        tier: 3,
        title: 'أشياء فيها «أسنان»',
        explanation: 'المشط، المنشار، المفتاح، والتروس كلها توصف بأن لها أسناناً',
        words: ['مشط', 'منشار', 'مفتاح', 'ترس']
      },
      {
        id: 'c04_g4',
        tier: 4,
        title: 'كلمات عربية تتحمل معنى القفل والفتح',
        explanation: 'قفل، زر، مقبض، سقاطة — وسائل إغلاق وتحكم يومية',
        words: ['قفل', 'مقبض', 'ترباس', 'زر']
      }
    ]
  },
  // Puzzle 5 — السماء والطقس والصحراء
  {
    id: 'conn_05',
    groups: [
      {
        id: 'c05_g1',
        tier: 1,
        title: 'ظواهر جوية مرتبطة بالمطر',
        words: ['رعد', 'برق', 'غيم', 'ضباب']
      },
      {
        id: 'c05_g2',
        tier: 2,
        title: 'مراحل وتسميات أوقات النهار والليل',
        words: ['فجر', 'ضحى', 'عصر', 'غسق']
      },
      {
        id: 'c05_g3',
        tier: 3,
        title: 'أسماء نجوم وطوالع معروفة بالتراث',
        words: ['سهيل', 'الثريا', 'الشعرى', 'الجدي']
      },
      {
        id: 'c05_g4',
        tier: 4,
        title: 'كلمات تأتي بعد «ريح» أو تصف الصحراء',
        explanation: 'سموم (ريح حارة)، كثيب، سراب، واحة — صور الصحراء العربية',
        words: ['سموم', 'كثيب', 'سراب', 'واحة']
      }
    ]
  },
  // Puzzle 6 — اللغة العربية والخط والشعر
  {
    id: 'conn_06',
    groups: [
      {
        id: 'c06_g1',
        tier: 1,
        title: 'حركات التشكيل الأساسية',
        words: ['فتحة', 'ضمة', 'كسرة', 'سكون']
      },
      {
        id: 'c06_g2',
        tier: 2,
        title: 'خطوط عربية أصيلة',
        words: ['نسخ', 'رقعة', 'ثلث', 'كوفي']
      },
      {
        id: 'c06_g3',
        tier: 3,
        title: 'مصطلحات في علم الشعر العربي',
        words: ['قافية', 'شطر', 'بحر', 'بيت']
      },
      {
        id: 'c06_g4',
        tier: 4,
        title: 'كلمات متناظرة تُقرأ من اليمين واليسار بنفس الحروف',
        explanation: 'توت، ليل، باب، خوخ — جميعها تقرأ طرداً وعكساً (Palindrome)',
        words: ['توت', 'ليل', 'باب', 'خوخ']
      }
    ]
  },
  // Puzzle 7 — الرياضة والألعاب الكلاسيكية
  {
    id: 'conn_07',
    groups: [
      {
        id: 'c07_g1',
        tier: 1,
        title: 'مصطلحات أساسية في كرة القدم',
        words: ['تسلل', 'ركنية', 'حارس', 'مرمى']
      },
      {
        id: 'c07_g2',
        tier: 2,
        title: 'قطع في لعبة الشطرنج',
        words: ['وزير', 'قلعة', 'فيل', 'بيدق']
      },
      {
        id: 'c07_g3',
        tier: 3,
        title: 'مراكز أو مصطلحات في كرة السلة',
        words: ['دنك', 'ثلاثية', 'دفاع', 'ارتداد']
      },
      {
        id: 'c07_g4',
        tier: 4,
        title: 'أوراق ومصطلحات في لعبة البلوت',
        explanation: 'صن، حكم، أكّة، مشروع — من صميم جلسات البلوت الخليجية',
        words: ['صن', 'حكم', 'أكّة', 'مشروع']
      }
    ]
  },
  // Puzzle 8 — السفر والطيران والبحر
  {
    id: 'conn_08',
    groups: [
      {
        id: 'c08_g1',
        tier: 1,
        title: 'مستلزمات السفر في المطار',
        words: ['جواز', 'تأشيرة', 'تذكرة', 'بوابة']
      },
      {
        id: 'c08_g2',
        tier: 2,
        title: 'أجزاء السفينة أو القارب',
        words: ['شراع', 'مرساة', 'دفة', 'مجداف']
      },
      {
        id: 'c08_g3',
        tier: 3,
        title: 'وسائل تنقل قديمة في التاريخ',
        words: ['هودج', 'عربة', 'قافلة', 'ناقة']
      },
      {
        id: 'c08_g4',
        tier: 4,
        title: 'كلمات تسبق بكلمة «خط»',
        explanation: 'خط جوّي، خط ملاحي، خط عرض، خط استواء',
        words: ['استواء', 'طول', 'عرض', 'ملاحي']
      }
    ]
  },
  // Puzzle 9 — العلوم والفضاء والجسم
  {
    id: 'conn_09',
    groups: [
      {
        id: 'c09_g1',
        tier: 1,
        title: 'كواكب صخرية في المجموعة الشمسية',
        words: ['عطارد', 'الزهرة', 'الأرض', 'المريخ']
      },
      {
        id: 'c09_g2',
        tier: 2,
        title: 'أعضاء رئيسية في جسم الإنسان',
        words: ['قلب', 'رئة', 'كبد', 'كلية']
      },
      {
        id: 'c09_g3',
        tier: 3,
        title: 'معادن وعناصر كيميائية معروفة',
        words: ['حديد', 'نحاس', 'فضة', 'زئبق']
      },
      {
        id: 'c09_g4',
        tier: 4,
        title: 'أدوات فيها «إبرة» أو تُستخدم للقياس الدقيق',
        explanation: 'بوصلة، ميزان، مجهر، ترمومتر — كلها أجهزة علمية للرصد والقياس',
        words: ['بوصلة', 'مجهر', 'ترمومتر', 'ميزان']
      }
    ]
  },
  // Puzzle 10 — الطبيعة والأشجار والحيوانات
  {
    id: 'conn_10',
    groups: [
      {
        id: 'c10_g1',
        tier: 1,
        title: 'طيور جارحة مشهورة بالصقارة والبرية',
        words: ['صقر', 'نسر', 'عقاب', 'شاهين']
      },
      {
        id: 'c10_g2',
        tier: 2,
        title: 'حيوانات برية في الجزيرة العربية',
        words: ['مها', 'وعل', 'ثعلب', 'ضب']
      },
      {
        id: 'c10_g3',
        tier: 3,
        title: 'أشجار صحراوية وشبه صحراوية معروفة',
        words: ['سدر', 'طلح', 'أثل', 'غاف']
      },
      {
        id: 'c10_g4',
        tier: 4,
        title: 'كلمات لها معنى جزء في النبات ومعنى في الكتب أو الأسرة',
        explanation: 'جذر (أصل/نبات)، ورقة (شجرة/كتاب)، فرع (غصن/قسم)، بذرة (بداية)',
        words: ['جذر', 'ورقة', 'فرع', 'ثمرة']
      }
    ]
  },
  // Puzzle 11 — الفواكه والخضار والتوابل
  {
    id: 'conn_11',
    groups: [
      {
        id: 'c11_g1',
        tier: 1,
        title: 'حمضيات منعشة',
        words: ['ليمون', 'برتقال', 'يوسفي', 'بوملي']
      },
      {
        id: 'c11_g2',
        tier: 2,
        title: 'فواكه ذات نواة واحدة صلبة',
        words: ['خوخ', 'مشمش', 'مانجو', 'برقوق']
      },
      {
        id: 'c11_g3',
        tier: 3,
        title: 'أوراق عطرية تُستخدم في المطبخ والشاي',
        words: ['نعناع', 'ريحان', 'زعتر', 'حبق']
      },
      {
        id: 'c11_g4',
        tier: 4,
        title: 'خضار جذرية تنمو تحت التربة',
        explanation: 'جزر، فجل، لفت، بطاطس — جميعها أجزاء نباتية تنمو تحت التربة',
        words: ['جزر', 'فجل', 'لفت', 'بطاطس']
      }
    ]
  },
  // Puzzle 12 — المهن والحرف التراثية
  {
    id: 'conn_12',
    groups: [
      {
        id: 'c12_g1',
        tier: 1,
        title: 'حرف يدوية تقليدية في الأسواق القديمة',
        words: ['نجار', 'حداد', 'خياط', 'صفار']
      },
      {
        id: 'c12_g2',
        tier: 2,
        title: 'أدوات الخياطة والحياكة',
        words: ['إبرة', 'مقص', 'بكرة', 'كشتبان']
      },
      {
        id: 'c12_g3',
        tier: 3,
        title: 'منسوجات وأقمشة معروفة',
        words: ['حرير', 'كتان', 'صوف', 'مخمل']
      },
      {
        id: 'c12_g4',
        tier: 4,
        title: 'مهن رحلات الغوص واللؤلؤ التراثية',
        explanation: 'نوخذة، غواص، سيب، طواش — ركائز رحلات الغوص التراثية في الخليج',
        words: ['نوخذة', 'غواص', 'سيب', 'طواش']
      }
    ]
  },
  // Puzzle 13 — التكنولوجيا والإنترنت اليومي
  {
    id: 'conn_13',
    groups: [
      {
        id: 'c13_g1',
        tier: 1,
        title: 'ملحقات أساسية للكمبيوتر',
        words: ['فأرة', 'شاشة', 'سماعة', 'طابعة']
      },
      {
        id: 'c13_g2',
        tier: 2,
        title: 'رموز ومكونات واجهة التطبيقات',
        words: ['قائمة', 'إشعار', 'بحث', 'ملف']
      },
      {
        id: 'c13_g3',
        tier: 3,
        title: 'كلمات عربية مستعارة من عالم الطبيعة للتقنية',
        explanation: 'سحابة، شبكة، جدار، نافذة — استعارات مألوفة لوصف أنظمة الحاسب',
        words: ['سحابة', 'شبكة', 'نافذة', 'جدار']
      },
      {
        id: 'c13_g4',
        tier: 4,
        title: 'أفعال يومية داخل لوحة المفاتيح أو المحرر',
        words: ['نسخ', 'لصق', 'قص', 'تراجع']
      }
    ]
  },
  // Puzzle 14 — الملابس الخليجية والعربية
  {
    id: 'conn_14',
    groups: [
      {
        id: 'c14_g1',
        tier: 1,
        title: 'مكملات اللبس الرجالي الخليجي',
        words: ['شماغ', 'غترة', 'عقال', 'طاقية']
      },
      {
        id: 'c14_g2',
        tier: 2,
        title: 'أزياء تراثية للمناسبات والأفراح',
        words: ['بشت', 'دقلة', 'سديري', 'عباءة']
      },
      {
        id: 'c14_g3',
        tier: 3,
        title: 'أنواع أحذية مريحة وتقليدية',
        words: ['زبيري', 'صندل', 'حذاء', 'خف']
      },
      {
        id: 'c14_g4',
        tier: 4,
        title: 'تفاصيل صغيرة تجدها في الثوب أو القميص',
        explanation: 'ياقة، كم، جيب، كبك — أجزاء وتفاصيل تفصيل الملابس',
        words: ['ياقة', 'كم', 'جيب', 'كبك']
      }
    ]
  },
  // Puzzle 15 — الفنون والموسيقى والصوتيات
  {
    id: 'conn_15',
    groups: [
      {
        id: 'c15_g1',
        tier: 1,
        title: 'آلات وترية عربية وعالمية',
        words: ['عود', 'ربابة', 'قانون', 'كمان']
      },
      {
        id: 'c15_g2',
        tier: 2,
        title: 'فنون عرضة وسامري وإيقاع شعبي',
        words: ['عرضة', 'سامري', 'خبيتي', 'مجرور']
      },
      {
        id: 'c15_g3',
        tier: 3,
        title: 'مقامات موسيقية شرقية شهيرة',
        words: ['بيات', 'رست', 'حجاز', 'صبا']
      },
      {
        id: 'c15_g4',
        tier: 4,
        title: 'آلات يعتمد عزفها على الضرب والإيقاع',
        explanation: 'دف، طبل، مرواس، زير — أدوات ضبط الإيقاع الخليجي والعربي',
        words: ['دف', 'طبل', 'مرواس', 'زير']
      }
    ]
  },
  // Puzzle 16 — الماء والبحر والألوان الزرقاء
  {
    id: 'conn_16',
    groups: [
      {
        id: 'c16_g1',
        tier: 1,
        title: 'مصادر طبيعية للمياه العذبة',
        words: ['نهر', 'نبع', 'شلال', 'بئر']
      },
      {
        id: 'c16_g2',
        tier: 2,
        title: 'درجات قريبة من اللون الأزرق والأخضر',
        words: ['سماوي', 'كحلي', 'فيروزي', 'تركواز']
      },
      {
        id: 'c16_g3',
        tier: 3,
        title: 'أحجار كريمة ومكونات بحرية ثمينة',
        words: ['لؤلؤ', 'مرجان', 'ياقوت', 'زمرد']
      },
      {
        id: 'c16_g4',
        tier: 4,
        title: 'كلمات تصف حركة الماء أو حالة سطح البحر',
        explanation: 'مد، جزر، موجة، تيار — ظواهر فيزيائية متواصلة في البحار',
        words: ['مد', 'جزر', 'موجة', 'تيار']
      }
    ]
  },
  // Puzzle 17 — المدرسة والدراسة والكتب
  {
    id: 'conn_17',
    groups: [
      {
        id: 'c17_g1',
        tier: 1,
        title: 'أدوات قرطاسية أساسية في الحقيبة',
        words: ['مسطرة', 'ممحاة', 'براية', 'دفتر']
      },
      {
        id: 'c17_g2',
        tier: 2,
        title: 'أقسام ومرافق داخل المدرسة',
        words: ['فصل', 'مختبر', 'مقصف', 'مكتبة']
      },
      {
        id: 'c17_g3',
        tier: 3,
        title: 'أجزاء هيكل الكتاب المطبوع',
        words: ['غلاف', 'فهرس', 'هامش', 'مقدمة']
      },
      {
        id: 'c17_g4',
        tier: 4,
        title: 'كلمات تبدأ كل منها بمعنى العدّ أو الترتيب الرياضي',
        explanation: 'جمع، طرح، قسمة، ضرب — العمليات الحسابية الأربع الأساسية',
        words: ['جمع', 'طرح', 'قسمة', 'ضرب']
      }
    ]
  },
  // Puzzle 18 — الروائح والعطور والبخور
  {
    id: 'conn_18',
    groups: [
      {
        id: 'c18_g1',
        tier: 1,
        title: 'مكونات عطرية شرقية فاخرة',
        words: ['عود', 'مسك', 'عنبر', 'ورد']
      },
      {
        id: 'c18_g2',
        tier: 2,
        title: 'زهور عطرية معروفة بجمال رائحتها',
        words: ['ياسمين', 'فل', 'خزامى', 'نرجس']
      },
      {
        id: 'c18_g3',
        tier: 3,
        title: 'أوعية أو طرق لتقديم العطور والتطيب',
        words: ['مخلط', 'تولة', 'مرش', 'دهن']
      },
      {
        id: 'c18_g4',
        tier: 4,
        title: 'أنواع بخور وخشب عطري مشهور بالخليج',
        explanation: 'كمبودي، مروكي، كلمنتان، سيلاني — أصناف خشب العود الطبيعي',
        words: ['كمبودي', 'مروكي', 'كلمنتان', 'سيلاني']
      }
    ]
  },
  // Puzzle 19 — التاريخ والحضارات العربية
  {
    id: 'conn_19',
    groups: [
      {
        id: 'c19_g1',
        tier: 1,
        title: 'معالم أثرية تاريخية في المملكة',
        words: ['العلا', 'الدرعية', 'مدائن صالح', 'الأحساء']
      },
      {
        id: 'c19_g2',
        tier: 2,
        title: 'عجائب ومعالم تاريخية عربية مشهورة',
        words: ['البتراء', 'الأهرامات', 'تدمر', 'القدس']
      },
      {
        id: 'c19_g3',
        tier: 3,
        title: 'وحدات بناء وقلاع تاريخية من الطين والحجر',
        words: ['قلعة', 'حصن', 'برج', 'سور']
      },
      {
        id: 'c19_g4',
        tier: 4,
        title: 'كلمات ترتبط بقياس الزمن قديماً وحديثاً',
        explanation: 'مزولة، ساعة رملية، تقويم، قرن — وسائل تتبع الأيام والسنين',
        words: ['مزولة', 'رملية', 'تقويم', 'قرن']
      }
    ]
  },
  // Puzzle 20 — الزوايا الهندسية والأشكال
  {
    id: 'conn_20',
    groups: [
      {
        id: 'c20_g1',
        tier: 1,
        title: 'أشكال هندسية مستوية',
        words: ['مثلث', 'مربع', 'دائرة', 'معين']
      },
      {
        id: 'c20_g2',
        tier: 2,
        title: 'مجسمات ثلاثية الأبعاد',
        words: ['مكعب', 'هرم', 'أسطوانة', 'مخروط']
      },
      {
        id: 'c20_g3',
        tier: 3,
        title: 'أنواع الزوايا في علم الهندسة',
        words: ['حادة', 'قائمة', 'منفرجة', 'مستقيمة']
      },
      {
        id: 'c20_g4',
        tier: 4,
        title: 'أدوات رسم هندسية وتخطيط',
        explanation: 'فرجار، منقلة، كوس، قلم رصاص — أدوات إنشاء الرسوم الدقيقة',
        words: ['فرجار', 'منقلة', 'كوس', 'رصاص']
      }
    ]
  },
  // Puzzle 21 — الحواس والأوصاف واللغات
  {
    id: 'conn_21',
    groups: [
      {
        id: 'c21_g1',
        tier: 1,
        title: 'النكهات الأساسية في التذوق',
        words: ['حلو', 'مالح', 'حامض', 'مر']
      },
      {
        id: 'c21_g2',
        tier: 2,
        title: 'كلمات تصف حرارة الجو',
        words: ['قيظ', 'دفء', 'صقيع', 'معتدل']
      },
      {
        id: 'c21_g3',
        tier: 3,
        title: 'ملمس الأسطح عند اللمس',
        words: ['ناعم', 'خشن', 'أملس', 'لزج']
      },
      {
        id: 'c21_g4',
        tier: 4,
        title: 'كلمات ثلاثية وسطها ألف ولها إيقاع واحد',
        explanation: 'نار، مال، دار، نام — أفعال وأسماء من ثلاثة أحرف تتوسطها الألف',
        words: ['نار', 'مال', 'دار', 'نام']
      }
    ]
  },
  // Puzzle 22 — البر والكشتات الشتوية
  {
    id: 'conn_22',
    groups: [
      {
        id: 'c22_g1',
        tier: 1,
        title: 'أغراض رئيسية لرحلة الكشتة',
        words: ['خيمة', 'حطب', 'رواق', 'فرشة']
      },
      {
        id: 'c22_g2',
        tier: 2,
        title: 'مكونات جلسة الشاي على الجمر',
        words: ['بريق', 'جمر', 'سكر', 'حطب سمر']
      },
      {
        id: 'c22_g3',
        tier: 3,
        title: 'أسماء أراضٍ وتضاريس برية مشهورة بالسعودية',
        words: ['النفود', 'الدهناء', 'الصمان', 'الربع الخالي']
      },
      {
        id: 'c22_g4',
        tier: 4,
        title: 'مصطلحات تصف آثار المطر والربيع في البر',
        explanation: 'وسم، روضة، شعيب، غدير — كلمات يفرح بها أهل البر كل موسم',
        words: ['وسم', 'روضة', 'شعيب', 'غدير']
      }
    ]
  },
  // Puzzle 23 — السيارات والقيادة اليومية
  {
    id: 'conn_23',
    groups: [
      {
        id: 'c23_g1',
        tier: 1,
        title: 'أجزاء خارجية ظاهرة في السيارة',
        words: ['صدام', 'رفرف', 'كبوت', 'شنطة']
      },
      {
        id: 'c23_g2',
        tier: 2,
        title: 'تحذيرات ومؤشرات على لوحة القيادة',
        words: ['سرعة', 'بنزين', 'حرارة', 'بطارية']
      },
      {
        id: 'c23_g3',
        tier: 3,
        title: 'عناصر تنظيم السير في الشوارع',
        words: ['إشارة', 'دوار', 'مطب', 'تقاطع']
      },
      {
        id: 'c23_g4',
        tier: 4,
        title: 'أدوات إنقاذ وصيانة تُحمل في صندوق السيارة',
        explanation: 'عفريتة، اشتراك، طفاية، مثلث — تجهيزات ضرورية للطرق الطويلة',
        words: ['عفريتة', 'اشتراك', 'طفاية', 'مثلث']
      }
    ]
  },
  // Puzzle 24 — المعادن والمجوهرات والأحجار
  {
    id: 'conn_24',
    groups: [
      {
        id: 'c24_g1',
        tier: 1,
        title: 'أنواع الحلي والزينة التقليدية',
        words: ['سوار', 'خاتم', 'قلادة', 'خلخال']
      },
      {
        id: 'c24_g2',
        tier: 2,
        title: 'أحجار طبيعية وشبه كريمة للتسبيح والخواتم',
        words: ['عقيق', 'كهرمان', 'يسر', 'يشم']
      },
      {
        id: 'c24_g3',
        tier: 3,
        title: 'درجات وأشكال لمعان الأسطح',
        words: ['بريق', 'وهج', 'ساطع', 'مطفي']
      },
      {
        id: 'c24_g4',
        tier: 4,
        title: 'كلمات تصف عيارات الذهب أو أسماء عملات تاريخية',
        explanation: 'دينار، درهم، مثقال، قيراط — وحدات نقد ووزن عربية تاريخية',
        words: ['دينار', 'درهم', 'مثقال', 'قيراط']
      }
    ]
  },
  // Puzzle 25 — الكلمات المربكة والألعاب الذهنية
  {
    id: 'conn_25',
    groups: [
      {
        id: 'c25_g1',
        tier: 1,
        title: 'فصول السنة الأربعة',
        words: ['ربيع', 'صيف', 'خريف', 'شتاء']
      },
      {
        id: 'c25_g2',
        tier: 2,
        title: 'أيام تتكرر فيها تجمعات العائلة والأصدقاء',
        words: ['الخميس', 'الجمعة', 'السبت', 'الأحد']
      },
      {
        id: 'c25_g3',
        tier: 3,
        title: 'الأشهر الهجرية الحرم الأربعة',
        explanation: 'ذو القعدة، ذو الحجة، محرم، رجب — الأشهر الحرم الأربعة',
        words: ['ذو القعدة', 'ذو الحجة', 'محرم', 'رجب']
      },
      {
        id: 'c25_g4',
        tier: 4,
        title: 'مناسبات وإجازات دينية واجتماعية كبرى',
        words: ['رمضان', 'الفطر', 'الأضحى', 'عرفة']
      }
    ]
  },
  // Puzzle 26 — الطبخ والضيافة والسفرة
  {
    id: 'conn_26',
    groups: [
      {
        id: 'c26_g1',
        tier: 1,
        title: 'أدوات المائدة الأساسية',
        words: ['ملعقة', 'شوكة', 'سكين', 'صحن']
      },
      {
        id: 'c26_g2',
        tier: 2,
        title: 'أواني الطبخ على النار',
        words: ['قدر', 'مقلاة', 'صينية', 'طاجن']
      },
      {
        id: 'c26_g3',
        tier: 3,
        title: 'مقبلات وشوربات مألوفة على مائدة العشاء',
        words: ['حمص', 'تبولة', 'سمبوسة', 'شوربة']
      },
      {
        id: 'c26_g4',
        tier: 4,
        title: 'أفعال ومراحل تحضير الطعام بالحرارة',
        explanation: 'سلق، قلي، شوي، تبخير — أربع طرق طهي كلاسيكية',
        words: ['سلق', 'قلي', 'شوي', 'تبخير']
      }
    ]
  }
];

/**
 * Returns local calendar date key `YYYY-MM-DD`.
 */
export function getConnectionsLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Deterministic 32-bit seed derived from local `YYYY-MM-DD`.
 */
export function computeDailyConnectionsSeed(dateKey: string = getConnectionsLocalDateKey()): number {
  let hash = 2166136261;
  const key = `majlis_connections_${dateKey}`;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) || 987654321;
}

export function getConnectionsPuzzleById(id: string): ConnectionsPuzzle | null {
  return CONNECTIONS_PUZZLES.find((p) => p.id === id) ?? null;
}

export function getConnectionsPuzzleNumber(id: string): number {
  const idx = CONNECTIONS_PUZZLES.findIndex((p) => p.id === id);
  return idx >= 0 ? idx + 1 : 1;
}

/**
 * Daily puzzle: strictly deterministic across all users on the same local date.
 * Bypasses localStorage shuffle-bag.
 */
export function pickDailyConnectionsPuzzle(
  dateKey: string = getConnectionsLocalDateKey()
): { puzzle: ConnectionsPuzzle; puzzleNumber: number; seed: number; dateKey: string } {
  const seed = computeDailyConnectionsSeed(dateKey);
  const rng = mulberry32(seed);
  const idx = Math.floor(rng() * CONNECTIONS_PUZZLES.length);
  const puzzle = CONNECTIONS_PUZZLES[idx];
  return { puzzle, puzzleNumber: idx + 1, seed, dateKey };
}

/**
 * Seeded 1v1 puzzle picker: strictly deterministic from matchSeed.
 * Bypasses localStorage shuffle-bag so both phones always play the exact same puzzle.
 */
export function pickSeededConnectionsPuzzle(matchSeed: number): {
  puzzle: ConnectionsPuzzle;
  puzzleNumber: number;
} {
  const rng = mulberry32(matchSeed);
  const idx = Math.floor(rng() * CONNECTIONS_PUZZLES.length);
  return {
    puzzle: CONNECTIONS_PUZZLES[idx],
    puzzleNumber: idx + 1
  };
}

/**
 * Diverse Solo puzzle picker: uses smartRandom.ts persistent shuffle-bag
 * so Solo players cycle through all 26 puzzles before repeating.
 */
export function pickDiverseSoloConnectionsPuzzle(
  excludeId?: string
): { puzzle: ConnectionsPuzzle; puzzleNumber: number } {
  const pool = excludeId && CONNECTIONS_PUZZLES.length > 1
    ? CONNECTIONS_PUZZLES.filter((p) => p.id !== excludeId)
    : CONNECTIONS_PUZZLES;
  const drawn = drawFromPersistentDeck(pool, [], Math.random, CONNECTIONS_BAG_KEY);
  return {
    puzzle: drawn.item,
    puzzleNumber: getConnectionsPuzzleNumber(drawn.item.id)
  };
}

/**
 * Validation helper used by unit tests (and optional debug assertions).
 */
export function normalizeConnectionsWordKey(word: string): string {
  return normalizeArabicWord(word, { stripAl: false });
}
