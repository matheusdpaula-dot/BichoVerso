# BichoVerso 🥚

Bichinho virtual inspirado no Tamagotchi: você escolhe um animal entre **513 espécies** (ou busca
qualquer outra espécie do mundo pela internet), choca o ovo e cuida do filhote: **alimentar, dar água,
dar remédio, brincar**, e também limpar, pôr para dormir e fazer carinho.

- **O relógio não para:** o tempo do jogo continua passando com o app fechado. Ao voltar, você vê
  "Enquanto você estava fora…" com tudo o que aconteceu.
- **Notificações no celular:** um pequeno servidor calcula quando o bicho vai ficar com fome, com sede,
  doente, quando vai crescer etc. e manda o aviso no horário certo, mesmo com o app fechado (Web Push).
- **Gráficos HD:** tudo é desenho vetorial (SVG) gerado por código, nítido em qualquer tela, com
  animações, cenários de cada habitat (savana, floresta, fundo do mar, gelo…), dia e noite.
- **Ciclo de vida:** ovo → filhote → jovem → adulto → idoso. Bem cuidado, o bicho "volta para a natureza"
  depois de algumas semanas e entra no seu **Zoológico** — o objetivo de longo prazo é colecionar
  espécies. Abandonado, ele adoece e pode morrer.
- **Modo de teste:** em Ajustes → Velocidade do tempo, 60× faz 1 minuto real valer 1 hora no jogo.

## Colocar online para outras pessoas jogarem

1. **Suba a pasta para o GitHub** (pelo site ou pelo GitHub Desktop). As pastas `server/node_modules` e
   `server/data` não vão junto.
2. **Publique no Render** (grátis): render.com → **New + → Blueprint** → escolha o repositório → **Apply**.
   O arquivo `render.yaml` já configura tudo: as chaves de notificação são geradas sozinhas e o servidor se mantém
   acordado. Se o repositório for público, dá até para usar um botão de um clique — troque `SEU-USUARIO` abaixo:

   `https://render.com/deploy?repo=https://github.com/SEU-USUARIO/bichoverso`

3. **Mande o link** `https://bichoverso-XXXX.onrender.com` para quem quiser jogar. Cada pessoa joga com o próprio
   bicho, salvo no próprio celular, sem conta e sem login. No iPhone: Safari → Compartilhar → Adicionar à Tela de
   Início, e o jogo pergunta se a pessoa quer receber avisos.

Passo a passo detalhado e solução de problemas: [docs/DEPLOY.md](docs/DEPLOY.md).

Pronto para uso público: limite de pedidos por conexão, proteção contra dados malformados, cabeçalhos de segurança,
limpeza automática de aparelhos que pararam de jogar (45 dias) e uma página "Sobre e privacidade" no jogo.

## Link grátis pelo GitHub Pages

O `index.html` da raiz deste repositório é o jogo inteiro num arquivo só (gerado por `node tools/build-file.mjs`).
Ative **Settings → Pages → Deploy from a branch → main / (root)** e o jogo fica em
`https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`, um link que abre em qualquer celular, iPhone incluso.
Essa versão não manda avisos no celular; para isso, publique também no Render (seção acima).

## Arquivo único para mandar pelo WhatsApp

`node tools/build-file.mjs` (depois de `cd tools && npm install`) gera `dist/BichoVerso.html`: o jogo inteiro num
arquivo só, que abre sem internet e sem servidor. O bicho fica salvo no navegador de quem abriu. Funciona no Android
(abrir com o Chrome) e no computador; a pré-visualização do WhatsApp no iPhone não roda jogos.
Para o iPhone, o mesmo arquivo sai também como `dist/github-pages/index.html`: envie para um repositório do GitHub e
ative o GitHub Pages (Settings → Pages → Deploy from a branch → main / root) para ter um link que abre em qualquer
celular. Essa versão não manda
avisos no celular (eles precisam do servidor).

## Testar no seu computador

`cd server && npm install && npm start`, depois abra http://localhost:8080 no Chrome (as notificações funcionam no
computador porque `localhost` conta como endereço seguro). Precisa do Node.js 20 ou mais novo (https://nodejs.org).

## Como o projeto está organizado

Foi construído por 5 agentes trabalhando em paralelo, cada um com uma parte, seguindo os contratos
em [CONTRACTS.md](CONTRACTS.md):

| Parte | Arquivos |
|---|---|
| 1. Motor do jogo (relógio, status, doenças, sono, crescimento) | `public/js/core/` |
| 2. Catálogo de espécies + busca online (iNaturalist) | `public/js/data/` |
| 3. Gráficos HD (animais, cenários, animações) | `public/js/render/`, `public/render-gallery.html` |
| 4. Interface e app instalável (PWA) | `public/index.html`, `public/css/`, `public/js/main.js`, `public/js/ui/`, `public/icons/` |
| 5. Notificações push + servidor + publicação | `public/sw.js`, `public/js/push/`, `server/`, `Dockerfile`, `render.yaml`, `docs/DEPLOY.md` |

JavaScript puro (módulos ES), sem etapa de build. O servidor usa só `web-push` como dependência.

## Testes

```
node tests/core.test.mjs        # motor do jogo (566 verificações)
node tests/species.test.mjs     # catálogo (1978 verificações)
node tests/server.test.mjs      # servidor e agendamento de notificações
node tests/server.sw.test.mjs   # service worker
node tests/render.snap.mjs      # gráficos (gera imagens em tests/out/)
node tests/ui.e2e.mjs           # app inteiro no navegador
```

Os testes de navegador usam o Playwright (`npm i -g playwright && npx playwright install chromium`).

`node tools/build-artifact.mjs` gera a versão de teste para o Claude em `dist/artifact/`.
