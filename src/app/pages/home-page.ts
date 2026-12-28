import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Home do produto, como no desenho aprovado. O preço é de demonstração: nada é cobrado. */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage {
  protected readonly register = '/bff/register?returnUrl=/painel';

  protected readonly steps = [
    ['O pedido chega completo', 'Ideia, referências, local do corpo e tamanho, de uma vez.'],
    ['Você decide o preço', 'A calculadora sugere. Nada vai ao cliente sem você aprovar.'],
    [
      'O cliente escolhe o horário',
      'Só aparecem os horários livres. Sem dois clientes na mesma cadeira.',
    ],
    ['O sinal vai direto pra você', 'Pix na sua chave. Você confere o comprovante e confirma.'],
  ];

  protected scrollTo(section: HTMLElement) {
    section.scrollIntoView({ behavior: 'smooth' });
  }
}
