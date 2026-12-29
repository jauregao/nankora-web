import { Component, input } from '@angular/core';

/** Tela ou bloco sem conteúdo: vazio ou erro. O botão, quando houver, é projetado. */
@Component({
  selector: 'app-state',
  template: `
    <div [attr.role]="kind() === 'erro' ? 'alert' : null">
      <img src="/simbolo.svg" alt="" width="96" height="96" />
      <h2>{{ heading() }}</h2>
      @if (text()) {
        <p>{{ text() }}</p>
      }
    </div>
    <ng-content />
  `,
  styles: `
    :host {
      display: block;
      text-align: center;
      padding: 2.5rem 0;
    }
    img {
      transform: rotate(40deg);
    }
    h2 {
      margin: 0.75rem 0;
    }
    /* Dois botões de largura toda não ficam colados. */
    :host ::ng-deep .cheio + .cheio {
      margin-top: 0.75rem;
    }
  `,
})
export class State {
  readonly heading = input.required<string>();
  readonly text = input('');
  readonly kind = input<'vazio' | 'erro'>('vazio');
}
