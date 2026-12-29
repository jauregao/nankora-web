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
      '/bff/login?returnUrl=/painel',
    );

    await harness.navigateByUrl('/register');
    expect(element.querySelector('a.botao')?.getAttribute('href')).toBe(
      '/bff/register?returnUrl=/painel',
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

  it('endereço desconhecido ou nome inválido volta à home', async () => {
    for (const url of ['/ana/nada/aqui', '/Não%20Existe']) {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl(url);
      expect(TestBed.inject(Router).url).toBe('/');
      TestBed.resetTestingModule();
      setup(null);
    }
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
    fakeLocation('localhost', replaced);

    await TestBed.inject(Router).navigateByUrl('/Ana');

    expect(replaced).toEqual(['http://ana.localhost:4200/']);
  });
});

describe('da página do tatuador para o site principal', () => {
  it.each([
    ['/pedir', 'http://localhost:4200/pedir/ana'],
    ['/login', 'http://localhost:4200/login?returnUrl=/pedir/ana'],
    ['/register', 'http://localhost:4200/register?returnUrl=/pedir/ana'],
  ])('%s vai para %s', async (path, target) => {
    const replaced: string[] = [];
    setup('ana');
    fakeLocation('ana.localhost', replaced);

    await TestBed.inject(Router).navigateByUrl(path);

    expect(replaced).toEqual([target]);
  });
});

describe('endereços da página de um tatuador', () => {
  beforeEach(() => setup('ana'));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('a raiz pede os dados do tatuador do subdomínio', async () => {
    const harness = await RouterTestingHarness.create('/');
    TestBed.inject(HttpTestingController).expectOne('/v1/public/ana').flush(studio);
    TestBed.inject(HttpTestingController)
      .expectOne('/v1/public/ana/showcase')
      .flush({ flashes: [], gallery: [] });
    await harness.fixture.whenStable();

    expect(harness.fixture.nativeElement.textContent).toContain('Ana Tattoo');
  });

  it('o painel não existe aqui: volta à página', async () => {
    await RouterTestingHarness.create('/painel');
    TestBed.inject(HttpTestingController).expectOne('/v1/public/ana').flush(studio);
    TestBed.inject(HttpTestingController)
      .expectOne('/v1/public/ana/showcase')
      .flush({ flashes: [], gallery: [] });

    expect(TestBed.inject(Router).url).toBe('/');
  });
});
