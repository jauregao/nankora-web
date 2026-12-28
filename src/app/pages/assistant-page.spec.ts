import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Session } from '../session';
import { AssistantPage } from './assistant-page';

describe('assistente no painel', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), Session],
    }),
  );

  async function open() {
    const fixture = TestBed.createComponent(AssistantPage);
    await fixture.whenStable();
    const http = TestBed.inject(HttpTestingController);
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, http, element };
  }

  it('lista as conversas com o resumo', async () => {
    const { fixture, http, element } = await open();

    http.expectOne('/v1/studio/assistant/conversations').flush([
      {
        id: '1',
        updatedAt: '2027-02-01T12:00:00Z',
        turns: [{ role: 'user', content: 'Fazem lobo?' }],
        summary: { idea: 'Um lobo', bodyPart: 'braco', widthCm: 8, heightCm: 10 },
      },
    ]);
    await fixture.whenStable();

    expect(element.textContent).toContain('Fazem lobo?');
    expect(element.textContent).toContain('Um lobo');
    expect(element.textContent).toContain('Braço');
  });

  it('avisa quando não carrega', async () => {
    const { fixture, http, element } = await open();

    http
      .expectOne('/v1/studio/assistant/conversations')
      .flush(null, { status: 500, statusText: 'erro' });
    await fixture.whenStable();

    expect(element.textContent).toContain('Não foi possível carregar as conversas');
  });
});
