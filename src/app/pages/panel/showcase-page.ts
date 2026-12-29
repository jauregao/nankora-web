import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, concatMap, finalize, from, toArray } from 'rxjs';
import { FlashStatus, Showcase, ShowcaseItem, flashStatuses } from '../../api';
import { messages } from '../../errors';
import { Loading } from '../../ui/loading';
import { Sheet } from '../../ui/sheet';
import { State } from '../../ui/state';
import { UploadBox } from '../../ui/upload-box';
import { PanelApi } from './panel-api';

const maxBytes = 5 * 1024 * 1024;

/** O limite é conferido antes de enviar, para a pessoa saber qual arquivo ficou de fora. */
export function tooBig(files: File[]): string[] {
  return files
    .filter((file) => file.size > maxBytes)
    .map(
      (file) => `${file.name} tem ${Math.ceil(file.size / 1024 / 1024)} MB. O limite é 5 MB.`,
    );
}

interface Draft {
  id: string | null;
  name: string;
  price: number | null;
  sizeCm: number | null;
  status: FlashStatus;
  photo: File | null;
}

/** Flashes e galeria (quadro D4). */
@Component({
  selector: 'app-showcase-page',
  imports: [CurrencyPipe, FormsModule, Loading, Sheet, State, UploadBox],
  templateUrl: './showcase-page.html',
  styleUrl: './showcase-page.scss',
})
export class ShowcasePage {
  private readonly api = inject(PanelApi);

  protected readonly statuses = flashStatuses;
  protected readonly statusList = Object.keys(flashStatuses) as FlashStatus[];
  protected readonly tab = signal<'flash' | 'gallery'>('flash');
  protected readonly showcase = signal<Showcase | null>(null);
  protected readonly failed = signal(false);
  protected readonly flash = signal<Draft | null>(null);
  protected readonly removing = signal<ShowcaseItem | null>(null);
  protected readonly sending = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected authorized = false;
  /** Muda a foto do flash sem o navegador mostrar a que ficou guardada. */
  protected readonly version = signal(0);

  constructor() {
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.api.showcase().subscribe({
      next: (showcase) => this.showcase.set(showcase),
      error: () => this.failed.set(true),
    });
  }

  protected photo(item: ShowcaseItem) {
    return `/v1/studio/showcase/${item.id}/photo?v=${this.version()}`;
  }

  protected show(tab: 'flash' | 'gallery') {
    this.tab.set(tab);
    this.errors.set([]);
  }

  protected edit(item?: ShowcaseItem) {
    this.errors.set([]);
    this.flash.set({
      id: item?.id ?? null,
      name: item?.name ?? '',
      price: item?.price ?? null,
      sizeCm: item?.sizeCm ?? null,
      status: item?.status ?? 'Disponivel',
      photo: null,
    });
  }

  protected pickFlash(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.errors.set(file ? tooBig([file]) : []);
    this.flash.update((flash) => flash && { ...flash, photo: this.errors().length ? null : file });
  }

  protected saveFlash() {
    const flash = this.flash()!;
    if (!flash.id && !flash.photo) {
      this.errors.set(['Escolha uma imagem.']);
      return;
    }
    const form = new FormData();
    form.set('kind', 'flash');
    form.set('name', flash.name);
    form.set('price', String(flash.price ?? ''));
    form.set('sizeCm', String(flash.sizeCm ?? ''));
    form.set('status', flash.status);
    if (flash.photo) form.set('photo', flash.photo);
    this.send(flash.id ? this.api.changeFlash(flash.id, form) : this.api.addShowcase(form), () =>
      this.flash.set(null),
    );
  }

  protected addPhotos(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    // O mesmo arquivo pode ser escolhido de novo depois de um erro.
    input.value = '';
    if (!files.length) return;
    if (!this.authorized) {
      this.errors.set(['Confirme que a pessoa tatuada autorizou o uso da foto.']);
      return;
    }
    const big = tooBig(files);
    if (big.length) {
      this.errors.set(big);
      return;
    }
    // Uma por vez: as que subiram ficam, mesmo que uma falhe no meio.
    this.send(
      from(files).pipe(
        concatMap((file) => {
          const form = new FormData();
          form.set('kind', 'gallery');
          form.set('authorized', 'true');
          form.set('photo', file);
          return this.api.addShowcase(form);
        }),
        toArray(),
      ),
      () => (this.authorized = false),
    );
  }

  protected remove() {
    const item = this.removing()!;
    this.removing.set(null);
    this.send(this.api.removeShowcase(item.id), () => this.flash.set(null));
  }

  private send(request: Observable<unknown>, done: () => void) {
    this.sending.set(true);
    this.errors.set([]);
    request
      .pipe(
        finalize(() => {
          this.sending.set(false);
          this.version.update((v) => v + 1);
          this.load();
        }),
      )
      .subscribe({
        complete: done,
        error: (error: HttpErrorResponse) =>
          this.errors.set(messages(error, 'Não foi possível salvar. Tente de novo.')),
      });
  }
}
