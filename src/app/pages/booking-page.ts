import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  PLATFORM_ID,
  RESPONSE_INIT,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Api, Showcase, Studio, User, defaultPage } from '../api';
import { useFrame } from '../ui/frame';
import { useLinkPreview } from './link-preview';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';
import { NotFoundPage } from './not-found-page';
import { StudioView } from '../ui/studio-view';

/**
 * Página pública do tatuador (quadros G1 e H1). Pedir, conversar e acompanhar acontecem aqui mesmo, no
 * endereço dele.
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
      <app-not-found-page variant="studio" />
    } @else if (studio(); as studio) {
      <app-studio-view
        [studio]="studio"
        [config]="studio.page ?? defaultPage"
        [showcase]="showcase()"
        [orderUrl]="orderUrl()"
        [photos]="'/v1/public/' + slug() + '/showcase'"
        [user]="user()"
      />
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Confira sua internet e tente de novo." />
    } @else {
      <app-loading />
    }
  `,
  imports: [Loading, NotFoundPage, State, StudioView],
  styles: `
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
  /** Só existe no servidor: estúdio que não existe responde 404 para o buscador. */
  private readonly response = inject(RESPONSE_INIT, { optional: true });

  protected readonly user = signal<User | null>(null);
  protected readonly studio = signal<Studio | null>(null);
  protected readonly showcase = signal<Showcase | null>(null);
  protected readonly defaultPage = defaultPage;
  protected readonly missing = signal(false);
  protected readonly offline = signal(false);
  protected readonly failed = signal(false);
  protected readonly orderUrl = computed(() => `/pedir/${this.slug()}`);

  constructor() {
    // O servidor monta a página sem sessão; quem está logado aparece no navegador.
    if (isPlatformBrowser(inject(PLATFORM_ID)))
      this.api.user().subscribe({ next: (user) => this.user.set(user), error: () => {} });
    useFrame(() => {
      const studio = this.studio();
      return studio ? { studio: studio.displayName, bare: true } : {};
    });
    useLinkPreview(this.studio, this.showcase, this.slug);
    effect((onCleanup) => {
      const slug = this.slug();
      this.studio.set(null);
      this.showcase.set(null);
      this.missing.set(false);
      this.offline.set(false);
      this.failed.set(false);
      const request = this.api.studio(slug).subscribe({
        next: (studio) => this.studio.set(studio),
        error: (error: HttpErrorResponse) => {
          const offline = error.error?.type === 'urn:nankora:studio-offline';
          const missing = !offline && error.status === 404;
          this.offline.set(offline);
          this.missing.set(missing);
          this.failed.set(!offline && !missing);
          // Sem a página, o buscador e a prévia do link não podem receber um 200.
          if (this.response) this.response.status = error.status === 404 ? 404 : 503;
        },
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
