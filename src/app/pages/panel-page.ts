import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Api, Booking, User } from '../api';

/** Painel do tatuador. O login e o logout são navegações de página inteira, feitas pelo gateway. */
@Component({
  selector: 'app-panel-page',
  imports: [DatePipe],
  template: `
    <main class="largo">
      <h1>Painel</h1>

      @if (signedOut()) {
        <p><a href="/bff/login?returnUrl=/painel">Entrar</a></p>
      }
      @if (failed()) {
        <p role="alert">Não foi possível carregar. O back-end está no ar?</p>
      }

      @if (user(); as user) {
        <p>Logado como {{ user.name }}. <a [href]="user.logoutUrl">Sair</a></p>

        <div class="tabela">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Início</th>
                <th>Fim</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              @for (booking of bookings(); track booking.id) {
                <tr>
                  <td>{{ booking.clientName }}</td>
                  <td>{{ booking.startsAt | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td>{{ booking.endsAt | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td>{{ booking.status }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4">Nenhuma reserva.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <p>
          <button type="button" [disabled]="loading() || page() === 1" (click)="load(page() - 1)">
            Anterior
          </button>
          Página {{ page() }}
          <button type="button" [disabled]="loading() || !hasNext()" (click)="load(page() + 1)">
            Próxima
          </button>
        </p>
      }
    </main>
  `,
})
export class PanelPage {
  private readonly api = inject(Api);

  protected readonly user = signal<User | null>(null);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);
  protected readonly page = signal(1);
  protected readonly hasNext = signal(false);
  protected readonly loading = signal(false);

  constructor() {
    this.api.user().subscribe({
      next: (user) => {
        this.user.set(user);
        this.load(1);
      },
      error: (error) => (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }

  protected load(page: number) {
    // O botão desabilitado só é redesenhado depois: um segundo clique chegaria antes.
    if (this.loading()) return;
    this.loading.set(true);
    this.failed.set(false);
    this.api.bookings(page).subscribe({
      next: (result) => {
        this.bookings.set(result.items);
        this.page.set(result.page);
        this.hasNext.set(result.hasNext);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        // A sessão dura 15 minutos: se acabou, pede o login de novo em vez de acusar o back-end.
        if (error.status === 401) {
          this.user.set(null);
          this.signedOut.set(true);
        } else {
          this.failed.set(true);
        }
      },
    });
  }
}
