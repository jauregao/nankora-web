import { CurrencyPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageConfig, SectionId, Showcase, ShowcaseItem, Studio, flashStatuses } from '../api';

const fonts: Record<PageConfig['font'], string> = {
  gotica: "'Pirata One', serif",
  classica: "Georgia, 'Times New Roman', serif",
  limpa: "system-ui, 'Segoe UI', sans-serif",
};

const titles: Partial<Record<SectionId, string>> = {
  flashes: 'Flashes',
  galeria: 'Galeria',
  perguntas: 'Perguntas',
  contato: 'Contato',
};

/** A página do tatuador (quadro E1). A mesma visão serve para o público e para a prévia do editor. */
@Component({
  selector: 'app-studio-view',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './studio-view.html',
  styleUrl: './studio-view.scss',
  host: {
    '[style.--preto]': 'config().colors.background',
    '[style.--osso]': 'config().colors.text',
    '[style.--sangue]': 'config().colors.accent',
    '[style.--titulo]': 'font()',
  },
})
export class StudioView {
  readonly studio = input.required<Studio>();
  readonly config = input.required<PageConfig>();
  readonly showcase = input<Showcase | null>(null);
  readonly orderUrl = input.required<string>();
  /** Na prévia, os links não saem do editor. */
  readonly preview = input(false);
  /** Onde as fotos ficam: o dono lê pelas rotas dele, o público pelas do estúdio. */
  readonly photos = input.required<string>();

  protected readonly statuses = flashStatuses;
  protected readonly font = computed(() => fonts[this.config().font]);
  protected readonly flashes = computed(() => this.showcase()?.flashes ?? []);
  protected readonly gallery = computed(() => this.showcase()?.gallery ?? []);
  protected readonly orders = computed(() => !!this.studio().bodyParts?.length);

  protected readonly headline = computed(() => {
    const studio = this.studio();
    return studio.city ? `Tatuagem em ${studio.city}` : studio.displayName;
  });

  protected readonly cover = computed(() => {
    const item = this.gallery()[0] ?? this.flashes()[0];
    // Sem foto nenhuma, a capa fica só com o texto.
    return item && this.config().cover !== 'texto' ? this.photo(item) : null;
  });

  /** Seção ligada e sem conteúdo não aparece. */
  protected readonly sections = computed(() => {
    const studio = this.studio();
    const filled: Record<SectionId, boolean> = {
      capa: true,
      sobre: !!(studio.bio || studio.careBefore),
      flashes: this.flashes().length > 0,
      galeria: this.gallery().length > 0,
      perguntas: !!studio.faq?.length,
      politicas: !!studio.policies?.length,
      contato: true,
    };
    return this.config()
      .sections.filter((s) => s.visible && filled[s.id])
      .map((s) => s.id);
  });

  protected readonly menu = computed(() =>
    this.sections()
      .filter((id) => titles[id])
      .map((id) => ({ id, title: titles[id]! })),
  );

  protected photo(item: ShowcaseItem) {
    return `${this.photos()}/${item.id}/photo`;
  }
}
