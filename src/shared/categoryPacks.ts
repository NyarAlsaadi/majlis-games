export interface CategoryPackOption {
  id: string;
  label: string;
  icon: string;
}

export type GuessPlaceCategoryId =
  | 'all'
  | 'countries'
  | 'football'
  | 'saudi_gulf'
  | 'history'
  | 'cinema';

export const GUESS_PLACE_CATEGORIES: Array<{
  id: GuessPlaceCategoryId;
  label: string;
  icon: string;
}> = [
  { id: 'all', label: 'كوكتيل شامل', icon: '🎲' },
  { id: 'countries', label: 'دول وعواصم', icon: '🌍' },
  { id: 'football', label: 'لاعبين وأندية كرة قدم', icon: '⚽' },
  { id: 'saudi_gulf', label: 'مدن ومعالم سعودية وخليجية', icon: '🕌' },
  { id: 'history', label: 'شخصيات تاريخية وعلماء', icon: '📜' },
  { id: 'cinema', label: 'أفلام ومسلسلات مشهورة', icon: '🎬' }
];

export const HIGHER_LOWER_CATEGORIES: CategoryPackOption[] = [
  { id: 'all', label: 'الكل', icon: '🎲' },
  { id: 'area_km2', label: 'مساحة الدول', icon: '🗺️' },
  { id: 'height_m', label: 'ارتفاع المعالم والجبال', icon: '🏔️' },
  { id: 'river_km', label: 'طول الأنهار', icon: '🌊' },
  { id: 'year_ce', label: 'تاريخ الاختراعات', icon: '📅' },
  { id: 'space_diameter_km', label: 'أقطار الكواكب والأقمار', icon: '🪐' }
];

export const TABOO_PACKS: CategoryPackOption[] = [
  { id: 'تراث وخليج', label: 'تراث وخليج', icon: '🐪' },
  { id: 'طعام ومطبخ', label: 'طعام ومطبخ', icon: '🍽️' },
  { id: 'أماكن ومعالم', label: 'أماكن ومعالم', icon: '🕌' },
  { id: 'تقنية وعلوم', label: 'تقنية وعلوم', icon: '💻' },
  { id: 'رياضة وهوايات', label: 'رياضة وهوايات', icon: '⚽' },
  { id: 'مهن وحياة', label: 'مهن وحياة', icon: '💼' },
  { id: 'حيوانات وطبيعة', label: 'حيوانات وطبيعة', icon: '🌿' },
  { id: 'فن وإعلام', label: 'فن وإعلام', icon: '🎬' },
  { id: 'تاريخ وثقافة', label: 'تاريخ وثقافة', icon: '📚' },
  { id: 'أدوات ومواصلات', label: 'أدوات ومواصلات', icon: '✈️' }
];

export const TIME_BOMB_PACKS: CategoryPackOption[] = [
  { id: 'جغرافيا', label: 'جغرافيا ومدن', icon: '🌍' },
  { id: 'طعام', label: 'طعام ومشروبات', icon: '🍕' },
  { id: 'رياضة', label: 'رياضة وألعاب', icon: '⚽' },
  { id: 'تاريخ', label: 'تاريخ وتراث', icon: '🏛️' },
  { id: 'حيوانات', label: 'حيوانات وطبيعة', icon: '🦁' },
  { id: 'تقنية', label: 'تقنية وتطبيقات', icon: '📱' },
  { id: 'مهن', label: 'مهن وأعمال', icon: '🩺' },
  { id: 'خليج', label: 'السعودية والخليج', icon: '🌴' },
  { id: 'ثقافة', label: 'ثقافة ولغة', icon: '📖' },
  { id: 'حياة يومية', label: 'أشياء وحياة يومية', icon: '🏠' }
];

export const CHESS_CLOCK_PACKS: CategoryPackOption[] = [
  { id: 'جغرافيا', label: 'جغرافيا ودول', icon: '🗺️' },
  { id: 'طعام', label: 'طعام ومطبخ', icon: '🍲' },
  { id: 'خليج', label: 'السعودية والخليج', icon: '🌴' },
  { id: 'رياضة', label: 'رياضة وكرة', icon: '⚽' },
  { id: 'تاريخ', label: 'تاريخ وشخصيات', icon: '📜' },
  { id: 'لغة', label: 'لغة وأمثال', icon: '✍️' },
  { id: 'حيوانات', label: 'حيوانات وطبيعة', icon: '🦅' },
  { id: 'تقنية', label: 'تقنية ومواقع', icon: '💻' },
  { id: 'مهن', label: 'مهن وهوايات', icon: '🎨' },
  { id: 'علوم', label: 'علوم وفضاء', icon: '🔬' },
  { id: 'حياة يومية', label: 'أشياء ومنزل', icon: '🛋️' },
  { id: 'ترفيه', label: 'سينما وفنون', icon: '🎬' }
];

