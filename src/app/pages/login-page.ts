import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';

/**
 * Entrada do tatuador. Quem mostra o formulário e pede a senha é o Keycloak, pelo gateway: a página só leva
 * até ele, e o link fica para quando o redirecionamento não acontece.
 */
@Component({
  selector: 'app-login-page',
  template: `
    <h1>Entrar</h1>
    <p class="apagado">Área do tatuador</p>
    <a class="botao cheio" [href]="url">Entrar</a>
  `,
})
export class LoginPage {
  protected readonly url = '/bff/login?returnUrl=/painel';

  constructor() {
    inject(DOCUMENT).location.replace(this.url);
  }
}
