// Hand-drawn canvas art: saturated board, big silhouettes per class.
// Heroes burn ember-orange, wraiths glow violet, so sides read at a glance.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});

  function jitter(x, y, n) {
    var v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
    return v - Math.floor(v);
  }

  function drawFlame(ctx, cx, cy, s, t, hue) {
    var flick = 1 + Math.sin(t * 6 + cx) * 0.12;
    var layers = [
      ['#ff5a3c', 1], ['#ffb02e', 0.68], ['#fff3b0', 0.38]
    ];
    if (hue === 'violet') layers = [['#8f6bff', 1], ['#e06bff', 0.65], ['#ffffff', 0.35]];
    layers.forEach(function (layer) {
      var r = s * layer[1] * flick;
      ctx.fillStyle = layer[0];
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.5);
      ctx.bezierCurveTo(cx + r * 0.85, cy - r * 0.4, cx + r * 0.6, cy + r * 0.55, cx, cy + r * 0.7);
      ctx.bezierCurveTo(cx - r * 0.6, cy + r * 0.55, cx - r * 0.85, cy - r * 0.4, cx, cy - r * 1.5);
      ctx.fill();
    });
  }

  function drawTerrain(ctx, px, py, s, kind, gx, gy, t) {
    var checker = (gx + gy) % 2 === 0;
    ctx.fillStyle = checker ? '#1e607c' : '#1a5470';
    ctx.fillRect(px, py, s, s);
    // scattered ember flecks on every tile
    ctx.fillStyle = 'rgba(255,150,60,0.20)';
    for (var i = 0; i < 3; i++) {
      var fx = px + 8 + jitter(gx, gy, i) * (s - 16);
      var fy = py + 8 + jitter(gy, gx, i + 9) * (s - 16);
      ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, 7); ctx.fill();
    }
    if (kind === 'forest') {
      ctx.fillStyle = '#155048';
      ctx.fillRect(px + 3, py + 3, s - 6, s - 6);
      for (var n = 0; n < 3; n++) {
        var tx = px + s * (0.28 + 0.24 * n), ty = py + s * (n % 2 ? 0.62 : 0.42);
        var th = s * 0.52;
        ctx.fillStyle = '#5a3a22';
        ctx.fillRect(tx - 3, ty, 6, s * 0.2);
        ctx.fillStyle = n === 1 ? '#26b386' : '#1d8f6d';
        ctx.beginPath();
        ctx.moveTo(tx, ty - th);
        ctx.lineTo(tx + s * 0.17, ty + 2);
        ctx.lineTo(tx - s * 0.17, ty + 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,176,46,0.85)';
        ctx.beginPath(); ctx.arc(tx, ty - th + 4, 2.6, 0, 7); ctx.fill();
      }
    } else if (kind === 'high') {
      ctx.fillStyle = checker ? '#8a6a3b' : '#7d6034';
      ctx.fillRect(px + 3, py + 3, s - 6, s - 6);
      ctx.fillStyle = '#c9a45c';
      ctx.fillRect(px + 9, py + 9, s - 18, s - 18);
      ctx.strokeStyle = '#5e4720'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px + s * 0.3, py + s * 0.62);
      ctx.lineTo(px + s * 0.5, py + s * 0.38);
      ctx.lineTo(px + s * 0.7, py + s * 0.62);
      ctx.stroke();
    } else if (kind === 'water') {
      ctx.fillStyle = '#1273c4';
      ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
      ctx.strokeStyle = 'rgba(140,220,255,0.8)'; ctx.lineWidth = 3;
      for (var w = 0; w < 3; w++) {
        var wy = py + s * (0.28 + w * 0.24) + Math.sin(t * 2 + gx + w) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 8, wy);
        ctx.quadraticCurveTo(px + s * 0.35, wy - 6, px + s * 0.55, wy);
        ctx.quadraticCurveTo(px + s * 0.75, wy + 6, px + s - 8, wy);
        ctx.stroke();
      }
    } else if (kind === 'wall') {
      ctx.fillStyle = '#4a4f63';
      ctx.fillRect(px + 5, py + 8, s - 10, s - 16);
      ctx.fillStyle = '#62687f';
      ctx.fillRect(px + 5, py + 8, s - 10, 12);
      ctx.strokeStyle = '#2c2f3d'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px + s * 0.5, py + 8); ctx.lineTo(px + s * 0.5, py + s - 8);
      ctx.moveTo(px + 5, py + s * 0.52); ctx.lineTo(px + s - 5, py + s * 0.52);
      ctx.stroke();
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.arc(px + s * 0.72, py + s * 0.3, 3, 0, 7); ctx.fill();
    } else if (kind === 'shrine') {
      var glow = ctx.createRadialGradient(px + s / 2, py + s / 2, 4, px + s / 2, py + s / 2, s * 0.75);
      glow.addColorStop(0, 'rgba(255,170,50,0.95)');
      glow.addColorStop(1, 'rgba(255,90,40,0.05)');
      ctx.fillStyle = glow;
      ctx.fillRect(px - 8, py - 8, s + 16, s + 16);
      ctx.fillStyle = '#6b4a2a';
      ctx.fillRect(px + s * 0.2, py + s * 0.62, s * 0.6, s * 0.26);
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(px + s * 0.14, py + s * 0.56, s * 0.72, s * 0.1);
      ctx.fillStyle = '#3a2c4d';
      ctx.beginPath();
      ctx.moveTo(px + s * 0.5, py + s * 0.08);
      ctx.lineTo(px + s * 0.82, py + s * 0.34);
      ctx.lineTo(px + s * 0.18, py + s * 0.34);
      ctx.closePath(); ctx.fill();
      drawFlame(ctx, px + s / 2, py + s * 0.44, s * 0.27, t);
    }
    ctx.strokeStyle = 'rgba(150,230,255,0.30)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
  }

  function bodyBase(ctx, cx, cy, s, unit) {
    // ground shadow + coloured ring: side identity even at thumbnail size
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.34, s * 0.3, s * 0.11, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = unit.side === 'hero' ? '#ffb02e' : '#c99aff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.34, s * 0.32, s * 0.12, 0, 0, 7); ctx.stroke();
  }

  function face(ctx, cx, cy, s, skin) {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.14, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b2b';
    ctx.beginPath(); ctx.arc(cx - s * 0.05, cy - s * 0.01, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + s * 0.05, cy - s * 0.01, 2.2, 0, 7); ctx.fill();
  }

  function drawHero(ctx, cx, cy, s, unit, t) {
    var bob = Math.sin(t * 3 + unit.id * 1.7) * 2;
    cy += bob;
    bodyBase(ctx, cx, cy, s, unit);
    if (unit.kind === 'knight') {
      ctx.fillStyle = '#d7e3f4'; // steel armour
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.2, cy + s * 0.32);
      ctx.lineTo(cx - s * 0.16, cy - s * 0.08);
      ctx.lineTo(cx + s * 0.16, cy - s * 0.08);
      ctx.lineTo(cx + s * 0.2, cy + s * 0.32);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb02e'; // shield
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.34, cy - s * 0.12);
      ctx.lineTo(cx - s * 0.1, cy - s * 0.12);
      ctx.lineTo(cx - s * 0.12, cy + s * 0.2);
      ctx.lineTo(cx - s * 0.22, cy + s * 0.32);
      ctx.lineTo(cx - s * 0.32, cy + s * 0.2);
      ctx.closePath(); ctx.fill();
      drawFlame(ctx, cx - s * 0.22, cy + s * 0.02, s * 0.09, t);
      ctx.strokeStyle = '#f4f8ff'; ctx.lineWidth = 5; // sword
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.2, cy + s * 0.14);
      ctx.lineTo(cx + s * 0.38, cy - s * 0.24);
      ctx.stroke();
      face(ctx, cx, cy - s * 0.22, s, '#f2c79b');
      ctx.fillStyle = '#ff5a3c'; // plume
      ctx.beginPath();
      ctx.ellipse(cx, cy - s * 0.38, s * 0.07, s * 0.14, 0.3, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#9fb4cc';
      ctx.fillRect(cx - s * 0.15, cy - s * 0.34, s * 0.3, s * 0.09);
    } else if (unit.kind === 'archer') {
      ctx.fillStyle = '#147a5c'; // cloak
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.3);
      ctx.lineTo(cx + s * 0.24, cy + s * 0.34);
      ctx.lineTo(cx - s * 0.24, cy + s * 0.34);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; // bow
      ctx.beginPath();
      ctx.arc(cx + s * 0.26, cy, s * 0.26, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2;
      var bx = cx + s * 0.26 + Math.cos(1.25) * s * 0.26;
      var by = Math.sin(1.25) * s * 0.26;
      ctx.beginPath();
      ctx.moveTo(bx, cy - by); ctx.lineTo(bx, cy + by);
      ctx.stroke();
      drawFlame(ctx, cx + s * 0.4, cy - s * 0.05, s * 0.08, t);
      face(ctx, cx, cy - s * 0.2, s, '#e8b088');
      ctx.fillStyle = '#1f9d74'; // hood
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.24, s * 0.17, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(cx + s * 0.05, cy - s * 0.42);
      ctx.closePath(); ctx.fill();
    } else if (unit.kind === 'pyro') {
      ctx.fillStyle = '#8f1f3d'; // robe
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.18);
      ctx.lineTo(cx + s * 0.26, cy + s * 0.36);
      ctx.lineTo(cx - s * 0.26, cy + s * 0.36);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.05);
      ctx.lineTo(cx + s * 0.13, cy + s * 0.36);
      ctx.lineTo(cx - s * 0.13, cy + s * 0.36);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 5; // staff
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.28, cy + s * 0.34);
      ctx.lineTo(cx + s * 0.34, cy - s * 0.34);
      ctx.stroke();
      drawFlame(ctx, cx + s * 0.35, cy - s * 0.42, s * 0.14, t);
      face(ctx, cx, cy - s * 0.24, s, '#c98a5e');
      ctx.fillStyle = '#3a2c6d'; // tall hat
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.2, cy - s * 0.32);
      ctx.lineTo(cx + s * 0.06, cy - s * 0.62);
      ctx.lineTo(cx + s * 0.2, cy - s * 0.32);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb02e';
      ctx.fillRect(cx - s * 0.24, cy - s * 0.34, s * 0.48, s * 0.06);
    } else { // cleric
      ctx.fillStyle = '#f4ead2'; // white robe
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.16);
      ctx.lineTo(cx + s * 0.25, cy + s * 0.36);
      ctx.lineTo(cx - s * 0.25, cy + s * 0.36);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb02e';
      ctx.fillRect(cx - s * 0.045, cy - s * 0.02, s * 0.09, s * 0.3);
      ctx.fillRect(cx - s * 0.13, cy + s * 0.06, s * 0.26, s * 0.08);
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4; // halo
      ctx.beginPath();
      ctx.ellipse(cx, cy - s * 0.42, s * 0.16, s * 0.055, 0, 0, 7);
      ctx.stroke();
      face(ctx, cx, cy - s * 0.24, s, '#f2c79b');
      ctx.fillStyle = '#6b4a2a'; // hair
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.28, s * 0.15, Math.PI, 0);
      ctx.fill();
      drawFlame(ctx, cx - s * 0.3, cy - s * 0.1, s * 0.09, t);
    }
  }

  function drawEnemy(ctx, cx, cy, s, unit, t) {
    var bob = Math.sin(t * 2.4 + unit.id * 2.3) * 3;
    cy += bob;
    var big = unit.kind === 'ashlord' ? 1.35 : unit.kind === 'husk' ? 1.12 : 1;
    s = s * big;
    bodyBase(ctx, cx, cy, s / big, unit);
    if (unit.kind === 'wraith' || unit.kind === 'spitter') {
      ctx.fillStyle = unit.kind === 'wraith' ? 'rgba(143,107,255,0.92)' : 'rgba(224,107,255,0.92)';
      ctx.beginPath(); // ghost sheet with wavy hem
      ctx.arc(cx, cy - s * 0.08, s * 0.24, Math.PI, 0);
      ctx.lineTo(cx + s * 0.24, cy + s * 0.3);
      for (var i = 0; i < 4; i++) {
        var wx = cx + s * 0.24 - (i + 0.5) * s * 0.12;
        ctx.quadraticCurveTo(wx, cy + s * 0.16, wx - s * 0.06, cy + s * 0.3);
      }
      ctx.lineTo(cx - s * 0.24, cy - s * 0.08);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#14082b'; // hollow eyes + mouth
      ctx.beginPath(); ctx.ellipse(cx - s * 0.09, cy - s * 0.14, s * 0.045, s * 0.08, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + s * 0.09, cy - s * 0.14, s * 0.045, s * 0.08, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.02, s * 0.05, s * 0.07, 0, 0, 7); ctx.fill();
      if (unit.kind === 'spitter') {
        drawFlame(ctx, cx + s * 0.3, cy + s * 0.05, s * 0.11, t, 'violet');
        ctx.strokeStyle = '#e06bff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx, cy - s * 0.3, s * 0.1, 0, 7); ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(220,200,255,0.9)'; ctx.lineWidth = 4; // claws
        [-1, 1].forEach(function (side) {
          ctx.beginPath();
          ctx.moveTo(cx + side * s * 0.22, cy + s * 0.05);
          ctx.lineTo(cx + side * s * 0.36, cy + s * 0.18);
          ctx.stroke();
        });
      }
    } else {
      // husk brute and the Ashlord: horned ash golem
      ctx.fillStyle = unit.kind === 'ashlord' ? '#3d1450' : '#4a3566';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.26, cy + s * 0.36);
      ctx.lineTo(cx - s * 0.3, cy - s * 0.1);
      ctx.lineTo(cx - s * 0.14, cy - s * 0.3);
      ctx.lineTo(cx + s * 0.14, cy - s * 0.3);
      ctx.lineTo(cx + s * 0.3, cy - s * 0.1);
      ctx.lineTo(cx + s * 0.26, cy + s * 0.36);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = unit.kind === 'ashlord' ? '#ff3c78' : '#b78bff';
      ctx.lineWidth = 3; // glowing cracks
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.12, cy);
      ctx.lineTo(cx - s * 0.02, cy + s * 0.14);
      ctx.lineTo(cx + s * 0.1, cy + s * 0.08);
      ctx.moveTo(cx + s * 0.05, cy - s * 0.16);
      ctx.lineTo(cx, cy - s * 0.02);
      ctx.stroke();
      ctx.fillStyle = '#e8ddff'; // horns
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        ctx.moveTo(cx + side * s * 0.12, cy - s * 0.28);
        ctx.lineTo(cx + side * s * 0.34, cy - s * 0.48);
        ctx.lineTo(cx + side * s * 0.24, cy - s * 0.2);
        ctx.closePath(); ctx.fill();
      });
      ctx.fillStyle = unit.kind === 'ashlord' ? '#ff3c78' : '#e06bff'; // eyes
      ctx.beginPath(); ctx.arc(cx - s * 0.08, cy - s * 0.18, s * 0.04, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + s * 0.08, cy - s * 0.18, s * 0.04, 0, 7); ctx.fill();
      if (unit.kind === 'ashlord') {
        ctx.fillStyle = '#ffb02e'; // crown
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.16, cy - s * 0.34);
        ctx.lineTo(cx - s * 0.16, cy - s * 0.46);
        ctx.lineTo(cx - s * 0.06, cy - s * 0.38);
        ctx.lineTo(cx, cy - s * 0.5);
        ctx.lineTo(cx + s * 0.06, cy - s * 0.38);
        ctx.lineTo(cx + s * 0.16, cy - s * 0.46);
        ctx.lineTo(cx + s * 0.16, cy - s * 0.34);
        ctx.closePath(); ctx.fill();
        drawFlame(ctx, cx - s * 0.38, cy - s * 0.05, s * 0.13, t, 'violet');
        drawFlame(ctx, cx + s * 0.38, cy - s * 0.05, s * 0.13, t, 'violet');
      }
    }
  }

  function drawUnit(ctx, cx, cy, s, unit, t) {
    ctx.save();
    if (unit.dead) ctx.globalAlpha = 0.25;
    if (unit.acted && unit.side === 'hero' && !unit.dead) ctx.globalAlpha = 0.55;
    if (unit.side === 'hero') drawHero(ctx, cx, cy, s, unit, t);
    else drawEnemy(ctx, cx, cy, s, unit, t);
    if (unit.flash > 0) {
      ctx.globalAlpha = Math.min(0.75, unit.flash);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx, cy, s * 0.34, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  EF.art = { drawTerrain: drawTerrain, drawUnit: drawUnit, drawFlame: drawFlame };
})();
