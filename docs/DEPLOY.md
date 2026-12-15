# Como colocar o BichoVerso no ar (com notificações no celular)

Este guia é para quem **não é programador**. Siga os passos na ordem.

**Por que precisa de um servidor?** O jogo continua "rodando" com o app fechado. Para o celular apitar quando o bicho
fica com fome, com sede, doente, dorme, cresce… alguém precisa mandar o aviso na hora certa: esse é o servidor de
avisos do BichoVerso. As notificações também só funcionam em endereços **https://** (seguros).

Há dois jeitos de publicar. Os dois são grátis:

| | Onde fica o jogo | Onde ficam os avisos | Pede cartão? |
|---|---|---|---|
| **Recomendado** | GitHub Pages | Cloudflare Workers | Não |
| Alternativa | Render (jogo e avisos juntos) | Render | Pode pedir, para verificação |

Cada pessoa joga com o próprio bicho, salvo no próprio celular; não precisa de conta nem de login.

---

## Jeito recomendado: GitHub Pages + Cloudflare (grátis, sem cartão)

### 1. O jogo no GitHub Pages

1. Coloque o projeto num repositório do GitHub (veja a seção 2 mais abaixo, se ainda não colocou).
2. No repositório: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main,
   pasta / (root) → Save**.
3. Em 1–2 minutos o jogo abre em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/` (o `index.html` da raiz leva
   para o app completo, que fica na pasta `public/`).

### 2. Os avisos no Cloudflare Workers

1. Crie uma conta grátis em <https://dash.cloudflare.com/sign-up> (só e-mail e senha).
2. No painel: **Workers & Pages → Create → Import a repository** (aba Workers).
3. Toque em **Connect GitHub**, autorize o Cloudflare a ver o repositório do BichoVerso e escolha ele.
4. Na tela de configuração deixe tudo como veio (nome **bichoverso**, comando de deploy `npx wrangler deploy`) e
   toque em **Deploy**. O arquivo `wrangler.jsonc` da raiz já diz ao Cloudflare o que fazer.
5. Quando terminar, aparece o endereço do servidor, algo como `https://bichoverso.SEU-NOME.workers.dev`. Abra ele: a
   página deve dizer **"O servidor de avisos do BichoVerso está funcionando"**.

Não há chave nem senha para copiar: o servidor cria sozinho as chaves das notificações no primeiro uso e guarda para
sempre. Cada vez que você mandar uma mudança para o GitHub, o Cloudflare publica a versão nova sozinho.

### 3. Ligar o jogo ao servidor de avisos

Em `public/index.html`, coloque o endereço do passo anterior nesta linha e mande a mudança para o GitHub:

```html
<meta name="bichoverso-server" content="https://bichoverso.SEU-NOME.workers.dev">
```

Pronto: quem abrir o link do GitHub Pages recebe os avisos (no iPhone, depois de pôr o jogo na Tela de Início; veja a
seção 5).

### Quanto o plano grátis do Cloudflare aguenta?

O plano grátis dá **100 mil pedidos por dia**. O jogo aberto conversa com o servidor mais ou menos uma vez por minuto,
então dá para **cerca de mil horas de jogo por dia**, somando todos os jogadores. Com o jogo fechado, só os avisos
contam. Se um dia passar do limite, nada é cobrado: os avisos param até o dia seguinte e o jogo continua funcionando.

### Problemas com o Cloudflare

- **O deploy falhou com "name" diferente:** o nome do Worker no Cloudflare precisa ser `bichoverso`, igual ao
  `wrangler.jsonc`.
- **A página do servidor abre, mas o jogo diz que não conseguiu falar com o servidor:** confira se o endereço em
  `public/index.html` começa com `https://` e não tem espaço; depois de mandar para o GitHub, espere 1–2 minutos e
  recarregue o jogo.
- **Ver o que o servidor está fazendo:** no painel do Cloudflare, abra o Worker **bichoverso → Observability → Logs**.

---

# Jeito alternativo: tudo no Render

## 1. Testar no seu computador (opcional, mas recomendado)

1. Instale o **Node.js** versão 22 (ou mais nova): entre em <https://nodejs.org>, clique no botão **LTS** e instale
   (é só ir clicando em "Avançar").
