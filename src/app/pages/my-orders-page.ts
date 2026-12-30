import { HttpErrorResponse } from '@angular/common/http';
import { PlatformLocation } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  Order,
  OrderStatus,
  Orders,
  money,
  orderStatusNames,
  orderTitle,
  shortDate,
  studioTime,
} from '../orders';
import { useStudioFrame } from '../ui/studio-frame';
import { mainUrl } from '../tenant';
import { Loading } from '../ui/loading';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';

/** Os pedidos de quem está logado, de todos os estúdios (quadro G4). */
@Component({
  selector: 'app-my-orders-page',
  imports: [Loading, RouterLink, SignIn, State],
  template: `
    <h1>Meus pedidos</h1>
    @if (signedOut()) {
      <p>Entre para ver os seus pedidos.</p>
      <app-sign-in returnUrl="/meus-pedidos" />
    } @else if (shown(); as orders) {
      @if (frame.slug) {
        @if (frame.studio(); as studio) {
          <p class="apagado">Só os seus pedidos com {{ studio.displayName }}.</p>
        }
      } @else if (orders.length) {
        <p class="apagado">De todos os estúdios. Os que esperam você aparecem primeiro.</p>
      }
      @for (order of orders; track order.id) {
        <a class="pedido" [routerLink]="['/meus-pedidos', order.id]">
          <span class="nome">
            <b>{{ title(order.idea) }}</b>
            <span class="apagado">{{ order.studioName }}</span>
          </span>
          <span>
            <span
              class="tag"
              [class.forte]="waiting.includes(order.status)"
              [class.ok]="order.status === 'Confirmada'"
              >{{ names[order.status] }}</span
            >
          </span>
          <span class="apagado">{{ detail(order) }}</span>
          <span class="acao">{{ actions[order.status] ?? 'Ver' }}</span>
        </a>
      } @empty {
        <app-state
          heading="Nenhum pedido aqui"
          text="Quando você pedir um orçamento a um estúdio, ele aparece aqui."
        />
      }
      @if (frame.slug) {
        <p><a [href]="allStudios">Ver pedidos de todos os estúdios</a></p>
      }
      <p><a routerLink="/meus-dados">Meus dados: baixar ou apagar</a></p>
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Confira sua internet e tente de novo.">
        <button type="button" class="secundario" (click)="load()">Tentar de novo</button>
      </app-state>
    } @else {
      <app-loading />
    }
  `,
  styleUrl: './my-orders-page.scss',
})
export class MyOrdersPage {
  protected readonly names = orderStatusNames;
  protected readonly title = orderTitle;
  protected readonly actions: Partial<Record<OrderStatus, string>> = {
    Aprovado: 'Marcar horário',
    InfoPedida: 'Responder',
    ComprovanteRecusado: 'Reenviar',
  };
  /** O que depende do cliente, em destaque. */
  protected readonly waiting: OrderStatus[] = ['InfoPedida', 'Aprovado', 'ComprovanteRecusado'];
  protected readonly orders = signal<Order[] | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);

  /** A frase do meio: o que está acontecendo ou o que falta fazer. */
  protected detail(order: Order) {
    const booking = order.booking;
    switch (order.status) {
      case 'Aprovado':
        return `${money(order.price!)}${order.bookBy ? ` · marque até ${shortDate(order.bookBy)}` : ''}`;
      case 'InfoPedida':
        return `${order.studioName} fez uma pergunta`;
      case 'ComprovanteRecusado':
        return booking ? `Envie outro até ${shortDate(booking.proofDeadline)}` : '';
      case 'Enviado':
        return 'Esperando o estúdio';
      case 'Recusado':
        return 'Ver o motivo';
      case 'Desistido':
        return 'Você recusou o orçamento';
      case 'Vencido':
        return 'Passou o prazo para marcar';
      default:
        return booking ? `${shortDate(booking.startsAt)} às ${studioTime(booking.startsAt)}` : '';
    }
  }

  private waits(order: Order) {
    return this.waiting.includes(order.status);
  }

  private readonly client = inject(Orders);

  protected readonly frame = useStudioFrame({ wide: true });
  protected readonly allStudios = mainUrl(inject(PlatformLocation), '/meus-pedidos');
  /** Na página de um tatuador, só os pedidos feitos a ele. */
  protected readonly shown = computed(() => {
    const orders = this.orders();
    const slug = this.frame.slug;
    return orders && slug ? orders.filter((order) => order.studioSlug === slug) : orders;
  });

  constructor() {
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.client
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
