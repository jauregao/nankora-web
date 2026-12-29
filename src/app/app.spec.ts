import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookingPage } from './pages/booking-page';

describe('integração com a API', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('envia a reserva em UTC para o tatuador da URL', async () => {
    const fixture = TestBed.createComponent(BookingPage);
    fixture.componentRef.setInput('slug', 'ana');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/v1/public/ana').flush({
      slug: 'ana',
      displayName: 'Ana Tattoo',
      bio: null,
      timeZone: 'America/Sao_Paulo',
      bodyParts: [],
    });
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

  it('mostra o orçamento e usa o tempo estimado como duração', async () => {
    const fixture = TestBed.createComponent(BookingPage);
    fixture.componentRef.setInput('slug', 'ana');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/v1/public/ana').flush({
      slug: 'ana',
      displayName: 'Ana Tattoo',
      bio: null,
      timeZone: 'America/Sao_Paulo',
      bodyParts: ['braco'],
    });
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector('app-quote-form form')!.dispatchEvent(new Event('submit'));
    http
      .expectOne('/v1/public/ana/quotes')
      .flush({ minPrice: 300, maxPrice: 400, estimatedMinutes: 150 });
    await fixture.whenStable();

    expect(element.querySelector('app-quote-form [role="status"]')!.textContent).toContain(
      '2 h 30 min',
    );
    expect(element.querySelector<HTMLInputElement>('[formControlName="hours"]')!.value).toBe('2.5');
  });
});
