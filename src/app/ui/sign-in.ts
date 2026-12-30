import { PlatformLocation } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { loginUrl, registerUrl } from '../auth';

/** Entrar ou criar conta e voltar para onde estava. São navegações de página inteira, pelo gateway. */
@Component({
  selector: 'app-sign-in',
  template: `
    <a class="botao cheio" [href]="register(location, returnUrl())">Criar conta</a>
    <a class="botao secundario cheio" [href]="login(location, returnUrl())"
      >Já tenho conta: entrar</a
    >
  `,
  styles: `
    a {
      margin-top: 0.75rem;
    }
  `,
})
export class SignIn {
  readonly returnUrl = input.required<string>();

  protected readonly location = inject(PlatformLocation);
  protected readonly login = loginUrl;
  protected readonly register = registerUrl;
}
