#!/usr/bin/env node
/* Encrypts a private pack so it can sit in this public repository: only the password opens it.

   PACK_PASSWORD='…' node tools/lock-pack.js prive/qe3-colleges.json.gz data/colleges.pack

   File: "QE3E" + salt (16) + iv (12) + AES-256-GCM of the pack. Key: PBKDF2-SHA256, 600,000 rounds.
   Anyone can download the file and try passwords at home, so use a long random one. Never commit it. */
'use strict';
const { webcrypto: { subtle }, randomBytes } = require('crypto'), fs = require('fs');
const [src, out] = process.argv.slice(2), password = process.env.PACK_PASSWORD || '';
if (!src || !out || password.length < 20) { console.error('Usage: PACK_PASSWORD=<20 characters or more> node tools/lock-pack.js <pack> <out>'); process.exit(1); }
(async () => {
  const salt = randomBytes(16), iv = randomBytes(12);
  const base = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const body = Buffer.from(await subtle.encrypt({ name: 'AES-GCM', iv }, key, fs.readFileSync(src)));
  fs.writeFileSync(out, Buffer.concat([Buffer.from('QE3E'), salt, iv, body]));
  console.log(`${out}: ${(fs.statSync(out).size / 1e6).toFixed(1)} MB, encrypted`);
})();
