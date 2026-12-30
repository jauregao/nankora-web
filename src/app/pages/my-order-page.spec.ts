import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Order, OrderBooking } from '../orders';
import { MyOrderPage } from './my-order-page';

describe('cancelar a sessão', () => {
  it('diz qual é a sessão e manda o identificador dela', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MyOrderPage);
    fixture.componentRef.setInput('id', 'p1');
    fixture.detectChanges();
    const booking = {
      id: 's1',
      status: 'Confirmada',
      startsAt: '2099-03-10T14:00:00-03:00',
      sessionNumber: 1,
    } as OrderBooking;
    http.expectOne('/v1/orders/p1').flush({
      id: 'p1',
      status: 'Confirmada',
      studioSlug: 'ana',
      studioName: 'Ana',
      idea: 'Serpente',
      bodyPart: 'braco',
      price: 600,
      minutes: 60,
      sessions: 2,
      photos: 0,
      messages: [],
      createdAt: '2099-01-01T10:00:00-03:00',
      booking,
      history: [booking],
    } as unknown as Order);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    (page.querySelector('button.ligacao') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(page.querySelector('dialog')?.textContent).toContain('10/03, às 14:00');

    (page.querySelector('dialog button') as HTMLButtonElement).click();
    const request = http.expectOne('/v1/orders/p1/cancel');
    expect(request.request.body).toEqual({ sessionId: 's1' });
    await fixture.whenStable();
    expect(page.querySelector('dialog')).toBeNull();
  });
});
