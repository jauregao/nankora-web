import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Lugar da home, desenhada para a etapa 1. */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  template: `
    <h1>Sua agenda não é um direct</h1>
    <p>Orçamento e agendamento para tatuadores.</p>
    <a class="botao cheio" routerLink="/painel">Área do tatuador</a>
  `,
})
export class HomePage {}
