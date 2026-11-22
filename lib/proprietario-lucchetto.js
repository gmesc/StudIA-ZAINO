'use strict';
const { createHash, randomUUID } = require('node:crypto');
const host = createHash('sha256').update(require('node:os').hostname()).digest('hex');
const marcatore = /^(\d+)-([a-f0-9]{64})-[a-f0-9-]{36}$/;

function nome() { return process.pid + '-' + host + '-' + randomUUID(); }

function terminato(nome) {
  const m = marcatore.exec(nome);
  if (!m || m[2] !== host) return false;
  const pid = Number(m[1]);
  if (!Number.isSafeInteger(pid) || pid < 1 || pid > 0x7fffffff) return false;
  try { process.kill(pid, 0); return false; }
  catch (e) { return e.code === 'ESRCH'; }
}
module.exports = { nome, terminato };
