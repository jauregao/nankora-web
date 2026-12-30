import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SecurityPage } from './security-page';

const factor = (id: string, type: string) => ({
  id,
  type,
  label: null,
  created: '2026-08-02T12:00:00Z',
  remaining: type === 'recovery-authn-codes' ? 7 : null,
  total: type === 'recovery-authn-codes' ? 10 : null,
});

describe('Segurança do admin', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(factors: ReturnType<typeof factor>[], signIns: unknown = []) {
    const fixture = TestBed.createComponent(SecurityPage);
    await fixture.whenStable();
    http.expectOne('/bff/admin/security').flush({ sessions: [], factors, signIns });
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  const links = (page: HTMLElement) =>
    Array.from(page.querySelectorAll('.fatores a')).map((a) => a.getAttribute('href'));

  it('não deixa remover o único segundo fator', async () => {
    const { page } = await open([factor('a', 'otp')]);
    expect(links(page).some((href) => href!.includes('delete_credential'))).toBe(false);
  });

  it('com passkey e aplicativo, remove a passkey pela ação do Keycloak', async () => {
    const { page } = await open([factor('p', 'webauthn'), factor('a', 'otp')]);
    expect(links(page)).toContain(
      '/bff/admin/login?returnUrl=/admin/seguranca&action=delete_credential:p',
    );
  });

  it('pede confirmação antes de gerar códigos novos', async () => {
    const { fixture, page } = await open([
      factor('a', 'otp'),
      factor('c', 'recovery-authn-codes'),
    ]);
    expect(page.textContent).toContain('7 de 10 sem uso');
    expect(page.querySelector('app-sheet')).toBeNull();

    Array.from(page.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Gerar novos')!
      .click();
    await fixture.whenStable();

    expect(page.querySelector('app-sheet')!.textContent).toContain('Os 7 códigos sem uso');
  });

  it('sem acesso aos eventos, mostra as entradas da auditoria', async () => {
    const { fixture, page } = await open([factor('a', 'otp')], null);
    http
      .expectOne((r) => r.url === '/v1/admin/audit')
      .flush({ items: [{ at: '2026-12-30T12:00:00Z', byYou: true }], page: 1, hasNext: false });
    await fixture.whenStable();
    expect(page.querySelector('.entradas')!.textContent).toContain('entrou');
  });
});
