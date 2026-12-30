import { NgTemplateOutlet } from '@angular/common';
import { DOCUMENT } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription, debounceTime } from 'rxjs';
import { Api, Quote, Studio, User, bodyPartNames } from '../api';
import { Drafts } from '../draft';
import { messages } from '../errors';
import { Orders, duration, maxPhotos, money, orderTitle, photoProblem } from '../orders';
import { studioUrl } from '../tenant';
import { useFrame } from '../ui/frame';
import { Loading } from '../ui/loading';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';
import { studioTheme } from '../ui/theme';

/**
 * Pedido de orçamento (quadros G2 e G3): dá para preencher e ver a faixa sem conta; entrar só ao enviar. O que
 * foi digitado, fotos inclusive, continua aqui depois do login.
 */
@Component({
  selector: 'app-order-page',
  imports: [Loading, NgTemplateOutlet, ReactiveFormsModule, RouterLink, SignIn, State],
  templateUrl: './order-page.html',
  styleUrl: './order-page.scss',
})
export class OrderPage {
  readonly slug = input.required<string>();

  private readonly api = inject(Api);
  private readonly orders = inject(Orders);
  private readonly drafts = inject(Drafts);
  private readonly router = inject(Router);
  private readonly location = inject(DOCUMENT).location;

  protected readonly names = bodyPartNames;
  protected readonly time = duration;
  protected readonly money = money;
  protected readonly no = [
    { label: 'Não', value: false },
    { label: 'Sim', value: true },
  ];
  protected readonly yes = [...this.no].reverse();
  protected readonly form = new FormGroup({
    clientName: new FormControl('', { nonNullable: true }),
    socialName: new FormControl('', { nonNullable: true }),
    phone: new FormControl('', { nonNullable: true }),
    birthDate: new FormControl('', { nonNullable: true }),
    idea: new FormControl('', { nonNullable: true }),
    bodyPart: new FormControl('', { nonNullable: true }),
    widthCm: new FormControl<number | null>(null),
    heightCm: new FormControl<number | null>(null),
    color: new FormControl(false, { nonNullable: true }),
    shading: new FormControl(false, { nonNullable: true }),
    privacy: new FormControl(false, { nonNullable: true }),
  });
  protected readonly studio = signal<Studio | null>(null);
  protected readonly user = signal<User | null>(null);
  protected readonly missing = signal(false);
  protected readonly failed = signal(false);
  protected readonly photos = signal<File[]>([]);
  protected readonly photoErrors = signal<string[]>([]);
  protected readonly quote = signal<Quote | null>(null);
  protected readonly errors = signal<string[]>([]);
  protected readonly sending = signal(false);
  protected readonly askToSignIn = signal(false);
  /** O formulário voltou de um rascunho, em geral depois do login. */
  protected readonly restored = signal(false);
  protected readonly quoting = signal(false);
  /** O que falta, por campo, depois de tentar enviar. */
  protected readonly fields = signal<Problems>({});
  private readonly editing = signal(false);
  /** De volta do login, o formulário aparece resumido: é só conferir. */
  protected readonly review = computed(() => this.restored() && !!this.user() && !this.editing());
  protected readonly summary = computed(() => Object.values(this.fields()).join(' '));
  protected readonly previews = computed(() =>
    this.photos().map((photo) => ({ name: photo.name, url: URL.createObjectURL?.(photo) ?? '' })),
  );

  private quoteRequest?: Subscription;
  private quoted = '';
  /** A mesma chave enquanto o pedido não muda: reenviar depois de uma falha não duplica. */
  private key = crypto.randomUUID();
  private sent = false;

