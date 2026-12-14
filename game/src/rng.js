// Seeded randomness: every map and battle roll derives from the seed text,
// so a shared seed replays the same battlefield for every player.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});

  function hashSeed(text) {
    var h = 2166136261 >>> 0;
    var s = String(text == null ? 'EMBER-7' : text);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeRng(seedText) {
    var state = hashSeed(seedText) || 1;
    function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      int: function (n) { return Math.floor(next() * n); },
      range: function (lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
      chance: function (pct) { return next() * 100 < pct; },
      pick: function (list) { return list[Math.floor(next() * list.length)]; },
      shuffle: function (list) {
        for (var i = list.length - 1; i > 0; i--) {
          var j = Math.floor(next() * (i + 1));
          var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
        }
        return list;
      }
    };
  }

  EF.rng = { hashSeed: hashSeed, makeRng: makeRng };
})();
