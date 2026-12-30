import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Studio, bodyPartNames, whatsAppLink } from '../api';
import { messages } from '../errors';
import {
  Order,
  Orders,
  hoursText,
  longDate,
  maxPhotos,
  money,
  orderStatusNames,
  orderTitle,
  photoProblem,
  proofProblem,
  shortDate,
  studioDay,
  studioTime,
} from '../orders';
import { useFrame } from '../ui/frame';
import { Loading } from '../ui/loading';
import { MoveSheet } from '../ui/move-sheet';
import { Sheet } from '../ui/sheet';
import { SignIn } from '../ui/sign-in';
import { State } from '../ui/state';
import { studioTheme } from '../ui/theme';
import { UploadBox } from '../ui/upload-box';

/** Um pedido do cliente, em cada situação (quadros G5, G6 e G8). */
@Component({
  selector: 'app-my-order-page',
  imports: [Loading, MoveSheet, ReactiveFormsModule, RouterLink, Sheet, SignIn, State, UploadBox],
  templateUrl: './my-order-page.html',
  styleUrl: './my-order-page.scss',
})
export class MyOrderPage {
  readonly id = input.required<string>();

  private readonly orders = inject(Orders);
  private readonly api = inject(Api);

  protected readonly whatsAppLink = whatsAppLink;
  protected readonly names = orderStatusNames;
  protected readonly time = hoursText;
  protected readonly money = money;
  protected readonly short = shortDate;
  protected readonly long = longDate;
  protected readonly parts = bodyPartNames;
  protected readonly day = studioDay;
  protected readonly hour = studioTime;
  protected readonly max = maxPhotos;
  protected readonly answer = new FormControl('', { nonNullable: true });
  protected readonly order = signal<Order | null>(null);
  protected readonly signedOut = signal(false);
  protected readonly failed = signal(false);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly sessionNames: Record<string, string> = {
    EmAnalise: 'Sinal em conferência',
    Recusada: 'Comprovante recusado',
    Confirmada: 'Marcada',
    Concluida: 'Realizada',
    Falta: 'Não veio',
    Cancelada: 'Cancelada',
    Expirada: 'Liberada',
  };
  protected readonly proposal = computed(() =>
    this.order()?.history.find((b) => b.status === 'Confirmada' && b.proposedStartsAt),
  );
  /** A sessão que o estúdio cancelou e ainda não ganhou outro horário. */
  protected readonly canceled = computed(() => {
    const order = this.order();
    if (!order || order.booking) return null;
    return order.history.filter((b) => b.status === 'Cancelada').at(-1) ?? null;
  });
  /** A folha aberta: recusar o orçamento, cancelar ou remarcar a sessão. */
  protected readonly asked = signal<'decline' | 'cancel' | 'move' | null>(null);
  protected readonly reasons = [
    'Preço',
    'Prazo',
    'Desisti da tatuagem',
    'Vou fazer em outro estúdio',
    'Outros',
  ];
  protected readonly reason = signal('');
  protected readonly otherReason = new FormControl('', { nonNullable: true });
  /** Só o que ainda não começou dá para cancelar; remarcar, até 48 horas antes. */
  protected readonly upcoming = computed(() => {
    const booking = this.order()?.booking;
    return !!booking && Date.parse(booking.startsAt) > Date.now();
  });
  protected readonly movable = computed(() => {
    const booking = this.order()?.booking;
    return (
      booking?.status === 'Confirmada' &&
      Date.parse(booking.startsAt) - Date.now() >= 48 * 3600 * 1000
    );
  });
  protected readonly canDecline = computed(
    () => this.order()?.history.every((b) => !['Concluida', 'Falta'].includes(b.status)) ?? false,
  );
  protected readonly policies = computed(() => this.studio()?.policies?.join(' ') ?? '');
  /** A confirmação diz qual sessão vai ser cancelada. */
  protected readonly cancelText = computed(() => {
    const booking = this.order()?.booking;
    if (!booking) return '';
    const when = `Sessão de ${studioDay(booking.startsAt)}, às ${studioTime(booking.startsAt)}.`;
    return [when, this.policies(), 'A devolução do sinal é combinada direto com o estúdio.']
      .filter(Boolean)
      .join(' ');
  });
  private readonly page = signal<Studio | null>(null);
  private studioSlug = '';
  /** Cuidados e contato, com a sessão marcada. */
  protected readonly studio = computed(() => {
    const order = this.order();
    const shows =
      !!order &&
      (order.released ||
        (order.status !== 'Aprovado' && (!!order.booking || order.status === 'Expirado')));
    return shows ? this.page() : null;
  });
  /** O sinal de um pedido aprovado vem junto com a agenda. */
  protected readonly deposit = signal<number | null>(null);
  protected readonly title = computed(() => orderTitle(this.order()?.idea ?? ''));
  protected readonly heading = computed(() => {
    const order = this.order();
    if (!order) return '';
    const name = order.studioName;
    if (order.released) return 'O horário foi liberado';
    return {
      Enviado: 'Pedido enviado',
      InfoPedida: `${name} tem uma pergunta`,
      Aprovado: 'Seu orçamento foi aprovado',
      Recusado: `${name} não vai fazer este`,
      Desistido: 'Você recusou o orçamento',
      EmAnalise: `Falta ${name} conferir`,
      ComprovanteRecusado: 'Envie o comprovante de novo',
      Confirmada: 'Sessão confirmada',
      Vencido: 'O prazo para marcar passou',
      Expirado: 'O pedido expirou',
      Concluido: 'Tatuagem concluída',
      Falta: 'Sessão marcada como falta',
    }[order.status];
  });
  /** O que o estúdio escreveu e vale para a situação atual. */
  protected readonly quoted = computed(() => {
    const order = this.order();
    if (!order) return null;
    if (order.status === 'InfoPedida') return order.messages.at(-1) ?? null;
    const text =
      order.status === 'ComprovanteRecusado'
        ? order.booking?.rejectionNote
        : order.status === 'Aprovado' || order.status === 'Recusado'
          ? order.note
          : null;
    return text ? { text, at: '' } : null;
  });
  /** Antes da aprovação a ideia inteira aparece na tabela. */
  protected readonly asking = computed(() =>
    ['Enviado', 'InfoPedida', 'Expirado'].includes(this.order()?.status ?? ''),
  );
  protected readonly indexes = computed(() =>
    Array.from({ length: this.order()?.photos ?? 0 }, (_, index) => index),
  );
  private photos: File[] = [];
  private proof: File | null = null;
  /** Uma chave por arquivo escolhido: reenviar o mesmo não conta duas vezes. */
  private key = '';

