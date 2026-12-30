import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookingPage } from './pages/booking-page';
import { Session } from './session';
import { OrderPage } from './pages/order-page';
import { StudioOrderPage } from './pages/studio-order-page';

const studio = {
  slug: 'ana',
  displayName: 'Ana Tattoo',
  bio: null,
  timeZone: 'America/Sao_Paulo',
  bodyParts: ['braco'],
};

describe('pedido de orçamento', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), Session],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('a página do tatuador leva ao pedido nela mesma', async () => {
    const fixture = TestBed.createComponent(BookingPage);
    fixture.componentRef.setInput('slug', 'ana');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/bff/user')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    TestBed.inject(HttpTestingController).expectOne('/v1/public/ana').flush(studio);
    await fixture.whenStable();

    TestBed.inject(HttpTestingController)
      .expectOne('/v1/public/ana/showcase')
      .flush({ flashes: [], gallery: [] });
    await fixture.whenStable();

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.botao')!;
    expect(link.getAttribute('href')).toContain('/pedir/ana');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('sem conta, preenche e só ao enviar pede para entrar', async () => {
    const fixture = TestBed.createComponent(OrderPage);
    fixture.componentRef.setInput('slug', 'ana');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/bff/user').flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('/v1/public/ana').flush(studio);
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const submit = () => element.querySelector('form')!.dispatchEvent(new Event('submit'));

    submit();
    await fixture.whenStable();
    expect(element.querySelector('[role="alert"]')!.textContent).toContain('Informe seu nome.');

    const fill = (name: string, value: string) => {
      const field = element.querySelector<HTMLInputElement>(`[formControlName="${name}"]`)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    };
    fill('clientName', 'Caio');
    fill('idea', 'Serpente');
    [...element.querySelectorAll<HTMLButtonElement>('.chips button')]
      .find((button) => button.textContent!.trim() === 'Braço')!
      .click();
    fill('widthCm', '10');
    fill('heightCm', '15');
    fill('phone', '(19) 99999-0000');
    fill('birthDate', '1995-04-12');
    element.querySelector<HTMLInputElement>('[formControlName="privacy"]')!.click();
    submit();
    await fixture.whenStable();

    // Nada foi enviado: verify() no fim confirma.
    expect(element.querySelector('app-sign-in a')!.getAttribute('href')).toBe(
      '/bff/register?returnUrl=/pedir/ana',
    );
  });

  it('com conta, o campo de e-mail mostra o e-mail e não o nome', async () => {
    const fixture = TestBed.createComponent(OrderPage);
    fixture.componentRef.setInput('slug', 'ana');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne('/bff/user')
      .flush({ name: 'Caio', email: 'caio@nankora.test', roles: [], logoutUrl: '/bff/logout?sid=1' });
    http.expectOne('/v1/public/ana').flush(studio);
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();

    const field = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[readonly]')!;
    expect(field.value).toBe('caio@nankora.test');
  });

  it('o tatuador não aprova fora da faixa e aprova dentro dela', async () => {
    const order = {
      id: '1',
      clientName: 'Caio',
      clientEmail: 'caio@exemplo.test',
      idea: 'Serpente',
      bodyPart: 'braco',
      widthCm: 10,
      heightCm: 15,
      minPrice: 500,
      maxPrice: 700,
      estimatedMinutes: 150,
      status: 'Enviado',
      photos: 0,
      messages: [],
      createdAt: '2027-01-10T12:00:00Z',
      booking: null,
      history: [],
      sessions: 1,
    };
    const fixture = TestBed.createComponent(StudioOrderPage);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/v1/studio/onboarding').flush({ submitted: true, step: 4, data: {} });
    http.expectOne('/v1/studio/orders/1').flush(order);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const approve = async (value: string) => {
      const price = element.querySelector<HTMLInputElement>('input[type="number"]')!;
      price.value = value;
      price.dispatchEvent(new Event('input'));
      element.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };

    await approve('900');
    expect(element.textContent).toContain('dentro da faixa');

    await approve('600');
    const request = http.expectOne('/v1/studio/orders/1/approve');
    expect(request.request.body).toEqual({ price: 600, minutes: 150, message: '', sessions: 1 });
    request.flush({
      ...order,
      status: 'Aprovado',
      price: 600,
      minutes: 150,
      bookBy: '2027-01-17T09:00:00-03:00',
    });
    http.expectOne('/v1/studio/orders?page=1').flush({ items: [], page: 1, counts: {} });
    await fixture.whenStable();
    expect(element.textContent).toContain('Caio foi avisado');
  });
});
