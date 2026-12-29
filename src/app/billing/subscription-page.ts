import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, SubscriptionState } from './subscription';

const situations: Record<SubscriptionState, string> = {
  unavailable: 'Cobrança ainda não ligada',
  trial: 'Teste grátis',
  active: 'Assinatura em dia',
  overdue: 'Pagamento em atraso',
  restricted: 'Só leitura',
};

/**
 * Assinatura (quadros F14 e F15). Sem integração: nenhum valor, data, fatura ou cartão é mostrado, e não há
 * botão de cobrança.
 */
@Component({
  selector: 'app-subscription-page',
  imports: [RouterLink],
  template: `
    <a class="voltar" routerLink="/painel/configuracoes">‹ Configurações</a>
    <h1>Assinatura</h1>
    @if (state() === 'unavailable') {
      <p class="mensagem">A cobrança ainda não está ligada. Nada é cobrado agora.</p>
    }
    <div class="duas">
      <section class="cartao">
        <h2>Sua situação</h2>
        <dl class="pares">
          <div><dt>Agora</dt><dd>{{ situation() }}</dd></div>
          @if (state() === 'active') {
            <div><dt>Plano</dt><dd>—</dd></div>
            <div><dt>Próxima cobrança</dt><dd>—</dd></div>
            <div><dt>Cartão</dt><dd>—</dd></div>
            <div><dt>Cobrado em nome de</dt><dd>—</dd></div>
          } @else {
            <div><dt>Faltam</dt><dd>—</dd></div>
            <div><dt>Plano</dt><dd>Estúdio</dd></div>
          }
        </dl>
        <ul>
          <li>Página com o seu endereço</li>
          <li>Assistente que recebe os pedidos</li>
          <li>Orçamentos, agenda e sinal no Pix</li>
        </ul>
        <p class="apagado">Nankora não fica com nada do que seu cliente paga.</p>
      </section>

      @if (state() === 'active') {
        <section class="cartao">
          <h2>Faturas</h2>
          <p class="apagado">Nenhuma ainda.</p>
        </section>
      } @else {
        <section class="cartao destaque">
          <h2>Assinar</h2>
          <p class="apagado">Disponível quando a cobrança for ligada.</p>
          <label>Nome completo ou razão social <input disabled /></label>
          <label>CPF ou CNPJ <input disabled /></label>
          <label>Cupom (opcional) <input disabled /></label>
          <p class="apagado nota">
            <a routerLink="/termos">Termos</a> · <a routerLink="/privacidade">Privacidade</a>
          </p>
        </section>
      }
    </div>
  `,
  styles: `
    .duas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
      gap: 1.5rem;
      align-items: start;
    }
    ul {
      padding-left: 1.25rem;
      list-style: '◆  ';
    }
    li::marker {
      color: var(--sangue);
    }
    .nota {
      margin: 0;
      font-size: 0.8125rem;
    }
  `,
})
export class SubscriptionPage {
  private readonly subscription = inject(Subscription);
  protected readonly state = this.subscription.state.asReadonly();
  protected readonly situation = computed(() => situations[this.state()]);
}
