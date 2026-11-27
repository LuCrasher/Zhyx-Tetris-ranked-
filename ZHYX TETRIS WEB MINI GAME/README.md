# Zhyx Bot — bot de Discord estilo Loritta

Economia, perfil, XP, diversão, moderação, **streamer**, **gamer**, **Spotify** e **avisos de online**.
Feito com Node.js + discord.js 14. Banco de dados em arquivo (sem instalar nada extra).

## O que ele faz

| Área | Comandos |
|---|---|
| 💰 Economia (PTS 💎) | `/daily` `/saldo` `/pagar` `/apostar` `/ranking` |
| 👤 Perfil e social | `/perfil` `/sobremim` `/rep` `/casar` `/divorciar` `/rank` (XP por mensagem, sobe de nível sozinho) |
| 🎉 Diversão | `/ship` `/bola8` `/dado` `/moeda` `/abracar` `/beijar` `/tapa` `/cafune` |
| 🛡️ Moderação | `/ban` `/kick` `/timeout` `/limpar` `/avisar` `/avisos` (com registro em canal de logs) |
| ⚙️ Servidor | `/config` (boas-vindas, despedida, cargo automático, logs, ligar/desligar recursos) |
| 🔴 **Streamer** | `/streamer` (avisa quando entrar ao vivo na Twitch; avisa também quem iniciar live pelo Discord) e `/divulgar` (convite com botões das redes) |
| 🎮 **Gamer** | `/jogando` (quem joga o quê) `/quemjoga` `/atividade` `/online` |
| 🎧 **Spotify** | `/spotify` (música, artista, álbum, capa e barra de progresso) `/spotify-servidor` |
| 🟢 **Online** | `/avisar-online` (o bot te manda DM quando a pessoa ficar online) |
| 🔒 Privacidade | `/privacidade` — cada pessoa pode **desativar** gamer, Spotify, online e divulgação de live |
| 🧰 Utilidades | `/avatar` `/userinfo` `/serverinfo` `/ping` `/zhyx` `/ajuda` |

### Privacidade (importante)
- O bot **só repete o que o próprio Discord já mostra** no perfil da pessoa (jogo, Spotify, status).
- Todo mundo pode desligar cada recurso com `/privacidade definir`. Quem desativa some das listas, e os comandos avisam que a pessoa escolheu não mostrar.
- Um admin pode ligar/desligar cada recurso no servidor inteiro com `/config recurso`.
- O Spotify só aparece se a pessoa ligou **Configurações > Conexões > Spotify > "Exibir Spotify como seu status"**. Sessão privada do Spotify e status invisível não aparecem (o bot não consegue ver).

---

## Instalação passo a passo

### 1) Instale o Node.js
Baixe a versão **LTS** em https://nodejs.org (precisa ser **18.17 ou mais novo**). Confira no terminal: `node -v`.

### 2) Crie o bot no Discord
1. Acesse https://discord.com/developers/applications → **New Application** → dê um nome.
2. Copie o **Application ID** (aba *General Information*) → será o `CLIENT_ID`.
3. Aba **Bot** → **Reset Token** → copie o token → será o `DISCORD_TOKEN`. **Nunca mostre esse token a ninguém.**
4. Ainda na aba **Bot**, em **Privileged Gateway Intents**, **ligue**:
   - ✅ **Presence Intent** (jogos, Spotify, online)
   - ✅ **Server Members Intent** (lista de membros, boas-vindas)
   - (Message Content Intent **não** é necessário)
5. Convide o bot para o seu servidor com este link (troque `SEU_CLIENT_ID`):

```
https://discord.com/oauth2/authorize?client_id=SEU_CLIENT_ID&scope=bot%20applications.commands&permissions=1099780156422
```

### 3) Configure o projeto
```bash
cd zhyx-discord-bot
npm install
```
Copie `.env.example` para `.env` (no Windows: renomeie o arquivo para `.env`) e preencha **DISCORD_TOKEN** e **CLIENT_ID**.
Para testar rápido, preencha também **GUILD_ID** (clique com o botão direito no seu servidor → *Copiar ID*, com o Modo Desenvolvedor ligado).

### 4) Registre os comandos e ligue o bot
```bash
npm run deploy     # registra os comandos "/" (rode de novo se mudar a lista de comandos)
npm start          # liga o bot
```
Se aparecer `✅ Online como ...`, deu certo. No Discord, digite `/ajuda`.

> Sem `GUILD_ID`, os comandos são registrados em todos os servidores e podem levar um tempo para aparecer.

### 5) Configure o servidor (como administrador)
```
/config boas-vindas canal:#boas-vindas
/config autorole cargo:@Membro
/config logs canal:#logs-mod
/streamer redes nome:SeuNome twitch:seucanal youtube:seucanal instagram:seuuser
/streamer adicionar twitch:seucanal canal:#lives cargo:@Lives
/streamer canal-live canal:#lives
/divulgar mensagem:Segue lá!
```
- O cargo do bot precisa estar **acima** dos cargos que ele vai dar ou moderar (Configurações do servidor → Cargos).
- Mensagens aceitam `{user}`, `{username}`, `{server}`, `{count}`. Avisos de live aceitam `{streamer}`, `{game}`, `{title}`, `{url}`, `{role}`.

### 6) Avisos de live pela Twitch (opcional)
Sem isso, o bot ainda avisa quem iniciar live pelo **status "Transmitindo" do Discord**. Para a Twitch:
1. https://dev.twitch.tv/console → **Register Your Application** (URL de redirecionamento: `http://localhost`, categoria: *Chat Bot*).
2. Copie o **Client ID** e gere um **Client Secret** → `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET` no `.env`.
3. Reinicie o bot. Ele consulta a Twitch a cada 60 segundos e avisa **uma vez por transmissão**.

---

## Deixar online 24 horas
O bot só funciona enquanto o programa estiver rodando. Para ficar sempre no ar, use uma hospedagem que rode Node.js (VPS, Railway, Render, Fly.io...):
- Comando de start: `npm start`; variáveis do `.env` configuradas no painel do serviço.
- **Disco persistente**: aponte `DATA_DIR` para um volume do serviço. Sem isso, o `data/db.json` (saldos, XP, configurações) some a cada deploy.

## Limites que você precisa saber
- **Intents privilegiados**: até 100 servidores, basta ligar no Developer Portal. Acima disso, o Discord exige **verificação do bot** e aprovação para usar Presence e Server Members.
- **Banco em arquivo JSON**: ótimo para centenas de pessoas. Para um bot grande, migre para SQLite/Postgres.
- Em servidores com mais de 5.000 membros, o bot não carrega a lista inteira ao ligar (os comandos de jogo/Spotify/online só enxergam quem ele já conhece).
- O bot **não toca música** e não tem painel web. Não é um clone completo da Loritta, é um bot com as funções principais.

## Estrutura
```
src/
├── index.js, deploy-commands.js, config.js, db.js, store.js
├── commands/   economia, perfil, xp, diversao, utilidade, moderacao, servidor,
│               privacidade, streamer, gamer, spotify
├── events/     ready, interactionCreate, messageCreate, guildMember, presenceUpdate
├── services/   twitch.js (avisos pela API), live.js (mensagem de live)
└── lib/        format.js, rules.js, template.js, util.js
test/           npm test  (testes das regras: daily, XP, banco, templates)
```
Para criar um comando novo: crie um arquivo em `src/commands/` exportando `[{ data, execute }]` e adicione-o em `src/commands/index.js`. Depois rode `npm run deploy`.
