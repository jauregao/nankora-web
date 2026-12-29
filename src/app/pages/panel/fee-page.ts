import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { money, monthName } from '../../orders';
import { Loading } from '../../ui/loading';
import { State } from '../../ui/state';
import { BillingTabs } from './billing-tabs';
import { Charge, FeeApi, FeeStatement } from './fee-api';
import { FeePaySheet } from './fee-pay-sheet';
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
  imports: [BillingTabs, FeePaySheet, Loading, RouterLink, State],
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
    parts.push(
      charge.paidOn ? `pago em ${paidDate(charge.paidOn)}` : `pagar até ${this.dueDay(charge)}`,
    );
    return parts.join(' · ');
  }

  /** Por dia, a conta é conferida antes; nos outros modelos, vai direto à confirmação. */
  protected start(charge: Charge) {
    if (charge.model !== 'day') {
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
