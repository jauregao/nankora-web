import { CurrencyPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { bodyPartNames } from '../api';
import { Order } from '../orders';

/** O que o cliente pediu, igual para ele e para o tatuador. `base` é a rota das fotos de quem está vendo. */
@Component({
  selector: 'app-order-summary',
  imports: [CurrencyPipe],
  template: `
    <p class="ideia">{{ order().idea }}</p>
    <dl>
      <dt>Local</dt>
      <dd>{{ names[order().bodyPart] ?? order().bodyPart }}</dd>
      <dt>Tamanho</dt>
      <dd>{{ order().widthCm }} × {{ order().heightCm }} cm</dd>
      <dt>Cor e sombra</dt>
      <dd>
        {{ order().color ? 'Colorida' : 'Preto' }},
        {{ order().shading ? 'com sombra' : 'sem sombra' }}
      </dd>
      <dt>Faixa estimada</dt>
      <dd>{{ order().minPrice | currency: 'BRL' }} a {{ order().maxPrice | currency: 'BRL' }}</dd>
    </dl>
    @if (order().photos) {
      <p class="fotos">
        @for (index of indexes(); track index) {
          <a [href]="base() + '/photos/' + index" target="_blank" rel="noopener">
            <img
              [src]="base() + '/photos/' + index"
              [alt]="'Foto de referência ' + (index + 1)"
              width="150"
              height="150"
            />
          </a>
        }
      </p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .ideia {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      margin: 0;
    }
    dt,
    dd {
      margin: 0;
      padding: 0.625rem 0;
      border-bottom: 1px solid var(--linha);
    }
    dt {
      color: var(--apagado);
    }
    dd {
      padding-left: 1rem;
      text-align: right;
      font-weight: 700;
    }
    .fotos {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    img {
      object-fit: cover;
      border: 1px solid var(--linha);
    }
  `,
})
export class OrderSummaryView {
  readonly order = input.required<Order>();
  readonly base = input.required<string>();

  protected readonly names = bodyPartNames;
  protected indexes() {
    return Array.from({ length: this.order().photos }, (_, index) => index);
  }
}
