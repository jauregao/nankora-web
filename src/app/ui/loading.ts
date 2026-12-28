import { Component } from '@angular/core';

/** Blocos no lugar do conteúdo. Sem `role="status"`, que fica para as mensagens. */
@Component({
  selector: 'app-loading',
  template: `<span class="so-leitor">Carregando</span><i></i><i></i><i></i>`,
  host: { 'aria-busy': 'true' },
  styles: `
    :host {
      display: block;
    }
    i {
      display: block;
      height: 4rem;
      margin-top: 1rem;
      background: #221f1e;
    }
    i:last-child {
      height: 10rem;
    }
  `,
})
export class Loading {}
