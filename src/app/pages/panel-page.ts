import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Booking } from '../api';
import { Session } from '../session';
import { statusNames } from '../status';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';

/** Reservas do tatuador. A sessão é do layout do painel. */
@Component({
  selector: 'app-panel-page',
  imports: [DatePipe, Loading, RouterLink, State],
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

      <div class="tabela">
        <table class="cartoes">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Início</th>
              <th>Fim</th>
              <th>Situação</th>
              <th>Pedido</th>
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
                <td data-rotulo="Pedido">
                  @if (booking.orderId) {
                    <a [routerLink]="['/painel/orcamentos', booking.orderId]">{{
                      booking.status === 'EmAnalise' ? 'Conferir' : 'Abrir'
                    }}</a>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5">
                  <app-state
                    heading="Nenhuma reserva."
                    text="Quando um cliente marcar um horário, aparece aqui."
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
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly page = signal(1);
  protected readonly hasNext = signal(false);
  protected readonly loading = signal(false);
  protected readonly onlyPending = signal(false);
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
}
