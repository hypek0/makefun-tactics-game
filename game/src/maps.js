// The battlefield: a 10x8 seeded grid around the Ember Shrine.
// Terrain changes the plan: forest is cover, high ground extends reach,
// water and broken walls block movement and line of advance.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});

  var W = 10, H = 8;
  var TERRAIN = {
    plain:  { name: 'Emberfield', moveCost: 1, cover: 0,  high: false, blocked: false },
    forest: { name: 'Ashwood',    moveCost: 2, cover: 20, high: false, blocked: false },
    high:   { name: 'High Ground', moveCost: 2, cover: 0, high: true,  blocked: false },
    water:  { name: 'Blackwater', moveCost: 99, cover: 0, high: false, blocked: true },
    wall:   { name: 'Broken Wall', moveCost: 99, cover: 0, high: false, blocked: true },
    shrine: { name: 'Ember Shrine', moveCost: 99, cover: 0, high: false, blocked: true }
  };

  var SHRINE = { x: 1, y: 3 };
  var HERO_STARTS = [
    { x: 2, y: 2 }, { x: 1, y: 5 }, { x: 2, y: 4 }, { x: 1, y: 1 }
  ];
  var SPAWN_COLS = [8, 9];

  function key(x, y) { return x + ',' + y; }
  function inBounds(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
  function manhattan(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }

  function reserved(x, y) {
    if (x === SHRINE.x && y === SHRINE.y) return true;
    for (var i = 0; i < HERO_STARTS.length; i++) {
      if (HERO_STARTS[i].x === x && HERO_STARTS[i].y === y) return true;
    }
    return x >= 8; // enemy entry columns stay clear
  }

  // A path from the east edge to the shrine must always exist,
  // otherwise a wave could never reach the heroes.
  function hasPath(map) {
    var seen = {}, queue = [{ x: 9, y: 3 }];
    seen[key(9, 3)] = true;
    while (queue.length) {
      var cur = queue.shift();
      if (manhattan(cur.x, cur.y, SHRINE.x, SHRINE.y) === 1) return true;
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < 4; i++) {
        var nx = cur.x + dirs[i][0], ny = cur.y + dirs[i][1];
        if (!inBounds(nx, ny) || seen[key(nx, ny)]) continue;
        if (TERRAIN[map[ny][nx]].blocked) continue;
        seen[key(nx, ny)] = true;
        queue.push({ x: nx, y: ny });
      }
    }
    return false;
  }

  function generateMap(rng) {
    for (var attempt = 0; attempt < 60; attempt++) {
      var map = [];
      for (var y = 0; y < H; y++) {
        var row = [];
        for (var x = 0; x < W; x++) row.push('plain');
        map.push(row);
      }
      var spots = [];
      for (var sy = 0; sy < H; sy++) {
        for (var sx = 3; sx <= 7; sx++) {
          if (!reserved(sx, sy)) spots.push({ x: sx, y: sy });
        }
      }
      rng.shuffle(spots);
      var plan = [
        ['forest', 6], ['high', 4], ['water', 3], ['wall', 3]
      ];
      var idx = 0;
      plan.forEach(function (entry) {
        for (var n = 0; n < entry[1] && idx < spots.length; n++, idx++) {
          map[spots[idx].y][spots[idx].x] = entry[0];
        }
      });
      map[SHRINE.y][SHRINE.x] = 'shrine';
      if (hasPath(map)) return map;
    }
    var flat = [];
    for (var fy = 0; fy < H; fy++) {
      var frow = [];
      for (var fx = 0; fx < W; fx++) frow.push('plain');
      flat.push(frow);
    }
    flat[SHRINE.y][SHRINE.x] = 'shrine';
    return flat;
  }

  EF.maps = {
    W: W, H: H, TERRAIN: TERRAIN, SHRINE: SHRINE,
    HERO_STARTS: HERO_STARTS, SPAWN_COLS: SPAWN_COLS,
    key: key, inBounds: inBounds, manhattan: manhattan,
    generateMap: generateMap
  };
})();
