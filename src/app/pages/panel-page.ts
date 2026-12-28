import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Api, Booking, User } from '../api';

/** Painel do tatuador. O login e o logout são navegações de página inteira, feitas pelo gateway. */
@Component({
  selector: 'app-panel-page',
  imports: [DatePipe],
  template: `
    <h1>Painel</h1>

    @if (signedOut()) {
      <p><a href="/bff/login?returnUrl=/painel">Entrar</a></p>
    }
    @if (failed()) {
      <p role="alert">Não foi possível carregar. O back-end está no ar?</p>
    }

    @if (user(); as user) {
      <p>Logado como {{ user.name }}. <a [href]="user.logoutUrl">Sair</a></p>

      <table>
        <thead>
          <tr><th>Cliente</th><th>Início</th><th>Fim</th><th>Situação</th></tr>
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
            <tr><td colspan="4">Nenhuma reserva.</td></tr>
          }
        </tbody>
      </table>
    }
  `,
})
export class PanelPage {
  private readonly api = inject(Api);

  protected readonly user = signal<User | null>(null);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);

  constructor() {
    this.api.user().subscribe({
      next: (user) => {
        this.user.set(user);
        this.api.bookings().subscribe({
          next: (bookings) => this.bookings.set(bookings),
          error: () => this.failed.set(true),
        });
      },
      error: (error) => (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }
}
