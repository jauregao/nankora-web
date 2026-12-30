import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, bodyPartNames } from '../api';
import { Chat, ChatFailure, ChatTurn, OrderSummary } from '../chat';
import { Draft, Drafts } from '../draft';
import { maxPhotos, photoProblem } from '../orders';
import { loadTurnstile } from '../turnstile';
import { SignIn } from '../ui/sign-in';

/** Os mesmos limites da API. */
const maxQuestion = 500;
const maxTurns = 30;

/** O que impede a conversa de seguir; cada um tem um cartão no desenho (quadro E8). */
type Problem =
  'sem-resposta' | 'sessao' | 'muitas' | 'limite-do-dia' | 'robo' | 'sem-verificacao' | 'desligado';

/** O que volta à tela depois de entrar de novo, por até 24 horas. */
interface Kept {
  conversationId: string;
  turns: ChatTurn[];
  summary: OrderSummary | null;
  question: string;
  savedAt: number;
}

const keptFor = 24 * 60 * 60 * 1000;

/** Imagem anexada na conversa. Não vai para o assistente: segue com o pedido, pelo rascunho. */
interface Reference {
  file: File;
  url: string;
  /** Quantas falas havia quando ela entrou. */
  after: number;
}

/**
 * Conversa com o assistente do estúdio. Fica só na tela: sair apaga. Com `preview`, é o teste do próprio
 * tatuador, que não é guardado.
 */
