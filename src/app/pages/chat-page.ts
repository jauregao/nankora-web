import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { Api, Studio } from '../api';
import { studioUrl } from '../tenant';
import { Loading } from '../ui/loading';
import { useFrame } from '../ui/frame';
import { SignIn } from '../ui/sign-in';
import { studioTheme } from '../ui/theme';
import { StudioChat } from './studio-chat';

/** "Pedir orçamento": a conversa do cliente com o assistente (quadros E2 e E8). */
@Component({
  selector: 'app-chat-page',
  imports: [Loading, RouterLink, SignIn, StudioChat],
  template: `
    <h1>Pedir orçamento</h1>
    <p class="apagado nota">
      Você conversa com um assistente virtual, não com {{ name() }}. O estúdio pode ler a conversa
      por 30 dias. Não escreva nome, telefone nem dados de saúde aqui.
    </p>
    @if (signedOut()) {
      <div class="cartao">
        <h2>Entre para conversar</h2>
        <p>O assistente de {{ name() }} atende quem está na conta.</p>
        <app-sign-in [returnUrl]="'/pedir/' + slug() + '/chat'" />
        <p><a [routerLink]="['/pedir', slug()]">Prefiro preencher um formulário</a></p>
      </div>
    } @else if (signedIn()) {
      <app-studio-chat [slug]="slug()" />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    /* A tela do desenho tem duas colunas, mais larga que a coluna do layout público. */
    :host {
      display: block;
      width: min(64rem, calc(100vw - 2.5rem));
      margin-left: 50%;
      transform: translateX(-50%);
    }

    .nota {
      border-left: 4px solid var(--sangue);
      padding-left: 0.75rem;
      margin-bottom: 1.5rem;
    }
  `,
})
export class ChatPage {
  readonly slug = input.required<string>();

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly location = inject(DOCUMENT).location;
  private readonly studio = signal<Studio | null>(null);
  protected readonly name = computed(() => this.studio()?.displayName ?? 'o tatuador');
  protected readonly signedIn = signal(false);
  protected readonly signedOut = signal(false);

  constructor() {
    useFrame(() => {
      const studio = this.studio();
      if (!studio) return {};
      const href = studioUrl(studio.slug, this.location) ?? '/';
      return {
        studio: studio.displayName,
        theme: studioTheme(studio.page),
        link: { label: 'Voltar à página', href },
      };
    });
    this.api.user().subscribe({
      next: () => this.signedIn.set(true),
      // Só a falta de sessão pede login: com outra falha, o chat tenta e avisa.
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.signedIn).set(true),
    });
    toObservable(this.slug)
      .pipe(
        switchMap((slug) => this.api.studio(slug).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((studio) => {
        this.studio.set(studio);
        // Chat desligado pelo estúdio: fica o formulário.
        if (studio?.chat === false)
          void this.router.navigate(['/pedir', this.slug()], { replaceUrl: true });
      });
  }
}
