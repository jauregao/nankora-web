import { HttpErrorResponse } from '@angular/common/http';
import { inject, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { AdminApi } from './admin-api';

/** Carregando, carregado ou com erro, para as telas da área. Chamar no campo de um componente. */
export function loader<T>() {
  const api = inject(AdminApi);
  const data = signal<T | null>(null);
  const failed = signal(false);
  const missing = signal(false);
  let running: Subscription | undefined;

  return {
    data: data.asReadonly(),
    failed: failed.asReadonly(),
    missing: missing.asReadonly(),
    load(source: Observable<T>, then: (value: T) => T = (value) => value) {
      // Trocar de filtro depressa não deixa a resposta antiga por cima.
      running?.unsubscribe();
      failed.set(false);
      missing.set(false);
      running = source.subscribe({
        next: (value) => data.set(then(value)),
        error: (error: HttpErrorResponse) => {
          if (api.expired(error)) return;
          (error.status === 404 ? missing : failed).set(true);
        },
      });
    },
  };
}
