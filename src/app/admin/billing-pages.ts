import { Component } from '@angular/core';
import { State } from '../ui/state';

// Telas da cobrança (quadros F6 a F8), zeradas: a integração é do MVP 2. Nada aqui chama a API, e não há
// botão que finja cobrar, reprocessar ou salvar.

/** Cobranças (quadro F6). */
@Component({
  selector: 'app-charges-page',
  imports: [State],
  template: `
    <h1>Cobranças</h1>
    <ul class="filtros contagens" aria-label="Situação das cobranças">
      @for (chip of chips; track chip) {
        <li>{{ chip }} 0</li>
      }
    </ul>
    <app-state heading="Nenhuma cobrança" text="A cobrança ainda não está ligada. Quando estiver, cada fatura aparece aqui." />
  `,
  styles: `
    .contagens {
      padding: 0;
      list-style: none;

      li {
        padding: 0.4375rem 0.75rem;
        border: 1px solid var(--borda-campo);
        font-size: 0.875rem;
      }
    }
  `,
})
export class ChargesPage {
  protected readonly chips = ['Todas', 'Pagas', 'Pendentes', 'Falhas', 'Estornos', 'Contestações'];
}

/** Eventos do gateway de pagamento (quadro F7). */
@Component({
  selector: 'app-events-page',
  imports: [State],
  template: `
    <h1>Eventos do gateway</h1>
    <p class="sub">Avisos do gateway de pagamento. O acesso só muda depois de conferir na API dele.</p>
    <app-state heading="Nada recebido ainda" text="Nenhum gateway de pagamento está ligado. Quando estiver, os avisos aparecem aqui." />
  `,
})
export class EventsPage {}

/** Planos: preço, teste, tolerância e cupons (quadro F8). */
@Component({
  selector: 'app-plans-page',
  template: `
    <h1>Planos</h1>
    <p class="sub">O plano passa a valer quando a cobrança for ligada.</p>
    <div class="dupla">
      <section class="caixa-adm">
        <h2>Plano Estúdio</h2>
        <label>Preço por mês <input value="—" disabled /></label>
        <label>Dias de teste <input value="—" disabled /></label>
        <label>Dias de tolerância antes de só leitura <input value="—" disabled /></label>
      </section>
      <div>
        <section class="caixa-adm">
          <h2>Cupons</h2>
          <p class="apagado">Nenhum cupom.</p>
        </section>
        <section class="caixa-adm">
          <h2>Versões do preço</h2>
          <p class="apagado">Nenhuma versão.</p>
        </section>
      </div>
    </div>
  `,
})
export class PlansPage {}
