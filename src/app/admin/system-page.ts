import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { Loading } from '../ui/loading';
import { AdminApi, SystemStatus } from './admin-api';
import { Failed } from './failed';
import { loader } from './load';

const reasons = [
  ['Smtp', 'o servidor de e-mail recusou'],
  ['ParseException', 'endereço de e-mail inválido'],
  ['SocketException', 'sem conexão'],
  ['HttpRequest', 'um serviço não respondeu'],
  ['Timeout', 'demorou demais'],
  ['Npgsql', 'o banco recusou'],
  ['DbUpdate', 'o banco recusou'],
] as const;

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
            <div>
              <b>{{ queue.name }}</b>
              <span class="sub">
                @if (queue.messages === null) {
                  Não respondeu
                } @else if (queue.messages === 0) {
                  Vazia
                } @else {
                  {{ queue.messages }} {{ queue.messages === 1 ? 'mensagem' : 'mensagens' }}
                  @if (queue.oldest) {
                    · a mais antiga de {{ queue.oldest | date: 'dd/MM HH:mm' }}
                  }
                  @if (queue.reason) {
                    · {{ reason(queue.reason) }}
                  }
                }
              </span>
            </div>
            @if (queue.messages) {
              <button
                type="button"
                class="secundario"
                [disabled]="busy() !== null"
                [attr.aria-label]="'Reprocessar a fila do ' + queue.name"
                (click)="replay(queue.name)"
              >
                {{ busy() === queue.name ? 'Reprocessando…' : 'Reprocessar' }}
              </button>
            }
          </div>
        }
        <p class="sub" role="status">{{ notice() }}</p>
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
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 0;
      border-bottom: 1px solid var(--linha);
    }
    .fila > div {
      display: flex;
      flex-direction: column;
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

  /** A fila sendo reprocessada agora. */
  protected readonly busy = signal<string | null>(null);
  protected readonly notice = signal('');

  constructor() {
    this.load();
  }

  /** O Wolverine guarda o tipo do erro; a mensagem dele pode ter e-mail de cliente e não vem. */
  protected reason(type: string) {
    const known = reasons.find(([part]) => type.includes(part));
    return known?.[1] ?? type.slice(type.lastIndexOf('.') + 1);
  }

  protected replay(queue: string) {
    this.busy.set(queue);
    this.notice.set('');
    this.api.replay(queue).subscribe({
      next: ({ messages }) => {
        this.busy.set(null);
        this.notice.set(
          messages === 1
            ? `1 mensagem do ${queue} voltou para a fila.`
            : `${messages} mensagens do ${queue} voltaram para a fila.`,
        );
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(null);
        if (!this.api.expired(error))
          this.notice.set(`Não deu para reprocessar a fila do ${queue}. Tente de novo.`);
      },
    });
  }

  protected load() {
    this.view.load(this.api.system());
  }
}
