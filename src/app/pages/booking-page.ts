import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Api } from '../api';

/** Página pública: o cliente pede uma reserva sem criar conta. A validação é a da API. */
@Component({
  selector: 'app-booking-page',
  imports: [ReactiveFormsModule],
  template: `
    <h1>Reservar com {{ slug() }}</h1>

    <form [formGroup]="form" (ngSubmit)="submit()">
      <p><label>Nome <input formControlName="clientName" /></label></p>
      <p><label>E-mail <input formControlName="clientEmail" type="email" /></label></p>
      <p><label>Início <input formControlName="start" type="datetime-local" /></label></p>
      <p><label>Duração em horas <input formControlName="hours" type="number" min="1" /></label></p>
      <button [disabled]="sending()">Reservar</button>
    </form>

    @if (success()) {
      <p role="status">Pedido registrado. Confira o seu e-mail.</p>
    }
    @if (errors().length) {
      <ul role="alert">
        @for (error of errors(); track error) {
          <li>{{ error }}</li>
        }
      </ul>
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
          this.errors.set(messages(error));
        },
      });
  }
}

function messages(error: HttpErrorResponse): string[] {
  if (error.status === 400 && error.error?.errors) {
    return Object.values(error.error.errors as Record<string, string[]>).flat();
  }
  if (error.status === 404) return ['Tatuador não encontrado.'];
  if (error.status === 409) return ['Esse horário não está mais disponível. Escolha outro.'];
  if (error.status === 429) return ['Muitas tentativas. Espere um minuto.'];
  return ['Não foi possível reservar. Tente de novo.'];
}
