import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

export type StudioStatus = 'online' | 'draft' | 'suspended' | 'revoked';

export const statusNames: Record<StudioStatus, string> = {
  online: 'No ar',
  draft: 'Em preparação',
  suspended: 'Suspenso',
  revoked: 'Sem convite',
};

export const actionNames: Record<string, string> = {
  signed_in: 'Entrou',
  studio_suspended: 'Suspendeu o estúdio',
  studio_reactivated: 'Reativou o estúdio',
  pilot_approved: 'Liberou o acesso ao piloto',
  pilot_revoked: 'Revogou o acesso ao piloto',
  dead_letters_replayed: 'Reprocessou a fila morta',
  published: 'Página publicada',
};

export interface AdminUser {
  name: string;
  email: string | null;
  logoutUrl: string;
}

export interface AdminOpenSession {
  id: string;
  current: boolean;
  browser: string;
  os: string;
  mobile: boolean;
  ip: string;
  started: string;
  lastAccess: string;
}

export interface AdminFactor {
  id: string;
  type: string;
  label: string | null;
  created: string;
  remaining: number | null;
  total: number | null;
}

/** `signIns` nulo: a conta não pode ler os eventos do Keycloak. */
export interface AdminSecurity {
  sessions: AdminOpenSession[];
  factors: AdminFactor[];
  signIns:
    | { at: string; refused: boolean; method: string | null; ip: string; attempts: number }[]
    | null;
}

/** `messages` nulo: o serviço não respondeu. */
export interface DeadLetterQueue {
  name: string;
  messages: number | null;
  /** Quando a mais antiga foi enviada, e o tipo do erro mais frequente. */
  oldest?: string | null;
  reason?: string | null;
}

export interface Overview {
  studios: Record<StudioStatus, number>;
  pilotPending: number;
  deadLetters: DeadLetterQueue[];
  at: string;
}

export interface StudioItem {
  id: string;
  name: string;
  owner: string | null;
  slug: string;
  status: StudioStatus;
  since: string | null;
}

export interface StudioList {
  items: StudioItem[];
  counts: Record<StudioStatus, number>;
  page: number;
  hasNext: boolean;
  total: number;
}

export interface StudioDetail {
  id: string;
  name: string;
  owner: string | null;
  email: string;
  slug: string;
  city: string | null;
  status: StudioStatus;
  publishedAt: string | null;
  blockedAt: string | null;
  timeline: { kind: string; at: string; reason: string | null }[];
}

export interface AuditEntry {
  at: string;
  byYou: boolean;
  action: string;
  studioId: string | null;
  subject: string;
  reason: string | null;
}

export interface AuditFilter {
  days: number;
  action: string;
  studio: string;
}

export interface SystemStatus {
  at: string;
  /** `up` nulo: não há como verificar. */
  services: { name: string; up: boolean | null }[];
  deadLetters: DeadLetterQueue[];
  assistantUse: { studio: string; messages: number }[] | null;
}

export interface PilotEntry {
  email: string;
  status: 'Pending' | 'Approved' | 'Revoked';
  requestedAt: string;
  decidedAt: string | null;
  /** Só contagens: a administração não vê os clientes do tatuador. */
  studios: { slug: string; published: boolean; bookings: number; lastBookingAt: string | null }[];
}

export const stepUpRequired = 'urn:nankora:step-up-required';

/** A administração tem sessão própria: um 401 aqui encerra a área, não a conta do site. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  /** A sessão acabou enquanto a tela estava aberta. */
  readonly ended = signal(false);

  /** Verdadeiro se o erro era de sessão e já foi tratado. */
  expired(error: HttpErrorResponse) {
    if (error.status !== 401 || error.error?.type === stepUpRequired) return false;
    this.ended.set(true);
    return true;
  }

  security() {
    return this.http.get<AdminSecurity>('/bff/admin/security');
  }

  /** Sem `id`, encerra todas as sessões menos a atual. */
  endSessions(id?: string) {
    return this.http.delete(`/bff/admin/security/sessions${id ? `/${encodeURIComponent(id)}` : ''}`);
  }

  user() {
    return this.http.get<AdminUser>('/bff/admin/user');
  }

  /** Registra a entrada na auditoria, uma vez por login. */
  session() {
    return this.http.post('/v1/admin/session', null);
  }

  overview() {
    return this.http.get<Overview>('/v1/admin/overview');
  }

  studios(status: string, q: string, page: number) {
    const params: Record<string, string | number> = { page };
    if (status) params['status'] = status;
    if (q) params['q'] = q;
    return this.http.get<StudioList>('/v1/admin/studios', { params });
  }

  studioNames() {
    return this.http.get<{ id: string; name: string }[]>('/v1/admin/studios/names');
  }

  studio(id: string) {
    return this.http.get<StudioDetail>(`/v1/admin/studios/${encodeURIComponent(id)}`);
  }

  suspend(id: string, reason: string, confirm: string) {
    return this.http.post(`/v1/admin/studios/${encodeURIComponent(id)}/suspend`, { reason, confirm });
  }

  unsuspend(id: string, reason: string) {
    return this.http.post(`/v1/admin/studios/${encodeURIComponent(id)}/unsuspend`, { reason });
  }

  audit(filter: AuditFilter, page: number) {
    return this.http.get<{ items: AuditEntry[]; page: number; hasNext: boolean }>(
      '/v1/admin/audit',
      { params: { ...auditParams(filter), page } },
    );
  }

  auditCsv(filter: AuditFilter) {
    return this.http.get('/v1/admin/audit.csv', {
      params: auditParams(filter),
      responseType: 'blob',
    });
  }

  system() {
    return this.http.get<SystemStatus>('/v1/admin/system');
  }

  replay(queue: string) {
    return this.http.post<{ messages: number }>(
      `/v1/admin/system/dead-letters/${encodeURIComponent(queue)}/replay`,
      null,
    );
  }

  pilot() {
    return this.http.get<PilotEntry[]>('/v1/admin/pilot');
  }

  decidePilot(action: 'approve' | 'revoke', email: string) {
    return this.http.post(`/v1/admin/pilot/${action}`, { email });
  }
}

const auditParams = ({ days, action, studio }: AuditFilter) => ({
  days,
  ...(action ? { action } : {}),
  ...(studio ? { studio } : {}),
});
