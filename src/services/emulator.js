// Versões do EmulatorJS
// stable: jogos funcionam normalmente (sem netplay)
// 4.3.0-pre: tem netplay, mas é pré-release e alguns jogos podem falhar
const EJS_VERSION = 'stable';
const EJS_NETPLAY_VERSION = '4.3.0-pre';

// Emulator core used for each console
const CORES = {
  NES: 'nes',
  SNES: 'snes9x',
  SFC: 'snes9x',
  GBA: 'gba',
  GB: 'gambatte',
  GBC: 'gambatte',
  'GAME BOY': 'gambatte',
  N64: 'n64',
  PS1: 'pcsx_rearmed',
  PSX: 'pcsx_rearmed',
  MD: 'segaMD',
  'MEGA DRIVE': 'segaMD',
  MEGADRIVE: 'segaMD',
  GENESIS: 'segaMD',
  SMS: 'segaMS',
  'MASTER SYSTEM': 'segaMS',
  GG: 'segaGG',
  'GAME GEAR': 'segaGG',
};

const NETPLAY_URL = 'https://archv-netplay-new.onrender.com';

export function getCore(consoleName) {
  return CORES[(consoleName || '').toUpperCase()] || 'nes';
}

// online = true: usuário com conta
// netplayMode = true: usa a versão com netplay (jogo online)
// netplayMode = false (padrão): usa a versão estável, sem botão online
export function buildHtml(game, online = true, netplayMode = false) {
  const core = JSON.stringify(getCore(game.console));
  const url = JSON.stringify(game.fileUrl || '').replace(/</g, '\\u003c');
  const gameId = Number(game.id) || 1;
  const useNetplay = online && netplayMode;
  const version = useNetplay ? EJS_NETPLAY_VERSION : EJS_VERSION;
  const dataPath = `https://cdn.emulatorjs.org/${version}/data/`;

  const netplay = useNetplay
    ? `
  // Netplay (jogo online)
  window.EJS_gameID = ${gameId};
  window.EJS_netplayServer = '${NETPLAY_URL}';
  window.EJS_netplayICEServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' }
  ];
`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
  #game-container { width: 100%; height: 100%; }
</style>
</head>
<body>
<div id="game-container"></div>
<script>
  window.EJS_player = '#game-container';
  window.EJS_core = ${core};
  window.EJS_gameUrl = ${url};
  window.EJS_pathtodata = '${dataPath}';
  window.EJS_startOnLoaded = true;
  window.EJS_threads = false;

  // Cor do menu (roxo do app)
  window.EJS_color = '#8E7CF0';
${netplay}
  // Tells the app when the game has really started
  window.EJS_onGameStart = function () {
    var msg = 'ejs-game-started';
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(msg);
    } else {
      window.parent.postMessage(msg, '*');
    }
  };
</script>
<script src="${dataPath}loader.js"></script>
</body>
</html>`;
}

// Reads the emulator state and sends it to the app as base64
export const SAVE_JS = `
(function () {
  try {
    var state = window.EJS_emulator.gameManager.getState();
    var bin = '';
    var chunk = 0x8000;
    for (var i = 0; i < state.length; i += chunk) {
      bin += String.fromCharCode.apply(null, state.subarray(i, i + chunk));
    }
    window.ReactNativeWebView.postMessage('ejs-state:' + btoa(bin));
  } catch (e) {
    window.ReactNativeWebView.postMessage('ejs-error:' + e.message);
  }
})();
true;
`;

// Loads a base64 state back into the emulator
export function buildLoadJs(b64) {
  return `
(function () {
  try {
    var bin = atob(${JSON.stringify(b64)});
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    window.EJS_emulator.gameManager.loadState(arr);
  } catch (e) {
    window.ReactNativeWebView.postMessage('ejs-error:' + e.message);
  }
})();
true;
`;
}