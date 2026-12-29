import { DOCUMENT, inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { PanelLayout } from './layouts/panel-layout';
import { AdminPage } from './pages/admin-page';
import { AssistantPage } from './pages/assistant-page';
import { PublicLayout } from './layouts/public-layout';
import { BookingPage } from './pages/booking-page';
import { ChatPage } from './pages/chat-page';
import { HomePage } from './pages/home-page';
import { LegalPage } from './pages/legal-page';
import { LoginPage } from './pages/login-page';
import { PanelPage } from './pages/panel-page';
import { PricesPage } from './pages/prices-page';
import { ProofPage } from './pages/proof-page';
import { RegisterPage } from './pages/register-page';
import { MyOrderPage } from './pages/my-order-page';
import { MyOrdersPage } from './pages/my-orders-page';
import { OrderPage } from './pages/order-page';
import { OrdersPage } from './pages/orders-page';
import { StudioOrderPage } from './pages/studio-order-page';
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

/** O endereço decide o site: `slug` é a página de um tatuador; `null`, a home e a área dele. */
export function routesFor(slug: string | null): Routes {
  const proof = { path: 'comprovante', component: ProofPage };

  if (slug) {
    return [
      {
        path: '',
        component: PublicLayout,
        data: { slug },
        children: [
          { path: '', pathMatch: 'full', component: BookingPage, data: { slug } },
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
          proof,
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
        { path: '', pathMatch: 'full', component: PanelPage },
        { path: 'orcamentos', component: OrdersPage },
        { path: 'orcamentos/:id', component: StudioOrderPage },
        { path: 'precos', component: PricesPage },
        { path: 'assistente', component: AssistantPage },
      ],
    },
    { path: 'admin', component: AdminPage },
    // A home tem cabeçalho e rodapé próprios e ocupa a largura toda.
    { path: '', pathMatch: 'full', component: HomePage },
    {
      path: '',
      component: PublicLayout,
      children: [
        { path: 'termos', component: LegalPage, data: { document: 'termos' } },
        { path: 'privacidade', component: LegalPage, data: { document: 'privacidade' } },
        { path: 'login', component: LoginPage },
        { path: 'register', component: RegisterPage },
        { path: 'pedir/:slug', component: OrderPage },
        { path: 'pedir/:slug/chat', component: ChatPage },
        { path: 'meus-pedidos', component: MyOrdersPage },
        { path: 'meus-pedidos/:id', component: MyOrderPage },
        proof,
        { path: ':slug', canActivate: [toStudioHost], children: [] },
      ],
    },
    { path: '**', redirectTo: '' },
  ];
}
