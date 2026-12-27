import * as THREE from 'three';
import type { Game } from './game';
import type { Anim, CharacterModel } from './characters';
import type { NPC } from './npc';
import { RAPIER, groups, G_STATIC } from './physics';

export interface CutsceneActor {
  model: CharacterModel;
  setPose: (pos: THREE.Vector3, yaw: number) => void;
  getPos: () => THREE.Vector3;
}

export interface ActorCue {
  pos?: [number, number, number];
  walkTo?: [number, number, number];
  yaw?: number;
  anim?: Anim;
  lookYaw?: number;
  visible?: boolean;
}

export interface CutsceneShot {
  duration: number;
  camFrom: [number, number, number];
  camTo?: [number, number, number];
  lookFrom: [number, number, number];
  lookTo?: [number, number, number];
  fov?: number;
  fovTo?: number;
  /** Subtle cinema dutch-angle camera roll in radians (e.g. -0.05..0.05). */
  roll?: number;
  /** Optional widescreen movie title card shown over establishing crane shots. */
  titleCard?: { kicker?: string; title: string; sub?: string };
  /** Smoothly offset look target toward a moving actor. */
  followActor?: string;
  ease?: 'linear' | 'smooth' | 'out';
  handheld?: number;
  line?: { who: string; text: string; actor?: string };
  actors?: Record<string, ActorCue>;
  onStart?: () => void;
}

export interface CutsceneDef {
  id: string;
  shots: CutsceneShot[];
  actors: Record<string, CutsceneActor>;
  /** Final pose applied on both natural completion and skip so gameplay always resumes cleanly. */
  endRenzo?: { pos: [number, number, number]; yaw: number; camYaw?: number; camPitch?: number };
  onDone?: () => void;
}

export function actorFromNPC(n: NPC): CutsceneActor {
  return {
    model: n.model,
    setPose: (pos, yaw) => {
      n.pos.copy(pos);
      n.yaw = yaw;
      n.idleYaw = yaw;
      n.speed = 0;
      n.model.root.position.copy(pos);
      n.model.root.rotation.y = yaw;
    },
    getPos: () => n.pos.clone(),
  };
}

function easeVal(u: number, mode: CutsceneShot['ease'] = 'smooth'): number {
  const t = Math.max(0, Math.min(1, u));
  if (mode === 'linear') return t;
  if (mode === 'out') return 1 - (1 - t) * (1 - t);
  return t * t * (3 - 2 * t);
}

/**
 * In-engine cinematic cutscene director.
 * Drives widescreen letterbox bars, multi-camera shots/dollies, character blocking,
 * real-time audio lip-sync, and seamless handoff back into live gameplay.
 */
export class CutsceneDirector {
  private cur: CutsceneDef | null = null;
  private shotIdx = 0;
  private shotT = 0;
  private shotDur = 0;
  private totalT = 0;
  private activeSpeaker: string | null = null;
  private walkStarts = new Map<string, THREE.Vector3>();
  private barsEl = document.getElementById('cutscene-bars');
  private skipEl = document.getElementById('cutscene-skip');
  private cardEl: HTMLElement | null = null;
  private tmpCam = new THREE.Vector3();
  private tmpLook = new THREE.Vector3();
  private tmpPos = new THREE.Vector3();
  private tmpTo = new THREE.Vector3();
  private savedPlayerCollider = true;

