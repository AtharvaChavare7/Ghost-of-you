// Phone-to-phone rooms over WebRTC, introduced by the public PeerJS server.
// To use your own PeerJS server, open the game with ?peer=your.host:port
(function () {
  const PREFIX = 'ghost-of-you-v1-', LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
  const available = typeof Peer !== 'undefined' && typeof RTCPeerConnection !== 'undefined';
  function make(id) {
    const own = new URLSearchParams(location.search).get('peer');
    let o = {};
    if (own) { const [host, port] = own.split(':'); o = { host, port: +(port || 443), path: '/', secure: !/^(localhost|127\.)/.test(host) }; }
    return id ? new Peer(id, o) : new Peer(o);
  }
  const code = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const stay = peer => peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 1500));

  function open(makeHost, tries = 4) {
    return new Promise((ok, fail) => {
      const c = code(), peer = make(PREFIX + c); let host = null;
      const slow = setTimeout(() => { peer.destroy(); fail(new Error('slow')); }, 15000);
      peer.on('open', () => { if (host) return; clearTimeout(slow); host = makeHost(c); stay(peer); ok({ host, close() { host.close(); setTimeout(() => peer.destroy(), 300); } }); });
      peer.on('error', e => {
        if (host) return;
        clearTimeout(slow); peer.destroy();
        if (e.type === 'unavailable-id' && tries) open(makeHost, tries - 1).then(ok, fail); else fail(e);
      });
      peer.on('connection', conn => {
        let joined = false; const id = conn.peer;
        conn.on('data', m => {
          if (!host || !m) return;
          if (m.t === 'join' && !joined) { joined = true; host.join(id, m.name, x => { if (conn.open) conn.send(x); }); }
          else if (joined) host.on(id, m);
        });
        const gone = () => { if (joined) { joined = false; host.leave(id); } };
        conn.on('close', gone); conn.on('error', gone);
        conn.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') gone(); });
      });
    });
  }
  function join(c, name, onMsg, onGone) {
    return new Promise((ok, fail) => {
      const peer = make(); let conn, live = false, done = false;
      const bad = e => { clearTimeout(slow); if (done) return; done = true; peer.destroy(); live ? onGone() : fail(e || new Error('gone')); };
      const slow = setTimeout(() => bad(new Error('slow')), 20000);
      peer.on('error', e => { if (!live) bad(e); });
      peer.on('open', () => {
        if (conn) return;
        conn = peer.connect(PREFIX + c, { reliable: true, serialization: 'json' });
        conn.on('open', () => { clearTimeout(slow); live = true; conn.send({ t: 'join', name }); ok({ send: m => conn.open && conn.send(m), close() { done = true; peer.destroy(); } }); });
        conn.on('data', onMsg); conn.on('close', () => bad());
        conn.on('iceStateChanged', s => { if (s === 'failed') bad(); });
      });
    });
  }
  window.Net = { available, open, join };
})();
