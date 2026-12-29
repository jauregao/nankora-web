import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routesFor } from '../app.routes';
import { Session } from '../session';
import { StudioOrderPage } from './studio-order-page';

const start = '2027-01-12T14:00:00-03:00';
const availability = {
  minutes: 180,
  timeZone: 'America/Sao_Paulo',
  deposit: { amount: 225, pixKeyType: 'email', pixKey: 'pix@exemplo.test', pixName: 'Marina' },
  days: [{ date: '2027-01-12', starts: [start] }],
};
const order = {
  id: '1',
  studioSlug: 'corvo',
  studioName: 'Estúdio Corvo',
  idea: 'Serpente',
  bodyPart: 'perna',
  widthCm: 10,
  heightCm: 15,
  minPrice: 612,
  maxPrice: 828,
  price: 750,
  minutes: 180,
  status: 'Aprovado',
  note: null,
  photos: 0,
  messages: [],
  bookBy: '2027-01-05T10:00:00-03:00',
  createdAt: '2026-12-28T10:00:00Z',
  updatedAt: '2026-12-29T10:00:00Z',
  booking: null,
  sessions: 1,
  history: [],
  hasHealth: false,
};
const booking = {
  id: '7',
  status: 'Recusada',
  startsAt: start,
  endsAt: '2027-01-12T17:00:00-03:00',
  deposit: 225,
  proofDeadline: '2026-12-30T18:00:00-03:00',
  rejectionNote: 'O valor é R$ 22,50.',
};

