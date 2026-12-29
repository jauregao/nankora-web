import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { OnboardingPage } from '../pages/onboarding/onboarding-page';
import { Session } from '../session';
import { SubscriptionBand } from '../billing/subscription-band';
import { Suspended } from '../billing/suspended';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';
import { SignedLayout } from './signed-layout';
import { SiteHeader } from './site-header';

/**
 * Área do tatuador: menu lateral no computador e barra embaixo no celular. As telas só aparecem com sessão.
 * O login e o logout são navegações de página inteira, feitas pelo gateway.
 */
@Component({
  selector: 'app-panel-layout',
  imports: [Loading, OnboardingPage, RouterLink, RouterLinkActive, RouterOutlet, SignedLayout, SiteHeader, State, SubscriptionBand, Suspended],
  providers: [Session],
  templateUrl: './panel-layout.html',
  styleUrl: './panel-layout.scss',
})
export class PanelLayout {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly loginUrl = computed(
    () => `/bff/login?returnUrl=${this.url() === '/' ? '/painel' : this.url()}`,
  );
  protected readonly more = signal(false);
  /** As telas que no celular ficam atrás do "Mais". */
  protected readonly outros = computed(() => /^\/painel\/(assistente|precos|faturamento|configuracoes|assinatura|flashes|pagina)/.test(this.url()));

  private readonly location = inject(DOCUMENT).location;
  protected readonly address = computed(() => {
    const studio = this.session.studio();
    return studio && `${studio.slug}.${this.location.host}`;
  });
  protected readonly pageUrl = computed(() => `${this.location.protocol}//${this.address()}/`);

  constructor() {
    // Trocar de tela fecha o "Mais" do celular.
    this.router.events.pipe(takeUntilDestroyed()).subscribe(() => this.more.set(false));
    this.session.load();
    // O número do menu acompanha a troca de tela, depois de o estúdio estar publicado.
    effect(() => {
      this.url();
      const studio = this.session.studio();
      if (this.session.user() && studio && studio.published !== false)
        untracked(() => this.session.countPending());
    });
  }
}
