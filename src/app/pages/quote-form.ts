import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Api, Quote, bodyPartNames } from '../api';
import { messages } from '../errors';

/** Faixa de preço calculada pela API com a tabela do tatuador (ADR 0013). */
@Component({
  selector: 'app-quote-form',
  imports: [CurrencyPipe, ReactiveFormsModule],
  template: `
    <h2>Peça seu orçamento</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" (input)="clear()">
      <div class="lado-a-lado">
        <label
          >Largura (cm) <input formControlName="widthCm" type="number" min="1" max="100"
        /></label>
        <label
          >Altura (cm) <input formControlName="heightCm" type="number" min="1" max="100"
        /></label>
      </div>
      <label>
        Parte do corpo
        <select formControlName="bodyPart">
          <option value="">Escolha</option>
          @for (part of parts(); track part) {
            <option [value]="part">{{ names[part] ?? part }}</option>
          }
        </select>
      </label>
      <label class="marcar"><input formControlName="color" type="checkbox" /> Colorida</label>
      <label class="marcar"
        ><input formControlName="shading" type="checkbox" /> Com sombreado</label
      >
      <button class="secundario cheio" [disabled]="sending()">Calcular orçamento</button>
    </form>

    @if (quote(); as quote) {
      <div class="cartao destaque" role="status">
        <p class="preco">
          {{ quote.minPrice | currency: 'BRL' }} a {{ quote.maxPrice | currency: 'BRL' }}
        </p>
        <p>Tempo estimado: {{ duration(quote.estimatedMinutes) }}.</p>
        <p class="apagado">É uma estimativa. O valor final é combinado com o tatuador.</p>
      </div>
    }
    @if (errors().length) {
      <ul class="mensagem erro" role="alert">
        @for (error of errors(); track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }
  `,
  styles: `
    .preco {
      font-family: 'Pirata One', serif;
      font-size: 2.2rem;
      line-height: 1.1;
      margin: 0;
    }
  `,
})
export class QuoteForm {
  readonly slug = input.required<string>();
  readonly parts = input.required<string[]>();
  readonly estimated = output<number>();

  private readonly api = inject(Api);

  protected readonly names = bodyPartNames;
  protected readonly form = new FormGroup({
    widthCm: new FormControl<number | null>(null),
    heightCm: new FormControl<number | null>(null),
    bodyPart: new FormControl('', { nonNullable: true }),
    color: new FormControl(false, { nonNullable: true }),
    shading: new FormControl(false, { nonNullable: true }),
  });
  protected readonly sending = signal(false);
  protected readonly quote = signal<Quote | null>(null);
  protected readonly errors = signal<string[]>([]);

  protected clear() {
    // Preço na tela só vale para o que está digitado.
    this.quote.set(null);
  }

  protected duration(minutes: number) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return [hours ? `${hours} h` : '', rest ? `${rest} min` : ''].filter(Boolean).join(' ');
  }

  protected submit() {
    if (this.sending()) return;

    const { widthCm, heightCm, bodyPart, color, shading } = this.form.getRawValue();
    this.quote.set(null);
    this.errors.set([]);
    this.sending.set(true);
    this.api
      .quote(this.slug(), {
        widthCm: widthCm ?? 0,
        heightCm: heightCm ?? 0,
        bodyPart,
        color,
        shading,
      })
      .subscribe({
        next: (quote) => {
          this.sending.set(false);
          this.quote.set(quote);
          this.estimated.emit(quote.estimatedMinutes);
        },
        error: (error: HttpErrorResponse) => {
          this.sending.set(false);
          this.errors.set(messages(error, 'Não foi possível calcular. Tente de novo.'));
        },
      });
  }
}
