import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { refusal } from '../../errors';
import { longDate } from '../../orders';
import { Sheet } from '../../ui/sheet';
import { Charge, FeeApi } from './fee-api';

/** "240" ou "240,50" */
export const amountText = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(2).replace('.', ',');

/** Aceita "R$ 1.200,50", "30%" ou "80"; o que não for número vira nulo. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[^\d.,]/g, '');
  // Com vírgula, o ponto separa milhar; sem vírgula, um ponto seguido de três dígitos também.
  const plain = clean.includes(',')
    ? clean.replace(/\./g, '').replace(',', '.')
    : clean.replace(/\.(?=\d{3}(\D|$))/g, '');
  const value = plain ? Number(plain) : NaN;
  return Number.isFinite(value) ? value : null;
}

/** "Marcar como pago": o Nankora só anota (quadro D7). */
@Component({
  selector: 'app-fee-pay-sheet',
  imports: [Sheet],
  template: `
    <app-sheet
      [heading]="'Pagou o ' + charge().place + '?'"
      text="O Nankora só anota. O pagamento é feito por você."
      (closed)="closed.emit()"
    >
      <form (submit)="$event.preventDefault(); send(date.value, value.value, note.value)">
        <label
          >Data do pagamento
          <input #date type="date" [value]="today()" [min]="charge().from" [max]="today()"
        /></label>
        <span class="so-leitor">Hoje é {{ todayText() }}</span>
        <label>Valor (R$) <input #value inputmode="decimal" [value]="initial()" /></label>
        <label>Anotação (opcional) <input #note maxlength="200" /></label>
        @for (error of errors(); track error) {
          <p class="campo-erro" role="alert">{{ error }}</p>
        }
        <button type="submit" class="cheio" [disabled]="sending()">Marcar como pago</button>
        <button type="button" class="secundario cheio" (click)="closed.emit()">Voltar</button>
      </form>
    </app-sheet>
  `,
})
export class FeePaySheet implements OnInit {
  private readonly api = inject(FeeApi);

  readonly charge = input.required<Charge>();
  readonly today = input.required<string>();
  /** Os dias corrigidos, no modelo por dia. */
  readonly days = input<number | null>(null);
  readonly closed = output<void>();
  readonly paid = output<void>();

  protected readonly initial = signal('');
  protected readonly errors = signal<string[]>([]);
  protected readonly sending = signal(false);
  protected todayText = () => longDate(this.today());

  ngOnInit() {
    const days = this.days();
    const charge = this.charge();
    this.initial.set(amountText(days === null || charge.custom ? charge.amount : days * charge.value));
  }

  protected send(paidOn: string, value: string, note: string) {
    const amount = parseAmount(value);
    if (amount === null) {
      this.errors.set(['Informe o valor pago.']);
      return;
    }
    this.sending.set(true);
    this.errors.set([]);
    this.api
      .pay(this.charge().id, { paidOn: paidOn || this.today(), amount, note, days: this.days() })
      .subscribe({
        next: () => this.paid.emit(),
        error: (error: HttpErrorResponse) => {
          this.sending.set(false);
          this.errors.set(refusal(error, 'Não foi possível anotar. Tente de novo.'));
        },
      });
  }
}
