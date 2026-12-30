import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routesFor } from '../app.routes';

const failure = { status: 500, statusText: 'erro' };
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('telas na base nova', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routesFor(null)), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open(url: string) {
    const harness = await RouterTestingHarness.create(url);
    const element = harness.fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const text = () => {
      harness.detectChanges();
      return element.textContent!;
    };
    return { element, http, text };
  }

  /** Abre uma tela do painel já com a sessão de tatuador. */
  async function panel(url: string) {
    const screen = await open(url);
    screen.http
      .expectOne('/bff/user')
      .flush({ name: 'ana', roles: ['tatuador'], logoutUrl: '/bff/logout?sid=1' });
    screen.text();
    // O nome do estúdio é só enfeite: sem ele o painel continua.
    screen.http.expectOne('/v1/studio/me').flush(null, failure);
    screen.text();
    return screen;
  }

  it('sessão que não carrega oferece tentar de novo', async () => {
    const { element, http, text } = await open('/painel');
    http.expectOne('/bff/user').flush(null, failure);
    expect(text()).toContain('Não foi possível carregar');

    element.querySelector('button')!.click();
    http.expectOne('/bff/user').flush(null, unauthorized);
    expect(text()).toContain('Entrar');
  });

  const home = {
    slug: 'ana',
    studioName: 'Ana Tattoo',
    now: '2027-01-12T09:00:00-03:00',
    proofs: [],
    orders: [],
    today: [],
    week: { total: 0, confirmed: 0, awaitingDeposit: 0, expected: 0 },
    openOrders: false,
  };

  it('início que não carrega mostra o erro e dá para repetir', async () => {
    const { element, http, text } = await panel('/painel');
    http.expectOne('/v1/studio/home').flush(null, failure);
    expect(text()).toContain('Não foi possível carregar');

    element.querySelector<HTMLButtonElement>('app-state button')!.click();
    http.expectOne('/v1/studio/home').flush(home);
    expect(text()).toContain('Nenhum horário hoje');
  });

  it('com pedido em andamento fora da semana, o início não mostra a tela vazia', async () => {
    const { http, text } = await panel('/painel');
    http.expectOne('/v1/studio/home').flush({ ...home, openOrders: true });
    expect(text()).toContain('Esta semana');
    expect(text()).not.toContain('Mande seu link');
  });

  it('sessão que acaba no início esconde o painel e pede o login', async () => {
    const { element, http, text } = await panel('/painel');
    http.expectOne('/v1/studio/home').flush(null, unauthorized);
    text();

    expect(element.querySelector('aside')).toBeNull();
    expect(element.querySelector('a.botao')?.textContent).toContain('Entrar');
  });

  it('comprovante esperando aparece no início e leva ao pedido', async () => {
    const { element, http, text } = await panel('/painel');
    http.expectOne('/v1/studio/home').flush({
      ...home,
      proofs: [
        {
          orderId: '9',
          clientName: 'Rafa Lima',
          deposit: 270,
          submittedAt: '2027-01-12T04:00:00-03:00',
          startsAt: '2027-01-12T14:00:00-03:00',
        },
      ],
    });

    expect(text()).toContain('Comprovante de Rafa Lima para conferir');
    expect(text()).toContain('há 5 horas');
    expect(text()).toContain('sessão hoje às 14h');
    const link = element.querySelector<HTMLAnchorElement>('.aviso a')!;
    expect(link.getAttribute('href')).toBe('/painel/orcamentos/9');
  });

  it('preços de quem ainda não publicou abrem o formulário vazio', async () => {
    const { element, http, text } = await panel('/painel/precos');
    http.expectOne('/v1/studio/profile').flush({ displayName: 'Ana', bio: null });
    http.expectOne('/v1/studio/price-table').flush(null, { status: 404, statusText: 'Not Found' });
    text();

    expect(element.querySelectorAll('form').length).toBe(2);
    expect(element.querySelector('app-loading')).toBeNull();
  });

  it('preços que não carregam avisam, sem formulário', async () => {
    const { element, http, text } = await panel('/painel/precos');
    http.expectOne('/v1/studio/profile').flush(null, failure);

    expect(text()).toContain('Não foi possível carregar');
    expect(element.querySelector('form')).toBeNull();
  });

  it('endereço que não existe mostra a página não encontrada, com a volta ao início', async () => {
    const harness = await RouterTestingHarness.create('/nada/aqui');
    const element = harness.fixture.nativeElement as HTMLElement;
    TestBed.inject(HttpTestingController).match('/bff/user');
    harness.fixture.detectChanges();

    expect(element.textContent).toContain('Página não encontrada');
    expect(element.querySelector('a.botao')!.getAttribute('href')).toBe('/');
  });
});
