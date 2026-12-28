import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Api, MyStudio, User } from './api';

/** Quem está logado na área do tatuador. Fornecida pelo layout do painel e usada pelas telas dele. */
@Injectable()
export class Session {
  private readonly api = inject(Api);

  readonly user = signal<User | null>(null);
  readonly studio = signal<MyStudio | null>(null);
  readonly signedOut = signal(false);
  readonly failed = signal(false);
  /** Só esconde o painel quando a API diz os papéis e o de tatuador não está entre eles. */
  readonly denied = computed(() => this.user()?.roles?.includes('tatuador') === false);

  load() {
    this.failed.set(false);
    this.api.user().subscribe({
      next: (user) => {
        this.user.set(user);
        if (this.denied()) return;
        // Só enfeita o menu: sem resposta, o painel continua funcionando.
        this.api.myStudio().subscribe({ next: (s) => this.studio.set(s), error: () => undefined });
      },
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }

  expired() {
    this.user.set(null);
    this.signedOut.set(true);
  }
}
