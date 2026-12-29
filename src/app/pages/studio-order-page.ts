import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, switchMap } from 'rxjs';
import { Api, bodyPartNames } from '../api';
import { messages } from '../errors';
import {
  Order,
  Orders,
  duration,
  hourLabel,
  longDate,
  money,
  orderTitle,
  shortDate,
} from '../orders';
import { Session } from '../session';
import { Loading } from '../ui/loading';
import { Sheet } from '../ui/sheet';
import { State } from '../ui/state';
import { ProjectView } from './panel/project-view';
import { ProofView } from './panel/proof-view';

type Sheets = 'ask' | 'reject' | 'refuse' | null;

/** Responder um pedido (quadro G11), conferir o sinal (G12) e acompanhar o projeto (C6). */
@Component({
  selector: 'app-studio-order-page',
  imports: [Loading, ProjectView, ProofView, ReactiveFormsModule, RouterLink, Sheet, State],
  templateUrl: './studio-order-page.html',
  styleUrls: ['./studio-order-page.scss', './studio-order-page.card.scss'],
})
export class StudioOrderPage {
  readonly id = input.required<string>();

  private readonly orders = inject(Orders);
  private readonly session = inject(Session);
  private readonly api = inject(Api);

  protected readonly money = money;
  protected readonly time = duration;
  protected readonly title = orderTitle;
  protected readonly short = shortDate;
  protected readonly parts = bodyPartNames;
  protected readonly shortcuts = ['Não faço esse estilo', 'Agenda cheia', 'Local do corpo'];

  protected readonly price = new FormControl<number | null>(null);
  protected readonly note = new FormControl('', { nonNullable: true });
  protected readonly text = new FormControl('', { nonNullable: true });
  private readonly typed = toSignal(this.price.valueChanges, { initialValue: null });
  protected readonly minutes = signal(60);
  protected readonly sessions = signal(1);

  protected readonly order = signal<Order | null>(null);
  protected readonly sheet = signal<Sheets>(null);
  protected readonly failed = signal(false);
  protected readonly changed = signal(false);
  protected readonly confirmed = signal(false);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  private readonly rule = signal<{ type?: string | null; value?: number | null } | null>(null);

  /** Qual tela o pedido pede agora. */
  protected readonly view = computed(() => {
    const order = this.order()!;
    const status = order.booking?.status;
    if (status === 'EmAnalise' || status === 'Recusada') return 'proof';
    if (order.status === 'Desistido') return 'closed';
    if (order.status === 'Confirmada' || order.history.length) return 'project';
    if (order.status === 'Aprovado') return 'approved';
    if (order.status === 'Enviado' || order.status === 'InfoPedida') return 'request';
    return 'closed';
  });

  protected readonly outside = computed(() => {
    const order = this.order();
    const price = this.typed();
    return !!order && price !== null && (price < order.minPrice || price > order.maxPrice);
  });

  /** O sinal que o cliente vai pagar em cada sessão, pela regra do estúdio. */
  protected readonly deposit = computed(() => {
    const rule = this.rule();
    const price = this.typed();
    if (!rule?.value || !price || this.outside()) return null;
    const session = price / this.sessions();
    const amount = rule.type === 'percent' ? (session * rule.value) / 100 : Math.min(rule.value, session);
    return Math.round(amount * 100) / 100;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
    this.api.onboarding().subscribe({
      next: (draft) => this.rule.set(draft.data.deposit ?? null),
      // Sem a regra, a tela só não adianta o valor do sinal.
      error: () => this.rule.set(null),
    });
  }

  protected load(id = this.id()) {
    this.changed.set(false);
    this.orders.receivedOne(id).subscribe({
      next: (order) => {
        this.order.set(order);
        this.minutes.set(Math.min(order.estimatedMinutes, 720));
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.session.expired();
        else this.failed.set(true);
      },
    });
  }

  protected firstName(order: Order) {
    return order.clientName.split(' ')[0];
  }

  /** "12/04/1995" */
  protected birth(date: string) {
    return date.split('-').reverse().join('/');
  }

  protected sessionWhen(order: Order) {
    const booking = order.booking!;
    return `${longDate(booking.startsAt)} às ${hourLabel(booking.startsAt)}`;
  }

  protected hours(minutes: number) {
    const hours = minutes / 60;
    return minutes % 60 ? duration(minutes) : `${hours} ${hours === 1 ? 'hora' : 'horas'}`;
  }

  protected stepMinutes(delta: number) {
    this.minutes.update((value) => Math.min(720, Math.max(30, value + delta)));
  }

  protected stepSessions(delta: number) {
    this.sessions.update((value) => Math.min(10, Math.max(1, value + delta)));
  }

  protected open(sheet: Sheets) {
    this.sheet.set(sheet);
    this.text.reset();
    this.problem.set('');
  }

  protected approve() {
    const order = this.order()!;
    const price = this.price.value;
    if (price === null || this.outside()) {
      this.problem.set('Informe um valor dentro da faixa que o cliente viu.');
      return;
    }
    this.decide(
      this.orders.approve(order.id, price, this.minutes(), this.note.value, this.sessions()),
    );
  }

  protected sendText() {
    const text = this.text.value.trim();
    if (!text) {
      this.problem.set('Escreva o texto antes de enviar.');
      return;
    }
    const id = this.id();
    this.decide(
      this.sheet() === 'ask' ? this.orders.ask(id, text) : this.orders.reject(id, text),
    );
  }

  protected confirm() {
    this.decide(this.afterReview(this.orders.confirmBooking(this.order()!.booking!.id)), () =>
      this.confirmed.set(true),
    );
  }

  protected refuse() {
    const text = this.text.value.trim();
    if (!text) {
      this.problem.set('Diga o que está errado.');
      return;
    }
    this.decide(this.afterReview(this.orders.refuseProof(this.order()!.booking!.id, text)));
  }

  /** A conferência responde só a situação: o pedido é lido de novo. */
  private afterReview(review: Observable<unknown>) {
    return review.pipe(switchMap(() => this.orders.receivedOne(this.id())));
  }

  private decide(request: Observable<Order>, done?: () => void) {
    if (this.sending()) return;
    this.sending.set(true);
    this.problem.set('');
    request.subscribe({
      next: (order) => {
        this.sending.set(false);
        this.sheet.set(null);
        this.order.set(order);
        this.session.countPending();
        done?.();
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (error.status === 401) {
          this.session.expired();
        } else if (error.status === 409) {
          this.sheet.set(null);
          this.changed.set(true);
        } else {
          this.problem.set(messages(error, 'Não deu para enviar. Tente de novo.').join(' '));
        }
      },
    });
  }
}
