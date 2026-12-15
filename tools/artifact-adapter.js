// Storage adapter used only by the Claude-artifact build of BichoVerso (see tools/build-artifact.mjs).
// Keeps the save in the viewer's private artifact database (data/users/<id>/game) so the pet
// survives across visits and devices, with localStorage as a fast local mirror/fallback.
// Classic (non-module) script: runs before the deferred module main.js and sets the global hooks.
(function () {
  var KEY = 'bichoverso:v1';
  window.__BICHOVERSO_ARTIFACT__ = true;

  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* blocked */ } }

  function timeout(ms) { return new Promise(function (r) { setTimeout(function () { r(null); }, ms); }); }

  // claude.use() answers after the first script run, possibly late or with null: keep one promise.
  var docPromise = null;
  function docAsync() {
    if (docPromise) return docPromise;
    docPromise = (async function () {
      try {
        if (!window.claude || typeof window.claude.use !== 'function') return null;
        var res = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
        if (!res[0] || !res[1]) return null;
        var id = await res[1].id();
        return id ? res[0].doc('data/users/' + id + '/game') : null;
      } catch (e) { return null; }
    })();
    return docPromise;
  }

  var pending = null, writing = false, lastWritten = null, timer = null;
  async function flush() {
    if (writing || pending === null) return;
    var str = pending; pending = null;
    if (str === lastWritten) return;
    writing = true;
    try {
      var doc = await docAsync();
      if (doc) { await doc.set({ json: str, at: Number(lsGet(KEY + ':at')) || Date.now() }); lastWritten = str; }
    } catch (e) { /* offline or refused: localStorage still has it */ }
    writing = false;
    if (pending !== null) schedule();
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(flush, 3000); }

  window.addEventListener('pagehide', function () { flush(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });

  window.__BICHOVERSO_STORAGE_ADAPTER__ = {
    get: async function () {
      var localStr = lsGet(KEY);
      var localAt = Number(lsGet(KEY + ':at')) || 0;
      try {
        var doc = await Promise.race([docAsync(), timeout(5000)]);
        if (doc) {
          var snap = await Promise.race([doc.get(), timeout(5000)]);
          if (snap && snap.exists) {
            var d = snap.data();
            if (d && typeof d.json === 'string') {
              var remoteAt = Number(d.at) || 0;
              if (!localStr || remoteAt >= localAt) {
                lastWritten = d.json;
                lsSet(KEY, d.json);
                lsSet(KEY + ':at', String(remoteAt));
                return d.json;
              }
            }
          }
        }
      } catch (e) { /* fall back to the local copy */ }
      return localStr;
    },
    set: async function (str) {
      lsSet(KEY, str);
      lsSet(KEY + ':at', String(Date.now()));
      pending = str;
      schedule();
    },
  };
})();
