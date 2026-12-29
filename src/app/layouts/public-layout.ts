import { Component, input } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { SiteHeader } from './site-header';

/** Telas com o cabeçalho simples: entrada, página do tatuador e pedidos do cliente. */
@Component({
  selector: 'app-public-layout',
  imports: [RouterLink, RouterOutlet, SiteHeader],
  template: `
    <app-site-header>
      @if (slug()) {
        <a routerLink="/login">Entrar</a>
      } @else {
        <a routerLink="/painel">Área do tatuador</a>
      }
    </app-site-header>
    <main><router-outlet /></main>
    <footer>Feito com Nankora</footer>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    main {
      flex: 1;
      width: 100%;
      max-width: 36rem;
      margin: 0 auto;
      padding: 2rem 1.25rem 3rem;
    }
    footer {
      padding: 1.25rem;
      border-top: 1px solid var(--linha);
      color: var(--apagado);
      font-size: 0.8125rem;
      text-align: center;
    }
  `,
})
export class PublicLayout {
  /** Vem da rota na página de um tatuador. */
  readonly slug = input<string>();
}
