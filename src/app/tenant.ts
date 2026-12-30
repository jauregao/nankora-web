import { PlatformLocation } from '@angular/common';
import { InjectionToken, inject } from '@angular/core';

/** O endereço que decide o site: no navegador, o da barra; no servidor, o do pedido. */
export const SITE_HOSTNAME = new InjectionToken<string>('SITE_HOSTNAME', {
  providedIn: 'root',
  factory: () => inject(PlatformLocation).hostname,
});

/** Domínios do produto: `<slug>.` na frente é a página de um tatuador; sem nada, a home e a área dele. */
const domains = ['nankora.localhost', 'nankora.app'];

export function slugOf(hostname: string): string | null {
  const domain = domains.find((d) => hostname.endsWith(`.${d}`));
  if (!domain) return null;
  const label = hostname.slice(0, -domain.length - 1);
  return label === 'www' || label.includes('.') ? null : label;
}

/** Caminho no site principal a partir da página de um tatuador: `ana.<domínio>` vira `<domínio>`. */
export function mainUrl(
  { protocol, hostname, port }: Pick<Location, 'protocol' | 'hostname' | 'port'>,
  path: string,
): string {
  const slug = slugOf(hostname);
  const main = slug ? hostname.slice(slug.length + 1) : hostname;
  return `${protocol}//${main}${port ? `:${port}` : ''}${path}`;
}

/** Endereço da página de um tatuador a partir de qualquer endereço do site. `null` se não der para montar. */
export function studioUrl(
  slug: string,
  { protocol, hostname, port }: Pick<Location, 'protocol' | 'hostname' | 'port'>,
): string | null {
  const current = slugOf(hostname);
  const domain = current ? hostname.slice(current.length + 1) : hostname.replace(/^www\./, '');
  if (!domains.includes(domain) || !/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) return null;
  return `${protocol}//${slug}.${domain}${port ? `:${port}` : ''}/`;
}
