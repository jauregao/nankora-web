import { Component, input } from '@angular/core';
import { User } from '../api';
import { SiteHeader } from './site-header';

/** Tela de quem está logado e não tem menu lateral. */
@Component({
  selector: 'app-signed-layout',
  imports: [SiteHeader],
  template: `
    <app-site-header>
      <span>{{ user().name }}</span>
      <a [href]="user().logoutUrl">Sair</a>
    </app-site-header>
    <main class="coluna"><ng-content /></main>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class SignedLayout {
  readonly user = input.required<User>();
}
