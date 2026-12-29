import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';

/** O que a tela do cliente pede ao cabeçalho: o nome do estúdio, o link ao lado e a largura. */
export interface FrameView {
  studio?: string;
  /** `route` navega no site, `href` vai para outro endereço; sem os dois, `run` é a ação. */
  link?: { label: string; route?: string; href?: string; run?: () => void };
  wide?: boolean;
  /** A tela desenha o próprio cabeçalho e ocupa a largura toda. */
  bare?: boolean;
  /** Variáveis de estilo do tema do estúdio (`ui/theme.ts`); sem elas, o visual do Nankora. */
  theme?: Record<string, string> | null;
}

@Injectable({ providedIn: 'root' })
export class Frame {
  readonly view = signal<FrameView | null>(null);
}

/** Chamado no construtor da tela: o cabeçalho acompanha e volta ao normal quando ela sai. */
export function useFrame(view: () => FrameView) {
  const frame = inject(Frame);
  effect(() => {
    const value = view();
    untracked(() => frame.view.set(value));
  });
  inject(DestroyRef).onDestroy(() => frame.view.set(null));
}
