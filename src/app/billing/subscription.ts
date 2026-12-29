import { Injectable, signal } from '@angular/core';

/**
 * Situação da assinatura do estúdio (quadros F13 a F17 e F19). A cobrança é do MVP 2: nada a consulta ainda e o
 * valor é sempre `unavailable`. A integração passa a alimentar este sinal.
 */
export type SubscriptionState = 'unavailable' | 'trial' | 'active' | 'overdue' | 'restricted';

@Injectable({ providedIn: 'root' })
export class Subscription {
  readonly state = signal<SubscriptionState>('unavailable');
}
