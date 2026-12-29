import { weekDays } from '../onboarding/onboarding-texts';

export interface Day {
  day: number;
  from: string;
  to: string;
}

const join = (days: number[]) => {
  const names = days.map((day, i) => (i ? weekDays[day].toLowerCase() : weekDays[day]));
  if (names.length > 2) return `${names[0]} a ${names.at(-1)}`;
  return names.join(' e ');
};

/** "Terça a sexta: 10:00 às 19:00": dias seguidos com o mesmo horário numa linha só; os fechados no fim. */
export function hourLines(days: Day[]): [string, string][] {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: { days: number[]; hours: string }[] = [];
  const closed: number[] = [];
  let open = false;
  for (const day of order) {
    const found = days.find((d) => d.day === day);
    if (!found) {
      closed.push(day);
      open = false;
      continue;
    }
    const hours = `${found.from} às ${found.to}`;
    if (open && groups.at(-1)!.hours === hours) groups.at(-1)!.days.push(day);
    else groups.push({ days: [day], hours });
    open = true;
  }
  const lines = groups.map((g): [string, string] => [join(g.days), g.hours]);
  if (closed.length) {
    // Domingo antes de segunda, como se fala.
    const spoken = closed.includes(0) ? [0, ...closed.filter((d) => d !== 0)] : closed;
    lines.push([spoken.map((d, i) => (i ? weekDays[d].toLowerCase() : weekDays[d])).join(', ').replace(/, ([^,]*)$/, ' e $1'), 'Fechado']);
  }
  return lines;
}
