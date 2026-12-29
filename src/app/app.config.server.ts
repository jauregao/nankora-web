import { ApplicationConfig, REQUEST, inject, mergeApplicationConfig } from '@angular/core';
import { HttpBackend } from '@angular/common/http';
import { RenderMode, ServerRoute, provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { ApiBackend } from './server-api';
import { SITE_HOSTNAME } from './tenant';

/**
 * Só a raiz é montada no servidor: é a página do tatuador (e a home). O resto depende da conta e continua
 * só no navegador.
 */
const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Client },
];

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: HttpBackend, useClass: ApiBackend },
    // As rotas do servidor são lidas uma vez, sem pedido, e guardadas: têm de ser as do site principal. Com
    // as de um estúdio, `/pedir/ana` e `/painel` virariam redirecionamento para a raiz em todos os endereços.
    {
      provide: SITE_HOSTNAME,
      useFactory: () => {
        const request = inject(REQUEST, { optional: true });
        return request ? new URL(request.url).hostname : 'localhost';
      },
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
