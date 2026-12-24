#!/usr/bin/env node
/**
 * Silent Oath — Phase 2 Studio Voice Acting Production Pipeline
 *
 * Reads public/audio/voices.json, maps every character to distinct 1954 East-Coast / Calabrian
 * casting profiles & acting direction, generates studio-acted spoken dialogue via ElevenLabs v3
 * or OpenAI Audio (gpt-4o-mini-tts), normalizes loudness to -14 LUFS via ffmpeg loudnorm, and
 * writes dual .ogg (desktop/Android) + .m4a (iOS Safari) packs directly into public/audio/.
 *
 * Usage:
 *   node tools/generate-studio-voices.mjs --audit
 *   ELEVENLABS_API_KEY=... node tools/generate-studio-voices.mjs --provider elevenlabs --group game
 *   OPENAI_API_KEY=...     node tools/generate-studio-voices.mjs --provider openai --group game --limit 20
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO_DIR = path.join(ROOT, 'public/audio');
const MANIFEST_PATH = path.join(AUDIO_DIR, 'voices.json');

export const CAST_PROFILES = {
  renzo: {
    role: 'Protagonist (26, Korean War vet, quiet intensity, grounded Italian-American baritone)',
    openaiVoice: 'ash',
    elevenVoiceEnv: 'VOICE_RENZO_ID',
    direction: 'Measured, understated 1950s East-Coast Italian-American baritone. Calm under pressure, dry, emotionally guarded.',
  },
  gino: {
    role: 'Older brother / mechanic (31, warm, streetwise, restless energy)',
    openaiVoice: 'echo',
    elevenVoiceEnv: 'VOICE_GINO_ID',
    direction: 'Warm, quick-talking 1950s Brooklyn/Newark neighborhood mechanic. Expressive, loyal, slightly rattled when stakes rise.',
  },
  rosa: {
    role: 'Sister / Forno Valli baker (24, fierce, compassionate, sharp)',
    openaiVoice: 'coral',
    elevenVoiceEnv: 'VOICE_ROSA_ID',
    direction: 'Warm, spirited 1950s Italian-American woman. Clear diction, fierce when defending her family.',
  },
  fausto: {
    role: 'Underboss / family fixer (52, raspy gravel, velvet menace)',
    openaiVoice: 'onyx',
    elevenVoiceEnv: 'VOICE_FAUSTO_ID',
    direction: 'Deep, gravelly 1950s mob consigliere. Slow cadence, paternal warmth hiding absolute authority.',
  },
  concetta: {
    role: 'Matriarch (58, dignified Calabrian warmth & steel)',
    openaiVoice: 'sage',
    elevenVoiceEnv: 'VOICE_CONCETTA_ID',
    direction: 'Dignified older Italian-American mother, warm subtle cadence, unshakeable resolve.',
  },
  narrator: {
    role: '1954 Film Noir voiceover narrator',
    openaiVoice: 'onyx',
    elevenVoiceEnv: 'VOICE_NARRATOR_ID',
    direction: 'Classic 1950s film noir narration: intimate, resonant, smoky cinematic baritone.',
  },
  tavi: {
    role: 'Chop-shop owner (44, cynical raspy hustler)',
    openaiVoice: 'verse',
    elevenVoiceEnv: 'VOICE_TAVI_ID',
    direction: 'Raspy, fast-talking 1950s auto-yard hustler with dry sarcasm.',
  },
  'father amato': {
    role: 'Santa Lucella parish priest (60, gentle resonant gravitas)',
    openaiVoice: 'ballad',
    elevenVoiceEnv: 'VOICE_AMATO_ID',
    direction: 'Gentle, resonant, compassionate parish priest with measured cadence.',
  },
  default: {
    role: 'Porto Vero 1954 citizen / shopkeeper / patrolman',
    openaiVoice: 'alloy',
    elevenVoiceEnv: 'VOICE_DEFAULT_ID',
    direction: 'Natural, conversational 1950s East-Coast neighborhood voice, grounded and unhurried.',
  },
};

const argv = process.argv.slice(2);
const getArg = (flag, fallback = '') => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const isAudit = argv.includes('--audit') || argv.length === 0;
const provider = getArg('--provider', 'openai');
const groupFilter = getArg('--group', '');
const limit = Number(getArg('--limit', '0'));

function normKey(s) {
  return String(s || '').toLowerCase().trim();
}

function loadVoices() {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

function audit() {
  const lines = loadVoices();
  const bySpeaker = new Map();
  let totalDur = 0;
  for (const l of lines) {
    const sp = l.speaker || 'Unknown';
    bySpeaker.set(sp, (bySpeaker.get(sp) || 0) + 1);
    totalDur += Number(l.duration || 0);
  }
  const top = [...bySpeaker.entries()].sort((a, b) => b[1] - a[1]);
  console.log('\n=== Silent Oath Phase 2 Studio Voiceover Audit ===');
  console.log(`Manifest:          ${MANIFEST_PATH}`);
  console.log(`Total lines:       ${lines.length} (${(totalDur / 60).toFixed(1)} min total spoken audio)`);
  console.log(`Unique speakers:   ${bySpeaker.size}`);
  console.log(`Top speakers:      ${top.slice(0, 10).map(([k, n]) => `${k} (${n})`).join(', ')}`);
  console.log(`Casting profiles:  ${Object.keys(CAST_PROFILES).length - 1} named + fallback`);
  console.log(`Providers ready:   OPENAI_API_KEY=${process.env.OPENAI_API_KEY ? 'SET' : 'unset'}, ELEVENLABS_API_KEY=${process.env.ELEVENLABS_API_KEY ? 'SET' : 'unset'}`);
  console.log(`ffmpeg available:  ${spawnSync('which', ['ffmpeg']).status === 0 ? 'YES' : 'no'}`);
  console.log('==================================================\n');
}

async function synthOpenAI(text, profile) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('Set OPENAI_API_KEY to synthesize via OpenAI Audio');
  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4o-mini-tts',
      voice: profile.openaiVoice,
      input: text,
      instructions: profile.direction,
      response_format: 'wav',
    }),
  });
  if (!res.ok) throw new Error(`OpenAI TTS ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

async function synthElevenLabs(text, profile) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('Set ELEVENLABS_API_KEY to synthesize via ElevenLabs');
  const voiceId = process.env[profile.elevenVoiceEnv] || process.env.VOICE_DEFAULT_ID;
  if (!voiceId) throw new Error(`Set ${profile.elevenVoiceEnv} or VOICE_DEFAULT_ID for ElevenLabs`);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.48, similarity_boost: 0.78, style: 0.32, use_speaker_boost: true },
    }),
  });
  if (!res.ok) throw new Error(`ElevenLabs TTS ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

async function runBatch() {
  if (spawnSync('which', ['ffmpeg']).status !== 0) {
    throw new Error('ffmpeg is required for -14 LUFS loudness normalization and .ogg/.m4a encoding');
  }
  const all = loadVoices();
  let list = groupFilter ? all.filter((l) => l.group === groupFilter) : all;
  if (limit > 0) list = list.slice(0, limit);
  console.log(`Synthesizing ${list.length} lines via ${provider} (target -14 LUFS)...`);

  for (const line of list) {
    const profile = CAST_PROFILES[normKey(line.speaker)] || CAST_PROFILES.default;
    const rawBuf = provider === 'elevenlabs'
      ? await synthElevenLabs(line.text, profile)
      : await synthOpenAI(line.text, profile);
    const tmpRaw = path.join('/tmp', `so_voice_${line.id}.raw`);
    fs.writeFileSync(tmpRaw, rawBuf);
    const oggOut = path.join(AUDIO_DIR, line.file_ogg);
    const m4aOut = path.join(AUDIO_DIR, line.file_m4a);
    const af = 'loudnorm=I=-14:TP=-1.5:LRA=9';
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmpRaw, '-af', af, '-c:a', 'libvorbis', '-q:a', '5', oggOut]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmpRaw, '-af', af, '-c:a', 'aac', '-b:a', '96k', m4aOut]);
    fs.unlinkSync(tmpRaw);
    console.log(`  [VO] ${line.id} (${line.speaker})`);
  }
}

if (isAudit) audit();
else runBatch().catch((err) => { console.error(err.message); process.exitCode = 1; });
