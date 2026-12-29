import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../../session';
import { hourLines } from './settings-hours';
import { SettingsPage } from './settings-page';

describe('resumo dos horários', () => {
  it('junta os dias seguidos com o mesmo horário e põe os fechados no fim', () => {
    const day = (n: number, to = '19:00') => ({ day: n, from: '10:00', to });
    expect(hourLines([day(2), day(3), day(4), day(5), day(6, '16:00')])).toEqual([
      ['Terça a sexta', '10:00 às 19:00'],
      ['Sábado', '10:00 às 16:00'],
      ['Domingo e segunda', 'Fechado'],
    ]);
    expect(hourLines([day(1), day(3)]).map((l) => l[0])).toEqual([
      'Segunda',
      'Quarta',
      'Domingo, terça, quinta, sexta e sábado',
    ]);
  });
});

describe('interruptores das configurações', () => {
  it('salva o conjunto inteiro na hora e volta ao que era se não salvar', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), Session],
    });
    const fixture = TestBed.createComponent(SettingsPage);
    const http = TestBed.inject(HttpTestingController);
    const emails = {
      newOrder: true,
      proofSubmitted: true,
      proofReminder: true,
      changes: true,
      agendaSummary: false,
    };
    http.expectOne('/v1/studio/settings').flush({ slug: 'ana', data: {} });
    http.expectOne('/v1/studio/preferences').flush({ chatEnabled: true, emails });
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const switches = () => [...element.querySelectorAll<HTMLInputElement>('[role=switch]')];

    expect(switches().map((s) => s.checked)).toEqual([true, true, true, true, false, true]);

    switches()[0].click();
    const saving = http.expectOne({ method: 'PUT', url: '/v1/studio/preferences' });
    expect(saving.request.body).toEqual({
      chatEnabled: true,
      emails: { ...emails, newOrder: false },
    });
    saving.flush(saving.request.body);
    await fixture.whenStable();

    switches()[5].click();
    // A tela mostra a escolha antes de a resposta chegar.
    fixture.detectChanges();
    http
      .expectOne({ method: 'PUT', url: '/v1/studio/preferences' })
      .flush(null, { status: 500, statusText: 'Erro' });
    await fixture.whenStable();

    expect(switches().map((s) => s.checked)).toEqual([false, true, true, true, false, true]);
    expect(element.textContent).toContain('Não salvou');
  });
});
