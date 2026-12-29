import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Api, User } from '../api';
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
        @if (user()) {
          <a routerLink="/meus-pedidos">Meus pedidos</a>
        }
        <a routerLink="/painel">Área do tatuador</a>
        @if (user(); as user) {
          <span>{{ user.name }}</span>
          <a [href]="user.logoutUrl">Sair</a>
        }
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
export class PublicLayout implements OnInit {
  /** Vem da rota na página de um tatuador. */
  readonly slug = input<string>();

  private readonly api = inject(Api);
  protected readonly user = signal<User | null>(null);

  ngOnInit() {
    // A conta só existe no site principal; sem sessão, o cabeçalho fica como estava.
    if (this.slug()) return;
    this.api.user().subscribe({ next: (user) => this.user.set(user), error: () => {} });
  }
}
