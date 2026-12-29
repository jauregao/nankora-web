import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { messages } from '../../errors';
import { money } from '../../orders';
import { Loading } from '../../ui/loading';
import { Sheet } from '../../ui/sheet';
import { State } from '../../ui/state';
import { FeeApi, FeeCycle, FeeModel, FeeSettings } from './fee-api';
import { amountText, parseAmount } from './fee-pay-sheet';

/** O que o formulário mostra: o valor é o texto digitado. */
interface Form {
  enabled: boolean;
  place: string;
  model: FeeModel;
  value: string;
  cycle: FeeCycle;
  weekDay: number;
  monthDay: string;
  reminder: boolean;
  reminderDays: number;
}

const format = (model: FeeModel, value: number | null) =>
  value === null ? '' : model === 'percent' ? `${amountText(value)}%` : `R$ ${amountText(value)}`;

/** O exemplo da tela: uma tattoo de R$ 600. Só ilustra a conta. */
const example = 600;

function draft(fee: FeeSettings): Form {
  const model = fee.model ?? 'percent';
  const cycle = fee.cycle ?? 'week';
  return {
    enabled: fee.enabled,
    place: fee.place ?? '',
    model,
    value: format(model, fee.value),
    // A fixa do mês só fecha por mês; ao trocar de modelo, a semana volta a valer.
    cycle: model === 'month' ? 'week' : cycle,
    weekDay: cycle !== 'month' && fee.dueDay !== null ? fee.dueDay : 5,
    monthDay: cycle === 'month' && fee.dueDay !== null ? String(fee.dueDay) : '',
    reminder: fee.reminder,
    reminderDays: fee.model ? fee.reminderDays : 2,
  };
}

/** Configurações, taxa do estúdio (quadro D5). */
@Component({
  selector: 'app-fee-settings-page',
  imports: [Loading, RouterLink, Sheet, State],
  templateUrl: './fee-settings-page.html',
  styleUrl: './fee-settings-page.scss',
})
export class FeeSettingsPage {
  private readonly api = inject(FeeApi);

  protected readonly money = money;
  protected readonly models: [FeeModel, string][] = [
    ['day', 'Por dia'],
    ['month', 'Por mês'],
    ['percent', 'Porcentagem por tattoo'],
  ];
  protected readonly cycles: [FeeCycle, string][] = [
    ['week', 'Semana'],
    ['fortnight', '15 dias'],
    ['month', 'Mês'],
  ];
  protected readonly weekDays: [number, string][] = [
    [1, 'Toda segunda-feira'],
    [2, 'Toda terça-feira'],
    [3, 'Toda quarta-feira'],
    [4, 'Toda quinta-feira'],
    [5, 'Toda sexta-feira'],
    [6, 'Todo sábado'],
    [0, 'Todo domingo'],
  ];
  protected readonly notices = [0, 1, 2, 3, 5, 7];

  protected readonly form = signal<Form | null>(null);
  protected readonly failed = signal(false);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected readonly turningOff = signal(false);
  /** O que está gravado: desligar vale para isso, e não para o que foi digitado. */
  private stored: FeeSettings | null = null;

  protected readonly monthly = computed(() => {
    const form = this.form();
    return !!form && (form.model === 'month' || form.cycle === 'month');
  });
  protected readonly preview = computed(() => {
    const form = this.form();
    const value = form && parseAmount(form.value);
    if (!form || !value || form.model === 'month') return null;
    const fee = form.model === 'day' ? value : (example * value) / 100;
    return {
      session: example,
      label: form.model === 'day' ? 'Estúdio (1 dia)' : `Estúdio (${amountText(value)}%)`,
      fee,
      keep: example - fee,
    };
  });

  constructor() {
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.api.settings().subscribe({
      next: (fee) => {
        this.stored = fee;
        this.form.set(draft(fee));
      },
      error: () => this.failed.set(true),
    });
  }

  protected set(change: Partial<Form>) {
    this.saved.set(false);
    this.form.update((form) => ({ ...form!, ...change }));
  }

  protected chooseModel(model: FeeModel) {
    // Porcentagem e reais não são a mesma coisa: trocar entre eles limpa o valor.
    const keep = (this.form()!.model === 'percent') === (model === 'percent');
    const value = keep ? parseAmount(this.form()!.value) : null;
    this.set({ model, value: format(model, value) });
  }

  protected toggle(enabled: boolean) {
    if (!enabled && this.stored?.enabled) this.turningOff.set(true);
    else this.set({ enabled });
  }

  protected keepOn() {
    this.turningOff.set(false);
    this.form.update((form) => ({ ...form! }));
  }

  protected turnOff() {
    this.send({ ...this.stored!, enabled: false }, () => this.turningOff.set(false));
  }

  protected save() {
    const form = this.form()!;
    const monthDay = Number(form.monthDay);
    this.send({
      enabled: true,
      place: form.place,
      model: form.model,
      value: parseAmount(form.value),
      cycle: form.model === 'month' ? 'month' : form.cycle,
      dueDay: this.monthly() ? monthDay || null : form.weekDay,
      reminder: form.reminder,
      reminderDays: form.reminderDays,
    });
  }

  private send(settings: FeeSettings, done?: () => void) {
    this.saving.set(true);
    this.saved.set(false);
    this.errors.set([]);
    this.api.save(settings).subscribe({
      next: (fee) => {
        this.saving.set(false);
        this.stored = fee;
        this.form.set(draft(fee));
        this.saved.set(true);
        done?.();
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.errors.set(messages(error, 'Não foi possível salvar. Tente de novo.'));
        done?.();
      },
    });
  }
}
