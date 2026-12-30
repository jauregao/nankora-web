import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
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

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    vi.stubGlobal('fetch', request);
  });
  afterEach(() => {
    delete window.turnstile;
    vi.unstubAllGlobals();
    request.mockReset();
  });

  async function open(captchaSiteKey: string | null = null) {
    const fixture = TestBed.createComponent(StudioChat);
    fixture.componentRef.setInput('slug', 'ana');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('#mensagem')!;
    input.dispatchEvent(new Event('focus'));
    TestBed.inject(HttpTestingController)
      .expectOne('/v1/public/ana/chat/config')
      .flush({ captchaSiteKey });
    await fixture.whenStable();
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
    expect(element.querySelector('dl')!.textContent).toContain('8 × 12 cm');
    expect(element.textContent).toContain('Continuar');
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
    // Só a saudação fica na tela.
    expect(element.querySelectorAll('.fala').length).toBe(1);
    expect(element.textContent).toContain('Preencher o formulário');
    expect(input.value).toBe('Oi');

    await send('Oi');
    expect(element.textContent).toContain('Espere um minuto');
  });

  it('com CAPTCHA, manda o token e pede outro depois de cada envio', async () => {
    const reset = vi.fn();
    window.turnstile = {
      render: (_, options) => {
        (options['callback'] as (token: string) => void)('token-1');
        return 'widget';
      },
      reset,
    };
    request.mockResolvedValueOnce(new Response(null, { status: 403 }));
    const { element, send } = await open('chave');

    await send('Oi');

    expect(JSON.parse(request.mock.calls[0][1]!.body as string).captchaToken).toBe('token-1');
    expect(element.textContent).toContain('não é um robô');
    expect(reset).toHaveBeenCalledWith('widget');
  });

  it('no limite do dia, fecha o campo e sobra o formulário', async () => {
    request.mockResolvedValueOnce(
      new Response(JSON.stringify({ type: 'daily-limit' }), { status: 503 }),
    );
    const { element, send } = await open();

    await send('Oi');

    expect(element.textContent).toContain('volta amanhã');
    expect(element.querySelector('#mensagem')).toBeNull();
    expect(element.textContent).toContain('Preencher o formulário');
  });

  it('com a sessão vencida, guarda a conversa e ela volta depois do login', async () => {
    request.mockResolvedValueOnce(sse({ type: 'text', text: 'Qual tamanho?' }, { type: 'done' }));
    request.mockResolvedValueOnce(new Response(null, { status: 401 }));
    const first = await open();
    await first.send('Um corvo');
    await first.send('8 por 12');

    expect(first.element.textContent).toContain('Sua sessão acabou');
    expect(first.element.querySelector('a.botao')?.getAttribute('href')).toBe(
      '/bff/register?returnUrl=/pedir/ana/chat',
    );

    const again = TestBed.createComponent(StudioChat);
    again.componentRef.setInput('slug', 'ana');
    await again.whenStable();
    const element = again.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Qual tamanho?');
    expect(element.querySelector<HTMLInputElement>('#mensagem')!.value).toBe('8 por 12');
    expect(localStorage.getItem('nankora.conversa.ana')).toBeNull();
  });

  it('anexa a referência na conversa sem mandar nada ao assistente, e recusa o que não é imagem', async () => {
    const fixture = TestBed.createComponent(StudioChat);
    fixture.componentRef.setInput('slug', 'ana');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const field = element.querySelector<HTMLInputElement>('input[type=file]')!;
    async function choose(file: File) {
      Object.defineProperty(field, 'files', { value: [file], configurable: true });
      field.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    }

    // O Vitest não lê um Blob do jsdom.
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:corvo');
    await choose(new File(['x'], 'corvo.png', { type: 'image/png' }));
    await choose(new File(['x'], 'nota.pdf', { type: 'application/pdf' }));

    expect(element.querySelectorAll('img.anexo').length).toBe(1);
    expect(element.querySelector('[role=alert]')).not.toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it('no teste do tatuador, se apresenta pelo nome do estúdio e não pede imagem', async () => {
    const fixture = TestBed.createComponent(StudioChat);
    fixture.componentRef.setInput('slug', 'ana');
    fixture.componentRef.setInput('studio', 'Ana Tattoo');
    fixture.componentRef.setInput('preview', true);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Sou o assistente virtual do Ana Tattoo');
    expect(element.querySelector('input[type=file]')).toBeNull();
  });
});
