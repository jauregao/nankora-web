import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';
import { AdminApi, Overview, StudioStatus, statusNames } from './admin-api';
import { Failed } from './failed';
import { loader } from './load';

/** Visão geral (quadro F2). Os números de assinatura ficam zerados até a cobrança ser ligada (MVP 2). */
@Component({
  selector: 'app-overview-page',
  imports: [DatePipe, Failed, Loading, RouterLink, State],
  template: `
    <h1>Visão geral</h1>
    @if (view.data(); as data) {
      <p class="sub">
        {{ data.at | date: "EEEE, d 'de' MMMM 'de' y" }} · atualizado às
        {{ data.at | date: 'HH:mm' }}
      </p>

      @if (total() === 0) {
        <app-state
          heading="Nenhum estúdio ainda"
          text="Os números aparecem quando o primeiro estúdio for criado."
        />
      } @else {
        <div class="blocos">
          @for (tile of tiles; track tile[0]) {
            <div class="caixa-adm">
              <span class="sub">{{ tile[0] }}</span>
              <span class="numero-grande">{{ tile[1] }}</span>
              <span class="sub">{{ tile[2] }}</span>
            </div>
          }
        </div>
        <p class="sub">A cobrança ainda não está ligada: os números de assinatura ficam zerados.</p>

        @if (data.pilotPending || waiting().length) {
          <section>
            <h2>Precisa de você</h2>
            @for (queue of waiting(); track queue.name) {
              <div class="aviso">
                <b
                  >Fila morta do {{ queue.name }} com {{ queue.messages }}
                  {{ queue.messages === 1 ? 'mensagem' : 'mensagens' }}</b
                >
                <a routerLink="/admin/sistema">Ver sistema</a>
              </div>
            }
            @if (data.pilotPending) {
              <div class="aviso">
                <b
                  >{{ data.pilotPending }} {{ data.pilotPending === 1 ? 'pedido' : 'pedidos' }} de
                  acesso ao piloto</b
                >
                <a routerLink="/admin/piloto">Ver piloto</a>
              </div>
            }
          </section>
        }

        <div class="dupla">
          <section class="caixa-adm">
            <h2>Receita mensal</h2>
            <p class="apagado">Nenhuma receita: a cobrança ainda não está ligada.</p>
          </section>
          <section class="caixa-adm">
            <h2>Situação dos {{ total() }} estúdios</h2>
            @for (row of rows(); track row.status) {
              <div class="barra-linha">
                <span>{{ row.name }}</span>
                <div><i [style.width.%]="row.share"></i></div>
                <b>{{ row.count }}</b>
              </div>
            }
          </section>
        </div>
      }
    } @else if (view.failed()) {
      <app-admin-failed (retry)="load()" />
    } @else {
      <app-loading />
    }
  `,
})
export class OverviewPage {
  private readonly api = inject(AdminApi);
  protected readonly view = loader<Overview>();

  protected readonly tiles = [
    ['Receita mensal', 'R$ 0', 'sem cobrança ligada'],
    ['Ativos', '0', 'assinaturas em dia'],
    ['Em teste', '0', 'testes em andamento'],
    ['Atrasados', '0', 'na tolerância'],
    ['Conversão do teste', '—', 'sem testes encerrados'],
    ['Cancelamentos', '0', 'no mês'],
  ];
  protected readonly waiting = computed(
    () => this.view.data()?.deadLetters.filter((queue) => queue.messages) ?? [],
  );
  protected readonly rows = computed(() => {
    const studios = this.view.data()?.studios;
    if (!studios) return [];
    const most = Math.max(1, ...Object.values(studios));
    return (Object.keys(statusNames) as StudioStatus[]).map((status) => ({
      status,
      name: statusNames[status],
      count: studios[status],
      share: (studios[status] / most) * 100,
    }));
  });
  protected readonly total = computed(() => this.rows().reduce((sum, row) => sum + row.count, 0));

  constructor() {
    this.load();
  }

  protected load() {
    this.view.load(this.api.overview());
  }
}