2. Abra um terminal **dentro da pasta do projeto** `bichoverso`:
   - **Windows:** abra a pasta no Explorador de Arquivos, clique na barra de endereço, digite `cmd` e aperte Enter.
   - **Mac:** clique com o botão direito na pasta → **Serviços** → **Novo Terminal na Pasta**.
3. Digite estes comandos, um por linha (aperte Enter depois de cada um):

   ```
   cd server
   npm install
   npm start
   ```

4. Vai aparecer a mensagem `servidor no ar em http://localhost:8080`. Na primeira vez aparece também um bloco com
   as "chaves" das notificações. No computador elas ficam salvas sozinhas na pasta `server/data/`, não precisa fazer
   nada (no Render também não: lá elas são geradas a partir do `VAPID_SEED`).
5. Abra o **Google Chrome** e entre em <http://localhost:8080>. O endereço `localhost` conta como "seguro", então as
   notificações funcionam no Chrome do computador.
6. No jogo, vá em **Ajustes do jogo** → **ativar notificações** → clique em **Permitir** → **Enviar teste**. Deve
   aparecer a notificação **"🔔 Teste do BichoVerso"**.
7. Para desligar o servidor, volte ao terminal e aperte **Ctrl + C**.

> Abrir `http://IP-do-computador:8080` no celular **não** ativa notificações (não é https). Para o celular, siga os
> passos 2 e 3.

---

## 2. Colocar o projeto no GitHub

O GitHub guarda os arquivos do projeto na internet; o Render vai buscá-los lá.

**Importante:** nunca envie as pastas `server/node_modules` e `server/data` (a `data` contém a chave secreta).

### Opção A — GitHub Desktop (mais fácil, recomendado)

