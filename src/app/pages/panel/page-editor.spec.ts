import { contrast } from './contrast';

describe('contraste das cores da página', () => {
  it('vai de 1, cores iguais, a 21, preto no branco', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrast('#121116', '#121116')).toBeCloseTo(1, 5);
    expect(contrast('#0b0a0a', '#e8e1d3')).toBeGreaterThan(12);
  });
});
