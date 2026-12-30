import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Sheet } from '../ui/sheet';
import { AdminApi, AdminFactor, AdminOpenSession, AdminSecurity, AuditEntry } from './admin-api';

const methods: Record<string, string> = {
  webauthn: 'Passkey',
  otp: 'Código do aplicativo',
  'recovery-authn-codes': 'Código de recuperação',
};

/** Ação do próprio Keycloak (criar, trocar ou remover um fator): pede senha e segundo fator de novo. */
const action = (name: string) => `/bff/admin/login?returnUrl=/admin/seguranca&action=${name}`;

/** Segurança (quadro F11): sessões abertas, segundo fator e entradas recentes. */
@Component({
  selector: 'app-security-page',
  imports: [DatePipe, Sheet],
  templateUrl: './security-page.html',
  styleUrl: './security-page.scss',
})
export class SecurityPage {
  private readonly api = inject(AdminApi);
  protected readonly data = signal<AdminSecurity | null>(null);
  protected readonly entries = signal<AuditEntry[]>([]);
  protected readonly problem = signal('');
  protected readonly generating = signal(false);

  protected readonly passkeys = computed(() => this.of('webauthn'));
  /** O mais novo primeiro: é o que se troca; os antigos se removem. */
  protected readonly apps = computed(() =>
    this.of('otp').sort((a, b) => b.created.localeCompare(a.created)),
  );
  protected readonly codes = computed(() => this.of('recovery-authn-codes')[0]);
  /** Sem outro segundo fator, remover trancaria a conta. */
  protected readonly removable = computed(() => this.passkeys().length + this.apps().length > 1);
  protected readonly others = computed(
    () => this.data()?.sessions.some((s) => !s.current) ?? false,
  );

  protected readonly addPasskey = action('webauthn-register');
  protected readonly replaceApp = action('CONFIGURE_TOTP');
  protected readonly newCodes = action('CONFIGURE_RECOVERY_AUTHN_CODES');

  constructor() {
    this.load();
  }

  protected remove(factor: AdminFactor) {
    return action(`delete_credential:${factor.id}`);
  }

  protected device(session: AdminOpenSession) {
    const name = session.current
      ? session.mobile
        ? 'Este aparelho'
        : 'Este computador'
      : session.mobile
        ? 'Celular'
        : session.os || 'Computador';
    return `${name} · ${session.browser}`;
  }

  protected method(type: string | null) {
    return (type && methods[type]) || 'Senha';
  }

  protected end(session?: AdminOpenSession) {
    this.problem.set('');
    this.api.endSessions(session?.id).subscribe({
      next: () => this.load(),
      error: (error) => {
        if (!this.api.expired(error)) this.problem.set('Não encerrou. Tente de novo.');
      },
    });
  }

  protected load() {
    this.api.security().subscribe({
      next: (data) => {
        this.data.set(data);
        // Sem permissão para ler os eventos do Keycloak, ficam as entradas da auditoria.
        if (!data.signIns) this.audit();
      },
      error: (error) => {
        if (!this.api.expired(error)) this.problem.set('Não carregou. Atualize a página.');
      },
    });
  }

  private audit() {
    this.api.audit({ days: 30, action: 'signed_in', studio: '' }, 1).subscribe({
      next: (page) => this.entries.set(page.items.slice(0, 10)),
      error: () => {},
    });
  }

  private of(type: string) {
    return this.data()?.factors.filter((f) => f.type === type) ?? [];
  }
}
