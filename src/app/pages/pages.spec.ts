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

  it('aprovar manda a decisão com chave e recarrega a lista', async () => {
    const { element, http, text } = await panel('/painel');
    const booking = {
      id: '1',
      clientName: 'Rafa',
      startsAt: '2027-01-12T17:00:00Z',
      endsAt: '2027-01-12T20:00:00Z',
      status: 'EmAnalise',
    };
    http.expectOne('/v1/bookings?page=1').flush({ items: [booking], page: 1, hasNext: false });
    text();

    element.querySelector<HTMLButtonElement>('.acoes button')!.click();
    const request = http.expectOne('/v1/bookings/1/approve');
    expect(request.request.headers.has('Idempotency-Key')).toBe(true);
    request.flush({});
    http.expectOne('/v1/bookings?page=1').flush({ items: [], page: 1, hasNext: false });
    expect(text()).toContain('Reserva de Rafa confirmada');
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

  it('comprovante sem token não chama a API', async () => {
    const { text } = await open('/comprovante');
    expect(text()).toContain('não vale mais');
  });

  it('comprovante com o token no cabeçalho, e o link vencido avisa', async () => {
    const { http, text } = await open('/comprovante#abc');
    const request = http.expectOne('/v1/public/proof');
    expect(request.request.headers.get('X-Booking-Token')).toBe('abc');
    request.flush(null, { status: 404, statusText: 'Not Found' });

    expect(text()).toContain('não vale mais');
  });

  it('comprovante recusa arquivo acima de 5 MB sem enviar', async () => {
    const { element, http, text } = await open('/comprovante#abc');
    http.expectOne('/v1/public/proof').flush({
      tattooerName: 'Ana',
      startsAt: '2027-01-22T17:00:00Z',
      endsAt: '2027-01-22T19:00:00Z',
      status: 'AguardandoComprovante',
      proofDeadline: '2027-01-14T13:00:00Z',
    });
    text();
    const input = element.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [{ size: 5 * 1024 * 1024 + 1 }] });
    input.dispatchEvent(new Event('change'));

    expect(text()).toContain('até 5 MB');
    expect(element.querySelector<HTMLButtonElement>('form button')!.disabled).toBe(true);
  });
});
