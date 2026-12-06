/* طبقة الربط بين الأجهزة: تبني نفس واجهة presence اللي تستخدمها اللعبة، فوق Firebase Realtime Database.
   كل جهاز يكتب حالته في عقدة خاصة فيه، ويسمع بقية العقد. لا حسابات ولا تسجيل دخول. */
(function () {
  'use strict';
  var cfg = window.MDQ_FIREBASE || {};
  var BASE = 'mdq1/peers';
  var HEARTBEAT = 10000, STALE = 40000, PURGE = 120000;
  var roomP = null;

  function usable() {
    return !!(window.firebase && cfg.databaseURL && typeof cfg.databaseURL === 'string' && /^https:\/\//.test(cfg.databaseURL));
  }

  function make() {
    var app, db;
    try {
      app = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp({ databaseURL: cfg.databaseURL });
      db = firebase.database();
    } catch (e) { return null; }

    var id = 'p' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
    var peersRef = db.ref(BASE), node = db.ref(BASE + '/' + id);
    var TS = firebase.database.ServerValue.TIMESTAMP;
    var mine = {}, conn = false, offset = 0, last = null, cache = {}, first = true;
    var pH = [], cH = [];
    var nowS = function () { return Date.now() + offset; };

    function meEntry() { return { peer: id, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: mine, updatedAt: Date.now() }; }
    function write() {
      return node.set({ j: JSON.stringify(mine), t: TS }).catch(function () {});
    }
    function fire(joined, updated, left) {
      var all = [meEntry()];
      Object.keys(cache).forEach(function (k) { all.push(cache[k].p); });
      pH.slice().forEach(function (h) { try { h({ peers: all, joined: joined, left: left, updated: updated }); } catch (e) {} });
    }

    function recompute() {
      if (!last) return;
      var next = {}, joined = [], updated = [], left = [], t0 = nowS();
      Object.keys(last).forEach(function (k) {
        if (k === id) return;
        var v = last[k];
        if (!v || typeof v.j !== 'string') return;
        var age = t0 - (+v.t || 0);
        if (age > PURGE) { peersRef.child(k).remove().catch(function () {}); return; }
        if (age > STALE) return;
        var pres; try { pres = JSON.parse(v.j); } catch (e) { return; }
        if (!pres || typeof pres !== 'object') pres = {};
        var old = cache[k];
        var p = { peer: k, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: pres, updatedAt: Date.now() };
        if (!old) { next[k] = { j: v.j, p: p }; joined.push(p); }
        else if (old.j !== v.j) { next[k] = { j: v.j, p: p }; updated.push(p); }
        else next[k] = old;
      });
      Object.keys(cache).forEach(function (k) { if (!next[k]) left.push(cache[k].p); });
      cache = next;
      if (first || joined.length || updated.length || left.length) { first = false; fire(joined, updated, left); }
    }

    db.ref('.info/serverTimeOffset').on('value', function (s) { offset = +s.val() || 0; });
    db.ref('.info/connected').on('value', function (s) {
      var c = !!s.val(), was = conn; conn = c;
      if (c) { try { node.onDisconnect().remove(); } catch (e) {} write(); }
      if (c !== was) cH.slice().forEach(function (h) { try { h(c); } catch (e) {} });
    });
    var errH = [];
    var onErr = function () { errH.slice().forEach(function (d) { try { d(); } catch (e) {} }); };
    peersRef.on('value', function (s) { last = s.val() || {}; recompute(); }, onErr);

    setInterval(function () { if (conn) write(); recompute(); }, HEARTBEAT);
    addEventListener('pagehide', function () { try { node.remove(); } catch (e) {} });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && conn) { write(); recompute(); } });

    return {
      presence: function (patch) {
        mine = Object.assign({}, mine);
        for (var k in patch) { if (patch[k] === null || patch[k] === undefined) delete mine[k]; else mine[k] = patch[k]; }
        var pr = write();
        Promise.resolve().then(function () { fire([], [meEntry()], []); });
        return pr;
      },
      onPeers: function (h, dead) {
        pH.push(h); if (dead) errH.push(dead);
        setTimeout(function () {
          var all = [meEntry()]; Object.keys(cache).forEach(function (k) { all.push(cache[k].p); });
          try { h({ peers: all, joined: all.slice(), left: [], updated: [] }); } catch (e) {}
        }, 0);
        return function () { pH = pH.filter(function (x) { return x !== h; }); };
      },
      onConnection: function (h, dead) {
        cH.push(h); if (dead) errH.push(dead);
        setTimeout(function () { try { h(conn); } catch (e) {} }, 0);
        return function () { cH = cH.filter(function (x) { return x !== h; }); };
      },
      connected: function () { return conn; },
      peers: function () { var all = [meEntry()]; Object.keys(cache).forEach(function (k) { all.push(cache[k].p); }); return all; }
    };
  }

  window.MDQ_NET = {
    use: function (name) {
      if (name !== 'room' || !usable()) return Promise.resolve(null);
      if (!roomP) roomP = Promise.resolve(make());
      return roomP;
    }
  };
})();
