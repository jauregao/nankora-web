import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type FeeModel = 'day' | 'month' | 'percent';
export type FeeCycle = 'week' | 'fortnight' | 'month';

/** A taxa que o tatuador paga ao estúdio (ADR 0030). Quem nunca configurou tem os campos nulos. */
export interface FeeSettings {
  enabled: boolean;
  place: string | null;
  model: FeeModel | null;
  value: number | null;
  cycle: FeeCycle | null;
  dueDay: number | null;
  reminder: boolean;
  reminderDays: number;
}

/** Um período fechado. As datas vêm como "2027-01-31". */
export interface Charge {
  id: string;
  from: string;
  to: string;
  firstDay: string | null;
  lastDay: string | null;
  dueOn: string;
  place: string;
  model: FeeModel;
  value: number;
  sessions: number;
  sessionsValue: number;
  days: number;
  amount: number;
  paidOn: string | null;
  note: string | null;
  /** O valor foi digitado pelo tatuador. */
  custom: boolean;
  /** Sessões que entraram no período depois do pagamento. */
  lateSessions: number;
}

export interface FeeStatement {
  fee: FeeSettings | null;
  today: string;
  due: number;
  month: { from: string; realized: number; fee: number; keep: number } | null;
  charges: Charge[];
}

export interface HomeFee {
  place: string;
  today: string;
  due: Charge[];
  week: { model: FeeModel; value: number; days: number; amount: number; keep: number } | null;
}

export interface Payment {
  paidOn: string;
  amount: number;
  note: string;
  days: number | null;
}

@Injectable({ providedIn: 'root' })
export class FeeApi {
  private readonly http = inject(HttpClient);

  settings() {
    return this.http.get<FeeSettings>('/v1/studio/fee');
  }

  save(settings: FeeSettings) {
    return this.http.put<FeeSettings>('/v1/studio/fee', settings);
  }

  statement() {
    return this.http.get<FeeStatement>('/v1/studio/fee/statement');
  }

  pay(chargeId: string, payment: Payment) {
    return this.http.post<void>(`/v1/studio/fee/charges/${chargeId}/pay`, payment);
  }

  /** Sem valor, a cobrança volta ao calculado. */
  setAmount(chargeId: string, amount: number | null) {
    return this.http.put<void>(`/v1/studio/fee/charges/${chargeId}/amount`, { amount });
  }

  undo(chargeId: string) {
    return this.http.delete<void>(`/v1/studio/fee/charges/${chargeId}/pay`);
  }
}
