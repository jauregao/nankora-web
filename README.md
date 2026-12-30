# nankora-web

Front-end da Nankora. O back-end fica no repositório [nankora-api](https://github.com/jauregao/nankora-api).

> **Estado atual:** página do tatuador (`ana.localhost`), que leva ao pedido de orçamento e ao chat no endereço principal, login pelo gateway e painel do tatuador com a identidade visual: o dia e os avisos (`/painel`), o calendário com remarcar, cancelar, concluir e bloquear (`/painel/calendario`), o faturamento por situação e por cliente (`/painel/faturamento`), a taxa paga ao estúdio, só para controle próprio (`/painel/faturamento/taxa` e `/painel/configuracoes/taxa`, com aviso no Início), as configurações por assunto (`/painel/configuracoes`), flashes e galeria (`/painel/flashes`), o editor da página com prévia (`/painel/pagina`), várias sessões por projeto. O cliente baixa ou apaga os próprios dados em `/meus-dados`, e o tatuador exporta os dados ou exclui o estúdio nas configurações. Ali também escolhe quais e-mails recebe e liga ou desliga o chat; desligado, a página do tatuador e o pedido só oferecem o formulário. O tatuador confere o comprovante do sinal no pedido e configura preços em `/painel/precos`. A home apresenta o produto, com preço de demonstração, termos e privacidade; a mesma conta serve para cliente e tatuador, com cadastro, confirmação de e-mail e senha nas telas do Keycloak; quem tatua cria o estúdio no botão "Criar meu estúdio" do painel. Antes de o painel abrir, o tatuador passa pelo formulário de liberação em 7 etapas, que salva sozinho e só publica a página no envio (`src/app/pages/onboarding/`). Em `/pedir/<slug>` o cliente, com conta, envia o pedido e acompanha a resposta em `/meus-pedidos`; o tatuador responde em `/painel/orcamentos`. Em `/pedir/<slug>/chat`, com login, o cliente conversa com o assistente de IA, que responde dúvidas e monta um resumo da ideia. No painel (`/painel/assistente`) o tatuador testa o próprio assistente e lê as conversas dos últimos 30 dias. Com as chaves do Turnstile na API, o chat mostra o CAPTCHA. No pedido aprovado, o cliente escolhe o dia num calendário mensal, escolhe a hora e manda o comprovante no mesmo passo (`/meus-pedidos/<id>/horario`). As telas do cliente seguem o desenho (quadros G): cabeçalho com o nome do estúdio, conteúdo à esquerda e um cartão ao lado, que no celular vai para baixo.

## Objetivo

Interface da plataforma de orçamento e agenda para tatuadores, com três áreas:

- **Cliente:** tira dúvidas no chat e pede orçamento, sempre com conta.
- **Painel:** quem tem estúdio faz login, define preços e agenda e valida os comprovantes.
- **Admin** (`/admin`): login próprio com segundo fator; visão geral, tatuadores (busca, filtro, suspender e reativar), piloto, sistema, auditoria e segurança. As telas de cobrança e `/painel/assinatura` estão zeradas até a integração (MVP 2).

A página do tatuador chega montada do servidor, com título, descrição e imagem para a busca e a prévia do link. Nas telas de pedido e de horário valem as cores e a fonte que o estúdio publicou.

## Endereços

O nome na frente do domínio decide o site (`src/app/tenant.ts`).

| Endereço           | Telas |
| ------------------ | ----- |
| `localhost`        | `/` home, `/termos`, `/privacidade`, `/login`, `/register`, `/pedir/<slug>`, `/pedir/<slug>/chat`, `/meus-pedidos`, `/meus-dados`, `/painel`, `/admin` |
| `<slug>.localhost` | `/` página do tatuador; `/pedir`, `/login` e `/register` levam ao endereço principal |

Um link antigo como `localhost/ana` leva a `ana.localhost`. Em produção vale o mesmo com `nankora.app`.

## Base visual

Cores, campos, botões, cartões e mensagens ficam em `src/styles.scss`; vazio, erro e carregando em `src/app/ui/`; os layouts público, logado e com menu lateral em `src/app/layouts/`.

## Tecnologias

| Área               | Tecnologia                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------- |
| Framework          | Angular 22, standalone components, Router                                                 |
| Linguagem e estilo | TypeScript 6, SCSS; fontes Pirata One e Archivo servidas pelo próprio app (`@fontsource`) |
| Servidor da página | Angular SSR (`@angular/ssr`) com Express |
| Testes             | Vitest com jsdom                                                                          |
| Formatação         | Prettier                                                                                  |

## Como executar

Requer Node.js 24 e npm 11.

```powershell
npm install
```

```powershell
npm start
```

A aplicação abre em `http://localhost:4200`.

Antes, suba a infraestrutura e os quatro serviços do [nankora-api](https://github.com/jauregao/nankora-api). Em desenvolvimento, `proxy.conf.json` encaminha `/v1`, `/bff` e o retorno do login ao gateway em `http://localhost:5253`, então o navegador vê uma origem só. O usuário de teste é `ana` ou `bruno`, com a senha `DEV_USER_PASSWORD` do `.env` da API. A área admin usa outro login; veja o README da API.

Testes:

```powershell
npm test
```

Os testes de ponta a ponta das telas (Playwright) ficam no `nankora-api`, em `e2e/tests/6-telas*.spec.ts`, porque precisam do ambiente inteiro. O CI de lá baixa este repositório no branch de mesmo nome.

Build de produção, gerado em `dist/`:

```powershell
npm run build
```

O build tem duas partes: os arquivos do navegador e o servidor que monta a raiz (página do tatuador e home). Para rodar o servidor (porta 4000, ou `PORT`):

```powershell
$env:API_URL = 'http://localhost:5253'; npm run serve:ssr
```

| Variável | Para quê |
| -------- | -------- |
| `API_URL` | De onde o servidor lê os dados públicos do estúdio (padrão `http://localhost:5253`). Em produção, o endereço interno do Booking: pelo gateway também funciona, porque o servidor repassa o IP do visitante em `X-Forwarded-For` (o gateway precisa conhecer o endereço dele, em `ForwardedHeaders__KnownNetworks`) |
| `TRUST_PROXY` | De quem o servidor aceita o IP do visitante (padrão `loopback`; em produção, o endereço do proxy com TLS) |
| `PORT` | Porta do servidor (padrão 4000) |

Na frente dele, o proxy manda `/v1`, `/bff`, `/signin-oidc`, `/signout-callback-oidc`, `/signin-oidc-admin` e `/signout-callback-oidc-admin` para o gateway, o resto para este servidor, e informa `X-Forwarded-Proto`. Os domínios aceitos estão em `security.allowedHosts` no `angular.json`.

## Demonstração

Para ver todas as telas com dados, rode no [nankora-api](https://github.com/jauregao/nankora-api#demonstração), com os serviços e este app no ar:

```powershell
node demo/seed.mjs --apagar-tudo
```

> Apaga os dados locais antes de criar a demonstração.

Senha de todas as contas abaixo: **`demo-nankora-2026`**. Entre em http://localhost:4200/login (depois de sair de uma conta, ou numa janela anônima para usar duas ao mesmo tempo).

**Tatuadora:** `tatuadora@nankora.test`, painel em http://localhost:4200/painel e página pública em http://ana.localhost:4200.

**Clientes**, cada um numa situação (pedidos em http://localhost:4200/meus-pedidos):

| Login | O que ver |
|---|---|
| `julia@nankora.test` | vários pedidos: pergunta do estúdio para responder, horário para marcar, sessão confirmada (remarcar ou cancelar) e concluída (cuidados) |
| `diego@nankora.test` | orçamento aprovado: marcar o horário com o comprovante, ou desistir |
| `rafael@nankora.test` | comprovante em análise (a tatuadora confirma ou recusa) |
| `tiago@nankora.test` | comprovante recusado: reenviar em até 24 horas |
| `helena@nankora.test` | o estúdio propôs outro horário: aceitar ou manter |
| `bianca@nankora.test` | projeto de 3 sessões: uma feita, uma marcada, uma por marcar |
| `marcos@nankora.test`, `paula@nankora.test` | pedido esperando resposta (o da Paula está para vencer) |
| `carla@nankora.test` | pergunta já respondida, com foto |
| `lucas@nankora.test` | várias sessões concluídas |
| `hoje@nankora.test` | sessão de hoje às 9h (a tatuadora conclui ou marca "não veio") |
| `sofia@nankora.test` | não compareceu |
| `andre@nankora.test` | o cliente cancelou a sessão: o orçamento volta a aprovado, para marcar de novo |
| `otavio@nankora.test` | o estúdio cancelou a sessão: o orçamento volta a aprovado, para marcar de novo |
| `priscila@nankora.test` | pedido recusado |
| `nina@nankora.test` | cliente desistiu do orçamento |
| `vencido@nankora.test` | aprovado e não marcado a tempo |
| `expirado@nankora.test` | pedido que o estúdio não respondeu |

No painel há também calendário com bloqueios, faturamento, taxa paga ao estúdio (com cobranças atrasadas e uma paga), flashes, galeria, editor da página, preços, configurações e uma conversa do assistente. Os e-mails ficam em http://localhost:8025.

A área admin usa outro login; veja o [README da API](https://github.com/jauregao/nankora-api#demonstração).

## Arquitetura

```mermaid
flowchart TB
    cliente([Cliente]) --> publica[Página pública]
    tatuador([Tatuador]) --> painel[Painel]
    busca([Busca e prévia de link]) --> ssr[Servidor da página]
    administracao([Administração]) --> admin[Área admin]
    subgraph web[nankora-web / Angular]
        publica
        painel
        ssr
        admin
    end
    publica --> gateway[Gateway YARP / BFF]
    painel --> gateway
    admin --> gateway
    ssr -- lê o que é público --> servicos
    gateway --> keycloak[Keycloak]
    gateway --> servicos[Serviços do nankora-api]
```

## Principais decisões

| Decisão                                                 | Motivo                                                    |
| ------------------------------------------------------- | --------------------------------------------------------- |
| Caminhos relativos e proxy no desenvolvimento, sem CORS | Cookie de sessão na mesma origem                          |
| O navegador fala só com o Gateway                       | Um ponto de entrada para autenticação e limites de acesso |
| Login com Keycloak pelo BFF, sessão em cookie           | Tokens não ficam expostos ao JavaScript                   |
| Pedido, chat e login no endereço principal              | Uma sessão só; a página do tatuador só leva até lá        |
| Só a raiz é montada no servidor (ADR 0032)              | Busca e prévia de link; o que depende da conta continua no navegador, e o servidor não vê cookie |
| Telas fora da home descem quando abertas                | Pacote inicial de 387 kB (limite de 500 kB) |
| Tema do estúdio só com contraste mínimo                 | 4,5:1 no texto e 3:1 no destaque; fora disso o formulário usa as cores do Nankora |
| Entrar, cadastrar e recuperar senha nas telas do Keycloak | O app não recebe senha |
| Conversa guardada só no navegador; resposta em partes com `fetch` | Sem dado do visitante no servidor, e o `HttpClient` não entrega SSE de um `POST` |
| Interruptores salvam na hora e voltam se a API recusar | Sem botão de salvar no desenho |
| Sem tela de pagamento                                   | O cliente só envia o comprovante                          |
| Área admin carregada sob demanda, com sessão própria    | Fora do pacote inicial; o login do site não a abre        |
| Telas de cobrança zeradas e sem botão                   | Não há integração; nada de dado inventado                 |
| Paleta Sangue e osso, fundo escuro                      | Identidade da marca; o vermelho fica só no que pede ação  |
| Fontes dentro do app, sem Google Fonts                  | Nenhum dado do visitante vai para terceiros               |
| Formulário de liberação no lugar do painel, sem rota    | Nenhuma tela do painel abre antes de publicar             |

Os registros completos estão nos [ADRs do nankora-api](https://github.com/jauregao/nankora-api/tree/main/docs/adr).
