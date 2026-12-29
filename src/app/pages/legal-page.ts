import { Component, computed, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { privacy, terms } from './legal-texts';

/** Termos de uso e política de privacidade. */
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header>
      <a routerLink="/"><img src="/logo.svg" alt="Nankora" /></a>
      <a routerLink="/login">Entrar</a>
    </header>
    <div class="grade">
      <aside aria-label="Nesta página">
        @for (section of page().sections; track section.title; let i = $index) {
          <button type="button" (click)="go(i)">{{ section.title }}</button>
        }
      </aside>
      <main>
        <nav aria-label="Documentos">
          <a routerLink="/privacidade" routerLinkActive="atual" ariaCurrentWhenActive="page"
            >Privacidade</a
          >
          <a routerLink="/termos" routerLinkActive="atual" ariaCurrentWhenActive="page"
            >Termos de uso</a
          >
        </nav>
        <h1>{{ page().title }}</h1>
        <p class="data">{{ page().updated }} em [data de publicação]</p>
        <p class="rascunho">
          Texto de rascunho de um projeto de estudo, ainda não revisado por advogado.
        </p>
        @for (section of page().sections; track section.title; let i = $index) {
          <h2 [id]="'secao-' + i">{{ section.title }}</h2>
          <div [innerHTML]="section.html"></div>
        }
      </main>
    </div>
    <footer>
      Nankora · <a routerLink="/privacidade">Privacidade</a> ·
      <a routerLink="/termos">Termos de uso</a>
    </footer>
  `,
  styleUrl: './legal-page.scss',
})
export class LegalPage {
  /** Vem da rota. */
  readonly document = input.required<'termos' | 'privacidade'>();

  // Botões, e não links com #: o <base href> levaria o link para a home.
  protected go(index: number) {
    window.document.getElementById(`secao-${index}`)?.scrollIntoView({ behavior: 'smooth' });
  }

  protected readonly page = computed(() =>
    this.document() === 'termos'
      ? { title: 'Termos de uso', updated: 'Atualizados', sections: terms }
      : { title: 'Política de privacidade', updated: 'Atualizada', sections: privacy },
  );
}
