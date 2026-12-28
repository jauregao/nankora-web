import { HttpErrorResponse } from '@angular/common/http';
import { inject, signal } from '@angular/core';
import { Api, User } from './api';

/** Quem está logado nas telas do tatuador. Chamar no contexto de injeção do componente. */
export function session(onUser: () => void) {
  const user = signal<User | null>(null);
  const signedOut = signal(false);
  const failed = signal(false);
  const expired = () => {
    user.set(null);
    signedOut.set(true);
  };

  inject(Api)
    .user()
    .subscribe({
      next: (value) => {
        user.set(value);
        onUser();
      },
      error: (error: HttpErrorResponse) => (error.status === 401 ? signedOut : failed).set(true),
    });

  return { user, signedOut, failed, expired };
}
