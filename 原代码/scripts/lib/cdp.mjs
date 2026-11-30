// Minimal Chrome DevTools Protocol client (no npm dependency).
//
// Used by scripts/check-preview.mjs to prove that src/main/index.html loads and
// draws without a single console error, to drive the UI (play / pause / scrub /
// layer toggles / crossing jumps) and to capture screenshots.
//
// Node 22+ ships a global WebSocket, so the whole client is ~150 lines of JSON-RPC.
import {spawn} from 'node:child_process';
import fsp from 'node:fs/promises';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function httpRequest({port, method = 'GET', path: p, timeoutMs = 10000}) {
  return new Promise((resolve, reject) => {
    const req = http.request({host: '127.0.0.1', port, method, path: p, timeout: timeoutMs}, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({status: res.statusCode, body: data}));
    });
    req.on('timeout', () => req.destroy(new Error('http timeout ' + p)));
    req.on('error', reject);
    req.end();
  });
}

async function httpJson(options) {
  const res = await httpRequest(options);
  if (res.status >= 400) throw new Error('http ' + res.status + ' ' + options.path + ' :: ' + res.body.slice(0, 300));
  return res.body ? JSON.parse(res.body) : null;
}

/**
 * Launch headless Chrome / chrome-headless-shell with the DevTools endpoint on an
 * ephemeral port and return the browser websocket URL.
 */
export async function launchChrome({executablePath, userDataDir, extraArgs = [], timeoutMs = 30000, windowSize = '1920,1080'}) {
  await fsp.mkdir(userDataDir, {recursive: true});
  const args = [
    '--headless',
    '--no-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--disable-background-networking',
    '--mute-audio',
    '--hide-scrollbars',
    '--font-render-hinting=none',
    '--force-color-profile=srgb',
    '--force-device-scale-factor=1',
    '--window-size=' + windowSize,
    '--remote-debugging-port=0',
    '--user-data-dir=' + userDataDir,
    ...extraArgs,
    'about:blank',
  ];
  const child = spawn(executablePath, args, {stdio: ['ignore', 'pipe', 'pipe']});
  let stderr = '';
  let stdout = '';
  child.stdout.on('data', (chunk) => (stdout += chunk.toString()));
  child.stderr.on('data', (chunk) => (stderr += chunk.toString()));

  const started = Date.now();
  let wsUrl = null;
  while (Date.now() - started < timeoutMs) {
    const match = /DevTools listening on (ws:\/\/[^\s]+)/.exec(stderr) || /DevTools listening on (ws:\/\/[^\s]+)/.exec(stdout);
    if (match) {
      wsUrl = match[1];
      break;
    }
    if (child.exitCode !== null) break;
    await sleep(60);
  }
  if (!wsUrl) {
    child.kill();
    throw new Error('chrome did not expose a DevTools endpoint:\n' + (stderr || stdout).slice(-2000));
  }
  const port = Number(new URL(wsUrl).port);
  const kill = async () => {
    try {
      await httpJson({port, path: '/json/close/' + (await httpJson({port, path: '/json/list'}).then((l) => l[0]?.id ?? '')).toString()}).catch(() => {});
    } catch {}
    if (child.exitCode === null) {
      child.kill();
      await sleep(120);
      if (child.exitCode === null) child.kill('SIGKILL');
    }
  };
  return {port, wsUrl, child, kill, stderr: () => stderr};
}

/** Open a new page target and connect to it. */
export async function openPage({port, url = 'about:blank', timeoutMs = 20000}) {
  const target = await httpJson({port, method: 'PUT', path: '/json/new?' + encodeURIComponent(url)});
  const session = await connect(target.webSocketDebuggerUrl, {timeoutMs});
  session.targetId = target.id;
  return session;
}

