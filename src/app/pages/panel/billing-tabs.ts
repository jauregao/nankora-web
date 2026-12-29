import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** As duas partes do Faturamento (quadro D6). */
@Component({
  selector: 'app-billing-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav aria-label="Partes do faturamento">
      <a
        routerLink="/painel/faturamento"
        routerLinkActive="ativo"
        ariaCurrentWhenActive="page"
        [routerLinkActiveOptions]="{ exact: true }"
        >Clientes e sessões</a
      >
      <a routerLink="/painel/faturamento/taxa" routerLinkActive="ativo" ariaCurrentWhenActive="page"
        >Taxa do estúdio</a
      >
    </nav>
  `,
  styles: `
    nav {
      display: flex;
      gap: 1.5rem;
      margin-top: 1rem;
      border-bottom: 1px solid var(--linha);
    }
    a {
      padding: 0.625rem 0;
      color: var(--apagado);
      text-decoration: none;
    }
    a.ativo {
      color: var(--osso);
      font-weight: 700;
      border-bottom: 3px solid var(--sangue);
    }
  `,
})
export class BillingTabs {}
