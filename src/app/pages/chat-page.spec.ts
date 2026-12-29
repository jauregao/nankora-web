import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ChatPage } from './chat-page';

describe('pedir orçamento', () => {
  it('diz com o nome do estúdio que quem responde não é ele', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(ChatPage);
    fixture.componentRef.setInput('slug', 'ana');
    await fixture.whenStable();

    TestBed.inject(HttpTestingController)
      .expectOne('/bff/user')
      .flush({ name: 'Caio', roles: [], logoutUrl: '/bff/logout' });
    TestBed.inject(HttpTestingController)
      .expectOne('/v1/public/ana')
      .flush({ slug: 'ana', displayName: 'Ana Tattoo', bodyParts: [] });
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('não com Ana Tattoo');
  });
});
