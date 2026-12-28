import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav>
      <a routerLink="/ana">Reservar</a> |
      <a routerLink="/painel">Painel do tatuador</a>
    </nav>
    <router-outlet />
  `,
})
export class App {}
