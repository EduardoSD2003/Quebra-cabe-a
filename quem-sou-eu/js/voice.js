// Chat de voz: cada pessoa com microfone ligado liga para todas as outras.
export class Voice {
  constructor(peer) {
    this.peer = peer;
    this.stream = null;
    this.known = new Map();    // peerId -> id do jogador
    this.outgoing = new Map(); // peerId -> chamada
    this.incoming = new Map(); // peerId -> { audio, analyser, call }
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    peer.on('call', async (call) => {
      // Só atende quem está na mesa (a lista pode chegar um instante depois).
      for (let i = 0; i < 10 && !this.known.has(call.peer); i++) await new Promise((r) => setTimeout(r, 300));
      if (!this.known.has(call.peer)) return call.close();
      call.on('stream', (s) => this.play(call, s));
      call.on('close', () => this.drop(call));
      call.answer();
    });
  }

  meter(stream) {
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 256;
    this.ctx.createMediaStreamSource(stream).connect(analyser);
    return analyser;
  }

  play(call, stream) {
    if (this.incoming.get(call.peer)?.call === call) return;
    this.drop(this.incoming.get(call.peer)?.call);
    const audio = new Audio();
    audio.srcObject = stream;
    audio.play().catch(() => {});
    this.incoming.set(call.peer, { audio, call, analyser: this.meter(stream) });
  }

  drop(call) {
    const e = call && this.incoming.get(call.peer);
    if (!e || e.call !== call) return;
    e.audio.srcObject = null;
    this.incoming.delete(call.peer);
  }

  // Chamado a cada atualização da mesa.
  sync(view) {
    this.meId = view.me;
    this.known = new Map(view.players.filter((p) => p.connected && p.peer && p.id !== view.me).map((p) => [p.peer, p.id]));
    for (const [peerId, call] of this.outgoing) if (!this.known.has(peerId)) { call.close(); this.outgoing.delete(peerId); }
    if (!this.stream) return;
    for (const peerId of this.known.keys()) {
      if (this.outgoing.has(peerId)) continue;
      const call = this.peer.call(peerId, this.stream);
      if (!call) continue;
      this.outgoing.set(peerId, call);
      const forget = () => { if (this.outgoing.get(peerId) === call) this.outgoing.delete(peerId); };
      call.on('close', forget);
      call.on('error', forget);
    }
  }

  async toggle() {
    this.ctx.resume();
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      for (const c of this.outgoing.values()) c.close();
      this.outgoing.clear();
      this.stream = this.mine = null;
      return false;
    }
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.mine = this.meter(this.stream);
    return true;
  }

  // Volume atual (0 a 1) de cada pessoa, para mexer a boca do fantoche.
  levels() {
    const out = {}, buf = new Uint8Array(256);
    const read = (a) => {
      a.getByteTimeDomainData(buf);
      let peak = 0;
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      return Math.min(1, Math.max(0, peak - 4) / 45);
    };
    for (const [peerId, e] of this.incoming) if (this.known.has(peerId)) out[this.known.get(peerId)] = read(e.analyser);
    if (this.mine) out[this.meId] = read(this.mine);
    return out;
  }

  close() {
    this.stream?.getTracks().forEach((t) => t.stop());
    for (const e of [...this.incoming.values()]) this.drop(e.call);
    this.ctx.close();
  }
}
