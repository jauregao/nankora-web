import { PageConfig, defaultPage } from '../api';
import { contrast } from '../pages/panel/contrast';

export const fonts: Record<PageConfig['font'], string> = {
  gotica: "'Pirata One', serif",
  classica: "Georgia, 'Times New Roman', serif",
  limpa: "system-ui, 'Segoe UI', sans-serif",
};

/** `amount` de `a` sobre `b`, em `#rrggbb`. */
function mix(a: string, b: string, amount: number) {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return (
    '#' +
    [1, 3, 5]
      .map((i) => Math.round(channel(a, i) * amount + channel(b, i) * (1 - amount)))
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('')
  );
}

/** A primeira cor que se lê (4,5:1) sobre todos os fundos; sem nenhuma, a última. */
function readable(candidates: string[], ...backgrounds: string[]) {
  return (
    candidates.find((color) => backgrounds.every((bg) => contrast(color, bg) >= 4.5)) ??
    candidates.at(-1)!
  );
}

/** Texto em cima da cor de destaque: a do próprio tema quando dá leitura; senão, preto ou branco. */
export function onAccent({ background, text, accent }: PageConfig['colors']) {
  const black = contrast('#000000', accent) >= contrast('#ffffff', accent) ? '#000000' : '#ffffff';
  return readable([background, text, black], accent);
}

/**
 * O tema publicado pelo estúdio para as telas de pedido e de horário. `null` é o visual do Nankora. Cores que
 * não passam no contraste mínimo (o mesmo aviso do editor) ficam de fora: um formulário precisa ser lido.
 */
export function studioTheme(page: PageConfig | null | undefined): Record<string, string> | null {
  if (!page) return null;
  const theme: Record<string, string> = {};
  if (page.font !== defaultPage.font) theme['--titulo'] = fonts[page.font];

  const colors = page.colors;
  const { background, text, accent } = colors;
  const same = (Object.keys(colors) as (keyof typeof colors)[]).every(
    (key) => colors[key].toLowerCase() === defaultPage.colors[key],
  );
  if (!same && contrast(text, background) >= 4.5 && contrast(accent, background) >= 3) {
    const surface = mix(text, background, 0.05);
    const light = contrast(background, '#000000') > contrast(background, '#ffffff');
    Object.assign(theme, {
      '--preto': background,
      '--osso': text,
      '--sangue': accent,
      '--sobre-sangue': onAccent(colors),
      '--vinho': mix(accent, background, 0.5),
      '--superficie': surface,
      '--linha': mix(text, background, 0.2),
      '--borda-campo': mix(text, background, 0.55),
      '--apagado': readable([mix(text, background, 0.68), text], background, surface),
      '--aviso': readable(['#ff5a52', '#b00000', text], background, surface),
      '--dia-cheio': readable([mix(text, background, 0.6), text], background),
      '--ok': readable(['#8fd18f', '#1d6b1d', text], background, surface),
      'color-scheme': light ? 'light' : 'dark',
    });
  }
  return Object.keys(theme).length ? theme : null;
}
