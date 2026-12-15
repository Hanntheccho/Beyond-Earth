#!/usr/bin/env node
// Serves the page at http://localhost:<port> while developing: every file under the
// project root, and nothing outside it. The page loads its data with fetch() and JSON
// module imports, which browsers refuse for a page opened from a file. Files are sent
// uncached, so a reload always shows the latest edit. Needs no packages.
//
//   node tools/serve.mjs            on DEFAULT_PORT
//   node tools/serve.mjs <port>

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_PORT = 8080;
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg'
};

const port = Number(process.argv[2]) || DEFAULT_PORT;

http.createServer((request, response) => {
    const send = (status, body, type = 'text/plain; charset=utf-8') => {
        response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
        response.end(body);
    };
    let file;
    try {
        file = path.join(ROOT, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    } catch {
        send(400, 'Bad request');
        return;
    }
    const relative = path.relative(ROOT, file);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
        send(403, 'Forbidden');
        return;
    }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    fs.readFile(file, (error, data) => {
        if (error) send(404, 'Not found');
        else send(200, data, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
    });
}).listen(port, '127.0.0.1', () => {
    console.log(`Serving ${ROOT} at http://localhost:${port}`);
});

