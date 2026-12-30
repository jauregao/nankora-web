import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../../session';
import { OnboardingPage, stepOf } from './onboarding-page';

describe('formulário de liberação', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [Session, provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.useRealTimers();
  });

  function open(step = 1) {
    const fixture = TestBed.createComponent(OnboardingPage);
    fixture.componentRef.setInput('user', { name: 'rafa', roles: ['tatuador'], logoutUrl: '/sair' });
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne('/v1/studio/onboarding')
      .flush({ submitted: false, step, updatedAt: null, data: { slug: 'rafa' } });
    if (step === 1)
      http.expectOne('/v1/studio/onboarding/photo').flush(new Blob(), { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    return { fixture, http, element: fixture.nativeElement as HTMLElement };
  }

  const type = (element: HTMLElement, name: string, value: string) => {
    const input = element.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  it('salva sozinho depois que a digitação para, sem mandar campo em branco', async () => {
    const { fixture, http, element } = open();
    http.expectOne('/v1/studio/onboarding/slug?value=rafa').flush({ available: true, reason: null, suggestions: [] });
    await vi.advanceTimersByTimeAsync(0);

    type(element, 'displayName', 'Rafa Ink');
    type(element, 'city', '');
    vi.advanceTimersByTime(799);
    http.expectNone((r) => r.method === 'PUT');
    vi.advanceTimersByTime(1);

    const save = http.expectOne((r) => r.method === 'PUT');
    expect(save.request.body.data.displayName).toBe('Rafa Ink');
    expect(save.request.body.data.city).toBeNull();
    save.flush({ updatedAt: '2026-12-28T14:39:00Z' });
    http.expectOne('/v1/studio/onboarding/slug?value=rafa').flush({ available: true, reason: null, suggestions: [] });
    await vi.runAllTimersAsync();
    fixture.detectChanges();
    expect(element.textContent).toContain('Salvo automaticamente às');
  });

  it('quando não salva, avisa e mantém o que foi digitado', async () => {
    const { fixture, http, element } = open(3);
    await vi.advanceTimersByTimeAsync(0);

    type(element, 'pixName', 'Marina');
    vi.advanceTimersByTime(800);
    http.expectOne((r) => r.method === 'PUT').flush(null, { status: 500, statusText: 'Erro' });
    await vi.runAllTimersAsync();
    fixture.detectChanges();

    expect(element.textContent).toContain('Não deu para salvar');
    expect(element.querySelector<HTMLInputElement>('[name="pixName"]')!.value).toBe('Marina');
  });

  it('na revisão, mostra o que falta e não deixa enviar', async () => {
    const { fixture, http, element } = open(6);
    await vi.advanceTimersByTimeAsync(0);

    element.querySelector<HTMLButtonElement>('.avancar')!.click();
    http.expectOne((r) => r.method === 'PUT').flush({ updatedAt: '2026-12-28T14:39:00Z' });
    await vi.advanceTimersByTimeAsync(0);
    http.expectOne('/v1/studio/onboarding/submit').flush(
      { errors: { 'deposit.pixKey': ['Informe a chave.'], confirmed: ['Confira.'] } },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(element.textContent).toContain('Informe a chave.');
    expect(element.textContent).toContain('Falta 1 item obrigatório para enviar.');
    expect(element.textContent).not.toContain('Confira.');
    expect(element.querySelector<HTMLButtonElement>('.avancar')!.disabled).toBe(true);
  });

  it('na revisão, sem marcar a caixa, o botão avisa e nada é enviado', async () => {
    const { fixture, http, element } = open(6);
    await vi.advanceTimersByTimeAsync(0);
    element.querySelector<HTMLButtonElement>('.avancar')!.click();
    http.expectOne((r) => r.method === 'PUT').flush({ updatedAt: '2026-12-28T14:39:00Z' });
    await vi.advanceTimersByTimeAsync(0);
    http.expectOne('/v1/studio/onboarding/submit').flush({});
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();

    element.querySelector<HTMLButtonElement>('.avancar')!.click();
    fixture.detectChanges();

    expect(element.textContent).toContain('Marque a caixa para enviar.');
    http.expectNone('/v1/studio/onboarding/submit');
  });

  it('cada erro da API leva à etapa do campo', () => {
    expect(stepOf('slug')).toBe(1);
    expect(stepOf('prices.pricePerCm2')).toBe(2);
    expect(stepOf('deposit.pixKey')).toBe(3);
    expect(stepOf('schedule.days')).toBe(4);
    expect(stepOf('policies.faq')).toBe(6);
  });
});
