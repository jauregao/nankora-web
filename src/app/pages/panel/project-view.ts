import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { messages } from '../../errors';
import { Order, OrderBooking, hourLabel, longDate, money, orderTitle } from '../../orders';
import { Session } from '../../session';
import { OrderSummaryView } from '../../ui/order-summary';
import { SlotSheet } from '../../ui/slot-sheet';
import { PanelApi } from './panel-api';

const names: Record<string, string> = {
  EmAnalise: 'Sinal em conferência',
  Recusada: 'Comprovante recusado',
  Confirmada: 'Marcada',
  Concluida: 'Realizada',
  Falta: 'Não veio',
};

/** O projeto com as sessões dele (quadro C6). */
@Component({
  selector: 'app-project-view',
  imports: [OrderSummaryView, RouterLink, SlotSheet],
  template: `
    <h1>{{ title(order().idea) }}</h1>
    <p>
      {{ order().clientName }} · {{ money(order().price!) }} em {{ order().sessions }}
      {{ order().sessions === 1 ? 'sessão' : 'sessões' }}
    </p>
    <h2>Sessões</h2>
    <dl class="pares">
      @for (row of rows(); track row.number) {
        <div>
          <dt>
            {{ row.number }}
            @if (row.booking) {
              · {{ when(row.booking) }}
            }
          </dt>
          <dd>{{ row.booking ? status[row.booking.status] : 'A marcar' }}</dd>
        </div>
      }
    </dl>

    <details>
      <summary>Ver o pedido</summary>
      <app-order-summary [order]="order()" [base]="'/v1/studio/orders/' + order().id" />
    </details>

    <div class="acoes">
      @if (order().hasHealth) {
        <a class="botao secundario cheio" [routerLink]="['/painel/orcamentos', order().id, 'saude']"
          >Ver ficha de saúde</a
        >
      }
      @if (next(); as number) {
        <button type="button" class="secundario cheio" (click)="adding.set(true)">
          Marcar sessão {{ number }}
        </button>
      }
    </div>

    @if (adding()) {
      <app-slot-sheet
        [heading]="'Marcar sessão ' + next()"
        [text]="order().clientName + ' recebe o horário por e-mail.'"
        action="Marcar sessão"
        [minutes]="order().minutes!"
        [sending]="sending()"
        [problem]="problem()"
        (picked)="add($event)"
        (closed)="adding.set(false)"
      />
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: 36rem;
    }
    h1,
    h1 + p {
      margin: 0;
    }
    h2 {
      margin: 1.75rem 0 0.5rem;
    }
    details {
      margin-top: 1.5rem;
    }
    summary {
      cursor: pointer;
      text-decoration: underline;
    }
    .acoes {
      display: grid;
      gap: 0.75rem;
      margin-top: 2rem;
    }
  `,
})
export class ProjectView {
  readonly order = input.required<Order>();
  readonly changed = output<void>();

  private readonly api = inject(PanelApi);
  private readonly session = inject(Session);

  protected readonly money = money;
  protected readonly title = orderTitle;
  protected readonly status = names;
  protected readonly adding = signal(false);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  protected readonly rows = computed(() => {
    const live = this.order().history.filter((b) => b.status !== 'Cancelada');
    return Array.from({ length: this.order().sessions }, (_, index) => ({
      number: index + 1,
      booking: live.find((b) => b.sessionNumber === index + 1),
    }));
  });

  /** A primeira sessão passa pelo cliente, com o sinal; as seguintes o estúdio pode marcar. */
  protected readonly next = computed(() => {
    const started = this.order().history.some((b) =>
      ['Confirmada', 'Concluida', 'Falta'].includes(b.status),
    );
    return started ? this.rows().find((row) => !row.booking)?.number : undefined;
  });

  protected when(booking: OrderBooking) {
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part) => String(part).padStart(2, '0'))
      .join('-');
    return booking.startsAt.startsWith(today)
      ? `hoje, ${hourLabel(booking.startsAt)}`
      : longDate(booking.startsAt);
  }

  protected add(startsAt: string) {
    if (this.sending()) return;
    this.sending.set(true);
    this.problem.set('');
    this.api.addSession(this.order().id, startsAt).subscribe({
      next: () => {
        this.sending.set(false);
        this.adding.set(false);
        this.changed.emit();
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (error.status === 401) this.session.expired();
        else
          this.problem.set(
            error.error?.detail ?? messages(error, 'Não deu para marcar. Tente de novo.').join(' '),
          );
      },
    });
  }
}
