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

  it('reservas que não carregam mostram o erro e dá para repetir', async () => {
    const { element, http, text } = await panel('/painel');
    http.expectOne('/v1/bookings?page=1').flush(null, failure);
    expect(text()).toContain('Não foi possível carregar');

    element.querySelector<HTMLButtonElement>('app-state button')!.click();
    http.expectOne('/v1/bookings?page=1').flush({ items: [], page: 1, hasNext: false });
    expect(text()).toContain('Nenhuma reserva.');
  });

  it('sessão que acaba nas reservas esconde o painel e pede o login', async () => {
    const { element, http, text } = await panel('/painel');
    http.expectOne('/v1/bookings?page=1').flush(null, unauthorized);
    text();

    expect(element.querySelector('table')).toBeNull();
    expect(element.querySelector('aside')).toBeNull();
    expect(element.querySelector('a.botao')?.textContent).toContain('Entrar');
  });

  it('reserva esperando conferência leva ao pedido', async () => {
    const { element, http, text } = await panel('/painel');
    const booking = {
      id: '1',
      clientName: 'Rafa',
      startsAt: '2027-01-12T17:00:00Z',
      endsAt: '2027-01-12T20:00:00Z',
      status: 'EmAnalise',
      orderId: '9',
    };
    http.expectOne('/v1/bookings?page=1').flush({ items: [booking], page: 1, hasNext: false });
    text();

    const link = element.querySelector<HTMLAnchorElement>('td a')!;
    expect(link.textContent).toContain('Conferir');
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
});
