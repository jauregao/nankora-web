import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** `/login` e `/register` do cliente, na página do tatuador. A conta de cliente chega na etapa 4. */
@Component({
  selector: 'app-client-account-page',
  imports: [RouterLink],
  template: `
    <h1>{{ heading() }}</h1>
    <p>A conta de cliente ainda não abriu. Para reservar um horário, não precisa de conta.</p>
    <a class="botao secundario cheio" routerLink="/">Voltar à página</a>
  `,
})
export class ClientAccountPage {
  readonly heading = input.required<string>();
}
