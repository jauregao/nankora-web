import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { BookingPage } from './booking-page';

describe('busca e prévia de link', () => {
  it('leva o título, a descrição e a foto que o estúdio publicou', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(BookingPage);
    fixture.componentRef.setInput('slug', 'corvo');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/v1/public/corvo').flush({
      slug: 'corvo',
      displayName: 'Estúdio Corvo',
      city: 'Campinas',
      bio: 'Blackwork e traço fino.\nCom hora marcada.',
      bodyParts: [],
    });
    http
      .expectOne('/v1/public/corvo/showcase')
      .flush({ flashes: [], gallery: [{ id: '9', kind: 'gallery' }] });
    fixture.detectChanges();

    const meta = TestBed.inject(Meta);
    expect(TestBed.inject(Title).getTitle()).toBe('Estúdio Corvo · Tatuagem em Campinas');
    expect(meta.getTag('name="description"')!.content).toBe(
      'Blackwork e traço fino. Com hora marcada.',
    );
    expect(meta.getTag('property="og:image"')!.content).toMatch(
      /^https?:\/\/.+\/v1\/public\/corvo\/showcase\/9\/photo$/,
    );
  });
});
