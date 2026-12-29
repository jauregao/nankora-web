import { Component, input } from '@angular/core';

/** Estúdio suspenso (quadro F18): o painel fica fechado e o motivo não aparece. */
@Component({
  selector: 'app-suspended',
  template: `
    <main>
      <img src="/logo.svg" alt="Nankora" width="132" height="61" />
      <div class="cartao destaque">
        <h1>Seu estúdio está suspenso</h1>
        <p class="apagado">A página saiu do ar e o painel está bloqueado por descumprimento dos termos de uso.</p>
        <p class="apagado">Fale com a gente para entender o motivo ou contestar: suporte&#64;nankora.app.</p>
        <a class="botao cheio" href="mailto:suporte@nankora.app">Falar com o suporte</a>
        <p class="sair"><a [href]="logoutUrl()">Sair</a></p>
      </div>
    </main>
  `,
  styles: `
    main {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100dvh;
      padding: 1.25rem;
    }
    .cartao {
      width: min(30rem, 100%);
      padding: 2rem;
    }
    .sair {
      margin: 1rem 0 0;
      text-align: center;
    }
  `,
})
export class Suspended {
  readonly logoutUrl = input.required<string>();
}
