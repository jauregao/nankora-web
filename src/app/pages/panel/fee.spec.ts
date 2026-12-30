import { Charge } from './fee-api';
import { amountText, parseAmount } from './fee-pay-sheet';
import { basisText, dueText, paidDate, periodLabel, reminderText, statusText } from './fee-texts';

const charge: Charge = {
  id: '1',
  from: '2027-01-04',
  to: '2027-01-10',
  firstDay: '2027-01-04',
  lastDay: '2027-01-08',
  dueOn: '2027-01-15',
  place: 'Galpão 9',
  model: 'percent',
  value: 30,
  sessions: 5,
  sessionsValue: 2400,
  days: 3,
  amount: 720,
  paidOn: null,
  note: null,
  custom: false,
  lateSessions: 0,
};

describe('taxa do estúdio', () => {
  it('escreve o período pelos dias com sessão', () => {
    expect(periodLabel(charge)).toBe('4 a 8 de janeiro');
    expect(basisText(charge)).toBe('30% das sessões de 4 a 8 de janeiro');
    expect(periodLabel({ ...charge, firstDay: '2026-12-28', lastDay: '2027-01-02' })).toBe(
      '28 de dezembro a 2 de janeiro',
    );
    expect(periodLabel({ ...charge, model: 'month', from: '2027-01-01' })).toBe('Janeiro');
    expect(paidDate('2027-01-01')).toBe('1º/01');
  });

  it('diz quando vence e quando vai o e-mail', () => {
    expect(dueText('2027-01-15', '2027-01-12')).toBe('vence sexta');
    expect(statusText('2027-01-15', '2027-01-12')).toBe('Vence em 3 dias');
    expect(dueText('2027-01-15', '2027-01-17')).toBe('atrasada há 2 dias');
    expect(dueText('2027-02-10', '2027-01-12')).toBe('vence em 10 de fevereiro');
    const fee = { reminderDays: 2 } as Parameters<typeof reminderText>[0];
    expect(reminderText(fee, '2027-01-15')).toBe('E-mail na quarta, 13, e na sexta, 15.');
    expect(reminderText({ ...fee, reminderDays: 0 }, '2027-01-16')).toBe('E-mail no sábado, 16.');
  });

  it('lê o valor como se digita no Brasil', () => {
    expect(parseAmount('R$ 1.200,50')).toBe(1200.5);
    expect(parseAmount('1.200')).toBe(1200);
    expect(parseAmount('30%')).toBe(30);
    expect(parseAmount('12.5')).toBe(12.5);
    expect(parseAmount('abc')).toBeNull();
    expect(amountText(240.5)).toBe('240,50');
  });
});
