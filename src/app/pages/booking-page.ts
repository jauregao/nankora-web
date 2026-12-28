import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Api, Studio } from '../api';
import { messages } from '../errors';
import { QuoteForm } from './quote-form';
import { StudioChat } from './studio-chat';

/** Página pública: o cliente vê o orçamento e pede uma reserva sem criar conta. A validação é a da API. */
@Component({
  selector: 'app-booking-page',
  imports: [QuoteForm, ReactiveFormsModule, StudioChat],
  template: `
    @if (missing()) {
      <h1>Página não encontrada</h1>
      <p class="mensagem erro" role="alert">Tatuador não encontrado.</p>
    } @else {
      <h1>Reservar com {{ studio()?.displayName ?? slug() }}</h1>
      @if (studio()?.bio; as bio) {
        <p class="bio">{{ bio }}</p>
      }

      @if (studio()?.bodyParts?.length) {
        <section>
          <app-quote-form
            [slug]="slug()"
            [parts]="studio()!.bodyParts"
            (estimated)="useEstimate($event)"
          />
        </section>
      }

      <section>
        <h2>Escolha o horário</h2>
        <form [formGroup]="form" (ngSubmit)="submit()">
          <label>Nome <input formControlName="clientName" autocomplete="name" /></label>
          <label
            >E-mail <input formControlName="clientEmail" type="email" autocomplete="email"
          /></label>
          <div class="lado-a-lado">
            <label>Início <input formControlName="start" type="datetime-local" /></label>
            <label
              >Duração em horas <input formControlName="hours" type="number" min="0.5" step="0.5"
            /></label>
          </div>
          <button class="cheio" [disabled]="sending()">Reservar</button>
        </form>

        @if (success()) {
          <p class="mensagem" role="status">Pedido registrado. Confira o seu e-mail.</p>
        }
        @if (errors().length) {
          <ul class="mensagem erro" role="alert">
            @for (error of errors(); track error) {
              <li>{{ error }}</li>
            }
          </ul>
        }
      </section>

      @if (studio()) {
        <!-- Trocar de tatuador começa outra conversa. -->
        @for (current of [slug()]; track current) {
          <section>
            <app-studio-chat [slug]="current" />
          </section>
        }
      }
    }
  `,
  styles: `
    .bio {
      white-space: pre-line;
    }
  `,
})
export class BookingPage {
  readonly slug = input.required<string>();

  private readonly api = inject(Api);

  protected readonly form = new FormGroup({
    clientName: new FormControl('', { nonNullable: true }),
    clientEmail: new FormControl('', { nonNullable: true }),
    start: new FormControl('', { nonNullable: true }),
    hours: new FormControl(2, { nonNullable: true }),
  });
  protected readonly sending = signal(false);
  protected readonly success = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected readonly studio = signal<Studio | null>(null);
  protected readonly missing = signal(false);

  constructor() {
    effect((onCleanup) => {
      const slug = this.slug();
      this.studio.set(null);
      this.missing.set(false);
      const request = this.api.studio(slug).subscribe({
        next: (studio) => this.studio.set(studio),
        // Só o 404 esconde o formulário: com outra falha, ainda dá para tentar reservar.
        error: (error: HttpErrorResponse) => this.missing.set(error.status === 404),
      });
      onCleanup(() => request.unsubscribe());
    });
  }

  /** A duração do orçamento preenche a reserva, em meias horas. */
  protected useEstimate(minutes: number) {
    this.form.controls.hours.setValue(minutes / 60);
  }

  protected submit() {
    // O botão desabilitado só é redesenhado depois: um segundo clique ou Enter chegaria antes.
    if (this.sending()) return;

    const { clientName, clientEmail, start, hours } = this.form.getRawValue();
    this.success.set(false);
    this.errors.set([]);
    if (!start) {
      this.errors.set(['Informe o início.']);
      return;
    }

    // O campo devolve horário local sem fuso; a API recebe em UTC.
    const startsAt = new Date(start);
    const endsAt = new Date(startsAt.getTime() + Number(hours) * 3_600_000);

    // Uma duração enorme estoura o limite das datas, e toISOString lançaria um erro.
    if (Number.isNaN(endsAt.getTime())) {
      this.errors.set(['Informe uma duração de até 12 horas.']);
      return;
    }

    this.sending.set(true);
    this.api
      .createBooking(this.slug(), {
        clientName,
        clientEmail,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })
      .subscribe({
        next: () => {
          this.sending.set(false);
          this.success.set(true);
          this.form.reset();
        },
        error: (error: HttpErrorResponse) => {
          this.sending.set(false);
          this.errors.set(failure(error));
        },
      });
  }
}

function failure(error: HttpErrorResponse): string[] {
  if (error.status === 404) return ['Tatuador não encontrado.'];
  if (error.status === 409) return ['Esse horário não está mais disponível. Escolha outro.'];
  return messages(error, 'Não foi possível reservar. Tente de novo.');
}
