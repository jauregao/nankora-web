import { defaultPage } from '../api';
import { contrast } from '../pages/panel/contrast';
import { studioTheme } from './theme';

const page = (colors: Partial<typeof defaultPage.colors>, font = defaultPage.font) => ({
  ...defaultPage,
  font,
  colors: { ...defaultPage.colors, ...colors },
});

describe('tema do estúdio', () => {
  it('o padrão do Nankora não muda nada', () => {
    expect(studioTheme(defaultPage)).toBeNull();
    expect(studioTheme(null)).toBeNull();
  });

  it('cores claras: texto, aviso e botão continuam legíveis', () => {
    const colors = { background: '#f4efe6', text: '#1a1614', accent: '#8a1c12' };
    const theme = studioTheme(page(colors, 'classica'))!;

    expect(theme['--preto']).toBe(colors.background);
    expect(theme['--titulo']).toContain('Georgia');
    expect(theme['color-scheme']).toBe('light');
    for (const name of ['--apagado', '--aviso', '--ok'])
      expect(contrast(theme[name], colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme['--sobre-sangue'], colors.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it('cores sem contraste ficam de fora do formulário; a fonte vale', () => {
    const theme = studioTheme(page({ background: '#202020', text: '#303030' }, 'limpa'))!;
    expect(Object.keys(theme)).toEqual(['--titulo']);
  });
});
