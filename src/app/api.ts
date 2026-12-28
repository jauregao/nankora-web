import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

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
  roles: ('tatuador' | 'cliente')[];
  logoutUrl: string;
}

export interface MyStudio {
  slug: string;
  displayName: string;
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
