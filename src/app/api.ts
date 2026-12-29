import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { SavedConversation } from './chat';

export interface NewBooking {
  clientName: string;
  clientEmail: string;
  startsAt: string;
  endsAt: string;
}

export interface Booking {
  id: string;
  clientName: string;
  startsAt: string;
  endsAt: string;
  status: string;
}

export interface BookingPage {
  items: Booking[];
  page: number;
  hasNext: boolean;
}

export interface Studio {
  slug: string;
  displayName: string;
  bio: string | null;
  timeZone: string;
  bodyParts: string[];
}

export interface QuoteRequest {
  widthCm: number;
  heightCm: number;
  bodyPart: string;
  color: boolean;
  shading: boolean;
}

export interface Quote {
  minPrice: number;
  maxPrice: number;
  estimatedMinutes: number;
}

export const bodyPartNames: Record<string, string> = {
  antebraco: 'Antebraço',
  braco: 'Braço',
  coxa: 'Coxa',
  costas: 'Costas',
  costela: 'Costela',
  mao: 'Mão',
  pe: 'Pé',
  peito: 'Peito',
  perna: 'Perna',
  pescoco: 'Pescoço',
};

export interface ProofStatus {
  tattooerName: string;
  startsAt: string;
  endsAt: string;
  status: string;
  proofDeadline: string;
}

export interface Profile {
  displayName: string;
  bio: string | null;
}

export interface PriceTable {
  pricePerCm2: number;
  minimumPrice: number;
  colorMultiplier: number;
  shadingMultiplier: number;
  cm2PerHour: number;
  rangePercent: number;
  bodyPartMultipliers: Record<string, number>;
}

export interface User {
  name: string;
  /** Só `admin` importa: tatuador é quem tem estúdio. */
  roles: string[];
  logoutUrl: string;
}

export type PilotStatus = 'Pending' | 'Approved' | 'Revoked';

export interface PilotEntry {
  email: string;
  status: PilotStatus;
  requestedAt: string;
  decidedAt: string | null;
  /** Só contagens: a administração não vê os clientes do tatuador. */
  studios: { slug: string; published: boolean; bookings: number; lastBookingAt: string | null }[];
}

export interface MyStudio {
  slug: string;
  displayName: string;
  /** Falso até o formulário de liberação ser enviado. */
  published: boolean;
}

/** Rascunho do formulário: qualquer campo pode faltar. */
export interface OnboardingData {
  displayName?: string | null;
  city?: string | null;
  slug?: string | null;
  instagram?: string | null;
  bio?: string | null;
  minimumAge?: number | null;
  prices?: {
    minimumPrice?: number | null;
    pricePerCm2?: number | null;
    colorExtraPercent?: number | null;
    shadingExtraPercent?: number | null;
    cm2PerHour?: number | null;
    rangePercent?: number | null;
    bodyParts?: Record<string, number> | null;
  } | null;
  deposit?: {
    pixKeyType?: string | null;
    pixKey?: string | null;
    pixName?: string | null;
    type?: string | null;
    value?: number | null;
    deadlineHours?: number | null;
  } | null;
  schedule?: {
    days?: { day: number; from: string; to: string }[] | null;
    lunchFrom?: string | null;
    lunchTo?: string | null;
    breakMinutes?: number | null;
    noticeDays?: number | null;
    replyDays?: number | null;
  } | null;
  care?: { before?: string | null; after?: string | null; warnings?: string | null } | null;
  policies?: {
    reschedule?: string | null;
    cancel?: string | null;
    noShow?: string | null;
    faq?: { question: string; answer: string }[] | null;
  } | null;
}

export interface Onboarding {
  submitted: boolean;
  step: number;
  updatedAt: string | null;
  data: OnboardingData;
}

export interface SlugCheck {
  available: boolean;
  reason: 'invalid' | 'reserved' | 'taken' | null;
  suggestions: string[];
}

export interface PricePreview {
  bodyPart: string;
  widthCm: number;
  heightCm: number;
  minPrice: number;
  maxPrice: number;
  estimatedMinutes: number;
}

