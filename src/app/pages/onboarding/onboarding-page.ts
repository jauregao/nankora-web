import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, MyStudio, OnboardingData, PricePreview, SlugCheck, User, bodyPartNames } from '../../api';
import { Session } from '../../session';
import { State } from '../../ui/state';
import { Cents } from './cents';
import { careTemplates, weekDays } from './onboarding-texts';
import { money, scheduleSummary } from './onboarding-summary';

export const steps = [
  { title: 'Seu estúdio', lead: 'É o que o cliente vê primeiro na sua página.' },
  { title: 'Preços', lead: 'Servem para sugerir o valor. O cliente só recebe o preço que você aprovar.' },
  {
    title: 'Sinal e Pix',
    lead: 'O sinal segura o horário e vai direto para você. O Nankora não recebe nem guarda dinheiro.',
  },
  { title: 'Agenda', lead: 'O cliente só consegue escolher horários dentro do que você marcar aqui.' },
  {
    title: 'Cuidados e avisos',
    lead: 'Vão na sua página e nos e-mails. O assistente responde o cliente com o que estiver escrito aqui.',
  },
  { title: 'Políticas e perguntas', lead: 'Combinado claro antes da sessão evita discussão depois.' },
  {
    title: 'Revisar e enviar',
    lead: 'Confira tudo. Depois de enviar, o painel abre e a página vai ao ar.',
  },
];

/** Em qual etapa fica o campo que a API recusou. */
export function stepOf(field: string): number {
  const group = field.split('.')[0];
  const groups: Record<string, number> = { prices: 2, deposit: 3, schedule: 4, care: 5, policies: 6 };
  return groups[group] ?? 1;
}

/** Campo em branco vai como ausente. */
const withoutBlanks = (data: OnboardingData): OnboardingData =>
  JSON.parse(JSON.stringify(data, (_, value) => (value === '' ? null : value)));

type View = 'loading' | 'failed' | 'blocked' | 'form' | 'later' | 'done';

/**
 * Formulário de liberação do estúdio. Salva sozinho enquanto o tatuador digita; o painel só abre depois do envio.
 */
@Component({
  selector: 'app-onboarding-page',
  imports: [Cents, FormsModule, State],
  templateUrl: './onboarding-page.html',
  styleUrls: ['./onboarding-page.scss', './onboarding-page.fields.scss', './onboarding-page.controls.scss', './onboarding-page.states.scss'],
})
export class OnboardingPage {
  readonly user = input.required<User>();
  readonly published = output<MyStudio>();

  private readonly api = inject(Api);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly steps = steps;
  protected readonly partNames = bodyPartNames;
  /** Na ordem do desenho. */
  protected readonly parts = [
    'antebraco', 'braco', 'perna', 'coxa', 'peito', 'costas', 'costela', 'pescoco', 'mao', 'pe',
  ];
  protected readonly days = weekDays;
  protected readonly keyTypes = [
    { value: 'cpf', label: 'CPF' },
    { value: 'phone', label: 'Celular' },
    { value: 'email', label: 'E-mail' },
    { value: 'random', label: 'Aleatória' },
  ];
  protected readonly deadlines = [24, 48, 72];
  protected readonly careFields = [
    { field: 'before', label: 'Antes da sessão', about: 'para antes' },
    { field: 'after', label: 'Depois da sessão', about: 'para depois' },
    { field: 'warnings', label: 'Avisos importantes', about: 'de avisos' },
  ] as const;

  protected readonly view = signal<View>('loading');
  protected readonly step = signal(1);
  protected readonly title = computed(() => steps[this.step() - 1]);
  protected readonly savedAt = signal('');
  protected readonly saveFailed = signal(false);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly checking = signal(false);
  protected readonly sending = signal(false);
  protected readonly sendFailed = signal(false);
  protected readonly slug = signal<SlugCheck | null>(null);
  protected readonly preview = signal<PricePreview | null>(null);
  protected readonly copied = signal(false);
  protected confirmed = false;
  protected readonly askedConfirm = signal(false);
  protected readonly photo = signal('');
  protected readonly photoError = signal('');
  /** Pergunta aberta para edição na etapa 6. */
  protected readonly editing = signal<number | null>(null);
  private photoAsked = false;

  /** Preenchido ao carregar; a tela só aparece depois. */
  protected data!: OnboardingData;
  private studio: MyStudio | null = null;

  private dirty = false;
  private saving: Promise<boolean> | null = null;
  private saveTimer?: ReturnType<typeof setTimeout>;
  private checkTimer?: ReturnType<typeof setTimeout>;

  protected get host(): string {
    return this.document.location.host;
  }

