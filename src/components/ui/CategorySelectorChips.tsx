import { CheckSquare, Shuffle } from 'lucide-react';
import type { CategoryPackOption } from '../../shared/categoryPacks';

interface CategorySelectorChipsProps {
  title?: string;
  packs: CategoryPackOption[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  disabled?: boolean;
  /** Optional single-choice mode (e.g. 'all' or 1 specific category) */
  singleSelect?: boolean;
  /** Optional minimum active picks in multi-select mode */
  minSelected?: number;
  /** Number of random picks when pressing عشوائي 🎲 */
  randomPickCount?: number;
  accent?: 'amber' | 'sky' | 'teal' | 'fuchsia' | 'cyan' | 'rose' | 'emerald';
}

const ACCENT_ACTIVE: Record<NonNullable<CategorySelectorChipsProps['accent']>, string> = {
  amber: 'border-amber-400 bg-amber-500 text-slate-950',
  sky: 'border-sky-400 bg-sky-500 text-slate-950',
  teal: 'border-teal-400 bg-teal-500 text-slate-950',
  fuchsia: 'border-fuchsia-400 bg-fuchsia-500 text-slate-950',
  cyan: 'border-cyan-400 bg-cyan-500 text-slate-950',
  rose: 'border-rose-400 bg-rose-500 text-white',
  emerald: 'border-emerald-400 bg-emerald-500 text-slate-950'
};

export function CategorySelectorChips({
  title = 'اختيار الفئات',
  packs,
  selectedIds,
  onChange,
  disabled = false,
  singleSelect = false,
  minSelected = 1,
  randomPickCount = 3,
  accent = 'amber'
}: CategorySelectorChipsProps) {
  const effectiveSelected =
    selectedIds.length === 0 ? packs.map((p) => p.id) : selectedIds;
  const allSelected =
    !singleSelect && packs.every((p) => effectiveSelected.includes(p.id));

  const togglePack = (id: string) => {
    if (disabled) return;
    if (singleSelect) {
      onChange([id]);
      return;
    }
    const currentlyAll = selectedIds.length === 0;
    const base = currentlyAll ? packs.map((p) => p.id) : [...selectedIds];
    if (base.includes(id)) {
      if (base.length <= minSelected) return;
      onChange(base.filter((x) => x !== id));
    } else {
      onChange([...base, id]);
    }
  };

  const handleSelectAll = () => {
    if (disabled) return;
    if (singleSelect) {
      onChange([packs[0].id]);
    } else {
      onChange(packs.map((p) => p.id));
    }
  };

  const handleRandomPick = () => {
    if (disabled) return;
    const pool = singleSelect ? packs.filter((p) => p.id !== 'all') : [...packs];
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    if (singleSelect) {
      onChange([shuffled[0]?.id ?? packs[0].id]);
      return;
    }
    const pickCount = Math.min(pool.length, Math.max(minSelected, randomPickCount));
    onChange(shuffled.slice(0, pickCount).map((p) => p.id));
  };

  return (
    <div
      data-testid="category-selector-chips"
      className="rounded-2xl border border-slate-800/90 bg-slate-950/85 p-3 sm:p-4"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-200">{title}</span>
        {!disabled && (
          <div className="flex items-center gap-1.5">
            {!singleSelect && (
              <button
                type="button"
                onClick={handleSelectAll}
                data-testid="category-select-all-btn"
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors ${
                  allSelected
                    ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>تحديد الكل ✅</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRandomPick}
              data-testid="category-random-btn"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-extrabold text-amber-300 transition-colors hover:border-amber-400"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>عشوائي 🎲</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {packs.map((pack) => {
          const isSelected = singleSelect
            ? (selectedIds[0] ?? packs[0].id) === pack.id
            : effectiveSelected.includes(pack.id);
          return (
            <button
              key={pack.id}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => togglePack(pack.id)}
              data-testid={`category-chip-${pack.id}`}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors touch-manipulation disabled:cursor-default disabled:opacity-75 ${
                isSelected
                  ? ACCENT_ACTIVE[accent]
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              <span>{pack.icon}</span>
              <span>{pack.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
