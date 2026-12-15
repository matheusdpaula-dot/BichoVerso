# BichoVerso 🥚

Bichinho virtual inspirado no Tamagotchi: você escolhe um animal entre **513 espécies** (ou busca
qualquer outra espécie do mundo pela internet), choca o ovo e cuida do filhote: **alimentar, dar água,
dar remédio, brincar**, e também limpar, pôr para dormir e fazer carinho.

- **O relógio não para:** o tempo do jogo continua passando com o app fechado. Ao voltar, você vê
  "Enquanto você estava fora…" com tudo o que aconteceu.
- **Notificações no celular:** um pequeno servidor (Cloudflare Workers ou Node.js) calcula quando o bicho vai ficar
  com fome, com sede, doente, quando vai crescer etc. e manda o aviso no horário certo, mesmo com o app fechado
  (Web Push).
- **Gráficos HD:** tudo é desenho vetorial (SVG) gerado por código, nítido em qualquer tela, com
  animações, cenários de cada habitat (savana, floresta, fundo do mar, gelo…), dia e noite.
- **Ciclo de vida:** ovo → filhote → jovem → adulto → idoso. Bem cuidado, o bicho "volta para a natureza"
  depois de algumas semanas e entra no seu **Zoológico** — o objetivo de longo prazo é colecionar
  espécies. Abandonado, ele adoece e pode morrer.
- **Modo de teste:** em Ajustes → Velocidade do tempo, 60× faz 1 minuto real valer 1 hora no jogo.

## Colocar online (grátis, sem cartão)

O jogo fica no **GitHub Pages** e os avisos no celular ficam num servidor no **Cloudflare Workers**. Os dois são grátis
e não pedem cartão.

- **Link do jogo:** **https://matheusdpaula-dot.github.io/BichoVerso/** (Settings → Pages → Deploy from a branch →
  main / root). O `index.html` da raiz leva para o app completo, que fica em `public/`.
- **Servidor de avisos:** **https://bichoverso.matheusdpaula-e5f.workers.dev** (Cloudflare → **Workers & Pages →
  Create → Import a repository** → este repositório → **Deploy**). O `wrangler.jsonc` já configura tudo, as chaves
  das notificações são criadas pelo próprio servidor e cada envio para o GitHub publica a versão nova sozinho. O
  endereço do servidor fica na linha `<meta name="bichoverso-server" content="...">` de `public/index.html`.

Cada pessoa joga com o próprio bicho, salvo no próprio celular, sem conta e sem login. No iPhone: Safari →
Compartilhar → Adicionar à Tela de Início, e o jogo pergunta se a pessoa quer receber avisos.

Passo a passo detalhado e solução de problemas: [docs/DEPLOY.md](docs/DEPLOY.md).

### Alternativa: tudo num servidor Node (Render)

`server/` é a mesma coisa em Node.js: entrega o jogo e manda os avisos. render.com → **New + → Blueprint** → este
repositório → **Apply** (o `render.yaml` configura tudo), ou o link
[Publicar no Render](https://render.com/deploy?repo=https://github.com/matheusdpaula-dot/BichoVerso). O Render pode
pedir um cartão para verificação mesmo no plano grátis.

Os dois servidores falam a mesma "língua" com o jogo e têm as mesmas proteções: dados malformados recusados, limpeza
automática de aparelhos que pararam de jogar, e uma página "Sobre e privacidade" no jogo.

## Arquivo único para mandar pelo WhatsApp

`node tools/build-file.mjs` (depois de `cd tools && npm install`) gera `dist/BichoVerso.html`: o jogo inteiro num
arquivo só, que abre sem internet e sem servidor. O bicho fica salvo no navegador de quem abriu. Funciona no Android
(abrir com o Chrome) e no computador; a pré-visualização do WhatsApp no iPhone não roda jogos.
Essa versão não manda avisos no celular (eles precisam do servidor); para o iPhone, mande o link do GitHub Pages.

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
| Servidor de avisos no Cloudflare (Durable Objects, Web Push só com WebCrypto) | `worker/`, `wrangler.jsonc` |

JavaScript puro (módulos ES), sem etapa de build. O servidor Node usa só `web-push` como dependência; o do Cloudflare
não usa nenhuma e reaproveita a mesma simulação do jogo (`public/js/core/sim.js`) para saber a hora de cada aviso.

## Testes

```
node tests/core.test.mjs        # motor do jogo (566 verificações)
node tests/species.test.mjs     # catálogo (1978 verificações)
node tests/server.test.mjs      # servidor e agendamento de notificações
node tests/server.sw.test.mjs   # service worker
node tests/worker.test.mjs      # servidor do Cloudflare rodando no workerd (precisa de `npm install` em tools/)
node tests/render.snap.mjs      # gráficos (gera imagens em tests/out/)
node tests/ui.e2e.mjs           # app inteiro no navegador
```

Os testes de navegador usam o Playwright (`npm i -g playwright && npx playwright install chromium`).

`node tools/build-artifact.mjs` gera a versão de teste para o Claude em `dist/artifact/`.
