import { MockPlatformLocation } from '@angular/common/testing';
import { PlatformLocation } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PublicLayout } from '../layouts/public-layout';
import { Order } from '../orders';
import { MyOrdersPage } from './my-orders-page';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  return TestBed.inject(HttpTestingController);
}

describe('telas do cliente logado', () => {
  it('mostra a conta, os pedidos e a saída no cabeçalho', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(PublicLayout);
    fixture.detectChanges();
    http
      .expectOne('/bff/user')
      .flush({ name: 'caio@exemplo.com', roles: [], logoutUrl: '/bff/logout?sid=1' });
    await fixture.whenStable();

    const header = fixture.nativeElement.querySelector('header') as HTMLElement;
    expect(header.textContent).toContain('caio@exemplo.com');
    expect(header.textContent).toContain('Meus pedidos');
    expect(header.querySelector('a[href="/bff/logout?sid=1"]')?.textContent).toBe('Sair');
  });

  it('na página de um tatuador, mostra só os pedidos feitos a ele', async () => {
    const here = new MockPlatformLocation({ startUrl: 'http://ana.nankora.localhost:4200/' });
    TestBed.overrideProvider(PlatformLocation, { useValue: here });
    const http = setup();
    const fixture = TestBed.createComponent(MyOrdersPage);
    const order = (id: string, studioSlug: string) =>
      ({ id, studioSlug, status: 'Enviado', idea: id, studioName: studioSlug }) as Order;
    http.expectOne('/v1/public/ana').flush({ slug: 'ana', displayName: 'Ana Tattoo' });
    http.expectOne('/bff/user').flush({ name: 'caio', logoutUrl: '/bff/logout?sid=1' });
    http.expectOne('/v1/orders').flush([order('rosa', 'ana'), order('adaga', 'bia')]);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Só os seus pedidos com Ana Tattoo.');
    expect(element.textContent).toContain('rosa');
    expect(element.textContent).not.toContain('adaga');
    expect(
      element.querySelector('a[href="http://nankora.localhost:4200/meus-pedidos"]'),
    ).not.toBeNull();
  });

  it('põe primeiro os pedidos que esperam o cliente, sem mudar a ordem entre eles', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(MyOrdersPage);
    const order = (id: string, status: Order['status']) =>
      ({ id, status, idea: id, studioName: 'Ana', booking: null, bookBy: null }) as Order;
    http
      .expectOne('/v1/orders')
      .flush([
        order('enviado', 'Enviado'),
        order('pergunta', 'InfoPedida'),
        order('recusado', 'Recusado'),
        order('aprovado', 'Aprovado'),
      ]);
    await fixture.whenStable();

    const ideas = [...fixture.nativeElement.querySelectorAll('.pedido b')].map(
      (element) => (element as HTMLElement).textContent,
    );
    expect(ideas).toEqual(['pergunta', 'aprovado', 'enviado', 'recusado']);
  });
});
