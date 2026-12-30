import { mainUrl, slugOf } from './tenant';

type Address = Pick<Location, 'protocol' | 'hostname' | 'port'>;

/**
 * Endereços de entrada no gateway (BFF). Na página de um tatuador eles vão para o site principal, o único
 * cadastrado no Keycloak, com a volta para onde a pessoa estava (ADR 0037).
 */
export function loginUrl(location: Address, returnUrl: string) {
  return gateway(location, '/bff/login?returnUrl=', returnUrl);
}

/** `email` é o que a pessoa já digitou: o Keycloak preenche o campo com ele (`login_hint`). */
export function registerUrl(location: Address, returnUrl: string, email?: string) {
  const hint = email ? `&login_hint=${encodeURIComponent(email)}` : '';
  return gateway(location, '/bff/register?returnUrl=', returnUrl) + hint;
}

/** O link de saída que o gateway deu; na página de um tatuador, a pessoa volta para ela. */
export function logoutUrl(location: Address, url: string, returnUrl = '/') {
  return slugOf(location.hostname) ? gateway(location, `${url}&returnUrl=`, returnUrl) : url;
}

function gateway(location: Address, start: string, returnUrl: string) {
  if (!slugOf(location.hostname)) return `${start}${encode(returnUrl)}`;
  const { protocol, hostname, port } = location;
  const back = returnUrl.startsWith('/')
    ? `${protocol}//${hostname}${port ? `:${port}` : ''}${returnUrl}`
    : returnUrl;
  return mainUrl(location, `${start}${encode(back)}`);
}

/** As barras ficam legíveis; o resto é escapado para não virar outro parâmetro. */
function encode(returnUrl: string) {
  return encodeURIComponent(returnUrl).replaceAll('%2F', '/');
}
