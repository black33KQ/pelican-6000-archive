#!/usr/bin/env node
// scripts/serve-preview.mjs - static server for the F4 browser preview.
//
//   node scripts/serve-preview.mjs            # http://127.0.0.1:8791/src/main/index.html
//   node scripts/serve-preview.mjs --port 9000
//
// Only files inside this project are served. Stops on Ctrl+C.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {startServer} from './lib/staticServer.mjs';
import {parseArgs} from './lib/remotion.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = parseArgs();
const port = args.num('port', 8791);
const server = await startServer({root: ROOT, port});
console.log('F4 preview: ' + server.url + '/src/main/index.html');
console.log('project root: ' + ROOT);
console.log('Ctrl+C to stop.');
const stop = async () => {
  await server.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
