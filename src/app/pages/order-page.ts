import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription, debounceTime } from 'rxjs';
import { Api, Quote, Studio, User, bodyPartNames } from '../api';
import { Drafts } from '../draft';
import { messages } from '../errors';
import { Orders, duration, maxPhotos, photoProblem } from '../orders';
import { Loading } from '../ui/loading';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';

/**
 * Pedido de orçamento (quadros G2 e G3): dá para preencher e ver a faixa sem conta; entrar só ao enviar. O que
 * foi digitado, fotos inclusive, continua aqui depois do login.
 */
@Component({
  selector: 'app-order-page',
  imports: [CurrencyPipe, Loading, ReactiveFormsModule, RouterLink, SignIn, State],
  template: `
    @if (missing()) {
      <app-state heading="Página não encontrada" text="Tatuador não encontrado." />
    } @else if (studio(); as studio) {
      @if (restored() && user(); as user) {
        <div class="cartao">
          <b>Você entrou como {{ user.name }}.</b>
          <p>O que você tinha digitado continua aqui. Confira e envie.</p>
        </div>
      }
      <h1>Pedir orçamento</h1>
      <p class="apagado">
        Conte sua ideia para {{ studio.displayName }}. O horário vem depois da aprovação.
      </p>
      <p><a [routerLink]="['chat']">Prefiro conversar sobre a ideia</a></p>

      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>Seu nome <input formControlName="clientName" autocomplete="name" /></label>
        @if (user(); as user) {
          <p class="apagado">A resposta chega no e-mail da sua conta: {{ user.name }}</p>
        }
        <label
          >O que você quer tatuar?
          <textarea formControlName="idea" rows="3" maxlength="1000"></textarea>
        </label>
        <label>
          Local do corpo
          <select formControlName="bodyPart">
            <option value="">Escolha</option>
            @for (part of studio.bodyParts; track part) {
              <option [value]="part">{{ names[part] ?? part }}</option>
            }
          </select>
        </label>
        <div class="lado-a-lado">
          <label
            >Largura (cm) <input formControlName="widthCm" type="number" min="1" max="100"
          /></label>
          <label
            >Altura (cm) <input formControlName="heightCm" type="number" min="1" max="100"
          /></label>
        </div>
        <label class="marcar"><input formControlName="color" type="checkbox" /> Colorida</label>
        <label class="marcar"><input formControlName="shading" type="checkbox" /> Com sombra</label>

        <label
          >Fotos de referência (até 3, JPG ou PNG, 5 MB cada)
          <input type="file" accept="image/jpeg,image/png" multiple (change)="add($event)" />
        </label>
        @for (photo of photos(); track $index) {
          <p class="foto">
            {{ photo.name }}
            <button type="button" class="secundario" (click)="remove($index)">Tirar</button>
          </p>
        }
        @if (photoError()) {
          <p class="mensagem erro" role="alert">{{ photoError() }}</p>
        }

        <label class="marcar"
          ><input formControlName="adultConfirmed" type="checkbox" /> Tenho 18 anos ou mais.</label
        >
        <label class="marcar"
          ><input formControlName="privacy" type="checkbox" /> Li a política de privacidade. Meus
          dados e fotos vão para {{ studio.displayName }}.</label
        >
        <p><a href="/privacidade" target="_blank" rel="noopener">Ler a política</a></p>

        @if (quote(); as quote) {
          <div class="cartao destaque" role="status">
            <p class="apagado">Faixa de preço estimada</p>
            <p class="preco">
              {{ quote.minPrice | currency: 'BRL' }} a {{ quote.maxPrice | currency: 'BRL' }}
            </p>
            <p>Cerca de {{ time(quote.estimatedMinutes) }} de sessão.</p>
            <p class="apagado">O valor exato vem na aprovação, dentro desta faixa.</p>
          </div>
        }

        @if (errors().length) {
          <ul class="mensagem erro" role="alert">
            @for (error of errors(); track error) {
              <li>{{ error }}</li>
            }
          </ul>
        }

        @if (askToSignIn()) {
          <div class="cartao" role="status">
            <h2>Entre para enviar</h2>
            <p>A resposta fica na sua conta. O que você escreveu está guardado.</p>
            <app-sign-in [returnUrl]="'/pedir/' + slug()" />
          </div>
        } @else {
          <button class="cheio" [disabled]="sending()">
            {{ sending() ? 'Enviando pedido e fotos…' : 'Enviar pedido' }}
          </button>
        }
      </form>
    } @else if (failed()) {
      <app-state kind="erro" heading="Não carregou" text="Confira sua internet e tente de novo." />
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .preco {
      font-family: 'Pirata One', serif;
      font-size: 2.2rem;
      line-height: 1.1;
      margin: 0;
    }
    .foto {
      display: flex;
      align-items: center;
      gap: 1rem;
      overflow-wrap: anywhere;
    }
  `,
})
export class OrderPage {
  readonly slug = input.required<string>();

