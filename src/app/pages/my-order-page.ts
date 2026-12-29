import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messages } from '../errors';
import {
  Order,
  Orders,
  duration,
  maxPhotos,
  orderStatusNames,
  photoProblem,
  proofProblem,
  studioDay,
  studioTime,
} from '../orders';
import { Loading } from '../ui/loading';
import { OrderSummaryView } from '../ui/order-summary';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';

/** Um pedido do cliente, em cada situação (quadros G5, G6 e G8). */
@Component({
  selector: 'app-my-order-page',
  imports: [
    CurrencyPipe,
    DatePipe,
    Loading,
    OrderSummaryView,
    ReactiveFormsModule,
    RouterLink,
    SignIn,
    State,
  ],
  template: `
    @if (signedOut()) {
      <p>Entre para ver o pedido.</p>
      <app-sign-in [returnUrl]="'/meus-pedidos/' + id()" />
    } @else if (order(); as order) {
      <p class="apagado">{{ order.studioName }} · {{ names[order.status] }}</p>

      @if (proposal(); as proposal) {
        <div class="cartao destaque proposta">
          <h2>{{ order.studioName }} propõe outro horário</h2>
          <p>
            De {{ day(proposal.startsAt) }} · {{ hour(proposal.startsAt) }} para
            <b>{{ day(proposal.proposedStartsAt!) }} · {{ hour(proposal.proposedStartsAt!) }}</b>.
          </p>
          <button type="button" class="cheio" [disabled]="sending()" (click)="answerNewTime(true)">
            Aceitar novo horário
          </button>
          <button
            type="button"
            class="secundario cheio"
            [disabled]="sending()"
            (click)="answerNewTime(false)"
          >
            Manter o horário atual
          </button>
        </div>
      }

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
            @if (order.sessions > 1) {
              <p>
                Em {{ order.sessions }} sessões de cerca de {{ time(order.minutes!) }}, com sinal em
                cada uma.
              </p>
            } @else {
              <p>Sessão de cerca de {{ time(order.minutes!) }}.</p>
            }
            @if (canceled(); as canceled) {
              <p role="status">O estúdio cancelou o horário: {{ canceled.rejectionNote }}</p>
            }
            <p>Marque até {{ day(order.bookBy!) }}. O sinal vai junto, por Pix.</p>
            <a class="botao cheio" [routerLink]="['/meus-pedidos', order.id, 'horario']"
              >Marcar horário</a
            >
          </div>
          @if (order.note) {
            <blockquote>{{ order.note }}</blockquote>
          }
        }
        @case ('EmAnalise') {
          <h1>Falta {{ order.studioName }} conferir</h1>
          <p class="quando">
            {{ day(order.booking!.startsAt) }} · {{ hour(order.booking!.startsAt) }}
          </p>
          <p>
            O horário está guardado para você enquanto o comprovante é conferido. Você recebe um
            e-mail com a resposta.
          </p>
          <p>
            <a [href]="'/v1/orders/' + order.id + '/proof'" download>Ver o comprovante enviado</a>
          </p>
        }
        @case ('ComprovanteRecusado') {
          <h1>Envie o comprovante de novo</h1>
          <blockquote>{{ order.booking!.rejectionNote }}</blockquote>
          <p class="quando">
            {{ day(order.booking!.startsAt) }} · {{ hour(order.booking!.startsAt) }}
          </p>
          <p>
            O horário fica guardado até
            <b
              >{{ day(order.booking!.proofDeadline) }} às
              {{ hour(order.booking!.proofDeadline) }}</b
            >. Depois disso ele é liberado, e você escolhe outro.
          </p>
          <form (submit)="$event.preventDefault(); resend()">
            <label
              >Novo comprovante (JPG, PNG ou PDF, até 5 MB)
              <input
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                (change)="choose($event)"
            /></label>
            <button class="cheio" [disabled]="sending()">Enviar de novo</button>
          </form>
        }
        @case ('Confirmada') {
          <h1>Sessão confirmada</h1>
          <p class="quando">
            {{ day(order.booking!.startsAt) }} · {{ hour(order.booking!.startsAt) }}
          </p>
          <dl class="resumo">
            <dt>Duração</dt>
            <dd>cerca de {{ time(order.minutes!) }}</dd>
            <dt>Sinal pago</dt>
            <dd>{{ order.booking!.deposit | currency: 'BRL' }}</dd>
            <dt>Falta no dia</dt>
            <dd>{{ order.price! / order.sessions - order.booking!.deposit! | currency: 'BRL' }}</dd>
          </dl>
          <p class="apagado">Para remarcar ou cancelar, fale com o estúdio.</p>
        }
        @case ('Expirado') {
          <h1>O pedido expirou</h1>
          <p>{{ order.studioName }} não respondeu a tempo. Nada foi cobrado.</p>
          <a class="botao cheio" [routerLink]="['/pedir', order.studioSlug]">Pedir de novo</a>
        }
        @case ('Concluido') {
          <h1>Tatuagem concluída</h1>
          <p>Obrigado por usar o Nankora. Siga os cuidados que o estúdio indicou.</p>
        }
        @case ('Falta') {
          <h1>Sessão marcada como falta</h1>
          <p>O estúdio registrou que você não veio. Fale com o estúdio se houve engano.</p>
        }
        @case ('Vencido') {
          <h1>O prazo para marcar passou</h1>
          <p>
            A aprovação de {{ order.price | currency: 'BRL' }} valia até
            {{ order.updatedAt | date: 'dd/MM' }}. Para marcar, peça um novo orçamento.
          </p>
          <a class="botao cheio" [routerLink]="['/pedir', order.studioSlug]">Pedir de novo</a>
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

      @if (order.sessions > 1 && order.history.length) {
        <section>
          <h2>Sessões</h2>
          <dl class="pares">
            @for (session of order.history; track session.id) {
              <div>
                <dt>{{ session.sessionNumber }} · {{ day(session.startsAt) }}</dt>
                <dd>{{ sessionNames[session.status] ?? session.status }}</dd>
              </div>
            }
          </dl>
        </section>
      }

      @if (order.price && order.status !== 'Recusado' && order.status !== 'Vencido') {
        <p>
          <a [routerLink]="['/meus-pedidos', order.id, 'saude']">
            {{ order.hasHealth ? 'Ver ou mudar a ficha de saúde' : 'Preencher a ficha de saúde' }}
          </a>
        </p>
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
    .proposta h2 {
      margin-top: 0;
    }
    .proposta .secundario {
      margin-top: 0.75rem;
    }
    blockquote {
      margin: 1rem 0;
      padding-left: 0.875rem;
      border-left: 4px solid var(--sangue);
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .quando {
      font-family: 'Pirata One', serif;
      font-size: 2.25rem;
      margin: 0.5rem 0;
    }
    .resumo {
      display: grid;
      grid-template-columns: auto 1fr;

      dt,
      dd {
        margin: 0;
        padding: 0.625rem 0;
        border-bottom: 1px solid var(--linha);
      }
      dd {
        text-align: right;
        font-weight: 700;
      }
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
  protected readonly day = studioDay;
  protected readonly hour = studioTime;
  protected readonly max = maxPhotos;
  protected readonly answer = new FormControl('', { nonNullable: true });
  protected readonly order = signal<Order | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly sessionNames: Record<string, string> = {
    EmAnalise: 'Sinal em conferência',
    Recusada: 'Comprovante recusado',
    Confirmada: 'Marcada',
    Concluida: 'Realizada',
    Falta: 'Não veio',
    Cancelada: 'Cancelada',
    Expirada: 'Liberada',
  };
  protected readonly proposal = computed(() =>
    this.order()?.history.find((b) => b.status === 'Confirmada' && b.proposedStartsAt),
  );
  /** A sessão que o estúdio cancelou e ainda não ganhou outro horário. */
  protected readonly canceled = computed(() => {
    const order = this.order();
    if (!order || order.booking) return null;
    return order.history.filter((b) => b.status === 'Cancelada').at(-1) ?? null;
  });
  private photos: File[] = [];
  private proof: File | null = null;
  /** Uma chave por arquivo escolhido: reenviar o mesmo não conta duas vezes. */
  private key = '';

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

  protected answerNewTime(accept: boolean) {
    if (this.sending()) return;
    this.sending.set(true);
    this.problem.set('');
    this.orders.answerReschedule(this.id(), accept).subscribe({
      next: (order) => {
        this.sending.set(false);
        this.order.set(order);
      },
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  protected add(event: Event) {
    const chosen = Array.from((event.target as HTMLInputElement).files ?? []);
    this.problem.set(chosen.map(photoProblem).filter(Boolean).join(' '));
    this.photos = chosen.filter((file) => !photoProblem(file));
  }

  protected choose(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    const problem = file && proofProblem(file);
    this.problem.set(problem ?? '');
    this.proof = problem ? null : file;
    this.key = crypto.randomUUID();
  }

  protected resend() {
    if (this.sending()) return;
    if (!this.proof) {
      this.problem.set('Escolha o arquivo do comprovante.');
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    this.orders.resubmit(this.id(), this.proof, this.key).subscribe({
      next: (order) => {
        this.sending.set(false);
        this.proof = null;
        this.order.set(order);
      },
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  private refused(error: HttpErrorResponse) {
    this.sending.set(false);
    if (error.status === 401) this.signedOut.set(true);
    else if (error.status === 409) this.load(this.id());
    else this.problem.set(messages(error, 'Não deu para enviar. Tente de novo.').join(' '));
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
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }
}