export const CONVINCING_LIE_PACKS: CategoryPackOption[] = [
  { id: 'معلومة غريبة', label: 'معلومات غريبة', icon: '🤯' },
  { id: 'مثل شعبي', label: 'أمثال شعبية', icon: '💬' },
  { id: 'قانون تاريخي', label: 'قوانين تاريخية', icon: '⚖️' },
  { id: 'اختراع واكتشاف', label: 'اختراعات واكتشافات', icon: '💡' },
  { id: 'عادات وتقاليد', label: 'عادات الشعوب', icon: '🏮' },
  { id: 'كلمة نادرة', label: 'كلمات عربية نادرة', icon: '📖' },
  { id: 'حدث رياضي', label: 'طرائف رياضية', icon: '🏅' },
  { id: 'أصل التسمية', label: 'أصل التسميات', icon: '🔎' }
];

export const MILLIONAIRE_PACKS: CategoryPackOption[] = [
  { id: 'geography', label: 'جغرافيا ومعالم', icon: '🌍' },
  { id: 'science', label: 'علوم وفضاء وطب', icon: '🔬' },
  { id: 'history', label: 'تاريخ وحضارات', icon: '🏛️' },
  { id: 'islamic_arabic', label: 'ثقافة عربية وإسلامية', icon: '🕌' },
  { id: 'literature', label: 'لغة وأدب وفنون', icon: '📚' },
  { id: 'sports', label: 'رياضة وأولمبياد', icon: '⚽' },
  { id: 'heritage_food', label: 'تراث خليجي ومطبخ', icon: '☕' },
  { id: 'tech_econ', label: 'تقنية واقتصاد وطبيعة', icon: '💻' }
];

export function mapMillionaireCategoryToPack(rawCategory: string): string {
  const c = rawCategory.trim();
  if (c.includes('جغرافيا')) return 'geography';
  if (
    c.includes('علوم') ||
    c.includes('أحياء') ||
    c.includes('فلك') ||
    c.includes('فيزياء') ||
    c.includes('كيمياء') ||
    c.includes('طب') ||
    c.includes('رياضيات')
  ) {
    return 'science';
  }
  if (c.includes('تاريخ')) return 'history';
  if (c.includes('إسلام') || c.includes('ثقافة عربية') || c.includes('تراث عربي')) {
    return 'islamic_arabic';
  }
  if (c.includes('لغة') || c.includes('أدب') || c.includes('فنون') || c.includes('موسيقى')) {
    return 'literature';
  }
  if (c.includes('رياضة')) return 'sports';
  if (c.includes('تراث خليجي') || c.includes('مطبخ') || c.includes('طعام') || c.includes('تغذية')) {
    return 'heritage_food';
  }
  return 'tech_econ';
}

export const FACT_OR_RUMOR_PACKS: CategoryPackOption[] = [
  { id: 'science', label: 'علوم وفيزياء وكيمياء', icon: '⚛️' },
  { id: 'history', label: 'تاريخ وحضارات', icon: '📜' },
  { id: 'nature', label: 'حيوانات ونباتات وبيئة', icon: '🌿' },
  { id: 'space', label: 'فلك وفضاء ومناخ', icon: '🪐' },
  { id: 'medicine', label: 'طب وجسم الإنسان', icon: '🩺' },
  { id: 'geography', label: 'جغرافيا ومعالم', icon: '🗺️' },
  { id: 'culture', label: 'ثقافة ولغة وطعام', icon: '☕' },
  { id: 'tech_sports', label: 'تقنية واقتصاد ورياضة', icon: '🚀' }
];

export function mapFactOrRumorTopicToPack(rawTopic: string): string {
  const t = rawTopic.trim();
  if (t.includes('فلك') || t.includes('فضاء') || t.includes('مناخ')) return 'space';
  if (t.includes('طب')) return 'medicine';
  if (t.includes('تاريخ') || t.includes('عمارة')) return 'history';
  if (
    t.includes('حيوانات') ||
    t.includes('نبات') ||
    t.includes('بيئة') ||
    t.includes('طيور') ||
    t.includes('طبيعة') ||
    t.includes('أحياء')
  ) {
    return 'nature';
  }
  if (t.includes('جغرافيا') || t.includes('سياحة') || t.includes('مدن')) return 'geography';
  if (
    t.includes('طعام') ||
    t.includes('غذاء') ||
    t.includes('تغذية') ||
    t.includes('لغة') ||
    t.includes('ثقافة') ||
    t.includes('مجتمع')
  ) {
    return 'culture';
  }
  if (
    t.includes('تقنية') ||
    t.includes('تكنولوجيا') ||
    t.includes('اقتصاد') ||
    t.includes('شركات') ||
    t.includes('رياضة') ||
    t.includes('طيران')
  ) {
    return 'tech_sports';
  }
  return 'science';
}

export function mapRawCategoryToPack(
  raw: string,
  packs: CategoryPackOption[],
  fallbackIndex = 0
): string {
  const exact = packs.find((p) => p.id === raw);
  if (exact) return exact.id;
  for (const p of packs) {
    if (raw.includes(p.id) || p.label.includes(raw)) return p.id;
  }
  return packs[fallbackIndex % packs.length].id;
}
