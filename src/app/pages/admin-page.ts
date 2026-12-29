import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Api, PilotEntry, PilotStatus, User } from '../api';
import { SignedLayout } from '../layouts/signed-layout';
import { SiteHeader } from '../layouts/site-header';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';

const statusNames: Record<PilotStatus, string> = {
  Pending: 'Pediu acesso',
  Approved: 'Liberado',
  Revoked: 'Revogado',
};

/** Administração do piloto: quem entra e quanto usa. A API exige o papel `admin`. */
@Component({
  selector: 'app-admin-page',
  imports: [DatePipe, Loading, ReactiveFormsModule, SignedLayout, SiteHeader, State],
  template: `
    @if (signedOut()) {
      <app-site-header />
      <main class="coluna">
        <h1>Piloto</h1>
        <p>Entre com a conta de administração.</p>
        <a class="botao cheio" href="/bff/login?returnUrl=/admin">Entrar</a>
      </main>
    } @else if (user(); as user) {
      <app-signed-layout [user]="user">
        @if (!admin()) {
          <app-state heading="Sem acesso" text="Esta área é só para a administração." />
        } @else {
          <h1>Piloto</h1>

          <form (submit)="invite($event)">
            <label>E-mail do tatuador <input [formControl]="email" type="email" /></label>
            <button [disabled]="sending()">Liberar acesso</button>
          </form>
          @if (problem()) {
            <p class="mensagem erro" role="alert">{{ problem() }}</p>
          }

          @if (entries(); as entries) {
            <div class="tabela">
              <table class="cartoes">
                <thead>
                  <tr>
                    <th>E-mail</th>
                    <th>Situação</th>
                    <th>Página</th>
                    <th>Reservas</th>
                    <th>Última reserva</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  @for (entry of entries; track entry.email) {
                    <tr>
                      <td data-rotulo="E-mail">{{ entry.email }}</td>
                      <td data-rotulo="Situação">{{ names[entry.status] }}</td>
                      @if (entry.studios[0]; as studio) {
                        <td data-rotulo="Página">
                          {{ studio.slug }}{{ studio.published ? '' : ' (não publicada)' }}
                        </td>
                        <td data-rotulo="Reservas">{{ studio.bookings }}</td>
                        <td data-rotulo="Última reserva">
                          {{
                            studio.lastBookingAt ? (studio.lastBookingAt | date: 'dd/MM/yyyy') : '—'
                          }}
                        </td>
                      } @else {
                        <td data-rotulo="Página">—</td>
                        <td data-rotulo="Reservas">—</td>
                        <td data-rotulo="Última reserva">—</td>
                      }
                      <td>
                        @if (entry.status === 'Approved') {
                          <button
                            type="button"
                            class="secundario"
                            [disabled]="sending()"
                            (click)="decide('revoke', entry.email)"
                          >
                            Revogar
                          </button>
                        } @else {
                          <button
                            type="button"
                            [disabled]="sending()"
                            (click)="decide('approve', entry.email)"
                          >
                            Liberar
                          </button>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6">Ninguém ainda.</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else if (!problem()) {
            <app-loading />
          }
        }
      </app-signed-layout>
    } @else if (failed()) {
      <app-site-header />
      <main class="coluna">
        <app-state kind="erro" heading="Não foi possível carregar" text="Tente de novo." />
      </main>
    } @else {
      <app-site-header />
      <main class="coluna"><app-loading /></main>
    }
  `,
})
export class AdminPage {
  private readonly api = inject(Api);

  protected readonly names = statusNames;
  protected readonly email = new FormControl('', { nonNullable: true });
  protected readonly user = signal<User | null>(null);
  protected readonly admin = computed(() => this.user()?.roles?.includes('admin') === true);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);
  protected readonly entries = signal<PilotEntry[] | null>(null);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  constructor() {
    this.api.user().subscribe({
      next: (user) => {
        this.user.set(user);
        if (this.admin()) this.load();
      },
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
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
        if (error.status === 401) this.signedOut.set(true);
        else
          this.problem.set(
            error.status === 400
              ? 'Informe um e-mail válido.'
              : 'Não foi possível salvar. Tente de novo.',
          );
      },
    });
  }

  private load() {
    this.api.pilot().subscribe({
      next: (entries) => this.entries.set(entries),
      error: () => this.problem.set('Não foi possível carregar a lista. Tente de novo.'),
    });
  }
}
