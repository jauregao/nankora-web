import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { money, monthName } from '../../orders';
import { Loading } from '../../ui/loading';
import { State } from '../../ui/state';
import { Sheet } from '../../ui/sheet';
import { BillingTabs } from './billing-tabs';
import { Charge, FeeApi, FeeStatement } from './fee-api';
import { FeePaySheet, amountText, parseAmount } from './fee-pay-sheet';
import {
  daysBetween,
  paidDate,
  periodLabel,
  reminderText,
  ruleText,
  statusText,
  weekDay,
} from './fee-texts';

/** Faturamento, aba da taxa do estúdio (quadros D6 e D7). */
@Component({
  selector: 'app-fee-page',
  imports: [BillingTabs, FeePaySheet, Loading, RouterLink, Sheet, State],
  templateUrl: './fee-page.html',
  styleUrl: './fee-page.scss',
})
export class FeePage {
  private readonly api = inject(FeeApi);

  protected readonly money = money;
  protected readonly monthName = monthName;
  protected readonly label = periodLabel;
  protected readonly paidDate = paidDate;
  protected readonly data = signal<FeeStatement | null>(null);
  protected readonly failed = signal(false);
  protected readonly actionFailed = signal(false);
  protected readonly history = signal(false);
  /** A cobrança por dia sendo conferida, antes de pagar. */
  protected readonly checking = signal<Charge | null>(null);
  protected readonly days = signal(0);
  protected readonly paying = signal<Charge | null>(null);
  /** A cobrança com o valor sendo mudado. */
  protected readonly editing = signal<Charge | null>(null);
  protected readonly editError = signal('');
  protected readonly saving = signal(false);
  protected readonly amountText = amountText;
  protected readonly hasLate = computed(
    () => this.data()?.charges.some((c) => c.lateSessions > 0) ?? false,
  );

  protected readonly fee = computed(() => this.data()?.fee ?? null);
  protected readonly enabled = computed(() => this.fee()?.enabled === true);
  /** As em aberto, da que vence primeiro em diante. */
  private readonly open = computed(() =>
    (this.data()?.charges.filter((c) => !c.paidOn) ?? []).sort((a, b) =>
      a.dueOn.localeCompare(b.dueOn),
    ),
  );
  protected readonly overdue = computed(() => {
    const today = this.data()?.today ?? '';
    return this.open().find((c) => c.dueOn < today) ?? null;
  });
  protected readonly reminder = computed(() => {
    const fee = this.fee()!;
    const today = this.data()!.today;
    const next = this.open().find((c) => c.dueOn >= today)?.dueOn ?? null;
    return `${fee.reminder ? reminderText(fee, next) + ' ' : ''}${ruleText(fee)}`;
  });

  constructor() {
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.api.statement().subscribe({
      next: (data) => this.data.set(data),
      error: () => this.failed.set(true),
    });
  }

  protected late(charge: Charge) {
    return daysBetween(charge.dueOn, this.data()!.today);
  }

  protected status(charge: Charge) {
    return statusText(charge.dueOn, this.data()!.today);
  }

  protected dueDay(charge: Charge) {
    return `${weekDay(charge.dueOn)}, ${Number(charge.dueOn.slice(8, 10))}`;
  }

  protected detail(charge: Charge) {
    const parts = [];
    if (charge.model === 'day') parts.push(`${charge.days} ${charge.days === 1 ? 'dia' : 'dias'}`);
    if (charge.sessions)
      parts.push(
        `${charge.sessions} ${charge.sessions === 1 ? 'sessão' : 'sessões'}`,
        money(charge.sessionsValue),
      );
    else parts.push('Nenhuma sessão');
    if (charge.custom) parts.push('valor digitado por você');
    parts.push(
      charge.paidOn ? `pago em ${paidDate(charge.paidOn)}` : `pagar até ${this.dueDay(charge)}`,
    );
    return parts.join(' · ');
  }

  /** Por dia, a conta é conferida antes; nos outros modelos, vai direto à confirmação. */
  protected start(charge: Charge) {
    if (charge.model !== 'day' || charge.custom) {
      this.paying.set(charge);
      return;
    }
    this.days.set(charge.days);
    this.checking.set(charge);
  }

  protected setDays(text: string) {
    this.days.set(Math.max(0, Math.floor(Number(text) || 0)));
  }

  protected paid() {
    this.paying.set(null);
    this.checking.set(null);
    this.load();
  }

  protected edit(charge: Charge) {
    this.editError.set('');
    this.editing.set(charge);
  }

  protected saveAmount(charge: Charge, text: string) {
    const amount = parseAmount(text);
    if (amount === null || (amount === 0 && !charge.paidOn)) {
      this.editError.set('Informe o valor.');
      return;
    }
    this.sendAmount(charge, amount);
  }

  protected sendAmount(charge: Charge, amount: number | null) {
    this.editError.set('');
    this.saving.set(true);
    this.api.setAmount(charge.id, amount).subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(null);
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.editError.set('Não foi possível salvar. Tente de novo.');
      },
    });
  }

  protected undo(charge: Charge) {
    this.actionFailed.set(false);
    this.api.undo(charge.id).subscribe({
      next: () => this.load(),
      error: (error: HttpErrorResponse) => {
        if (error.status === 404) this.load();
        else this.actionFailed.set(true);
      },
    });
  }
}
