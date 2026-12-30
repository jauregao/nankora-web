import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DOCUMENT, inject, signal } from '@angular/core';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';
import { AdminApi, AuditEntry, AuditFilter, actionNames } from './admin-api';
import { Failed } from './failed';
import { loader } from './load';

interface Page {
  items: AuditEntry[];
  page: number;
  hasNext: boolean;
}

/** Auditoria (quadro F10): só leitura. */
@Component({
  selector: 'app-audit-page',
  imports: [DatePipe, Failed, Loading, State],
  template: `
    <h1>Auditoria</h1>
    <div class="filtros">
      <select aria-label="Período" (change)="change({ days: +$any($event.target).value })">
        <option value="30">Últimos 30 dias</option>
        <option value="90">Últimos 90 dias</option>
        <option value="365">Último ano</option>
      </select>
      <select aria-label="Ação" (change)="change({ action: $any($event.target).value })">
        <option value="">Qualquer ação</option>
        @for (action of options; track action[0]) {
          <option [value]="action[0]">{{ action[1] }}</option>
        }
      </select>
      <select aria-label="Estúdio" (change)="change({ studio: $any($event.target).value })">
        <option value="">Qualquer estúdio</option>
        @for (studio of studios(); track studio.id) {
          <option [value]="studio.id">{{ studio.name }}</option>
        }
      </select>
      <button type="button" [disabled]="exporting()" (click)="export()">Exportar CSV</button>
    </div>
    @if (exportFailed()) {
      <p class="mensagem erro" role="alert">O CSV não saiu. Gere de novo.</p>
    }

    @if (view.data(); as page) {
      @if (page.items.length) {
        <table class="cartoes compacta">
          <thead>
            <tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Sobre</th><th>Por quê</th></tr>
          </thead>
          <tbody>
            @for (entry of page.items; track $index) {
              <tr>
                <td>{{ entry.at | date: 'dd/MM HH:mm' }}</td>
                <td>{{ entry.byYou ? 'Você' : 'Outra conta' }}</td>
                <td><b>{{ names[entry.action] ?? entry.action }}</b></td>
                <td>{{ entry.subject }}</td>
                <td [class.sem-motivo]="!entry.reason">{{ entry.reason ?? '—' }}</td>
              </tr>
            }
          </tbody>
        </table>
        @if (page.hasNext) {
          <button type="button" class="secundario mais" (click)="load(page.page + 1)">Carregar mais</button>
        }
      } @else {
        <app-state heading="Nada no período" text="Nenhuma ação com esses filtros." />
      }
      <p class="sub">Só acrescenta: nenhum registro pode ser editado ou apagado.</p>
    } @else if (view.failed()) {
      <app-admin-failed (retry)="load(1)" />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .mais {
      margin: 1rem 0;
    }
    /* No celular: quando e quem na mesma linha, depois o que, sobre quem e o motivo. */
    @media (max-width: 48rem) {
      table.cartoes.compacta tr {
        display: flex;
        flex-wrap: wrap;
        padding: 0.875rem 1rem;
      }

      table.cartoes.compacta td {
        width: 100%;
        padding: 0;
      }

      table.cartoes.compacta td:nth-child(-n + 2) {
        width: auto;
        color: var(--apagado);
        font-size: 0.8125rem;
      }

      table.cartoes.compacta td:nth-child(2)::before {
        content: '·';
        margin: 0 0.375rem;
      }

      table.cartoes.compacta td.sem-motivo {
        display: none;
      }

      table.cartoes.compacta td:last-child {
        color: var(--apagado);
        font-size: 0.8125rem;
      }
    }
  `,
})
export class AuditPage {
  private readonly api = inject(AdminApi);
  private readonly document = inject(DOCUMENT);
  protected readonly view = loader<Page>();

  protected readonly names = actionNames;
  protected readonly options = Object.entries(actionNames).filter(([key]) => key !== 'published');
  protected readonly studios = signal<{ id: string; name: string }[]>([]);
  protected readonly exporting = signal(false);
  protected readonly exportFailed = signal(false);
  private filter: AuditFilter = { days: 30, action: '', studio: '' };

  constructor() {
    this.load(1);
    // Sem a lista, só o filtro por estúdio fica vazio.
    this.api.studioNames().subscribe({ next: (names) => this.studios.set(names), error: () => {} });
  }

  protected change(part: Partial<AuditFilter>) {
    this.filter = { ...this.filter, ...part };
    this.load(1);
  }

  protected load(page: number) {
    const shown = page > 1 ? (this.view.data()?.items ?? []) : [];
    this.view.load(this.api.audit(this.filter, page), (result) => ({
      ...result,
      items: [...shown, ...result.items],
    }));
  }

  protected export() {
    this.exporting.set(true);
    this.exportFailed.set(false);
    this.api.auditCsv(this.filter).subscribe({
      next: (file) => {
        this.exporting.set(false);
        const link = this.document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = 'auditoria.csv';
        link.click();
        URL.revokeObjectURL(link.href);
      },
      error: (error: HttpErrorResponse) => {
        this.exporting.set(false);
        if (!this.api.expired(error)) this.exportFailed.set(true);
      },
    });
  }
}
