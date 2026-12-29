import { Directive, DoCheck, ElementRef, inject } from '@angular/core';

/** Mostra o dinheiro com centavos ("4,00") quando ninguém está digitando no campo. */
@Directive({ selector: 'input[type=number][appCents]' })
export class Cents implements DoCheck {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  ngDoCheck() {
    const value = this.input.valueAsNumber;
    if (this.input.ownerDocument.activeElement === this.input || Number.isNaN(value)) return;
    const text = value.toFixed(2);
    if (this.input.value !== text) this.input.value = text;
  }
}
