import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Cadastro do tatuador: leva à tela do Keycloak, que confirma o e-mail antes de entrar. */
@Component({
  selector: 'app-register-page',
  imports: [RouterLink],
  template: `
    <h1>Criar conta</h1>
    <p class="apagado">
      Para quem tatua. Cliente pede orçamento pelo link do tatuador. Ao criar a conta, você aceita
      os
      <a routerLink="/termos">Termos de uso</a> e a <a routerLink="/privacidade">Privacidade</a>.
    </p>
    <a class="botao cheio" [href]="url">Criar minha conta</a>
  `,
})
export class RegisterPage {
  protected readonly url = '/bff/register?returnUrl=/painel';

  constructor() {
    inject(DOCUMENT).location.replace(this.url);
  }
}
