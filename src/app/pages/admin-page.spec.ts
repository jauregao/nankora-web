import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routesFor } from '../app.routes';

describe('administração do piloto', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routesFor(null)), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open(roles: string[]) {
    const harness = await RouterTestingHarness.create('/admin');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/bff/user').flush({ name: 'admin', roles, logoutUrl: '/bff/logout?sid=1' });
    harness.detectChanges();
    return { harness, http, element: harness.fixture.nativeElement as HTMLElement };
  }

  it('quem não é admin não pede a lista', async () => {
    const { element } = await open(['tatuador']);

    expect(element.textContent).toContain('Sem acesso');
  });

  it('lista quem pediu acesso e libera', async () => {
    const { harness, http, element } = await open(['admin']);
    const pending = {
      email: 'rafa@exemplo.com',
      status: 'Pending',
      requestedAt: '2026-12-28T12:00:00Z',
      decidedAt: null,
      studios: [],
    };
    http.expectOne('/v1/admin/pilot').flush([pending]);
    harness.detectChanges();
    expect(element.querySelector('tbody')?.textContent).toContain('Pediu acesso');

    element.querySelector<HTMLButtonElement>('tbody button')!.click();

    const decision = http.expectOne('/v1/admin/pilot/approve');
    expect(decision.request.body).toEqual({ email: 'rafa@exemplo.com' });
    decision.flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne('/v1/admin/pilot').flush([{ ...pending, status: 'Approved' }]);
    harness.detectChanges();
    expect(element.querySelector('tbody')?.textContent).toContain('Liberado');
  });
});
