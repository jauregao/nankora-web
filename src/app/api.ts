import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { SavedConversation } from './chat';

export interface Booking {
  id: string;
  clientName: string;
  startsAt: string;
  endsAt: string;
  status: string;
  /** O pedido que virou esta reserva. */
  orderId: string | null;
}

export interface BookingPage {
  items: Booking[];
  page: number;
  hasNext: boolean;
}

/** A conversa no WhatsApp; o número brasileiro vem sem o código do país. */
export const whatsAppLink = (number: string) => {
  const digits = number.replace(/\D/g, '');
  return `https://wa.me/${digits.length <= 11 ? '55' : ''}${digits}`;
};

export interface Studio {
  slug: string;
  displayName: string;
  bio: string | null;
  timeZone: string;
  bodyParts: string[];
  city?: string | null;
  instagram?: string | null;
  whatsApp?: string | null;
  minimumAge?: number | null;
  faq?: { question: string; answer: string }[] | null;
  policies?: string[] | null;
  page?: PageConfig | null;
  careAfter?: string | null;
  /** O que o estúdio pede antes da sessão. */
  careBefore?: string | null;
  /** Falso quando o estúdio desligou o chat: a página só oferece o formulário. */
  chat?: boolean;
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

export interface Profile {
  displayName: string;
  bio: string | null;
}

export type SectionId =
  'capa' | 'sobre' | 'flashes' | 'galeria' | 'perguntas' | 'politicas' | 'contato';

/** Como a página pública é montada. */
export interface PageConfig {
  sections: { id: SectionId; visible: boolean }[];
  cover: 'texto' | 'foto' | 'dividida';
  font: 'gotica' | 'classica' | 'limpa';
  colors: { background: string; text: string; accent: string };
}

export interface PageState {
  draft: PageConfig;
  published: PageConfig;
  publishedAt: string | null;
  savedAt: string | null;
}

export const defaultPage: PageConfig = {
  sections: (
    ['capa', 'sobre', 'flashes', 'galeria', 'perguntas', 'politicas', 'contato'] as SectionId[]
  ).map((id) => ({ id, visible: true })),
  cover: 'texto',
  font: 'gotica',
  colors: { background: '#0b0a0a', text: '#e8e1d3', accent: '#e10600' },
};

export type FlashStatus = 'Disponivel' | 'Reservado' | 'Vendido';

/** Um flash ou uma foto da galeria; nome, preço, tamanho e situação são só dos flashes. */
export interface ShowcaseItem {
  id: string;
  kind: 'flash' | 'gallery';
  name: string | null;
  price: number | null;
  sizeCm: number | null;
  status: FlashStatus | null;
}

export interface Showcase {
  flashes: ShowcaseItem[];
  gallery: ShowcaseItem[];
}

export const flashStatuses: Record<FlashStatus, string> = {
  Disponivel: 'Disponível',
  Reservado: 'Reservado',
  Vendido: 'Vendido',
};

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
  email?: string | null;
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
  whatsApp?: string | null;
  ownerName?: string | null;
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

  showcase(slug: string) {
    return this.http.get<Showcase>(`/v1/public/${encodeURIComponent(slug)}/showcase`);
  }

  quote(slug: string, request: QuoteRequest) {
    return this.http.post<Quote>(`/v1/public/${encodeURIComponent(slug)}/quotes`, request);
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
  studioPhoto() {
    return this.http.get('/v1/studio/onboarding/photo', { responseType: 'blob' });
  }

  uploadStudioPhoto(file: File) {
    const form = new FormData();
    form.append('photo', file);
    return this.http.put<void>('/v1/studio/onboarding/photo', form);
  }

  deleteStudioPhoto() {
    return this.http.delete<void>('/v1/studio/onboarding/photo');
  }

  submitOnboarding(confirmed: boolean) {
    return this.http.post<MyStudio>('/v1/studio/onboarding/submit', { confirmed });
  }

  bookings(page: number, status?: string) {
    const params: Record<string, string | number> = { page };
    if (status) params['status'] = status;
    return this.http.get<BookingPage>('/v1/bookings', { params });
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
