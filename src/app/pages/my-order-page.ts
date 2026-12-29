import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messages } from '../errors';
import { Order, Orders, duration, maxPhotos, orderStatusNames, photoProblem } from '../orders';
import { Loading } from '../ui/loading';
import { OrderSummaryView } from '../ui/order-summary';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';

/** Um pedido do cliente: enviado, pergunta do estúdio, aprovado ou recusado (quadros G5 e G6). */
@Component({
  selector: 'app-my-order-page',
  imports: [
    CurrencyPipe,
    Loading,
    OrderSummaryView,
    ReactiveFormsModule,
    RouterLink,
    SignIn,
    State,
  ],
  template: `
    <p><a routerLink="/meus-pedidos">Meus pedidos</a></p>
    @if (signedOut()) {
      <p>Entre para ver o pedido.</p>
      <app-sign-in [returnUrl]="'/meus-pedidos/' + id()" />
    } @else if (order(); as order) {
      <p class="apagado">{{ order.studioName }} · {{ names[order.status] }}</p>

      @switch (order.status) {
        @case ('Enviado') {
          <h1>Pedido enviado</h1>
          <p>Agora é com {{ order.studioName }}. Você recebe um e-mail quando houver resposta.</p>
        }
        @case ('InfoPedida') {
          <h1>{{ order.studioName }} tem uma pergunta</h1>
          <blockquote>{{ order.messages.at(-1)?.text }}</blockquote>
          <form (submit)="$event.preventDefault(); send()">
            <label>Sua resposta <textarea [formControl]="answer" rows="3"></textarea></label>
            @if (order.photos < max) {
              <label
                >Anexar foto (até {{ max }} no total)
                <input type="file" accept="image/jpeg,image/png" multiple (change)="add($event)" />
              </label>
            }
            <button class="cheio" [disabled]="sending()">Responder</button>
          </form>
        }
        @case ('Aprovado') {
          <h1>Seu orçamento foi aprovado</h1>
          <div class="cartao destaque">
            <p class="preco">{{ order.price | currency: 'BRL' }}</p>
            <p>Sessão de cerca de {{ time(order.minutes!) }}.</p>
            <p class="apagado">
              Marcar o horário pelo site ainda não está disponível. Combine com
              {{ order.studioName }}.
            </p>
          </div>
          @if (order.note) {
            <blockquote>{{ order.note }}</blockquote>
          }
        }
        @case ('Recusado') {
          <h1>{{ order.studioName }} não vai fazer este</h1>
          <blockquote>{{ order.note }}</blockquote>
          <p>Nada foi cobrado. Você pode mandar outra ideia quando quiser.</p>
          <a class="botao secundario cheio" [routerLink]="['/pedir', order.studioSlug]"
            >Fazer outro pedido</a
          >
        }
      }
      @if (problem()) {
        <p class="mensagem erro" role="alert">{{ problem() }}</p>
      }

      <section>
        <h2>Seu pedido</h2>
        <app-order-summary [order]="order" [base]="'/v1/orders/' + order.id" />
      </section>
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Este pedido não está disponível." />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    blockquote {
      margin: 1rem 0;
      padding-left: 0.875rem;
      border-left: 4px solid var(--sangue);
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .preco {
      font-family: 'Pirata One', serif;
      font-size: 3rem;
      line-height: 1.1;
      margin: 0;
    }
  `,
})
export class MyOrderPage {
  readonly id = input.required<string>();

  private readonly orders = inject(Orders);

  protected readonly names = orderStatusNames;
  protected readonly time = duration;
  protected readonly max = maxPhotos;
  protected readonly answer = new FormControl('', { nonNullable: true });
  protected readonly order = signal<Order | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  private photos: File[] = [];

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  private load(id: string) {
    this.orders.one(id).subscribe({
      next: (order) => this.order.set(order),
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }

  protected add(event: Event) {
    const chosen = Array.from((event.target as HTMLInputElement).files ?? []);
    this.problem.set(chosen.map(photoProblem).filter(Boolean).join(' '));
    this.photos = chosen.filter((file) => !photoProblem(file));
  }

  protected send() {
    const text = this.answer.value.trim();
    if (this.sending()) return;
    if (!text) {
      this.problem.set('Escreva a resposta.');
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    this.orders.reply(this.id(), text, this.photos).subscribe({
      next: (order) => {
        this.sending.set(false);
        this.answer.reset();
        this.photos = [];
        this.order.set(order);
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (error.status === 401) this.signedOut.set(true);
        else if (error.status === 409) this.load(this.id());
        else this.problem.set(messages(error, 'Não deu para enviar. Tente de novo.').join(' '));
      },
    });
  }
}
