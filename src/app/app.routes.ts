import { Routes } from '@angular/router';
import { BookingPage } from './pages/booking-page';
import { PanelPage } from './pages/panel-page';

export const routes: Routes = [
  { path: 'painel', component: PanelPage },
  { path: ':slug', component: BookingPage },
  { path: '', pathMatch: 'full', redirectTo: 'ana' },
  { path: '**', redirectTo: 'ana' },
];
