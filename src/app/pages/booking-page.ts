import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Api, Showcase, Studio, defaultPage } from '../api';
import { mainUrl } from '../tenant';
import { useFrame } from '../ui/frame';
import { Loading } from '../ui/loading';
import { StudioView } from '../ui/studio-view';

/**
 * Página pública do tatuador (quadro G1). Pedir e conversar acontecem no endereço principal, onde está a
 * conta do cliente.
 */
@Component({
  selector: 'app-booking-page',
  template: `
    @if (offline()) {
      <!-- Quadro F20: não diz o motivo. -->
      <main class="fora">
        <h1>Esta página está fora do ar</h1>
        <p>
          Se você tem uma sessão marcada, fale direto com o estúdio pelo contato que está no seu e-mail de
          confirmação.
        </p>
      </main>
    } @else if (missing()) {
      <div class="coluna">
        <h1>Página não encontrada</h1>
        <p class="mensagem erro" role="alert">Tatuador não encontrado.</p>
      </div>
    } @else if (studio(); as studio) {
      <app-studio-view
        [studio]="studio"
        [config]="studio.page ?? defaultPage"
        [showcase]="showcase()"
        [orderUrl]="orderUrl()"
        [photos]="'/v1/public/' + slug() + '/showcase'"
      />
    } @else {
      <app-loading />
    }
  `,
  imports: [Loading, StudioView],
  styles: `
    .coluna {
      padding-top: 2rem;
    }
    .fora {
      max-width: 36rem;
      margin: 0 auto;
      padding: 8rem 1.25rem;
      text-align: center;
    }
  `,
})
export class BookingPage {
  readonly slug = input.required<string>();

  private readonly api = inject(Api);
  private readonly location = inject(DOCUMENT).location;

  protected readonly studio = signal<Studio | null>(null);
  protected readonly showcase = signal<Showcase | null>(null);
  protected readonly defaultPage = defaultPage;
  protected readonly missing = signal(false);
  protected readonly offline = signal(false);
  protected readonly orderUrl = computed(() => mainUrl(this.location, `/pedir/${this.slug()}`));

  constructor() {
    useFrame(() => {
      const studio = this.studio();
      return studio ? { studio: studio.displayName, bare: true } : {};
    });
    effect((onCleanup) => {
      const slug = this.slug();
      this.studio.set(null);
      this.showcase.set(null);
      this.missing.set(false);
      this.offline.set(false);
      const request = this.api.studio(slug).subscribe({
        next: (studio) => this.studio.set(studio),
        error: (error: HttpErrorResponse) =>
          error.error?.type === 'urn:nankora:studio-offline'
            ? this.offline.set(true)
            : this.missing.set(error.status === 404),
      });
      // Sem as fotos, a página continua valendo.
      const photos = this.api.showcase(slug).subscribe({
        next: (showcase) => this.showcase.set(showcase),
        error: () => {},
      });
      onCleanup(() => {
        request.unsubscribe();
        photos.unsubscribe();
      });
    });
  }
}
