import { Routes } from '@angular/router';
import { AdminLayout } from './admin-layout';
import { AuditPage } from './audit-page';
import { ChargesPage, EventsPage, PlansPage } from './billing-pages';
import { OverviewPage } from './overview-page';
import { PilotPage } from './pilot-page';
import { SecurityPage } from './security-page';
import { StudioPage } from './studio-page';
import { StudiosPage } from './studios-page';
import { SystemPage } from './system-page';

// A área inteira desce de uma vez, só para quem abre /admin.
export const adminRoutes: Routes = [
  {
    path: '',
    component: AdminLayout,
    children: [
      { path: '', pathMatch: 'full', component: OverviewPage },
      { path: 'tatuadores', component: StudiosPage },
      { path: 'tatuadores/:id', component: StudioPage },
      { path: 'piloto', component: PilotPage },
      { path: 'cobrancas', component: ChargesPage },
      { path: 'eventos', component: EventsPage },
      { path: 'planos', component: PlansPage },
      { path: 'sistema', component: SystemPage },
      { path: 'auditoria', component: AuditPage },
      { path: 'seguranca', component: SecurityPage },
    ],
  },
];
