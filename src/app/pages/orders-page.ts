import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bodyPartNames } from '../api';
import { OrderPage, OrderStatus, Orders } from '../orders';
import { Session } from '../session';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';

const filters: { status?: OrderStatus; name: string }[] = [
  { name: 'Todos' },
  { status: 'Enviado', name: 'Para responder' },
  { status: 'EmAnalise', name: 'Conferir comprovante' },
  { status: 'InfoPedida', name: 'Esperando cliente' },
  { status: 'Aprovado', name: 'Aprovados' },
  { status: 'Confirmada', name: 'Confirmados' },
  { status: 'Recusado', name: 'Recusados' },
];

const situation: Record<OrderStatus, string> = {
  Enviado: 'Para responder',
  InfoPedida: 'Esperando o cliente',
  Aprovado: 'Aprovado',
  Recusado: 'Recusado',
  EmAnalise: 'Conferir comprovante',
  ComprovanteRecusado: 'Esperando novo comprovante',
  Confirmada: 'Confirmado',
  Vencido: 'Vencido',
};

/** Pedidos de orçamento que chegaram ao estúdio (quadro G10). */
@Component({
  selector: 'app-orders-page',
  imports: [CurrencyPipe, Loading, RouterLink, State],
  template: `
    <h1>Orçamentos</h1>
    @if (result(); as result) {
      <div class="filtros" role="group" aria-label="Situação">
        @for (filter of filters; track filter.name) {
          <button
            type="button"
            class="secundario"
            [class.ativo]="filter.status === status()"
            [attr.aria-pressed]="filter.status === status()"
            (click)="choose(filter.status)"
          >
            {{ filter.name }} {{ total(result, filter.status) }}
          </button>
        }
      </div>

      <div class="tabela">
        <table class="cartoes">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Pedido</th>
              <th>Valor</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            @for (order of result.items; track order.id) {
              <tr>
                <td data-rotulo="Cliente">{{ order.clientName }}</td>
                <td data-rotulo="Pedido">
                  <a [routerLink]="['/painel/orcamentos', order.id]">{{ order.idea }}</a>
                  <div class="apagado">
                    {{ names[order.bodyPart] ?? order.bodyPart }} · {{ order.widthCm }} ×
                    {{ order.heightCm }} cm
                  </div>
                </td>
                <td data-rotulo="Valor">
                  @if (order.price) {
                    {{ order.price | currency: 'BRL' }}
                  } @else {
                    {{ order.minPrice | currency: 'BRL' }} a
                    {{ order.maxPrice | currency: 'BRL' }}
                  }
                </td>
                <td data-rotulo="Situação">{{ situation[order.status] }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4">
                  <app-state
                    heading="Nenhum pedido"
                    text="Os pedidos feitos pela sua página aparecem aqui."
                  />
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <p class="paginas">
        <button
          type="button"
          class="secundario"
          [disabled]="result.page === 1"
          (click)="load(result.page - 1)"
        >
          Anterior
        </button>
        Página {{ result.page }}
        <button
          type="button"
          class="secundario"
          [disabled]="!result.hasNext"
          (click)="load(result.page + 1)"
        >
          Próxima
        </button>
      </p>
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Confira sua internet e tente de novo.">
        <button type="button" (click)="load(1)">Tentar de novo</button>
      </app-state>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .filtros {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 1rem;

      button {
        min-height: 2.25rem;
        padding: 0 0.75rem;
        font-size: 0.875rem;
        border-width: 1px;
      }
      .ativo {
        background: var(--osso);
        color: var(--preto);
      }
    }
    .paginas {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
  `,
})
export class OrdersPage {
  private readonly orders = inject(Orders);
  private readonly session = inject(Session);

  protected readonly filters = filters;
  protected readonly situation = situation;
  protected readonly names = bodyPartNames;
  protected readonly status = signal<OrderStatus | undefined>(undefined);
  protected readonly result = signal<OrderPage | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    this.load(1);
  }

  protected total(result: OrderPage, status?: OrderStatus) {
    return status
      ? (result.counts[status] ?? 0)
      : Object.values(result.counts).reduce((sum, count) => sum + count, 0);
  }

  protected choose(status?: OrderStatus) {
    this.status.set(status);
    this.load(1);
  }

  protected load(page: number) {
    this.failed.set(false);
    this.orders.received(page, this.status()).subscribe({
      next: (result) => this.result.set(result),
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.session.expired();
        else {
          this.result.set(null);
          this.failed.set(true);
        }
      },
    });
  }
}
