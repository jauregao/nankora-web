import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { messages } from '../errors';
import { Order, Orders, duration } from '../orders';
import { Session } from '../session';
import { Loading } from '../ui/loading';
import { OrderSummaryView } from '../ui/order-summary';
import { State } from '../ui/state';

/** Responder um pedido (quadro G11): aprovar com valor e duração, perguntar ou recusar. */
@Component({
  selector: 'app-studio-order-page',
  imports: [
    CurrencyPipe,
    DatePipe,
    Loading,
    OrderSummaryView,
    ReactiveFormsModule,
    RouterLink,
    State,
  ],
  template: `
    <p><a routerLink="/painel/orcamentos">Orçamentos</a></p>
    @if (order(); as order) {
      <h1>{{ order.clientName }}</h1>
      <p class="apagado">
        {{ order.clientEmail }} · enviado em {{ order.createdAt | date: 'dd/MM' }} · declarou ser
        maior de idade
      </p>
      <app-order-summary [order]="order" [base]="'/v1/studio/orders/' + order.id" />

      @if (order.messages.length) {
        <section>
          <h2>Perguntas e respostas</h2>
          @for (message of order.messages; track $index) {
            <p class="fala">
              <b>{{ message.from === 'studio' ? 'Você' : order.clientName }}:</b>
              {{ message.text }}
            </p>
          }
        </section>
      }

      <div class="cartao destaque">
        @if (order.status === 'Aprovado') {
          <p role="status">
            Aprovado por <b>{{ order.price | currency: 'BRL' }}</b>, sessão de
            {{ time(order.minutes!) }}. O cliente foi avisado.
          </p>
        } @else if (order.status === 'Recusado') {
          <p role="status">Recusado: {{ order.note }}</p>
        } @else if (action() === 'ask' || action() === 'reject') {
          <label>
            {{ action() === 'ask' ? 'Sua pergunta' : 'Motivo da recusa' }}
            <textarea [formControl]="text" rows="3" maxlength="500"></textarea>
          </label>
          <button type="button" class="cheio" [disabled]="sending()" (click)="sendText()">
            {{ action() === 'ask' ? 'Enviar pergunta' : 'Recusar pedido' }}
          </button>
          <button type="button" class="secundario cheio" (click)="choose('approve')">Voltar</button>
        } @else if (order.status === 'Enviado') {
          <form (submit)="$event.preventDefault(); approve()">
            <label
              >Valor certo, entre {{ order.minPrice | currency: 'BRL' }} e
              {{ order.maxPrice | currency: 'BRL' }}
              <input
                [formControl]="price"
                type="number"
                step="0.01"
                [min]="order.minPrice"
                [max]="order.maxPrice"
              />
            </label>
            <label
              >Duração da sessão
              <select [formControl]="minutes">
                @for (option of durations; track option) {
                  <option [ngValue]="option">{{ time(option) }}</option>
                }
              </select>
            </label>
            <label
              >Recado (opcional)
              <textarea [formControl]="note" rows="3" maxlength="500"></textarea>
            </label>
            <button class="cheio" [disabled]="sending()">Aprovar e avisar o cliente</button>
          </form>
          <button type="button" class="secundario cheio" (click)="choose('ask')">
            Pedir mais informação
          </button>
          <button type="button" class="secundario cheio" (click)="choose('reject')">
            Recusar pedido
          </button>
        } @else {
          <p role="status">Esperando o cliente responder.</p>
          <button type="button" class="secundario cheio" (click)="choose('reject')">
            Recusar pedido
          </button>
        }
        @if (problem()) {
          <p class="mensagem erro" role="alert">{{ problem() }}</p>
        }
      </div>
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Este pedido não está disponível." />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .fala {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    button.cheio {
      margin-top: 0.75rem;
    }
  `,
})
export class StudioOrderPage {
  readonly id = input.required<string>();

  private readonly orders = inject(Orders);
  private readonly session = inject(Session);

  protected readonly time = duration;
  /** De meia em meia hora, até 12 horas. */
  protected readonly durations = Array.from({ length: 24 }, (_, index) => (index + 1) * 30);
  protected readonly price = new FormControl<number | null>(null);
  protected readonly minutes = new FormControl(60, { nonNullable: true });
  protected readonly note = new FormControl('', { nonNullable: true });
  protected readonly text = new FormControl('', { nonNullable: true });
  protected readonly order = signal<Order | null>(null);
  protected readonly action = signal<'approve' | 'ask' | 'reject'>('approve');
  protected readonly failed = signal(false);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  private load(id: string) {
    this.orders.receivedOne(id).subscribe({
      next: (order) => {
        this.order.set(order);
        this.minutes.setValue(Math.min(order.estimatedMinutes, 720));
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.session.expired();
        else this.failed.set(true);
      },
    });
  }

  protected choose(action: 'approve' | 'ask' | 'reject') {
    this.action.set(action);
    this.text.reset();
    this.problem.set('');
  }

  protected approve() {
    const order = this.order()!;
    const price = this.price.value;
    if (price === null || price < order.minPrice || price > order.maxPrice) {
      this.problem.set('Informe um valor dentro da faixa que o cliente viu.');
      return;
    }
    this.decide(this.orders.approve(order.id, price, this.minutes.value, this.note.value));
  }

  protected sendText() {
    const text = this.text.value.trim();
    if (!text) {
      this.problem.set('Escreva o texto antes de enviar.');
      return;
    }
    const id = this.id();
    this.decide(this.action() === 'ask' ? this.orders.ask(id, text) : this.orders.reject(id, text));
  }

  private decide(request: Observable<Order>) {
    if (this.sending()) return;
    this.sending.set(true);
    this.problem.set('');
    request.subscribe({
      next: (order) => {
        this.sending.set(false);
        this.action.set('approve');
        this.order.set(order);
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (error.status === 401) {
          this.session.expired();
        } else if (error.status === 409) {
          this.problem.set('Este pedido já mudou de situação.');
          this.action.set('approve');
          this.load(this.id());
        } else {
          this.problem.set(messages(error, 'Não deu para enviar. Tente de novo.').join(' '));
        }
      },
    });
  }
}
