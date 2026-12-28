import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  template: `
    <header>
      <a routerLink="/"><img src="logo.svg" alt="Nankora" width="130" height="60" /></a>
      <a routerLink="/painel">Painel do tatuador</a>
    </header>
    <router-outlet />
  `,
  styles: `
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      padding: 0.75rem 1rem;
      border-bottom: 1px solid var(--linha);
      font-size: 0.9rem;
    }
    img {
      display: block;
    }
  `,
})
export class App {}
