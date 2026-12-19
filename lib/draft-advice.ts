import { slots, slotLabels, slotScore, type Build } from '../data/slots';

// Each player tries to steer the fight toward an unused attribute.
function bestFocus(differences: number[], turns: number, side: 1 | -1): number {
  if (turns === 0) return 0;
  const outcomes = differences.map((value, index) =>
    value + bestFocus(differences.filter((_, i) => i !== index), turns - 1, side === 1 ? -1 : 1));
  return side === 1 ? Math.max(...outcomes) : Math.min(...outcomes);
}

export function draftAdvice(builds: [Build, Build], names: [string, string]): string {
  const rows = slots.map(slot => {
    const [left, right] = builds.map(build => slotScore(build[slot]!, slot));
    return { slot, left, right, gap: left - right };
  });
  const gaps = rows.map(row => row.gap);
  const margin = gaps.reduce((a, b) => a + b, 0) + (bestFocus(gaps, 3, 1) + bestFocus(gaps, 3, -1)) / 2;
  const strongest = [...rows].sort((a, b) => b.gap - a.gap);
  const leader = margin >= 0 ? 0 : 1;
  if (leader === 1) strongest.reverse();
  const main = strongest[0], counter = strongest[strongest.length - 1];
  if (main.gap === 0 && counter.gap === 0) return 'Бойцы равны по всем семи свойствам. По этим оценкам фаворита нет.';
  const title = margin === 0 ? 'Сборки уравновешивают друг друга.' : `Фаворит — ${names[leader]}.`;
  const detail = (row: typeof main, seat: number) =>
    `${slotLabels[row.slot].toLowerCase()} (${seat === 0 ? row.left : row.right} против ${seat === 0 ? row.right : row.left})`;
  const edge = `Главный козырь игрока ${names[leader]} — ${detail(main, leader)}.`;
  const reply = main.gap * counter.gap < 0 ? ` У ${names[1 - leader]} есть преимущество в категории «${detail(counter, 1 - leader)}».` : '';
  return `${title} ${edge}${reply}`;
}
