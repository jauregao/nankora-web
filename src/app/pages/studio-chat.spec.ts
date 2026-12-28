import { TestBed } from '@angular/core/testing';
import { StudioChat } from './studio-chat';

function sse(...events: object[]) {
  const body = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('');
  // Em dois pedaços, cortando uma linha ao meio.
  const bytes = new TextEncoder().encode(body);
  const half = Math.floor(bytes.length / 2);
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, half));
        controller.enqueue(bytes.slice(half));
        controller.close();
      },
    }),
  );
}

describe('chat do estúdio', () => {
  const request = vi.fn<typeof fetch>();

  beforeEach(() => vi.stubGlobal('fetch', request));
  afterEach(() => {
    vi.unstubAllGlobals();
    request.mockReset();
  });

  async function open() {
    const fixture = TestBed.createComponent(StudioChat);
    fixture.componentRef.setInput('slug', 'ana');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector('input')!;
    async function send(message: string) {
      input.value = message;
      input.dispatchEvent(new Event('input'));
      await fixture.componentInstance.send();
      await fixture.whenStable();
    }
    return { element, input, send };
  }

  it('junta as partes da resposta, mostra o resumo e manda o histórico', async () => {
    request.mockResolvedValueOnce(
      sse(
        {
          type: 'summary',
          summary: { idea: 'Um corvo', bodyPart: 'braco', widthCm: 8, heightCm: 12 },
        },
        { type: 'text', text: 'Confira ' },
        { type: 'text', text: 'o resumo.' },
        { type: 'done' },
      ),
    );
    request.mockResolvedValueOnce(sse({ type: 'text', text: 'Sim.' }, { type: 'done' }));
    const { element, input, send } = await open();

    await send('Um corvo no braço');
    await send('Pode ser');

    expect(element.textContent).toContain('Confira o resumo.');
    expect(element.textContent).toContain('Braço · 8 × 12 cm · preta');
    expect(input.value).toBe('');
    const sent = JSON.parse(request.mock.calls[1][1]!.body as string);
    expect(sent.messages.map((m: { role: string }) => m.role)).toEqual([
      'user',
      'assistant',
      'user',
    ]);
  });

  it('sem resposta, avisa e devolve a mensagem para o campo', async () => {
    request.mockResolvedValueOnce(
      sse({ type: 'error', text: 'O assistente não respondeu agora.' }),
    );
    request.mockResolvedValueOnce(new Response(null, { status: 429 }));
    const { element, input, send } = await open();

    await send('Oi');
    expect(element.textContent).toContain('não respondeu');
    expect(element.querySelector('.fala')).toBeNull();
    expect(input.value).toBe('Oi');

    await send('Oi');
    expect(element.textContent).toContain('Espere um minuto');
  });
});
