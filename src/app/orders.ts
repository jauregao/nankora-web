import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type OrderStatus =
  | 'Enviado'
  | 'InfoPedida'
  | 'Aprovado'
  | 'Recusado'
  | 'Desistido'
  | 'EmAnalise'
  | 'ComprovanteRecusado'
  | 'Confirmada'
  | 'Vencido'
  | 'Expirado'
  | 'Concluido'
  | 'Falta';

export const orderStatusNames: Record<OrderStatus, string> = {
  Enviado: 'Enviado',
  InfoPedida: 'Informação pedida',
  Aprovado: 'Aprovado',
  Recusado: 'Recusado',
  Desistido: 'Recusado por você',
  EmAnalise: 'Comprovante em análise',
  ComprovanteRecusado: 'Comprovante recusado',
  Confirmada: 'Confirmado',
  Vencido: 'Vencido',
  Expirado: 'Expirado',
  Concluido: 'Concluído',
  Falta: 'Falta',
};

/** A reserva do pedido. Os horários vêm com o fuso do estúdio. */
export interface OrderBooking {
  id: string;
  status: string;
  startsAt: string;
  endsAt: string;
  deposit: number | null;
  proofDeadline: string;
  rejectionNote: string | null;
  sessionNumber: number;
  proposedStartsAt: string | null;
  proposedEndsAt: string | null;
}

export interface Availability {
  minutes: number;
  timeZone: string;
  deposit: { amount: number; pixKeyType: string; pixKey: string; pixName: string };
  days: { date: string; starts: string[] }[];
}

export interface Order {
  id: string;
  studioSlug: string;
  studioName: string;
  clientName: string;
  clientEmail: string;
  idea: string;
  bodyPart: string;
  widthCm: number;
  heightCm: number;
  color: boolean;
  shading: boolean;
  minPrice: number;
  maxPrice: number;
  estimatedMinutes: number;
  status: OrderStatus;
  price: number | null;
  minutes: number | null;
  note: string | null;
  photos: number;
  messages: { from: 'studio' | 'client' | 'decline'; text: string; at: string }[];
  createdAt: string;
  updatedAt: string;
  /** Até quando dá para marcar, com o pedido aprovado. */
  bookBy: string | null;
  booking: OrderBooking | null;
  /** Em quantas sessões o preço se divide. */
  sessions: number;
  history: OrderBooking[];
  phone?: string | null;
  birthDate?: string | null;
  /** Nome civil, quando há nome social. O estúdio só recebe para conferir o comprovante. */
  legalName?: string | null;
  /** O prazo do comprovante passou e o horário voltou para a agenda. */
  released?: boolean;
}

export interface OrderPage {
  items: Order[];
  page: number;
  hasNext: boolean;
  counts: Partial<Record<OrderStatus, number>>;
}

export interface OrderData {
  /** Nome civil. */
  clientName: string;
  socialName: string;
  phone: string;
  birthDate: string;
  idea: string;
  bodyPart: string;
  widthCm: number;
  heightCm: number;
  color: boolean;
  shading: boolean;
}

/** Os mesmos limites da API. */
export const maxPhotos = 3;
export const maxPhotoBytes = 5 * 1024 * 1024;

/** Por que a foto não serve, ou nada. */
export function photoProblem(file: File): string | null {
  if (file.type !== 'image/jpeg' && file.type !== 'image/png')
    return `${file.name} não é JPG nem PNG.`;
  if (file.size > maxPhotoBytes) return `${file.name} passa de 5 MB.`;
  return null;
}

/** Comprovante: JPG, PNG ou PDF de até 5 MB. */
export function proofProblem(file: File): string | null {
  if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type))
    return `${file.name} não é JPG, PNG nem PDF.`;
  if (file.size > maxPhotoBytes) return `${file.name} passa de 5 MB.`;
  return null;
}

const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// A data e a hora são lidas como estão escritas, no fuso do estúdio, e não no do aparelho.

/** "Ter, 12/01" */
export function studioDay(instant: string) {
  const day = new Date(`${instant.slice(0, 10)}T00:00:00Z`).getUTCDay();
  return `${weekDays[day]}, ${instant.slice(8, 10)}/${instant.slice(5, 7)}`;
}

export const studioTime = (instant: string) => instant.slice(11, 16);

const months = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const longWeekDays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export const monthName = (date: string) => months[Number(date.slice(5, 7)) - 1];
/** "8 de dezembro" */
export const longDate = (date: string) => `${Number(date.slice(8, 10))} de ${monthName(date)}`;
export const weekDayName = (date: string) =>
  longWeekDays[new Date(`${date.slice(0, 10)}T00:00:00Z`).getUTCDay()];
