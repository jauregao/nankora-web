import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messages } from '../errors';
import { SignIn } from '../ui/sign-in';
import { Health, healthQuestions } from './panel/panel-api';

/** O cliente preenche, muda ou apaga a ficha de saúde do pedido (ADR 0027). */
@Component({
  selector: 'app-health-form-page',
  imports: [ReactiveFormsModule, RouterLink, SignIn],
  template: `
    <p><a class="voltar" [routerLink]="['/meus-pedidos', id()]">‹ Meu pedido</a></p>
    <h1>Ficha de saúde</h1>
    @if (signedOut()) {
      <p>Entre para preencher a ficha.</p>
      <app-sign-in [returnUrl]="'/meus-pedidos/' + id() + '/saude'" />
    } @else if (ready()) {
      <p>Só o estúdio deste pedido lê, e cada abertura fica registrada.</p>
      <form [formGroup]="form" (submit)="$event.preventDefault(); save()">
        @for (question of questions; track question.key) {
          <label class="marcar">
            <input type="checkbox" [formControlName]="question.key" />
            {{ question.label }}
          </label>
        }
        <label
          >Observações (opcional)
          <textarea formControlName="notes" rows="3" maxlength="500"></textarea>
        </label>
        <label class="marcar">
          <input type="checkbox" formControlName="accepted" />
          As respostas são verdadeiras e autorizo o estúdio a lê-las.
        </label>
        @if (problem()) {
          <p class="mensagem erro" role="alert">{{ problem() }}</p>
        }
        @if (saved()) {
          <p class="mensagem" role="status">Ficha enviada.</p>
        }
        <button class="cheio" [disabled]="sending()">Enviar ficha</button>
      </form>
      @if (exists()) {
        <button type="button" class="secundario cheio apagar" (click)="remove()">
          Apagar minha ficha
        </button>
      }
    } @else if (failed()) {
      <p class="mensagem erro" role="alert">Não foi possível carregar. Tente de novo.</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .apagar {
      margin-top: 0.75rem;
    }
  `,
})
export class HealthFormPage {
  readonly id = input.required<string>();

  private readonly http = inject(HttpClient);

  protected readonly questions = healthQuestions;
  protected readonly form = new FormGroup({
    allergy: new FormControl(false, { nonNullable: true }),
    diabetes: new FormControl(false, { nonNullable: true }),
    keloid: new FormControl(false, { nonNullable: true }),
    anticoagulant: new FormControl(false, { nonNullable: true }),
    pregnancy: new FormControl(false, { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true }),
    accepted: new FormControl(false, { nonNullable: true }),
  });
  protected readonly ready = signal(false);
  protected readonly exists = signal(false);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);
  protected readonly sending = signal(false);
  protected readonly saved = signal(false);
  protected readonly problem = signal('');

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  private get url() {
    return `/v1/orders/${this.id()}/health`;
  }

  private load(id: string) {
    this.http.get<Health>(`/v1/orders/${id}/health`).subscribe({
      next: (health) => {
        this.form.patchValue({ ...health, notes: health.notes ?? '' });
        this.exists.set(true);
        this.ready.set(true);
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.signedOut.set(true);
        else if (error.status === 404) this.ready.set(true);
        else this.failed.set(true);
      },
    });
  }

  protected save() {
    if (this.sending()) return;
    this.saved.set(false);
    this.problem.set('');
    if (!this.form.controls.accepted.value) {
      this.problem.set('Marque que as respostas são verdadeiras para enviar a ficha.');
      return;
    }
    this.sending.set(true);
    this.http.put(this.url, this.form.getRawValue()).subscribe({
      next: () => {
        this.sending.set(false);
        this.saved.set(true);
        this.exists.set(true);
      },
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  protected remove() {
    this.http.delete(this.url).subscribe({
      next: () => {
        this.form.reset();
        this.exists.set(false);
        this.saved.set(false);
      },
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  private refused(error: HttpErrorResponse) {
    this.sending.set(false);
    if (error.status === 401) this.signedOut.set(true);
    else if (error.status === 409)
      this.problem.set(error.error?.detail ?? 'Ainda não dá para enviar.');
    else this.problem.set(messages(error, 'Não deu para enviar. Tente de novo.').join(' '));
  }
}
