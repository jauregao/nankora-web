import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MyDataPage } from './my-data-page';

describe('meus dados', () => {
  it('só apaga com a palavra digitada e mostra o motivo da recusa', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MyDataPage);
    http.expectOne('/bff/user').flush({ name: 'c', roles: [], logoutUrl: '/bff/logout?sid=1' });
    await fixture.whenStable();

    const page = fixture.nativeElement as HTMLElement;
    const button = (text: string) =>
      [...page.querySelectorAll('button')].find((b) => b.textContent!.trim() === text)!;
    expect(page.querySelector('a[href="/v1/client/data"]')).not.toBeNull();
    button('Apagar meus dados').click();
    await fixture.whenStable();

    const submit = () => page.querySelector<HTMLButtonElement>('dialog button[type=submit]')!;
    expect(submit().disabled).toBe(true);
    const input = page.querySelector<HTMLInputElement>('dialog input')!;
    input.value = 'APAGAR';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    submit().click();

    const request = http.expectOne('/v1/client/data/erase');
    expect(request.request.body).toEqual({ confirm: 'APAGAR' });
    request.flush({ detail: 'Você tem sessão marcada.' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(page.querySelector('dialog')!.textContent).toContain('Você tem sessão marcada.');
  });
});
