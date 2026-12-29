import { Component, effect, input, output, signal } from '@angular/core';
import { Order, OrderBooking, money, orderTitle, studioDay, studioTime } from '../../orders';

/** Conferir o comprovante do sinal (quadro G12). */
@Component({
  selector: 'app-proof-view',
  template: `
    <h1>
      {{ booking().status === 'Recusada' ? 'Esperando novo comprovante' : 'Conferir comprovante' }}
    </h1>
    <p>{{ order().clientName }} · {{ title(order().idea) }}</p>
    @if (order().legalName; as name) {
      <p>Nome no comprovante: <b>{{ name }}</b></p>
    }
    <div class="colunas">
      <div class="arquivo">
        <div class="papel">
          @if (isImage()) {
            <img [src]="url()" alt="Comprovante enviado" (error)="isImage.set(false)" />
          } @else {
            <p><b>Comprovante em PDF</b></p>
            <p>Abra o arquivo para conferir.</p>
          }
        </div>
        <p>
          <a [href]="url()" target="_blank" rel="noopener">Abrir arquivo</a> ·
          <a [href]="url()" download>Baixar</a>
        </p>
      </div>
      <div class="dados">
        <dl class="pares">
          <div>
            <dt>Sinal esperado</dt>
            <dd>{{ money(booking().deposit ?? 0) }}</dd>
          </div>
          <div>
            <dt>Horário</dt>
            <dd>
              {{ day(booking().startsAt) }} · {{ hour(booking().startsAt) }} às
              {{ hour(booking().endsAt) }}
            </dd>
          </div>
          <div>
            <dt>Valor da sessão</dt>
            <dd>{{ money(order().price! / order().sessions) }}</dd>
          </div>
        </dl>
        @if (booking().status === 'Recusada') {
          <p role="status">
            Você recusou: {{ booking().rejectionNote }} O cliente pode reenviar até
            {{ day(booking().proofDeadline) }} às {{ hour(booking().proofDeadline) }}.
          </p>
        } @else {
          <p class="apagado">
            Confira no seu banco se o dinheiro caiu. O Nankora não vê o pagamento.
          </p>
          <button type="button" class="cheio" [disabled]="sending()" (click)="confirmed.emit()">
            Confirmar sessão
          </button>
          <button type="button" class="secundario cheio" (click)="refused.emit()">
            Recusar comprovante
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    h1,
    h1 + p {
      margin: 0;
    }
    .colunas {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
      gap: 2rem;
      margin-top: 1.25rem;
      align-items: start;
    }
    .papel {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 27.5rem;
      padding: 1.75rem;
      background: var(--osso);
      color: var(--preto);
    }
    img {
      max-width: 100%;
      max-height: 40rem;
    }
    button {
      margin-top: 1rem;
    }
    @media (max-width: 48rem) {
      .colunas {
        grid-template-columns: 1fr;
        gap: 1.25rem;
      }
      .papel {
        min-height: 18.75rem;
        padding: 1.25rem;
      }
    }
  `,
})
export class ProofView {
  readonly order = input.required<Order>();
  readonly booking = input.required<OrderBooking>();
  readonly sending = input(false);
  readonly confirmed = output<void>();
  readonly refused = output<void>();

  protected readonly money = money;
  protected readonly title = orderTitle;
  protected readonly day = studioDay;
  protected readonly hour = studioTime;
  protected readonly isImage = signal(true);

  constructor() {
    // Outro comprovante pode ser imagem, mesmo que o anterior fosse PDF.
    effect(() => {
      this.booking();
      this.isImage.set(true);
    });
  }

  protected url() {
    return `/v1/bookings/${this.booking().id}/proof`;
  }
}
