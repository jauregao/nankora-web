import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { messages } from '../errors';
import { Availability, Orders, duration, proofProblem, studioDay, studioTime } from '../orders';
import { Loading } from '../ui/loading';
import { MonthCalendar } from '../ui/month-calendar';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';

/** Escolher o dia e a hora e mandar o comprovante do sinal no mesmo passo (quadro G7). */
@Component({
  selector: 'app-schedule-page',
  imports: [CurrencyPipe, Loading, MonthCalendar, RouterLink, SignIn, State],
  template: `
    <p><a [routerLink]="['/meus-pedidos', id()]">Voltar ao pedido</a></p>
    @if (signedOut()) {
      <p>Entre para marcar o horário.</p>
      <app-sign-in [returnUrl]="'/meus-pedidos/' + id() + '/horario'" />
    } @else if (availability(); as availability) {
      @if (availability.days.length) {
        <h1>Escolha o dia</h1>
        <p class="apagado">
          Sessão de cerca de {{ time(availability.minutes) }}. Os dias claros têm horário livre.
        </p>
        <app-month-calendar [days]="availability.days" [(selected)]="selected" />
      } @else {
        <app-state
          heading="Sem horário livre"
          text="Não há vaga para essa sessão nos próximos 90 dias. Fale com o estúdio."
        />
      }

      @if (problem()) {
        <p class="mensagem erro" role="alert">{{ problem() }}</p>
      }

      @if (selected(); as start) {
        <form class="cartao destaque" (submit)="$event.preventDefault(); send()">
          <h2>Pague o sinal</h2>
          <dl>
            <dt>Seu horário</dt>
            <dd>{{ day(start) }} · {{ hour(start) }} às {{ end() }}</dd>
            <dt>Sinal por Pix</dt>
            <dd>{{ availability.deposit.amount | currency: 'BRL' }}</dd>
            <dt>Chave</dt>
            <dd>{{ availability.deposit.pixKey }}</dd>
            <dt>Recebedor</dt>
            <dd>{{ availability.deposit.pixName }}</dd>
          </dl>
          <p>
            <button type="button" class="secundario" (click)="copy(availability.deposit.pixKey)">
              {{ copied() ? 'Chave copiada' : 'Copiar chave' }}
            </button>
          </p>
          <label
            >Comprovante (JPG, PNG ou PDF, até 5 MB)
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              (change)="choose($event)"
          /></label>
          <button class="cheio" [disabled]="sending()">Marcar e enviar comprovante</button>
          <p class="apagado">
            O horário só fica seguro quando você envia o comprovante. O pagamento vai direto ao
            estúdio; o Nankora não recebe dinheiro.
          </p>
        </form>
      }
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" [text]="failed()" />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    app-month-calendar {
      margin-top: 1.5rem;
    }
    form {
      margin-top: 2rem;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      margin: 0;
    }
    dt,
    dd {
      margin: 0;
      padding: 0.625rem 0;
      border-bottom: 1px solid var(--linha);
    }
    dt {
      color: var(--apagado);
    }
    dd {
      padding-left: 1rem;
      text-align: right;
      font-weight: 700;
      overflow-wrap: anywhere;
    }
  `,
})
export class SchedulePage {
  readonly id = input.required<string>();

  private readonly orders = inject(Orders);
  private readonly router = inject(Router);

  protected readonly time = duration;
  protected readonly day = studioDay;
  protected readonly hour = studioTime;
  protected readonly availability = signal<Availability | null>(null);
  protected readonly selected = signal<string | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal('');
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly copied = signal(false);
  private file: File | null = null;

  /** A hora em que a sessão escolhida termina, no fuso do estúdio. */
  protected readonly end = computed(() => {
    const start = this.selected();
    if (!start) return '';
    const [hours, minutes] = studioTime(start).split(':').map(Number);
    const total = hours * 60 + minutes + this.availability()!.minutes;
    const two = (value: number) => String(value).padStart(2, '0');
    return `${two(Math.floor(total / 60) % 24)}:${two(total % 60)}`;
  });

  /** Uma chave por horário e arquivo: reenviar o mesmo não marca duas vezes. */
  private readonly attempt = signal(0);
  private readonly key = computed(() => {
    this.selected();
    this.attempt();
    return crypto.randomUUID();
  });

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.load());
    });
  }

  private load() {
    this.orders.availability(this.id()).subscribe({
      next: (availability) => this.availability.set(availability),
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.signedOut.set(true);
        else {
          this.availability.set(null);
          this.failed.set(messages(error, 'Confira sua internet e tente de novo.').join(' '));
        }
      },
    });
  }

  protected copy(key: string) {
    navigator.clipboard?.writeText(key).then(() => this.copied.set(true));
  }

  protected choose(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    const problem = file && proofProblem(file);
    this.problem.set(problem ?? '');
    this.file = problem ? null : file;
    this.attempt.update((n) => n + 1);
  }

  protected send() {
    const start = this.selected();
    if (this.sending() || !start) return;
    if (!this.file) {
      this.problem.set('Escolha o arquivo do comprovante.');
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    this.orders.book(this.id(), start, this.file, this.key()).subscribe({
      next: () => this.router.navigate(['/meus-pedidos', this.id()]),
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (error.status === 401) {
          this.signedOut.set(true);
          return;
        }
        this.problem.set(messages(error, 'Não deu para enviar. Tente de novo.').join(' '));
        // Alguém ficou com o horário: o calendário é lido de novo.
        if (error.status === 409) {
          this.selected.set(null);
          this.load();
        }
      },
    });
  }
}