1. Instale o **GitHub Desktop** (<https://desktop.github.com>) e entre com sua conta do GitHub.
2. Menu **File** → **Add local repository…** → escolha a pasta `bichoverso`.
   Se ele disser que a pasta ainda não é um repositório, clique em **create a repository** e depois em
   **Create repository**.
3. Clique em **Publish repository** (pode deixar marcado "Keep this code private" — funciona igual).
   As pastas proibidas já são ignoradas automaticamente (arquivo `server/.gitignore`).

### Opção B — pelo site, arrastando os arquivos

1. Entre em <https://github.com>, clique em **New** (novo repositório), dê o nome `bichoverso` e clique em
   **Create repository**.
2. Clique no link **uploading an existing file**.
3. Arraste para a página **o conteúdo** da pasta `bichoverso` (as pastas `public`, `server`, `docs` e os arquivos
   `Dockerfile`, `render.yaml` etc.) — **sem** `server/node_modules` e `server/data`.
   O site aceita até 100 arquivos por vez: se reclamar, envie em partes (por exemplo, primeiro `public`, depois o resto).
4. Clique em **Commit changes**.

---

## 3. Publicar no Render (plano grátis)

1. Entre em <https://render.com> e clique em **Get Started** → entre **com sua conta do GitHub**.
2. Clique em **New +** → **Blueprint**.
3. Escolha o repositório `bichoverso` (se não aparecer, clique em **Configure account** e libere o acesso a ele).
4. O Render lê o arquivo `render.yaml` e mostra o serviço **bichoverso** no plano **Free**. Ele pede um valor:
   - `VAPID_SUBJECT`: escreva `mailto:` seguido do seu e-mail, por exemplo `mailto:maria@gmail.com`
     (é só um contato para os serviços de notificação da Apple e do Google; ninguém mais vê).
5. Clique em **Apply** e espere a instalação (2 a 5 minutos). Quando ficar verde (**Live**), o jogo já está no ar em
   `https://bichoverso-XXXX.onrender.com` — o endereço aparece no topo da página do serviço. **É esse o link que
   você manda para as outras pessoas.**
6. Confira: abra `https://SEU-ENDERECO.onrender.com/api/health`. Deve aparecer algo como
   `{"ok":true, ... "vapid":"seed"}`.

Você não precisa copiar chave nenhuma: o Render cria sozinho um segredo (`VAPID_SEED`) na primeira publicação e o
servidor gera as chaves de notificação a partir dele, sempre as mesmas. **Não apague nem mude o `VAPID_SEED`** na aba
Environment — se ele mudar, todo mundo precisa desativar e ativar os avisos de novo.

> O servidor guarda o estado dos bichos num arquivo que some quando o Render reinicia. Não tem problema:
> **toda vez que alguém abre o jogo** ele reenvia tudo e o servidor se recupera sozinho. Só os avisos previstos entre
> o reinício e a próxima vez que a pessoa abrir o jogo podem se perder.

**Atualizar o jogo depois:** troque os arquivos no GitHub (GitHub Desktop: **Commit** + **Push origin**). O Render
publica a nova versão sozinho em poucos minutos. Os celulares pegam a versão nova ao abrir o app (às vezes só na
segunda abertura).

---

## 4. Manter o servidor acordado (já vem ligado)

No plano grátis, o Render **"dorme" depois de ~15 minutos sem visitas**, e dormindo ele não manda notificações.
O servidor do BichoVerso já se resolve sozinho: com `KEEP_AWAKE=1` (que vem no `render.yaml`) ele visita o próprio
endereço a cada 10 minutos. Nos **Logs** aparece `[keep-awake] mantendo o servidor acordado`.

O plano grátis dá 750 horas por mês, o suficiente para um serviço ligado o mês inteiro. Se um dia o Render mudar essa
regra e o servidor voltar a dormir, use um "despertador" externo grátis como reserva:

- **cron-job.org:** crie uma conta em <https://cron-job.org> → **Create cronjob** → em **URL** coloque
  `https://SEU-ENDERECO.onrender.com/api/health` → **a cada 10 minutos** → **Create**.
- **ou UptimeRobot:** <https://uptimerobot.com> → **Add New Monitor** → **HTTP(s)** → mesma URL → 5 ou 10 minutos.

### Quantas pessoas aguenta?

O plano grátis aguenta tranquilamente algumas centenas de jogadores: cada bicho fica salvo no próprio celular de
cada pessoa, e o servidor só calcula e manda os avisos. Ele já vem protegido para uso público: limita pedidos
repetidos demais, recusa dados malformados e apaga sozinho os aparelhos que pararam de jogar há 45 dias. Se o jogo
crescer muito, passe o serviço para um plano pago do Render (Starter) na aba **Settings → Instance Type**.

**Quer algo sempre ligado e mais confiável?** Opções (algumas pagas):

- uma instância paga do Render (Starter) — de preferência com um **Disk** montado em `/opt/render/project/src/server/data`;
- **Fly.io**, **Railway** ou um **VPS** (servidor alugado);
- qualquer computador sempre ligado com **Docker**, dentro da pasta do projeto:

  ```
  docker build -t bichoverso .
  docker run -d --name bichoverso -p 8080:8080 -v bicho-data:/app/server/data --restart unless-stopped bichoverso
  ```

  O volume `bicho-data` guarda as chaves e os bichos entre reinícios. Lembre: para o celular, o endereço precisa ser
  **https** (use, por exemplo, Cloudflare Tunnel ou Caddy na frente).

---

## 5. Instalar no celular e ativar as notificações

### iPhone / iPad (precisa do iOS 16.4 ou mais novo)

1. Abra o endereço `https://SEU-ENDERECO.onrender.com` no **Safari** (tem que ser o Safari). Dica: copie o link e
   cole na barra de endereço do Safari — tocar no link dentro de outros apps às vezes abre outro navegador.
2. Toque em **Compartilhar** (o quadrado com a setinha para cima) → **Adicionar à Tela de Início** → **Adicionar**.
3. Feche o Safari e **abra o BichoVerso pelo ícone** na Tela de Início. (No Safari comum o iPhone não deixa
   receber notificações de sites.)
4. O jogo pergunta **"Quer receber avisos?"** logo depois que o ovo choca → **Ativar avisos** → **Permitir**.
   (Ou depois, em **Ajustes** → **Notificações no celular**.)
5. Toque em **Enviar teste**. Deve chegar **"🔔 Teste do BichoVerso"**.

### Android

1. Abra o endereço no **Chrome** → menu **⋮** → **Instalar app** (ou **Adicionar à tela inicial**).
2. Abra o BichoVerso pelo ícone → **Ajustes do jogo** → **ativar notificações** → **Permitir**.
3. Toque em **Enviar teste**.

### Computador

No Chrome, Edge ou Firefox funciona direto na aba (ou instale pelo ícone de instalar na barra de endereço).

**Campo "Endereço do servidor" nos Ajustes:** se você abriu o jogo pelo endereço do Render, **deixe vazio**.
Só preencha (com `https://SEU-ENDERECO.onrender.com`) se os arquivos do jogo estiverem hospedados em outro lugar.

---

## 6. Ver as notificações chegando em poucos minutos (modo de teste 60×)

1. Em **Ajustes do jogo** → **Velocidade de teste**, escolha **60×**: 1 minuto de verdade = 1 hora no jogo.
2. **Saia do app** (volte para a tela inicial do celular ou troque de app). Enquanto o jogo está aberto na tela, o
   servidor segura os avisos — eles aparecem dentro do próprio jogo.
3. Em 10–20 minutos devem chegar avisos como **"Com sede"** e **"Com fome"**. Sem cuidados, o bicho pode ficar
   doente (e até morrer) em menos de uma hora!
4. Terminou o teste? Volte a velocidade para **1×**.

---

## 7. Problemas comuns

**Nenhuma notificação chega**

- **iPhone:** abra **Ajustes → Notificações → BichoVerso** e veja se **Permitir Notificações** está ligado.
  Confira também os modos de **Foco / Não Perturbe** (Ajustes → Foco): o BichoVerso precisa estar liberado.
- **Android:** **Configurações → Apps → BichoVerso** (ou Chrome) → **Notificações** ligadas. O modo de economia de
  bateria pode atrasar os avisos.
- **O app está aberto?** Com o jogo aberto na tela os avisos não chegam como notificação (aparecem no jogo).
- **Servidor dormindo:** abra `https://SEU-ENDERECO.onrender.com/api/health`. Se demorar ~1 minuto para responder,
  ele estava dormindo — confira nos Logs a linha `[keep-awake]` e, se precisar, configure o "despertador" externo do
  passo 4.
- **As chaves mudaram** (alguém alterou o `VAPID_SEED` na aba Environment): no jogo, **desative e ative as
  notificações de novo**. (O app também tenta consertar sozinho quando é aberto.)
- **Horário silencioso:** se você configurou um horário silencioso no jogo, avisos não urgentes esperam ele terminar.

**"Enviar teste" mostra um erro:** leia a mensagem. Se disser que o aparelho "não está inscrito" ou que a inscrição
"expirou", desative e ative as notificações de novo.

**No iPhone não aparece a opção de ativar:** o jogo foi aberto pelo Safari em vez do ícone da Tela de Início, ou o
iOS é anterior ao 16.4 (atualize em Ajustes → Geral → Atualização de Software).

**O jogo diz que as notificações funcionam "só com o BichoVerso aberto":** o celular não conseguiu falar com o
servidor (endereço errado, sem https, servidor fora do ar) ou o navegador não suporta push. Confira o endereço do
servidor nos Ajustes e tente de novo.

**Ver o que o servidor está fazendo:** no Render, abra a aba **Logs**. Linhas com `[push]` mostram envios com
problema; `[sim]` mostra problemas com a simulação do jogo.

**Onde ficam os dados no servidor:** na pasta `server/data/` (`store.json` com os bichos de quem ativou avisos e,
quando não há `VAPID_SEED`, `vapid.json` com as chaves). Não apague o `vapid.json`, a não ser que queira chaves novas
(aí todos precisam reativar as notificações).

---

## 8. Chamar outras pessoas para jogar

- Mande o link `https://SEU-ENDERECO.onrender.com` (WhatsApp, Instagram, e-mail…). Ele aparece com a imagem de
  prévia do jogo.
- Cada pessoa joga com o **próprio bicho**, salvo no **próprio celular**: não precisa de conta, login nem do Claude.
- Para receber avisos, cada pessoa instala pelo navegador (passo 5). O jogo mostra as instruções do iPhone sozinho.
- **Endereço mais bonito (opcional):** se você comprar um domínio (por exemplo `bichoverso.com.br`), ligue-o em
  Render → serviço → **Settings → Custom Domains** e siga as instruções. Depois defina a variável `PUBLIC_URL` com o
  novo endereço (aba Environment) para a imagem de prévia usar o domínio novo.
- **Lojas de apps (App Store / Google Play):** não são necessárias — o BichoVerso se instala direto pelo navegador.
  Publicar nas lojas exige contas de desenvolvedor pagas e um empacotamento extra.
