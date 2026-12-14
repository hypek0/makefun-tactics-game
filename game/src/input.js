// Mouse and keyboard: click to select, move and strike; arrows + Enter
// mirror the mouse, Space ends the turn, Q fires the ability.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var M = EF.maps, S = EF.state;

  function canvasPos(canvas, event) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (EF.render.VIEW_W / rect.width),
      y: (event.clientY - rect.top) * (EF.render.VIEW_H / rect.height)
    };
  }

  function attach(canvas, game) {
    canvas.addEventListener('mousemove', function (event) {
      var pos = canvasPos(canvas, event);
      var tile = EF.render.tileAtPixel(pos.x, pos.y);
      game.state.hover = tile;
      if (tile) game.state.cursor = tile;
    });
    canvas.addEventListener('mouseleave', function () { game.state.hover = null; });
    canvas.addEventListener('click', function (event) {
      EF.audio.unlock();
      var pos = canvasPos(canvas, event);
      var hit = EF.render.buttons(game.state).filter(function (b) {
        return pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h;
      })[0];
      if (hit) { game.pressButton(hit.id); return; }
      if (game.state.phase === 'title') { game.start(); return; }
      var tile = EF.render.tileAtPixel(pos.x, pos.y);
      if (tile) game.clickTile(tile.x, tile.y);
    });

    window.addEventListener('keydown', function (event) {
      EF.audio.unlock();
      var state = game.state;
      var key = event.key;
      if (key === ' ' || key === 'Tab') event.preventDefault();
      if (state.phase === 'title') {
        if (key === 'Enter' || key === ' ') game.start();
        return;
      }
      if (key === 'ArrowLeft') state.cursor.x = Math.max(0, state.cursor.x - 1);
      else if (key === 'ArrowRight') state.cursor.x = Math.min(M.W - 1, state.cursor.x + 1);
      else if (key === 'ArrowUp') state.cursor.y = Math.max(0, state.cursor.y - 1);
      else if (key === 'ArrowDown') state.cursor.y = Math.min(M.H - 1, state.cursor.y + 1);
      else if (key === 'Enter') game.clickTile(state.cursor.x, state.cursor.y);
      else if (key === 'Escape') { state.mode = 'move'; state.selectedId = null; }
      else if (key === ' ') game.endTurn();
      else if (key === 'Tab') game.cycleHero();
      else if (key === 'q' || key === 'Q') game.pressButton('ability');
      else if (key === 'w' || key === 'W') game.pressButton('wait');
      else if (key === 'm' || key === 'M') game.pressButton('mute');
      else if (key === 'r' || key === 'R') game.pressButton('restart');
      else return;
      state.hover = { x: state.cursor.x, y: state.cursor.y };
      // keep the selected hero visible when inspecting with the cursor
      var under = S.unitAt(state, state.cursor.x, state.cursor.y);
      if (under && under.side === 'hero' && key.indexOf('Arrow') === 0) {
        state.selectedId = under.id;
      }
    });
  }

  EF.input = { attach: attach };
})();
