import { hourLines } from './settings-hours';

describe('resumo dos horários', () => {
  it('junta os dias seguidos com o mesmo horário e põe os fechados no fim', () => {
    const day = (n: number, to = '19:00') => ({ day: n, from: '10:00', to });
    expect(hourLines([day(2), day(3), day(4), day(5), day(6, '16:00')])).toEqual([
      ['Terça a sexta', '10:00 às 19:00'],
      ['Sábado', '10:00 às 16:00'],
      ['Domingo e segunda', 'Fechado'],
    ]);
    expect(hourLines([day(1), day(3)]).map((l) => l[0])).toEqual([
      'Segunda',
      'Quarta',
      'Domingo, terça, quinta, sexta e sábado',
    ]);
  });
});
