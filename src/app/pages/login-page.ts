import { Component } from '@angular/core';

/** Entrada do tatuador. Quem pede a senha é o Keycloak, pelo gateway. */
@Component({
  selector: 'app-login-page',
  template: `
    <h1>Entrar</h1>
    <p class="apagado">Área do tatuador</p>
    <a class="botao cheio" href="/bff/login?returnUrl=/painel">Entrar</a>
  `,
})
export class LoginPage {}
