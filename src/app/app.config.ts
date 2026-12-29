import { PlatformLocation, registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import {
  ApplicationConfig,
  LOCALE_ID,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { ROUTES, provideRouter, withComponentInputBinding } from '@angular/router';
import { csrf } from './api';
import { routesFor } from './app.routes';
import { slugOf } from './tenant';

registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([csrf])),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    provideRouter([], withComponentInputBinding()),
    // O endereço vem do navegador ou, no servidor, do pedido.
    {
      provide: ROUTES,
      multi: true,
      useFactory: () => routesFor(slugOf(inject(PlatformLocation).hostname)),
    },
    // Cliques feitos antes de a página do servidor ganhar vida são guardados e repetidos.
    provideClientHydration(withEventReplay()),
  ],
};
