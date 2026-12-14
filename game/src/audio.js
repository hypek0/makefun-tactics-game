// Tiny WebAudio synth: every sound is an oscillator, no audio files.
// Browsers unlock audio on the first click or key press.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var ctx = null;

  function ensure() {
    if (!ctx && window.AudioContext) {
      try { ctx = new window.AudioContext(); } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    var ac = ensure();
    if (!ac) return;
    var osc = ac.createOscillator(), gain = ac.createGain();
    var t = ac.currentTime;
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain); gain.connect(ac.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  var SOUNDS = {
    select: function () { tone(660, 0.07, 'triangle', 0.05); },
    move:   function () { tone(330, 0.12, 'triangle', 0.05, 440); },
    hit:    function () { tone(180, 0.16, 'sawtooth', 0.08, 70); },
    crit:   function () { tone(920, 0.22, 'sawtooth', 0.09, 240); },
    miss:   function () { tone(520, 0.14, 'sine', 0.05, 300); },
    heal:   function () { tone(523, 0.18, 'sine', 0.06); setTimeout(function () { tone(784, 0.22, 'sine', 0.06); }, 90); },
    blast:  function () { tone(120, 0.4, 'sawtooth', 0.11, 40); tone(60, 0.45, 'square', 0.08, 30); },
    death:  function () { tone(400, 0.35, 'triangle', 0.07, 60); },
    wave:   function () { tone(196, 0.3, 'sawtooth', 0.07); setTimeout(function () { tone(147, 0.4, 'sawtooth', 0.07); }, 160); },
    win:    function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.3, 'triangle', 0.07); }, i * 140); }); },
    lose:   function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.35, 'triangle', 0.07); }, i * 170); }); }
  };

  function play(state, name) {
    if (state && state.muted) return;
    if (SOUNDS[name]) SOUNDS[name]();
  }

  EF.audio = { play: play, unlock: ensure };
})();
