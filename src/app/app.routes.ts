import { DOCUMENT, inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { loginUrl, registerUrl } from './auth';
import { PublicLayout } from './layouts/public-layout';
import { HomePage } from './pages/home-page';
import { mainUrl, studioUrl } from './tenant';

/** Links antigos (`/ana`) continuam valendo: levam para `ana.<domínio>`. */
const toStudioHost: CanActivateFn = (route) => {
  const location = inject(DOCUMENT).location;
  const url = studioUrl(route.paramMap.get('slug')!.toLowerCase(), location);
  if (!url) return inject(Router).parseUrl('/');
  location.replace(url);
  return false;
};

/** Na página do tatuador, login e documentos só levam ao site principal. */
const toMainHost =
  (path: string): CanActivateFn =>
  () => {
    const location = inject(DOCUMENT).location;
    location.replace(mainUrl(location, path));
    return false;
  };

/** O pedido mora na página do estúdio dele: de outro endereço, a pessoa é levada até lá. */
const toOwnHost =
  (current: string | null): CanActivateFn =>
  (route) => {
    const slug = route.paramMap.get('slug')!.toLowerCase();
    const location = inject(DOCUMENT).location;
    const url = slug === current ? null : studioUrl(slug, location);
    if (!url) return true;
    const rest = route.url.map((segment) => encodeURIComponent(segment.path)).join('/');
    location.replace(url + rest);
    return false;
  };

/** As telas do cliente, iguais no site principal e na página de um tatuador. */
function clientRoutes(current: string | null): Routes {
  return [
    {
      path: 'pedir/:slug',
      title: 'Pedir orçamento · Nankora',
      canActivate: [toOwnHost(current)],
      loadComponent: () => import('./pages/order-page').then((m) => m.OrderPage),
    },
    {
      path: 'pedir/:slug/chat',
      title: 'Conversar sobre a ideia · Nankora',
      canActivate: [toOwnHost(current)],
      loadComponent: () => import('./pages/chat-page').then((m) => m.ChatPage),
    },
    {
      path: 'meus-dados',
      title: 'Meus dados · Nankora',
      loadComponent: () => import('./pages/my-data-page').then((m) => m.MyDataPage),
    },
    {
      path: 'meus-pedidos',
      title: 'Meus pedidos · Nankora',
      loadComponent: () => import('./pages/my-orders-page').then((m) => m.MyOrdersPage),
    },
    {
      path: 'meus-pedidos/:id',
      title: 'Seu pedido · Nankora',
      loadComponent: () => import('./pages/my-order-page').then((m) => m.MyOrderPage),
    },
    {
      path: 'meus-pedidos/:id/cuidados',
      title: 'Cuidados · Nankora',
      loadComponent: () => import('./pages/care-page').then((m) => m.CarePage),
    },
    {
      path: 'meus-pedidos/:id/horario',
      title: 'Marcar horário · Nankora',
      loadComponent: () => import('./pages/schedule-page').then((m) => m.SchedulePage),
    },
  ];
}

/** Entrar ou criar conta a partir da página do tatuador, voltando para o pedido nela. */
const toStudioAccount =
  (screen: 'login' | 'register', slug: string): CanActivateFn =>
  () => {
    const location = inject(DOCUMENT).location;
    const url = screen === 'login' ? loginUrl : registerUrl;
    location.replace(url(location, `/pedir/${slug}`));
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
          { path: 'pedir', pathMatch: 'full', redirectTo: `pedir/${slug}` },
          ...clientRoutes(slug),
          {
            path: 'login',
            canActivate: [toStudioAccount('login', slug)],
            children: [],
          },
          {
            path: 'register',
            canActivate: [toStudioAccount('register', slug)],
            children: [],
          },
          { path: 'termos', canActivate: [toMainHost('/termos')], children: [] },
          { path: 'privacidade', canActivate: [toMainHost('/privacidade')], children: [] },
          {
            path: '**',
            title: 'Página não encontrada · Nankora',
            loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage),
            data: { variant: 'inside', slug },
          },
        ],
      },
    ];
  }

  return [
    {
      path: 'painel',
      loadComponent: () => import('./layouts/panel-layout').then((m) => m.PanelLayout),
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
        {
          path: 'assinatura',
          loadComponent: () =>
            import('./billing/subscription-page').then((m) => m.SubscriptionPage),
        },
        {
          path: 'precos',
          loadComponent: () => import('./pages/prices-page').then((m) => m.PricesPage),
        },
        {
          path: 'assistente',
          loadComponent: () => import('./pages/assistant-page').then((m) => m.AssistantPage),
        },
      ],
    },
    {
      path: 'admin',
      loadChildren: () => import('./admin/admin.routes').then((m) => m.adminRoutes),
    },
    // A home tem cabeçalho e rodapé próprios e ocupa a largura toda.
    { path: '', pathMatch: 'full', title: 'Nankora', component: HomePage },
    {
      path: 'tatuador',
      title: 'Área do tatuador · Nankora',
      loadComponent: () => import('./pages/studio-entry-page').then((m) => m.StudioEntryPage),
    },
    {
      path: 'termos',
      title: 'Termos de uso · Nankora',
      loadComponent: () => import('./pages/legal-page').then((m) => m.LegalPage),
      data: { document: 'termos' },
    },
    {
      path: 'privacidade',
      title: 'Privacidade · Nankora',
      loadComponent: () => import('./pages/legal-page').then((m) => m.LegalPage),
      data: { document: 'privacidade' },
    },
    {
      path: '',
      component: PublicLayout,
      children: [
        {
          path: 'login',
          title: 'Entrar · Nankora',
          loadComponent: () => import('./pages/login-page').then((m) => m.LoginPage),
        },
        {
          path: 'register',
          title: 'Criar conta · Nankora',
          loadComponent: () => import('./pages/register-page').then((m) => m.RegisterPage),
        },
        ...clientRoutes(null),
        { path: ':slug', canActivate: [toStudioHost], children: [] },
        {
          path: '**',
          title: 'Página não encontrada · Nankora',
          loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage),
        },
      ],
    },
  ];
}