/**
 * O gateway recusa alteração com sessão sem este cabeçalho, que outro site não consegue enviar. Vale também na
 * página pública: um tatuador logado manda o cookie junto.
 */
export const csrf: HttpInterceptorFn = (request, next) =>
  next(request.method === 'GET' ? request : request.clone({ setHeaders: { 'X-CSRF': '1' } }));

const decision = () => ({ 'Idempotency-Key': crypto.randomUUID() });

/** Caminhos relativos: em desenvolvimento o proxy do Angular encaminha tudo ao gateway. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  chatSettings(slug: string) {
    return this.http.get<{ captchaSiteKey: string | null }>(
      `/v1/public/${encodeURIComponent(slug)}/chat/config`,
    );
  }

  conversations() {
    return this.http.get<SavedConversation[]>('/v1/studio/assistant/conversations');
  }

  studio(slug: string) {
    return this.http.get<Studio>(`/v1/public/${encodeURIComponent(slug)}`);
  }

  quote(slug: string, request: QuoteRequest) {
    return this.http.post<Quote>(`/v1/public/${encodeURIComponent(slug)}/quotes`, request);
  }

  // O token vai num cabeçalho, para não aparecer em logs.
  proofStatus(token: string) {
    return this.http.get<ProofStatus>('/v1/public/proof', {
      headers: { 'X-Booking-Token': token },
    });
  }

  sendProof(token: string, file: File, idempotencyKey: string) {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<{ status: string }>('/v1/public/proof', body, {
      headers: { 'X-Booking-Token': token, 'Idempotency-Key': idempotencyKey },
    });
  }

  createBooking(slug: string, booking: NewBooking) {
    return this.http.post<Booking>(`/v1/public/${encodeURIComponent(slug)}/bookings`, booking);
  }

  user() {
    return this.http.get<User>('/bff/user');
  }

  myStudio() {
    return this.http.get<MyStudio>('/v1/studio/me');
  }

  /** Primeiro acesso. Pode repetir: a API nunca cria dois. */
  createStudio() {
    return this.http.put<MyStudio>('/v1/studio/me', null);
  }

  pilot() {
    return this.http.get<PilotEntry[]>('/v1/admin/pilot');
  }

  decidePilot(action: 'approve' | 'revoke', email: string) {
    return this.http.post(`/v1/admin/pilot/${action}`, { email });
  }

  onboarding() {
    return this.http.get<Onboarding>('/v1/studio/onboarding');
  }

  saveOnboarding(step: number, data: OnboardingData) {
    return this.http.put<{ updatedAt: string }>('/v1/studio/onboarding', { step, data });
  }

  checkSlug(value: string) {
    return this.http.get<SlugCheck>('/v1/studio/onboarding/slug', { params: { value } });
  }

  previewPrices(prices: NonNullable<OnboardingData['prices']>) {
    return this.http.post<PricePreview>('/v1/studio/onboarding/preview', prices);
  }

  /** Sem a confirmação, a API só diz o que falta. */
  submitOnboarding(confirmed: boolean) {
    return this.http.post<MyStudio>('/v1/studio/onboarding/submit', { confirmed });
  }

  bookings(page: number, status?: string) {
    const params: Record<string, string | number> = { page };
    if (status) params['status'] = status;
    return this.http.get<BookingPage>('/v1/bookings', { params });
  }

  approve(id: string) {
    return this.http.post(`/v1/bookings/${id}/approve`, null, { headers: decision() });
  }

  reject(id: string, reasonCode: string) {
    return this.http.post(`/v1/bookings/${id}/reject`, { reasonCode }, { headers: decision() });
  }

  profile() {
    return this.http.get<Profile>('/v1/studio/profile');
  }

  saveProfile(profile: Profile) {
    return this.http.put<Profile>('/v1/studio/profile', profile);
  }

  priceTable() {
    return this.http.get<PriceTable>('/v1/studio/price-table');
  }

  savePriceTable(table: PriceTable) {
    return this.http.put<PriceTable>('/v1/studio/price-table', table);
  }
}
