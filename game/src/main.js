// Boot and turn flow: player phase, animated wraith phase, wave banners,
// floating damage numbers and particles driven by rule events.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var M = EF.maps, S = EF.state, C = EF.combat;

  var params = new URLSearchParams(window.location.search);
  var seed = params.get('seed') || 'EMBER-7';
  var shot = params.get('shot');

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var game = {
    state: null,
    enemyQueue: [],
    enemyTimer: 0,

    newGame: function (toTitle) {
      this.state = S.createGame(seed);
      this.enemyQueue = [];
      if (shot) {
        EF.shots.stage(this.state, shot);
      } else if (toTitle) {
        this.state.phase = 'title';
      } else {
        this.banner('WAVE 1', 'Ash-wraiths close on the Ember Shrine!');
      }
      return this.state;
    },

    start: function () {
      this.state.phase = 'player';
      this.banner('WAVE 1', 'Ash-wraiths close on the Ember Shrine!');
      EF.audio.play(this.state, 'wave');
      var first = S.living(this.state, 'hero')[0];
      if (first) this.select(first);
    },

    banner: function (text, sub) {
      this.state.banner = { text: text, sub: sub || '', age: 0 };
    },

    select: function (unit) {
      this.state.selectedId = unit.id;
      this.state.mode = 'move';
      this.state.cursor = { x: unit.x, y: unit.y };
      EF.audio.play(this.state, 'select');
    },

    cycleHero: function () {
      var heroes = S.living(this.state, 'hero');
      if (!heroes.length) return;
      var idx = heroes.findIndex(function (h) { return h.id === this.state.selectedId; }.bind(this));
      for (var step = 1; step <= heroes.length; step++) {
        var next = heroes[(idx + step) % heroes.length];
        if (!next.acted) { this.select(next); return; }
      }
      this.select(heroes[(idx + 1) % heroes.length]);
    },

    applyEvents: function (events) {
      var state = this.state;
      events.forEach(function (ev) {
        if (ev.type === 'hit' || ev.type === 'death') {
          state.floaters.push({
            x: ev.x, y: ev.y, text: ev.text, age: 0,
            color: ev.crit ? '#ffe93c' : '#ff8a5c', big: !!ev.crit || ev.amount >= 11
          });
          this.burst(ev.x, ev.y, ev.type === 'death' ? 26 : 12,
            ['#ff5a3c', '#ffb02e', '#e06bff']);
          state.shake = Math.max(state.shake, ev.crit ? 9 : 5);
          EF.audio.play(state, ev.type === 'death' ? 'death' : ev.crit ? 'crit' : 'hit');
        } else if (ev.type === 'miss') {
          state.floaters.push({ x: ev.x, y: ev.y, text: 'MISS', age: 0, color: '#cfe6ff', big: false });
          EF.audio.play(state, 'miss');
        } else if (ev.type === 'heal') {
          state.floaters.push({ x: ev.x, y: ev.y, text: ev.text, age: 0, color: '#39e6a3', big: true });
          this.burst(ev.x, ev.y, 16, ['#39e6a3', '#fff3b0']);
          EF.audio.play(state, 'heal');
        } else if (ev.type === 'stun') {
          state.floaters.push({ x: ev.x, y: ev.y, text: 'STUNNED', age: 0, color: '#ffe9a8', big: false });
        } else if (ev.type === 'blast') {
          this.burst(ev.x, ev.y, 64, ['#ff5a3c', '#ffb02e', '#fff3b0', '#8f6bff']);
          state.rings.push({ x: ev.x, y: ev.y, age: 0 });
          state.shake = Math.max(state.shake, 12);
          EF.audio.play(state, 'blast');
        } else if (ev.type === 'move') {
          EF.audio.play(state, 'move');
        }
      }.bind(this));
    },

    burst: function (x, y, count, colors) {
      for (var i = 0; i < count; i++) {
        var angle = Math.random() * Math.PI * 2;
        var speed = 0.6 + Math.random() * 1.8;
        this.state.particles.push({
          x: x, y: y,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.6,
          age: 0, life: 0.55 + Math.random() * 0.5,
          r: 2.5 + Math.random() * 5.5,
          color: colors[i % colors.length]
        });
      }
    },

    afterHeroAction: function () {
      var state = this.state;
      var end = S.checkEnd(state);
      if (end === 'won') { EF.audio.play(state, 'win'); return; }
      if (end === 'wave-clear') { this.nextWave(); return; }
      var heroes = S.living(state, 'hero');
      if (heroes.every(function (h) { return h.acted; })) {
        S.log(state, 'All heroes have acted — the wraiths move.');
        this.endTurn();
      } else {
        var sel = S.byId(state, state.selectedId);
        if (sel && sel.acted) this.cycleHero();
      }
    },

    nextWave: function () {
      var state = this.state;
      S.spawnWave(state, state.wave + 1);
      if (state.wave === 3) {
        this.banner('THE ASHLORD RISES', 'Final wave — hold the shrine!');
      } else {
        this.banner('WAVE ' + state.wave, 'More ash-wraiths surge from the dark!');
      }
      S.log(state, 'Wave ' + state.wave + ' arrives!');
      EF.audio.play(state, 'wave');
      S.startPlayerTurn(state);
      var first = S.living(state, 'hero')[0];
      if (first) this.select(first);
    },

    clickTile: function (x, y) {
      var state = this.state;
      if (state.phase !== 'player') return;
      state.cursor = { x: x, y: y };
      var clicked = S.unitAt(state, x, y);
      var sel = state.selectedId ? S.byId(state, state.selectedId) : null;

      if (sel && state.mode === 'ability' && sel.ability && sel.ability.targeted) {
        var tiles = C.abilityTiles(state, sel);
        if (tiles[M.key(x, y)]) {
          state.mode = 'move';
          this.applyEvents(C.heroAbility(state, sel, { x: x, y: y }));
          this.afterHeroAction();
          return;
        }
      }
      if (clicked && clicked.side === 'hero') { this.select(clicked); return; }
      if (!sel || sel.dead) return;

      if (clicked && clicked.side === 'enemy' && !sel.acted &&
          C.inRange(state, sel, clicked.x, clicked.y)) {
        this.applyEvents(C.heroAttack(state, sel, clicked));
        this.afterHeroAction();
        return;
      }
      if (!sel.moved && !clicked) {
        var reach = S.reachable(state, sel);
        if (reach[M.key(x, y)]) {
          sel.x = x; sel.y = y; sel.moved = true;
          EF.audio.play(state, 'move');
          S.log(state, sel.name + ' moves to ' +
            M.TERRAIN[S.terrainAt(state, x, y)].name + '.');
          return;
        }
      }
      if (clicked && clicked.side === 'enemy') {
        S.log(state, sel.name + ' cannot reach ' + clicked.name + ' from here.');
      }
    },

    pressButton: function (id) {
      var state = this.state;
      if (id === 'mute') { state.muted = !state.muted; return; }
      if (id === 'restart') {
        var muted = state.muted;
        this.newGame(false);
        this.state.muted = muted;
        var first = S.living(this.state, 'hero')[0];
        if (first) this.select(first);
        return;
      }
      if (state.phase !== 'player') return;
      var sel = state.selectedId ? S.byId(state, state.selectedId) : null;
      if (id === 'endturn') this.endTurn();
      else if (id === 'wait' && sel && !sel.acted) {
        sel.acted = true; sel.moved = true;
        S.log(state, sel.name + ' holds position.');
        this.afterHeroAction();
      } else if (id === 'ability' && sel && C.abilityReady(sel)) {
        if (sel.ability.targeted) {
          state.mode = state.mode === 'ability' ? 'move' : 'ability';
          EF.audio.play(state, 'select');
        } else {
          this.applyEvents(C.heroAbility(state, sel, null));
          this.afterHeroAction();
        }
      }
    },

    endTurn: function () {
      var state = this.state;
      if (state.phase !== 'player') return;
      state.phase = 'enemy';
      state.selectedId = null;
      state.mode = 'move';
      this.enemyQueue = S.living(state, 'enemy').map(function (e) { return e.id; });
      this.enemyTimer = 0.45;
      S.log(state, 'The ash-wraiths move…');
    },

    stepEnemyPhase: function (dt) {
      var state = this.state;
      if (state.phase !== 'enemy') return;
      this.enemyTimer -= dt;
      if (this.enemyTimer > 0) return;
      this.enemyTimer = 0.62;
      while (this.enemyQueue.length) {
        var enemy = S.byId(state, this.enemyQueue.shift());
        if (enemy && !enemy.dead) {
          this.applyEvents(EF.ai.executeEnemy(state, enemy));
          break;
        }
      }
      var end = S.checkEnd(state);
      if (end === 'lost') { EF.audio.play(state, 'lose'); return; }
      if (!this.enemyQueue.length) {
        if (end === 'wave-clear') { this.nextWave(); return; }
        S.startPlayerTurn(state);
        var first = S.living(state, 'hero').filter(function (h) { return !h.acted; })[0];
        if (first) this.select(first);
      }
    },

    update: function (dt) {
      var state = this.state;
      if (state.shot) return; // frozen staged moment for screenshots
      state.floaters.forEach(function (f) { f.age += dt; });
      state.floaters = state.floaters.filter(function (f) { return f.age < 1.25; });
      state.particles.forEach(function (p) {
        p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.2 * dt;
      });
      state.particles = state.particles.filter(function (p) { return p.age < p.life; });
      state.rings.forEach(function (r) { r.age += dt; });
      state.rings = state.rings.filter(function (r) { return r.age < 0.8; });
      state.units.forEach(function (u) { u.flash = Math.max(0, u.flash - dt * 3); });
      state.shake = Math.max(0, state.shake - dt * 26);
      if (state.banner) {
        state.banner.age += dt;
        if (state.banner.age > 2.1) state.banner = null;
      }
      this.stepEnemyPhase(dt);
    }
  };

  game.newGame(true);
  EF.input.attach(canvas, game);
  EF.game = game;

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    var t = game.state.shot ? 1.25 : now / 1000;
    EF.render.draw(ctx, game.state, t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
