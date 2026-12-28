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

export interface User {
  name: string;
  logoutUrl: string;
}

/** Caminhos relativos: em desenvolvimento o proxy do Angular encaminha tudo ao gateway. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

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
