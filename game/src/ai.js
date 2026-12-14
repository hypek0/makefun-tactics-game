// Enemy brain and a hero auto-player for balance simulations.
// Wraiths hunt the nearest hero, finish the wounded, and claw the shrine
// when they reach it. Their chosen target is shown as an intent badge.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var M = EF.maps, S = EF.state, C = EF.combat;

  function targetsOf(state) {
    var list = S.living(state, 'hero').map(function (h) {
      return { unit: h, x: h.x, y: h.y, hp: h.hp, shrine: false };
    });
    list.push({ unit: null, x: state.shrine.x, y: state.shrine.y, hp: state.shrine.hp, shrine: true });
    return list;
  }

  // Terrain-only path distance to any tile this enemy could strike the
  // target from; Infinity when walls/water seal the target away, so the
  // wraith gives up on a trapped hero and goes for the shrine instead.
  function pathDistance(state, enemy, target) {
    var seen = {}, queue = [{ x: enemy.x, y: enemy.y, d: 0 }];
    seen[M.key(enemy.x, enemy.y)] = true;
    while (queue.length) {
      var cur = queue.shift();
      if (canHitFrom(state, enemy, cur.x, cur.y, target)) return cur.d;
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < 4; i++) {
        var nx = cur.x + dirs[i][0], ny = cur.y + dirs[i][1];
        if (!M.inBounds(nx, ny) || seen[M.key(nx, ny)]) continue;
        if (M.TERRAIN[S.terrainAt(state, nx, ny)].blocked) continue;
        seen[M.key(nx, ny)] = true;
        queue.push({ x: nx, y: ny, d: cur.d + 1 });
      }
    }
    return Infinity;
  }

  // Intent: what this enemy means to hit next, for the on-board badge.
  function intentOf(state, enemy) {
    if (enemy.stunned) return { label: 'STUNNED', x: enemy.x, y: enemy.y };
    var best = null, bestScore = 1e9;
    targetsOf(state).forEach(function (t) {
      var d = pathDistance(state, enemy, t);
      var score = (d === Infinity ? 10000 : d * 10) + t.hp * 0.35 + (t.shrine ? 14 : 0);
      if (score < bestScore) { bestScore = score; best = t; }
    });
    if (!best) return null;
    return {
      label: best.shrine ? 'SHRINE' : best.unit.name.toUpperCase(),
      x: best.x, y: best.y, shrine: best.shrine,
      unitId: best.unit ? best.unit.id : null
    };
  }

  function canHitFrom(state, enemy, x, y, t) {
    var d = M.manhattan(x, y, t.x, t.y);
    return d >= enemy.rngMin && d <= enemy.rngMax;
  }

  // One enemy activation: move to the best tile, then strike.
  function executeEnemy(state, enemy) {
    var events = [];
    if (enemy.dead) return events;
    if (enemy.stunned) {
      enemy.stunned = false;
      S.log(state, enemy.name + ' is stunned and loses its turn.');
      events.push({ type: 'stun', x: enemy.x, y: enemy.y, text: 'STUNNED', unitId: enemy.id });
      return events;
    }
    var intent = intentOf(state, enemy);
    var target = null;
    targetsOf(state).forEach(function (t) {
      if (t.x === intent.x && t.y === intent.y && !!t.shrine === !!intent.shrine) target = t;
    });
    if (!target) return events;

    // Choose the reachable tile that can strike, else closes distance,
    // preferring ashwood cover and high ground on ties.
    var reach = S.reachable(state, enemy);
    reach[M.key(enemy.x, enemy.y)] = { x: enemy.x, y: enemy.y, cost: 0 };
    var bestTile = { x: enemy.x, y: enemy.y }, bestScore = -1e9;
    Object.keys(reach).forEach(function (k) {
      var t = reach[k];
      var d = M.manhattan(t.x, t.y, target.x, target.y);
      var score = -d * 10;
      if (canHitFrom(state, enemy, t.x, t.y, target)) score += 100;
      if (S.terrainAt(state, t.x, t.y) === 'forest') score += 4;
      if (S.terrainAt(state, t.x, t.y) === 'high') score += 3;
      if (score > bestScore) { bestScore = score; bestTile = t; }
    });
    if (bestTile.x !== enemy.x || bestTile.y !== enemy.y) {
      events.push({ type: 'move', x: bestTile.x, y: bestTile.y, unitId: enemy.id, fromX: enemy.x, fromY: enemy.y });
      enemy.x = bestTile.x; enemy.y = bestTile.y;
    }

    // Strike the best target now in range: a kill first, then lowest HP.
    var inRange = targetsOf(state).filter(function (t) {
      return canHitFrom(state, enemy, enemy.x, enemy.y, t);
    });
    if (inRange.length) {
      inRange.sort(function (a, b) {
        var ak = a.hp <= enemy.atk ? 0 : 1, bk = b.hp <= enemy.atk ? 0 : 1;
        return ak - bk || a.hp - b.hp;
      });
      var chosen = inRange[0];
      if (chosen.shrine) events.push(S.strikeShrine(state, enemy));
      else events.push(S.strike(state, enemy, chosen.unit));
      // The Ashlord's blows splash embers onto neighbouring heroes.
      if (enemy.kind === 'ashlord' && !chosen.shrine) {
        S.living(state, 'hero').forEach(function (h) {
          if (h.id !== chosen.unit.id && M.manhattan(h.x, h.y, chosen.x, chosen.y) === 1) {
            events.push(S.strike(state, enemy, h, 3));
          }
        });
      }
    }
    return events;
  }

  function enemyPhase(state) {
    var events = [];
    S.living(state, 'enemy').forEach(function (e) {
      if (state.phase === 'lost') return;
      events = events.concat(executeEnemy(state, e));
      if (S.checkEnd(state) === 'lost') return;
    });
    return events;
  }

  // ---- hero auto-player: used only by the balance simulation ----
  function autoHero(state, hero) {
    var events = [];
    if (hero.dead) return events;
    var enemies = S.living(state, 'enemy');
    if (!enemies.length) return events;

    if (hero.kind === 'cleric' && C.abilityReady(hero)) {
      var wounded = S.living(state, 'hero').filter(function (h) {
        var desperate = h.id === hero.id && h.hp <= h.maxHp * 0.35;
        return (h.id !== hero.id || desperate) &&
          h.hp <= h.maxHp - 8 && M.manhattan(hero.x, hero.y, h.x, h.y) <= 2;
      }).sort(function (a, b) { return a.hp - b.hp; })[0];
      if (wounded) return C.heroAbility(state, hero, { x: wounded.x, y: wounded.y });
    }
    if (hero.kind === 'pyro' && C.abilityReady(hero)) {
      var bestTile = null, bestCount = 1;
      for (var y = 0; y < M.H; y++) for (var x = 0; x < M.W; x++) {
        if (M.manhattan(hero.x, hero.y, x, y) > 3) continue;
        var count = C.blastTiles(x, y).filter(function (t) {
          var u = S.unitAt(state, t.x, t.y);
          return u && u.side === 'enemy';
        }).length;
        if (count > bestCount) { bestCount = count; bestTile = { x: x, y: y }; }
      }
      if (bestTile) return C.heroAbility(state, hero, bestTile);
    }
    if (hero.kind === 'knight' && C.abilityReady(hero)) {
      var adjacent = enemies.filter(function (e) {
        return M.manhattan(hero.x, hero.y, e.x, e.y) === 1;
      }).length;
      if (adjacent >= 2) return C.heroAbility(state, hero, null);
    }
    if (hero.kind === 'archer' && C.abilityReady(hero)) {
      var inVolley = enemies.filter(function (e) {
        var d = M.manhattan(hero.x, hero.y, e.x, e.y);
        return d >= 2 && d <= 3;
      }).length;
      if (inVolley >= 2) return C.heroAbility(state, hero, null);
    }

    // Move into range of the weakest reachable enemy, then attack.
    var reach = S.reachable(state, hero);
    reach[M.key(hero.x, hero.y)] = { x: hero.x, y: hero.y, cost: 0 };
    var best = null, bestScore = -1e9;
    Object.keys(reach).forEach(function (k) {
      var t = reach[k];
      enemies.forEach(function (e) {
        var d = M.manhattan(t.x, t.y, e.x, e.y);
        var r = S.rangeOf(state, hero);
        var score = -d * 6 - e.hp * 0.2;
        if (d >= r.min && d <= r.max) score += 120;
        if (S.terrainAt(state, t.x, t.y) === 'forest') score += 5;
        if (S.terrainAt(state, t.x, t.y) === 'high') score += 6;
        // Stay between the wraiths and the shrine.
        score -= Math.abs(t.x - 4) * 1.5;
        if (score > bestScore) { bestScore = score; best = { tile: t, enemy: e }; }
      });
    });
    if (best) {
      hero.x = best.tile.x; hero.y = best.tile.y; hero.moved = true;
      var target = S.living(state, 'enemy').filter(function (e) {
        return C.inRange(state, hero, e.x, e.y);
      }).sort(function (a, b) { return a.hp - b.hp; })[0];
      if (target) events = events.concat(C.heroAttack(state, hero, target));
    }
    hero.acted = true;
    return events;
  }

  // Full headless game. mode 'auto' plays to win, 'passive' never acts,
  // proving both endings are reachable and every game terminates.
  function runSim(seed, mode) {
    var state = S.createGame(seed);
    var guard = 0;
    while (state.phase !== 'won' && state.phase !== 'lost' && guard++ < 80) {
      if (mode === 'auto') {
        S.living(state, 'hero').forEach(function (h) { autoHero(state, h); });
      }
      var end = S.checkEnd(state);
      if (end === 'won' || end === 'lost') break;
      if (end === 'wave-clear') {
        S.spawnWave(state, state.wave + 1);
        S.startPlayerTurn(state);
        continue;
      }
      enemyPhase(state);
      end = S.checkEnd(state);
      if (end === 'won' || end === 'lost') break;
      if (end === 'wave-clear') S.spawnWave(state, state.wave + 1);
      S.startPlayerTurn(state);
    }
    return {
      result: state.phase, rounds: state.round, wave: state.wave,
      heroesStanding: S.living(state, 'hero').length,
      shrineHp: state.shrine.hp, kills: state.stats.kills
    };
  }

  EF.ai = {
    intentOf: intentOf, executeEnemy: executeEnemy,
    enemyPhase: enemyPhase, autoHero: autoHero, runSim: runSim
  };
})();
