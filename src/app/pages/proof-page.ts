import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Api, ProofStatus } from '../api';
import { messages } from '../errors';
import { statusNames } from '../status';
import { Loading } from '../ui/loading';

const maxBytes = 5 * 1024 * 1024;

/** Aberta pelo link do e-mail: o token vem depois do #, que o navegador não envia ao servidor. */
@Component({
  selector: 'app-proof-page',
  imports: [DatePipe, Loading],
  template: `
    <h1>Enviar comprovante</h1>

    @if (invalid()) {
      <p class="mensagem erro" role="alert">
        Este link não vale mais. Use o link do e-mail mais recente.
      </p>
    }
    @if (failed()) {
      <p class="mensagem erro" role="alert">
        Não foi possível carregar. Tente de novo em instantes.
      </p>
    }

    @if (!booking() && !invalid() && !failed()) {
      <app-loading />
    }

    @if (booking(); as booking) {
      <p>
        Sessão com <strong>{{ booking.tattooerName }}</strong> em
        {{ booking.startsAt | date: "dd/MM/yyyy 'às' HH:mm" }}.
      </p>
      <p>
        Situação: <strong>{{ names[booking.status] ?? booking.status }}</strong>
      </p>

      @if (waiting()) {
        <p class="apagado">
          Pague o sinal direto ao tatuador e envie o comprovante até
          {{ booking.proofDeadline | date: "dd/MM 'às' HH:mm" }}. PDF, JPEG ou PNG de até 5 MB.
        </p>
        <form (submit)="submit($event)">
          <label
            >Comprovante <input type="file" accept=".pdf,.jpg,.jpeg,.png" (change)="choose($event)"
          /></label>
          <button class="cheio" [disabled]="sending() || !file()">Enviar comprovante</button>
        </form>
      }
      @if (booking.status === 'EmAnalise') {
        <p class="mensagem" role="status">
          Comprovante recebido. Você recebe um e-mail quando o tatuador conferir.
        </p>
      }
      @if (booking.status === 'Confirmada') {
        <p class="mensagem" role="status">Sua sessão está confirmada.</p>
      }
      @if (booking.status === 'Expirada') {
        <p class="mensagem" role="status">
          O prazo acabou e o horário foi liberado. Faça um novo pedido.
        </p>
      }
    }

    @if (errors().length) {
      <ul class="mensagem erro" role="alert">
        @for (error of errors(); track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }
  `,
})
export class ProofPage {
  private readonly api = inject(Api);
  private readonly token = toSignal(inject(ActivatedRoute).fragment);

  protected readonly names = statusNames;
  protected readonly booking = signal<ProofStatus | null>(null);
  protected readonly invalid = signal(false);
  protected readonly failed = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected readonly sending = signal(false);
  protected readonly file = signal<File | null>(null);
  protected readonly waiting = computed(() =>
    ['AguardandoComprovante', 'Recusada'].includes(this.booking()?.status ?? ''),
  );
  /** Uma chave por arquivo escolhido: reenviar o mesmo não conta duas vezes. */
  private key = '';

  constructor() {
    effect(() => {
      this.booking.set(null);
      this.errors.set([]);
      this.load(this.token() ?? '');
    });
  }

  protected choose(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.errors.set(file && file.size > maxBytes ? ['Envie um arquivo de até 5 MB.'] : []);
    this.file.set(file && file.size <= maxBytes ? file : null);
    this.key = crypto.randomUUID();
  }

  protected submit(event: Event) {
    event.preventDefault();
    const file = this.file();
    if (this.sending() || !file) return;

    this.sending.set(true);
    this.errors.set([]);
    const token = this.token() ?? '';
    this.api.sendProof(token, file, this.key).subscribe({
      next: ({ status }) => {
        this.sending.set(false);
        this.file.set(null);
        this.booking.update((booking) => booking && { ...booking, status });
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (error.status === 409) {
          // A situação mudou enquanto a página estava aberta: mostra a atual.
          this.errors.set(['Esta reserva não está mais esperando comprovante.']);
          this.load(token);
        } else {
          this.errors.set(messages(error, 'Não foi possível enviar. Tente de novo.'));
        }
      },
    });
  }

  private load(token: string) {
    this.invalid.set(!token);
    this.failed.set(false);
    if (!token) return;

    this.api.proofStatus(token).subscribe({
      next: (booking) => this.booking.set(booking),
      error: (error: HttpErrorResponse) =>
        (error.status === 404 ? this.invalid : this.failed).set(true),
    });
  }
}
