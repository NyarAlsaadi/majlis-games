export interface MemoryThemeItem {
  key: string;
  emoji: string;
  label: string;
}

export interface MemoryThemeDef {
  id: string;
  label: string;
  emoji: string;
  items: MemoryThemeItem[];
}

export const MEMORY_MATCH_THEMES: MemoryThemeDef[] = [
  {
    id: 'saudi_food',
    label: 'أكلات سعودية',
    emoji: '🍽️',
    items: [
      { key: 'kabsa', emoji: '🍗', label: 'كبسة' },
      { key: 'coffee', emoji: '☕', label: 'قهوة' },
      { key: 'dates', emoji: '🌴', label: 'تمر' },
      { key: 'samosa', emoji: '🥟', label: 'سمبوسة' },
      { key: 'luqaimat', emoji: '🍯', label: 'لقيمات' },
      { key: 'shawarma', emoji: '🌯', label: 'شاورما' },
      { key: 'falafel', emoji: '🧆', label: 'فلافل' },
      { key: 'tea', emoji: '🫖', label: 'شاي كرك' },
      { key: 'bread', emoji: '🫓', label: 'تميس' },
      { key: 'watermelon', emoji: '🍉', label: 'حبحب' },
      { key: 'mango', emoji: '🥭', label: 'مانجو' },
      { key: 'grapes', emoji: '🍇', label: 'ورق عنب' }
    ]
  },
  {
    id: 'animals',
    label: 'حيوانات لطيفة',
    emoji: '🦁',
    items: [
      { key: 'camel', emoji: '🐫', label: 'جمل' },
      { key: 'falcon', emoji: '🦅', label: 'صقر' },
      { key: 'lion', emoji: '🦁', label: 'أسد' },
      { key: 'elephant', emoji: '🐘', label: 'فيل' },
      { key: 'giraffe', emoji: '🦒', label: 'زرافة' },
      { key: 'penguin', emoji: '🐧', label: 'بطريق' },
      { key: 'panda', emoji: '🐼', label: 'باندا' },
      { key: 'dolphin', emoji: '🐬', label: 'دلفين' },
      { key: 'turtle', emoji: '🐢', label: 'سلحفاة' },
      { key: 'butterfly', emoji: '🦋', label: 'فراشة' },
      { key: 'horse', emoji: '🐎', label: 'حصان' },
      { key: 'rabbit', emoji: '🐰', label: 'أرنب' }
    ]
  },
  {
    id: 'heritage',
    label: 'تراث ورحلات',
    emoji: '⛺',
    items: [
      { key: 'tent', emoji: '⛺', label: 'خيمة' },
      { key: 'fire', emoji: '🔥', label: 'شبة نار' },
      { key: 'mosque', emoji: '🕌', label: 'مسجد' },
      { key: 'lantern', emoji: '🏮', label: 'فانوس' },
      { key: 'crescent', emoji: '🌙', label: 'هلال' },
      { key: 'compass', emoji: '🧭', label: 'بوصلة' },
      { key: 'mountain', emoji: '⛰️', label: 'جبل' },
      { key: 'desert', emoji: '🏜️', label: 'صحراء' },
      { key: 'ring', emoji: '💍', label: 'محيبس' },
      { key: 'incense', emoji: '🪔', label: 'مبخرة' },
      { key: 'palm', emoji: '🌴', label: 'نخلة' },
      { key: 'gift', emoji: '🎁', label: 'عيدية' }
    ]
  },
  {
    id: 'fun',
    label: 'إيموجي مرح',
    emoji: '🎉',
    items: [
      { key: 'rocket', emoji: '🚀', label: 'صاروخ' },
      { key: 'star', emoji: '⭐', label: 'نجمة' },
      { key: 'balloon', emoji: '🎈', label: 'بالون' },
      { key: 'trophy', emoji: '🏆', label: 'كأس' },
      { key: 'crown', emoji: '👑', label: 'تاج' },
      { key: 'diamond', emoji: '💎', label: 'ماسة' },
      { key: 'rainbow', emoji: '🌈', label: 'قوس' },
      { key: 'music', emoji: '🎵', label: 'نغمة' },
      { key: 'gamepad', emoji: '🎮', label: 'لعب' },
      { key: 'soccer', emoji: '⚽', label: 'كرة' },
      { key: 'camera', emoji: '📸', label: 'كاميرا' },
      { key: 'ice', emoji: '🍦', label: 'آيسكريم' }
    ]
  }
];
