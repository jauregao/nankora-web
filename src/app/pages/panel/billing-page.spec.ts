import { range, slices } from './billing-page';

describe('faturamento', () => {
  it('monta os períodos a partir de hoje', () => {
    const today = new Date(2027, 0, 14);
    expect(range('mes', today)).toEqual(['2027-01-01', '2027-01-31']);
    expect(range('trimestre', today)).toEqual(['2026-11-01', '2027-01-31']);
    expect(range('ano', today)).toEqual(['2027-01-01', '2027-12-31']);
  });

  it('divide o gráfico pelo valor, inclusive com uma fatia só', () => {
    expect(slices([1, 3]).map((s) => s.share)).toEqual([0.25, 0.75]);
    expect(slices([0, 5, 0])[1].path).toContain('A 1 1 0 1 1 0 1');
    expect(slices([0, 0]).map((s) => s.share)).toEqual([0, 0]);
  });
});
