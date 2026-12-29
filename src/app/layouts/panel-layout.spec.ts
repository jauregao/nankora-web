import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routesFor } from '../app.routes';

describe('layout do painel', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routesFor(null)), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open(url: string) {
    const harness = await RouterTestingHarness.create(url);
    return { harness, http: TestBed.inject(HttpTestingController) };
  }

  const user = (roles: string[]) => ({ name: 'ana', roles, logoutUrl: '/bff/logout?sid=1' });

  it('sem sessão, mostra o link de login que volta à tela pedida e não pede dados', async () => {
    const { harness, http } = await open('/painel/precos');
    http.expectOne('/bff/user').flush(null, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();

    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.querySelector('a.botao')?.getAttribute('href')).toBe(
      '/bff/login?returnUrl=/painel/precos',
    );
  });

  it('tatuador vê o menu com o estúdio e as reservas', async () => {
    const { harness, http } = await open('/painel');
    http.expectOne('/bff/user').flush(user(['tatuador']));
    harness.detectChanges();
    http.expectOne('/v1/studio/me').flush({ slug: 'ana', displayName: 'Ana Tattoo' });
    harness.detectChanges();
    http.expectOne('/v1/bookings?page=1').flush({ items: [], page: 1, hasNext: false });
    harness.detectChanges();

    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.querySelector('aside')?.textContent).toContain('Ana Tattoo');
    expect(element.querySelector('aside a[href="/bff/logout?sid=1"]')).not.toBeNull();
    expect(element.querySelector('tbody')?.textContent).toContain('Nenhuma reserva.');
  });

  it('sem convite, avisa que o piloto é fechado e não pede mais nada', async () => {
    const { harness, http } = await open('/painel');
    http.expectOne('/bff/user').flush(user(['tatuador']));
    harness.detectChanges();
    http.expectOne('/v1/studio/me').flush(null, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();
    http
      .expectOne('/v1/studio/me')
      .flush({ type: 'pilot_closed' }, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();

    expect((harness.fixture.nativeElement as HTMLElement).textContent).toContain('Piloto fechado');
  });

  it('no primeiro acesso cria o estúdio antes de pedir qualquer outro dado', async () => {
    const { harness, http } = await open('/painel');
    http.expectOne('/bff/user').flush(user(['tatuador']));
    harness.detectChanges();
    http.expectOne('/v1/studio/me').flush(null, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();
    const create = http.expectOne('/v1/studio/me');
    expect(create.request.method).toBe('PUT');
    create.flush({ slug: 'rafa', displayName: 'Rafa' }, { status: 201, statusText: 'Created' });
    harness.detectChanges();
    http.expectOne('/v1/bookings?page=1').flush({ items: [], page: 1, hasNext: false });
    harness.detectChanges();

    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.querySelector('aside')?.textContent).toContain('Rafa');
  });

  it('enquanto o estúdio não é publicado, mostra o formulário em qualquer tela do painel', async () => {
    const { harness, http } = await open('/painel/precos');
    http.expectOne('/bff/user').flush(user(['tatuador']));
    harness.detectChanges();
    http.expectOne('/v1/studio/me').flush({ slug: 'rafa', displayName: 'Rafa', published: false });
    harness.detectChanges();
    http
      .expectOne('/v1/studio/onboarding')
      .flush({ submitted: false, step: 4, updatedAt: '2026-12-28T12:00:00Z', data: {} });
    harness.detectChanges();

    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.querySelector('aside nav')).toBeNull();
    expect(element.textContent).toContain('Falta pouco para abrir sua agenda');
    expect(element.textContent).toContain('Agenda');
  });

  it('sem o papel de tatuador, não mostra o menu nem pede dados do painel', async () => {
    const { harness, http } = await open('/painel');
    http.expectOne('/bff/user').flush(user(['cliente']));
    harness.detectChanges();

    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.querySelector('aside')).toBeNull();
    expect(element.textContent).toContain('Sem acesso');
  });
});
