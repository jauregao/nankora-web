import { Component, DestroyRef, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Api, bodyPartNames } from '../api';
import { Chat, ChatFailure, ChatTurn, OrderSummary } from '../chat';
import { loadTurnstile } from '../turnstile';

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
      @if (saved()) {
        O tatuador pode ler a conversa por 30 dias.
      }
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
      <div #captcha></div>
      <form (submit)="$event.preventDefault(); send()">
        <label
          >Sua mensagem
          <input
            [formControl]="question"
            [maxLength]="maxQuestion"
            autocomplete="off"
            (focus)="prepare()"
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
  /** Falso no teste do próprio tatuador: a conversa não é guardada. */
  readonly saved = input(true);
  private readonly conversationId = crypto.randomUUID();

  private readonly chat = inject(Chat);
  private readonly api = inject(Api);
  private readonly captcha = viewChild<ElementRef<HTMLElement>>('captcha');
  private captchaId?: string;
  private captchaToken?: string;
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

  private prepared = false;

  /** Só quem vai escrever pede a configuração: a página não faz uma requisição a mais. */
  prepare() {
    if (this.prepared) return;
    this.prepared = true;
    // Sem a configuração, o chat segue: se o CAPTCHA estiver ligado, a API recusa e avisa.
    this.api.chatSettings(this.slug()).subscribe({
      next: (settings) => settings?.captchaSiteKey && this.showCaptcha(settings.captchaSiteKey),
      error: () => {},
    });
  }

  private async showCaptcha(siteKey: string) {
    try {
      const turnstile = await loadTurnstile();
      const element = this.captcha()?.nativeElement;
      if (!element) return;
      this.captchaId = turnstile.render(element, {
        sitekey: siteKey,
        theme: 'dark',
        language: 'pt-br',
        callback: (token: string) => (this.captchaToken = token),
        'expired-callback': () => (this.captchaToken = undefined),
      });
    } catch {
      this.error.set('Não foi possível carregar a verificação. Use o formulário da página.');
    }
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
      for await (const event of this.chat.ask(
        this.slug(),
        history,
        this.abort.signal,
        this.saved() ? this.conversationId : undefined,
        this.captchaToken,
      )) {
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
      const status = error instanceof ChatFailure ? error.status : 0;
      failure =
        status === 429
          ? 'Muitas mensagens em pouco tempo. Espere um minuto.'
          : status === 403
            ? 'Confirme que você não é um robô e envie de novo.'
            : 'O assistente não respondeu agora. Você ainda pode usar o formulário da página.';
    }

    // Cada token do Turnstile vale um envio.
    if (this.captchaId) {
      this.captchaToken = undefined;
      window.turnstile?.reset(this.captchaId);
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
