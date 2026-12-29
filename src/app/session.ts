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
  /** O e-mail ainda não foi convidado, ou o convite foi revogado. */
  readonly pilotClosed = signal(false);
  readonly admin = computed(() => this.user()?.roles?.includes('admin') === true);
  /** Só esconde o painel quando a API diz os papéis e o de tatuador não está entre eles. */
  readonly denied = computed(() => this.user()?.roles?.includes('tatuador') === false);

  load() {
    this.failed.set(false);
    this.api.user().subscribe({
      next: (user) => {
        if (user.roles?.includes('tatuador') === false) this.user.set(user);
        else this.loadStudio(user);
      },
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }

  /** O usuário só é publicado depois: as telas do painel não têm o que pedir antes de existir o estúdio. */
  private loadStudio(user: User) {
    const ready = (studio: MyStudio | null) => {
      this.studio.set(studio);
      this.user.set(user);
    };
    this.api.myStudio().subscribe({
      next: ready,
      error: (error: HttpErrorResponse) => {
        // Sem estúdio ainda: é o primeiro acesso.
        if (error.status === 403)
          this.api.createStudio().subscribe({
            next: ready,
            error: (refused: HttpErrorResponse) => {
              if (refused.error?.type !== 'pilot_closed') this.failed.set(true);
              else {
                this.pilotClosed.set(true);
                this.user.set(user);
              }
            },
          });
        // O estúdio só enfeita o menu: com outra falha, o painel continua funcionando.
        else ready(null);
      },
    });
  }

  expired() {
    this.user.set(null);
    this.signedOut.set(true);
  }
}
