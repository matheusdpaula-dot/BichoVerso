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

## Como testar

| Jeito | O que funciona |
|---|---|
| **Link do Claude** (versão de teste) | O jogo todo, salvando o progresso. Sem notificações no celular e sem busca online. |
| **No seu computador**: `cd server && npm install && npm start`, depois abra http://localhost:8080 | Tudo, incluindo notificações no navegador do computador. |
| **Publicado na internet** (Render, grátis) e instalado no celular | Tudo, incluindo notificações no celular com o app fechado. Passo a passo: [docs/DEPLOY.md](docs/DEPLOY.md). |

Precisa do Node.js 20 ou mais novo (https://nodejs.org).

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