  private readonly api = inject(Api);
  private readonly orders = inject(Orders);
  private readonly drafts = inject(Drafts);
  private readonly router = inject(Router);

  protected readonly names = bodyPartNames;
  protected readonly time = duration;
  protected readonly form = new FormGroup({
    clientName: new FormControl('', { nonNullable: true }),
    idea: new FormControl('', { nonNullable: true }),
    bodyPart: new FormControl('', { nonNullable: true }),
    widthCm: new FormControl<number | null>(null),
    heightCm: new FormControl<number | null>(null),
    color: new FormControl(false, { nonNullable: true }),
    shading: new FormControl(false, { nonNullable: true }),
    adultConfirmed: new FormControl(false, { nonNullable: true }),
    privacy: new FormControl(false, { nonNullable: true }),
  });
  protected readonly studio = signal<Studio | null>(null);
  protected readonly user = signal<User | null>(null);
  protected readonly missing = signal(false);
  protected readonly failed = signal(false);
  protected readonly photos = signal<File[]>([]);
  protected readonly photoError = signal('');
  protected readonly quote = signal<Quote | null>(null);
  protected readonly errors = signal<string[]>([]);
  protected readonly sending = signal(false);
  protected readonly askToSignIn = signal(false);
  /** O formulário voltou de um rascunho, em geral depois do login. */
  protected readonly restored = signal(false);

  private quoting?: Subscription;
  private quoted = '';
  /** A mesma chave enquanto o pedido não muda: reenviar depois de uma falha não duplica. */
  private key = crypto.randomUUID();
  private sent = false;

  constructor() {
    this.api.user().subscribe({
      next: (user) => this.user.set(user),
      error: () => {},
    });
    effect(() => {
      const slug = this.slug();
      untracked(() => this.load(slug));
    });
    this.form.valueChanges.pipe(debounceTime(400), takeUntilDestroyed()).subscribe(() => {
      this.changed();
    });
    // Sair da tela (para ler a política, por exemplo) não perde o que foi digitado.
    inject(DestroyRef).onDestroy(() => void this.keep());
  }

  private load(slug: string) {
    this.api.studio(slug).subscribe({
      next: async (studio) => {
        const draft = await this.drafts.load(slug);
        if (draft) {
          this.form.setValue(draft.data, { emitEvent: false });
          this.photos.set(draft.photos);
          this.restored.set(true);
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
    this.quoting?.unsubscribe();
    this.quote.set(null);
    if (!bodyPart || !inRange(widthCm) || !inRange(heightCm)) return;
    this.quoting = this.api.quote(this.slug(), request).subscribe({
      next: (quote) => this.quote.set(quote),
      // Sem faixa, o envio ainda é conferido pela API.
      error: () => (this.quoted = ''),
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
    this.photoError.set(problems.join(' '));
    this.photos.set(all.slice(0, maxPhotos));
    this.changed();
  }

  protected remove(index: number) {
    this.photos.update((photos) => photos.filter((_, i) => i !== index));
    this.photoError.set('');
    this.changed();
  }

  protected submit() {
    if (this.sending()) return;
    const value = this.form.getRawValue();
    this.errors.set([]);
    const problems = [
      !value.clientName.trim() && 'Informe seu nome.',
      !value.idea.trim() && 'Conte a ideia.',
      !value.bodyPart && 'Escolha a parte do corpo.',
      (!inRange(value.widthCm) || !inRange(value.heightCm)) && 'Use um tamanho entre 1 e 100 cm.',
      !value.adultConfirmed && 'Marque que você tem 18 anos ou mais.',
      !value.privacy && 'Marque que leu a política de privacidade.',
    ].filter((problem) => typeof problem === 'string');
    if (problems.length) {
      this.errors.set(problems);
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
}

function inRange(value: number | null) {
  return value !== null && value >= 1 && value <= 100;
}
