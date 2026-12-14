// Rendering: one 1280x800 canvas. Huge title, readable grid, HP bars on
// every unit, range overlays that never hide the board, and a side panel
// with the selected hero, damage forecast, roster and battle log.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var M = EF.maps, S = EF.state, C = EF.combat, A = EF.art;

  var VIEW_W = 1280, VIEW_H = 800;
  var BOARD = { x: 26, y: 128, t: 78 };
  var PANEL = { x: 822, w: 432 };
  var FONT = '"Arial Black", Arial, sans-serif';
  var BODY = 'Arial, sans-serif';

  function tileCentre(x, y) {
    return { x: BOARD.x + (x + 0.5) * BOARD.t, y: BOARD.y + (y + 0.5) * BOARD.t };
  }
  function tileAtPixel(px, py) {
    var x = Math.floor((px - BOARD.x) / BOARD.t);
    var y = Math.floor((py - BOARD.y) / BOARD.t);
    return M.inBounds(x, y) ? { x: x, y: y } : null;
  }

  function buttons(state) {
    var sel = state.selectedId ? S.byId(state, state.selectedId) : null;
    return [
      { id: 'ability', x: PANEL.x + 14, y: 448, w: 196, h: 44,
        label: sel && sel.ability ? sel.ability.name.toUpperCase() : 'ABILITY',
        enabled: !!(sel && C.abilityReady(sel) && state.phase === 'player') },
      { id: 'wait', x: PANEL.x + 222, y: 448, w: 196, h: 44, label: 'WAIT',
        enabled: !!(sel && !sel.acted && state.phase === 'player') },
      { id: 'endturn', x: PANEL.x + 14, y: 714, w: 404, h: 52, label: 'END TURN  (Space)',
        enabled: state.phase === 'player' },
      { id: 'mute', x: 1076, y: 99, w: 76, h: 26, label: state.muted ? 'MUTED' : 'SOUND', enabled: true },
      { id: 'restart', x: 1160, y: 99, w: 94, h: 26, label: 'RESTART', enabled: true }
    ];
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(ctx, str, x, y, size, color, align, font) {
    ctx.font = (font || FONT) === FONT ? size + 'px ' + FONT : 'bold ' + size + 'px ' + BODY;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function hpBar(ctx, cx, topY, w, hp, maxHp, showNumber) {
    var frac = Math.max(0, hp / maxHp);
    ctx.fillStyle = 'rgba(5,8,20,0.85)';
    rr(ctx, cx - w / 2 - 2, topY - 2, w + 4, 13, 4); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#39e6a3' : frac > 0.25 ? '#ffb02e' : '#ff3c5a';
    if (frac > 0) { rr(ctx, cx - w / 2, topY, w * frac, 9, 3); ctx.fill(); }
    if (showNumber) {
      ctx.font = 'bold 11px ' + BODY;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(hp + '/' + maxHp, cx, topY + 5);
    }
  }

  function drawTopBar(ctx, state, t) {
    var grad = ctx.createLinearGradient(0, 0, VIEW_W, 0);
    grad.addColorStop(0, '#160b2e');
    grad.addColorStop(0.55, '#3d1450');
    grad.addColorStop(1, '#7a1f2b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, 92);
    ctx.fillStyle = '#ffb02e';
    ctx.fillRect(0, 92, VIEW_W, 4);
    A.drawFlame(ctx, 44, 46, 24, t);
    ctx.save();
    ctx.shadowColor = 'rgba(255,90,40,0.9)';
    ctx.shadowBlur = 18;
    text(ctx, 'EMBERFALL TACTICS', 78, 38, 44, '#fff3b0');
    ctx.restore();
    text(ctx, 'Every wraith shows its target — 4 heroes · 3 waves · 1 shrine · permadeath', 80, 72, 16, '#ffd9a8', 'left', BODY);
    // wave + round + shrine
    text(ctx, 'WAVE ' + state.wave + '/3', 800, 32, 30, '#ffffff', 'center');
    for (var i = 0; i < 3; i++) {
      ctx.fillStyle = i < state.wave ? '#ff5a3c' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(762 + i * 38, 62, 11, 0, 7); ctx.fill();
      text(ctx, String(i + 1), 762 + i * 38, 63, 13, '#ffffff', 'center');
    }
    text(ctx, 'ROUND ' + state.round, 920, 32, 22, '#ffd9a8', 'center');
    text(ctx, state.phase === 'enemy' ? 'WRAITHS MOVE…' : state.phase === 'player' ? 'YOUR TURN' : '', 920, 62, 16,
      state.phase === 'enemy' ? '#e06bff' : '#39e6a3', 'center');
    A.drawFlame(ctx, 1006, 34, 15, t);
    text(ctx, 'SHRINE ' + state.shrine.hp + '/' + state.shrine.maxHp, 1026, 34, 19, '#ffb02e');
    hpBar(ctx, 1062, 56, 120, state.shrine.hp, state.shrine.maxHp, false);
  }

  function drawTurnOrder(ctx, state) {
    text(ctx, 'TURN ORDER', BOARD.x, 112, 15, '#9fd8ff');
    var order = S.living(state, 'hero').concat(
      state.units.filter(function (u) { return u.side === 'hero' && u.dead; }),
      S.living(state, 'enemy')
    );
    var x = BOARD.x + 118;
    order.forEach(function (u) {
      var active = state.selectedId === u.id;
      ctx.globalAlpha = u.dead ? 0.3 : (u.side === 'hero' && u.acted ? 0.45 : 1);
      ctx.fillStyle = u.side === 'hero' ? '#7a3c10' : '#3d1f6d';
      ctx.beginPath(); ctx.arc(x + 15, 112, 15, 0, 7); ctx.fill();
      ctx.strokeStyle = active ? '#ffffff' : u.color;
      ctx.lineWidth = active ? 4 : 2.5;
      ctx.beginPath(); ctx.arc(x + 15, 112, 15, 0, 7); ctx.stroke();
      text(ctx, u.name.charAt(0), x + 15, 113, 15, '#ffffff', 'center');
      if (u.dead) {
        ctx.strokeStyle = '#ff3c5a'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 5, 102); ctx.lineTo(x + 25, 122);
        ctx.moveTo(x + 25, 102); ctx.lineTo(x + 5, 122);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      x += 36;
    });
    text(ctx, 'seed ' + state.seed, 1064, 112, 14, '#7fa8c9', 'right', BODY);
  }

  function overlayTiles(ctx, tiles, fill, stroke, dot) {
    Object.keys(tiles).forEach(function (k) {
      var tile = tiles[k];
      var px = BOARD.x + tile.x * BOARD.t, py = BOARD.y + tile.y * BOARD.t;
      ctx.fillStyle = fill;
      ctx.fillRect(px + 2, py + 2, BOARD.t - 4, BOARD.t - 4);
      if (stroke) {
        ctx.strokeStyle = stroke; ctx.lineWidth = 3;
        ctx.strokeRect(px + 3, py + 3, BOARD.t - 6, BOARD.t - 6);
      }
      if (dot) {
        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(px + BOARD.t / 2, py + BOARD.t / 2, 7, 0, 7);
        ctx.fill();
      }
    });
  }

  function drawBoard(ctx, state, t) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    ctx.fillStyle = '#10304d';
    rr(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.t * M.W + 16, BOARD.t * M.H + 16, 14);
    ctx.fill();
    ctx.strokeStyle = '#2e6b8f'; ctx.lineWidth = 3;
    rr(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.t * M.W + 16, BOARD.t * M.H + 16, 14);
    ctx.stroke();

    for (var y = 0; y < M.H; y++) {
      for (var x = 0; x < M.W; x++) {
        A.drawTerrain(ctx, BOARD.x + x * BOARD.t, BOARD.y + y * BOARD.t,
          BOARD.t, state.map[y][x], x, y, t);
      }
    }
    // shrine HP pips over the shrine tile
    var sc = tileCentre(state.shrine.x, state.shrine.y);
    hpBar(ctx, sc.x, BOARD.y + state.shrine.y * BOARD.t + 4, 58, state.shrine.hp, state.shrine.maxHp, true);

    var sel = state.selectedId ? S.byId(state, state.selectedId) : null;
    if (sel && !sel.dead && state.phase === 'player') {
      if (!sel.moved && state.mode === 'move') {
        overlayTiles(ctx, S.reachable(state, sel), 'rgba(60,160,255,0.34)', 'rgba(140,210,255,0.9)', 'rgba(200,235,255,0.95)');
      }
      if (!sel.acted && state.mode !== 'ability') {
        overlayTiles(ctx, S.attackTiles(state, sel), 'rgba(255,60,80,0.16)', 'rgba(255,90,110,0.85)', null);
      }
      if (state.mode === 'ability' && sel.ability) {
        overlayTiles(ctx, C.abilityTiles(state, sel), 'rgba(255,150,40,0.13)', 'rgba(255,176,46,0.75)', null);
        if (sel.kind === 'pyro' && state.hover) {
          var blast = {};
          C.blastTiles(state.hover.x, state.hover.y).forEach(function (bt) {
            blast[M.key(bt.x, bt.y)] = bt;
          });
          overlayTiles(ctx, blast, 'rgba(255,70,30,0.45)', '#ff5a3c', null);
        }
      }
    }
    // hovering an enemy previews its threat range
    if (state.hover) {
      var hovered = S.unitAt(state, state.hover.x, state.hover.y);
      if (hovered && hovered.side === 'enemy' && (!sel || sel.id !== hovered.id)) {
        overlayTiles(ctx, S.attackTiles(state, hovered), 'rgba(190,90,255,0.20)', 'rgba(224,107,255,0.8)', null);
      }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.strokeRect(BOARD.x + state.hover.x * BOARD.t + 2, BOARD.y + state.hover.y * BOARD.t + 2, BOARD.t - 4, BOARD.t - 4);
    }
    // keyboard cursor
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    var cxp = BOARD.x + state.cursor.x * BOARD.t, cyp = BOARD.y + state.cursor.y * BOARD.t;
    [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].forEach(function (c) {
      ctx.beginPath();
      ctx.moveTo(cxp + c[0] * BOARD.t + c[2] * 14, cyp + c[1] * BOARD.t);
      ctx.lineTo(cxp + c[0] * BOARD.t, cyp + c[1] * BOARD.t);
      ctx.lineTo(cxp + c[0] * BOARD.t, cyp + c[1] * BOARD.t + c[3] * 14);
      ctx.stroke();
    });

    // units, back row first so fronts overlap naturally
    var sorted = state.units.slice().sort(function (a, b) { return a.y - b.y; });
    sorted.forEach(function (u) {
      if (u.dead && u.side === 'enemy') return;
      var c = tileCentre(u.x, u.y);
      if (sel && sel.id === u.id) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + BOARD.t * 0.34, BOARD.t * 0.4 + Math.sin(t * 5) * 2, BOARD.t * 0.15, 0, 0, 7);
        ctx.stroke();
      }
      A.drawUnit(ctx, c.x, c.y, BOARD.t, u, t);
      if (!u.dead) {
        var boss = u.kind === 'ashlord';
        hpBar(ctx, c.x, BOARD.y + u.y * BOARD.t + 3, boss ? 70 : 56, u.hp, u.maxHp, true);
        if (u.side === 'enemy') {
          var intent = EF.ai.intentOf(state, u);
          if (intent) {
            var label = u.stunned ? 'STUNNED' : '➤ ' + intent.label;
            ctx.font = 'bold 11px ' + BODY;
            var w = ctx.measureText(label).width + 12;
            var badgeX = u.x >= 8 ? c.x - 16 - w : c.x + 16;
            ctx.fillStyle = u.stunned ? '#8a6a3b' : 'rgba(61,20,80,0.92)';
            rr(ctx, badgeX, BOARD.y + u.y * BOARD.t + 18, w, 17, 8); ctx.fill();
            ctx.strokeStyle = '#e06bff'; ctx.lineWidth = 1.5;
            rr(ctx, badgeX, BOARD.y + u.y * BOARD.t + 18, w, 17, 8); ctx.stroke();
            text(ctx, label, badgeX + w / 2, BOARD.y + u.y * BOARD.t + 27, 11, '#ffd9ff', 'center', BODY);
          }
        } else if (u.acted) {
          text(ctx, '✓', c.x + 28, BOARD.y + u.y * BOARD.t + 24, 20, '#39e6a3', 'center');
        }
      }
    });

    // rings, particles, floating numbers
    state.rings.forEach(function (ring) {
      var c = tileCentre(ring.x, ring.y);
      ctx.strokeStyle = 'rgba(255,140,50,' + Math.max(0, 0.9 - ring.age) + ')';
      ctx.lineWidth = 8 - ring.age * 5;
      ctx.beginPath(); ctx.arc(c.x, c.y, 20 + ring.age * 190, 0, 7); ctx.stroke();
    });
    state.particles.forEach(function (p) {
      var c = tileCentre(p.x, p.y);
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(c.x, c.y, p.r, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    });
    state.floaters.forEach(function (f) {
      var c = tileCentre(f.x, f.y);
      var rise = f.age * 46;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, f.age - 0.75) * 2.4);
      ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6;
      text(ctx, f.text, c.x, c.y - 34 - rise, f.big ? 44 : 30, f.color, 'center');
      ctx.restore();
    });
    ctx.restore();
  }

  function panelBox(ctx, y, h, title) {
    ctx.fillStyle = 'rgba(24,46,78,0.96)';
    rr(ctx, PANEL.x, y, PANEL.w, h, 12); ctx.fill();
    ctx.strokeStyle = '#2e6b8f'; ctx.lineWidth = 2;
    rr(ctx, PANEL.x, y, PANEL.w, h, 12); ctx.stroke();
    if (title) text(ctx, title, PANEL.x + 16, y + 20, 15, '#9fd8ff');
  }

  function drawPanel(ctx, state, t) {
    var sel = state.selectedId ? S.byId(state, state.selectedId) : null;
    var hoverUnit = state.hover ? S.unitAt(state, state.hover.x, state.hover.y) : null;
    var focus = hoverUnit || sel;

    panelBox(ctx, 128, 196, focus ? null : 'SELECT A HERO');
    if (focus) {
      var c = { x: PANEL.x + 58, y: 196 };
      A.drawUnit(ctx, c.x, c.y, 92, focus, t);
      text(ctx, focus.name.toUpperCase(), PANEL.x + 118, 158, focus.kind === 'ashlord' ? 30 : 34,
        focus.side === 'hero' ? '#fff3b0' : '#e9ccff');
      text(ctx, focus.role + (focus.side === 'enemy' ? '  •  intent: ' +
        (EF.ai.intentOf(state, focus) || {}).label : ''), PANEL.x + 118, 188, 17, '#cfe6ff', 'left', BODY);
      hpBar(ctx, PANEL.x + 268, 204, 300, focus.hp, focus.maxHp, true);
      var r = S.rangeOf(state, focus);
      var stats = 'ATK ' + focus.atk + '    MOV ' + focus.move +
        '    RANGE ' + (r.min === r.max ? r.min : r.min + '-' + r.max);
      text(ctx, stats, PANEL.x + 118, 236, 20, '#ffffff');
      var terr = M.TERRAIN[S.terrainAt(state, focus.x, focus.y)];
      text(ctx, 'Standing on: ' + terr.name +
        (terr.cover ? '  (cover -20% to be hit)' : '') +
        (terr.high ? '  (+2 dmg, +1 range)' : ''), PANEL.x + 118, 262, 15, '#9fd8ff', 'left', BODY);
      if (focus.ability) {
        var ab = focus.ability;
        text(ctx, '★ ' + ab.name + (ab.cd > 0 ? '  — ready in ' + ab.cd : '  — READY'),
          PANEL.x + 118, 288, 18, ab.cd > 0 ? '#8fa8bf' : '#ffb02e');
        text(ctx, ab.desc, PANEL.x + 118, 310, 14, '#cfe6ff', 'left', BODY);
      } else if (focus.kind === 'ashlord') {
        text(ctx, '★ Ember Splash: blows wound neighbouring heroes', PANEL.x + 118, 288, 16, '#ff8fb3');
      }
    } else {
      text(ctx, 'Click a hero, or Tab to cycle.', PANEL.x + 16, 176, 18, '#ffffff', 'left', BODY);
      text(ctx, 'Blue tiles = move.  Red tiles = attack range.', PANEL.x + 16, 208, 16, '#cfe6ff', 'left', BODY);
      text(ctx, 'Hover a wraith to preview damage and its intent.', PANEL.x + 16, 238, 16, '#cfe6ff', 'left', BODY);
      text(ctx, 'Fallen heroes are out for the whole run.', PANEL.x + 16, 268, 16, '#ffb02e', 'left', BODY);
      text(ctx, 'If the shrine falls, all is ash.', PANEL.x + 16, 298, 16, '#ff8fb3', 'left', BODY);
    }

    // forecast / instructions
    panelBox(ctx, 332, 104, 'DAMAGE FORECAST');
    var forecast = null, forecastTitle = null;
    if (sel && hoverUnit && hoverUnit.side === 'enemy' && C.inRange(state, sel, hoverUnit.x, hoverUnit.y)) {
      forecast = S.forecast(state, sel, hoverUnit);
      forecastTitle = sel.name + '  →  ' + hoverUnit.name;
    } else if (sel && state.mode === 'ability' && sel.kind === 'pyro' && state.hover) {
      forecastTitle = 'Cinder Blast  →  3x3 tiles';
      forecast = { dmg: 12, hit: 100, crit: 0, notes: ['every wraith in the blast'], lethal: false };
    } else if (sel && state.mode === 'ability' && sel.kind === 'cleric' && hoverUnit && hoverUnit.side === 'hero') {
      forecastTitle = 'Mending Light  →  ' + hoverUnit.name;
      forecast = { dmg: -15, hit: 100, crit: 0, notes: ['heals'], lethal: false };
    }
    if (forecast) {
      text(ctx, forecastTitle, PANEL.x + 16, 372, 19, '#ffffff');
      var dmgLabel = forecast.dmg < 0 ? '+' + (-forecast.dmg) + ' HP' : forecast.dmg + ' DMG';
      text(ctx, dmgLabel, PANEL.x + 16, 406, 34, forecast.dmg < 0 ? '#39e6a3' : '#ff5a3c');
      text(ctx, forecast.hit + '% HIT', PANEL.x + 190, 406, 26, '#ffe9a8');
      if (forecast.crit) text(ctx, forecast.crit + '% CRIT', PANEL.x + 322, 406, 20, '#e06bff');
      if (forecast.lethal) text(ctx, 'LETHAL!', PANEL.x + 352, 372, 20, '#ff3c5a');
      if (forecast.notes.length) {
        text(ctx, forecast.notes.join('  •  '), PANEL.x + 16, 427, 13, '#9fd8ff', 'left', BODY);
      }
    } else {
      var hint = state.phase === 'enemy' ? 'The wraiths are moving…'
        : sel ? (state.mode === 'ability' ? 'Click a glowing tile to unleash ' + sel.ability.name + '.'
          : sel.acted ? sel.name + ' has acted. Pick another hero or end the turn.'
          : 'Move ' + sel.name + ' on blue, strike a wraith in red, or use the ability.')
        : 'Select a hero to see move + attack ranges.';
      text(ctx, hint, PANEL.x + 16, 380, 16, '#cfe6ff', 'left', BODY);
      text(ctx, 'Flank for +2 • High ground +2 • Ashwood hides you', PANEL.x + 16, 410, 15, '#ffb02e', 'left', BODY);
    }

    // buttons
    buttons(state).forEach(function (b) {
      if (b.id === 'mute' || b.id === 'restart') return;
      ctx.fillStyle = !b.enabled ? 'rgba(40,55,80,0.7)'
        : b.id === 'endturn' ? '#c33d1e' : b.id === 'ability' ? '#7a3c10' : '#1d4d6b';
      rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
      ctx.strokeStyle = b.enabled ? '#ffb02e' : '#43536b'; ctx.lineWidth = 2;
      rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
      text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.id === 'endturn' ? 24 : 17,
        b.enabled ? '#ffffff' : '#7fa8c9', 'center');
    });

    // roster
    panelBox(ctx, 504, 128, 'HEROES — permadeath: fallen stay fallen');
    state.units.filter(function (u) { return u.side === 'hero'; }).forEach(function (h, i) {
      var y = 552 + i * 21;
      ctx.globalAlpha = h.dead ? 0.4 : 1;
      ctx.fillStyle = h.color;
      ctx.beginPath(); ctx.arc(PANEL.x + 26, y, 8, 0, 7); ctx.fill();
      text(ctx, h.name + ' the ' + h.role, PANEL.x + 42, y, 15, '#ffffff', 'left', BODY);
      hpBar(ctx, PANEL.x + 268, y - 5, 110, h.hp, h.maxHp, false);
      text(ctx, h.dead ? 'FALLEN' : h.hp + '/' + h.maxHp + (h.ability.cd > 0 ? '  ★' + h.ability.cd : '  ★'),
        PANEL.x + 336, y, 14, h.dead ? '#ff3c5a' : '#cfe6ff', 'left', BODY);
      ctx.globalAlpha = 1;
    });

    // log
    panelBox(ctx, 640, 64, null);
    state.log.slice(-3).forEach(function (line, i) {
      text(ctx, line, PANEL.x + 14, 656 + i * 18, 13.5, i === 2 ? '#ffffff' : '#9fc3dd', 'left', BODY);
    });

    text(ctx, 'Ashwood = cover  •  Gold = high ground  •  Blue = water  •  Stone = wall',
      BOARD.x, 764, 14, '#9fd8ff', 'left', BODY);
    text(ctx, 'Arrows+Enter select • Q ability • W wait • Space end turn • M mute • R restart',
      BOARD.x, 786, 14, '#7fa8c9', 'left', BODY);
  }

  function drawBanner(ctx, state) {
    if (!state.banner) return;
    var b = state.banner;
    var alpha = Math.min(1, b.age * 4) * (b.age > 1.6 ? Math.max(0, 1 - (b.age - 1.6) * 2) : 1);
    if (state.shot) alpha = 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    var y = 146;
    var grad = ctx.createLinearGradient(0, y, 832, y);
    grad.addColorStop(0, 'rgba(22,11,46,0)');
    grad.addColorStop(0.2, 'rgba(61,20,80,0.94)');
    grad.addColorStop(0.8, 'rgba(122,31,43,0.94)');
    grad.addColorStop(1, 'rgba(22,11,46,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 832, 104);
    ctx.fillStyle = '#ffb02e';
    ctx.fillRect(0, y, 832, 4);
    ctx.fillRect(0, y + 100, 832, 4);
    ctx.shadowColor = 'rgba(255,90,40,0.95)'; ctx.shadowBlur = 22;
    text(ctx, b.text, 416, y + 38, b.text.length > 12 ? 44 : 56, '#fff3b0', 'center');
    ctx.shadowBlur = 0;
    if (b.sub) text(ctx, b.sub, 416, y + 80, 20, '#ffd9ff', 'center', BODY);
    ctx.restore();
  }

  function drawOverlay(ctx, state, t) {
    if (state.phase === 'title') {
      ctx.fillStyle = 'rgba(8,6,26,0.78)';
      ctx.fillRect(0, 96, VIEW_W, VIEW_H - 96);
      A.drawFlame(ctx, VIEW_W / 2, 210, 52, t);
      ctx.save();
      ctx.shadowColor = 'rgba(255,90,40,0.95)'; ctx.shadowBlur = 26;
      text(ctx, 'EMBERFALL', VIEW_W / 2, 330, 92, '#fff3b0', 'center');
      text(ctx, 'TACTICS', VIEW_W / 2, 418, 92, '#ffb02e', 'center');
      ctx.restore();
      text(ctx, 'Four heroes. One ember shrine. Three waves of ash-wraiths.', VIEW_W / 2, 478, 24, '#ffffff', 'center', BODY);
      text(ctx, 'Move on blue, strike in red, flank and hold the high ground.', VIEW_W / 2, 514, 20, '#cfe6ff', 'center', BODY);
      text(ctx, 'Fallen heroes never return. If the shrine falls, all is ash.', VIEW_W / 2, 546, 20, '#ff8fb3', 'center', BODY);
      ctx.fillStyle = '#c33d1e';
      rr(ctx, VIEW_W / 2 - 170, 592, 340, 62, 14); ctx.fill();
      ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 3;
      rr(ctx, VIEW_W / 2 - 170, 592, 340, 62, 14); ctx.stroke();
      text(ctx, '▶  DEFEND THE SHRINE', VIEW_W / 2, 624, 26, '#ffffff', 'center');
      text(ctx, 'Click or press Enter  •  seed ' + state.seed + '  (add ?seed=YOURS for a new map)', VIEW_W / 2, 692, 16, '#9fd8ff', 'center', BODY);
      return;
    }
    if (state.phase !== 'won' && state.phase !== 'lost') return;
    var won = state.phase === 'won';
    ctx.fillStyle = won ? 'rgba(10,22,44,0.58)' : 'rgba(26,6,20,0.72)';
    ctx.fillRect(0, 96, VIEW_W, VIEW_H - 96);
    var bx = 190, by = 168, bw = 900, bh = 470;
    ctx.fillStyle = 'rgba(13,20,44,0.97)';
    rr(ctx, bx, by, bw, bh, 22); ctx.fill();
    ctx.strokeStyle = won ? '#ffb02e' : '#e06bff'; ctx.lineWidth = 5;
    rr(ctx, bx, by, bw, bh, 22); ctx.stroke();
    A.drawFlame(ctx, bx + bw / 2, by + 78, 40, t, won ? null : 'violet');
    ctx.save();
    ctx.shadowColor = won ? 'rgba(255,150,40,0.95)' : 'rgba(190,90,255,0.95)';
    ctx.shadowBlur = 24;
    text(ctx, won ? 'THE SHRINE STANDS!' : 'ALL IS ASH', bx + bw / 2, by + 158, 64,
      won ? '#fff3b0' : '#e9ccff', 'center');
    ctx.restore();
    text(ctx, won ? 'The Ashlord is scattered and the ember burns on.'
      : (state.shrine.hp <= 0 ? 'The Ember Shrine has fallen to the wraiths.'
        : 'Every hero has fallen. The ember goes dark.'),
      bx + bw / 2, by + 204, 22, '#ffffff', 'center', BODY);
    var standing = S.living(state, 'hero');
    var rows = [
      ['Rounds fought', String(state.round)],
      ['Wraiths destroyed', String(state.stats.kills)],
      ['Damage dealt', String(state.stats.damage)],
      ['Shrine HP left', state.shrine.hp + '/' + state.shrine.maxHp],
      ['Heroes standing', standing.length + ' / 4']
    ];
    rows.forEach(function (row, i) {
      var y = by + 244 + i * 32;
      text(ctx, row[0], bx + 210, y, 20, '#9fd8ff', 'left', BODY);
      text(ctx, row[1], bx + bw - 210, y, 24, '#ffffff', 'right');
    });
    standing.forEach(function (h, i) {
      A.drawUnit(ctx, bx + bw / 2 + (i - (standing.length - 1) / 2) * 110, by + bh - 52, 70, h, t);
    });
    if (!standing.length) {
      text(ctx, 'No hero walks away from this one.', bx + bw / 2, by + bh - 58, 19, '#ff8fb3', 'center', BODY);
    }
    text(ctx, 'Press R or click RESTART to play again  •  seed ' + state.seed,
      bx + bw / 2, by + bh + 36, 17, '#cfe6ff', 'center', BODY);
  }

  function draw(ctx, state, t) {
    ctx.fillStyle = '#162a47';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // drifting embers behind everything
    for (var i = 0; i < 36; i++) {
      var ex = (i * 173 + t * (12 + i % 5 * 4)) % VIEW_W;
      var ey = VIEW_H - ((i * 97 + t * 26) % VIEW_H);
      ctx.fillStyle = i % 3 ? 'rgba(255,150,60,0.35)' : 'rgba(190,120,255,0.3)';
      ctx.beginPath(); ctx.arc(ex, ey, 2 + (i % 3), 0, 7); ctx.fill();
    }
    drawTopBar(ctx, state, t);
    drawTurnOrder(ctx, state);
    drawBoard(ctx, state, t);
    drawPanel(ctx, state, t);
    // small top-right buttons
    buttons(state).forEach(function (b) {
      if (b.id !== 'mute' && b.id !== 'restart') return;
      ctx.fillStyle = 'rgba(13,26,48,0.9)';
      rr(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill();
      ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 1.5;
      rr(ctx, b.x, b.y, b.w, b.h, 8); ctx.stroke();
      text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 12, '#ffffff', 'center');
    });
    drawBanner(ctx, state);
    drawOverlay(ctx, state, t);
  }

  EF.render = {
    VIEW_W: VIEW_W, VIEW_H: VIEW_H, BOARD: BOARD, PANEL: PANEL,
    tileCentre: tileCentre, tileAtPixel: tileAtPixel,
    buttons: buttons, draw: draw
  };
})();
