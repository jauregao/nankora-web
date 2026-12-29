import { Component, inject, input, signal } from '@angular/core';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { Api } from '../api';
import { StudioChat } from './studio-chat';

/** "Pedir orçamento": a conversa do cliente com o assistente (quadros E2 e E8). */
@Component({
  selector: 'app-chat-page',
  imports: [RouterLink, StudioChat],
  template: `
    <p><a routerLink="/">Voltar à página</a></p>
    <h1>Pedir orçamento</h1>
    <p class="apagado nota">
      Você conversa com um assistente virtual, não com {{ name() }}. O estúdio pode ler a conversa
      por 30 dias. Não escreva nome, telefone nem dados de saúde aqui.
    </p>
    <app-studio-chat [slug]="slug()" />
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
  protected readonly name = signal('o tatuador');

  constructor() {
    toObservable(this.slug)
      .pipe(
        switchMap((slug) => this.api.studio(slug).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((studio) => this.name.set(studio?.displayName ?? 'o tatuador'));
  }
}
