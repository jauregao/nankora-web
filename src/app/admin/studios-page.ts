import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';
import { AdminApi, StudioItem, StudioList, StudioStatus, statusNames } from './admin-api';
import { Failed } from './failed';
import { loader } from './load';

const chips: [StudioStatus, string][] = [
  ['online', 'No ar'],
  ['draft', 'Em preparação'],
  ['suspended', 'Suspensos'],
  ['revoked', 'Sem convite'],
];

/** Tatuadores: busca e filtro (quadro F3). */
@Component({
  selector: 'app-studios-page',
  imports: [DatePipe, Failed, Loading, RouterLink, State],
  template: `
    <h1>Tatuadores</h1>
    <form role="search" (submit)="search($event, term.value)">
      <label class="busca">
        <span class="so-leitor">Buscar por estúdio, nome, e-mail ou endereço</span>
        <input #term type="search" [value]="query()" placeholder="Buscar por estúdio, nome, e-mail ou endereço" maxlength="100" />
      </label>
    </form>

    @if (view.data(); as list) {
      <div class="filtros" role="group" aria-label="Situação">
        <button type="button" [attr.aria-pressed]="status() === ''" (click)="filter('')">Todos {{ all() }}</button>
        @for (chip of chips; track chip[0]) {
          <button type="button" [attr.aria-pressed]="status() === chip[0]" (click)="filter(chip[0])">
            {{ chip[1] }} {{ list.counts[chip[0]] }}
          </button>
        }
      </div>

      @if (list.items.length) {
        <table class="cartoes-estudio">
          <thead>
            <tr><th>Estúdio</th><th>Tatuador</th><th>Endereço</th><th>Situação</th><th>Desde quando</th></tr>
          </thead>
          <tbody>
            @for (studio of list.items; track studio.id) {
              <tr>
                <td class="nome"><a [routerLink]="['/admin/tatuadores', studio.id]"><b>{{ studio.name }}</b></a></td>
                <td class="quem">{{ studio.owner ?? '—' }}</td>
                <td class="endereco">{{ studio.slug }}.{{ host }}</td>
                <td class="sit"><span class="situacao" [class]="studio.status">{{ names[studio.status] }}</span></td>
                <td class="quando">
                  {{ studio.since ? (studio.status === 'online' ? 'publicado em ' : 'desde ') + (studio.since | date: 'dd/MM') : '—' }}
                </td>
              </tr>
            }
          </tbody>
        </table>
        <p class="rodape">
          <span>{{ list.items.length }} de {{ list.total }}</span>
          @if (list.hasNext) {
            <button type="button" class="secundario" (click)="more()">Carregar mais</button>
          }
        </p>
      } @else if (query()) {
        <app-state heading="Ninguém com esse nome" [text]="'Nada para &quot;' + query() + '&quot;. Confira a grafia ou limpe o filtro.'">
          <button type="button" class="secundario" (click)="clear()">Limpar filtro</button>
        </app-state>
      } @else {
        <app-state heading="Nenhum estúdio aqui" text="Nenhum estúdio nesta situação." />
      }
      <p class="sub">Você vê a conta e o estúdio. Pedidos, clientes e conversas não aparecem aqui.</p>
    } @else if (view.failed()) {
      <app-admin-failed (retry)="load(1)" />
    } @else {
      <app-loading />
    }
  `,
  styleUrl: './studios-page.scss',
})
export class StudiosPage {
  private readonly api = inject(AdminApi);
  protected readonly view = loader<StudioList>();

  protected readonly chips = chips;
  protected readonly names = statusNames;
  protected readonly host = location.host;
  protected readonly status = signal('');
  protected readonly query = signal('');
  protected readonly all = computed(() =>
    Object.values(this.view.data()?.counts ?? {}).reduce((sum, count) => sum + count, 0),
  );

  constructor() {
    this.load(1);
  }

  protected filter(status: string) {
    this.status.set(status);
    this.load(1);
  }

  protected search(event: Event, term: string) {
    event.preventDefault();
    this.query.set(term.trim());
    this.load(1);
  }

  protected clear() {
    this.query.set('');
    this.filter('');
  }

  protected more() {
    this.load((this.view.data()?.page ?? 1) + 1);
  }

  protected load(page: number) {
    const shown: StudioItem[] = page > 1 ? (this.view.data()?.items ?? []) : [];
    this.view.load(this.api.studios(this.status(), this.query(), page), (list) => ({
      ...list,
      items: [...shown, ...list.items],
    }));
  }
}
