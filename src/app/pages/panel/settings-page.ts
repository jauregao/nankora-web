import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OnboardingData } from '../../api';
import { messages, refusal } from '../../errors';
import { Session } from '../../session';
import { Loading } from '../../ui/loading';
import { Sheet } from '../../ui/sheet';
import { State } from '../../ui/state';
import { weekDays } from '../onboarding/onboarding-texts';
import { EmailChoices, PanelApi, Preferences, Section, Settings } from './panel-api';
import { hourLines } from './settings-hours';

interface Card {
  saving?: boolean;
  saved?: boolean;
  errors?: string[];
}

/** O que o formulário edita: a mesma forma da API, sem nulos, com os sete dias da semana. */
function draft(data: OnboardingData) {
  return {
    profile: {
      displayName: data.displayName ?? '',
      ownerName: data.ownerName ?? '',
      city: data.city ?? '',
      whatsApp: data.whatsApp ?? '',
      instagram: data.instagram ?? '',
      bio: data.bio ?? '',
    },
    deposit: {
      pixKeyType: data.deposit?.pixKeyType ?? 'cpf',
      pixKey: data.deposit?.pixKey ?? '',
      pixName: data.deposit?.pixName ?? '',
      type: data.deposit?.type ?? 'percent',
      value: data.deposit?.value ?? null,
      deadlineHours: data.deposit?.deadlineHours ?? 48,
    },
    days: [1, 2, 3, 4, 5, 6, 0].map((day) => {
      const found = data.schedule?.days?.find((d) => d.day === day);
      return { day, open: !!found, from: found?.from ?? '10:00', to: found?.to ?? '19:00' };
    }),
    lunchFrom: data.schedule?.lunchFrom ?? '',
    lunchTo: data.schedule?.lunchTo ?? '',
    rules: {
      breakMinutes: data.schedule?.breakMinutes ?? 30,
      noticeDays: data.schedule?.noticeDays ?? 2,
      replyDays: data.schedule?.replyDays ?? 3,
      minimumAge: data.minimumAge ?? 18,
      reschedule: data.policies?.reschedule ?? '',
      cancel: data.policies?.cancel ?? '',
      noShow: data.policies?.noShow ?? '',
    },
  };
}

const emailNames: [keyof EmailChoices, string][] = [
  ['newOrder', 'Pedido novo'],
  ['proofSubmitted', 'Comprovante enviado'],
  ['proofReminder', 'Lembrar de conferir comprovante'],
  ['changes', 'Remarcação ou cancelamento'],
  ['agendaSummary', 'Resumo da agenda de manhã'],
];

/** Configurações (quadro D2): o que foi respondido na liberação, um cartão por assunto. */
@Component({
  selector: 'app-settings-page',
  imports: [FormsModule, Loading, RouterLink, Sheet, State],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})
export class SettingsPage {
  private readonly api = inject(PanelApi);
  private readonly location = inject(DOCUMENT).location;
  protected readonly session = inject(Session);

  protected readonly weekDays = weekDays;
  protected readonly form = signal<ReturnType<typeof draft> | null>(null);
  protected readonly failed = signal(false);
  protected readonly editingHours = signal(false);
  protected readonly cards = signal<Partial<Record<Section, Card>>>({});
  private readonly saved = signal<Settings | null>(null);
  protected readonly studioName = computed(() => this.saved()?.data.displayName ?? '');
  protected readonly deleting = signal<{ sending?: boolean; errors?: string[] } | null>(null);
  protected confirmation = '';
  protected readonly emailNames = emailNames;
  protected readonly preferences = signal<Preferences | null>(null);
  protected readonly switching = signal(false);
  /** O cartão em que o último interruptor não salvou. */
  protected readonly notSwitched = signal<'emails' | 'chat' | null>(null);

  protected readonly address = computed(() => `${this.saved()?.slug}.${this.location.host}`);
  protected readonly hours = computed(() => {
    const schedule = this.saved()?.data.schedule;
    const lines = hourLines(schedule?.days ?? []);
    if (schedule?.lunchFrom) lines.push(['Almoço', `${schedule.lunchFrom} às ${schedule.lunchTo}`]);
    return lines;
  });

  constructor() {
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.api.settings().subscribe({
      next: (settings) => {
        this.saved.set(settings);
        this.form.set(draft(settings.data));
      },
      error: () => this.failed.set(true),
    });
    this.api.preferences().subscribe({
      next: (preferences) => this.preferences.set(preferences),
      error: () => this.failed.set(true),
    });
  }

  protected switchEmail(name: keyof EmailChoices, on: boolean) {
    const current = this.preferences()!;
    this.keep('emails', { ...current, emails: { ...current.emails, [name]: on } });
  }

  protected switchChat(on: boolean) {
    this.keep('chat', { ...this.preferences()!, chatEnabled: on });
  }

  /** O interruptor muda na hora e volta se não salvar. */
  private keep(card: 'emails' | 'chat', change: Preferences) {
    const before = this.preferences()!;
    this.preferences.set(change);
    this.switching.set(true);
    this.notSwitched.set(null);
    this.api.savePreferences(change).subscribe({
      next: () => this.switching.set(false),
      error: () => {
        this.preferences.set(before);
        this.switching.set(false);
        this.notSwitched.set(card);
      },
    });
  }

  protected save(section: Section) {
    if (this.cards()[section]?.saving) return;
    this.card(section, { saving: true });
    this.api.saveSettings(section, this.change()).subscribe({
      next: (settings) => {
        this.saved.set(settings);
        this.card(section, { saved: true });
        if (section === 'schedule') this.editingHours.set(false);
        if (section === 'profile')
          this.session.studio.update(
            (studio) => studio && { ...studio, displayName: settings.data.displayName! },
          );
      },
      // O que foi digitado continua na tela.
      error: (error: HttpErrorResponse) =>
        this.card(section, {
          errors: messages(error, 'Não salvou. Confira a internet e tente de novo.'),
        }),
    });
  }

  protected askDelete() {
    this.confirmation = '';
    this.deleting.set({});
  }

  protected closeDelete() {
    this.deleting.set(null);
  }

  protected confirmed() {
    return this.confirmation.trim().toLowerCase() === this.studioName().trim().toLowerCase();
  }

  protected deleteStudio() {
    if (!this.confirmed() || this.deleting()?.sending) return;
    this.deleting.set({ sending: true });
    this.api.deleteStudio(this.confirmation.trim()).subscribe({
      // Carrega de novo: o painel não tem mais estúdio.
      next: () => this.location.assign('/'),
      error: (error: HttpErrorResponse) =>
        this.deleting.set({
          errors: refusal(error, 'Não excluiu. Confira a internet e tente de novo.'),
        }),
    });
  }

  private card(section: Section, state: Card) {
    this.cards.update((cards) => ({ ...cards, [section]: state }));
  }

  private change(): OnboardingData {
    const form = this.form()!;
    const { breakMinutes, noticeDays, replyDays, minimumAge, ...policies } = form.rules;
    return {
      ...form.profile,
      minimumAge,
      deposit: form.deposit,
      schedule: {
        days: form.days.filter((d) => d.open).map(({ day, from, to }) => ({ day, from, to })),
        lunchFrom: form.lunchFrom || null,
        lunchTo: form.lunchTo || null,
        breakMinutes,
        noticeDays,
        replyDays,
      },
      policies,
    };
  }
}
