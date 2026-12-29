import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type OrderStatus = 'Enviado' | 'InfoPedida' | 'Aprovado' | 'Recusado';

export const orderStatusNames: Record<OrderStatus, string> = {
  Enviado: 'Enviado',
  InfoPedida: 'Informação pedida',
  Aprovado: 'Aprovado',
  Recusado: 'Recusado',
};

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
  messages: { from: 'studio' | 'client'; text: string; at: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderPage {
  items: Order[];
  page: number;
  hasNext: boolean;
  counts: Partial<Record<OrderStatus, number>>;
}

export interface OrderData {
  clientName: string;
  idea: string;
  bodyPart: string;
  widthCm: number;
  heightCm: number;
  color: boolean;
  shading: boolean;
  adultConfirmed: boolean;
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

  received(page: number, status?: OrderStatus) {
    const params: Record<string, string | number> = { page };
    if (status) params['status'] = status;
    return this.http.get<OrderPage>('/v1/studio/orders', { params });
  }

  receivedOne(id: string) {
    return this.http.get<Order>(`/v1/studio/orders/${id}`);
  }

  approve(id: string, price: number, minutes: number, message: string) {
    return this.http.post<Order>(`/v1/studio/orders/${id}/approve`, { price, minutes, message });
  }

  ask(id: string, text: string) {
    return this.http.post<Order>(`/v1/studio/orders/${id}/ask`, { text });
  }

  reject(id: string, text: string) {
    return this.http.post<Order>(`/v1/studio/orders/${id}/reject`, { text });
  }
}