@Component({
  selector: 'app-studio-chat',
  imports: [ReactiveFormsModule, RouterLink, SignIn],
  template: `
    <div class="conversa">
      <div class="falas" role="log" aria-label="Conversa com o assistente" #log>
        <p class="fala">
          @if (preview()) {
            Oi! Sou o assistente virtual do {{ studio() }}. O que você quer tatuar?
          } @else {
            Oi! O que você quer tatuar?
          }
        </p>
        @for (photo of photosAfter(0); track photo.url) {
          <img class="anexo" [src]="photo.url" [alt]="'Referência: ' + photo.file.name" />
        }
        @for (turn of turns(); track $index) {
          <p class="fala" [class.minha]="turn.role === 'user'">
            <span class="so-leitor">{{ turn.role === 'user' ? 'Você:' : 'Assistente:' }}</span>
            {{ turn.content }}
          </p>
          @for (photo of photosAfter($index + 1); track photo.url) {
            <img class="anexo" [src]="photo.url" [alt]="'Referência: ' + photo.file.name" />
          }
        }
        @if (waiting()) {
          <p class="fala apagado">Escrevendo…</p>
        }
      </div>

      @if (problem() === 'sem-resposta') {
        <div class="cartao aviso" role="alert">
          <b>O assistente não respondeu</b>
          <p>Sua mensagem continua no campo. Tente de novo ou siga pelo formulário.</p>
        </div>
      } @else if (problem() === 'sessao') {
        <div class="cartao aviso" role="alert">
          <b>Sua sessão acabou</b>
          <p>Entre de novo para continuar. A conversa fica guardada neste navegador.</p>
          <app-sign-in [returnUrl]="returnUrl()" />
        </div>
      } @else if (problem() === 'muitas') {
        <div class="cartao aviso" role="alert">
          <b>Muitas mensagens em pouco tempo</b>
          <p>Espere um minuto e envie de novo.</p>
        </div>
      } @else if (problem() === 'limite-do-dia') {
        <div class="cartao aviso" role="alert">
          <b>O assistente volta amanhã</b>
          <p>Ele já atendeu o limite de hoje. O pedido pelo formulário funciona normalmente.</p>
        </div>
      } @else if (problem() === 'desligado') {
        <div class="cartao aviso" role="alert">
          <b>O chat está desligado</b>
          <p>O pedido pelo formulário funciona normalmente.</p>
        </div>
      } @else if (problem() === 'robo') {
        <p class="mensagem erro" role="alert">Confirme que você não é um robô e envie de novo.</p>
      } @else if (problem() === 'sem-verificacao') {
        <div class="cartao aviso" role="alert">
          <b>A verificação não carregou</b>
          <p>Sem ela o chat não envia. Recarregue a página ou siga pelo formulário.</p>
        </div>
      } @else if (full()) {
        <div class="cartao aviso" role="alert">
          <b>A conversa chegou ao limite</b>
          <p>Comece outra ou mande sua ideia pelo formulário.</p>
        </div>
      }

      @if (photoError()) {
        <p class="mensagem erro" role="alert">{{ photoError() }}</p>
      }

      <div #captcha></div>

      @if (!closed()) {
        <form (submit)="$event.preventDefault(); send()">
          @if (!preview()) {
            <label class="anexar" title="Anexar imagem de referência">
              <span aria-hidden="true">+</span>
              <input
                class="so-leitor"
                type="file"
                accept="image/jpeg,image/png"
                multiple
                aria-label="Anexar imagem de referência"
                (change)="attach($event)"
              />
            </label>
          }
          <label class="so-leitor" for="mensagem">Sua mensagem</label>
          <input
            id="mensagem"
            [formControl]="question"
            [maxLength]="maxQuestion"
            [placeholder]="preview() ? 'Escreva como se fosse um cliente' : 'Escreva aqui'"
            autocomplete="off"
            (focus)="prepare()"
          />
          <button [disabled]="busy() || paused()">Enviar</button>
        </form>
      }

      @if (preview()) {
        @if (turns().length) {
          <button type="button" class="secundario" (click)="restart()">Começar de novo</button>
        }
      } @else if (closed() || problem() === 'sem-resposta') {
        <a class="botao cheio" [routerLink]="['/pedir', slug()]">Preencher o formulário</a>
        @if (problem() === 'sem-verificacao') {
          <button type="button" class="secundario cheio" (click)="reload()">
            Recarregar a página
          </button>
        } @else if (full()) {
          <button type="button" class="secundario cheio" (click)="restart()">
            Começar outra conversa
          </button>
        }
      } @else {
        <p><a [routerLink]="['/pedir', slug()]">Prefiro preencher um formulário</a></p>
      }
    </div>

    @if (summary(); as summary) {
      <div class="cartao pedido" role="status">
        <h2>Seu pedido</h2>
        <dl>
          <dt>Ideia</dt>
          <dd>{{ summary.idea }}</dd>
          <dt>Local</dt>
          <dd>{{ names[summary.bodyPart] ?? summary.bodyPart }}</dd>
          <dt>Tamanho</dt>
          <dd>{{ summary.widthCm }} × {{ summary.heightCm }} cm</dd>
          <dt>Cor</dt>
          <dd>{{ summary.color ? 'Colorida' : 'Preto' }}</dd>
          <dt>Sombra</dt>
          <dd>{{ summary.shading ? 'Sim' : 'Não' }}</dd>
          @if (photos().length) {
            <dt>Referências</dt>
            <dd>{{ photos().length }} {{ photos().length === 1 ? 'imagem' : 'imagens' }}</dd>
          }
        </dl>
        @if (!preview()) {
          <button type="button" class="cheio" (click)="proceed(summary)">Continuar</button>
          <button type="button" class="secundario cheio" (click)="correct()">Corrigir</button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 2.5rem;
      align-items: flex-start;
    }

    .conversa {
      flex: 3 1 20rem;
      min-width: 0;
    }

    .pedido {
      flex: 2 1 16rem;
      margin: 0;
    }

    .falas {
      max-height: 28rem;
      overflow-y: auto;
    }

    .fala {
      width: fit-content;
      max-width: 80%;
      margin: 0 0 0.625rem;
      padding: 0.625rem 0.875rem;
      background: var(--superficie);
      white-space: pre-line;
      overflow-wrap: anywhere;
    }

    .fala.minha {
      margin-left: auto;
      background: var(--osso);
      color: var(--preto);
    }

    .aviso {
      border-left: 6px solid var(--sangue);

      p {
        margin: 0;
      }
    }

    .anexo {
      display: block;
      width: 9rem;
      height: 9rem;
      object-fit: cover;
      margin: 0 0 0.625rem auto;
    }

    .anexar {
      display: grid;
      place-items: center;
      flex: none;
      width: 3rem;
      margin: 0;
      border: 1px solid var(--borda-campo, var(--linha));
      cursor: pointer;

      &:focus-within {
        outline: 2px solid var(--osso);
        outline-offset: 2px;
      }
    }

    form {
      display: flex;
      gap: 0.5rem;
      margin: 1rem 0;

      input {
        margin: 0;
        min-width: 0;
      }
    }

    .botao.cheio,
    button.cheio {
      margin-top: 0.75rem;
    }

    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      margin: 0;

      dt,
      dd {
        margin: 0;
        padding: 0.625rem 0;
        border-bottom: 1px solid var(--linha);
      }

      dt {
        color: var(--apagado);
      }

      dd {
        padding-left: 1rem;
        text-align: right;
        font-weight: 700;
        overflow-wrap: anywhere;
      }
    }
  `,
})
export class StudioChat implements OnInit {
  readonly slug = input.required<string>();
  readonly preview = input(false);
  /** Nome do estúdio, para a saudação do teste. */
  readonly studio = input('');

