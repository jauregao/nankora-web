import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Barra de cima: a marca e o que cada layout puser à direita. */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink],
  template: `
    <header>
      <a routerLink="/"><img src="/logo.svg" alt="Nankora" width="110" height="51" /></a>
      <div class="lado"><ng-content /></div>
    </header>
  `,
  styles: `
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      padding: 0.75rem 1.25rem;
      border-bottom: 1px solid var(--linha);
    }
    img {
      display: block;
    }
    .lado {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      align-items: center;
      gap: 0.25rem 1.25rem;
      min-width: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class SiteHeader {}
