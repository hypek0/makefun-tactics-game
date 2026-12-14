// The cast: four ember heroes with combining abilities, and the ash-wraith
// waves that hunt them and the shrine. Silhouettes differ at a glance.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});

  var HEROES = [
    {
      kind: 'knight', name: 'Bram', role: 'Knight', hp: 38, move: 4,
      atk: 10, rngMin: 1, rngMax: 1, color: '#ffb02e',
      ability: { name: 'Shield Slam', cdMax: 3, targeted: false,
        desc: '8 dmg + stun to every adjacent wraith' }
    },
    {
      kind: 'archer', name: 'Sera', role: 'Archer', hp: 24, move: 4,
      atk: 9, rngMin: 2, rngMax: 3, color: '#39e6a3',
      ability: { name: 'Ember Volley', cdMax: 3, targeted: false,
        desc: '7 dmg to every wraith at range 2-3' }
    },
    {
      kind: 'pyro', name: 'Pyra', role: 'Pyromancer', hp: 22, move: 3,
      atk: 10, rngMin: 1, rngMax: 2, color: '#ff5a3c',
      ability: { name: 'Cinder Blast', cdMax: 3, targeted: true,
        desc: '12 dmg in a 3x3 blast, range 3' }
    },
    {
      kind: 'cleric', name: 'Mira', role: 'Cleric', hp: 26, move: 4,
      atk: 7, rngMin: 1, rngMax: 1, color: '#ffe9a8',
      ability: { name: 'Mending Light', cdMax: 2, targeted: true,
        desc: 'Heal an ally in range 2 for 15' }
    }
  ];

  var ENEMIES = {
    wraith:  { kind: 'wraith',  name: 'Ash Wraith', role: 'Wraith',  hp: 15, move: 4, atk: 5,  rngMin: 1, rngMax: 1, color: '#b78bff' },
    husk:    { kind: 'husk',    name: 'Cinder Husk', role: 'Brute',  hp: 28, move: 3, atk: 8,  rngMin: 1, rngMax: 1, color: '#8f6bff' },
    spitter: { kind: 'spitter', name: 'Gloam Spitter', role: 'Spitter', hp: 13, move: 3, atk: 6, rngMin: 2, rngMax: 2, color: '#e06bff' },
    ashlord: { kind: 'ashlord', name: 'THE ASHLORD', role: 'Boss',   hp: 62, move: 3, atk: 10, rngMin: 1, rngMax: 2, color: '#ff3c78' }
  };

  // Three escalating waves; the last one brings the boss.
  var WAVES = [
    ['wraith', 'wraith', 'wraith', 'spitter'],
    ['wraith', 'wraith', 'husk', 'spitter', 'wraith'],
    ['ashlord', 'wraith', 'husk', 'spitter']
  ];

  var nextId = 1;
  function makeUnit(tpl, side, x, y) {
    return {
      id: nextId++, kind: tpl.kind, name: tpl.name, role: tpl.role,
      side: side, x: x, y: y, hp: tpl.hp, maxHp: tpl.hp,
      move: tpl.move, atk: tpl.atk, rngMin: tpl.rngMin, rngMax: tpl.rngMax,
      color: tpl.color,
      ability: tpl.ability ? {
        name: tpl.ability.name, cdMax: tpl.ability.cdMax, cd: 0,
        targeted: tpl.ability.targeted, desc: tpl.ability.desc
      } : null,
      moved: false, acted: false, dead: false, stunned: false, flash: 0
    };
  }

  EF.units = { HEROES: HEROES, ENEMIES: ENEMIES, WAVES: WAVES, makeUnit: makeUnit };
})();
