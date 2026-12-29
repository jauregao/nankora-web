import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Loading } from '../ui/loading';
import { AdminApi, SystemStatus } from './admin-api';
import { Failed } from './failed';
import { loader } from './load';

/** Sistema (quadro F9): serviços, filas mortas e consumo do assistente. */
@Component({
  selector: 'app-system-page',
  imports: [DatePipe, Failed, Loading],
  template: `
    <h1>Sistema</h1>
    @if (view.data(); as data) {
      <p class="sub">Atualizado às {{ data.at | date: 'HH:mm' }}</p>
      <ul class="servicos">
        @for (service of data.services; track service.name) {
          <li class="caixa-adm">
            <b>{{ service.name }}</b>
            @if (service.up === true) {
              <span class="bem">● no ar</span>
            } @else if (service.up === false) {
              <span class="mal">▲ não respondeu</span>
            } @else {
              <span class="apagado">sem verificação</span>
            }
          </li>
        }
      </ul>

      <section>
        <h2>Filas mortas</h2>
        @for (queue of data.deadLetters; track queue.name) {
          <div class="fila">
            <b>{{ queue.name }}</b>
            <span class="sub">
              {{ queue.messages === null ? 'Sem leitura por aqui' : queue.messages === 0 ? 'Vazia' : queue.messages + ' mensagens' }}
            </span>
          </div>
        }
      </section>

      <section>
        <h2>Consumo do assistente em {{ data.at | date: 'MMMM' }}</h2>
        @if (data.assistantUse === null) {
          <p class="apagado">O Assistant não respondeu: sem a contagem agora.</p>
        } @else {
          @for (row of use(); track $index) {
            <div class="barra-linha">
              <span>{{ row.studio }}</span>
              <div><i [style.width.%]="row.share"></i></div>
              <b>{{ row.messages }}</b>
            </div>
          } @empty {
            <p class="apagado">Nenhuma mensagem no mês.</p>
          }
          <p class="sub">Mensagens respondidas pelo assistente. O conteúdo das conversas não aparece.</p>
        }
      </section>
    } @else if (view.failed()) {
      <app-admin-failed (retry)="load()" />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .servicos {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 0.75rem;
      margin: 1.25rem 0;
      padding: 0;
      list-style: none;

      li {
        display: flex;
        flex-direction: column;
        padding: 0.875rem;
      }
    }
    .bem {
      color: #5fcba4;
    }
    .mal {
      color: var(--aviso);
    }
    .fila {
      display: flex;
      flex-direction: column;
      padding: 0.75rem 0;
      border-bottom: 1px solid var(--linha);
    }
    @media (max-width: 48rem) {
      .servicos {
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
      }
    }
  `,
})
export class SystemPage {
  private readonly api = inject(AdminApi);
  protected readonly view = loader<SystemStatus>();

  protected readonly use = computed(() => {
    const rows = this.view.data()?.assistantUse ?? [];
    const most = Math.max(1, ...rows.map((row) => row.messages));
    return rows.map((row) => ({ ...row, share: (row.messages / most) * 100 }));
  });

  constructor() {
    this.load();
  }

  protected load() {
    this.view.load(this.api.system());
  }
}
