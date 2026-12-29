import { Component, input, output } from '@angular/core';
import { State } from '../ui/state';

/** "Não deu para carregar" (quadro F12). */
@Component({
  selector: 'app-admin-failed',
  imports: [State],
  template: `
    <app-state kind="erro" heading="Não deu para carregar" [text]="text()">
      <button type="button" (click)="retry.emit()">Tentar de novo</button>
    </app-state>
  `,
})
export class Failed {
  readonly text = input('O servidor não respondeu. Nada foi alterado.');
  readonly retry = output<void>();
}