  constructor(private g: Game) {
    if (!document.getElementById('cutscene-card')) {
      const c = document.createElement('div');
      c.id = 'cutscene-card';
      c.innerHTML = '<div class="cc-kicker"></div><div class="cc-title"></div><div class="cc-sub"></div>';
      document.body.appendChild(c);
      this.cardEl = c;
    } else {
      this.cardEl = document.getElementById('cutscene-card');
    }
    if (this.skipEl) {
      const doSkip = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.active) this.finish();
      };
      this.skipEl.addEventListener('pointerdown', doSkip);
      this.skipEl.addEventListener('click', doSkip);
    }
    window.addEventListener('keydown', (e) => {
      if (!this.active || this.totalT < 0.45) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.finish();
      }
    });
  }

  get active() { return this.cur !== null; }

  play(def: CutsceneDef) {
    for (const sh of def.shots) if (sh.line) this.g.voice.prefetch(sh.line.who, sh.line.text);
    if (this.cur) this.finish(true);
    this.cur = def;
    this.shotIdx = -1;
    this.shotT = 0;
    this.totalT = 0;
    this.activeSpeaker = null;
    // Disable gameplay input BEFORE unlocking pointer lock so pointerlockchange never triggers the Pause menu!
    document.body.classList.add('in-cutscene');
    this.barsEl?.classList.add('on');
    this.g.missions?.hideMarkers();
    this.g.input.enabled = false;
    this.g.input.clearPressed();
    this.g.input.unlock();
    this.g.hud.setPrompt('');
    this.g.hud.setCrosshair(false);
    this.g.hud.clearDialog();
    // Temporarily disable Renzo's capsule collider so he can walk smoothly to marks
    this.savedPlayerCollider = this.g.player.collider.isEnabled();
    this.g.player.collider.setEnabled(false);
    if (this.g.player.model.head) this.g.player.model.head.scale.setScalar(1);
    if ('renzo' in def.actors) this.g.player.model.root.visible = true;
    this.advanceShot();
  }

  skip() {
    if (this.active) this.finish();
  }

  private setCard(card?: CutsceneShot['titleCard']) {
    if (!this.cardEl) return;
    if (!card) { this.cardEl.classList.remove('on'); return; }
    this.cardEl.querySelector('.cc-kicker')!.textContent = card.kicker || '';
    this.cardEl.querySelector('.cc-title')!.textContent = card.title;
    this.cardEl.querySelector('.cc-sub')!.textContent = card.sub || '';
    this.cardEl.classList.add('on');
  }

  private advanceShot() {
    const def = this.cur;
    if (!def) return;
    this.shotIdx++;
    if (this.shotIdx >= def.shots.length) {
      this.finish();
      return;
    }
    const shot = def.shots[this.shotIdx];
    this.shotT = 0;
    this.shotDur = Math.max(0.5, shot.duration);
    this.walkStarts.clear();
    this.activeSpeaker = shot.line?.actor ?? null;
    this.setCard(shot.titleCard);

    // Reset all actors' talking/lookYaw before applying shot cues
    for (const a of Object.values(def.actors)) {
      a.model.talking = false;
      a.model.talkAmp = 0;
      a.model.lookYaw = 0;
    }

    if (shot.actors) {
      for (const [name, cue] of Object.entries(shot.actors)) {
        const actor = def.actors[name];
        if (!actor) continue;
        if (cue.visible !== undefined) actor.model.root.visible = cue.visible;
        const startPos = cue.pos ? new THREE.Vector3(...cue.pos) : actor.getPos();
        let yaw = cue.yaw ?? actor.model.root.rotation.y;
        if (cue.walkTo) {
          const dx = cue.walkTo[0] - startPos.x;
          const dz = cue.walkTo[2] - startPos.z;
          if (dx * dx + dz * dz > 0.01 && cue.yaw === undefined) yaw = Math.atan2(dx, dz);
          this.walkStarts.set(name, startPos.clone());
        }
        actor.setPose(startPos, yaw);
        if (cue.lookYaw !== undefined) actor.model.lookYaw = cue.lookYaw;
        if (cue.anim) actor.model.play(cue.anim, 0.14);
        else if (cue.walkTo) actor.model.play('Walk', 0.14);
      }
    }

    shot.onStart?.();

    if (shot.line) {
      const spokenDur = this.g.hud.showCutsceneLine(shot.line.who, shot.line.text);
      if (spokenDur > 0) this.shotDur = Math.max(this.shotDur, spokenDur + 0.35);
    } else {
      this.g.hud.clearDialog();
    }
  }

  update(dt: number) {
    const def = this.cur;
    if (!def) return;
    const shot = def.shots[this.shotIdx];
    if (!shot) { this.finish(); return; }

    this.totalT += dt;
    this.shotT += dt;
    const u = Math.min(1, this.shotT / Math.max(0.01, this.shotDur));
    const e = easeVal(u, shot.ease ?? 'smooth');

    // Camera dolly & framing
    this.tmpCam.set(...shot.camFrom);
    if (shot.camTo) this.tmpCam.lerp(this.tmpTo.set(...shot.camTo), e);
    this.tmpLook.set(...shot.lookFrom);
    if (shot.lookTo) this.tmpLook.lerp(this.tmpPos.set(...shot.lookTo), e);
    if (shot.followActor && def.actors[shot.followActor]) {
      const fp = def.actors[shot.followActor].getPos();
      this.tmpLook.lerp(this.tmpPos.set(fp.x, fp.y + 1.48, fp.z), 0.55);
    }

    // Subtle handheld film camera breathing so shots feel alive, never static tripods
    const hh = shot.handheld ?? 0.018;
    if (hh > 0) {
      const t = this.totalT;
      this.tmpCam.x += Math.sin(t * 1.15) * hh;
      this.tmpCam.y += Math.cos(t * 0.85) * hh * 0.65;
      this.tmpLook.x += Math.sin(t * 0.72 + 1.3) * hh * 0.5;
      this.tmpLook.y += Math.cos(t * 0.94 + 0.5) * hh * 0.4;
    }

    // Automatic obstacle-clearance check: pull camera forward if a wall sits between look target and camera
    const rayDir = this.tmpCam.clone().sub(this.tmpLook);
    const rayLen = rayDir.length();
    if (rayLen > 0.4) {
      rayDir.multiplyScalar(1 / rayLen);
      const hit = this.g.phys.world.castRay(new RAPIER.Ray(this.tmpLook, rayDir), rayLen, true, undefined, groups(0xffff, G_STATIC));
      if (hit && hit.timeOfImpact > 0.45 && hit.timeOfImpact < rayLen - 0.15) {
        this.tmpCam.copy(this.tmpLook).addScaledVector(rayDir, Math.max(0.55, hit.timeOfImpact - 0.28));
      }
    }
    this.tmpCam.y = Math.max(0.55, this.tmpCam.y);

    const cam = this.g.cam.camera;
    cam.position.copy(this.tmpCam);
    cam.lookAt(this.tmpLook);
    if (shot.roll) cam.rotateZ(shot.roll);
    const fov0 = shot.fov ?? 42;
    const fov1 = shot.fovTo ?? fov0;
    cam.fov = THREE.MathUtils.lerp(fov0, fov1, e);
    cam.updateProjectionMatrix();

    // Update actor walking paths, animation mixers & audio-driven jaw lip-sync
    const amp = this.g.voice.amplitude();
    for (const [name, actor] of Object.entries(def.actors)) {
      const cue = shot.actors?.[name];
      if (cue?.walkTo) {
        const start = this.walkStarts.get(name);
        if (start) {
          this.tmpPos.lerpVectors(start, this.tmpTo.set(...cue.walkTo), u);
          const yaw = cue.yaw ?? Math.atan2(cue.walkTo[0] - start.x, cue.walkTo[2] - start.z);
          actor.setPose(this.tmpPos, yaw);
        }
      }
      const speaking = this.activeSpeaker === name && (amp > 0.015 || this.shotT < this.shotDur - 0.35);
      actor.model.talking = speaking;
      actor.model.talkAmp = speaking ? amp : 0;
      actor.model.update(dt);
    }

    if (this.shotT >= this.shotDur) {
      // never cut a voice line mid-sentence: hold the shot until its audio has finished
      if (shot.line && this.g.voice.isPlaying() && this.shotT < this.shotDur + 6) return;
      this.advanceShot();
    }
  }

  private finish(silent = false) {
    const def = this.cur;
    if (!def) return;
    this.cur = null;
    this.activeSpeaker = null;
    this.setCard(undefined);

    for (const a of Object.values(def.actors)) {
      a.model.talking = false;
      a.model.talkAmp = 0;
      a.model.lookYaw = 0;
    }

    document.body.classList.remove('in-cutscene');
    this.barsEl?.classList.remove('on');
    this.g.hud.clearDialog();
    if (this.g.state === 'playing') {
      this.g.input.clearPressed();
      this.g.input.enabled = true;
    }

    // Restore player physics and align camera cleanly behind Renzo
    if (!this.g.car) {
      this.g.player.collider.setEnabled(this.savedPlayerCollider);
      this.g.player.model.root.visible = true;
      if (def.endRenzo) {
        this.g.player.teleport(new THREE.Vector3(...def.endRenzo.pos), def.endRenzo.yaw);
        this.g.cam.yaw = def.endRenzo.camYaw ?? (def.endRenzo.yaw + Math.PI);
        this.g.cam.pitch = def.endRenzo.camPitch ?? -0.09;
      } else {
        this.g.player.teleport(this.g.player.pos.clone(), this.g.player.yaw);
      }
      this.g.player.model.play('Idle', 0.15);
    } else {
      this.g.player.model.root.visible = false;
    }
    if (!silent) def.onDone?.();
  }
}
