import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order, Orders, longDate, shortDate } from '../../orders';
import { Session } from '../../session';
import { Loading } from '../../ui/loading';
import { State } from '../../ui/state';
import { Health, PanelApi, healthQuestions } from './panel-api';

/** A ficha de saúde vista pelo tatuador (quadro C6). Cada abertura fica registrada na API. */
@Component({
  selector: 'app-health-page',
  imports: [Loading, RouterLink, State],
  template: `
    <h1>Ficha de saúde</h1>
    @if (health(); as health) {
      <p>{{ order()?.clientName }} · enviada em {{ day(health.acceptedAt) }}</p>
      @if (warnings().length) {
        <p class="atencao">Atenção: {{ warnings().join(', ') }}</p>
      }
      <dl class="pares">
        @for (question of questions; track question.key) {
          <div>
            <dt>{{ question.label }}</dt>
            <dd>{{ health[question.key] ? 'Sim' : 'Não' }}</dd>
          </div>
        }
        <div>
          <dt>Observações</dt>
          <dd class="texto">{{ health.notes || 'Nenhuma' }}</dd>
        </div>
        <div>
          <dt>Termo</dt>
          <dd>Aceito em {{ short(health.acceptedAt) }}</dd>
        </div>
      </dl>
      <p class="apagado nota">Dado sensível: só você vê, e cada abertura fica registrada.</p>
    } @else if (missing()) {
      <app-state heading="Sem ficha" text="O cliente ainda não enviou a ficha de saúde." />
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Confira a internet e tente de novo." />
    } @else {
      <app-loading />
    }
    <a class="botao secundario cheio" [routerLink]="['/painel/orcamentos', id()]">Voltar</a>
  `,
  styles: `
    :host {
      display: block;
      max-width: 36rem;
    }
    h1,
    h1 + p {
      margin: 0;
    }
    .atencao {
      padding: 0.875rem 1.125rem;
      background: var(--superficie);
      border-left: 6px solid var(--sangue);
      font-weight: 700;
    }
    .texto {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .nota {
      font-size: 0.8125rem;
    }
    .botao {
      margin-top: 2rem;
    }
  `,
})
export class HealthPage {
  readonly id = input.required<string>();

  private readonly api = inject(PanelApi);
  private readonly orders = inject(Orders);
  private readonly session = inject(Session);

  protected readonly questions = healthQuestions;
  protected readonly short = shortDate;
  protected readonly order = signal<Order | null>(null);
  protected readonly health = signal<Health | null>(null);
  protected readonly missing = signal(false);
  protected readonly failed = signal(false);
  protected readonly warnings = computed(() => {
    const health = this.health();
    return health ? this.questions.filter((q) => health[q.key]).map((q) => q.warning) : [];
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  protected day(instant: string) {
    return longDate(instant).replace(/^1 /, '1º ');
  }

  private load(id: string) {
    const failed = (error: HttpErrorResponse) => {
      if (error.status === 401) this.session.expired();
      else if (error.status === 404) this.missing.set(true);
      else this.failed.set(true);
    };
    this.orders.receivedOne(id).subscribe({ next: (o) => this.order.set(o), error: failed });
    this.api.health(id).subscribe({ next: (h) => this.health.set(h), error: failed });
  }
}
