import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Api, Studio } from '../api';
import { mainUrl } from '../tenant';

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
      <h1>{{ studio()?.displayName ?? slug() }}</h1>
      @if (studio()?.bio; as bio) {
        <p class="bio">{{ bio }}</p>
      }
      @if (studio()?.bodyParts?.length) {
        <a class="botao cheio" [href]="orderUrl()">Pedir orçamento</a>
        <a class="botao secundario cheio" [href]="orderUrl() + '/chat'">Conversar sobre a ideia</a>
        <p class="apagado">Para enviar o pedido ou conversar, você entra ou cria sua conta.</p>
      } @else if (studio()) {
        <p>Este estúdio ainda não está recebendo pedidos pelo site.</p>
      }
    }
  `,
  styles: `
    .bio {
      white-space: pre-line;
    }
    .botao {
      margin-top: 0.75rem;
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

  constructor() {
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
