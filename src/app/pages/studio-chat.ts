import { Component, DestroyRef, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { bodyPartNames } from '../api';
import { Chat, ChatFailure, ChatTurn, OrderSummary } from '../chat';

/** Os mesmos limites da API. */
const maxQuestion = 500;
const maxTurns = 30;

/** Conversa com o assistente do estúdio. Fica só no navegador: recarregar a página apaga. */
@Component({
  selector: 'app-studio-chat',
  imports: [ReactiveFormsModule],
  template: `
    <h2>Tire dúvidas e conte sua ideia</h2>
    <p class="apagado">
      Quem responde é um assistente de IA, que pode errar. Não escreva nome, telefone, documento nem
      informação de saúde.
    </p>

    <div class="conversa" role="log" aria-label="Conversa com o assistente" #log>
      @for (turn of turns(); track $index) {
        <p class="fala" [class.minha]="turn.role === 'user'">
          <span class="so-leitor">{{ turn.role === 'user' ? 'Você:' : 'Assistente:' }}</span>
          {{ turn.content }}
        </p>
      }
      @if (waiting()) {
        <p class="fala apagado">Escrevendo…</p>
      }
    </div>

    @if (summary(); as summary) {
      <div class="cartao destaque" role="status">
        <h3>Resumo da sua ideia</h3>
        <p>{{ summary.idea }}</p>
        <p class="apagado">
          {{ names[summary.bodyPart] ?? summary.bodyPart }} · {{ summary.widthCm }} ×
          {{ summary.heightCm }} cm · {{ summary.color ? 'colorida' : 'preta' }}
          {{ summary.shading ? '· com sombreado' : '' }}
        </p>
      </div>
    }

    @if (error(); as error) {
      <p class="mensagem erro" role="alert">{{ error }}</p>
    }

    @if (full()) {
      <p class="apagado">A conversa chegou ao limite. Recarregue a página para começar outra.</p>
    } @else {
      <form (submit)="$event.preventDefault(); send()">
        <label
          >Sua mensagem
          <input [formControl]="question" [maxLength]="maxQuestion" autocomplete="off"
        /></label>
        <button class="secundario cheio" [disabled]="busy()">Enviar</button>
      </form>
    }
  `,
  styles: `
    .conversa {
      max-height: 24rem;
      overflow-y: auto;
    }

    .fala {
      margin: 0 2rem 0.75rem 0;
      padding: 0.625rem 0.875rem;
      background: var(--superficie);
      border: 1px solid var(--linha);
      white-space: pre-line;
      overflow-wrap: anywhere;
    }

    .fala.minha {
      margin: 0 0 0.75rem 2rem;
      background: transparent;
      border-color: var(--borda-campo);
    }

    h3 {
      margin: 0 0 0.5rem;
      font-size: 1rem;
    }
  `,
})
export class StudioChat {
  readonly slug = input.required<string>();

  private readonly chat = inject(Chat);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly abort = new AbortController();

  protected readonly names = bodyPartNames;
  protected readonly maxQuestion = maxQuestion;
  protected readonly question = new FormControl('', { nonNullable: true });
  protected readonly turns = signal<ChatTurn[]>([]);
  protected readonly summary = signal<OrderSummary | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly waiting = signal(false);
  protected readonly full = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.abort.abort());
  }

  async send() {
    const content = this.question.value.trim();
    if (this.busy() || !content) return;

    const history: ChatTurn[] = [...this.turns(), { role: 'user', content }];
    this.busy.set(true);
    this.waiting.set(true);
    this.error.set('');
    this.turns.set(history);
    this.question.setValue('');

    let answer = '';
    let failure = '';
    let summarized = false;
    try {
      for await (const event of this.chat.ask(this.slug(), history, this.abort.signal)) {
        if (event.type === 'text') {
          answer += event.text;
          this.waiting.set(false);
          this.turns.set([...history, { role: 'assistant', content: answer }]);
          this.scroll();
        } else if (event.type === 'summary') {
          summarized = true;
          this.summary.set(event.summary);
        } else if (event.type === 'error') {
          failure = event.text ?? '';
        }
      }
    } catch (error) {
      failure =
        error instanceof ChatFailure && error.status === 429
          ? 'Muitas mensagens em pouco tempo. Espere um minuto.'
          : 'O assistente não respondeu agora. Você ainda pode usar o formulário da página.';
    }

    this.busy.set(false);
    this.waiting.set(false);
    this.error.set(failure);
    if (!answer && !summarized) {
      // Sem resposta, a mensagem volta para o campo, para mandar de novo.
      this.turns.set(history.slice(0, -1));
      this.question.setValue(content);
      return;
    }
    // Resumo sem texto também vira uma fala: o histórico precisa alternar.
    if (!answer) {
      this.turns.set([...history, { role: 'assistant', content: 'Montei o resumo abaixo.' }]);
    }
    this.full.set(this.turns().length + 1 > maxTurns);
  }

  private scroll() {
    const element = this.log()?.nativeElement;
    if (element) queueMicrotask(() => (element.scrollTop = element.scrollHeight));
  }
}
