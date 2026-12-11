export interface CategoryStopDef {
  id: string;
  label: string;
  placeholder: string;
}

export const CATEGORIES_STOP_LIST: CategoryStopDef[] = [
  { id: 'girl', label: 'اسم بنت', placeholder: 'مثال: مريم' },
  { id: 'boy', label: 'اسم ولد', placeholder: 'مثال: محمد' },
  { id: 'animal', label: 'حيوان', placeholder: 'مثال: مها' },
  { id: 'food', label: 'أكلة / طعام', placeholder: 'مثال: مندي' },
  { id: 'city', label: 'مدينة / دولة', placeholder: 'مثال: مكة' },
  { id: 'object', label: 'جماد / شيء', placeholder: 'مثال: مفتاح' },
  { id: 'job', label: 'مهنة', placeholder: 'مثال: مهندس' },
  { id: 'plant', label: 'نبات / فاكهة', placeholder: 'مثال: مانجو' },
  { id: 'brand', label: 'علامة تجارية', placeholder: 'مثال: مرسيدس' },
  { id: 'color_adj', label: 'لون / صفة', placeholder: 'مثال: مبدع' },
  { id: 'media', label: 'فيلم / مسلسل', placeholder: 'مثال: ماوكلي' },
  { id: 'app_game', label: 'تطبيق / لعبة', placeholder: 'مثال: ماينكرافت' },
  { id: 'kitchen', label: 'شيء في المطبخ', placeholder: 'مثال: ملعقة' },
  { id: 'majlis', label: 'شيء في المجلس', placeholder: 'مثال: مبخرة' }
];

export const DEFAULT_CATEGORY_IDS: [string, string, string, string] = [
  'girl',
  'boy',
  'animal',
  'city'
];

export const CATEGORIES_LETTERS: string[] = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ر', 'ز',
  'س', 'ش', 'ص', 'ط', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل',
  'م', 'ن', 'ه', 'و', 'ي'
];
