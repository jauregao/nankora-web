import { PlatformLocation } from '@angular/common';
import { Signal, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Showcase, Studio } from '../api';

/** Buscadores e mensageiros cortam perto disso. */
const limit = 160;

/**
 * Título, descrição e imagem da página do tatuador, para a busca e a prévia do link. Só usa o que o estúdio
 * publicou. Chamado no construtor da tela.
 */
export function useLinkPreview(
  studio: Signal<Studio | null>,
  showcase: Signal<Showcase | null>,
  slug: Signal<string>,
) {
  const title = inject(Title);
  const meta = inject(Meta);
  const location = inject(PlatformLocation);

  const tag = (key: 'name' | 'property', name: string, content: string | null) => {
    if (content) meta.updateTag({ [key]: name, content });
    else meta.removeTag(`${key}="${name}"`);
  };

  effect(() => {
    const value = studio();
    if (!value) return;
    const { protocol, hostname, port } = location;
    const origin = `${protocol}//${hostname}${port ? `:${port}` : ''}`;
    const heading = value.city
      ? `${value.displayName} · Tatuagem em ${value.city}`
      : value.displayName;
    const text = (
      value.bio?.trim() ||
      `Página de ${value.displayName}${value.city ? `, tatuagem em ${value.city}` : ''}.`
    ).replace(/\s+/g, ' ');
    const description = text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text;
    // A mesma foto da capa: a galeria primeiro, depois os flashes.
    const photo = showcase()?.gallery[0] ?? showcase()?.flashes[0];
    const image = photo ? `${origin}/v1/public/${slug()}/showcase/${photo.id}/photo` : null;

    title.setTitle(heading);
    tag('name', 'description', description);
    tag('property', 'og:type', 'website');
    tag('property', 'og:site_name', 'Nankora');
    tag('property', 'og:locale', 'pt_BR');
    tag('property', 'og:title', heading);
    tag('property', 'og:description', description);
    tag('property', 'og:url', `${origin}/`);
    tag('property', 'og:image', image);
    tag('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
  });
}
