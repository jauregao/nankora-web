import { Component } from '@angular/core';
import { registerUrl, loginUrl } from '../auth';
import { SiteHeader } from '../layouts/site-header';

/** Entrada do tatuador (quadro H3), separada da do cliente. A conta é a mesma; muda para onde ela leva. */
@Component({
  selector: 'app-studio-entry-page',
  imports: [SiteHeader],
  template: `
    <app-site-header />
    <main class="coluna">
      <h1>Área do tatuador</h1>
      <p class="apagado">Seu estúdio, sua agenda e seus orçamentos.</p>
      <a class="botao cheio" [href]="enter">Entrar no painel</a>
      <a class="botao secundario cheio" [href]="create">Criar meu estúdio</a>
      <p class="apagado">Quer pedir uma tatuagem? Use o link da página do estúdio.</p>
    </main>
  `,
  styles: `
    .botao {
      margin-top: 0.75rem;
    }
    p:last-child {
      margin-top: 1.25rem;
    }
  `,
})
export class StudioEntryPage {
  // Esta tela só existe no site principal: os endereços são caminhos.
  private readonly main = { protocol: '', hostname: '', port: '' };
  protected readonly enter = loginUrl(this.main, '/painel');
  protected readonly create = registerUrl(this.main, '/painel');
}
