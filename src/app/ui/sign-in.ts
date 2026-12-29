import { Component, input } from '@angular/core';

/** Entrar ou criar conta e voltar para onde estava. São navegações de página inteira, pelo gateway. */
@Component({
  selector: 'app-sign-in',
  template: `
    <a class="botao cheio" [href]="'/bff/register?returnUrl=' + returnUrl()">Criar conta</a>
    <a class="botao secundario cheio" [href]="'/bff/login?returnUrl=' + returnUrl()"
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
}
