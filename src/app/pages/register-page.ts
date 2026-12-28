import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** O auto cadastro chega na etapa 1. */
@Component({
  selector: 'app-register-page',
  imports: [RouterLink],
  template: `
    <h1>Criar conta</h1>
    <p>O cadastro de tatuadores ainda não abriu.</p>
    <a class="botao secundario cheio" routerLink="/login">Já tenho conta</a>
  `,
})
export class RegisterPage {}
