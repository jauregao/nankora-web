import { DOCUMENT } from '@angular/common';
import { Component, OnInit, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { registerUrl } from '../auth';

/** Cadastro de cliente e de tatuador: leva à tela do Keycloak, que confirma o e-mail antes de entrar. */
@Component({
  selector: 'app-register-page',
  imports: [RouterLink],
  template: `
    <h1>Criar conta</h1>
    <p class="apagado">
      Uma conta só para pedir tatuagens e, se você tatua, ter o seu estúdio. Ao criar a conta, você
      aceita os
      <a routerLink="/termos">Termos de uso</a> e a <a routerLink="/privacidade">Privacidade</a>.
    </p>
    <a class="botao cheio" [href]="url()">Criar minha conta</a>
  `,
})
export class RegisterPage implements OnInit {
  readonly returnUrl = input<string>();

  private readonly location = inject(DOCUMENT).location;
  protected readonly url = computed(() =>
    registerUrl(this.location, this.returnUrl() || '/meus-pedidos'),
  );

  ngOnInit() {
    this.location.replace(this.url());
  }
}
