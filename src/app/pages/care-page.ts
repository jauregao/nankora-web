import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Studio } from '../api';
import { Order, Orders } from '../orders';
import { useFrame } from '../ui/frame';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';
import { studioTheme } from '../ui/theme';

/** Os cuidados que o estúdio escreveu, antes e depois da sessão (quadro E, "Cuidados"). */
@Component({
  selector: 'app-care-page',
  imports: [Loading, RouterLink, State],
  template: `
    <h1>Cuidados</h1>
    @if (studio(); as studio) {
      @if (studio.careBefore) {
        <h2>Antes</h2>
        <p>{{ studio.careBefore }}</p>
      }
      @if (studio.careAfter) {
        <h2>Depois</h2>
        <p>{{ studio.careAfter }}</p>
      }
      @if (!studio.careBefore && !studio.careAfter) {
        <p>O estúdio ainda não escreveu os cuidados. Pergunte antes da sessão.</p>
      }
      <p class="apagado">Texto escrito pelo estúdio. Dúvida de saúde: procure um médico.</p>
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Confira a internet e tente de novo." />
    } @else {
      <app-loading />
    }
    <a class="botao secundario cheio" [routerLink]="['/meus-pedidos', id()]">Voltar</a>
  `,
  styles: `
    p {
      white-space: pre-line;
    }
  `,
})
export class CarePage {
  readonly id = input.required<string>();

  private readonly orders = inject(Orders);
  private readonly api = inject(Api);

  protected readonly order = signal<Order | null>(null);
  protected readonly studio = signal<Studio | null>(null);
  protected readonly failed = signal(false);
  private readonly name = computed(() => this.order()?.studioName);

  constructor() {
    useFrame(() =>
      this.name() ? { studio: this.name(), theme: studioTheme(this.studio()?.page) } : {},
    );
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  private load(id: string) {
    const failed = () => this.failed.set(true);
    this.orders.one(id).subscribe({
      next: (order) => {
        this.order.set(order);
        this.api.studio(order.studioSlug).subscribe({ next: (s) => this.studio.set(s), error: failed });
      },
      error: failed,
    });
  }
}
