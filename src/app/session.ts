import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Api, MyStudio, User } from './api';
import { Orders } from './orders';

/** Quem está logado na área do tatuador. Tatuador é quem tem estúdio (ADR 0025). Fornecida pelo layout do painel e usada pelas telas dele. */
@Injectable()
export class Session {
  private readonly api = inject(Api);
  private readonly orders = inject(Orders);

  readonly user = signal<User | null>(null);
  readonly studio = signal<MyStudio | null>(null);
  readonly signedOut = signal(false);
  readonly failed = signal(false);
  /** A conta existe, mas não cuida de nenhum estúdio. Criar é uma escolha, no botão. */
  readonly noStudio = signal(false);
  readonly creating = signal(false);
  readonly createFailed = signal(false);
  /** O e-mail ainda não foi convidado, ou o convite foi revogado. */
  readonly pilotClosed = signal(false);
  /** Pedidos esperando o tatuador: para responder e comprovantes. */
  readonly pending = signal(0);
  /** A administração suspendeu o estúdio: o painel fica fechado. */
  readonly suspended = signal(false);

  load() {
    this.failed.set(false);
    this.api.user().subscribe({
      next: (user) => this.loadStudio(user),
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }

  countPending() {
    this.orders.received(1).subscribe({
      next: ({ counts }) => this.pending.set((counts.Enviado ?? 0) + (counts.EmAnalise ?? 0)),
      // O número do menu é só um aviso: sem ele, o painel continua.
      error: () => this.pending.set(0),
    });
  }

  create() {
    // O botão desabilitado só é redesenhado depois: um segundo clique chegaria antes.
    if (this.creating()) return;
    this.creating.set(true);
    this.createFailed.set(false);
    this.api.createStudio().subscribe({
      next: (studio) => {
        this.creating.set(false);
        this.studio.set(studio);
        this.noStudio.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.creating.set(false);
        if (error.status === 401) this.expired();
        else if (error.error?.type === 'pilot_closed') this.pilotClosed.set(true);
        else this.createFailed.set(true);
      },
    });
  }

  /** O usuário só é publicado depois: as telas do painel não têm o que pedir antes de existir o estúdio. */
  private loadStudio(user: User) {
    const ready = (studio: MyStudio | null) => {
      this.studio.set(studio);
      this.user.set(signed);
    };
    // Quem sai do painel volta para a entrada do tatuador.
    const signed = { ...user, logoutUrl: `${user.logoutUrl}&returnUrl=/tatuador` };
    this.api.myStudio().subscribe({
      next: ready,
      error: (error: HttpErrorResponse) => {
        if (error.status === 403) {
          if (error.error?.type === 'urn:nankora:studio-suspended') this.suspended.set(true);
          else this.noStudio.set(true);
          this.user.set(signed);
        }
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
