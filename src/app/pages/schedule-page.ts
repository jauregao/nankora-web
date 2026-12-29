import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, Studio, whatsAppLink } from '../api';
import { messages } from '../errors';
import {
  Availability,
  Orders,
  hoursText,
  money,
  proofProblem,
  shortDate,
  studioTime,
} from '../orders';
import { useFrame } from '../ui/frame';
import { Loading } from '../ui/loading';
import { MonthCalendar } from '../ui/month-calendar';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';
import { UploadBox } from '../ui/upload-box';

/** As perguntas como o cliente as lê (quadro E5). */
const questions = [
  { key: 'allergy', label: 'Tenho alergia a tinta, látex ou metal' },
  { key: 'diabetes', label: 'Tenho diabetes' },
  { key: 'keloid', label: 'Tenho tendência a queloide' },
  { key: 'anticoagulant', label: 'Uso anticoagulante' },
  { key: 'pregnancy', label: 'Estou grávida ou amamentando' },
] as const;

/** Escolher o dia e a hora e mandar o comprovante do sinal no mesmo passo (quadro G7). */
@Component({
  selector: 'app-schedule-page',
  imports: [Loading, MonthCalendar, ReactiveFormsModule, SignIn, State, UploadBox],
  templateUrl: './schedule-page.html',
  styleUrl: './schedule-page.scss',
})
export class SchedulePage {
  readonly id = input.required<string>();

  private readonly orders = inject(Orders);
  private readonly router = inject(Router);

  private readonly api = inject(Api);
  private readonly http = inject(HttpClient);

  protected readonly time = hoursText;
  protected readonly whatsAppLink = whatsAppLink;
  protected readonly studio = signal<Studio | null>(null);
  protected readonly money = money;
  protected readonly short = shortDate;
  protected readonly hour = studioTime;
  protected readonly availability = signal<Availability | null>(null);
  protected readonly selected = signal<string | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal('');
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly copied = signal(false);
  /** Só o nome, para o cabeçalho; sem ele a tela funciona. */
  private readonly studioName = signal('');
  private file: File | null = null;
  /** O horário que outra pessoa pegou: o comprovante fica, só falta escolher outro. */
  protected readonly lost = signal<string | null>(null);

  /** A ficha vai junto, a não ser que já tenha sido enviada (quadro E5). */
  protected readonly needsHealth = signal(false);
  protected readonly questions = questions;
  protected readonly health = new FormGroup({
    allergy: new FormControl(false, { nonNullable: true }),
    diabetes: new FormControl(false, { nonNullable: true }),
    keloid: new FormControl(false, { nonNullable: true }),
    anticoagulant: new FormControl(false, { nonNullable: true }),
    pregnancy: new FormControl(false, { nonNullable: true }),
    none: new FormControl(false, { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true }),
    accepted: new FormControl(false, { nonNullable: true }),
  });

  /** A hora em que a sessão escolhida termina, no fuso do estúdio. */
  protected readonly end = computed(() => {
    const start = this.selected();
    if (!start) return '';
    const [hours, minutes] = studioTime(start).split(':').map(Number);
    const total = hours * 60 + minutes + this.availability()!.minutes;
    const two = (value: number) => String(value).padStart(2, '0');
    return `${two(Math.floor(total / 60) % 24)}:${two(total % 60)}`;
  });

  /** Uma chave por horário e arquivo: reenviar o mesmo não marca duas vezes. */
  private readonly attempt = signal(0);
  private readonly key = computed(() => {
    this.selected();
    this.attempt();
    return crypto.randomUUID();
  });

  constructor() {
    useFrame(() => ({
      studio: this.studioName() || 'Nankora',
      wide: true,
      link: { label: 'Voltar ao pedido', route: `/meus-pedidos/${this.id()}` },
    }));
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.load();
        this.orders.one(id).subscribe({
          next: (order) => {
            this.studioName.set(order.studioName);
            this.needsHealth.set(!order.hasHealth);
            // Os cuidados do termo e o WhatsApp da agenda cheia vêm da página do estúdio.
            this.contact(order.studioSlug);
          },
          error: () => {},
        });
      });
    });
  }

  /** "Nenhuma" e as outras respostas não andam juntas. */
  protected nothing() {
    if (!this.health.controls.none.value) return;
    for (const question of this.questions) this.health.controls[question.key].setValue(false);
  }

  protected answered() {
    this.health.controls.none.setValue(false);
  }

  private contact(slug: string) {
    this.api.studio(slug).subscribe({ next: (studio) => this.studio.set(studio), error: () => {} });
  }

  protected retry() {
    this.failed.set('');
    this.load();
  }

  private load() {
    this.orders.availability(this.id()).subscribe({
      next: (availability) => {
        this.availability.set(availability);
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.signedOut.set(true);
        else {
          this.availability.set(null);
          this.failed.set(messages(error, 'Confira sua internet e tente de novo.').join(' '));
        }
      },
    });
  }

  protected copy(key: string) {
    navigator.clipboard?.writeText(key).then(() => this.copied.set(true));
  }

  protected choose(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    const problem = file && proofProblem(file);
    this.problem.set(problem ?? '');
    this.file = problem ? null : file;
    this.attempt.update((n) => n + 1);
  }

  protected drop() {
    this.file = null;
    this.attempt.update((n) => n + 1);
  }

  protected send() {
    const start = this.selected();
    if (this.sending() || !start) return;
    const missing = this.needsHealth() ? this.healthProblem() : '';
    if (missing || !this.file) {
      this.problem.set(missing || 'Escolha o arquivo do comprovante.');
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    if (!this.needsHealth()) {
      this.book(start, this.file);
      return;
    }
    const file = this.file;
    const { none, ...answers } = this.health.getRawValue();
    this.http.put(`/v1/orders/${this.id()}/health`, answers).subscribe({
      next: () => this.book(start, file),
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  private healthProblem() {
    const value = this.health.getRawValue();
    if (!value.none && !this.questions.some((question) => value[question.key]))
      return 'Responda a ficha de saúde, nem que seja “Nenhuma das opções”.';
    return value.accepted ? '' : 'Aceite o termo para reservar.';
  }

  private book(start: string, file: File) {
    this.orders.book(this.id(), start, file, this.key()).subscribe({
      next: () => this.router.navigate(['/meus-pedidos', this.id()]),
      error: (error: HttpErrorResponse) => {
        // Alguém ficou com o horário: o calendário é lido de novo.
        if (error.status === 409) {
          this.sending.set(false);
          this.lost.set(start);
          this.selected.set(null);
          this.load();
        } else this.refused(error);
      },
    });
  }

  private refused(error: HttpErrorResponse) {
    this.sending.set(false);
    if (error.status === 401) this.signedOut.set(true);
    else this.problem.set(messages(error, 'Não deu para enviar. Tente de novo.').join(' '));
  }
}
