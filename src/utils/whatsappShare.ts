export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

export type WordleCellEval = 'correct' | 'present' | 'absent';

export interface WordleShareInput {
  dateKey?: string;
  guessesEvaluations: WordleCellEval[][];
  won: boolean;
  maxGuesses?: number;
}

export function formatWordleShareText({
  dateKey,
  guessesEvaluations,
  won,
  maxGuesses = 6
}: WordleShareInput): string {
  const header = dateKey
    ? `ووردل المجلس 📅 ${dateKey} — ${won ? `${guessesEvaluations.length}/${maxGuesses}` : `X/${maxGuesses}`}`
    : `ووردل المجلس 🔤 — ${won ? `${guessesEvaluations.length}/${maxGuesses}` : `X/${maxGuesses}`}`;

  const rows = guessesEvaluations.map((row) =>
    row
      .map((cell) => (cell === 'correct' ? '🟩' : cell === 'present' ? '🟨' : '⬛'))
      .join('')
  );

  return [header, '', ...rows, '', 'مجلس الألعاب 🌙'].join('\n');
}

export interface CourtVerdictShareInput {
  caseNumber: string;
  caseTitle: string;
  winningSide: 'prosecution' | 'defense';
  prosecutionVotes: number;
  defenseVotes: number;
  judgeName: string;
  bestAdvocateName?: string;
}

export function formatCourtVerdictShare(input: CourtVerdictShareInput): string {
  const winnerLine =
    input.winningSide === 'prosecution'
      ? '🏛️ الحكم النهائي: لصالح فريق الادعاء 📑'
      : '🏛️ الحكم النهائي: لصالح فريق الدفاع والبراءة 🛡️';

  const lines = [
    `⚖️ محكمة الهضب — ملف رقم ${input.caseNumber}`,
    `📜 القضية: ${input.caseTitle}`,
    winnerLine,
    `⚖️ القاضي: ${input.judgeName}`,
    `🗳️ الأصوات الموزونة: الادعاء (${input.prosecutionVotes}) × الدفاع (${input.defenseVotes})`
  ];

  if (input.bestAdvocateName) {
    lines.push(`🏅 وسام أفضل مرافعة: ${input.bestAdvocateName}`);
  }
  lines.push('', 'مجلس الألعاب 🌙');
  return lines.join('\n');
}

export interface LeaderboardShareRow {
  rank: number;
  name: string;
  avatar: string;
  score: number;
}

export interface SessionLeaderboardShareInput {
  title: string;
  subtitle?: string;
  rows: LeaderboardShareRow[];
  awards?: Array<{ title: string; winnerName: string; detail: string }>;
}

export function formatSessionLeaderboardShare(input: SessionLeaderboardShareInput): string {
  const medalFor = (rank: number) =>
    rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`;

  const lines = [input.title];
  if (input.subtitle) lines.push(input.subtitle);
  lines.push('');

  for (const row of input.rows) {
    lines.push(`${medalFor(row.rank)} ${row.avatar} ${row.name} — ${row.score} نقطة`);
  }

  if (input.awards && input.awards.length > 0) {
    lines.push('');
    for (const award of input.awards) {
      lines.push(`✨ ${award.title}: ${award.winnerName} (${award.detail})`);
    }
  }

  lines.push('', 'مجلس الألعاب 🌙');
  return lines.join('\n');
}
