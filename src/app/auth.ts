/**
 * Endereços de entrada no gateway (BFF). `email` é o que a pessoa já digitou: o Keycloak preenche o campo com
 * ele (`login_hint`). Só o cadastro aceita.
 */
export function loginUrl(returnUrl: string) {
  return `/bff/login?returnUrl=${path(returnUrl)}`;
}

export function registerUrl(returnUrl: string, email?: string) {
  const hint = email ? `&login_hint=${encodeURIComponent(email)}` : '';
  return `/bff/register?returnUrl=${path(returnUrl)}${hint}`;
}

/** As barras ficam legíveis; o resto é escapado para não virar outro parâmetro. */
function path(returnUrl: string) {
  return encodeURIComponent(returnUrl).replaceAll('%2F', '/');
}
