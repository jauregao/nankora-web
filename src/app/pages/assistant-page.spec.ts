import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../session';
import { AssistantPage } from './assistant-page';

describe('assistente no painel', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), Session],
    }),
  );

  async function open() {
    const fixture = TestBed.createComponent(AssistantPage);
    await fixture.whenStable();
    const http = TestBed.inject(HttpTestingController);
    const element = fixture.nativeElement as HTMLElement;
    async function showConversations() {
      element.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1].click();
      await fixture.whenStable();
    }
    return { fixture, http, element, showConversations };
  }

  it('lista as conversas com o resumo', async () => {
    const { http, element, showConversations } = await open();

    http.expectOne('/v1/studio/assistant/conversations').flush([
      {
        id: '1',
        updatedAt: '2027-02-01T12:00:00Z',
        turns: [{ role: 'user', content: 'Fazem lobo?' }],
        summary: { idea: 'Um lobo', bodyPart: 'braco', widthCm: 8, heightCm: 10 },
      },
    ]);
    await showConversations();

    expect(element.textContent).toContain('Montou o resumo');
    expect(element.textContent).toContain('Fazem lobo?');
    expect(element.textContent).toContain('Um lobo');
    expect(element.textContent).toContain('Braço');
  });

  it('avisa quando não carrega', async () => {
    const { http, element, showConversations } = await open();

    http
      .expectOne('/v1/studio/assistant/conversations')
      .flush(null, { status: 500, statusText: 'erro' });
    await showConversations();

    expect(element.textContent).toContain('Não carregou');
  });
});
