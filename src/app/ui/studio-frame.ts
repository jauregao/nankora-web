import { PlatformLocation } from '@angular/common';
import { inject, signal } from '@angular/core';
import { Api, Studio, User } from '../api';
import { logoutUrl } from '../auth';
import { slugOf } from '../tenant';
import { FrameView, useFrame } from './frame';
import { studioTheme } from './theme';

/**
 * Nas telas do cliente que não são de um pedido só: na página de um tatuador, o cabeçalho leva o nome e as
 * cores do estúdio, com a saída. No site principal, fica o cabeçalho do Nankora. Chamado no construtor.
 */
export function useStudioFrame(base: FrameView = {}) {
  const location = inject(PlatformLocation);
  const api = inject(Api);
  const slug = slugOf(location.hostname);
  const studio = signal<Studio | null>(null);
  const user = signal<User | null>(null);

  if (slug) {
    api.studio(slug).subscribe({ next: (value) => studio.set(value), error: () => {} });
    api.user().subscribe({ next: (value) => user.set(value), error: () => {} });
  }
  useFrame(() => {
    const found = studio();
    const signed = user();
    if (!found) return base;
    return {
      ...base,
      studio: found.displayName,
      theme: studioTheme(found.page),
      link: signed ? { label: 'Sair', href: logoutUrl(location, signed.logoutUrl) } : undefined,
    };
  });
  return { slug, studio };
}
