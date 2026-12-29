import { DOCUMENT, inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { PanelLayout } from './layouts/panel-layout';
import { AdminPage } from './pages/admin-page';
import { AssistantPage } from './pages/assistant-page';
import { PublicLayout } from './layouts/public-layout';
import { ChatPage } from './pages/chat-page';
import { HomePage } from './pages/home-page';
import { LegalPage } from './pages/legal-page';
import { LoginPage } from './pages/login-page';
import { PricesPage } from './pages/prices-page';
import { RegisterPage } from './pages/register-page';
import { OrderPage } from './pages/order-page';
import { mainUrl, studioUrl } from './tenant';

/** Links antigos (`/ana`) continuam valendo: levam para `ana.<domínio>`. */
const toStudioHost: CanActivateFn = (route) => {
  const location = inject(DOCUMENT).location;
  const url = studioUrl(route.paramMap.get('slug')!.toLowerCase(), location);
  if (!url) return inject(Router).parseUrl('/');
  location.replace(url);
  return false;
};

/** Na página do tatuador, pedido e login só levam ao site principal, onde fica a conta. */
const toMainHost =
  (path: string): CanActivateFn =>
  () => {
    const location = inject(DOCUMENT).location;
    location.replace(mainUrl(location, path));
    return false;
  };

// As telas de quem tem conta só descem quando são abertas: o pacote inicial é o da home e da página pública.
/** O endereço decide o site: `slug` é a página de um tatuador; `null`, a home e a área dele. */
export function routesFor(slug: string | null): Routes {
  if (slug) {
    return [
      {
        path: '',
        component: PublicLayout,
        data: { slug },
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () => import('./pages/booking-page').then((m) => m.BookingPage),
            data: { slug },
          },
          { path: 'pedir', canActivate: [toMainHost(`/pedir/${slug}`)], children: [] },
          {
            path: 'login',
            canActivate: [toMainHost(`/login?returnUrl=/pedir/${slug}`)],
            children: [],
          },
          {
            path: 'register',
            canActivate: [toMainHost(`/register?returnUrl=/pedir/${slug}`)],
            children: [],
          },
        ],
      },
      { path: '**', redirectTo: '' },
    ];
  }

  return [
    {
      path: 'painel',
      component: PanelLayout,
      children: [
        {
          path: '',
          pathMatch: 'full',
          loadComponent: () => import('./pages/panel-page').then((m) => m.PanelPage),
        },
        {
          path: 'calendario',
          loadComponent: () => import('./pages/panel/calendar-page').then((m) => m.CalendarPage),
        },
        {
          path: 'orcamentos',
          loadComponent: () => import('./pages/orders-page').then((m) => m.OrdersPage),
        },
        {
          path: 'orcamentos/:id',
          loadComponent: () => import('./pages/studio-order-page').then((m) => m.StudioOrderPage),
        },
        {
          path: 'faturamento',
          loadComponent: () => import('./pages/panel/billing-page').then((m) => m.BillingPage),
        },
        {
          path: 'faturamento/taxa',
          loadComponent: () => import('./pages/panel/fee-page').then((m) => m.FeePage),
        },
        {
          path: 'configuracoes/taxa',
          loadComponent: () =>
            import('./pages/panel/fee-settings-page').then((m) => m.FeeSettingsPage),
        },
        {
          path: 'configuracoes',
          loadComponent: () => import('./pages/panel/settings-page').then((m) => m.SettingsPage),
        },
        {
          path: 'flashes',
          loadComponent: () => import('./pages/panel/showcase-page').then((m) => m.ShowcasePage),
        },
        {
          path: 'pagina',
          loadComponent: () => import('./pages/panel/page-editor').then((m) => m.PageEditor),
        },
        { path: 'precos', component: PricesPage },
        { path: 'assistente', component: AssistantPage },
      ],
    },
    { path: 'admin', component: AdminPage },
    // A home tem cabeçalho e rodapé próprios e ocupa a largura toda.
    { path: '', pathMatch: 'full', component: HomePage },
    { path: 'termos', component: LegalPage, data: { document: 'termos' } },
    { path: 'privacidade', component: LegalPage, data: { document: 'privacidade' } },
    {
      path: '',
      component: PublicLayout,
      children: [
        { path: 'login', component: LoginPage },
        { path: 'register', component: RegisterPage },
        { path: 'pedir/:slug', component: OrderPage },
        { path: 'pedir/:slug/chat', component: ChatPage },
        {
          path: 'meus-dados',
          loadComponent: () => import('./pages/my-data-page').then((m) => m.MyDataPage),
        },
        {
          path: 'meus-pedidos',
          loadComponent: () => import('./pages/my-orders-page').then((m) => m.MyOrdersPage),
        },
        {
          path: 'meus-pedidos/:id',
          loadComponent: () => import('./pages/my-order-page').then((m) => m.MyOrderPage),
        },
        {
          path: 'meus-pedidos/:id/cuidados',
          loadComponent: () => import('./pages/care-page').then((m) => m.CarePage),
        },
        {
          path: 'meus-pedidos/:id/horario',
          loadComponent: () => import('./pages/schedule-page').then((m) => m.SchedulePage),
        },
        { path: ':slug', canActivate: [toStudioHost], children: [] },
      ],
    },
    { path: '**', redirectTo: '' },
  ];
}
