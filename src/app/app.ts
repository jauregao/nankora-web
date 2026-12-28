import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** O cabeçalho e o menu são de cada layout, em `layouts/`. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {}
