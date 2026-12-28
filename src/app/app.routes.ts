import { Routes } from '@angular/router';
import { BookingPage } from './pages/booking-page';
import { PanelPage } from './pages/panel-page';
import { PricesPage } from './pages/prices-page';
import { ProofPage } from './pages/proof-page';

export const routes: Routes = [
  { path: 'painel', component: PanelPage },
  { path: 'painel/precos', component: PricesPage },
  { path: 'comprovante', component: ProofPage },
  { path: ':slug', component: BookingPage },
  { path: '', pathMatch: 'full', redirectTo: 'ana' },
  { path: '**', redirectTo: 'ana' },
];
