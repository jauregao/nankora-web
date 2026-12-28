import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { csrf } from './api';
import { routesFor } from './app.routes';
import { slugOf } from './tenant';

registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([csrf])),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    provideRouter(routesFor(slugOf(location.hostname)), withComponentInputBinding()),
  ],
};
