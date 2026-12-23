export interface Settings {
  quality: 'auto' | 0 | 1 | 2 | 3;
  fovFP: number; fovTP: number;
  mouseSens: number; stickSens: number; touchSens: number; invertY: boolean;
  volume: number; music: number; sfx: number; amb: number; voice: number;
  fuelRelaxed: boolean;
  showFps: boolean;
  radio: boolean;
}

const DEF: Settings = { quality: 'auto', fovFP: 75, fovTP: 65, mouseSens: 1, stickSens: 1, touchSens: 1, invertY: false, volume: 0.8, music: 0.5, sfx: 0.9, amb: 0.6, voice: 1, fuelRelaxed: false, showFps: false, radio: true };

export function loadSettings(): Settings {
  try { return { ...DEF, ...JSON.parse(localStorage.getItem('so-settings') || '{}') }; } catch { return { ...DEF }; }
}
export function saveSettings(s: Settings) { try { localStorage.setItem('so-settings', JSON.stringify(s)); } catch { /* */ } }