describe('marcar o horário', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routesFor(null), withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        Session,
      ],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function open(url: string) {
    const harness = await RouterTestingHarness.create(url);
    const element = harness.fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    // O cabeçalho das telas do cliente pergunta quem está logado; estes testes são das telas.
    http
      .match('/bff/user')
      .forEach((request) => request.flush(null, { status: 401, statusText: '' }));
    const text = () => {
      harness.detectChanges();
      return element.textContent!.replace(/\s+/g, ' ');
    };
    const click = (selector: string) => {
      element.querySelector<HTMLElement>(selector)!.click();
      text();
    };
    const attach = (type = 'application/pdf') => {
      const input = element.querySelector<HTMLInputElement>('input[type="file"]')!;
      const file = new File(['%PDF-'], 'comprovante.pdf', { type });
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      text();
    };
    const submit = () => {
      element.querySelector('form')!.dispatchEvent(new Event('submit'));
      text();
    };
    return { element, http, text, click, attach, submit };
  }

  it('escolhe o dia e a hora, vê o sinal e manda o comprovante junto', async () => {
    const page = await open('/meus-pedidos/1/horario');
    page.http.expectOne('/v1/orders/1/availability').flush(availability);
    page.http.expectOne('/v1/orders/1').flush(order);
    page.text();

    page.http.expectOne('/v1/public/corvo').flush({ whatsApp: null, careBefore: 'Durma bem.' });
    page.click('[data-date="2027-01-12"]');
    page.click('.horarios button');
    expect(page.text()).toContain('12/01, 14:00 às 17:00');
    expect(page.text()).toContain('Durma bem.');
    expect(page.text()).toContain('pix@exemplo.test');

    page.submit();
    expect(page.text()).toContain('Responda a ficha de saúde');
    page.click('[name="allergy"]');
    page.click('[name="none"]');
    page.submit();
    expect(page.text()).toContain('Aceite o termo');
    page.click('[name="accepted"]');
    page.submit();
    expect(page.text()).toContain('Escolha o arquivo');

    page.attach();
    page.submit();
    const health = page.http.expectOne('/v1/orders/1/health');
    expect(health.request.body).toMatchObject({ allergy: false, accepted: true });
    expect(health.request.body.none).toBeUndefined();
    health.flush(null);
    const request = page.http.expectOne('/v1/orders/1/booking');
    expect((request.request.body as FormData).get('startsAt')).toBe(start);
    expect(request.request.headers.has('Idempotency-Key')).toBe(true);

    // Outro cliente ficou com o horário: o calendário é lido de novo.
    request.flush(null, { status: 409, statusText: 'Conflict' });
    page.http.expectOne('/v1/orders/1/availability').flush(availability);
    expect(page.text()).toContain('Alguém marcou antes');
    expect(page.text()).toContain('O comprovante continua anexado');
    // O dia continua aberto, com os horários que sobraram.
    expect(page.element.querySelector('.horarios button')).not.toBeNull();
  });

  it('mês sem dia livre avisa e leva ao mês seguinte', async () => {
    const page = await open('/meus-pedidos/1/horario');
    page.http.expectOne('/v1/orders/1/availability').flush({
      ...availability,
      days: [{ date: '2027-03-02', starts: ['2027-03-02T14:00:00-03:00'] }],
    });
    page.http.expectOne('/v1/orders/1').flush({ ...order, hasHealth: true });
    page.http.expectOne('/v1/public/corvo').flush({ whatsApp: null });
    page.text();
    // Março abre primeiro, porque é onde há vaga; voltando, fevereiro está cheio.
    page.click('.mes .troca');
    expect(page.text()).toContain('Fevereiro está cheio');
    expect(page.text()).toContain('Não há 3 horas livres neste mês.');
    page.click('.cheio-mes .ver');
    expect(page.text()).not.toContain('está cheio');
    expect(page.text()).not.toContain('Ficha de saúde');
  });

  it('prazo do comprovante vencido explica que o horário foi liberado', async () => {
    const page = await open('/meus-pedidos/1');
    page.http.expectOne('/v1/orders/1').flush({ ...order, released: true });
    page.text();
    page.http.expectOne('/v1/public/corvo').flush({ whatsApp: '11999990000' });
    page.http.expectOne('/v1/orders/1/availability').flush(availability);
    expect(page.text()).toContain('O horário foi liberado');
    expect(page.text()).toContain('continua valendo até 5 de janeiro');
    expect(page.text()).toContain('Escolher outro horário');
    expect(page.text()).toContain('Falar pelo WhatsApp');
  });

  it('comprovante recusado mostra o motivo e aceita outro', async () => {
    const page = await open('/meus-pedidos/1');
    page.http.expectOne('/v1/orders/1').flush({ ...order, status: 'ComprovanteRecusado', booking });
    expect(page.text()).toContain('O valor é R$ 22,50.');
    expect(page.text()).toContain('30/12 às 18:00');

    page.attach();
    page.submit();
    page.http.expectOne('/v1/orders/1/proof').flush({
      ...order,
      status: 'EmAnalise',
      booking: { ...booking, status: 'EmAnalise', rejectionNote: null },
    });
    expect(page.text()).toContain('Falta Estúdio Corvo conferir');
    // Com horário marcado, a tela lê o estúdio para as regras de cancelamento.
    page.http.match('/v1/public/corvo').forEach((request) => request.flush({ policies: [] }));
  });

  it('recusa o orçamento depois de confirmar', async () => {
    const page = await open('/meus-pedidos/1');
    page.http.expectOne('/v1/orders/1').flush(order);
    page.text();
    page.click('.ligacao');
    expect(page.text()).toContain('Recusar o orçamento?');
    page.click('app-sheet .chips button');
    page.click('app-sheet button.cheio');
    const request = page.http.expectOne('/v1/orders/1/decline');
    expect(request.request.body).toEqual({ text: 'Preço' });
    request.flush({ ...order, status: 'Desistido' });
    expect(page.text()).toContain('Você recusou o orçamento');
    page.http.match('/v1/orders/1/availability').forEach((request) => request.flush(availability));
  });

  it('o tatuador confirma o comprovante e o pedido é lido de novo', async () => {
    const fixture = TestBed.createComponent(StudioOrderPage);
    fixture.componentRef.setInput('id', '1');
    const element = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    // O cabeçalho das telas do cliente pergunta quem está logado; estes testes são das telas.
    http
      .match('/bff/user')
      .forEach((request) => request.flush(null, { status: 401, statusText: '' }));
    const text = () => {
      fixture.detectChanges();
      return element.textContent!.replace(/\s+/g, ' ');
    };
    text();
    const waiting = {
      ...order,
      status: 'EmAnalise',
      createdAt: '2026-12-28T10:00:00Z',
      clientName: 'Caio Nunes',
      clientEmail: 'caio@exemplo.test',
      booking: { ...booking, status: 'EmAnalise', rejectionNote: null },
    };
    http.expectOne('/v1/studio/onboarding').flush({ submitted: true, step: 4, data: {} });
    http.expectOne('/v1/studio/orders/1').flush(waiting);
    expect(text()).toContain('Conferir comprovante');

    const buttons = [...element.querySelectorAll('button')];
    buttons.find((b) => b.textContent!.includes('Confirmar sessão'))!.click();
    http.expectOne('/v1/bookings/7/approve').flush({ status: 'Confirmada' });
    http.expectOne('/v1/studio/orders/1').flush({
      ...waiting,
      status: 'Confirmada',
      booking: { ...waiting.booking, status: 'Confirmada' },
    });
    http.expectOne('/v1/studio/orders?page=1').flush({ items: [], page: 1, counts: {} });
    expect(text()).toContain('Horário confirmado');
  });
});