  private readonly chat = inject(Chat);
  private readonly api = inject(Api);
  private readonly drafts = inject(Drafts);
  private readonly router = inject(Router);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly captcha = viewChild<ElementRef<HTMLElement>>('captcha');
  private captchaId?: string;
  private captchaToken?: string;
  private conversationId: string = crypto.randomUUID();
  private abort = new AbortController();
  private pause?: ReturnType<typeof setTimeout>;
  private prepared = false;

  protected readonly names = bodyPartNames;
  protected readonly maxQuestion = maxQuestion;
  protected readonly question = new FormControl('', { nonNullable: true });
  protected readonly turns = signal<ChatTurn[]>([]);
  protected readonly summary = signal<OrderSummary | null>(null);
  protected readonly problem = signal<Problem | null>(null);
  protected readonly busy = signal(false);
  protected readonly waiting = signal(false);
  protected readonly paused = signal(false);
  protected readonly full = signal(false);
  protected readonly photos = signal<Reference[]>([]);
  protected readonly photoError = signal('');

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.abort.abort();
      clearTimeout(this.pause);
      this.photos().forEach((photo) => URL.revokeObjectURL?.(photo.url));
    });
  }

  ngOnInit() {
    if (this.preview()) return;
    const kept = this.takeKept();
    if (kept) {
      this.conversationId = kept.conversationId;
      this.turns.set(kept.turns);
      this.summary.set(kept.summary);
      this.question.setValue(kept.question);
    }
    void this.restorePhotos();
  }

  /** As que já estão no pedido guardado voltam à conversa. */
  private async restorePhotos() {
    const draft = await this.drafts.load(this.slug());
    if (!draft?.photos.length || this.photos().length) return;
    this.photos.set(draft.photos.map((file) => this.reference(file)));
  }

  private reference(file: File): Reference {
    return { file, url: URL.createObjectURL?.(file) ?? '', after: this.turns().length };
  }

  /** Uma mensagem que voltou para o campo não leva a imagem junto. */
  protected photosAfter(count: number) {
    const last = this.turns().length;
    return this.photos().filter((photo) => Math.min(photo.after, last) === count);
  }

  protected async attach(event: Event) {
    const field = event.target as HTMLInputElement;
    const chosen = Array.from(field.files ?? []);
    field.value = '';
    const problems = chosen.map(photoProblem).filter((problem) => problem !== null);
    const good = chosen.filter((file) => !photoProblem(file));
    const room = maxPhotos - this.photos().length;
    if (good.length > room) problems.push(`São até ${maxPhotos} fotos.`);
    this.photoError.set(problems.join(' '));
    if (!good.length || room <= 0) return;
    this.photos.update((photos) => [
      ...photos,
      ...good.slice(0, room).map((file) => this.reference(file)),
    ]);
    this.scroll();
    await this.keepOrder();
  }

  /** Escreve no pedido guardado o que a conversa já sabe, sem apagar o que o formulário tinha. */
  private async keepOrder(summary?: OrderSummary) {
    const draft = await this.drafts.load(this.slug());
    const data: Draft['data'] = draft?.data ?? {
      clientName: '',
      socialName: '',
      phone: '',
      birthDate: '',
      idea: '',
      bodyPart: '',
      widthCm: null,
      heightCm: null,
      color: false,
      shading: false,
      privacy: false,
    };
    await this.drafts.save(this.slug(), {
      photos: this.photos().length ? this.photos().map((photo) => photo.file) : (draft?.photos ?? []),
      data: summary
        ? {
            ...data,
            idea: summary.idea,
            bodyPart: summary.bodyPart,
            widthCm: summary.widthCm,
            heightCm: summary.heightCm,
            color: summary.color,
            shading: summary.shading,
          }
        : data,
    });
  }

  protected returnUrl() {
    return this.preview() ? '/painel/assistente' : `/pedir/${this.slug()}/chat`;
  }

  private keptKey() {
    return `nankora.conversa.${this.slug()}`;
  }

  /** `localStorage`, e não `sessionStorage`: o link de confirmação do cadastro abre em outra aba. */
  private keep(question: string) {
    const kept: Kept = {
      conversationId: this.conversationId,
      turns: this.turns(),
      summary: this.summary(),
      question,
      savedAt: Date.now(),
    };
    try {
      localStorage.setItem(this.keptKey(), JSON.stringify(kept));
    } catch {
      // Sem armazenamento, o login segue e só a conversa se perde.
    }
  }

  private takeKept(): Kept | null {
    try {
      const kept = JSON.parse(localStorage.getItem(this.keptKey()) ?? 'null') as Kept | null;
      localStorage.removeItem(this.keptKey());
      return kept && Date.now() - kept.savedAt < keptFor ? kept : null;
    } catch {
      return null;
    }
  }

  /** Sem campo para escrever: só resta o formulário ou recomeçar. */
  protected closed() {
    const problem = this.problem();
    return (
      this.full() ||
      problem === 'limite-do-dia' ||
      problem === 'sem-verificacao' ||
      problem === 'desligado'
    );
  }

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
      this.problem.set('sem-verificacao');
    }
  }

  async send() {
    const content = this.question.value.trim();
    if (this.busy() || this.paused() || this.closed() || !content) return;

    const history: ChatTurn[] = [...this.turns(), { role: 'user', content }];
    const signal = this.abort.signal;
    this.busy.set(true);
    this.waiting.set(true);
    this.problem.set(null);
    this.turns.set(history);
    this.question.setValue('');

    let answer = '';
    let problem: Problem | null = null;
    let summarized = false;
    try {
      const events = this.chat.ask(
        this.slug(),
        history,
        signal,
        this.preview() ? undefined : this.conversationId,
        this.captchaToken,
      );
      for await (const event of events) {
        if (signal.aborted) return;
        if (event.type === 'text') {
          answer += event.text;
          this.waiting.set(false);
          this.turns.set([...history, { role: 'assistant', content: answer }]);
          this.scroll();
        } else if (event.type === 'summary') {
          summarized = true;
          this.summary.set(event.summary);
        } else if (event.type === 'error') {
          problem = 'sem-resposta';
        }
      }
    } catch (error) {
      problem = problemOf(error);
    }
    // "Começar de novo" no meio da resposta: o que chegar da conversa antiga não vale.
    if (signal.aborted) return;

    this.busy.set(false);
    this.waiting.set(false);
    this.problem.set(problem);
    if (problem === 'muitas') this.wait();

    // Cada token do Turnstile vale um envio.
    if (this.captchaId) {
      this.captchaToken = undefined;
      window.turnstile?.reset(this.captchaId);
    }

    if (!answer && !summarized) {
      // Sem resposta, a mensagem volta para o campo, para mandar de novo.
      this.turns.set(history.slice(0, -1));
      this.question.setValue(content);
      if (problem === 'sessao' && !this.preview()) this.keep(content);
      return;
    }
    // Resumo sem texto também vira uma fala: o histórico precisa alternar.
    if (!answer) {
      this.turns.set([...history, { role: 'assistant', content: 'Montei o resumo do pedido.' }]);
    }
    this.full.set(this.turns().length + 1 > maxTurns);
  }

  protected restart() {
    this.abort.abort();
    this.abort = new AbortController();
    this.conversationId = crypto.randomUUID();
    this.turns.set([]);
    this.photos.update((photos) => photos.map((photo) => ({ ...photo, after: 0 })));
    this.photoError.set('');
    this.summary.set(null);
    this.problem.set(null);
    this.full.set(false);
    this.busy.set(false);
    this.waiting.set(false);
    this.question.setValue('');
  }

  /** O resumo vira o começo do formulário; o resto o cliente confere lá. */
  protected async proceed(summary: OrderSummary) {
    await this.keepOrder(summary);
    await this.router.navigate(['/pedir', this.slug()]);
  }

  protected correct() {
    document.getElementById('mensagem')?.focus();
  }

  protected reload() {
    location.reload();
  }

  private wait() {
    this.paused.set(true);
    this.pause = setTimeout(() => {
      this.paused.set(false);
      this.problem.set(null);
    }, 60_000);
  }

  private scroll() {
    const element = this.log()?.nativeElement;
    if (element) queueMicrotask(() => (element.scrollTop = element.scrollHeight));
  }
}

function problemOf(error: unknown): Problem {
  if (!(error instanceof ChatFailure)) return 'sem-resposta';
  if (error.status === 401) return 'sessao';
  if (error.status === 429) return 'muitas';
  if (error.type === 'chat-off') return 'desligado';
  if (error.status === 403) return 'robo';
  return error.type === 'daily-limit' ? 'limite-do-dia' : 'sem-resposta';
}
