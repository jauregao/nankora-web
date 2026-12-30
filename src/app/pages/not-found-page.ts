import { PlatformLocation } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../api';
import { mainUrl } from '../tenant';
import { useFrame } from '../ui/frame';

/**
 * Endereço que não leva a lugar nenhum (desenho `e-pagina-nao-encontrada.html`): no site principal (N1),
 * estúdio que não existe (N2) e caminho errado dentro do site de um estúdio (N3).
 */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <img src="/simbolo.svg" alt="" width="96" height="96" />
    <h1>{{ variant() === 'studio' ? 'Este estúdio não existe' : 'Página não encontrada' }}</h1>
    @switch (variant()) {
      @case ('studio') {
        <p>Confira o endereço com quem te enviou o link.</p>
        <a class="botao" [href]="home()">Conhecer o Nankora</a>
      }
      @case ('inside') {
        <p>Este endereço não existe na página do estúdio.</p>
        <a class="botao" routerLink="/">Ver a página do estúdio</a>
      }
      @default {
        <p>O endereço pode ter sido digitado errado ou a página mudou de lugar.</p>
        <a class="botao" routerLink="/">Voltar ao início</a>
        <a class="outro" routerLink="/meus-pedidos">Meus pedidos</a>
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 4rem 1.25rem;
    }
    img {
      transform: rotate(40deg);
    }
    h1 {
      margin: 0.75rem 0;
    }
    .botao {
      margin-top: 1.25rem;
    }
    .outro {
      margin-top: 0.875rem;
    }
  `,
})
export class NotFoundPage implements OnInit {
  /** Vêm da rota ou da página do estúdio. */
  readonly variant = input<'site' | 'studio' | 'inside'>('site');
  readonly slug = input<string>();

  private readonly api = inject(Api);
  private readonly location = inject(PlatformLocation);
  private readonly studio = signal<string | undefined>(undefined);
  protected readonly home = computed(() => mainUrl(this.location, '/'));

  constructor() {
    useFrame(() => {
      const studio = this.studio();
      return studio
        ? { studio, link: { label: 'Entrar', href: mainUrl(this.location, '/login') } }
        : {};
    });
  }

  ngOnInit() {
    const slug = this.slug();
    if (this.variant() !== 'inside' || !slug) return;
    this.api.studio(slug).subscribe({
      next: (studio) => this.studio.set(studio.displayName),
      error: () => {},
    });
  }
}