  constructor() {
    useFrame(() => {
      const order = this.order();
      return order
        ? {
            studio: order.studioName,
            wide: true,
            link: { label: 'Meus pedidos', route: '/meus-pedidos' },
            theme: studioTheme(this.page()?.page),
          }
        : {};
    });
    effect(() => {
      const order = this.order();
      untracked(() => this.details(order));
    });
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  /** O que a situação pede a mais; sem resposta, a tela continua. */
  private details(order: Order | null) {
    if (!order) return;
    // A página do estúdio traz o tema, os cuidados e o contato: uma leitura só.
    if (this.studioSlug !== order.studioSlug) {
      this.studioSlug = order.studioSlug;
      this.api.studio(order.studioSlug).subscribe({
        next: (studio) => this.page.set(studio),
        error: () => (this.studioSlug = ''),
      });
    }
    if (order.status === 'Aprovado') {
      this.orders.availability(order.id).subscribe({
        next: (availability) => this.deposit.set(availability.deposit.amount),
        error: () => {},
      });
    }
  }

  protected retry() {
    this.failed.set(false);
    this.load(this.id());
  }

  private load(id: string) {
    this.orders.one(id).subscribe({
      next: (order) => this.order.set(order),
      error: (error: HttpErrorResponse) =>
        (error.status === 401 ? this.signedOut : this.failed).set(true),
    });
  }

  protected confirm(action: 'decline' | 'cancel') {
    if (this.sending()) return;
    const reason = this.reason() === 'Outros' ? this.otherReason.value.trim() : this.reason();
    this.asked.set(null);
    this.sending.set(true);
    this.problem.set('');
    const request =
      action === 'decline'
        ? this.orders.decline(this.id(), reason)
        : this.orders.cancelSession(this.id(), this.order()!.booking!.id);
    request.subscribe({
      next: (order) => this.changed(order),
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  protected changed(order: Order) {
    this.asked.set(null);
    this.sending.set(false);
    this.order.set(order);
  }

  protected answerNewTime(accept: boolean) {
    if (this.sending()) return;
    this.sending.set(true);
    this.problem.set('');
    this.orders.answerReschedule(this.id(), this.proposal()!.id, accept).subscribe({
      next: (order) => {
        this.sending.set(false);
        this.order.set(order);
      },
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  protected add(event: Event) {
    const chosen = Array.from((event.target as HTMLInputElement).files ?? []);
    this.problem.set(chosen.map(photoProblem).filter(Boolean).join(' '));
    this.photos = chosen.filter((file) => !photoProblem(file));
  }

  protected choose(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    const problem = file && proofProblem(file);
    this.problem.set(problem ?? '');
    this.proof = problem ? null : file;
    this.key = crypto.randomUUID();
  }

  protected dropPhotos() {
    this.photos = [];
    this.problem.set('');
  }

  protected dropProof() {
    this.proof = null;
  }

  protected resend() {
    if (this.sending()) return;
    if (!this.proof) {
      this.problem.set('Escolha o arquivo do comprovante.');
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    this.orders.resubmit(this.id(), this.proof, this.key).subscribe({
      next: (order) => {
        this.sending.set(false);
        this.proof = null;
        this.order.set(order);
      },
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  private refused(error: HttpErrorResponse) {
    this.sending.set(false);
    if (error.status === 401) this.signedOut.set(true);
    else if (error.status === 409) {
      // A tela estava desatualizada (outra aba, ou o estúdio mudou algo): diz o motivo e lê de novo.
      this.problem.set(error.error?.detail ?? '');
      this.load(this.id());
    } else this.problem.set(messages(error, 'Não deu para enviar. Tente de novo.').join(' '));
  }

  protected send() {
    const text = this.answer.value.trim();
    if (this.sending()) return;
    if (!text) {
      this.problem.set('Escreva a resposta.');
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    this.orders.reply(this.id(), text, this.photos).subscribe({
      next: (order) => {
        this.sending.set(false);
        this.answer.reset();
        this.photos = [];
        this.order.set(order);
      },
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }
}
