// Deterministic staged states for screenshots (?shot=cover|move|ability|
// victory). These arrange real units on the real board and freeze a moment
// of actual play — explosion particles, floaters and banners included.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var M = EF.maps, S = EF.state, U = EF.units;

  function setTerrain(state, list) {
    for (var y = 0; y < M.H; y++) {
      for (var x = 0; x < M.W; x++) state.map[y][x] = 'plain';
    }
    list.forEach(function (entry) { state.map[entry[1]][entry[0]] = entry[2]; });
    state.map[state.shrine.y][state.shrine.x] = 'shrine';
  }

  function place(unit, x, y, hp) {
    unit.x = x; unit.y = y; unit.dead = false;
    if (hp != null) unit.hp = hp;
    unit.moved = false; unit.acted = false; unit.stunned = false;
    return unit;
  }

  function heroes(state) {
    var by = {};
    state.units.forEach(function (u) { if (u.side === 'hero') by[u.kind] = u; });
    return by;
  }

  function setEnemies(state, specs) {
    state.units = state.units.filter(function (u) { return u.side === 'hero'; });
    specs.forEach(function (spec) {
      var unit = U.makeUnit(U.ENEMIES[spec[0]], 'enemy', spec[1], spec[2]);
      if (spec[3] != null) unit.hp = spec[3];
      state.units.push(unit);
    });
  }

  function burst(state, x, y, count, colors) {
    var rng = EF.rng.makeRng('burst-' + x + '-' + y);
    for (var i = 0; i < count; i++) {
      var angle = rng.next() * Math.PI * 2;
      var dist = rng.next() * 1.15;
      state.particles.push({
        x: x + Math.cos(angle) * dist, y: y + Math.sin(angle) * dist * 0.8,
        vx: Math.cos(angle) * 1.6, vy: Math.sin(angle) * 1.6 - 0.5,
        age: rng.next() * 0.3, life: 0.9, r: 2.5 + rng.next() * 5,
        color: colors[i % colors.length]
      });
    }
    state.rings.push({ x: x, y: y, age: 0.32 });
  }

  function floater(state, x, y, text, color, big) {
    state.floaters.push({ x: x, y: y, text: text, color: color, big: !!big, age: 0.12 });
  }

  var BASE_TERRAIN = [
    [5, 0, 'forest'], [6, 1, 'forest'], [2, 6, 'forest'], [5, 6, 'forest'],
    [3, 1, 'high'], [6, 5, 'high'], [4, 7, 'water'], [7, 7, 'water'],
    [5, 3, 'wall'], [8, 1, 'wall']
  ];

  function stageCover(state) {
    setTerrain(state, BASE_TERRAIN);
    var h = heroes(state);
    place(h.knight, 4, 3, 29);
    place(h.archer, 3, 5, 18);
    place(h.pyro, 4, 5, 15);
    place(h.cleric, 3, 2, 22);
    setEnemies(state, [
      ['husk', 6, 3, 13], ['wraith', 6, 2, 5], ['wraith', 7, 4, 9],
      ['spitter', 8, 3, 14], ['wraith', 7, 2, 16]
    ]);
    state.wave = 2; state.round = 4;
    state.shrine.hp = 31;
    state.stats = { kills: 7, turns: 3, damage: 96, healed: 13 };
    state.selectedId = h.pyro.id;
    state.mode = 'ability';
    state.hover = { x: 6, y: 3 };
    state.cursor = { x: 6, y: 3 };
    state.banner = { text: 'WAVE 2', sub: 'The ash-wraiths surge toward the shrine!', age: 0.5 };
    burst(state, 6, 3, 46, ['#ff5a3c', '#ffb02e', '#fff3b0', '#e06bff']);
    floater(state, 5.55, 3, '-24 CRIT!', '#ffe93c', true);
    floater(state, 6, 1.65, '-11', '#ff8a5c', false);
    floater(state, 7, 4, '-18', '#ff8a5c', false);
    state.log = [
      'Bram flanks the Cinder Husk for +2.',
      'Pyra unleashes Cinder Blast!',
      'Ash Wraith crumbles to ash.'
    ];
  }

  function stageMove(state) {
    setTerrain(state, [
      [5, 0, 'forest'], [6, 2, 'forest'], [2, 6, 'forest'], [6, 6, 'forest'],
      [4, 3, 'high'], [7, 5, 'high'], [5, 7, 'water'], [8, 6, 'water'],
      [6, 4, 'wall'], [3, 6, 'wall']
    ]);
    var h = heroes(state);
    place(h.knight, 3, 4, 33);
    place(h.archer, 4, 3, 21);
    place(h.pyro, 2, 5, 19);
    place(h.cleric, 2, 2, 25);
    setEnemies(state, [
      ['wraith', 7, 3, 12], ['wraith', 8, 2, 16],
      ['spitter', 8, 4, 14], ['wraith', 9, 5, 16]
    ]);
    state.wave = 1; state.round = 2;
    state.shrine.hp = 40;
    state.stats = { kills: 1, turns: 1, damage: 24, healed: 0 };
    state.selectedId = h.archer.id;
    state.mode = 'move';
    state.hover = { x: 7, y: 3 };
    state.cursor = { x: 7, y: 3 };
    state.log = [
      'Sera takes the high ground: +2 dmg, +1 range.',
      'Hover a wraith to preview the shot.',
      'Blue = move, red = attack range.'
    ];
  }

  function stageAbility(state) {
    setTerrain(state, BASE_TERRAIN);
    var h = heroes(state);
    place(h.knight, 5, 4, 24);
    place(h.archer, 3, 5, 16);
    place(h.pyro, 4, 4, 13);
    place(h.cleric, 3, 2, 20);
    setEnemies(state, [
      ['ashlord', 8, 4, 58], ['husk', 7, 2, 21],
      ['wraith', 6, 3, 10], ['spitter', 8, 6, 14]
    ]);
    state.wave = 3; state.round = 8;
    state.shrine.hp = 24;
    state.stats = { kills: 11, turns: 7, damage: 178, healed: 26 };
    state.selectedId = h.pyro.id;
    state.mode = 'ability';
    state.hover = { x: 7, y: 3 };
    state.cursor = { x: 7, y: 3 };
    state.banner = { text: 'THE ASHLORD RISES', sub: 'Final wave — hold the shrine!', age: 0.5 };
    burst(state, 7, 3, 18, ['#e06bff', '#8f6bff', '#ff3c78', '#ffffff']);
    state.log = [
      'Wave 3: THE ASHLORD rises from the ash!',
      'Pyra aims Cinder Blast at the husk pack.',
      'Mira: Mending Light ready.'
    ];
  }

  function stageVictory(state) {
    setTerrain(state, BASE_TERRAIN);
    var h = heroes(state);
    place(h.knight, 5, 3, 18);
    place(h.archer, 4, 5, 12);
    place(h.pyro, 6, 4, 9);
    place(h.cleric, 3, 2, 0);
    h.cleric.dead = true;
    setEnemies(state, []);
    state.wave = 3; state.round = 9;
    state.phase = 'won';
    state.shrine.hp = 27;
    state.stats = { kills: 13, turns: 8, damage: 214, healed: 26 };
    state.selectedId = null;
    burst(state, state.shrine.x, state.shrine.y, 60,
      ['#ffb02e', '#fff3b0', '#39e6a3', '#ff5a3c']);
    state.log = [
      'THE ASHLORD crumbles to ash!',
      'The Ember Shrine stands. Dawn breaks.',
      'Mira fell holding the line.'
    ];
  }

  function stage(state, name) {
    state.shot = name;
    state.phase = 'player';
    if (name === 'cover') stageCover(state);
    else if (name === 'move') stageMove(state);
    else if (name === 'ability') stageAbility(state);
    else if (name === 'victory') stageVictory(state);
    return state;
  }

  EF.shots = { stage: stage };
})();
