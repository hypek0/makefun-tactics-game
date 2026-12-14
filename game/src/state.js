// Game state and the pure rules: movement reach, attack reach, damage
// forecasts, hit resolution, waves, and win/lose checks. No drawing here,
// so the same rules run in the browser and in headless simulations.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var M = EF.maps, U = EF.units;

  function createGame(seedText) {
    var rng = EF.rng.makeRng(seedText);
    var state = {
      seed: String(seedText || 'EMBER-7'),
      rng: rng,
      map: M.generateMap(rng),
      units: [],
      shrine: { x: M.SHRINE.x, y: M.SHRINE.y, hp: 40, maxHp: 40 },
      wave: 0, round: 1, phase: 'player',
      selectedId: null, mode: 'move',
      hover: null, cursor: { x: 2, y: 2 },
      log: [], floaters: [], particles: [], rings: [],
      banner: null, shake: 0, muted: false, shot: null,
      stats: { kills: 0, turns: 0, damage: 0, healed: 0 }
    };
    U.HEROES.forEach(function (tpl, i) {
      var start = M.HERO_STARTS[i];
      state.units.push(U.makeUnit(tpl, 'hero', start.x, start.y));
    });
    spawnWave(state, 1);
    log(state, 'Wave 1: ash-wraiths close on the Ember Shrine.');
    return state;
  }

  function log(state, text) {
    state.log.push(text);
    if (state.log.length > 7) state.log.shift();
  }

  function spawnWave(state, n) {
    state.wave = n;
    var kinds = U.WAVES[n - 1] || [];
    var rows = state.rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7].slice());
    kinds.forEach(function (kind, i) {
      var x = i % 2 === 0 ? 9 : 8;
      var y = rows[i % rows.length];
      var guard = 0;
      while (unitAt(state, x, y) && guard++ < 16) y = (y + 1) % M.H;
      state.units.push(U.makeUnit(U.ENEMIES[kind], 'enemy', x, y));
    });
  }

  function living(state, side) {
    return state.units.filter(function (u) {
      return !u.dead && (!side || u.side === side);
    });
  }
  function byId(state, id) {
    for (var i = 0; i < state.units.length; i++) {
      if (state.units[i].id === id) return state.units[i];
    }
    return null;
  }
  function unitAt(state, x, y) {
    var found = null;
    state.units.forEach(function (u) {
      if (!u.dead && u.x === x && u.y === y) found = u;
    });
    return found;
  }
  function terrainAt(state, x, y) { return state.map[y][x]; }
  function isShrine(state, x, y) { return x === state.shrine.x && y === state.shrine.y; }

  // Dijkstra over terrain costs; occupied and blocked tiles stop movement,
  // allies may be passed through but never landed on.
  function reachable(state, unit) {
    var best = {}, result = {};
    var startKey = M.key(unit.x, unit.y);
    best[startKey] = 0;
    var queue = [{ x: unit.x, y: unit.y, cost: 0 }];
    while (queue.length) {
      queue.sort(function (a, b) { return a.cost - b.cost; });
      var cur = queue.shift();
      if (cur.cost > best[M.key(cur.x, cur.y)]) continue;
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < 4; i++) {
        var nx = cur.x + dirs[i][0], ny = cur.y + dirs[i][1];
        if (!M.inBounds(nx, ny)) continue;
        var terr = M.TERRAIN[terrainAt(state, nx, ny)];
        if (terr.blocked) continue;
        var occupant = unitAt(state, nx, ny);
        if (occupant && occupant.side !== unit.side) continue;
        var cost = cur.cost + terr.moveCost;
        if (cost > unit.move) continue;
        var k = M.key(nx, ny);
        if (best[k] === undefined || cost < best[k]) {
          best[k] = cost;
          queue.push({ x: nx, y: ny, cost: cost });
          if (!occupant) result[k] = { x: nx, y: ny, cost: cost };
        }
      }
    }
    delete result[startKey];
    return result;
  }

  // High ground stretches a ranged unit's reach by one tile.
  function rangeOf(state, unit) {
    var bonus = terrainAt(state, unit.x, unit.y) === 'high' && unit.rngMax > 1 ? 1 : 0;
    return { min: unit.rngMin, max: unit.rngMax + bonus };
  }

  function attackTiles(state, unit) {
    var r = rangeOf(state, unit), tiles = {};
    for (var y = 0; y < M.H; y++) {
      for (var x = 0; x < M.W; x++) {
        var d = M.manhattan(unit.x, unit.y, x, y);
        if (d >= r.min && d <= r.max) tiles[M.key(x, y)] = { x: x, y: y };
      }
    }
    return tiles;
  }

  function flanked(state, attacker, defender) {
    if (M.manhattan(attacker.x, attacker.y, defender.x, defender.y) !== 1) return false;
    var ox = defender.x + (defender.x - attacker.x);
    var oy = defender.y + (defender.y - attacker.y);
    var ally = M.inBounds(ox, oy) ? unitAt(state, ox, oy) : null;
    return !!(ally && ally.side === attacker.side && ally.id !== attacker.id);
  }

  // The forecast the player sees before committing: damage, hit chance,
  // and the reason behind every modifier.
  // Wraiths grow hungrier as the siege drags on, so no battle can stall:
  // +1 attack every four rounds from round 13, capped at +6.
  function effectiveAtk(state, unit) {
    if (unit.side !== 'enemy') return unit.atk;
    return unit.atk + Math.min(6, Math.max(0, Math.floor((state.round - 9) / 4)));
  }

  function forecast(state, attacker, defender) {
    var dmg = effectiveAtk(state, attacker), hit = 90, notes = [];
    if (terrainAt(state, attacker.x, attacker.y) === 'high') {
      dmg += 2; hit += 10; notes.push('high ground +2');
    }
    if (terrainAt(state, defender.x, defender.y) === 'forest') {
      hit -= 20; notes.push('ashwood cover -20%');
    }
    if (flanked(state, attacker, defender)) {
      dmg += 2; hit += 10; notes.push('flanking +2');
    }
    hit = Math.max(35, Math.min(100, hit));
    return { dmg: dmg, hit: hit, crit: 10, notes: notes, lethal: dmg >= defender.hp };
  }

  function shrineForecast(state, attacker) {
    var dmg = effectiveAtk(state, attacker);
    return { dmg: dmg, hit: 100, crit: 0, notes: ['the shrine cannot dodge'], lethal: dmg >= state.shrine.hp };
  }

  // Resolve one strike; returns an event the renderer turns into floating
  // numbers, particles and sound. Logic never touches the canvas.
  function strike(state, attacker, defender, fixedDmg) {
    var f = forecast(state, attacker, defender);
    var dmg = fixedDmg != null ? fixedDmg : f.dmg;
    if (fixedDmg == null && !state.rng.chance(f.hit)) {
      log(state, attacker.name + ' misses ' + defender.name + (f.notes.length ? ' (' + f.notes.join(', ') + ')' : '') + '.');
      return { type: 'miss', x: defender.x, y: defender.y, text: 'MISS', unitId: defender.id };
    }
    var crit = fixedDmg == null && state.rng.chance(f.crit);
    if (crit) dmg = Math.round(dmg * 1.6);
    defender.hp -= dmg;
    defender.flash = 1;
    if (attacker.side === 'hero') state.stats.damage += dmg;
    var died = defender.hp <= 0;
    if (died) {
      defender.hp = 0; defender.dead = true;
      if (defender.side === 'enemy') state.stats.kills++;
      log(state, defender.name + (defender.side === 'hero' ? ' falls — out for this run.' : ' crumbles to ash.'));
    } else {
      log(state, attacker.name + ' hits ' + defender.name + ' for ' + dmg + (crit ? ' CRIT!' : '') + '.');
    }
    return {
      type: died ? 'death' : 'hit', x: defender.x, y: defender.y,
      amount: dmg, crit: crit, unitId: defender.id,
      text: '-' + dmg + (crit ? ' CRIT!' : '')
    };
  }

  function strikeShrine(state, attacker) {
    var dmg = effectiveAtk(state, attacker);
    state.shrine.hp = Math.max(0, state.shrine.hp - dmg);
    log(state, attacker.name + ' claws the Ember Shrine for ' + dmg + '!');
    return { type: 'hit', x: state.shrine.x, y: state.shrine.y, amount: dmg, text: '-' + dmg, shrine: true };
  }

  function healUnit(state, healer, target, amount) {
    var healed = Math.min(amount, target.maxHp - target.hp);
    target.hp += healed;
    state.stats.healed += healed;
    log(state, healer.name + ' mends ' + target.name + ' for ' + healed + '.');
    return { type: 'heal', x: target.x, y: target.y, amount: healed, text: '+' + healed, unitId: target.id };
  }

  function checkEnd(state) {
    if (state.phase === 'won' || state.phase === 'lost') return state.phase;
    if (state.shrine.hp <= 0 || living(state, 'hero').length === 0) {
      state.phase = 'lost';
      return 'lost';
    }
    if (living(state, 'enemy').length === 0) {
      if (state.wave >= U.WAVES.length) {
        state.phase = 'won';
        return 'won';
      }
      return 'wave-clear';
    }
    return null;
  }

  function startPlayerTurn(state) {
    state.phase = 'player';
    state.round++;
    state.stats.turns++;
    living(state, 'hero').forEach(function (h) {
      h.moved = false; h.acted = false;
      if (h.ability && h.ability.cd > 0) h.ability.cd--;
    });
    if (state.round >= 13 && state.round % 4 === 1) {
      log(state, 'The wraiths grow hungrier: +1 attack from here on.');
    }
    state.selectedId = null;
    state.mode = 'move';
  }

  EF.state = {
    createGame: createGame, spawnWave: spawnWave, log: log,
    living: living, byId: byId, unitAt: unitAt, terrainAt: terrainAt,
    isShrine: isShrine, reachable: reachable, rangeOf: rangeOf,
    attackTiles: attackTiles, flanked: flanked, forecast: forecast,
    shrineForecast: shrineForecast, strike: strike, effectiveAtk: effectiveAtk,
    strikeShrine: strikeShrine, healUnit: healUnit,
    checkEnd: checkEnd, startPlayerTurn: startPlayerTurn
  };
})();