  protected get address(): string {
    return `${this.data.slug}.${this.host}`;
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.saveTimer);
      clearTimeout(this.checkTimer);
      this.showPhoto(null);
    });
    this.load();
  }

  protected load() {
    this.view.set('loading');
    this.api.onboarding().subscribe({
      next: ({ data, step, updatedAt }) => {
        // O rascunho pode vir pela metade: os blocos sempre existem na tela.
        this.data = {
          ...data,
          prices: { ...data.prices, bodyParts: data.prices?.bodyParts ?? {} },
          deposit: { ...data.deposit },
          schedule: { ...data.schedule, days: data.schedule?.days ?? [] },
          care: { ...data.care },
          policies: { ...data.policies, faq: data.policies?.faq ?? [] },
        };
        this.step.set(step);
        if (updatedAt) this.view.set('blocked');
        else this.open();
      },
      error: (error: HttpErrorResponse) => this.fail(error, () => this.view.set('failed')),
    });
  }

  protected open() {
    this.view.set('form');
    this.enterStep();
  }

  protected changed() {
    // Na revisão só existe a caixa de conferência: a lista do que falta não pode sumir ao marcá-la.
    if (this.step() === 7) return;
    this.dirty = true;
    this.errors.set({});
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.save(), 800);
    if (this.step() === 1 || this.step() === 2) {
      clearTimeout(this.checkTimer);
      this.checkTimer = setTimeout(() => this.enterStep(), 400);
    }
  }

  protected async go(step: number) {
    this.editing.set(null);
    this.step.set(step);
    this.dirty = true;
    this.enterStep();
    this.document.defaultView?.scrollTo?.(0, 0);
    await this.save();
    if (step === 7) await this.check();
  }

  protected async later() {
    this.dirty = true;
    if (await this.save()) this.view.set('later');
  }

  /** Um salvamento por vez; o que for digitado durante um envio vai no seguinte. */
  protected save(): Promise<boolean> {
    clearTimeout(this.saveTimer);
    this.saving ??= this.flush().finally(() => (this.saving = null));
    return this.saving;
  }

  private async flush(): Promise<boolean> {
    while (this.dirty) {
      this.dirty = false;
      try {
        const saved = await firstValueFrom(
          this.api.saveOnboarding(this.step(), withoutBlanks(this.data)),
        );
        this.savedAt.set(
          new Date(saved.updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        );
        this.saveFailed.set(false);
      } catch (error) {
        this.dirty = true;
        this.fail(error as HttpErrorResponse, () => this.saveFailed.set(true));
        return false;
      }
    }
    return true;
  }

  /** Pede a lista do que falta à própria API: sem a confirmação, ela nunca publica. */
  private async check() {
    this.checking.set(true);
    this.sendFailed.set(false);
    try {
      await firstValueFrom(this.api.submitOnboarding(false));
    } catch (error) {
      this.reject(error as HttpErrorResponse);
    }
    this.checking.set(false);
  }

  protected async send() {
    if (this.sending()) return;
    if (!this.confirmed) {
      this.askedConfirm.set(true);
      return;
    }
    this.sending.set(true);
    this.sendFailed.set(false);
    this.dirty = true;
    if (await this.save()) {
      try {
        this.studio = await firstValueFrom(this.api.submitOnboarding(true));
        this.view.set('done');
      } catch (error) {
        this.reject(error as HttpErrorResponse);
      }
    }
    this.sending.set(false);
  }

  private reject(error: HttpErrorResponse) {
    const fields = error.error?.errors as Record<string, string[]> | undefined;
    if (fields) {
      const { confirmed: _, ...rest } = fields;
      this.errors.set(Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v[0]])));
    } else this.fail(error, () => this.sendFailed.set(true));
  }

  protected missing() {
    return Object.entries(this.errors()).map(([field, message]) => ({
      field,
      message,
      step: stepOf(field),
    }));
  }

  protected copy() {
    const { protocol } = this.document.location;
    void navigator.clipboard
      ?.writeText(`${protocol}//${this.address}/`)
      .then(() => this.copied.set(true));
  }

  protected async finish() {
    // O formulário aparece em qualquer tela do painel: "ir para o painel" é o Início.
    await this.router.navigateByUrl('/painel');
    this.published.emit(this.studio!);
  }

  protected useSuggestion(slug: string) {
    this.data.slug = slug;
    this.changed();
  }

  protected togglePart(part: string, checked: boolean) {
    if (checked) this.data.prices!.bodyParts![part] = 0;
    else delete this.data.prices!.bodyParts![part];
    this.changed();
  }

  protected setPart(part: string, value: number | null) {
    this.data.prices!.bodyParts![part] = value ?? 0;
    this.changed();
  }

  protected day(day: number) {
    return this.data.schedule!.days!.find((d) => d.day === day);
  }

  protected toggleDay(day: number, checked: boolean) {
    const schedule = this.data.schedule!;
    schedule.days = checked
      ? [...schedule.days!, { day, from: '10:00', to: '19:00' }].sort((a, b) => a.day - b.day)
      : schedule.days!.filter((d) => d.day !== day);
    this.changed();
  }

  protected useTemplate(field: 'before' | 'after' | 'warnings') {
    this.data.care![field] = careTemplates[field];
    this.changed();
  }

  protected addQuestion() {
    const faq = this.data.policies!.faq!;
    faq.push({ question: '', answer: '' });
    this.editing.set(faq.length - 1);
  }

  protected removeQuestion(index: number) {
    this.data.policies!.faq!.splice(index, 1);
    this.editing.set(null);
    this.changed();
  }

  protected pickPhoto(files: FileList | null | undefined) {
    const file = files?.[0];
    if (!file) return;
    this.photoError.set('');
    this.api.uploadStudioPhoto(file).subscribe({
      next: () => this.showPhoto(file),
      error: (error: HttpErrorResponse) =>
        this.fail(error, () =>
          this.photoError.set(error.error?.errors?.photo?.[0] ?? 'Não deu para enviar a imagem.'),
        ),
    });
  }

  protected removePhoto() {
    this.photoError.set('');
    this.api.deleteStudioPhoto().subscribe({
      next: () => this.showPhoto(null),
      error: (error: HttpErrorResponse) =>
        this.fail(error, () => this.photoError.set('Não deu para remover a imagem.')),
    });
  }

  private showPhoto(blob: Blob | null) {
    if (this.photo()) URL.revokeObjectURL(this.photo());
    this.photo.set(blob ? URL.createObjectURL(blob) : '');
  }

  /** Sem foto a API responde 404: o campo só fica vazio. */
  private loadPhoto() {
    if (this.photoAsked) return;
    this.photoAsked = true;
    this.api.studioPhoto().subscribe({ next: (blob) => this.showPhoto(blob), error: () => {} });
  }

  /** Etapas com algo faltando, cada uma com suas mensagens. */
  protected pending() {
    const missing = this.missing();
    return steps.slice(0, 6).map((item, index) => ({
      step: index + 1,
      title: item.title,
      messages: missing.filter((m) => m.step === index + 1).map((m) => m.message),
    }));
  }

  /** 150 → "2h30". */
  protected duration(minutes: number): string {
    const rest = minutes % 60;
    const hours = Math.floor(minutes / 60);
    return hours ? `${hours}h${rest ? String(rest).padStart(2, '0') : ''}` : `${rest} min`;
  }

  protected depositExample(): number | null {
    const { type, value } = this.data.deposit!;
    return type === 'percent' && value ? (600 * value) / 100 : null;
  }

  protected summaries() {
    const { displayName, city, prices, deposit, schedule, care, policies } = this.data;
    const sign =
      deposit!.type === 'fixed' ? money(deposit!.value) : `${deposit!.value ?? '—'}% do orçamento`;
    const written = [care!.before, care!.after, care!.warnings].filter(Boolean).length;
    const rules = [
      policies!.reschedule && 'remarcação',
      policies!.cancel && 'cancelamento',
      policies!.noShow && 'atraso',
    ].filter(Boolean);
    const questions = policies!.faq!.length === 1 ? '1 pergunta' : `${policies!.faq!.length} perguntas`;
    const policy = rules.length ? `${rules.join(', ')} e ${questions}` : questions;
    return [
      `${displayName || '—'}, ${city || '—'}. ${this.address}`,
      `Mínimo ${money(prices!.minimumPrice)}, ${money(prices!.pricePerCm2, true)} por cm². Atende ${Object.keys(prices!.bodyParts!).length} locais do corpo.`,
      `${sign}, em até ${deposit!.deadlineHours ?? '—'} h. Chave ${deposit!.pixKey || '—'}`,
      scheduleSummary(schedule!.days!),
      written === 3 ? 'Antes, depois e avisos preenchidos.' : `${written} de 3 textos preenchidos.`,
      `${policy.charAt(0).toUpperCase()}${policy.slice(1)}.`,
    ].map((text, index) => ({ step: index + 1, title: steps[index].title, text }));
  }

  private enterStep() {
    if (this.step() === 1) {
      this.checkSlug();
      this.loadPhoto();
    }
    if (this.step() === 2) this.loadPreview();
  }

  private checkSlug() {
    const value = this.data.slug;
    if (!value) return this.slug.set(null);
    this.api.checkSlug(value).subscribe({
      // Resposta atrasada de um valor antigo é ignorada.
      next: (check) => value === this.data.slug && this.slug.set(check),
      error: () => this.slug.set(null),
    });
  }

  private loadPreview() {
    this.api.previewPrices(withoutBlanks(this.data).prices!).subscribe({
      next: (preview) => this.preview.set(preview),
      error: () => this.preview.set(null),
    });
  }

  private fail(error: HttpErrorResponse, otherwise: () => void) {
    if (error.status === 401) this.session.expired();
    else otherwise();
  }
}
