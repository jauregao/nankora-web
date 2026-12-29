import { longDate, money, monthName, shortDate, weekDayName } from '../../orders';
import { Charge, FeeSettings } from './fee-api';

const number = (date: string) => Number(date.slice(8, 10));
const capital = (text: string) => text.replace(/^./, (c) => c.toUpperCase());

/** Quantos dias vão de um dia ao outro. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** "sexta" */
export const weekDay = (date: string) => weekDayName(date).toLowerCase();

/** "4 a 8 de janeiro", pelos dias com sessão; a fixa do mês leva o nome do mês. */
export function periodLabel(charge: Charge) {
  if (charge.model === 'month') return capital(monthName(charge.from));
  const from = charge.firstDay ?? charge.from;
  const to = charge.lastDay ?? charge.to;
  if (from === to) return longDate(from);
  return from.slice(0, 7) === to.slice(0, 7)
    ? `${number(from)} a ${longDate(to)}`
    : `${longDate(from)} a ${longDate(to)}`;
}

/** "vence hoje", "vence sexta", "vence em 10 de fevereiro" ou "atrasada há 2 dias". */
export function dueText(dueOn: string, today: string) {
  const days = daysBetween(today, dueOn);
  if (days < 0) return `atrasada há ${-days} ${days === -1 ? 'dia' : 'dias'}`;
  if (days === 0) return 'vence hoje';
  if (days === 1) return 'vence amanhã';
  return days < 7 ? `vence ${weekDay(dueOn)}` : `vence em ${longDate(dueOn)}`;
}

/** A situação na lista de acertos: "Vence em 3 dias". */
export function statusText(dueOn: string, today: string) {
  const days = daysBetween(today, dueOn);
  if (days > 1) return `Vence em ${days} dias`;
  return capital(dueText(dueOn, today));
}

/** "30% das sessões de 4 a 8 de janeiro" */
export function basisText(charge: Charge) {
  if (charge.model === 'month') return `valor fixo de ${monthName(charge.from)}`;
  const period = periodLabel(charge);
  if (charge.model === 'percent') return `${charge.value}% das sessões de ${period}`;
  return `${charge.days} ${charge.days === 1 ? 'dia' : 'dias'} com sessão, de ${period}`;
}

/** "1º/01" */
export const paidDate = (date: string) =>
  number(date) === 1 ? `1º/${date.slice(5, 7)}` : shortDate(date);

/** "Toda semana, 30% por tattoo." */
export function ruleText(fee: FeeSettings) {
  const cycle = { week: 'Toda semana', fortnight: 'A cada 15 dias', month: 'Todo mês' };
  const value = fee.value ?? 0;
  const rate =
    fee.model === 'percent'
      ? `${value}% por tattoo`
      : fee.model === 'day'
        ? `${money(value)} por dia`
        : money(value);
  return `${cycle[fee.cycle ?? 'week']}, ${rate}.`;
}

/** "E-mail na quarta, 13, e na sexta, 15." */
export function reminderText(fee: FeeSettings, dueOn: string | null) {
  if (!dueOn)
    return fee.reminderDays
      ? `E-mail ${fee.reminderDays} ${fee.reminderDays === 1 ? 'dia' : 'dias'} antes e no dia do vencimento.`
      : 'E-mail no dia do vencimento.';
  const on = (date: string) =>
    `${/^(sábado|domingo)$/.test(weekDay(date)) ? 'no' : 'na'} ${weekDay(date)}, ${number(date)}`;
  return fee.reminderDays
    ? `E-mail ${on(addDays(dueOn, -fee.reminderDays))}, e ${on(dueOn)}.`
    : `E-mail ${on(dueOn)}.`;
}
