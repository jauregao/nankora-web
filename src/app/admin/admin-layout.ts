import { HttpErrorResponse } from '@angular/common/http';
import { Component, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Loading } from '../ui/loading';
import { AdminApi, AdminUser } from './admin-api';
import { Failed } from './failed';

const menu = [
  ['/admin', 'Visão geral'],
  ['/admin/tatuadores', 'Tatuadores'],
  ['/admin/piloto', 'Piloto'],
  ['/admin/cobrancas', 'Cobranças'],
  ['/admin/eventos', 'Eventos'],
  ['/admin/planos', 'Planos'],
  ['/admin/sistema', 'Sistema'],
  ['/admin/auditoria', 'Auditoria'],
  ['/admin/seguranca', 'Segurança'],
];

/** As que no celular ficam atrás do "Mais" (quadro F11). */
const behindMore = menu.filter(
  ([path]) => !['/admin', '/admin/tatuadores', '/admin/cobrancas'].includes(path),
);

/**
 * Área admin (quadros F): menu ao lado no computador e barra embaixo no celular. A entrada é a do realm admin,
 * no Keycloak, que exige o segundo fator.
 */
@Component({
  selector: 'app-admin-layout',
  imports: [Failed, Loading, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.html',
  styleUrls: ['./admin-layout.scss', './admin-parts.scss'],
  // As classes `.adm` valem para todas as telas da área.
  encapsulation: ViewEncapsulation.None,
})
export class AdminLayout {
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  protected readonly menu = menu;
  protected readonly behindMore = behindMore;
  protected readonly user = signal<AdminUser | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);
  protected readonly ended = this.api.ended;
  protected readonly more = signal(false);
  protected readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly loginUrl = computed(
    () => `/bff/admin/login?returnUrl=${this.url().startsWith('/admin') ? this.url() : '/admin'}`,
  );
  protected readonly others = computed(() =>
    behindMore.some(([path]) => this.url().startsWith(path)),
  );

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(() => this.more.set(false));
    this.api.ended.set(false);
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.api.user().subscribe({
      next: (user) => {
        this.user.set(user);
        // Sem o registro a área continua funcionando.
        this.api.session().subscribe({ error: () => {} });
      },
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }
}
