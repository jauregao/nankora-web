import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order, OrderStatus, Orders, orderStatusNames, studioDay } from '../orders';
import { Loading } from '../ui/loading';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';

/** Os pedidos de quem está logado, de todos os estúdios (quadro G4). */
@Component({
  selector: 'app-my-orders-page',
  imports: [CurrencyPipe, Loading, RouterLink, SignIn, State],
  template: `
    <h1>Meus pedidos</h1>
    @if (signedOut()) {
      <p>Entre para ver os seus pedidos.</p>
      <app-sign-in returnUrl="/meus-pedidos" />
    } @else if (orders(); as orders) {
      @for (order of orders; track order.id) {
        <a class="cartao pedido" [routerLink]="['/meus-pedidos', order.id]">
          <span class="situacao" [class.espera]="waiting.includes(order.status)">{{
            names[order.status]
          }}</span>
          <b>{{ order.idea }}</b>
          <span class="apagado">
            {{ order.studioName }}
            @if (order.booking) {
              · {{ day(order.booking.startsAt) }}
            } @else if (order.status === 'Aprovado') {
              · {{ order.price | currency: 'BRL' }}
              @if (order.bookBy) {
                · marque até {{ day(order.bookBy) }}
              }
            } @else if (order.status === 'InfoPedida') {
              · tem uma pergunta para você
            }
          </span>
        </a>
      } @empty {
        <app-state
          heading="Nenhum pedido ainda"
          text="Quando você pedir um orçamento a um estúdio, ele aparece aqui."
        />
      }
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Confira sua internet e tente de novo." />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .pedido {
      display: grid;
      gap: 0.375rem;
      text-decoration: none;

      b {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
    .situacao {
      width: fit-content;
      font-size: 0.75rem;
      font-weight: 700;
      border: 1px solid var(--borda-campo);
      padding: 0 0.5rem;
    }
    .espera {
      background: var(--sangue);
      border-color: var(--sangue);
      color: var(--preto);
    }
  `,
})
export class MyOrdersPage {
  protected readonly names = orderStatusNames;
  protected readonly day = studioDay;
  /** O que depende do cliente, em destaque. */
  protected readonly waiting: OrderStatus[] = ['InfoPedida', 'Aprovado', 'ComprovanteRecusado'];
  protected readonly orders = signal<Order[] | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);

  private waits(order: Order) {
    return this.waiting.includes(order.status);
  }

  constructor() {
    inject(Orders)
      .mine()
      .subscribe({
        // Os que esperam o cliente vêm primeiro; dentro de cada grupo, a ordem da API.
        next: (orders) =>
          this.orders.set(
            [...orders].sort((a, b) => Number(this.waits(b)) - Number(this.waits(a))),
          ),
        error: (error: HttpErrorResponse) =>
          (error.status === 401 ? this.signedOut : this.failed).set(true),
      });
  }
}
