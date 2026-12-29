import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../../session';
import { CalendarPage } from './calendar-page';

const month = new Date().toISOString().slice(0, 7);
const session = {
  id: '7',
  orderId: '9',
  clientName: 'Rafa Lima',
  title: 'Serpente',
  bodyPart: 'perna',
  number: 1,
  total: 1,
  status: 'Confirmada',
  startsAt: `${month}-15T14:00:00-03:00`,
  endsAt: `${month}-15T17:00:00-03:00`,
  deposit: 225,
  proposedStartsAt: null,
};

describe('calendário do painel', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), Session],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function open() {
    const fixture = TestBed.createComponent(CalendarPage);
    const element = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const text = () => {
      fixture.detectChanges();
      return element.textContent!.replace(/\s+/g, ' ');
    };
    const button = (label: string) =>
      [...element.querySelectorAll('button')].find((b) => b.textContent!.trim() === label)!;
    text();
    return { element, http, text, button };
  }

  it('escolhe o dia e cancela a sessão com o motivo', () => {
    const page = open();
    page.http
      .expectOne(`/v1/studio/calendar?month=${month}`)
      .flush({ month, timeZone: 'America/Sao_Paulo', sessions: [session], blocks: [] });
    page.text();

    page.element.querySelector<HTMLButtonElement>(`[data-date="${month}-15"]`)!.click();
    expect(page.text()).toContain('Rafa Lima');
    page.button('Cancelar').click();
    page.text();

    page.button('Cancelar sessão').click();
    expect(page.text()).toContain('Escreva o motivo');

    const reason = page.element.querySelector('textarea')!;
    reason.value = 'Imprevisto';
    reason.dispatchEvent(new Event('input'));
    page.button('Cancelar sessão').click();
    const request = page.http.expectOne('/v1/studio/sessions/7/cancel');
    expect(request.request.body).toEqual({ reason: 'Imprevisto' });
    request.flush(null);

    page.http
      .expectOne(`/v1/studio/calendar?month=${month}`)
      .flush({ month, timeZone: 'America/Sao_Paulo', sessions: [], blocks: [] });
    page.http.expectOne('/v1/studio/orders?page=1').flush({ items: [], page: 1, counts: {} });
    expect(page.text()).toContain('Nada marcado neste dia.');
  });

  it('agenda que não carrega oferece tentar de novo', () => {
    const page = open();
    page.http
      .expectOne(`/v1/studio/calendar?month=${month}`)
      .flush(null, { status: 500, statusText: 'erro' });
    expect(page.text()).toContain('A agenda não carregou');
  });
});
