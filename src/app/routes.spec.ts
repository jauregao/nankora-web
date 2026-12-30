import { DOCUMENT } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routesFor } from './app.routes';

function setup(slug: string | null) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routesFor(slug), withComponentInputBinding()),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
  });
}

async function open(url: string) {
  const harness = await RouterTestingHarness.create(url);
  harness.detectChanges();
  return harness.routeNativeElement!;
}

const studio = {
  slug: 'ana',
  displayName: 'Ana Tattoo',
  bio: null,
  timeZone: 'America/Sao_Paulo',
  bodyParts: [],
};

describe('endereços do site principal', () => {
  beforeEach(() => setup(null));

  it('/, /login e /register são do tatuador e não chamam a API', async () => {
    const harness = await RouterTestingHarness.create('/');
    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Sua agenda não é um direct');

    await harness.navigateByUrl('/login');
    expect(element.querySelector('a.botao')?.getAttribute('href')).toBe(
      '/bff/login?returnUrl=/meus-pedidos',
    );

    await harness.navigateByUrl('/register');
    expect(element.querySelector('a.botao')?.getAttribute('href')).toBe(
      '/bff/register?returnUrl=/meus-pedidos',
    );

    await harness.navigateByUrl('/termos');
    expect(element.textContent).toContain('R$ 49,90');
    await harness.navigateByUrl('/privacidade');
    expect(element.textContent).toContain('Política de privacidade');
    // Só o cabeçalho pergunta quem está logado.
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/bff/user').flush(null, { status: 401, statusText: 'Unauthorized' });
    http.verify();
  });

  it('/tatuador é a entrada de quem tatua e leva ao painel', async () => {
    const element = await open('/tatuador');

    const links = [...element.ownerDocument.querySelectorAll('a.botao')].map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toContain('/bff/login?returnUrl=/painel');
    expect(links).toContain('/bff/register?returnUrl=/painel');
  });

  it('endereço desconhecido mostra a página não encontrada, sem mudar o endereço', async () => {
    const element = await open('/ana/nada/aqui');

    expect(element.ownerDocument.body.textContent).toContain('Página não encontrada');
    expect(TestBed.inject(Router).url).toBe('/ana/nada/aqui');
  });

  it('nome inválido de estúdio volta à home', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/Não%20Existe');

    expect(TestBed.inject(Router).url).toBe('/');
  });
});

function fakeLocation(hostname: string, replaced: string[]) {
  const location = {
    protocol: 'http:',
    hostname,
    port: '4200',
    replace: (url: string) => replaced.push(url),
  };
  const fake = new Proxy(document, {
    get: (target, key) => {
      if (key === 'location') return location;
      const value = Reflect.get(target, key) as unknown;
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  TestBed.overrideProvider(DOCUMENT, { useValue: fake });
}

describe('link antigo da página do tatuador', () => {
  it('vai para o subdomínio', async () => {
    const replaced: string[] = [];
    setup(null);
    fakeLocation('nankora.localhost', replaced);

    await TestBed.inject(Router).navigateByUrl('/Ana');

    expect(replaced).toEqual(['http://ana.nankora.localhost:4200/']);
  });
});

describe('da página do tatuador para o site principal', () => {
  const main = 'http://nankora.localhost:4200';
  const back = 'http%3A//ana.nankora.localhost%3A4200/pedir/ana';

  it.each([
    ['/login', `${main}/bff/login?returnUrl=${back}`],
    ['/register', `${main}/bff/register?returnUrl=${back}`],
    ['/termos', `${main}/termos`],
    ['/privacidade', `${main}/privacidade`],
    ['/pedir/bia', 'http://bia.nankora.localhost:4200/pedir/bia'],
  ])('%s vai para %s', async (path, target) => {
    const replaced: string[] = [];
    setup('ana');
    fakeLocation('ana.nankora.localhost', replaced);

    await TestBed.inject(Router).navigateByUrl(path);

    expect(replaced).toEqual([target]);
  });

  it('o pedido antigo no site principal vai para a página do estúdio', async () => {
    const replaced: string[] = [];
    setup(null);
    fakeLocation('nankora.localhost', replaced);

    await TestBed.inject(Router).navigateByUrl('/pedir/ana/chat');

    expect(replaced).toEqual(['http://ana.nankora.localhost:4200/pedir/ana/chat']);
  });
});

describe('endereços da página de um tatuador', () => {
  beforeEach(() => setup('ana'));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('a raiz pede os dados do tatuador do subdomínio', async () => {
    const harness = await RouterTestingHarness.create('/');
    TestBed.inject(HttpTestingController)
      .expectOne('/bff/user')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    TestBed.inject(HttpTestingController).expectOne('/v1/public/ana').flush(studio);
    TestBed.inject(HttpTestingController)
      .expectOne('/v1/public/ana/showcase')
      .flush({ flashes: [], gallery: [] });
    await harness.fixture.whenStable();

    expect(harness.fixture.nativeElement.textContent).toContain('Ana Tattoo');
  });

  it('o painel não existe aqui: página não encontrada, com o nome do estúdio', async () => {
    const harness = await RouterTestingHarness.create('/painel');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/v1/public/ana').flush(studio);
    await harness.fixture.whenStable();

    const element = harness.fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Este endereço não existe na página do estúdio.');
    expect(element.querySelector('a.botao')!.getAttribute('href')).toBe('/');
  });
});
