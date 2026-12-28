import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BookingPage } from './pages/booking-page';
import { PanelPage } from './pages/panel-page';

describe('integração com a API', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('envia a reserva em UTC para o tatuador da URL', async () => {
    const fixture = TestBed.createComponent(BookingPage);
    fixture.componentRef.setInput('slug', 'ana');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const fill = (name: string, value: string) => {
      const input = element.querySelector<HTMLInputElement>(`[formControlName="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    fill('clientName', 'Cliente');
    fill('clientEmail', 'cliente@nankora.test');
    fill('start', '2027-03-01T14:00');
    element.querySelector('form')!.dispatchEvent(new Event('submit'));

    const request = TestBed.inject(HttpTestingController).expectOne('/v1/public/ana/bookings');
    expect(request.request.body.startsAt).toBe(new Date('2027-03-01T14:00').toISOString());
    expect(request.request.body.endsAt).toBe(new Date('2027-03-01T16:00').toISOString());
    request.flush({});
  });

  it('sem sessão, o painel mostra o link de login e não pede as reservas', async () => {
    const fixture = TestBed.createComponent(PanelPage);
    TestBed.inject(HttpTestingController)
      .expectOne('/bff/user')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('a')?.getAttribute('href')).toBe(
      '/bff/login?returnUrl=/painel',
    );
  });
});
