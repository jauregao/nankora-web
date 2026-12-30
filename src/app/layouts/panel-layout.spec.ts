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
    http.expectOne('/bff/user').flush(user([]));
    harness.detectChanges();
    http.expectOne('/v1/studio/me').flush({ slug: 'ana', displayName: 'Ana Tattoo' });
    harness.detectChanges();
    await start(harness, http, { Enviado: 2, EmAnalise: 1 });

    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.querySelector('aside')?.textContent).toContain('Ana Tattoo');
    expect(element.querySelector('aside a[href="/bff/logout?sid=1"]')).not.toBeNull();
    expect(element.querySelector('aside .numero')?.textContent).toContain('3');
    expect(element.textContent).toContain('Nenhum horário hoje');
  });

  it('sem convite, avisa que o piloto é fechado ao tentar criar o estúdio', async () => {
    const { harness, http } = await open('/painel');
    http.expectOne('/bff/user').flush(user([]));
    harness.detectChanges();
    http.expectOne('/v1/studio/me').flush(null, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();
    createButton(harness).click();
    http
      .expectOne('/v1/studio/me')
      .flush({ type: 'pilot_closed' }, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();

    expect((harness.fixture.nativeElement as HTMLElement).textContent).toContain('Piloto fechado');
  });

  it('sem estúdio, não cria sozinho: só pelo botão', async () => {
    const { harness, http } = await open('/painel');
    http.expectOne('/bff/user').flush(user([]));
    harness.detectChanges();
    http.expectOne('/v1/studio/me').flush(null, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();
    http.expectNone('/v1/studio/me');
    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Você ainda não tem estúdio');
    expect(element.querySelector('aside')).toBeNull();

    createButton(harness).click();
    const create = http.expectOne('/v1/studio/me');
    expect(create.request.method).toBe('PUT');
    create.flush({ slug: 'rafa', displayName: 'Rafa' }, { status: 201, statusText: 'Created' });
    harness.detectChanges();
    await start(harness, http, {});

    expect(element.querySelector('aside')?.textContent).toContain('Rafa');
  });

  /** O Início e o número do menu são pedidos depois de o estúdio ser conhecido. */
  async function start(
    harness: RouterTestingHarness,
    http: HttpTestingController,
    counts: Record<string, number>,
  ) {
    await harness.fixture.whenStable();
    harness.detectChanges();
    http.expectOne('/v1/studio/orders?page=1').flush({ items: [], page: 1, counts });
    http.expectOne('/v1/studio/home').flush({
      slug: 'ana',
      studioName: 'Ana Tattoo',
      now: '2027-01-12T09:00:00-03:00',
      proofs: [],
      orders: [],
      today: [],
      week: { total: 0, confirmed: 0, awaitingDeposit: 0, expected: 0 },
      openOrders: false,
    });
    harness.detectChanges();
  }

  const createButton = (harness: RouterTestingHarness) =>
    [...(harness.fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Criar meu estúdio',
    )!;

  it('enquanto o estúdio não é publicado, mostra o formulário em qualquer tela do painel', async () => {
    const { harness, http } = await open('/painel/precos');
    http.expectOne('/bff/user').flush(user([]));
    harness.detectChanges();
    http.expectOne('/v1/studio/me').flush({ slug: 'rafa', displayName: 'Rafa', published: false });
    harness.detectChanges();
    // O formulário é carregado sob demanda.
    await harness.fixture.whenStable();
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
});
