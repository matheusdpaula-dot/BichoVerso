# Como colocar o BichoVerso no ar (com notificações no celular)

Este guia é para quem **não é programador**. Siga os passos na ordem. Leva uns 30–40 minutos na primeira vez.

**Por que precisa de um servidor?** O jogo continua "rodando" com o app fechado. Para o celular apitar quando o bicho
fica com fome, com sede, doente, dorme, cresce… alguém precisa mandar o aviso na hora certa — esse é o servidor do
BichoVerso. Ele também entrega os arquivos do jogo. E as notificações só funcionam em endereços **https://**
(seguros); o Render, que usamos abaixo, dá isso de graça.

O que você vai precisar:

- um computador (Windows, Mac ou Linux);
- uma conta grátis no **GitHub** (github.com) e outra no **Render** (render.com);
- o celular (iPhone com iOS 16.4 ou mais novo, ou Android com Chrome).

---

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
   **VAPID_PUBLIC_KEY** e **VAPID_PRIVATE_KEY** — são as "chaves" das notificações. No computador elas ficam salvas
   sozinhas na pasta `server/data/`, não precisa fazer nada.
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
4. O Render lê o arquivo `render.yaml` e mostra o serviço **bichoverso** no plano **Free**. Ele pede três valores:
   - `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`: **deixe em branco** desta primeira vez;
   - `VAPID_SUBJECT`: escreva `mailto:` seguido do seu e-mail, por exemplo `mailto:maria@gmail.com`
     (pode deixar em branco, mas a Apple às vezes recusa avisos sem um contato válido).
5. Clique em **Apply** e espere a instalação (2 a 5 minutos). Quando ficar verde (**Live**), o jogo já está no ar em
   `https://bichoverso-XXXX.onrender.com` (o endereço aparece no topo da página do serviço).
6. **Guarde as chaves (muito importante):**
   1. Abra a aba **Logs** do serviço e procure o bloco **"Chaves VAPID NOVAS geradas"**. Ele tem duas linhas assim:

      ```
      VAPID_PUBLIC_KEY=BHfUQ...
      VAPID_PRIVATE_KEY=BX00y...
      ```

   2. Vá na aba **Environment**, clique em **Edit** e cole em `VAPID_PUBLIC_KEY` o texto que vem **depois** do `=`
      da primeira linha, e em `VAPID_PRIVATE_KEY` o texto depois do `=` da segunda linha.
   3. Clique em **Save changes**. O serviço reinicia sozinho.
   4. Confira: abra `https://SEU-ENDERECO.onrender.com/api/health`. Deve aparecer algo como
      `{"ok":true, ... "vapid":"env"}`. O `"env"` mostra que as chaves estão guardadas certinho.

   Por que isso? No plano grátis o "disco" do Render é apagado a cada reinício. Sem as chaves nas variáveis de
   ambiente, o servidor criaria chaves novas e as notificações dos celulares parariam de funcionar.
   **Nunca mostre a `VAPID_PRIVATE_KEY` para ninguém.**

> O servidor também guarda o estado dos bichos num arquivo que some quando o Render reinicia. Não tem problema:
> **toda vez que o jogo é aberto** ele reenvia tudo e o servidor se recupera sozinho. Só os avisos previstos entre o
> reinício e a próxima vez que você abrir o jogo podem se perder.

**Atualizar o jogo depois:** troque os arquivos no GitHub (GitHub Desktop: **Commit** + **Push origin**). O Render
publica a nova versão sozinho em poucos minutos. Os celulares pegam a versão nova ao abrir o app (às vezes só na
segunda abertura).

---

## 4. Manter o servidor acordado

No plano grátis, o Render **"dorme" depois de ~15 minutos sem visitas**. Dormindo, ele não manda notificações.
A solução grátis é um "despertador" que visita o servidor a cada 10 minutos:

- **cron-job.org:** crie uma conta em <https://cron-job.org> → **Create cronjob** → em **URL** coloque
  `https://SEU-ENDERECO.onrender.com/api/health` → escolha **a cada 10 minutos** (Every 10 minutes) → **Create**.
- **ou UptimeRobot:** crie uma conta em <https://uptimerobot.com> → **Add New Monitor** → tipo **HTTP(s)** → mesma
  URL → intervalo de 5 ou 10 minutos → **Create Monitor**.

O plano grátis do Render dá 750 horas por mês, o suficiente para um serviço ligado o mês inteiro.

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

1. Abra o endereço `https://SEU-ENDERECO.onrender.com` no **Safari** (tem que ser o Safari).
2. Toque em **Compartilhar** (o quadrado com a setinha para cima) → **Adicionar à Tela de Início** → **Adicionar**.
3. Feche o Safari e **abra o BichoVerso pelo ícone** na Tela de Início. (No Safari comum o iPhone não deixa
   receber notificações de sites.)
4. No jogo: **Ajustes do jogo** → **ativar notificações** → toque em **Permitir**.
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
  ele estava dormindo — configure o "despertador" do passo 4.
- **As chaves VAPID mudaram** (por exemplo, o servidor reiniciou antes de você colar as chaves no passo 3):
  cole as chaves nas variáveis de ambiente e, no jogo, **desative e ative as notificações de novo**. (O app também
  tenta consertar sozinho quando é aberto.)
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

**Onde ficam os dados no servidor:** na pasta `server/data/` (`vapid.json` com as chaves e `store.json` com os
bichos). Não apague o `vapid.json`, a não ser que queira chaves novas (aí todos precisam reativar as notificações).
