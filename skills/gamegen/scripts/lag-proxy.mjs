#!/usr/bin/env node
// A slow connection, for play-testing --online games (references/online.md):
// passes everything between a port and the local server, each way late by
// --delay ms plus up to --jitter ms, keeping the order, with an occasional
// --spike ms stall (a phone on a busy network). Point the bots or the game
// (?server=http://127.0.0.1:8788) at it.
//
//   node lag-proxy.mjs [--listen 8788] [--to 8787] [--delay 60] [--jitter 30] [--spike 0]
import net from 'node:net';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 ? +args[i + 1] : dflt; };
const listen = opt('listen', 8788), to = opt('to', 8787);
const delay = opt('delay', 60), jitter = opt('jitter', 30), spike = opt('spike', 0);

function slowPipe(from, into) {
  const queue = []; // [time, chunk], in order: one timer drains it, so nothing overtakes
  let last = 0, timer = null, ended = false;
  const drain = () => {
    timer = null;
    while (queue.length && queue[0][0] <= Date.now()) { const [, chunk] = queue.shift(); if (!into.destroyed) into.write(chunk); }
    if (queue.length) timer = setTimeout(drain, queue[0][0] - Date.now());
    else if (ended) into.end();
  };
  from.on('data', (chunk) => {
    let at = Date.now() + delay + Math.random() * jitter;
    if (spike && Math.random() < 0.01) at += spike;
    last = at = Math.max(at, last);
    queue.push([at, chunk]);
    if (!timer) timer = setTimeout(drain, at - Date.now());
  });
  from.on('end', () => { ended = true; if (!timer) drain(); });
  from.on('error', () => into.destroy());
}

net.createServer((client) => {
  const upstream = net.connect(to, '127.0.0.1');
  slowPipe(client, upstream);
  slowPipe(upstream, client);
  upstream.on('error', () => client.destroy());
  client.on('close', () => upstream.destroy());
  upstream.on('close', () => client.destroy());
}).listen(listen, '127.0.0.1', () => {
  console.log(`lag proxy: 127.0.0.1:${listen} -> 127.0.0.1:${to}, ${delay} ms + up to ${jitter} ms each way${spike ? `, ${spike} ms stalls` : ''}`);
});
