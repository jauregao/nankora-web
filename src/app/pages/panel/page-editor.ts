import { DOCUMENT, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, concatMap, of, tap } from 'rxjs';
import { Api, PageConfig, PageState, SectionId, Showcase, Studio } from '../../api';
import { messages } from '../../errors';
import { Session } from '../../session';
import { studioUrl } from '../../tenant';
import { Loading } from '../../ui/loading';
import { Sheet } from '../../ui/sheet';
import { State } from '../../ui/state';
import { StudioView } from '../../ui/studio-view';
import { contrast } from './contrast';
import { PanelApi } from './panel-api';

/** Minha página (quadro D3): o tatuador mexe no rascunho, vê a prévia e publica. */
@Component({
  selector: 'app-page-editor',
  imports: [DatePipe, Loading, Sheet, State, StudioView],
  templateUrl: './page-editor.html',
  styleUrl: './page-editor.scss',
})
export class PageEditor {
  private readonly api = inject(PanelApi);
  private readonly publicApi = inject(Api);
  private readonly session = inject(Session);
  private readonly location = inject(DOCUMENT).location;

  protected readonly names: Record<SectionId, string> = {
    capa: 'Capa',
    sobre: 'Sobre',
    flashes: 'Flashes',
    galeria: 'Galeria',
    perguntas: 'Perguntas',
    politicas: 'Políticas',
    contato: 'Contato',
  };
  protected readonly covers = [
    { id: 'texto', name: 'Texto grande' },
    { id: 'foto', name: 'Foto cheia' },
    { id: 'dividida', name: 'Dividida' },
  ] as const;
  protected readonly fonts = [
    { id: 'gotica', name: 'Gótica' },
    { id: 'classica', name: 'Clássica' },
    { id: 'limpa', name: 'Limpa' },
  ] as const;
  protected readonly colors = [
    { id: 'background', name: 'Fundo' },
    { id: 'text', name: 'Texto' },
    { id: 'accent', name: 'Destaque' },
  ] as const;

  protected readonly state = signal<PageState | null>(null);
  protected readonly draft = signal<PageConfig | null>(null);
  protected readonly studio = signal<Studio | null>(null);
  protected readonly showcase = signal<Showcase | null>(null);
  protected readonly failed = signal(false);
  protected readonly saving = signal(0);
  protected readonly errors = signal<string[]>([]);
  protected readonly confirming = signal(false);
  protected readonly full = signal(false);
  protected readonly phone = signal(false);
  protected readonly dragging = signal<SectionId | null>(null);
  private readonly list = viewChild<ElementRef<HTMLOListElement>>('list');

  private readonly changes = new Subject<PageConfig>();

  protected readonly pageUrl = computed(() => {
    const slug = this.session.studio()?.slug;
    return slug ? studioUrl(slug, this.location) : null;
  });

  protected readonly unpublished = computed(
    () => JSON.stringify(this.draft()) !== JSON.stringify(this.state()?.published),
  );

  protected readonly warning = computed(() => {
    const colors = this.draft()?.colors;
    if (!colors) return null;
    if (contrast(colors.text, colors.background) < 4.5)
      return 'O texto está difícil de ler sobre o fundo. Escolha cores mais distantes.';
    if (contrast(colors.accent, colors.background) < 3)
      return 'O destaque some um pouco no fundo. Clareie ou escureça.';
    return null;
  });

  constructor() {
    // Um salvamento por vez, na ordem: o último que a pessoa fez é o que fica.
    this.changes
      .pipe(
        concatMap((config) =>
          this.api.savePage(config).pipe(
            tap((state) => this.state.set(state)),
            catchError((error: HttpErrorResponse) => {
              this.errors.set(messages(error, 'Não salvou. Confira a internet e tente de novo.'));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => this.saving.update((n) => n - 1));
    this.load();
  }

  protected load() {
    this.failed.set(false);
    const failed = () => this.failed.set(true);
    this.api.page().subscribe({
      next: (state) => {
        this.state.set(state);
        this.draft.set(state.draft);
      },
      error: failed,
    });
    this.api.showcase().subscribe({ next: (s) => this.showcase.set(s), error: failed });
    const slug = this.session.studio()?.slug;
    if (slug) this.publicApi.studio(slug).subscribe({ next: (s) => this.studio.set(s), error: failed });
  }

  protected change(part: Partial<PageConfig>) {
    this.draft.update((draft) => ({ ...draft!, ...part }));
    this.save();
  }

  protected save() {
    this.errors.set([]);
    this.saving.update((n) => n + 1);
    this.changes.next(this.draft()!);
  }

  protected toggle(id: SectionId) {
    this.change({
      sections: this.draft()!.sections.map((s) =>
        s.id === id ? { ...s, visible: !s.visible } : s,
      ),
    });
  }

  /** A alça segue o dedo ou o mouse; a ordem só é salva quando solta. */
  protected grab(event: PointerEvent, id: SectionId) {
    if (event.button > 0) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).focus();
    const before = this.order();
    this.dragging.set(id);
    const move = (moving: PointerEvent) => {
      const rows = Array.from(this.list()?.nativeElement.children ?? []);
      const others = rows.filter((_, i) => this.draft()!.sections[i].id !== id);
      const to = others.filter((row) => {
        const { top, height } = row.getBoundingClientRect();
        return moving.clientY > top + height / 2;
      }).length;
      this.place(id, to);
    };
    const drop = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', drop);
      removeEventListener('pointercancel', drop);
      this.dragging.set(null);
      if (this.order() !== before) this.save();
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
  }

  protected step(event: Event, id: SectionId, by: -1 | 1) {
    event.preventDefault();
    const before = this.order();
    this.place(id, this.draft()!.sections.findIndex((s) => s.id === id) + by);
    if (this.order() === before) return;
    this.save();
    // A linha pode trocar de lugar no documento; o foco continua nela.
    const handle = event.target as HTMLElement;
    setTimeout(() => handle.focus());
  }

  private order() {
    return this.draft()!.sections.map((s) => s.id).join();
  }

  private place(id: SectionId, to: number) {
    const sections = [...this.draft()!.sections];
    const from = sections.findIndex((s) => s.id === id);
    if (to < 0 || to >= sections.length || to === from) return;
    const [moved] = sections.splice(from, 1);
    sections.splice(to, 0, moved);
    this.draft.update((draft) => ({ ...draft!, sections }));
  }

  protected color(id: 'background' | 'text' | 'accent', event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.change({ colors: { ...this.draft()!.colors, [id]: value } });
  }

  protected publish() {
    this.confirming.set(false);
    this.api.publishPage().subscribe({
      next: (state) => this.state.set(state),
      error: (error: HttpErrorResponse) =>
        this.errors.set(messages(error, 'Não foi possível publicar. Tente de novo.')),
    });
  }

  protected discard() {
    this.change(this.state()!.published);
  }
}