  constructor() {
    useFrame(() => this.frameView());
    effect((onCleanup) => {
      const previews = this.previews();
      onCleanup(() => previews.forEach((photo) => URL.revokeObjectURL?.(photo.url)));
    });
    this.api.user().subscribe({
      next: (user) => this.user.set(user),
      error: () => {},
    });
    effect(() => {
      const slug = this.slug();
      untracked(() => this.load(slug));
    });
    // O erro some assim que o campo é corrigido; a faixa e o rascunho esperam a digitação parar.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.summary()) this.fields.set(this.check());
    });
    this.form.valueChanges.pipe(debounceTime(400), takeUntilDestroyed()).subscribe(() => {
      this.changed();
    });
    // Sair da tela (para ler a política, por exemplo) não perde o que foi digitado.
    inject(DestroyRef).onDestroy(() => void this.keep());
  }

  private frameView() {
    const studio = this.studio();
    if (!studio) return {};
    const link = this.askToSignIn()
      ? { label: 'Voltar ao pedido', run: () => this.askToSignIn.set(false) }
      : this.restored() && this.user()
        ? { label: 'Meus pedidos', route: '/meus-pedidos' }
        : { label: 'Voltar à página', href: studioUrl(studio.slug, this.location) ?? '/' };
    return { studio: studio.displayName, wide: true, link, theme: studioTheme(studio.page) };
  }

  protected title() {
    return orderTitle(this.form.controls.idea.value);
  }

  protected choose(field: 'bodyPart' | 'color' | 'shading', value: string | boolean) {
    this.form.markAsDirty();
    this.form.patchValue({ [field]: value });
  }

  protected correct() {
    this.askToSignIn.set(false);
    this.editing.set(true);
  }

  private load(slug: string) {
    this.api.studio(slug).subscribe({
      next: async (studio) => {
        const draft = await this.drafts.load(slug);
        if (draft) {
          this.form.patchValue(draft.data, { emitEvent: false });
          this.photos.set(draft.photos);
          this.restored.set(!!draft.data.idea);
        }
        this.studio.set(studio);
        this.price();
      },
      error: (error: HttpErrorResponse) =>
        (error.status === 404 ? this.missing : this.failed).set(true),
    });
  }

  private changed() {
    this.key = crypto.randomUUID();
    void this.keep();
    this.price();
  }

  private async keep() {
    if (this.sent || !this.studio() || (this.form.pristine && !this.photos().length)) return;
    await this.drafts.save(this.slug(), { data: this.form.getRawValue(), photos: this.photos() });
  }

  /** A faixa acompanha o que está digitado; a de um pedido antigo não fica na tela. */
  private price() {
    const { widthCm, heightCm, bodyPart, color, shading } = this.form.getRawValue();
    const request = { widthCm: widthCm ?? 0, heightCm: heightCm ?? 0, bodyPart, color, shading };
    const same = JSON.stringify(request);
    if (same === this.quoted) return;
    this.quoted = same;
    this.quoteRequest?.unsubscribe();
    this.quote.set(null);
    this.quoting.set(false);
    if (!bodyPart || !inRange(widthCm) || !inRange(heightCm)) return;
    this.quoting.set(true);
    this.quoteRequest = this.api.quote(this.slug(), request).subscribe({
      next: (quote) => {
        this.quoting.set(false);
        this.quote.set(quote);
      },
      // Sem faixa, o envio ainda é conferido pela API.
      error: () => {
        this.quoting.set(false);
        this.quoted = '';
      },
    });
  }

  protected add(event: Event) {
    const input = event.target as HTMLInputElement;
    const chosen = Array.from(input.files ?? []);
    input.value = '';
    const problems = chosen.map(photoProblem).filter((problem) => problem !== null);
    const good = chosen.filter((file) => !photoProblem(file));
    const all = [...this.photos(), ...good];
    if (all.length > maxPhotos) problems.push(`São até ${maxPhotos} fotos.`);
    this.photoErrors.set(problems);
    this.photos.set(all.slice(0, maxPhotos));
    this.changed();
  }

  protected remove(index: number) {
    this.photos.update((photos) => photos.filter((_, i) => i !== index));
    this.photoErrors.set([]);
    this.changed();
  }

  protected submit() {
    if (this.sending()) return;
    const value = this.form.getRawValue();
    this.errors.set([]);
    const problems = this.check();
    this.fields.set(problems);
    if (Object.keys(problems).length) {
      // O erro pode estar num campo escondido pelo resumo.
      this.editing.set(true);
      return;
    }
    if (!this.user()) {
      void this.keep();
      this.askToSignIn.set(true);
      return;
    }

    this.sending.set(true);
    const { privacy: _, widthCm, heightCm, ...data } = value;
    this.orders
      .create(
        this.slug(),
        { ...data, widthCm: widthCm!, heightCm: heightCm! },
        this.photos(),
        this.key,
      )
      .subscribe({
        next: async (order) => {
          this.sent = true;
          await this.drafts.clear(this.slug());
          await this.router.navigate(['/meus-pedidos', order.id]);
        },
        error: (error: HttpErrorResponse) => {
          this.sending.set(false);
          if (error.status === 401) {
            void this.keep();
            this.user.set(null);
            this.askToSignIn.set(true);
          } else if (error.status === 409) {
            this.errors.set(['Você já tem pedidos esperando resposta neste estúdio.']);
          } else {
            this.errors.set(
              messages(error, 'Não deu para enviar. O que você digitou continua aqui.'),
            );
          }
        },
      });
  }

  private check(): Problems {
    const value = this.form.getRawValue();
    const problems: Problems = {};
    if (!value.clientName.trim()) problems.clientName = 'Informe seu nome.';
    const digits = value.phone.replace(/\D/g, '').length;
    if (digits < 10 || digits > 13) problems.phone = 'Informe o celular com DDD.';
    const minimum = this.studio()?.minimumAge ?? 18;
    if (!value.birthDate) problems.birthDate = 'Informe sua data de nascimento.';
    else if (age(value.birthDate) < minimum)
      problems.birthDate = `Este estúdio atende a partir de ${minimum} anos.`;
    if (!value.idea.trim()) problems.idea = 'Conte a ideia em uma frase.';
    if (!value.bodyPart) problems.bodyPart = 'Escolha a parte do corpo.';
    if (!inRange(value.widthCm) || !inRange(value.heightCm))
      problems.size = 'Use um tamanho entre 1 e 100 cm.';
    if (!value.privacy) problems.privacy = 'Marque que leu a política de privacidade.';
    return problems;
  }
}

type Problems = Partial<
  Record<
    'clientName' | 'phone' | 'birthDate' | 'idea' | 'bodyPart' | 'size' | 'privacy',
    string
  >
>;

/** Anos completos hoje. */
function age(birthDate: string) {
  const [year, month, day] = birthDate.split('-').map(Number);
  const now = new Date();
  const before = now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day);
  return now.getFullYear() - year - (before ? 1 : 0);
}

function inRange(value: number | null) {
  return value !== null && value >= 1 && value <= 100;
}
