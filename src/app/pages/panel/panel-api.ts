import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { OnboardingData, PageConfig, PageState, Showcase, ShowcaseItem } from '../../api';
import { HomeFee } from './fee-api';

export interface Session {
  id: string;
  orderId: string;
  clientName: string;
  title: string;
  bodyPart: string;
  number: number;
  total: number;
  /** EmAnalise, Confirmada, Recusada, Concluida ou Falta. */
  status: string;
  startsAt: string;
  endsAt: string;
  deposit: number | null;
  proposedStartsAt: string | null;
}

export interface Block {
  id: string;
  startsAt: string;
  endsAt: string;
  note: string | null;
}

export interface Calendar {
  month: string;
  timeZone: string;
  sessions: Session[];
  blocks: Block[];
}

export interface Home {
  slug: string;
  studioName: string;
  now: string;
  /** Há pedido em andamento, mesmo sem nada nesta semana. */
  openOrders: boolean;
  proofs: {
    orderId: string;
    clientName: string;
    deposit: number | null;
    submittedAt: string;
    startsAt: string;
  }[];
  orders: {
    orderId: string;
    clientName: string;
    title: string;
    bodyPart: string;
    expiresAt: string;
  }[];
  today: Session[];
  week: { total: number; confirmed: number; awaitingDeposit: number; expected: number };
  /** Só com a taxa do estúdio ligada. */
  fee?: HomeFee | null;
}

export interface Billing {
  from: string;
  to: string;
  total: number;
  groups: { status: 'aguardando' | 'confirmado' | 'realizado'; sessions: number; value: number }[];
  clients: { name: string; sessions: number; total: number; lastSession: string }[];
}

export interface Settings {
  slug: string;
  data: OnboardingData;
}

/** Os e-mails que o tatuador escolhe receber. */
export interface EmailChoices {
  newOrder: boolean;
  proofSubmitted: boolean;
  proofReminder: boolean;
  changes: boolean;
  agendaSummary: boolean;
}

export interface Preferences {
  chatEnabled: boolean;
  emails: EmailChoices;
}

export type Section = 'profile' | 'deposit' | 'schedule' | 'rules';

/** As rotas do painel que só o tatuador usa. */
@Injectable({ providedIn: 'root' })
export class PanelApi {
  private readonly http = inject(HttpClient);

  home() {
    return this.http.get<Home>('/v1/studio/home');
  }

  calendar(month: string) {
    return this.http.get<Calendar>('/v1/studio/calendar', { params: { month } });
  }

  billing(from: string, to: string) {
    return this.http.get<Billing>('/v1/studio/billing', { params: { from, to } });
  }

  settings() {
    return this.http.get<Settings>('/v1/studio/settings');
  }

  saveSettings(section: Section, data: OnboardingData) {
    return this.http.put<Settings>(`/v1/studio/settings/${section}`, data);
  }

  preferences() {
    return this.http.get<Preferences>('/v1/studio/preferences');
  }

  savePreferences(preferences: Preferences) {
    return this.http.put<Preferences>('/v1/studio/preferences', preferences);
  }

  deleteStudio(confirm: string) {
    return this.http.post('/v1/studio/data/delete', { confirm });
  }

  showcase() {
    return this.http.get<Showcase>('/v1/studio/showcase');
  }

  addShowcase(form: FormData) {
    return this.http.post<ShowcaseItem>('/v1/studio/showcase', form);
  }

  changeFlash(id: string, form: FormData) {
    return this.http.put<ShowcaseItem>(`/v1/studio/showcase/${id}`, form);
  }

  removeShowcase(id: string) {
    return this.http.delete<void>(`/v1/studio/showcase/${id}`);
  }

  page() {
    return this.http.get<PageState>('/v1/studio/page');
  }

  savePage(config: PageConfig) {
    return this.http.put<PageState>('/v1/studio/page', config);
  }

  publishPage() {
    return this.http.post<PageState>('/v1/studio/page/publish', null);
  }

  slots(date: string, minutes: number) {
    return this.http.get<string[]>('/v1/studio/slots', { params: { date, minutes } });
  }

  reschedule(sessionId: string, startsAt: string) {
    return this.http.post(`/v1/studio/sessions/${sessionId}/reschedule`, { startsAt });
  }

  cancel(sessionId: string, reason: string) {
    return this.http.post(`/v1/studio/sessions/${sessionId}/cancel`, { reason });
  }

  finish(sessionId: string, how: 'complete' | 'no-show') {
    return this.http.post(`/v1/studio/sessions/${sessionId}/${how}`, null);
  }

  addSession(orderId: string, startsAt: string) {
    return this.http.post(`/v1/studio/orders/${orderId}/sessions`, { startsAt });
  }

  block(from: string, to: string, fromTime: string, toTime: string, note: string) {
    return this.http.post('/v1/studio/blocks', { from, to, fromTime, toTime, note });
  }

  unblock(id: string) {
    return this.http.delete(`/v1/studio/blocks/${id}`);
  }
}
