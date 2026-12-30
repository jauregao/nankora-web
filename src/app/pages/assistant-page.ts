import { DOCUMENT, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, bodyPartNames } from '../api';
import { SavedConversation } from '../chat';
import { Session } from '../session';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';
import { StudioChat } from './studio-chat';

/** O tatuador testa o próprio assistente e lê o que os clientes perguntaram (quadros D8 e D9). */
@Component({
  selector: 'app-assistant-page',
  imports: [DatePipe, Loading, RouterLink, State, StudioChat],
  template: `
    <h1>Assistente</h1>

    <div class="abas" role="tablist">
      @for (name of tabs; track name) {
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="tab() === name"
          (click)="tab.set(name)"
        >
          {{ name }}
        </button>
      }
    </div>

    <!-- Escondido, e não removido: trocar de aba não apaga o teste. -->
    <div class="teste" [hidden]="tab() !== 'Testar'">
      <div class="cartao">
        <p class="apagado">Conversa de teste. Não vira pedido e não é guardada.</p>
        @if (session.studio(); as studio) {
          <app-studio-chat
            [slug]="studio.slug"
            [studio]="studio.displayName"
            [preview]="true"
          />
        }
      </div>
      <div class="cartao fonte">
        <h2>De onde ele tira as respostas</h2>
        <p>Do que você preencheu: preços, políticas, cuidados e perguntas frequentes.</p>
        <p><a routerLink="/painel/configuracoes">Editar minhas informações</a></p>
      </div>
    </div>

    @if (tab() === 'Conversas') {
      @if (failed()) {
        <app-state
          kind="erro"
          heading="Não carregou"
          text="Confira a internet. As conversas estão guardadas."
        >
          <button type="button" (click)="load()">Tentar de novo</button>
        </app-state>
      } @else if (conversations() === null) {
        <app-loading />
      } @else if (conversations()!.length === 0) {
        <app-state
          heading="Ninguém conversou ainda"
          text="Quando alguém falar com o assistente na sua página, a conversa aparece aqui."
        >
          <button type="button" (click)="copyLink()">
            {{ copied() ? 'Link copiado' : 'Copiar link da página' }}
          </button>
        </app-state>
      } @else {
        <div class="conversas" [class.aberta]="open()">
          <div class="lista">
            @for (conversation of conversations(); track conversation.id) {
              <button
                type="button"
                class="item"
                [attr.aria-current]="current()?.id === conversation.id"
                (click)="selected.set(conversation.id); open.set(true)"
              >
                <b>Visitante</b>
                <span class="apagado">
                  {{ conversation.summary ? 'Montou o resumo' : 'Sem resumo' }} ·
                  {{ conversation.updatedAt | date: 'dd/MM HH:mm' }}
                </span>
              </button>
            }
            <p class="apagado">
              O cliente é avisado no chat de que você pode ler. As conversas são apagadas depois de
              30 dias.
            </p>
          </div>

          @if (current(); as conversation) {
            <article class="cartao">
              <button type="button" class="voltar" (click)="open.set(false)">‹ Conversas</button>
              <h2>Visitante</h2>
              <p class="apagado">{{ conversation.updatedAt | date: 'dd/MM, HH:mm' }}</p>
              @if (conversation.summary; as summary) {
                <p class="cartao resumo">
                  <b>{{ summary.idea }} · {{ names[summary.bodyPart] ?? summary.bodyPart }}</b>
                  <br />{{ summary.widthCm }} × {{ summary.heightCm }} cm ·
                  {{ summary.color ? 'colorida' : 'preta' }}
                  {{ summary.shading ? '· com sombra' : '' }}
                </p>
              }
              @for (turn of conversation.turns; track $index) {
                <p class="fala" [class.cliente]="turn.role === 'user'">
                  <span class="so-leitor">{{
                    turn.role === 'user' ? 'Cliente:' : 'Assistente:'
                  }}</span>
                  {{ turn.content }}
                </p>
              }
            </article>
          }
        </div>
      }
    }
  `,
  styles: `
    .abas {
      display: flex;
      gap: 1.5rem;
      border-bottom: 1px solid var(--linha);
      margin: 0 0 1.5rem;

      button {
        padding: 0;
        background: none;
        border: 0;
        border-bottom: 3px solid transparent;
        color: var(--apagado);
      }

      button[aria-selected='true'] {
        border-color: var(--sangue);
        color: var(--osso);
      }
    }

    .teste,
    .conversas {
      display: flex;
      flex-wrap: wrap;
      gap: 1.5rem;
      align-items: flex-start;

      > .cartao {
        margin: 0;
      }
    }

    .teste[hidden] {
      display: none;
    }

    .teste > .cartao {
      flex: 3 1 20rem;
      min-width: 0;
    }

    .teste > .fonte {
      flex: 1 1 14rem;
    }

    .lista {
      flex: 1 1 16rem;
      max-width: 20rem;
    }

    .item {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      width: 100%;
      padding: 0.875rem 1rem;
      background: none;
      border: 0;
      border-bottom: 1px solid var(--linha);
      border-left: 4px solid transparent;
      color: var(--osso);
      font-weight: 400;
      text-align: left;

      &[aria-current='true'] {
        background: var(--superficie);
        border-left-color: var(--sangue);
      }
    }

    article {
      flex: 3 1 20rem;
      min-width: 0;
    }

    .voltar {
      display: none;
      min-height: 0;
      padding: 0;
      margin-bottom: 0.75rem;
      background: none;
      border: 0;
      color: var(--apagado);
    }

    .fala {
      width: fit-content;
      max-width: 85%;
      margin: 0 0 0.625rem;
      padding: 0.625rem 0.875rem;
      background: #2a2624;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }

    .fala.cliente {
      margin-left: auto;
      background: var(--osso);
      color: var(--preto);
    }

    /* No celular a conversa aberta ocupa a tela, com o caminho de volta. */
    @media (max-width: 48rem) {
      .lista {
        max-width: none;
      }

      article,
      .conversas.aberta .lista {
        display: none;
      }

      .conversas.aberta article {
        display: block;
      }

      .voltar {
        display: inline-flex;
      }
    }
  `,
})
export class AssistantPage {
  protected readonly session = inject(Session);
  private readonly api = inject(Api);
  private readonly location = inject(DOCUMENT).location;

  protected readonly names = bodyPartNames;
  protected readonly tabs = ['Testar', 'Conversas'] as const;
  protected readonly tab = signal<'Testar' | 'Conversas'>('Testar');
  protected readonly conversations = signal<SavedConversation[] | null>(null);
  protected readonly failed = signal(false);
  protected readonly selected = signal<string | null>(null);
  /** Só importa no celular, onde a lista e a conversa não cabem juntas. */
  protected readonly open = signal(false);
  protected readonly copied = signal(false);
  protected readonly current = computed(
    () => this.conversations()?.find((c) => c.id === this.selected()) ?? this.conversations()?.[0],
  );

  constructor() {
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.conversations.set(null);
    this.api.conversations().subscribe({
      next: (conversations) => this.conversations.set(conversations),
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.session.expired();
        else this.failed.set(true);
      },
    });
  }

  protected copyLink() {
    const slug = this.session.studio()?.slug;
    if (!slug) return;
    navigator.clipboard
      ?.writeText(`${this.location.protocol}//${slug}.${this.location.host}/`)
      .then(() => this.copied.set(true));
  }
}
