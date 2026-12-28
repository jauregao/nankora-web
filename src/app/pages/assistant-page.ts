import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Api, bodyPartNames } from '../api';
import { SavedConversation } from '../chat';
import { Session } from '../session';
import { Loading } from '../ui/loading';
import { StudioChat } from './studio-chat';

/** O tatuador conversa com o próprio assistente e lê o que os clientes perguntaram. */
@Component({
  selector: 'app-assistant-page',
  imports: [DatePipe, Loading, StudioChat],
  template: `
    <h1>Assistente</h1>

    @if (session.studio(); as studio) {
      <section>
        <p class="apagado">Converse como se fosse um cliente. Estas mensagens não são guardadas.</p>
        <app-studio-chat [slug]="studio.slug" [saved]="false" />
      </section>
    }

    <section>
      <h2>Conversas dos clientes</h2>
      @if (failed()) {
        <p class="mensagem erro" role="alert">Não foi possível carregar as conversas.</p>
      } @else if (conversations() === null) {
        <app-loading />
      } @else if (conversations()!.length === 0) {
        <p class="apagado">Nenhuma conversa nos últimos 30 dias.</p>
      }
      @for (conversation of conversations(); track conversation.id) {
        <details class="cartao">
          <summary>
            {{ conversation.updatedAt | date: 'dd/MM HH:mm' }} ·
            {{ conversation.turns[0]?.content }}
          </summary>
          @if (conversation.summary; as summary) {
            <p>
              <b>Ideia:</b> {{ summary.idea }} · {{ names[summary.bodyPart] ?? summary.bodyPart }} ·
              {{ summary.widthCm }} × {{ summary.heightCm }} cm
            </p>
          }
          @for (turn of conversation.turns; track $index) {
            <p class="fala">
              <b>{{ turn.role === 'user' ? 'Cliente' : 'Assistente' }}:</b> {{ turn.content }}
            </p>
          }
        </details>
      }
    </section>
  `,
  styles: `
    summary {
      cursor: pointer;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .fala {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
})
export class AssistantPage {
  protected readonly session = inject(Session);
  private readonly api = inject(Api);

  protected readonly names = bodyPartNames;
  protected readonly conversations = signal<SavedConversation[] | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    this.api.conversations().subscribe({
      next: (conversations) => this.conversations.set(conversations),
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.session.expired();
        else this.failed.set(true);
      },
    });
  }
}
