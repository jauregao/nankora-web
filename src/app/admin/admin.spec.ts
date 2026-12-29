import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminLayout } from './admin-layout';
import { ChargesPage, PlansPage } from './billing-pages';
import { OverviewPage } from './overview-page';
import { StudioPage } from './studio-page';

const detail = {
  id: '1',
  name: 'Estúdio Corvo',
  owner: 'Marina',
  email: 'marina@exemplo.test',
  slug: 'estudiocorvo',
  city: null,
  status: 'online',
  publishedAt: null,
  blockedAt: null,
  timeline: [],
};

describe('Área admin', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function studioPage() {
    const fixture = TestBed.createComponent(StudioPage);
    fixture.componentRef.setInput('id', '1');
    await fixture.whenStable();
    http.expectOne('/v1/admin/studios/1').flush(detail);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const click = async (text: string) => {
      Array.from(page.querySelectorAll('button'))
        .find((button) => button.textContent?.trim() === text)!
        .click();
      await fixture.whenStable();
    };
    const type = async (selector: string, value: string) => {
      const field = page.querySelector<HTMLInputElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    return { fixture, page, click, type };
  }

  it('sem sessão admin, pede a entrada e não busca nada da área', async () => {
    const fixture = TestBed.createComponent(AdminLayout);
    await fixture.whenStable();
    http.expectOne('/bff/admin/user').flush('', { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    const link = fixture.nativeElement.querySelector('a.botao');
    expect(link.getAttribute('href')).toBe('/bff/admin/login?returnUrl=/admin');
  });

  it('só suspende com motivo e com o endereço digitado, e pede o segundo fator quando a API exige', async () => {
    const { fixture, page, click, type } = await studioPage();
    await click('Suspender estúdio');
    const submit = async () => {
      page.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };

    await submit();
    expect(page.textContent).toContain('Escreva o motivo para continuar.');
    expect(page.textContent).toContain('O endereço digitado não confere.');

    await type('textarea', 'Fotos de terceiros');
    await type('form input', 'estudiocorvo');
    await submit();
    const request = http.expectOne('/v1/admin/studios/1/suspend');
    expect(request.request.body).toEqual({ reason: 'Fotos de terceiros', confirm: 'estudiocorvo' });
    request.flush(
      { type: 'urn:nankora:step-up-required' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await fixture.whenStable();

    expect(page.textContent).toContain('Confirme que é você');
    expect(page.querySelector('app-sheet a.botao')!.getAttribute('href')).toBe(
      '/bff/admin/login?again=true&returnUrl=%2Fadmin%2Ftatuadores%2F1%3Facao%3Dsuspend',
    );
  });

  it('deixa desligadas as ações que dependem da cobrança', async () => {
    const { page } = await studioPage();

    const off = Array.from(page.querySelectorAll<HTMLButtonElement>('button:disabled'));
    expect(off.map((button) => button.textContent?.trim())).toEqual([
      'Dar cortesia',
      'Estender teste',
      'Cancelar assinatura',
      'Estornar fatura',
    ]);
  });

  it('mostra zerados os números da cobrança, sem valor inventado', async () => {
    const fixture = TestBed.createComponent(OverviewPage);
    await fixture.whenStable();
    http.expectOne('/v1/admin/overview').flush({
      studios: { online: 2, draft: 1, suspended: 0, revoked: 0 },
      pilotPending: 0,
      deadLetters: [],
      at: '2027-01-12T12:00:00Z',
    });
    await fixture.whenStable();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('R$ 0');
    expect(text).toContain('Situação dos 3 estúdios');
  });

  it('avisa a fila morta do Booking', async () => {
    const fixture = TestBed.createComponent(OverviewPage);
    await fixture.whenStable();
    http.expectOne('/v1/admin/overview').flush({
      studios: { online: 1, draft: 0, suspended: 0, revoked: 0 },
      pilotPending: 0,
      deadLetters: [{ name: 'Booking', messages: 4 }],
      at: '2027-01-12T12:00:00Z',
    });
    await fixture.whenStable();

    const text: string = fixture.nativeElement.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('Fila morta do Booking com 4 mensagens');
    expect(text).not.toContain('acesso ao piloto');
  });

  it('não oferece ações nas telas da cobrança', async () => {
    for (const page of [ChargesPage, PlansPage]) {
      const fixture = TestBed.createComponent(page);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('button, input:not(:disabled)')).toBeNull();
    }
  });
});
