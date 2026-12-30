import { PlatformLocation } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Api, User } from '../api';
import { mainUrl } from '../tenant';
import { Frame } from '../ui/frame';
import { SiteHeader } from './site-header';

/** Telas com o cabeçalho simples: entrada, página do tatuador e pedidos do cliente. */
@Component({
  selector: 'app-public-layout',
  // Nas telas de pedido e de horário, as cores e a fonte publicadas pelo estúdio.
  host: { '[style]': 'frame.view()?.theme' },
  imports: [RouterLink, RouterOutlet, SiteHeader],
  template: `
    @if (frame.view()?.bare) {
    } @else if (frame.view()?.studio; as studio) {
      <header class="estudio">
        <b>{{ studio }}</b>
        @if (frame.view()?.link; as link) {
          @if (link.route) {
            <a [routerLink]="link.route">{{ link.label }}</a>
          } @else if (link.href) {
            <a [href]="link.href">{{ link.label }}</a>
          } @else {
            <button type="button" class="ligacao" (click)="link.run?.()">{{ link.label }}</button>
          }
        }
      </header>
    } @else {
      <app-site-header>
        @if (slug()) {
          <a routerLink="/login">Entrar</a>
        } @else {
          @if (user(); as user) {
            <a routerLink="/meus-pedidos">Meus pedidos</a>
            @if (hasStudio()) {
              <a routerLink="/painel">Painel do estúdio</a>
            }
            <span>{{ user.name }}</span>
            <a [href]="user.logoutUrl">Sair</a>
          } @else {
            <a routerLink="/login">Entrar</a>
            <a routerLink="/tatuador">Sou tatuador</a>
          }
        }
      </app-site-header>
    }
    <main [class.larga]="frame.view()?.wide" [class.cheia]="frame.view()?.bare"><router-outlet /></main>
    <footer [class.estudio-rodape]="slug() || frame.view()?.studio">
      Feito com Nankora
      @if (slug()) {
        · <a [href]="main('/privacidade')">Privacidade</a> · <a [href]="main('/termos')">Termos</a>
      }
    </footer>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
      background: var(--preto);
      color: var(--osso);
      /* Acessibilidade nas telas do cliente: borda de campo com 3:1 e texto de botão grande (3:1 sobre o vermelho). */
      --borda-campo: #70665f;
      --botao-fonte: 1.1875rem;
    }
    main {
      flex: 1;
      width: 100%;
      max-width: 36rem;
      margin: 0 auto;
      padding: 2rem 1.25rem 3rem;
    }
    main.larga {
      max-width: 80rem;
    }
    .estudio {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem 1.25rem;
      padding: 1.125rem 1.25rem;
      border-bottom: 1px solid var(--linha);
    }
    @media (min-width: 48rem) {
      main.larga {
        padding: 2.5rem 5rem 3.5rem;
      }
      .estudio {
        padding-inline: 5rem;
      }
    }
    /* No celular, com a conta aberta, o cabeçalho cabe em uma linha. */
    @media (max-width: 30rem) {
      .so-largo {
        display: none;
      }
    }
    main.cheia {
      max-width: none;
      padding: 0;
    }
    footer {
      padding: 1.25rem;
      border-top: 1px solid var(--linha);
      color: var(--apagado);
      font-size: 0.8125rem;
      text-align: center;
    }
    footer.estudio-rodape {
      text-align: left;
    }
    @media (min-width: 48rem) {
      footer.estudio-rodape {
        padding-inline: 5rem;
      }
    }
  `,
})
export class PublicLayout implements OnInit {
  /** Vem da rota na página de um tatuador. */
  readonly slug = input<string>();

  private readonly api = inject(Api);
  protected readonly frame = inject(Frame);
  protected readonly user = signal<User | null>(null);
  protected readonly hasStudio = signal(false);

  private readonly location = inject(PlatformLocation);

  protected main(path: string) {
    return mainUrl(this.location, path);
  }

  ngOnInit() {
    // A conta só existe no site principal; sem sessão, o cabeçalho fica como estava.
    if (this.slug()) return;
    this.api.user().subscribe({
      next: (user) => {
        this.user.set(user);
        this.api.myStudio().subscribe({
          next: () => this.hasStudio.set(true),
          // Estúdio suspenso também responde 403, mas a conta continua sendo de tatuador.
          error: (error: HttpErrorResponse) =>
            this.hasStudio.set(error.error?.type === 'urn:nankora:studio-suspended'),
        });
      },
      error: () => {},
    });
  }
}