/** JSON-RPC over the target websocket. */
export async function connect(wsUrl, {timeoutMs = 20000} = {}) {
  if (typeof WebSocket !== 'function') {
    throw new Error(
      'Global WebSocket requires Node 22+ (or Node 20 with --experimental-websocket); current Node is ' + process.version,
    );
  }
  const socket = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('websocket open timeout')), timeoutMs);
    socket.addEventListener('open', () => {
      clearTimeout(timer);
      resolve();
    }, {once: true});
    socket.addEventListener('error', (event) => {
      clearTimeout(timer);
      reject(new Error('websocket error: ' + (event.message ?? 'unknown')));
    }, {once: true});
  });

  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  const events = [];

  socket.addEventListener('message', (event) => {
    let message;
    try {
      message = JSON.parse(typeof event.data === 'string' ? event.data : event.data.toString());
    } catch {
      return;
    }
    if (message.id !== undefined && pending.has(message.id)) {
      const {resolve, reject} = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message + ' (' + message.error.code + ')'));
      else resolve(message.result);
      return;
    }
    if (message.method) {
      events.push({method: message.method, params: message.params});
      const handlers = listeners.get(message.method);
      if (handlers) for (const handler of handlers) handler(message.params);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, {resolve, reject});
      socket.send(JSON.stringify({id, method, params}));
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error('cdp timeout: ' + method));
        }
      }, timeoutMs);
    });

  const on = (method, handler) => {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(handler);
  };

  const consoleMessages = [];
  const exceptions = [];

  const session = {
    send,
    on,
    events,
    consoleMessages,
    exceptions,
    async enable() {
      await send('Page.enable');
      await send('Runtime.enable');
      await send('Log.enable');
      on('Runtime.consoleAPICalled', (params) => {
        consoleMessages.push({
          type: params.type,
          text: (params.args ?? []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
        });
      });
      on('Runtime.exceptionThrown', (params) => {
        exceptions.push({
          text: params.exceptionDetails?.exception?.description ?? params.exceptionDetails?.text ?? 'exception',
        });
      });
      on('Log.entryAdded', (params) => {
        const entry = params.entry ?? {};
        consoleMessages.push({type: entry.level ?? 'log', text: entry.text ?? '', source: entry.source ?? ''});
      });
    },
    async setViewport(width, height, deviceScaleFactor = 1) {
      await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor, mobile: false});
    },
    async goto(targetUrl) {
      await send('Page.navigate', {url: targetUrl});
      const started = Date.now();
      while (Date.now() - started < timeoutMs) {
        const state = await session.evaluate('document.readyState');
        if (state === 'complete') return true;
        await sleep(80);
      }
      throw new Error('page did not finish loading: ' + targetUrl);
    },
    async evaluate(expression) {
      const result = await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true,
      });
      if (result.exceptionDetails) {
        throw new Error('evaluate failed: ' + (result.exceptionDetails.exception?.description ?? result.exceptionDetails.text) + ' :: ' + expression.slice(0, 160));
      }
      return result.result?.value;
    },
    async waitFor(expression, {pollMs = 100, limitMs = 20000} = {}) {
      const started = Date.now();
      let lastError = null;
      while (Date.now() - started < limitMs) {
        try {
          const value = await session.evaluate(expression);
          if (value) return value;
        } catch (err) {
          lastError = err;
        }
        await sleep(pollMs);
      }
      throw new Error('waitFor timed out: ' + expression + (lastError ? ' :: ' + lastError.message : ''));
    },
    async screenshot(file) {
      const result = await send('Page.captureScreenshot', {format: 'png', fromSurface: true, captureBeyondViewport: false});
      const buffer = Buffer.from(result.data, 'base64');
      if (file) {
        await fsp.mkdir(path.dirname(file), {recursive: true});
        await fsp.writeFile(file, buffer);
      }
      return buffer;
    },
    async canvasPng(file) {
      const dataUrl = await session.evaluate("document.getElementById('screen').toDataURL('image/png')");
      const buffer = Buffer.from(String(dataUrl).split(',')[1], 'base64');
      if (file) {
        await fsp.mkdir(path.dirname(file), {recursive: true});
        await fsp.writeFile(file, buffer);
      }
      return buffer;
    },
    async close() {
      try {
        await httpJson({port, path: '/json/close/' + session.targetId});
      } catch {}
      try {
        socket.close();
      } catch {}
    },
  };
  return session;
}

/** Resolve a local Chromium / Chrome headless binary (prefer F4_CHROME or local Remotion cache). */
export function resolveChromium() {
  const candidates = [
    process.env.F4_CHROME,
    path.resolve('node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe'),
    path.resolve('node_modules/.remotion/chrome-headless-shell/linux64/chrome-headless-shell-linux64/chrome-headless-shell'),
    path.resolve('node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell'),
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('chromium not found; set F4_CHROME or install Remotion browser; tried:\n' + candidates.join('\n'));
}

export {sleep};
