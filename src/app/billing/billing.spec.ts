import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subscription } from './subscription';
import { SubscriptionBand } from './subscription-band';
import { SubscriptionPage } from './subscription-page';
import { Suspended } from './suspended';

describe('Assinatura', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('sem a cobrança ligada, não mostra valor, data, fatura nem botão de cobrar', async () => {
    const fixture = TestBed.createComponent(SubscriptionPage);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.textContent).toContain('A cobrança ainda não está ligada');
    expect(page.textContent).not.toMatch(/R\$|\d{2}\/\d{2}|final \d/);
    expect(page.querySelector('button')).toBeNull();
    expect(Array.from(page.querySelectorAll('input')).every((input) => input.disabled)).toBe(true);
  });

  it('mostra a faixa só quando há situação para avisar', async () => {
    const fixture = TestBed.createComponent(SubscriptionBand);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.trim()).toBe('');

    TestBed.inject(Subscription).state.set('restricted');
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('só para leitura');
  });

  it('avisa a suspensão sem dizer o motivo interno', async () => {
    const fixture = TestBed.createComponent(Suspended);
    fixture.componentRef.setInput('logoutUrl', '/bff/logout');
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Seu estúdio está suspenso');
    expect(fixture.nativeElement.querySelector('a[href="/bff/logout"]')).not.toBeNull();
  });
});
