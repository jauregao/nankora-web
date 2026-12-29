import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { AdminApi, AdminUser, AuditEntry } from './admin-api';

/**
 * Segurança (quadro F11). Passkeys, código do aplicativo, códigos de recuperação e sessões abertas são do
 * Keycloak: a tela leva até lá e mostra as entradas registradas.
 */
@Component({
  selector: 'app-security-page',
  imports: [DatePipe],
  template: `
    <h1>Segurança</h1>
    <section class="caixa-adm">
      <h2>Segundo fator e sessões</h2>
      <p>
        Passkeys, código do aplicativo, códigos de recuperação e sessões abertas ficam na sua conta do Keycloak. A
        área admin fecha depois de 15 minutos parada, ou 8 horas no máximo.
      </p>
      @if (user(); as user) {
        <a class="botao secundario" [href]="user.accountUrl" target="_blank" rel="noopener">Abrir a conta no Keycloak</a>
      }
    </section>
    <section class="caixa-adm">
      <h2>Entradas recentes</h2>
      @for (entry of entries(); track $index) {
        <p class="entrada">{{ entry.at | date: "dd/MM HH:mm" }} · {{ entry.byYou ? 'você' : 'outra conta' }} entrou</p>
      } @empty {
        <p class="apagado">Nenhuma entrada registrada nos últimos 30 dias.</p>
      }
    </section>
  `,
  styles: `
    .entrada {
      margin: 0;
      padding: 0.625rem 0;
      border-bottom: 1px solid var(--linha);
    }
  `,
})
export class SecurityPage {
  private readonly api = inject(AdminApi);
  protected readonly user = signal<AdminUser | null>(null);
  protected readonly entries = signal<AuditEntry[]>([]);

  constructor() {
    this.api.user().subscribe({ next: (user) => this.user.set(user), error: () => {} });
    this.api.audit({ days: 30, action: 'signed_in', studio: '' }, 1).subscribe({
      next: (page) => this.entries.set(page.items.slice(0, 10)),
      error: () => {},
    });
  }
}
