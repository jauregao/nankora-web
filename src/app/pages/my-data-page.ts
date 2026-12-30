import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, User } from '../api';
import { logoutUrl } from '../auth';
import { refusal } from '../errors';
import { mainUrl } from '../tenant';
import { useStudioFrame } from '../ui/studio-frame';
import { Loading } from '../ui/loading';
import { Sheet } from '../ui/sheet';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';

/** Baixar e apagar os próprios dados (quadro E, "Meus dados"; ADR 0028). */
@Component({
  selector: 'app-my-data-page',
  imports: [FormsModule, Loading, RouterLink, Sheet, SignIn, State],
  template: `
    @if (done()) {
      <app-state
        heading="Dados apagados"
        text="Seus pedidos, fotos e comprovantes foram apagados. Sua conta continua, porque ela cuida de um estúdio."
      />
      <a class="botao secundario cheio" [href]="panelUrl">Ir para o painel</a>
    } @else {
      <h1>Meus dados</h1>
      @if (signedOut()) {
        <p>Entre para ver os seus dados.</p>
        <app-sign-in returnUrl="/meus-dados" />
      } @else if (user()) {
        <p>Baixe um arquivo com o que os estúdios guardam sobre você.</p>
        <a class="botao secundario cheio" href="/v1/client/data" download>Baixar meus dados</a>
        <p class="apagar">
          Apagar remove sua conta, seus pedidos, fotos e comprovantes, em todos os estúdios.
        </p>
        <button type="button" class="secundario cheio" (click)="ask()">Apagar meus dados</button>
        <a class="botao secundario cheio" routerLink="/meus-pedidos">Voltar</a>
      } @else if (failed()) {
        <app-state kind="erro" heading="Não carregou" text="Confira sua internet e tente de novo.">
          <button type="button" class="secundario" (click)="load()">Tentar de novo</button>
        </app-state>
      } @else {
        <app-loading />
      }
    }

    @if (asking()) {
      <app-sheet
        heading="Apagar tudo?"
        text="Cancele antes as sessões marcadas. Não dá para desfazer."
        (closed)="asking.set(false)"
      >
        <form (ngSubmit)="erase()">
          <label>
            Digite APAGAR para confirmar
            <input name="confirmar" autocomplete="off" [(ngModel)]="word" />
          </label>
          @for (error of errors(); track error) {
            <p class="campo-erro" role="alert">{{ error }}</p>
          }
          <button type="submit" class="cheio" [disabled]="word.trim() !== 'APAGAR' || sending()">
            Apagar meus dados
          </button>
          <button type="button" class="secundario cheio" (click)="asking.set(false)">Voltar</button>
        </form>
      </app-sheet>
    }
  `,
  styles: `
    a.botao,
    button {
      margin-top: 0.75rem;
    }
    .apagar {
      margin-top: 2rem;
    }
  `,
})
export class MyDataPage {
  private readonly api = inject(Api);
  private readonly http = inject(HttpClient);
  private readonly location = inject(DOCUMENT).location;
  protected readonly panelUrl = mainUrl(this.location, '/painel');

  protected readonly user = signal<User | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);
  protected readonly asking = signal(false);
  protected readonly sending = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected readonly done = signal(false);
  protected word = '';

  constructor() {
    useStudioFrame({});
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.api.user().subscribe({
      next: (user) => this.user.set(user),
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }

  protected ask() {
    this.word = '';
    this.errors.set([]);
    this.asking.set(true);
  }

  protected erase() {
    if (this.word.trim() !== 'APAGAR' || this.sending()) return;
    this.sending.set(true);
    this.errors.set([]);
    this.http
      .post<{ accountDeleted: boolean }>('/v1/client/data/erase', { confirm: this.word.trim() })
      .subscribe({
        next: ({ accountDeleted }) => {
          this.sending.set(false);
          this.asking.set(false);
          // Sem a conta, a sessão do navegador também termina.
          if (accountDeleted) this.location.assign(logoutUrl(this.location, this.user()!.logoutUrl));
          else this.done.set(true);
        },
        error: (error: HttpErrorResponse) => {
          this.sending.set(false);
          this.errors.set(refusal(error, 'Não apagou. Confira a internet e tente de novo.'));
        },
      });
  }
}
