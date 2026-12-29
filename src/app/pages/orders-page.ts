import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bodyPartNames } from '../api';
import {
  Order,
  OrderPage,
  OrderStatus,
  Orders,
  money,
  orderTitle,
  shortDate,
  studioTime,
} from '../orders';
import { Session } from '../session';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';

interface Filter {
  name: string;
  statuses: OrderStatus[];
  /** O que dizer quando o filtro não acha nada. */
  empty?: [string, string];
}

const filters: Filter[] = [
  { name: 'Todos', statuses: [] },
  {
    name: 'Para responder',
    statuses: ['Enviado'],
    empty: ['Nada para responder', 'Nenhum pedido esperando você.'],
  },
  {
    name: 'Comprovantes',
    statuses: ['EmAnalise'],
    empty: ['Nada para conferir', 'Nenhum comprovante esperando.'],
  },
  {
    name: 'Esperando cliente',
    statuses: ['InfoPedida', 'ComprovanteRecusado'],
    empty: ['Ninguém na fila', 'Nenhum pedido esperando o cliente.'],
  },
  { name: 'Aprovados', statuses: ['Aprovado'] },
  { name: 'Confirmados', statuses: ['Confirmada'] },
  { name: 'Encerrados', statuses: ['Recusado', 'Desistido', 'Vencido', 'Expirado', 'Concluido', 'Falta'] },
];

/** Pedidos de orçamento que chegaram ao estúdio (quadro G10). */
@Component({
  selector: 'app-orders-page',
  imports: [Loading, RouterLink, State],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.scss',
})
export class OrdersPage {
  private readonly orders = inject(Orders);
  private readonly session = inject(Session);
  private readonly location = inject(DOCUMENT).location;

  protected readonly filters = filters;
  protected readonly names = bodyPartNames;
  protected readonly title = orderTitle;
  protected readonly filter = signal(filters[0]);
  protected readonly result = signal<OrderPage | null>(null);
  protected readonly failed = signal(false);
  protected readonly none = computed(() => !Object.keys(this.result()?.counts ?? {}).length);

  constructor() {
    this.load(1);
  }

  protected total({ counts }: OrderPage, { statuses }: Filter) {
    const chosen = statuses.length ? statuses : (Object.keys(counts) as OrderStatus[]);
    return chosen.reduce((sum, status) => sum + (counts[status] ?? 0), 0);
  }

  protected value(order: Order) {
    return order.price
      ? money(order.price)
      : `${money(order.minPrice)} a ${money(order.maxPrice)}`;
  }

  protected situation(order: Order): string {
    const booking = order.booking;
    switch (order.status) {
      case 'Enviado':
        return 'Novo · para responder';
      case 'EmAnalise':
        return 'Comprovante para conferir';
      case 'InfoPedida':
        return 'Esperando o cliente responder';
      case 'ComprovanteRecusado':
        return 'Esperando novo comprovante';
      case 'Aprovado':
        return order.bookBy && !order.history.length
          ? `Aprovado · marcar até ${shortDate(order.bookBy)}`
          : 'Aprovado · falta marcar';
      case 'Confirmada':
        return booking
          ? `Confirmado · ${shortDate(booking.startsAt)} às ${studioTime(booking.startsAt)}`
          : 'Confirmado';
      case 'Recusado':
        return 'Recusado';
      case 'Desistido':
        return 'O cliente recusou';
      case 'Vencido':
        return 'Vencido';
      case 'Expirado':
        return 'Expirado sem resposta';
      case 'Concluido':
        return 'Concluído';
      case 'Falta':
        return 'Não veio';
    }
  }

  protected hot(order: Order) {
    return order.status === 'Enviado' || order.status === 'EmAnalise';
  }

  protected pageUrl() {
    return `${this.location.protocol}//${this.session.studio()?.slug}.${this.location.host}/`;
  }

  protected choose(filter: Filter) {
    this.filter.set(filter);
    this.result.set(null);
    this.load(1);
  }

  private loading = false;

  protected load(page: number) {
    if (this.loading) return;
    this.loading = true;
    this.failed.set(false);
    this.orders.received(page, this.filter().statuses).subscribe({
      next: (result) => {
        this.loading = false;
        this.result.set(result);
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        if (error.status === 401) this.session.expired();
        // Ao trocar de página, a lista atual continua na tela.
        else this.failed.set(true);
      },
    });
  }
}
