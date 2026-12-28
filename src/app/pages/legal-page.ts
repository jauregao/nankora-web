import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { privacy, terms } from './legal-texts';

/** Termos de uso e política de privacidade. */
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink],
  template: `
    <nav aria-label="Documentos">
      <a routerLink="/privacidade">Privacidade</a> · <a routerLink="/termos">Termos de uso</a>
    </nav>
    <h1>{{ page().title }}</h1>
    <p class="mensagem">
      Texto de rascunho de um projeto de estudo, ainda não revisado por advogado.
    </p>
    @for (section of page().sections; track section.title) {
      <h2>{{ section.title }}</h2>
      <div [innerHTML]="section.html"></div>
    }
  `,
})
export class LegalPage {
  /** Vem da rota. */
  readonly document = input.required<'termos' | 'privacidade'>();

  protected readonly page = computed(() =>
    this.document() === 'termos'
      ? { title: 'Termos de uso', sections: terms }
      : { title: 'Política de privacidade', sections: privacy },
  );
}
