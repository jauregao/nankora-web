import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Api, bodyPartNames } from '../api';
import { messages } from '../errors';
import { session } from '../session';

const number = () => new FormControl<number | null>(null);

/** Perfil público e tabela usada no orçamento. A validação é a da API. */
@Component({
  selector: 'app-prices-page',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main>
      <h1>Preços e perfil</h1>
      <p><a routerLink="/painel">Voltar ao painel</a></p>

      @if (signedOut()) {
        <p><a class="botao" href="/bff/login?returnUrl=/painel/precos">Entrar</a></p>
      }
      @if (failed()) {
        <p role="alert">Não foi possível carregar. O back-end está no ar?</p>
      }

      @if (ready()) {
        <section>
          <h2>Perfil</h2>
          <form [formGroup]="profile" (ngSubmit)="saveProfile()">
            <label>Nome do estúdio <input formControlName="displayName" /></label>
            <label>Apresentação <textarea formControlName="bio" rows="3"></textarea></label>
            <button [disabled]="saving()">Salvar perfil</button>
          </form>
        </section>

        <section>
          <h2>Tabela de preços</h2>
          <form [formGroup]="prices" (ngSubmit)="savePrices()">
            <div class="lado-a-lado">
              <label
                >Preço por cm² (R$) <input formControlName="pricePerCm2" type="number" step="0.01"
              /></label>
              <label
                >Valor mínimo (R$) <input formControlName="minimumPrice" type="number" step="0.01"
              /></label>
              <label
                >Fator colorida <input formControlName="colorMultiplier" type="number" step="0.01"
              /></label>
              <label
                >Fator sombreado
                <input formControlName="shadingMultiplier" type="number" step="0.01"
              /></label>
              <label
                >cm² por hora <input formControlName="cm2PerHour" type="number" step="0.01"
              /></label>
              <label
                >Margem da faixa (%)
                <input formControlName="rangePercent" type="number" step="0.01"
              /></label>
            </div>

            <fieldset>
              <legend>Partes do corpo atendidas e o fator de cada uma</legend>
              @for (part of parts; track part) {
                <div class="parte">
                  <label class="marcar">
                    <input
                      type="checkbox"
                      [checked]="factors()[part] !== undefined"
                      (change)="toggle(part, $event)"
                    />
                    {{ names[part] }}
                  </label>
                  @if (factors()[part] !== undefined) {
                    <input
                      type="number"
                      step="0.01"
                      [attr.aria-label]="'Fator de ' + names[part]"
                      [value]="factors()[part]"
                      (input)="setFactor(part, $event)"
                    />
                  }
                </div>
              }
            </fieldset>
            <button [disabled]="saving()">Salvar preços</button>
          </form>
        </section>

        @if (notice()) {
          <p role="status">{{ notice() }}</p>
        }
        @if (errors().length) {
          <ul role="alert">
            @for (error of errors(); track error) {
              <li>{{ error }}</li>
            }
          </ul>
        }
      }
    </main>
  `,
  styles: `
    fieldset {
      border: 1px solid var(--linha);
      margin: 0 0 1rem;
      padding: 0.75rem 1rem 0;
    }
    .parte {
      display: grid;
      grid-template-columns: 1fr 6rem;
      align-items: center;
      margin-bottom: 0.5rem;
    }
    .parte label {
      margin: 0;
    }
  `,
})
export class PricesPage {
  private readonly api = inject(Api);

  protected readonly names = bodyPartNames;
  protected readonly parts = Object.keys(bodyPartNames);
  protected readonly ready = signal(false);
  protected readonly saving = signal(false);
  protected readonly notice = signal('');
  protected readonly errors = signal<string[]>([]);
  protected readonly factors = signal<Record<string, number | undefined>>({});

  protected readonly profile = new FormGroup({
    displayName: new FormControl('', { nonNullable: true }),
    bio: new FormControl('', { nonNullable: true }),
  });
  protected readonly prices = new FormGroup({
    pricePerCm2: number(),
    minimumPrice: number(),
    colorMultiplier: number(),
    shadingMultiplier: number(),
    cm2PerHour: number(),
    rangePercent: number(),
  });

  private readonly session = session(() => this.load());
  protected readonly signedOut = this.session.signedOut;
  protected readonly failed = this.session.failed;

  protected toggle(part: string, event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.factors.update((factors) => ({ ...factors, [part]: checked ? 1 : undefined }));
  }

  protected setFactor(part: string, event: Event) {
    const value = Number((event.target as HTMLInputElement).value);
    this.factors.update((factors) => ({ ...factors, [part]: value }));
  }

  protected saveProfile() {
    const { displayName, bio } = this.profile.getRawValue();
    this.save(this.api.saveProfile({ displayName, bio }), 'Perfil salvo.');
  }

  protected savePrices() {
    const values = this.prices.getRawValue();
    const bodyPartMultipliers = Object.fromEntries(
      Object.entries(this.factors()).filter(
        (entry): entry is [string, number] => entry[1] !== undefined,
      ),
    );
    this.save(
      this.api.savePriceTable({
        pricePerCm2: values.pricePerCm2 ?? 0,
        minimumPrice: values.minimumPrice ?? 0,
        colorMultiplier: values.colorMultiplier ?? 0,
        shadingMultiplier: values.shadingMultiplier ?? 0,
        cm2PerHour: values.cm2PerHour ?? 0,
        rangePercent: values.rangePercent ?? 0,
        bodyPartMultipliers,
      }),
      'Preços salvos. O próximo orçamento já usa estes valores.',
    );
  }

  private save(request: Observable<unknown>, done: string) {
    if (this.saving()) return;
    this.saving.set(true);
    this.notice.set('');
    this.errors.set([]);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.notice.set(done);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        if (error.status === 401) {
          this.ready.set(false);
          this.session.expired();
        } else {
          this.errors.set(messages(error, 'Não foi possível salvar. Tente de novo.'));
        }
      },
    });
  }

  private load() {
    this.api.profile().subscribe({
      next: (profile) => {
        this.profile.setValue({ displayName: profile.displayName, bio: profile.bio ?? '' });
        this.api.priceTable().subscribe({
          next: (table) => {
            this.prices.patchValue(table);
            this.factors.set(table.bodyPartMultipliers);
            this.ready.set(true);
          },
          // 404 é quem ainda não publicou preços: o formulário abre vazio.
          error: (error: HttpErrorResponse) =>
            (error.status === 404 ? this.ready : this.failed).set(true),
        });
      },
      error: () => this.failed.set(true),
    });
  }
}
