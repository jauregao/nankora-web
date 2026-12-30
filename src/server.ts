import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

// Arquivos e páginas. `/v1`, `/bff` e o retorno do login são do gateway: o proxy na frente separa.
const app = express();
// Atrás do proxy com TLS, o endereço montado na prévia do link precisa ser https.
const engine = new AngularNodeAppEngine({
  trustProxyHeaders: ['x-forwarded-proto', 'x-forwarded-for'],
});

// Quem está na frente (o proxy com TLS) diz o IP do visitante; só ele é acreditado.
app.set('trust proxy', process.env['TRUST_PROXY'] || 'loopback');

// A página não é embutida em outro site, e em HTTPS o navegador passa a só aceitar HTTPS.
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=2592000');
  next();
});

app.use(
  express.static(join(import.meta.dirname, '../browser'), {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  // O IP segue para a API: o limite de chamadas é por visitante, e não pelo IP deste servidor.
  engine
    .handle(req, { visitorIp: req.ip })
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) throw error;
    console.log(`Nankora no ar em http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
