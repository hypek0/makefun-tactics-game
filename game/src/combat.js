// Hero actions: basic attacks and the four signature abilities.
// Each returns events for the renderer; cooldowns tick on player turns.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var M = EF.maps, S = EF.state;

  function inRange(state, attacker, x, y) {
    var r = S.rangeOf(state, attacker);
    var d = M.manhattan(attacker.x, attacker.y, x, y);
    return d >= r.min && d <= r.max;
  }

  function heroAttack(state, hero, target) {
    hero.acted = true;
    return [S.strike(state, hero, target)];
  }

  function abilityReady(hero) {
    return hero.ability && hero.ability.cd === 0 && !hero.acted && !hero.dead;
  }

  // Tiles an ability can be aimed at (for targeted abilities), or the
  // tiles it will affect (for instant ones) — used for the preview glow.
  function abilityTiles(state, hero) {
    var tiles = {};
    if (!hero.ability) return tiles;
    var x, y, d;
    if (hero.kind === 'knight') {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dir) {
        x = hero.x + dir[0]; y = hero.y + dir[1];
        if (M.inBounds(x, y)) tiles[M.key(x, y)] = { x: x, y: y };
      });
    } else if (hero.kind === 'archer') {
      for (y = 0; y < M.H; y++) for (x = 0; x < M.W; x++) {
        d = M.manhattan(hero.x, hero.y, x, y);
        if (d >= 2 && d <= 3) tiles[M.key(x, y)] = { x: x, y: y };
      }
    } else if (hero.kind === 'pyro') {
      for (y = 0; y < M.H; y++) for (x = 0; x < M.W; x++) {
        if (M.manhattan(hero.x, hero.y, x, y) <= 3) tiles[M.key(x, y)] = { x: x, y: y };
      }
    } else if (hero.kind === 'cleric') {
      S.living(state, 'hero').forEach(function (ally) {
        if (M.manhattan(hero.x, hero.y, ally.x, ally.y) <= 2) {
          tiles[M.key(ally.x, ally.y)] = { x: ally.x, y: ally.y };
        }
      });
    }
    return tiles;
  }

  function blastTiles(cx, cy) {
    var tiles = [];
    for (var y = cy - 1; y <= cy + 1; y++) {
      for (var x = cx - 1; x <= cx + 1; x++) {
        if (M.inBounds(x, y)) tiles.push({ x: x, y: y });
      }
    }
    return tiles;
  }

  function heroAbility(state, hero, tile) {
    var events = [];
    if (!abilityReady(hero)) return events;
    hero.acted = true;
    hero.ability.cd = hero.ability.cdMax;
    S.log(state, hero.name + ' uses ' + hero.ability.name + '!');

    if (hero.kind === 'knight') {
      S.living(state, 'enemy').forEach(function (e) {
        if (M.manhattan(hero.x, hero.y, e.x, e.y) === 1) {
          e.stunned = true;
          events.push(S.strike(state, hero, e, 8));
          events.push({ type: 'stun', x: e.x, y: e.y, text: 'STUNNED', unitId: e.id });
        }
      });
    } else if (hero.kind === 'archer') {
      S.living(state, 'enemy').forEach(function (e) {
        var d = M.manhattan(hero.x, hero.y, e.x, e.y);
        if (d >= 2 && d <= 3) events.push(S.strike(state, hero, e, 7));
      });
    } else if (hero.kind === 'pyro' && tile) {
      events.push({ type: 'blast', x: tile.x, y: tile.y });
      blastTiles(tile.x, tile.y).forEach(function (t) {
        var e = S.unitAt(state, t.x, t.y);
        if (e && e.side === 'enemy') events.push(S.strike(state, hero, e, 12));
      });
    } else if (hero.kind === 'cleric' && tile) {
      var ally = S.unitAt(state, tile.x, tile.y);
      if (ally && ally.side === 'hero') events.push(S.healUnit(state, hero, ally, 15));
    }
    return events;
  }

  EF.combat = {
    inRange: inRange, heroAttack: heroAttack,
    abilityReady: abilityReady, abilityTiles: abilityTiles,
    blastTiles: blastTiles, heroAbility: heroAbility
  };
})();
