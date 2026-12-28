import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Api, Booking } from '../api';
import { Session } from '../session';
import { statusNames } from '../status';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';

const reasons = [
  { code: 'payment_not_found', name: 'Não encontrei o pagamento' },
  { code: 'wrong_amount', name: 'O valor não confere' },
  { code: 'unreadable', name: 'Não dá para ler o arquivo' },
  { code: 'other', name: 'Outro motivo' },
];

/** Reservas do tatuador. A sessão é do layout do painel. */
@Component({
  selector: 'app-panel-page',
  imports: [DatePipe, Loading, State],
  template: `
    <h1>Painel</h1>

    @if (!loaded() && !failed()) {
      <app-loading />
    } @else if (!loaded()) {
      <app-state
        kind="erro"
        heading="Não foi possível carregar"
        text="Seus horários estão guardados. Tente de novo."
      >
        <button type="button" (click)="load(1)">Tentar de novo</button>
      </app-state>
    } @else {
      @if (failed()) {
        <p class="mensagem erro" role="alert">Não foi possível carregar. Tente de novo.</p>
      }

      <label class="marcar">
        <input
          type="checkbox"
          [checked]="onlyPending()"
          [disabled]="loading()"
          (change)="filter($event)"
        />
        Só os que esperam minha resposta
      </label>

      @if (notice()) {
        <p class="mensagem" role="status">{{ notice() }}</p>
      }
      @if (problem()) {
        <p class="mensagem erro" role="alert">{{ problem() }}</p>
      }

      <div class="tabela">
        <table class="cartoes">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Início</th>
              <th>Fim</th>
              <th>Situação</th>
              <th>Comprovante</th>
            </tr>
          </thead>
          <tbody>
            @for (booking of bookings(); track booking.id) {
              <tr>
                <td data-rotulo="Cliente">{{ booking.clientName }}</td>
                <td data-rotulo="Início">{{ booking.startsAt | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td data-rotulo="Fim">{{ booking.endsAt | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td data-rotulo="Situação" [class.pendente]="booking.status === 'EmAnalise'">
                  {{ names[booking.status] ?? booking.status }}
                </td>
                <td [attr.data-rotulo]="booking.status === 'EmAnalise' ? 'Comprovante' : null">
                  @if (booking.status === 'EmAnalise') {
                    <a [href]="'/v1/bookings/' + booking.id + '/proof'" download>Baixar</a>
                    @if (rejecting() === booking.id) {
                      <label>
                        Motivo da recusa
                        <select #reason>
                          @for (option of reasons; track option.code) {
                            <option [value]="option.code">{{ option.name }}</option>
                          }
                        </select>
                      </label>
                      <button
                        type="button"
                        [disabled]="deciding()"
                        (click)="reject(booking, reason.value)"
                      >
                        Confirmar recusa
                      </button>
                      <button type="button" class="secundario" (click)="rejecting.set('')">
                        Cancelar
                      </button>
                    } @else {
                      <div class="acoes">
                        <button type="button" [disabled]="deciding()" (click)="approve(booking)">
                          Aprovar
                        </button>
                        <button
                          type="button"
                          class="secundario"
                          (click)="rejecting.set(booking.id)"
                        >
                          Recusar
                        </button>
                      </div>
                    }
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5">
                  <app-state
                    heading="Nenhuma reserva."
                    text="Quando alguém reservar pela sua página, aparece aqui."
                  />
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <p class="paginas">
        <button
          type="button"
          class="secundario"
          [disabled]="loading() || page() === 1"
          (click)="load(page() - 1)"
        >
          Anterior
        </button>
        Página {{ page() }}
        <button
          type="button"
          class="secundario"
          [disabled]="loading() || !hasNext()"
          (click)="load(page() + 1)"
        >
          Próxima
        </button>
      </p>
    }
  `,
  styles: `
    .pendente {
      color: var(--aviso);
      font-weight: 700;
    }
    .acoes {
      display: flex;
      gap: 0.5rem;
      margin-top: 0.5rem;
    }
    td button {
      font-size: 0.95rem;
      padding: 0.35rem 0.75rem;
      margin-top: 0.25rem;
    }
    .paginas {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
  `,
})
export class PanelPage {
  private readonly api = inject(Api);

  protected readonly names = statusNames;
  protected readonly reasons = reasons;
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly page = signal(1);
  protected readonly hasNext = signal(false);
  protected readonly loading = signal(false);
  protected readonly onlyPending = signal(false);
  protected readonly rejecting = signal('');
  protected readonly deciding = signal(false);
  protected readonly notice = signal('');
  protected readonly problem = signal('');

  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  private readonly session = inject(Session);

  constructor() {
    this.load(1);
  }

  protected load(page: number) {
    // O botão desabilitado só é redesenhado depois: um segundo clique chegaria antes.
    if (this.loading()) return;
    this.loading.set(true);
    this.failed.set(false);
    this.api.bookings(page, this.onlyPending() ? 'EmAnalise' : undefined).subscribe({
      next: (result) => {
        this.bookings.set(result.items);
        this.page.set(result.page);
        this.hasNext.set(result.hasNext);
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        // A sessão dura 15 minutos: se acabou, pede o login de novo em vez de acusar o back-end.
        if (error.status === 401) this.session.expired();
        else this.failed.set(true);
      },
    });
  }

  protected filter(event: Event) {
    this.onlyPending.set((event.target as HTMLInputElement).checked);
    this.load(1);
  }

  protected approve(booking: Booking) {
    this.decide(this.api.approve(booking.id), `Reserva de ${booking.clientName} confirmada.`);
  }

  protected reject(booking: Booking, reason: string) {
    this.decide(
      this.api.reject(booking.id, reason),
      `Comprovante de ${booking.clientName} recusado.`,
    );
  }

  private decide(request: ReturnType<Api['approve']>, done: string) {
    if (this.deciding()) return;
    this.deciding.set(true);
    this.notice.set('');
    this.problem.set('');
    request.subscribe({
      next: () => {
        this.deciding.set(false);
        this.rejecting.set('');
        this.notice.set(`${done} O cliente vai receber um e-mail.`);
        this.load(this.page());
      },
      error: (error: HttpErrorResponse) => {
        this.deciding.set(false);
        if (error.status === 401) {
          this.session.expired();
        } else if (error.status === 409) {
          this.problem.set('Essa reserva já mudou de situação.');
          this.load(this.page());
        } else {
          this.problem.set('Não foi possível salvar a decisão. Tente de novo.');
        }
      },
    });
  }
}
