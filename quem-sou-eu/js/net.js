// Conexão direta entre navegadores (WebRTC, via PeerJS). O navegador de quem
// cria a sala é o "servidor": guarda o jogo e manda a cada um só o que pode ver.
import { Game } from './game.js';
import { Bots } from './bots.js';
import { gameCards, imageOf, receiveImage } from './cards.js';

const PREFIX = 'ta-na-testa-br-';
const PING_MS = 3000, DEAD_MS = 15000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function newCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => chars[n % chars.length]).join('');
}

export function hasHostSave(code) { return !!sessionStorage.getItem('host:' + code); }

function openPeer(id) {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id) : new Peer();
    const timer = setTimeout(() => { peer.destroy(); reject(Object.assign(new Error('timeout'), { type: 'network' })); }, 15000);
    peer.once('open', () => { clearTimeout(timer); resolve(peer); });
    peer.once('error', (e) => { clearTimeout(timer); peer.destroy(); reject(e); });
  });
}

function keepRegistered(peer, isClosed) {
  peer.on('disconnected', async () => {
    while (!isClosed() && !peer.destroyed && peer.disconnected) {
      try { peer.reconnect(); } catch { /* tenta de novo */ }
      await sleep(4000);
    }
  });
}

export async function hostRoom(code, me, cb) {
  const key = 'host:' + code;
  const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
  let peer;
  // Depois de um F5 o código antigo pode levar alguns segundos para ser liberado.
  for (let i = 0; !peer; i++) {
    try { peer = await openPeer(PREFIX + code); } catch (e) {
      if (e.type !== 'unavailable-id' || !saved || i >= 15) throw e;
      cb.onStatus('Reabrindo a sala…');
      await sleep(2000);
    }
  }
  let closed = false;
  keepRegistered(peer, () => closed);

  const game = new Game({ saved });
  game.extra = gameCards();
  const { player } = game.join(me, peer.id);
  const bots = new Bots(game);
  const conns = new Map(); // id do jogador -> conexão

  const publish = () => {
    sessionStorage.setItem(key, JSON.stringify(game.s));
    cb.onView(game.viewFor(player.id));
    for (const [id, c] of conns) {
      if (!c.open) continue;
      // Cada imagem vai uma vez só, antes do tabuleiro que a usa.
      for (const { i } of game.s.board) if (i && !c.images.has(i)) { c.images.add(i); c.send({ t: 'img', id: i, data: imageOf(i) }); }
      c.send({ t: 'state', v: game.viewFor(id) });
    }
  };
  game.onFx = (fx) => {
    cb.onFx(fx);
    for (const c of conns.values()) if (c.open) c.send({ t: 'fx', fx });
  };
  const act = (id, m) => {
    const before = new Set(conns.keys());
    const changed = game.act(id, m);
    for (const pid of before) {
      if (game.player(pid)) continue;
      const c = conns.get(pid);
      conns.delete(pid);
      c.send({ t: 'bye', msg: 'O anfitrião tirou você da mesa.' });
      setTimeout(() => c.close(), 500);
    }
    if (changed) publish();
  };

  peer.on('connection', (c) => {
    let pid = null;
    c.lastSeen = Date.now();
    c.images = new Set();
    const gone = () => {
      if (!pid || conns.get(pid) !== c) return;
      conns.delete(pid);
      game.leave(pid);
      publish();
    };
    c.gone = gone;
    c.on('data', (m) => {
      if (!m || typeof m !== 'object') return;
      c.lastSeen = Date.now();
      if (m.t === 'ping') c.send({ t: 'pong' });
      else if (m.t === 'join' && !pid) {
        if (m.me?.token === me.token) return c.send({ t: 'bye', msg: 'Esta aba é uma cópia da aba do anfitrião.' });
        const r = game.join(m.me || {}, c.peer);
        if (r.error) return c.send({ t: 'bye', msg: r.error });
        pid = r.player.id;
        const old = conns.get(pid);
        conns.set(pid, c);
        if (old) old.close();
        publish();
      } else if (m.t === 'act' && pid && conns.get(pid) === c) act(pid, m.m);
    });
    c.on('close', gone);
    c.on('error', gone);
  });

  const timer = setInterval(() => {
    for (const c of [...conns.values()]) if (Date.now() - c.lastSeen > DEAD_MS) { c.gone(); c.close(); }
    const moved = game.tick();
    if (bots.tick() || moved) publish();
  }, 200);

  publish();
  return {
    code, peer, isHost: true,
    send: (m) => act(player.id, m),
    refreshCards() { game.extra = gameCards(); publish(); },
    close() { closed = true; clearInterval(timer); sessionStorage.removeItem(key); peer.destroy(); },
  };
}

export async function joinRoom(code, me, cb) {
  const peer = await openPeer();
  let closed = false, conn = null, joined = false;
  keepRegistered(peer, () => closed);

  const session = {
    code, peer, isHost: false,
    send: (m) => { if (conn?.open) conn.send({ t: 'act', m }); },
    close() { closed = true; peer.destroy(); },
  };

  // Uma tentativa: resolve quando a conexão termina; rejeita se nem abriu.
  const attempt = (onReady) => new Promise((resolve, reject) => {
    const c = peer.connect(PREFIX + code, { reliable: true });
    conn = c;
    let opened = false, last = Date.now(), ping;
    const finish = (err) => {
      clearTimeout(limit); clearInterval(ping);
      peer.off('error', onPeerError);
      c.close();
      opened ? resolve() : reject(err || new Error('closed'));
    };
    const onPeerError = (e) => { if (!opened) finish(e); };
    const limit = setTimeout(() => finish(Object.assign(new Error('timeout'), { type: 'timeout' })), 15000);
    peer.on('error', onPeerError);
    c.on('open', () => {
      c.send({ t: 'join', me });
      ping = setInterval(() => {
        if (Date.now() - last > DEAD_MS) finish();
        else c.send({ t: 'ping' });
      }, PING_MS);
    });
    c.on('data', (m) => {
      last = Date.now();
      if (m.t === 'state') {
        if (!opened) { opened = true; clearTimeout(limit); cb.onStatus(null); onReady(); }
        cb.onView(m.v);
      } else if (m.t === 'img') receiveImage(m.id, m.data);
      else if (m.t === 'fx') cb.onFx(m.fx);
      else if (m.t === 'bye') { session.close(); joined ? cb.onEnd(m.msg) : finish(Object.assign(new Error(m.msg), { type: 'refused' })); }
    });
    c.on('close', () => finish());
    c.on('error', finish);
  });

  await new Promise((ready, fail) => {
    (async () => {
      let failures = 0;
      while (!closed) {
        try {
          await attempt(() => { joined = true; failures = 0; ready(); });
        } catch (e) {
          if (!joined) { session.close(); return fail(e); }
          if (++failures > 30) { session.close(); return cb.onEnd('A sala foi encerrada ou o anfitrião perdeu a conexão.'); }
        }
        if (closed) return;
        cb.onStatus('Conexão perdida. Tentando voltar para a mesa…');
        await sleep(2000);
      }
    })();
  });
  return session;
}
