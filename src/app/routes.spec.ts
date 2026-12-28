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
    expect(element.textContent).toContain('15 dias grátis');
    await harness.navigateByUrl('/privacidade');
    expect(element.textContent).toContain('Política de privacidade');
    TestBed.inject(HttpTestingController).verify();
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

describe('link antigo da página do tatuador', () => {
  it('vai para o subdomínio', async () => {
    const replaced: string[] = [];
    const location = {
      protocol: 'http:',
      hostname: 'localhost',
      port: '4200',
      replace: (url: string) => replaced.push(url),
    };
    setup(null);
    const fake = new Proxy(document, {
      get: (target, key) => {
        if (key === 'location') return location;
        const value = Reflect.get(target, key) as unknown;
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    TestBed.overrideProvider(DOCUMENT, { useValue: fake });

    await TestBed.inject(Router).navigateByUrl('/Ana');

    expect(replaced).toEqual(['http://ana.localhost:4200/']);
  });
});

describe('endereços da página de um tatuador', () => {
  beforeEach(() => setup('ana'));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('a raiz pede os dados do tatuador do subdomínio', async () => {
    const harness = await RouterTestingHarness.create('/');
    TestBed.inject(HttpTestingController).expectOne('/v1/public/ana').flush(studio);
    await harness.fixture.whenStable();

    expect(harness.fixture.nativeElement.textContent).toContain('Reservar com Ana Tattoo');
  });

  it('/login e /register são do cliente', async () => {
    expect((await open('/login')).parentElement!.textContent).toContain('conta de cliente');
  });

  it('o painel não existe aqui: volta à página', async () => {
    await RouterTestingHarness.create('/painel');
    TestBed.inject(HttpTestingController).expectOne('/v1/public/ana').flush(studio);

    expect(TestBed.inject(Router).url).toBe('/');
  });
});
