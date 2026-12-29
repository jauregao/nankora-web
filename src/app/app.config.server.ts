import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { HttpBackend } from '@angular/common/http';
import { RenderMode, ServerRoute, provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { ApiBackend } from './server-api';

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
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
