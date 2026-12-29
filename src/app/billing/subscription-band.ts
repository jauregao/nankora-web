import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, SubscriptionState } from './subscription';

const bands: Partial<Record<SubscriptionState, [string, string, string]>> = {
  trial: ['Você está no teste grátis', 'Tudo liberado durante o teste.', 'Ver assinatura'],
  overdue: [
    'O pagamento não passou',
    'Se não for resolvido no prazo, o painel fica só para leitura e a página para de receber pedidos.',
    'Resolver pagamento',
  ],
  restricted: [
    'Seu painel está só para leitura',
    'A página não recebe pedidos. O que já estava marcado continua.',
    'Ver assinatura',
  ],
};

/** Faixa no topo do painel (quadros F13, F16 e F17). Sem a cobrança ligada, não aparece. */
@Component({
  selector: 'app-subscription-band',
  imports: [RouterLink],
  template: `
    @if (band(); as band) {
      <aside [class.parado]="subscription.state() === 'restricted'">
        <div>
          <b>{{ band[0] }}</b>
          <p>{{ band[1] }}</p>
        </div>
        <a class="botao" routerLink="/painel/assinatura">{{ band[2] }}</a>
      </aside>
    }
  `,
  styles: `
    aside {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1.5rem;
      padding: 1rem 1.5rem;
      background: var(--superficie);
      border: 1px solid var(--linha);
      border-left: 4px solid var(--sangue);
    }
    .parado {
      background: var(--vinho);
      border-color: var(--sangue);
    }
    p {
      margin: 0;
    }
  `,
})
export class SubscriptionBand {
  protected readonly subscription = inject(Subscription);
  protected readonly band = computed(() => bands[this.subscription.state()]);
}
