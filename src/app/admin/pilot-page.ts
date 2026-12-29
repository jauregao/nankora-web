import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Loading } from '../ui/loading';
import { AdminApi, PilotEntry } from './admin-api';
import { Failed } from './failed';
import { loader } from './load';

const names: Record<PilotEntry['status'], string> = {
  Pending: 'Pediu acesso',
  Approved: 'Liberado',
  Revoked: 'Revogado',
};

/** Administração do piloto: quem entra e quanto usa. */
@Component({
  selector: 'app-pilot-page',
  imports: [DatePipe, Failed, Loading, ReactiveFormsModule],
  template: `
    <h1>Piloto</h1>

    <form (submit)="invite($event)">
      <label>E-mail do tatuador <input [formControl]="email" type="email" /></label>
      <button [disabled]="sending()">Liberar acesso</button>
    </form>
    @if (problem()) {
      <p class="mensagem erro" role="alert">{{ problem() }}</p>
    }

    @if (view.data(); as entries) {
      <div class="tabela">
        <table class="cartoes">
          <thead>
            <tr>
              <th>E-mail</th><th>Situação</th><th>Página</th><th>Reservas</th><th>Última reserva</th><th>Ação</th>
            </tr>
          </thead>
          <tbody>
            @for (entry of entries; track entry.email) {
              <tr>
                <td data-rotulo="E-mail">{{ entry.email }}</td>
                <td data-rotulo="Situação">{{ names[entry.status] }}</td>
                @if (entry.studios[0]; as studio) {
                  <td data-rotulo="Página">{{ studio.slug }}{{ studio.published ? '' : ' (não publicada)' }}</td>
                  <td data-rotulo="Reservas">{{ studio.bookings }}</td>
                  <td data-rotulo="Última reserva">
                    {{ studio.lastBookingAt ? (studio.lastBookingAt | date: 'dd/MM/yyyy') : '—' }}
                  </td>
                } @else {
                  <td data-rotulo="Página">—</td>
                  <td data-rotulo="Reservas">—</td>
                  <td data-rotulo="Última reserva">—</td>
                }
                <td>
                  @if (entry.status === 'Approved') {
                    <button type="button" class="secundario" [disabled]="sending()" (click)="decide('revoke', entry.email)">
                      Revogar
                    </button>
                  } @else {
                    <button type="button" [disabled]="sending()" (click)="decide('approve', entry.email)">Liberar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6">Ninguém ainda.</td></tr>
            }
          </tbody>
        </table>
      </div>
    } @else if (view.failed()) {
      <app-admin-failed (retry)="load()" />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    form {
      max-width: 26.25rem;
      margin: 1rem 0 1.5rem;
    }
  `,
})
export class PilotPage {
  private readonly api = inject(AdminApi);
  protected readonly view = loader<PilotEntry[]>();

  protected readonly names = names;
  protected readonly email = new FormControl('', { nonNullable: true });
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  constructor() {
    this.load();
  }

  protected load() {
    this.view.load(this.api.pilot());
  }

  protected invite(event: Event) {
    event.preventDefault();
    this.decide('approve', this.email.value.trim());
  }

  protected decide(action: 'approve' | 'revoke', email: string) {
    if (this.sending()) return;
    this.sending.set(true);
    this.problem.set('');
    this.api.decidePilot(action, email).subscribe({
      next: () => {
        this.sending.set(false);
        this.email.reset();
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (!this.api.expired(error))
          this.problem.set(
            error.status === 400 ? 'Informe um e-mail válido.' : 'Não foi possível salvar. Tente de novo.',
          );
      },
    });
  }
}
