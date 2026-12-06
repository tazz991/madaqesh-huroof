/* طبقة الربط بين الأجهزة عبر WebSocket للسيرفر نفسه (server.js). نفس واجهة presence اللي تستخدمها اللعبة. */
(function () {
  'use strict';
  var roomP = null;
  function make() {
    if (typeof WebSocket === 'undefined') return null;
    var id = null, ws = null, conn = false, mine = {}, cache = {}, first = true, last = null, retry = 0;
    var pH = [], cH = [], errH = [], everOpen = false;
    function meEntry() { return { peer: id || 'me', by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: mine, updatedAt: Date.now() }; }
    function allPeers() { var a = [meEntry()]; Object.keys(cache).forEach(function (k) { a.push(cache[k].p); }); return a; }
    function fire(j, u, l) { var all = allPeers(); pH.slice().forEach(function (h) { try { h({ peers: all, joined: j, left: l, updated: u }); } catch (e) {} }); }
    function setConn(c) { if (c === conn) return; conn = c; cH.slice().forEach(function (h) { try { h(c); } catch (e) {} }); }
    function send() { if (ws && ws.readyState === 1 && id) { try { ws.send(JSON.stringify({ t: 'set', j: JSON.stringify(mine) })); } catch (e) {} } }
    function recompute() {
      if (!last) return;
      var next = {}, joined = [], updated = [], left = [];
      Object.keys(last).forEach(function (k) {
        if (k === id) return;
        var j = last[k]; if (typeof j !== 'string') return;
        var pres; try { pres = JSON.parse(j); } catch (e) { return; }
        if (!pres || typeof pres !== 'object') pres = {};
        var old = cache[k], p = { peer: k, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: pres, updatedAt: Date.now() };
        if (!old) { next[k] = { j: j, p: p }; joined.push(p); }
        else if (old.j !== j) { next[k] = { j: j, p: p }; updated.push(p); }
        else next[k] = old;
      });
      Object.keys(cache).forEach(function (k) { if (!next[k]) left.push(cache[k].p); });
      cache = next;
      if (first || joined.length || updated.length || left.length) { first = false; fire(joined, updated, left); }
    }
    function open() {
      var url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
      try { ws = new WebSocket(url); } catch (e) { return; }
      ws.onopen = function () { everOpen = true; retry = 0; };
      ws.onmessage = function (ev) {
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === 'hi') { id = m.id; setConn(true); send(); }
        else if (m.t === 'snap') { last = m.p || {}; recompute(); }
      };
      ws.onclose = function () {
        setConn(false); id = null; last = null;
        if (!everOpen && retry >= 3) { errH.slice().forEach(function (d) { try { d(); } catch (e) {} }); return; }
        retry++; setTimeout(open, Math.min(1000 * retry, 5000));
      };
      ws.onerror = function () {};
    }
    open();
    document.addEventListener('visibilitychange', function () { if (!document.hidden && (!ws || ws.readyState > 1)) { retry = 0; open(); } });
    return {
      presence: function (patch) {
        mine = Object.assign({}, mine);
        for (var k in patch) { if (patch[k] === null || patch[k] === undefined) delete mine[k]; else mine[k] = patch[k]; }
        send(); Promise.resolve().then(function () { fire([], [meEntry()], []); });
        return Promise.resolve();
      },
      onPeers: function (h, dead) { pH.push(h); if (dead) errH.push(dead); setTimeout(function () { var a = allPeers(); try { h({ peers: a, joined: a.slice(), left: [], updated: [] }); } catch (e) {} }, 0); return function () { pH = pH.filter(function (x) { return x !== h; }); }; },
      onConnection: function (h, dead) { cH.push(h); if (dead) errH.push(dead); setTimeout(function () { try { h(conn); } catch (e) {} }, 0); return function () { cH = cH.filter(function (x) { return x !== h; }); }; },
      connected: function () { return conn; },
      peers: allPeers
    };
  }
  window.MDQ_NET = { use: function (name) { if (name !== 'room') return Promise.resolve(null); if (!roomP) roomP = Promise.resolve(make()); return roomP; } };
})();
