const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const vm = require('node:vm');

const projectRoot = process.env.ARCHV_DEPENDENCY_TEST_ROOT || path.resolve(__dirname, '..');
const projectRequire = createRequire(path.join(projectRoot, 'package.json'));

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

async function close(server) {
  server.closeAllConnections();
  if (server.listening) await new Promise(resolve => server.close(resolve));
}

test('Axios redirect helper strips custom credentials from a cross-realm header list', { timeout: 8000 }, async t => {
  const axiosRequire = createRequire(projectRequire.resolve('axios'));
  const redirects = axiosRequire('follow-redirects').http;
  const destination = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      credential: req.headers['x-archv-test-credential'] || null,
      ordinary: req.headers['x-archv-public-test'] || null,
    }));
  });
  let redirect;
  t.after(async () => {
    await Promise.all([close(destination), redirect ? close(redirect) : Promise.resolve()]);
  });
  const destinationPort = await listen(destination);
  redirect = http.createServer((req, res) => {
    res.writeHead(302, { Location: `http://127.0.0.1:${destinationPort}/destination` });
    res.end();
  });
  const redirectPort = await listen(redirect);
  const sensitiveHeaders = vm.runInNewContext("['x-archv-test-credential']");
  const body = await new Promise((resolve, reject) => {
    const request = redirects.get({
      hostname: '127.0.0.1', port: redirectPort, path: '/', sensitiveHeaders,
      headers: {
        'X-Archv-Test-Credential': 'synthetic-test-value',
        'X-Archv-Public-Test': 'preserve-this-header',
      },
    }, res => {
      res.setEncoding('utf8');
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('error', reject);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (error) { reject(error); }
      });
    });
    request.on('error', reject);
    request.setTimeout(5000, () => request.destroy(new Error('Local redirect test timed out')));
  });
  assert.equal(body.credential, null, 'Custom credentials must not follow a cross-origin redirect');
  assert.equal(body.ordinary, 'preserve-this-header');
});

test('shell-quote rejects line breaks in tokens following a comment', () => {
  const { quote } = projectRequire('shell-quote');
  for (const lineBreak of ['\n', '\r', '\u2028', '\u2029']) {
    assert.throws(() => quote(['echo', 'example', { comment: 'comment' }, `left${lineBreak}echo right`]), TypeError);
  }
});

test('the scoped fingerprint matcher preserves project ignore behavior', () => {
  const fingerprintRequire = createRequire(projectRequire.resolve('@expo/fingerprint'));
  const { isIgnoredPath } = fingerprintRequire('./utils/Path.js');
  const ignore = ['**/node_modules/**', 'dist/**', '**/.git/**'];
  assert.equal(isIgnoredPath('node_modules/example/index.js', ignore), true);
  assert.equal(isIgnoredPath('dist/index.html', ignore), true);
  assert.equal(isIgnoredPath('.git/config', ignore), true);
  assert.equal(isIgnoredPath('src/screens/home.js', ignore), false);
  assert.equal(isIgnoredPath('assets/logo.png', ignore), false);
});
