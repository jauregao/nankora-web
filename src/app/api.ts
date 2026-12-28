import { HttpClient } from '@angular/common/http';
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

export interface User {
  name: string;
  logoutUrl: string;
}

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

  bookings(page: number) {
    return this.http.get<BookingPage>('/v1/bookings', { params: { page } });
  }
}
