# Archv Rooms Mobile

Aplicativo acadêmico de jogos retrô com catálogo, perfis, amigos, chat, salas e emulação.

O projeto usa React Native com Expo SDK 58 e React Navigation. A entrada é `index.js`, que registra `app.js`. As telas atuais são JavaScript e ficam em `src/screens/`.

## Preparar o projeto

Instale Node.js compatível com o SDK e use o lockfile versionado:

```powershell
npm.cmd ci
```

Os exemplos usam `.cmd` para funcionar no PowerShell mesmo quando a execução de arquivos `.ps1` está desabilitada.

## Executar no navegador

```powershell
npx.cmd expo start --web --localhost
```

Abra o endereço web exibido pelo Expo. A opção Android do terminal depende de um aplicativo nativo de desenvolvimento instalado no aparelho ou emulador.

Para acesso por túnel, use o provedor nativo do Expo 58:

```powershell
npx.cmd expo start --tunnel expo
```

O adaptador legado `@expo/ngrok` foi retirado por depender de uma versão vulnerável de `uuid`.

## Android

Use uma conta Expo com acesso ao projeto já vinculado em `app.json`.

```powershell
# Gerar o aplicativo de desenvolvimento
npx.cmd eas-cli@latest build --platform android --profile development

# Depois de instalar o build de desenvolvimento
npx.cmd expo start

# Gerar um APK para instalar e demonstrar sem depender do Metro
npx.cmd eas-cli@latest build --platform android --profile preview
```

Alterações em plugins, ícones ou dependências nativas exigem reconstruir o aplicativo nativo.

## Exportar a versão web

```powershell
npm.cmd run build
```

O comando exporta para `dist/` e executa `scripts/fix-assets.js`, que ajusta caminhos de recursos da publicação.

## Conferências

```powershell
npx.cmd tsc --noEmit
npm.cmd run lint
```

O TypeScript é mantido para ferramentas e editor. O `tsconfig.json` inclui os arquivos JavaScript atuais; a checagem de tipos JavaScript (`checkJs`) permanece desativada.

O ESLint ainda precisa de configuração versionada. O comando do Expo pode solicitar sua instalação na primeira execução; não se deve interpretar uma falha de configuração como uma validação bem-sucedida do código.

## Segurança das dependências

```powershell
npm.cmd run check:security
npm.cmd audit
```

Os testes verificam a remoção de credenciais em redirecionamentos, a rejeição de quebras de linha perigosas no tratamento de comandos e a compatibilidade dos filtros de arquivos usados pelo fingerprint do Expo. O teste de redirecionamento usa apenas servidores locais e valores sintéticos.

O `package.json` contém um override de `minimatch` para `11.0.1` somente sob `@expo/fingerprint`, devido ao [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249). Revise esse override quando uma atualização do Expo incorporar a correção. As outras ocorrências foram tratadas atualizando `follow-redirects` e `shell-quote` e retirando o adaptador legado do ngrok.

O resultado do audit depende dos avisos conhecidos na data da execução. Atualizações do SDK devem passar novamente pelos testes e pela exportação das plataformas.

## Organização

- `app.js`: navegação, notificações e inicialização.
- `src/screens/`: telas do aplicativo.
- `src/components/`: componentes compartilhados.
- `src/services/`: API, emulador, salas, perfil e persistência.
- `src/constants/`: cores e animações.
- `assets/`: logo, ícones e áudio usados pelo app.
- `public/`: recursos publicados por URL e configurações de hospedagem.
- `scripts/`: ajustes da exportação web.
- `ios/`: projeto nativo iOS versionado.

As URLs de jogos e imagens vêm da API. Antes de excluir arquivos de `public/`, confira o catálogo e as URLs publicadas.

O projeto iOS versionado precisa ter seus Pods e recursos nativos sincronizados antes de uma compilação iOS. As alterações em `app.json` não atualizam automaticamente todos os arquivos desse projeto.

## Design e código

- [Interfaces no Figma](https://www.figma.com/design/CmE092hacEW4mZ0vVoQ5ha/mobile-archvrooms-UI-UX)
- [Organização Archv Rooms](https://github.com/archv-rooms)
