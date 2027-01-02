// Impact feedback for players (input audit 2027-01-02): gamepad rumble (Gamepad API vibrationActuator / hapticActuators) and phone
// vibration (navigator.vibrate — Android Chrome; iOS Safari has no web vibration) on big bumps, slams, tables, chairs, cage hits and kick-outs.
import { rumble, source, feel } from './input.js';
import { touchCfg } from './touch.js';
const POWER = { bigslam: [1, 260], slam: [0.75, 180], table: [0.9, 240], glass: [0.8, 200], chair: [0.6, 140], cage: [0.5, 130], ladder: [0.5, 130], tube: [0.6, 150], hit: [0.28, 70], kickout: [0.45, 120], pyro: [0.35, 160], wire: [0.4, 110], tacks: [0.4, 110] };
let last = 0;
/** one engine event; who = the local player numbers (0/1) in the match */
export function feelEvent(e, who) { if (!who.length) return; let p = null;
  if (e.type === 'sfx') p = POWER[e.name]; else if (e.type === 'shake') p = [Math.min(1, (e.amt || 1) / 3), 160];
  if (!p) return; const now = performance.now(); if (now - last < 60 && p[0] < 0.7) return; last = now;
  const v = Math.min(1, p[0] * Math.min(1.2, e.v ?? 1));
  if (source.now === 'pad' && feel.rumble) rumble(v, p[1], who);
  else if (source.now === 'touch' && touchCfg.haptics && navigator.vibrate && v >= 0.45) try { navigator.vibrate(Math.round(p[1] * 0.35)); } catch (x) { } }
