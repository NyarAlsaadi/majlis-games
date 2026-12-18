import { normalizeArabicWord } from '../../utils/arabicNormalize';

export type CodenamesSemanticTag =
  | 'kitchen'
  | 'nature'
  | 'sea'
  | 'travel'
  | 'home'
  | 'body'
  | 'sport'
  | 'school'
  | 'clothes'
  | 'sky'
  | 'tech'
  | 'heritage'
  | 'tools'
  | 'time'
  | 'royal'
  | 'sound'
  | 'animals'
  | 'money'
  | 'city'
  | 'arts';

export interface CodenamesWordItem {
  id: string;
  word: string;
  tags: CodenamesSemanticTag[];
  bridge?: boolean;
  polysemous?: boolean;
}

type RawEntry = [id: string, word: string, tags: CodenamesSemanticTag[], polysemous?: boolean];

const RAW_CODENAMES_WORDS: RawEntry[] = [
  // === Everyday Polysemous / Dual-Meaning Bridge Words ===
  ['cn_001', 'عين', ['body', 'nature'], true],
  ['cn_002', 'برج', ['city', 'sky'], true],
  ['cn_003', 'جناح', ['animals', 'travel'], true],
  ['cn_004', 'تاج', ['royal', 'body'], true],
  ['cn_005', 'موجة', ['sea', 'sound'], true],
  ['cn_006', 'قلب', ['body', 'arts'], true],
  ['cn_007', 'ساعة', ['time', 'clothes'], true],
  ['cn_008', 'خط', ['school', 'city'], true],
  ['cn_009', 'ورقة', ['nature', 'school'], true],
  ['cn_010', 'مفتاح', ['home', 'tools'], true],
  ['cn_011', 'جسر', ['city', 'travel'], true],
  ['cn_012', 'قصر', ['royal', 'home'], true],
  ['cn_013', 'باب', ['home', 'school'], true],
  ['cn_014', 'رصيف', ['city', 'sea'], true],
  ['cn_015', 'سلك', ['tech', 'tools'], true],
  ['cn_016', 'خريطة', ['travel', 'school'], true],
  ['cn_017', 'شراع', ['sea', 'travel'], true],
  ['cn_018', 'قلم', ['school', 'arts'], true],
  ['cn_019', 'ظل', ['sky', 'nature'], true],
  ['cn_020', 'حقل', ['nature', 'tech'], true],
  ['cn_021', 'نقطة', ['sport', 'school'], true],
  ['cn_022', 'مسمار', ['tools', 'home'], true],
  ['cn_023', 'حرف', ['school', 'arts'], true],
  ['cn_024', 'فصل', ['school', 'time'], true],
  ['cn_025', 'سلسلة', ['royal', 'tools'], true],
  ['cn_026', 'قناع', ['arts', 'clothes'], true],
  ['cn_027', 'لوح', ['school', 'sea'], true],
  ['cn_028', 'ميدان', ['city', 'sport'], true],
  ['cn_029', 'ختم', ['royal', 'school'], true],
  ['cn_030', 'وتر', ['sound', 'body'], true],
  ['cn_031', 'شعلة', ['sport', 'heritage'], true],
  ['cn_032', 'صورة', ['tech', 'arts'], true],
  ['cn_033', 'مقعد', ['home', 'travel'], true],
  ['cn_034', 'صفحة', ['school', 'tech'], true],
  ['cn_035', 'شاشة', ['tech', 'home'], true],
  ['cn_036', 'جذر', ['nature', 'school'], true],
  ['cn_037', 'شبكة', ['sport', 'tech'], true],
  ['cn_038', 'شارة', ['city', 'sport'], true],
  ['cn_039', 'دائرة', ['school', 'city'], true],
  ['cn_040', 'كرة', ['sport', 'sky'], true],
  ['cn_041', 'نار', ['kitchen', 'nature'], true],
  ['cn_042', 'ذهب', ['money', 'royal'], true],
  ['cn_043', 'شمس', ['sky', 'time'], true],
  ['cn_044', 'قمر', ['sky', 'time'], true],
  ['cn_045', 'نجم', ['sky', 'arts'], true],
  ['cn_046', 'بحر', ['sea', 'travel'], true],
  ['cn_047', 'سحاب', ['sky', 'clothes'], true],
  ['cn_048', 'زيت', ['kitchen', 'tools'], true],
  ['cn_049', 'سلم', ['tools', 'home'], true],
  ['cn_050', 'قوس', ['sky', 'sport'], true],
  ['cn_051', 'سهم', ['money', 'sport'], true],
  ['cn_052', 'درع', ['sport', 'heritage'], true],
  ['cn_053', 'كأس', ['sport', 'kitchen'], true],
  ['cn_054', 'تاريخ', ['time', 'kitchen'], true],
  ['cn_055', 'عود', ['heritage', 'sound'], true],
  ['cn_056', 'علم', ['royal', 'school'], true],
  ['cn_057', 'عدسة', ['tech', 'body'], true],
  ['cn_058', 'مرآة', ['home', 'clothes'], true],
  ['cn_059', 'بصمة', ['body', 'tech'], true],
  ['cn_060', 'إشارة', ['city', 'tech'], true],
  ['cn_061', 'عجلة', ['travel', 'tools'], true],
  ['cn_062', 'زر', ['clothes', 'tech'], true],
  ['cn_063', 'جرس', ['school', 'sound'], true],
  ['cn_064', 'خيط', ['clothes', 'tools'], true],
  ['cn_065', 'إبرة', ['clothes', 'body'], true],
  ['cn_066', 'حبر', ['school', 'arts'], true],
  ['cn_067', 'ريشة', ['animals', 'arts'], true],
  ['cn_068', 'لسان', ['body', 'sound'], true],
  ['cn_069', 'صوت', ['sound', 'tech'], true],
  ['cn_070', 'صدى', ['sound', 'nature'], true],
  ['cn_071', 'ضوء', ['sky', 'home'], true],
  ['cn_072', 'ظرف', ['home', 'time'], true],
  ['cn_073', 'نفس', ['body', 'sport'], true],
  ['cn_074', 'هدف', ['sport', 'money'], true],
  ['cn_075', 'مركز', ['city', 'sport'], true],
  ['cn_076', 'قمة', ['nature', 'sport'], true],
  ['cn_077', 'عمود', ['home', 'city'], true],
  ['cn_078', 'معدن', ['tools', 'money'], true],
  ['cn_079', 'رمل', ['nature', 'sea'], true],
  ['cn_080', 'نبض', ['body', 'time'], true],
  ['cn_081', 'طابع', ['travel', 'arts'], true],
  ['cn_082', 'ثمرة', ['kitchen', 'nature'], true],
  ['cn_083', 'غصن', ['nature', 'heritage'], true],
  ['cn_084', 'عقد', ['clothes', 'money'], true],
  ['cn_085', 'دور', ['home', 'arts'], true],
  ['cn_086', 'حارس', ['sport', 'city'], true],
  ['cn_087', 'تذكرة', ['travel', 'money'], true],
  ['cn_088', 'حساب', ['money', 'school'], true],
  ['cn_089', 'منبه', ['time', 'sound'], true],

  // === Kitchen & Food (مطبخ وأكل) ===
  ['cn_090', 'قهوة', ['kitchen', 'heritage']],
  ['cn_091', 'شاي', ['kitchen', 'home']],
  ['cn_092', 'خبز', ['kitchen', 'home']],
  ['cn_093', 'عسل', ['kitchen', 'nature']],
  ['cn_094', 'سكر', ['kitchen', 'body']],
  ['cn_095', 'ملح', ['kitchen', 'sea']],
  ['cn_096', 'تمر', ['kitchen', 'heritage']],
  ['cn_097', 'ماء', ['kitchen', 'nature']],
  ['cn_098', 'ملعقة', ['kitchen', 'tools']],
  ['cn_099', 'سكين', ['kitchen', 'tools']],
  ['cn_100', 'صحن', ['kitchen', 'home']],
  ['cn_101', 'كوب', ['kitchen', 'home']],
  ['cn_102', 'قدر', ['kitchen', 'home']],
  ['cn_103', 'فرن', ['kitchen', 'home']],
  ['cn_104', 'ثلاجة', ['kitchen', 'tech']],
  ['cn_105', 'طاولة', ['kitchen', 'home']],
  ['cn_106', 'مطبخ', ['kitchen', 'home']],
  ['cn_107', 'سمك', ['kitchen', 'sea']],
  ['cn_108', 'دجاج', ['kitchen', 'animals']],
  ['cn_109', 'لحم', ['kitchen', 'animals']],
  ['cn_110', 'حليب', ['kitchen', 'animals']],
  ['cn_111', 'جبن', ['kitchen']],
  ['cn_112', 'تفاح', ['kitchen', 'nature']],
  ['cn_113', 'موز', ['kitchen', 'nature']],
  ['cn_114', 'ليمون', ['kitchen', 'nature']],
  ['cn_115', 'فلفل', ['kitchen', 'nature']],
  ['cn_116', 'قمح', ['kitchen', 'nature']],
  ['cn_117', 'دلة', ['kitchen', 'heritage']],
  ['cn_118', 'فنجال', ['kitchen', 'heritage']],
  ['cn_119', 'مائدة', ['kitchen', 'home']],
  ['cn_120', 'وليمة', ['kitchen', 'royal']],
  ['cn_121', 'ثلج', ['kitchen', 'sky']],

  // === Sea & Coastal (بحر وساحل) ===
  ['cn_122', 'شاطئ', ['sea', 'travel']],
  ['cn_123', 'جزيرة', ['sea', 'nature']],
  ['cn_124', 'ميناء', ['sea', 'city']],
  ['cn_125', 'سفينة', ['sea', 'travel']],
  ['cn_126', 'قارب', ['sea', 'travel']],
  ['cn_127', 'مجداف', ['sea', 'tools']],
  ['cn_128', 'مرساة', ['sea', 'tools']],
  ['cn_129', 'منارة', ['sea', 'city']],
  ['cn_130', 'غواص', ['sea', 'sport']],
  ['cn_131', 'لؤلؤ', ['sea', 'royal']],
  ['cn_132', 'مرجان', ['sea', 'nature']],
  ['cn_133', 'حوت', ['sea', 'animals']],
  ['cn_134', 'قرش', ['sea', 'animals']],
  ['cn_135', 'دلفين', ['sea', 'animals']],

  // === Nature & Weather (طبيعة وطقس) ===
  ['cn_136', 'جبل', ['nature', 'travel']],
  ['cn_137', 'صحراء', ['nature', 'heritage']],
  ['cn_138', 'نهر', ['nature', 'travel']],
  ['cn_139', 'شلال', ['nature', 'travel']],
  ['cn_140', 'واحة', ['nature', 'travel']],
  ['cn_141', 'غابة', ['nature', 'animals']],
  ['cn_142', 'حديقة', ['nature', 'city']],
  ['cn_143', 'شجرة', ['nature', 'home']],
  ['cn_144', 'نخلة', ['nature', 'heritage']],
  ['cn_145', 'وردة', ['nature', 'arts']],
  ['cn_146', 'بذرة', ['nature']],
  ['cn_147', 'شوك', ['nature']],
  ['cn_148', 'حجر', ['nature', 'tools']],
  ['cn_149', 'صخر', ['nature']],
  ['cn_150', 'تراب', ['nature']],
  ['cn_151', 'طين', ['nature', 'arts']],
  ['cn_152', 'كهف', ['nature', 'time']],
  ['cn_153', 'مغارة', ['nature', 'travel']],
  ['cn_154', 'بركان', ['nature']],
  ['cn_155', 'زلزال', ['nature', 'city']],
  ['cn_156', 'مطر', ['sky', 'nature']],
  ['cn_157', 'برق', ['sky', 'nature']],
  ['cn_158', 'رعد', ['sky', 'sound']],
  ['cn_159', 'عاصفة', ['sky', 'sea']],
  ['cn_160', 'رياح', ['sky', 'travel']],
  ['cn_161', 'غبار', ['sky', 'nature']],
  ['cn_162', 'ضباب', ['sky', 'travel']],
  ['cn_163', 'هواء', ['sky', 'nature']],
  ['cn_164', 'سماء', ['sky', 'nature']],
  ['cn_165', 'أفق', ['sky', 'travel']],
  ['cn_166', 'كوكب', ['sky']],
  ['cn_167', 'مجرة', ['sky']],
  ['cn_168', 'فضاء', ['sky', 'tech']],
  ['cn_169', 'شهاب', ['sky']],

  // === Animals (حيوانات) ===
  ['cn_170', 'أسد', ['animals', 'royal']],
  ['cn_171', 'صقر', ['animals', 'heritage']],
  ['cn_172', 'نسر', ['animals', 'sky']],
  ['cn_173', 'حمامة', ['animals', 'sky']],
  ['cn_174', 'جمل', ['animals', 'heritage']],
  ['cn_175', 'حصان', ['animals', 'sport']],
  ['cn_176', 'ذئب', ['animals', 'nature']],
  ['cn_177', 'ثعلب', ['animals', 'nature']],
  ['cn_178', 'فهد', ['animals', 'sport']],
  ['cn_179', 'قط', ['animals', 'home']],
  ['cn_180', 'كلب', ['animals', 'home']],
  ['cn_181', 'غزال', ['animals', 'nature']],
  ['cn_182', 'أرنب', ['animals', 'nature']],
  ['cn_183', 'نحلة', ['animals', 'kitchen']],
  ['cn_184', 'فراشة', ['animals', 'arts']],
  ['cn_185', 'عنكبوت', ['animals', 'tech']],
  ['cn_186', 'ثعبان', ['animals', 'nature']],
  ['cn_187', 'سلحفاة', ['animals', 'time']],

  // === Body & Health (الجسم والصحة) ===
  ['cn_188', 'يد', ['body', 'tools']],
  ['cn_189', 'قدم', ['body', 'sport']],
  ['cn_190', 'رأس', ['body', 'royal']],
  ['cn_191', 'أذن', ['body', 'sound']],
  ['cn_192', 'أنف', ['body']],
  ['cn_193', 'أسنان', ['body', 'kitchen']],
  ['cn_194', 'عظم', ['body', 'animals']],
  ['cn_195', 'دم', ['body']],
  ['cn_196', 'عقل', ['body', 'school']],
  ['cn_197', 'ذاكرة', ['body', 'tech']],
  ['cn_198', 'طبيب', ['body', 'city']],
  ['cn_199', 'مستشفى', ['body', 'city']],
  ['cn_200', 'دواء', ['body']],
  ['cn_201', 'شعر', ['body', 'arts']],

  // === Home & Heritage (البيت والتراث) ===
  ['cn_202', 'غرفة', ['home']],
  ['cn_203', 'نافذة', ['home', 'city']],
  ['cn_204', 'سقف', ['home', 'sky']],
  ['cn_205', 'جدار', ['home', 'city']],
  ['cn_206', 'درج', ['home']],
  ['cn_207', 'مصعد', ['home', 'city']],
  ['cn_208', 'سرير', ['home', 'time']],
  ['cn_209', 'وسادة', ['home', 'travel']],
  ['cn_210', 'سجادة', ['home', 'heritage']],
  ['cn_211', 'ستارة', ['home', 'clothes']],
  ['cn_212', 'كنبة', ['home']],
  ['cn_213', 'مجلس', ['home', 'heritage']],
  ['cn_214', 'خيمة', ['heritage', 'travel']],
  ['cn_215', 'بخور', ['heritage', 'home']],
  ['cn_216', 'عطر', ['heritage', 'clothes']],
  ['cn_217', 'مسك', ['heritage']],
  ['cn_218', 'فانوس', ['heritage', 'home']],
  ['cn_219', 'شمعة', ['home', 'time']],
  ['cn_220', 'مصباح', ['home', 'tech']],
  ['cn_221', 'قفل', ['home', 'tools']],
  ['cn_222', 'خزنة', ['home', 'money']],
  ['cn_223', 'صندوق', ['home', 'tools']],
  ['cn_224', 'هدية', ['home', 'money']],
  ['cn_225', 'حفلة', ['home', 'sound']],
  ['cn_226', 'فحم', ['heritage', 'kitchen']],
  ['cn_227', 'جمر', ['heritage', 'kitchen']],
  ['cn_228', 'رماد', ['heritage', 'nature']],
  ['cn_229', 'دخان', ['nature', 'city']],

  // === Clothes & Accessories (ملابس وإكسسوار) ===
  ['cn_230', 'ثوب', ['clothes', 'heritage']],
  ['cn_231', 'شماغ', ['clothes', 'heritage']],
  ['cn_232', 'بشت', ['clothes', 'royal']],
  ['cn_233', 'عباءة', ['clothes', 'heritage']],
  ['cn_234', 'قميص', ['clothes']],
  ['cn_235', 'بنطلون', ['clothes']],
  ['cn_236', 'معطف', ['clothes', 'travel']],
  ['cn_237', 'حذاء', ['clothes', 'sport']],
  ['cn_238', 'قبعة', ['clothes', 'sport']],
  ['cn_239', 'نظارة', ['clothes', 'body']],
  ['cn_240', 'خاتم', ['clothes', 'royal']],
  ['cn_241', 'سوار', ['clothes', 'royal']],
  ['cn_242', 'حزام', ['clothes', 'travel']],
  ['cn_243', 'حقيبة', ['clothes', 'travel']],

  // === Travel & City (سفر ومدينة) ===
  ['cn_244', 'طائرة', ['travel', 'sky']],
  ['cn_245', 'مطار', ['travel', 'city']],
  ['cn_246', 'قطار', ['travel', 'city']],
  ['cn_247', 'محطة', ['travel', 'city']],
  ['cn_248', 'سيارة', ['travel', 'city']],
  ['cn_249', 'مقود', ['travel', 'tools']],
  ['cn_250', 'شارع', ['city', 'travel']],
  ['cn_251', 'طريق', ['travel', 'city']],
  ['cn_252', 'نفق', ['city', 'travel']],
  ['cn_253', 'فندق', ['travel', 'city']],
  ['cn_254', 'جواز', ['travel', 'royal']],
  ['cn_255', 'رحلة', ['travel', 'time']],
  ['cn_256', 'مخيم', ['travel', 'nature']],
  ['cn_257', 'مدينة', ['city']],
  ['cn_258', 'قرية', ['city', 'nature']],
  ['cn_259', 'سوق', ['city', 'money']],
  ['cn_260', 'مسجد', ['city', 'heritage']],
  ['cn_261', 'متحف', ['city', 'heritage']],
  ['cn_262', 'محكمة', ['city', 'royal']],
  ['cn_263', 'سجن', ['city']],
  ['cn_264', 'بنك', ['city', 'money']],
  ['cn_265', 'مكتب', ['city', 'school']],

  // === Sport (رياضة) ===
  ['cn_266', 'ملعب', ['sport', 'city']],
  ['cn_267', 'مرمى', ['sport']],
  ['cn_268', 'فريق', ['sport']],
  ['cn_269', 'مدرب', ['sport']],
  ['cn_270', 'حكم', ['sport', 'royal']],
  ['cn_271', 'ميدالية', ['sport', 'royal']],
  ['cn_272', 'سباق', ['sport', 'time']],
  ['cn_273', 'صفارة', ['sport', 'sound']],
  ['cn_274', 'مضرب', ['sport', 'tools']],
  ['cn_275', 'بطل', ['sport', 'royal']],

  // === School & Office (مدرسة وكتابة) ===
  ['cn_276', 'كتاب', ['school', 'arts']],
  ['cn_277', 'دفتر', ['school']],
  ['cn_278', 'مسطرة', ['school', 'tools']],
  ['cn_279', 'ممحاة', ['school']],
  ['cn_280', 'سبورة', ['school']],
  ['cn_281', 'مكتبة', ['school', 'home']],
  ['cn_282', 'مدرسة', ['school', 'city']],
  ['cn_283', 'جامعة', ['school', 'city']],
  ['cn_284', 'امتحان', ['school', 'time']],
  ['cn_285', 'شهادة', ['school', 'royal']],
  ['cn_286', 'رسالة', ['school', 'travel']],
  ['cn_287', 'عنوان', ['school', 'city']],
  ['cn_288', 'مثلث', ['school', 'arts']],
  ['cn_289', 'مربع', ['school', 'city']],
  ['cn_290', 'مختبر', ['school', 'tech']],

  // === Tech & Media (تقنية وصوت) ===
  ['cn_291', 'جوال', ['tech', 'sound']],
  ['cn_292', 'شاحن', ['tech']],
  ['cn_293', 'كاميرا', ['tech', 'arts']],
  ['cn_294', 'سماعة', ['tech', 'sound']],
  ['cn_295', 'ميكروفون', ['tech', 'sound']],
  ['cn_296', 'تلفاز', ['tech', 'home']],
  ['cn_297', 'راديو', ['tech', 'sound']],
  ['cn_298', 'طابعة', ['tech', 'school']],
  ['cn_299', 'إنترنت', ['tech']],
  ['cn_300', 'بطارية', ['tech', 'tools']],
  ['cn_301', 'روبوت', ['tech']],
  ['cn_302', 'كهرباء', ['tech', 'home']],
  ['cn_303', 'رادار', ['tech', 'travel']],
  ['cn_304', 'صاروخ', ['tech', 'sky']],
  ['cn_305', 'شيفرة', ['tech', 'school']],

  // === Tools & Craft (أدوات) ===
  ['cn_306', 'مطرقة', ['tools', 'home']],
  ['cn_307', 'منشار', ['tools', 'nature']],
  ['cn_308', 'مفك', ['tools']],
  ['cn_309', 'مقص', ['tools', 'clothes']],
  ['cn_310', 'حبل', ['tools', 'travel']],
  ['cn_311', 'خشب', ['tools', 'nature']],
  ['cn_312', 'حديد', ['tools', 'city']],
  ['cn_313', 'زجاج', ['tools', 'home']],
  ['cn_314', 'رخام', ['home', 'royal']],
  ['cn_315', 'مغناطيس', ['tools', 'tech']],
  ['cn_316', 'بوصلة', ['tools', 'travel']],

  // === Money & Commerce (مال وتجارة) ===
  ['cn_317', 'محفظة', ['money', 'clothes']],
  ['cn_318', 'فاتورة', ['money', 'kitchen']],
  ['cn_319', 'عملة', ['money', 'travel']],
  ['cn_320', 'كنز', ['money', 'sea']],
  ['cn_321', 'ثروة', ['money', 'royal']],
  ['cn_322', 'فضة', ['money', 'royal']],
  ['cn_323', 'ماس', ['money', 'royal']],
  ['cn_324', 'ميزان', ['money', 'kitchen']],

  // === Time (الوقت والمواسم) ===
  ['cn_325', 'فجر', ['time', 'sky']],
  ['cn_326', 'غروب', ['time', 'sky']],
  ['cn_327', 'ليل', ['time', 'sky']],
  ['cn_328', 'نهار', ['time', 'sky']],
  ['cn_329', 'شتاء', ['time', 'clothes']],
  ['cn_330', 'صيف', ['time', 'sea']],
  ['cn_331', 'ربيع', ['time', 'nature']],
  ['cn_332', 'خريف', ['time', 'nature']],
  ['cn_333', 'عيد', ['time', 'home']],
  ['cn_334', 'رمضان', ['time', 'heritage']],
  ['cn_335', 'إجازة', ['time', 'travel']],
  ['cn_336', 'مستقبل', ['time']],

  // === Royal, Heritage & Arts (ملكي وفنون) ===
  ['cn_337', 'ملك', ['royal']],
  ['cn_338', 'أمير', ['royal']],
  ['cn_339', 'قلعة', ['royal', 'heritage']],
  ['cn_340', 'سيف', ['royal', 'heritage']],
  ['cn_341', 'قاضي', ['royal', 'city']],
  ['cn_342', 'وطن', ['royal', 'heritage']],
  ['cn_343', 'طبل', ['sound', 'heritage']],
  ['cn_344', 'ناي', ['sound', 'arts']],
  ['cn_345', 'مسرح', ['arts', 'city']],
  ['cn_346', 'لوحة', ['arts', 'home']],
  ['cn_347', 'فرشاة', ['arts', 'home']],
  ['cn_348', 'لون', ['arts', 'nature']],
  ['cn_349', 'نغمة', ['sound', 'arts']],
  ['cn_350', 'أسطورة', ['arts', 'heritage']]
];

function deduplicateCodenamesWords(entries: RawEntry[]): CodenamesWordItem[] {
  const seenNormalized = new Set<string>();
  const clean: CodenamesWordItem[] = [];

  for (const [id, rawWord, tags, polysemous] of entries) {
    const word = rawWord.trim();
    if (!word || /\s/.test(word)) continue;
    const norm = normalizeArabicWord(word, { stripAl: false });
    if (!norm || seenNormalized.has(norm)) continue;
    seenNormalized.add(norm);
    clean.push(
      polysemous
        ? { id, word, tags, bridge: true, polysemous: true }
        : { id, word, tags }
    );
  }

  return clean;
}

export const CODENAMES_WORDS: CodenamesWordItem[] = deduplicateCodenamesWords(RAW_CODENAMES_WORDS);
