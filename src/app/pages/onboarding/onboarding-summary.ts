import { OnboardingData } from '../../api';
import { weekDays } from './onboarding-texts';

type Day = NonNullable<NonNullable<OnboardingData['schedule']>['days']>[number];

/** "R$ 200", ou "R$ 4,00" quando os centavos aparecem sempre. */
export function money(value: number | null | undefined, cents = false): string {
  if (value == null) return '—';
  const digits = cents || !Number.isInteger(value) ? 2 : 0;
  return `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** "10:00" → "10h"; "10:30" → "10h30". */
const hour = (time?: string | null) => (time ?? '').replace(/:00.*$/, 'h').replace(':', 'h');

/** Junta dias seguidos com o mesmo horário: "Terça a sexta, 10h às 19h. Sábado, 10h às 16h." */
export function scheduleSummary(days: Day[]): string {
  const groups: Day[][] = [];
  for (const day of [...days].sort((a, b) => a.day - b.day)) {
    const group = groups.at(-1);
    const last = group?.at(-1);
    if (group && last && last.day === day.day - 1 && last.from === day.from && last.to === day.to)
      group.push(day);
    else groups.push([day]);
  }
  return (
    groups
      .map((group) => {
        const [first, last] = [group[0], group.at(-1)!];
        const name =
          first === last
            ? weekDays[first.day]
            : `${weekDays[first.day]} a ${weekDays[last.day].toLowerCase()}`;
        return `${name}, ${hour(first.from)} às ${hour(first.to)}.`;
      })
      .join(' ') || '—'
  );
}
