import { DOCUMENT } from '@angular/common';
import { Component, OnInit, computed, inject, input } from '@angular/core';
import { loginUrl } from '../auth';

/**
 * Entrada de cliente e de tatuador. Quem mostra o formulário e pede a senha é o Keycloak, pelo gateway: a
 * página só leva até ele, e o link fica para quando o redirecionamento não acontece.
 */
@Component({
  selector: 'app-login-page',
  template: `
    <h1>Entrar</h1>
    <p class="apagado">Para pedir tatuagens ou cuidar do seu estúdio.</p>
    <a class="botao cheio" [href]="url()">Entrar</a>
  `,
})
export class LoginPage implements OnInit {
  /** Vem da URL; o gateway só aceita caminho do próprio site. */
  readonly returnUrl = input<string>();

  private readonly location = inject(DOCUMENT).location;
  protected readonly url = computed(() =>
    loginUrl(this.location, this.returnUrl() || '/meus-pedidos'),
  );

  ngOnInit() {
    this.location.replace(this.url());
  }
}
