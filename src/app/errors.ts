import { HttpErrorResponse } from '@angular/common/http';

/** Traduz a resposta da API em frases para a tela. Os erros de validação já vêm escritos por ela. */
export function messages(error: HttpErrorResponse, fallback: string): string[] {
  if (error.status === 400 && error.error?.errors) {
    return Object.values(error.error.errors as Record<string, string[]>).flat();
  }
  if (error.status === 429) return ['Muitas tentativas. Espere um minuto.'];
  return [fallback];
}
