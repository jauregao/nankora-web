import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Api, Studio } from '../api';
import { mainUrl } from '../tenant';
import { useFrame } from '../ui/frame';

/**
 * Página pública do tatuador (quadro G1). Pedir e conversar acontecem no endereço principal, onde está a
 * conta do cliente.
 */
@Component({
  selector: 'app-booking-page',
  template: `
    @if (missing()) {
      <h1>Página não encontrada</h1>
      <p class="mensagem erro" role="alert">Tatuador não encontrado.</p>
    } @else {
      <h1>{{ headline() }}</h1>
      @if (studio()?.bio; as bio) {
        <p class="bio">{{ bio }}</p>
      }
      @if (studio()?.bodyParts?.length) {
        <div class="acoes">
          <a class="botao" [href]="orderUrl()">Pedir orçamento</a>
          <a class="botao secundario" [href]="orderUrl() + '/chat'">Conversar sobre a ideia</a>
        </div>
        <p class="apagado">Para enviar o pedido ou conversar, você entra ou cria sua conta.</p>
      } @else if (studio()) {
        <p>Este estúdio ainda não está recebendo pedidos pelo site.</p>
      }
    }
  `,
  styles: `
    h1 {
      font-size: clamp(2.75rem, 7vw, 4.5rem);
    }
    .bio {
      max-width: 36rem;
      white-space: pre-line;
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }
    @media (max-width: 48rem) {
      .acoes {
        flex-direction: column;
      }
    }
  `,
})
export class BookingPage {
  readonly slug = input.required<string>();

  private readonly api = inject(Api);
  private readonly location = inject(DOCUMENT).location;

  protected readonly studio = signal<Studio | null>(null);
  protected readonly missing = signal(false);
  protected readonly orderUrl = computed(() => mainUrl(this.location, `/pedir/${this.slug()}`));

  protected readonly headline = computed(() => {
    const studio = this.studio();
    if (studio?.city) return `Tatuagem em ${studio.city}`;
    return studio?.displayName ?? this.slug();
  });

  constructor() {
    useFrame(() => {
      const studio = this.studio();
      return studio ? { studio: studio.displayName, wide: true } : {};
    });
    effect((onCleanup) => {
      const slug = this.slug();
      this.studio.set(null);
      this.missing.set(false);
      const request = this.api.studio(slug).subscribe({
        next: (studio) => this.studio.set(studio),
        error: (error: HttpErrorResponse) => this.missing.set(error.status === 404),
      });
      onCleanup(() => request.unsubscribe());
    });
  }
}