/** "14h" ou "14h30" */
export const hourLabel = (instant: string) =>
  `${Number(instant.slice(11, 13))}h${instant.slice(14, 16) === '00' ? '' : instant.slice(14, 16)}`;
/** "12/01" */
export const shortDate = (instant: string) => `${instant.slice(8, 10)}/${instant.slice(5, 7)}`;

/** "R$ 612", e com centavos só quando há. */
export const money = (value: number) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);

/** O pedido não tem título: é o começo da ideia. */
export function orderTitle(idea: string) {
  const first = idea.split(/[.!?\n]/)[0].trim() || idea.trim();
  return first.length <= 48 ? first : `${first.slice(0, 47).replace(/\s+\S*$/, '')}…`;
}

/** "3 horas", para o texto que o cliente lê. */
export function hoursText(minutes: number) {
  if (minutes % 60) return duration(minutes);
  return minutes === 60 ? '1 hora' : `${minutes / 60} horas`;
}

export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours} h` : '', rest ? `${rest} min` : ''].filter(Boolean).join(' ');
}

@Injectable({ providedIn: 'root' })
export class Orders {
  private readonly http = inject(HttpClient);

  create(slug: string, data: OrderData, photos: File[], idempotencyKey: string) {
    const body = new FormData();
    body.append('data', JSON.stringify(data));
    for (const photo of photos) body.append('photos', photo);
    return this.http.post<Order>(`/v1/orders/${encodeURIComponent(slug)}`, body, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  mine() {
    return this.http.get<Order[]>('/v1/orders');
  }

  one(id: string) {
    return this.http.get<Order>(`/v1/orders/${id}`);
  }

  reply(id: string, text: string, photos: File[]) {
    const body = new FormData();
    body.append('text', text);
    for (const photo of photos) body.append('photos', photo);
    return this.http.post<Order>(`/v1/orders/${id}/reply`, body);
  }

  availability(id: string) {
    return this.http.get<Availability>(`/v1/orders/${id}/availability`);
  }

  book(id: string, startsAt: string, file: File, idempotencyKey: string) {
    const body = new FormData();
    body.append('startsAt', startsAt);
    body.append('file', file);
    return this.http.post<Order>(`/v1/orders/${id}/booking`, body, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  resubmit(id: string, file: File, idempotencyKey: string) {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<Order>(`/v1/orders/${id}/proof`, body, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  confirmBooking(bookingId: string) {
    return this.http.post(`/v1/bookings/${bookingId}/approve`, null, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  }

  refuseProof(bookingId: string, text: string) {
    return this.http.post(
      `/v1/bookings/${bookingId}/reject`,
      { text },
      { headers: { 'Idempotency-Key': crypto.randomUUID() } },
    );
  }

  received(page: number, statuses: OrderStatus[] = []) {
    const params: Record<string, string | number> = { page };
    if (statuses.length) params['status'] = statuses.join(',');
    return this.http.get<OrderPage>('/v1/studio/orders', { params });
  }

  receivedOne(id: string) {
    return this.http.get<Order>(`/v1/studio/orders/${id}`);
  }

  approve(id: string, price: number, minutes: number, message: string, sessions = 1) {
    return this.http.post<Order>(`/v1/studio/orders/${id}/approve`, {
      price,
      minutes,
      message,
      sessions,
    });
  }

  ask(id: string, text: string) {
    return this.http.post<Order>(`/v1/studio/orders/${id}/ask`, { text });
  }

  reject(id: string, text: string) {
    return this.http.post<Order>(`/v1/studio/orders/${id}/reject`, { text });
  }

  decline(id: string, reason: string) {
    return this.http.post<Order>(`/v1/orders/${id}/decline`, { text: reason });
  }

  cancelSession(id: string, sessionId: string) {
    return this.http.post<Order>(`/v1/orders/${id}/cancel`, { sessionId });
  }

  /** Os dias em que a sessão marcada pode ir parar. */
  moveSlots(id: string, sessionId: string) {
    return this.http.get<Availability>(`/v1/orders/${id}/move`, { params: { sessionId } });
  }

  move(id: string, sessionId: string, startsAt: string) {
    return this.http.post<Order>(`/v1/orders/${id}/move`, { sessionId, startsAt });
  }

  answerReschedule(id: string, sessionId: string, accept: boolean) {
    return this.http.post<Order>(`/v1/orders/${id}/reschedule`, { sessionId, accept });
  }
}
