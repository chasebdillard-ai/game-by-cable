# Silent Oath – audio asset pack: sources and licenses

Every file in this pack is usable in a public, commercial game. Nothing here is licensed NC (non-commercial) or ND.
Only two items need a credit line (CC BY 4.0 music, used in the trailer only) — see "Credits you must show".

## Credits you must show (CC BY 4.0)

Put these in the trailer description and the game credits:

- Music: "Rockapalooza!" by Shane Ivers – https://www.silvermansound.com – licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Edited (cut, spliced, mixed with sound effects).
- Music: "Dellasera" by Shane Ivers – https://www.silvermansound.com – licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Edited (cut, record-stop effect).

Optional, courtesy credit (CC0, no credit required): sound effects from Freesound.org contributors listed below, including the
CC0 vintage sound-effects library uploaded by craigsmith; "Moil" by ruskerdax (OpenGameArt, CC0).

## 1. Trailer (`trailer/`)

| File | What it is | Source | License |
|---|---|---|---|
| music_v2.wav / .ogg | 74.2 s trailer music: trattoria intro -> record stop -> 1950s rock'n'roll drop -> logo hit (cue_sheet.md) | Dellasera (Shane Ivers) https://www.silvermansound.com/free-music/dellasera ; Rockapalooza! (Shane Ivers) https://www.silvermansound.com/free-music/rockapalooza ; restaurant room tone https://freesound.org/people/magnesium1/sounds/235404/ ; record stop, needle click and sub-boom impacts synthesized here | CC BY 4.0 (both songs), CC0 (room tone), original (synth) |
| music.wav | 70.5 s dark noir-jazz bed with an end impact (first brief, superseded by v2) | "Moil" by ruskerdax https://opengameart.org/content/moil | CC0 |
| vo_01..09.wav/.ogg, vo_06a/b/c | Renzo trailer VO (chosen take) | Kokoro-82M TTS, rendered here | Apache-2.0 model; output is ours |
| vo_full_timeline.wav | VO stem laid on the music_v2 timeline | as above | as above |
| trailer_mix_v2_preview.wav/.ogg | rough mix (music ducked under VO) | as above | as above |
| vo_alt_takes/ | two alternative VO takes (am_onyx; am_onyx+am_fenrir blend) | as above | as above |

"Cherry Pie" (Warrant) was a style reference only: nothing from it is used, sampled or imitated.

## 2. Voices (`voices/`)

Engine: **Kokoro-82M v1.0** (hexgrad), offline neural TTS, ONNX build via kokoro-onnx 0.6.1.
- Model weights and voice packs: Apache License 2.0 – https://huggingface.co/hexgrad/Kokoro-82M (model card: "Apache-licensed weights ... can be deployed anywhere from production environments to personal projects").
- ONNX packaging: https://github.com/thewh1teagle/kokoro-onnx (MIT).
- Phonemizer: espeak-ng via espeakng-loader (GPL-3.0; used as a build tool only, nothing from it ships in the game).
- The generated audio is our own output; Apache-2.0 places no restriction on it. No real person's voice was cloned.
- Piper TTS (MIT) was installed as a fallback but not used: Kokoro sounds noticeably more natural, and several popular Piper voices have non-commercial dataset licenses.

Voice casting (Kokoro voice-style blends; speed; post pitch factor with formants preserved). Every bark gets an extra +/-4% speed and +/-2.5% pitch jitter so repeats don't sound cloned.

| Character | Voice blend | Speed | Pitch |
|---|---|---|---|
| Renzo | am_onyx 0.6 + am_michael 0.4 | 0.95 | 0.97 |
| Narrator | am_onyx 1 | 0.88 | 0.95 |
| Gino | am_puck 1 | 1.05 | 1.0 |
| Rosa | af_sarah 0.6 + af_kore 0.4 | 0.97 | 0.98 |
| Fausto | am_santa 0.6 + am_onyx 0.4 | 0.9 | 0.98 |
| Don Aurelio | am_onyx 0.5 + am_santa 0.5 | 0.82 | 0.94 |
| Teddy Silk | am_eric 1 | 1.07 | 1.0 |
| Tavi | am_adam 1 | 1.05 | 1.0 |
| Vivian | af_heart 1 | 1.05 | 1.0 |
| Pearl | af_nicole 0.5 + af_bella 0.5 | 0.92 | 0.98 |
| Collector | am_fenrir 1 | 0.95 | 0.93 |
| Ferrante Soldier | am_fenrir 0.6 + am_echo 0.4 | 1.05 | 0.95 |
| Kilbride Thug | am_echo 1 | 1.0 | 0.95 |
| Debtor | am_liam 1 | 1.12 | 1.03 |
| Beat Cop | am_echo 0.5 + am_onyx 0.5 | 1.05 | 1.0 |
| Attendant | am_liam 1 | 1.05 | 1.0 |
| Concetta | af_jessica 1 | 1.0 | 1.0 |
| Lou | am_echo 1 | 1.05 | 0.97 |
| Carhop | af_sky 1 | 1.1 | 1.03 |
| Signor Greco | am_santa 1 | 0.95 | 1.0 |
| Rizzo | am_fenrir 1 | 0.92 | 0.92 |
| Totò | am_eric 0.5 + am_santa 0.5 | 1.0 | 1.0 |
| Bartender | am_michael 1 | 0.95 | 0.97 |
| Father Amato | am_santa 0.4 + am_michael 0.6 | 0.85 | 0.95 |
| Sgt. Halloran | am_echo 0.5 + am_onyx 0.5 | 0.97 | 0.96 |
| Moretti | am_puck 0.5 + am_eric 0.5 | 1.12 | 1.0 |

| Pedestrian voice id | Type | Voice blend | Speed | Pitch |
|---|---|---|---|---|
| ped_man_1 | M | am_adam 1 | 1.0 | 1.0 |
| ped_man_2 | M | am_echo 1 | 1.0 | 0.98 |
| ped_man_3 | M | am_liam 1 | 1.02 | 1.0 |
| ped_man_4 | M | am_michael 1 | 1.0 | 1.03 |
| ped_man_5 | M | am_eric 1 | 1.0 | 0.97 |
| ped_woman_1 | F | af_bella 1 | 1.0 | 1.0 |
| ped_woman_2 | F | af_jessica 1 | 1.02 | 1.0 |
| ped_woman_3 | F | af_river 1 | 1.0 | 1.0 |
| ped_woman_4 | F | af_aoede 1 | 1.0 | 0.98 |
| ped_woman_5 | F | af_alloy 1 | 1.0 | 1.0 |
| ped_oldman_1 | OM | am_santa 1 | 0.9 | 0.96 |
| ped_oldman_2 | OM | am_santa 0.5 + am_onyx 0.5 | 0.88 | 0.97 |
| ped_oldwoman_1 | OW | af_sarah 0.7 + af_kore 0.3 | 0.88 | 0.97 |
| ped_oldwoman_2 | OW | af_nova 1 | 0.88 | 0.96 |
| ped_greaser_1 | YM | am_puck 1 | 1.1 | 1.02 |
| ped_greaser_2 | YM | am_liam 0.5 + am_puck 0.5 | 1.08 | 1.04 |
| ped_youngwoman_1 | YF | af_sky 1 | 1.08 | 1.02 |
| ped_youngwoman_2 | YF | af_nova 0.5 + af_heart 0.5 | 1.06 | 1.02 |
| cop_1 | COP | am_fenrir 1 | 1.05 | 0.95 |
| cop_2 | COP | am_echo 0.5 + am_onyx 0.5 | 1.05 | 1.0 |
| cop_3 | COP | am_adam 0.6 + am_fenrir 0.4 | 1.07 | 0.97 |
| addict_1 | ADDICT | am_liam 1 | 0.98 | 1.02 |
| addict_2 | ADDICT | af_nicole 1 | 0.95 | 1.0 |
| drunk_1 | DRUNK | am_santa 1 | 0.85 | 0.97 |
| drunk_2 | DRUNK | am_echo 1 | 0.85 | 0.95 |
| newsboy_1 | NEWS | am_puck 1 | 1.15 | 1.05 |
| vendor_1 | VENDOR | am_eric 1 | 1.05 | 1.0 |
| vendor_2 | VENDOR | af_jessica 1 | 1.05 | 1.0 |
| dockworker_1 | DOCK | am_onyx 0.5 + am_fenrir 0.5 | 1.0 | 0.96 |
| dockworker_2 | DOCK | am_adam 1 | 1.0 | 0.95 |
| mob_soldier_1 | MOB | am_fenrir 0.6 + am_onyx 0.4 | 0.95 | 0.95 |
| mob_soldier_2 | MOB | am_echo 0.7 + am_onyx 0.3 | 0.97 | 0.96 |

Lines: 494 total – 43 game lines (verbatim from the current game source), 64 new Act I mission lines, 387 pedestrian barks. Manifest: voices/voices.json.

## 3. Sound effects (`sfx/`)

All from Freesound.org, each checked on its own page as **Creative Commons 0** (https://creativecommons.org/publicdomain/zero/1.0/). Files are HQ previews of the originals, trimmed / split / looped and loudness-normalized here.

| File(s) | Source title | Author | URL | License |
|---|---|---|---|---|
| vehicles/engine_idle_1929_cadillac | G13.1-15-1929 Cadillac Idling.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438042/ | CC0 1.0 |
| vehicles/engine_idle_old_truck | G14-16-Old Truck with Sputtering Idle.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438085/ | CC0 1.0 |
| vehicles/engine_idle_vintage_mg | Car idle and turn off vintage MG convertable.wav | jedg | https://freesound.org/people/jedg/sounds/505816/ | CC0 1.0 |
| vehicles/engine_drive_old_car_loop | R04-20-Old Car Driving.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/481714/ | CC0 1.0 |
| vehicles/engine_drive_slow_loop | G13.2-11-Slow Drive.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438068/ | CC0 1.0 |
| vehicles/engine_high_speed_loop | R03-54-Old Auto Motor Constant High Speed.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/481694/ | CC0 1.0 |
| vehicles/engine_start_old_truck | R19-48-Old Large Truck Start Idle Out.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/487161/ | CC0 1.0 |
| vehicles/engine_start_idle_rev_old_car | Old car start idle revs pulls away rumble 180607.wav | TRP | https://freesound.org/people/TRP/sounds/573177/ | CC0 1.0 |
| vehicles/engine_start_2 | starting.wav | escortmarius | https://freesound.org/people/escortmarius/sounds/141530/ | CC0 1.0 |
| vehicles/engine_rev | Car Starting & Revving.mp3 | Yin_Yang_Jake007 | https://freesound.org/people/Yin_Yang_Jake007/sounds/411881/ | CC0 1.0 |
| vehicles/engine_stall_wont_start | G13-13-Rattling Car Won_t Start.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/437995/ | CC0 1.0 |
| vehicles/engine_stall_cutoff | OldTruckCutsOff.MP3 | Icenhower | https://freesound.org/people/Icenhower/sounds/390743/ | CC0 1.0 |
| vehicles/engine_start_fail | startfail4.wav | escortmarius | https://freesound.org/people/escortmarius/sounds/141531/ | CC0 1.0 |
| vehicles/drive_by_old_truck | BG SaSc Old Truck Pass By.wav | Profispiesser | https://freesound.org/people/Profispiesser/sounds/583278/ | CC0 1.0 |
| vehicles/drive_by_large_auto | R03-41-Large Auto Drives By and Away.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/481685/ | CC0 1.0 |
| vehicles/drive_by_horn_doppler | S07-31 Car drive by with horn; doppler effect.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/675263/ | CC0 1.0 |
| vehicles/tire_screech | Tires Squeaking.aif | RutgerMuller | https://freesound.org/people/RutgerMuller/sounds/104026/ | CC0 1.0 |
| vehicles/tire_screech_long | Chrysler LHS tire squeal 01 (04-25-2009).wav | audible-edge | https://freesound.org/people/audible-edge/sounds/71736/ | CC0 1.0 |
| vehicles/tire_skid_old_auto | R03-37-Old Auto Tire Skid Sequence.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/481678/ | CC0 1.0 |
| vehicles/car_crash | Car Crash | squareal | https://freesound.org/people/squareal/sounds/237375/ | CC0 1.0 |
| vehicles/car_crash_glass | Car Crash (with Glass) | magnuswaker | https://freesound.org/people/magnuswaker/sounds/592388/ | CC0 1.0 |
| vehicles/car_crash_two_cars | S37-33 Two car crash with engine noise.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/675849/ | CC0 1.0 |
| vehicles/horn_ahooga | R18-31-Old Car Ahooga Horn.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/480002/ | CC0 1.0 |
| vehicles/horn_ahooga_2_01, vehicles/horn_ahooga_2_02, vehicles/horn_ahooga_2_03 | G37-09-Aah-Oo-Gah.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438614/ | CC0 1.0 |
| vehicles/horn_beeps_old_01, vehicles/horn_beeps_old_02, vehicles/horn_beeps_old_03, vehicles/horn_beeps_old_04 | G37-11-Car Horn Beeps.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438616/ | CC0 1.0 |
| vehicles/car_door_open | Car Door Handle.wav | RutgerMuller | https://freesound.org/people/RutgerMuller/sounds/50697/ | CC0 1.0 |
| vehicles/car_door_open_2 | car door opening5 | supersnd | https://freesound.org/people/supersnd/sounds/260078/ | CC0 1.0 |
| vehicles/car_door_close | car door close.wav | monotraum | https://freesound.org/people/monotraum/sounds/208695/ | CC0 1.0 |
| vehicles/car_door_slam | Car Door Slam | mandymatz | https://freesound.org/people/mandymatz/sounds/424031/ | CC0 1.0 |
| vehicles/tram_bell | FXSaSc Berlin Tram Train Ring Bell Alexanderplatz.wav | Profispiesser | https://freesound.org/people/Profispiesser/sounds/543825/ | CC0 1.0 |
| vehicles/streetcar_with_bell_loop | S23-36 Streetcar with bell and traffic.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/675315/ | CC0 1.0 |
| impacts/metal_boom | Metal Boom | Johnnyfarmer | https://freesound.org/people/Johnnyfarmer/sounds/209772/ | CC0 1.0 |
| impacts/metal_pipe_hit | ANI Big Pipe Hit | ani_music | https://freesound.org/people/ani_music/sounds/244983/ | CC0 1.0 |
| impacts/glass_break | Glass Break | avrahamy | https://freesound.org/people/avrahamy/sounds/141563/ | CC0 1.0 |
| impacts/glass_break_window | break-window.mp3 | Kneeling | https://freesound.org/people/Kneeling/sounds/448004/ | CC0 1.0 |
| impacts/wood_crate_break | Crate Break 4.wav | kevinkace | https://freesound.org/people/kevinkace/sounds/66780/ | CC0 1.0 |
| impacts/body_fall | Body fall.wav | DylanTheFish | https://freesound.org/people/DylanTheFish/sounds/417994/ | CC0 1.0 |
| impacts/body_fall_heavy | BODY FALL - V HVY - DIRT | leonelmail | https://freesound.org/people/leonelmail/sounds/504626/ | CC0 1.0 |
| footsteps/asphalt_01, footsteps/asphalt_02, footsteps/asphalt_03, footsteps/asphalt_04, footsteps/asphalt_05, footsteps/asphalt_06, footsteps/asphalt_07, footsteps/asphalt_08, footsteps/asphalt_09, footsteps/asphalt_10 | footsteps shoes walk road asphalt hard.flac | kyles | https://freesound.org/people/kyles/sounds/637556/ | CC0 1.0 |
| footsteps/asphalt_pavement_old_01, footsteps/asphalt_pavement_old_02, footsteps/asphalt_pavement_old_03, footsteps/asphalt_pavement_old_04, footsteps/asphalt_pavement_old_05, footsteps/asphalt_pavement_old_06, footsteps/asphalt_pavement_old_07, footsteps/asphalt_pavement_old_08, footsteps/asphalt_pavement_old_09, footsteps/asphalt_pavement_old_10 | G18-05-Footsteps on Pavement.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438183/ | CC0 1.0 |
| footsteps/gravel_01, footsteps/gravel_02, footsteps/gravel_03, footsteps/gravel_04, footsteps/gravel_05, footsteps/gravel_06, footsteps/gravel_07, footsteps/gravel_08, footsteps/gravel_09, footsteps/gravel_10 | footsteps - gravel pavement.wav | soundmary | https://freesound.org/people/soundmary/sounds/117627/ | CC0 1.0 |
| footsteps/gravel_2_01, footsteps/gravel_2_02, footsteps/gravel_2_03, footsteps/gravel_2_04 | Hiking Boot Footsteps on Gravel | Fission9 | https://freesound.org/people/Fission9/sounds/521588/ | CC0 1.0 |
| footsteps/dirt_01, footsteps/dirt_02, footsteps/dirt_03, footsteps/dirt_04, footsteps/dirt_05, footsteps/dirt_06 | Footsteps_6_Dirt_shoe.wav | monte32 | https://freesound.org/people/monte32/sounds/353799/ | CC0 1.0 |
| footsteps/grass_01, footsteps/grass_02, footsteps/grass_03, footsteps/grass_04, footsteps/grass_05, footsteps/grass_06 | Hiking Boot Footsteps on Grass | Fission9 | https://freesound.org/people/Fission9/sounds/521587/ | CC0 1.0 |
| footsteps/grass_2_01, footsteps/grass_2_02, footsteps/grass_2_03, footsteps/grass_2_04, footsteps/grass_2_05, footsteps/grass_2_06, footsteps/grass_2_07, footsteps/grass_2_08 | Grass footsteps | Alex_Is_Here | https://freesound.org/people/Alex_Is_Here/sounds/877864/ | CC0 1.0 |
| footsteps/wood_01, footsteps/wood_02, footsteps/wood_03, footsteps/wood_04, footsteps/wood_05, footsteps/wood_06, footsteps/wood_07, footsteps/wood_08, footsteps/wood_09, footsteps/wood_10 | Footsteps on Wooden Floor.aif | ftpalad | https://freesound.org/people/ftpalad/sounds/119914/ | CC0 1.0 |
| footsteps/wood_2_01, footsteps/wood_2_02, footsteps/wood_2_03, footsteps/wood_2_04, footsteps/wood_2_05, footsteps/wood_2_06, footsteps/wood_2_07, footsteps/wood_2_08, footsteps/wood_2_09, footsteps/wood_2_10 | Footsteps on wooden floor.wav | PanosA | https://freesound.org/people/PanosA/sounds/546362/ | CC0 1.0 |
| footsteps/tile_01, footsteps/tile_02, footsteps/tile_03, footsteps/tile_04, footsteps/tile_05, footsteps/tile_06, footsteps/tile_07, footsteps/tile_08, footsteps/tile_09, footsteps/tile_10 | Footsteps on Tiles.wav | RutgerMuller | https://freesound.org/people/RutgerMuller/sounds/50725/ | CC0 1.0 |
| footsteps/tile_wood_old_01, footsteps/tile_wood_old_02, footsteps/tile_wood_old_03, footsteps/tile_wood_old_04, footsteps/tile_wood_old_05, footsteps/tile_wood_old_06, footsteps/tile_wood_old_07, footsteps/tile_wood_old_08, footsteps/tile_wood_old_09, footsteps/tile_wood_old_10 | R10-26-Slow Footsteps on Tile and Wooden Floor.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/480610/ | CC0 1.0 |
| footsteps/snow_01, footsteps/snow_02, footsteps/snow_03, footsteps/snow_04, footsteps/snow_05, footsteps/snow_06, footsteps/snow_07, footsteps/snow_08, footsteps/snow_09, footsteps/snow_10 | snow footsteps (outside recording) | Nimlos | https://freesound.org/people/Nimlos/sounds/432285/ | CC0 1.0 |
| footsteps/snow_2_01, footsteps/snow_2_02, footsteps/snow_2_03, footsteps/snow_2_04, footsteps/snow_2_05, footsteps/snow_2_06, footsteps/snow_2_07, footsteps/snow_2_08, footsteps/snow_2_09, footsteps/snow_2_10 | Footsteps_Mountain_Boots_Snow_Walk_Mono.wav | Nox_Sound | https://freesound.org/people/Nox_Sound/sounds/613849/ | CC0 1.0 |
| footsteps/puddle_01, footsteps/puddle_02, footsteps/puddle_03, footsteps/puddle_04, footsteps/puddle_05, footsteps/puddle_06, footsteps/puddle_07, footsteps/puddle_08, footsteps/puddle_09, footsteps/puddle_10 | puddle footsteps.wav | patchytherat | https://freesound.org/people/patchytherat/sounds/531566/ | CC0 1.0 |
| footsteps/puddle_2_01, footsteps/puddle_2_02, footsteps/puddle_2_03, footsteps/puddle_2_04, footsteps/puddle_2_05, footsteps/puddle_2_06, footsteps/puddle_2_07, footsteps/puddle_2_08 | Walking through puddle | NachtmahrTV | https://freesound.org/people/NachtmahrTV/sounds/553238/ | CC0 1.0 |
| weather/rain_light | Rain light 2 (rural) | jmbphilmes | https://freesound.org/people/jmbphilmes/sounds/200273/ | CC0 1.0 |
| weather/rain_light_city | AMB_M_City_Rain_Light.wav | conleec | https://freesound.org/people/conleec/sounds/171980/ | CC0 1.0 |
| weather/rain_heavy | Rain heavy 2 (rural) | jmbphilmes | https://freesound.org/people/jmbphilmes/sounds/200272/ | CC0 1.0 |
| weather/rain_heavy_city | AMB_M_City_Rain_Heavy.wav | conleec | https://freesound.org/people/conleec/sounds/171981/ | CC0 1.0 |
| weather/rain_on_roof | January rain on a roof.aif | mmorgaine | https://freesound.org/people/mmorgaine/sounds/333509/ | CC0 1.0 |
| weather/rain_on_roof_2 | Rain on roofs | xkeril | https://freesound.org/people/xkeril/sounds/669487/ | CC0 1.0 |
| weather/rain_on_car_roof | Hard Rain on Car Roof.wav | eRobb4 | https://freesound.org/people/eRobb4/sounds/344460/ | CC0 1.0 |
| weather/rain_inside_car | Inside a car in the rain | derjuli | https://freesound.org/people/derjuli/sounds/448125/ | CC0 1.0 |
| weather/rain_car_vintage | G13-36-Car in Rain.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438018/ | CC0 1.0 |
| weather/thunder_clap | R30-30-Classic Thunder Clap.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/486275/ | CC0 1.0 |
| weather/thunder_rolling | G46-11-Rolling Thunder.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438748/ | CC0 1.0 |
| weather/thunder_distant | S23-18 Thunderclap; strong; distant; could be explo.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/675994/ | CC0 1.0 |
| weather/wind_strong | Strong Wind | florianreichelt | https://freesound.org/people/florianreichelt/sounds/459981/ | CC0 1.0 |
| weather/wind_winter_howl | ATM INT Wind Howl Cold Winter 09 (stereo).wav | Takkyi | https://freesound.org/people/Takkyi/sounds/546871/ | CC0 1.0 |
| weather/snow_storm_ambience | Winter Snowstorm Ambience | HECKFRICKER | https://freesound.org/people/HECKFRICKER/sounds/754256/ | CC0 1.0 |
| weather/winter_night_ambience | Winter night - frozen trees | traus | https://freesound.org/people/traus/sounds/370266/ | CC0 1.0 |
| ambience/city_day | street_ambience_day_2.wav | ivolipa | https://freesound.org/people/ivolipa/sounds/261473/ | CC0 1.0 |
| ambience/city_day_2 | street_ambience_day.wav | ivolipa | https://freesound.org/people/ivolipa/sounds/261472/ | CC0 1.0 |
| ambience/city_traffic_1940s_tunnel | G18-10-1920s-1940s Traffic in Tunnel.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438188/ | CC0 1.0 |
| ambience/city_night | Ambience City Quiet Night Air Tone | leonelmail | https://freesound.org/people/leonelmail/sounds/427841/ | CC0 1.0 |
| ambience/city_night_2 | Ambience city night DPA semibinaural | Nimlos | https://freesound.org/people/Nimlos/sounds/454822/ | CC0 1.0 |
| ambience/harbor_gulls | harbour, seagulls-48k.wav | Further_Roman | https://freesound.org/people/Further_Roman/sounds/208074/ | CC0 1.0 |
| ambience/harbor | Harbor Ambience 2 | clif_creates | https://freesound.org/people/clif_creates/sounds/254130/ | CC0 1.0 |
| ambience/harbor_night | HARBOR AT NIGHT AMBIENCE | Elenalostale | https://freesound.org/people/Elenalostale/sounds/648656/ | CC0 1.0 |
| ambience/gulls | Seagulls_short.wav | Lydmakeren | https://freesound.org/people/Lydmakeren/sounds/510917/ | CC0 1.0 |
| ambience/gull_single | Seagull single call | steaq | https://freesound.org/people/steaq/sounds/263786/ | CC0 1.0 |
| ambience/foghorn | foghorn.mp3 | mlppeace | https://freesound.org/people/mlppeace/sounds/371290/ | CC0 1.0 |
| ambience/foghorn_2 | Foghorn_GoldenGateBridge_0312.wav | exuberate | https://freesound.org/people/exuberate/sounds/140898/ | CC0 1.0 |
| ambience/diner | NYC-diner-2-ambience-ambiance-by-EDLUNDART.wav | edlundart | https://freesound.org/people/edlundart/sounds/515719/ | CC0 1.0 |
| ambience/diner_2 | 120710 Diner, small restaurant, voices, cash register, dishes, voices, Blyth.wav | TRP | https://freesound.org/people/TRP/sounds/616602/ | CC0 1.0 |
| ambience/italian_restaurant | Italian Restaurant Atmosphere | magnesium1 | https://freesound.org/people/magnesium1/sounds/235404/ | CC0 1.0 |
| ambience/bar_crowd | Ambience_Bar_No_Music.wav | Dokuta_Gerovv | https://freesound.org/people/Dokuta_Gerovv/sounds/661686/ | CC0 1.0 |
| ambience/church_bells_chime | R30-18-Church Bell Chimes.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/480015/ | CC0 1.0 |
| ambience/church_bells_italy | 20220626 - Church bells - Aquileia Italy -  - Field-recording | peter1955 | https://freesound.org/people/peter1955/sounds/640934/ | CC0 1.0 |
| weapons/revolver_38_shot_01, weapons/revolver_38_shot_02 | Revolver calibre 38 - dois disparos | reishugo | https://freesound.org/people/reishugo/sounds/346905/ | CC0 1.0 |
| weapons/revolver_big_shot_01, weapons/revolver_big_shot_02, weapons/revolver_big_shot_03 | S19-05 big revolver shots.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/675641/ | CC0 1.0 |
| weapons/revolver_shot_01, weapons/revolver_shot_02, weapons/revolver_shot_03, weapons/revolver_shot_04 | Weapon_Revolver_Shots_Stereo.wav | Nox_Sound | https://freesound.org/people/Nox_Sound/sounds/541818/ | CC0 1.0 |
| weapons/revolver_reload | Clean Revolver Reload | Dredile | https://freesound.org/people/Dredile/sounds/177863/ | CC0 1.0 |
| weapons/revolver_reload_break | Revolver Reload Break 2 | tkane0512 | https://freesound.org/people/tkane0512/sounds/722902/ | CC0 1.0 |
| weapons/revolver_cock | Revolver Cocking.wav | ajoyce86 | https://freesound.org/people/ajoyce86/sounds/240698/ | CC0 1.0 |
| weapons/revolver_dry_fire_01, weapons/revolver_dry_fire_02, weapons/revolver_dry_fire_03 | Revolver Dryfire | AugustSandberg | https://freesound.org/people/AugustSandberg/sounds/508745/ | CC0 1.0 |
| weapons/shotgun_shot | Shotgun - Fire.wav | AbuNijmeh | https://freesound.org/people/AbuNijmeh/sounds/318973/ | CC0 1.0 |
| weapons/shotgun_shot_2 | Shotgun 02.wav | Clueless79 | https://freesound.org/people/Clueless79/sounds/544676/ | CC0 1.0 |
| weapons/tommy_gun_burst | R30-43-Rapid-Fire Machine Gun.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/486053/ | CC0 1.0 |
| weapons/ricochet_01, weapons/ricochet_02, weapons/ricochet_03, weapons/ricochet_04 | S25-16 Machine gun ricochets.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/675953/ | CC0 1.0 |
| combat/punch | Punch in the face | Huminaatio | https://freesound.org/people/Huminaatio/sounds/390462/ | CC0 1.0 |
| combat/punch_face | face punch.aif | makemebad | https://freesound.org/people/makemebad/sounds/95735/ | CC0 1.0 |
| combat/punch_body | Face/Body Being Punched | elynch0901 | https://freesound.org/people/elynch0901/sounds/464492/ | CC0 1.0 |
| combat/punch_set_01, combat/punch_set_02, combat/punch_set_03, combat/punch_set_04 | Face Punch, Body Impact, 4x | Kinoton | https://freesound.org/people/Kinoton/sounds/503277/ | CC0 1.0 |
| combat/punches_fight_old_01, combat/punches_fight_old_02, combat/punches_fight_old_03, combat/punches_fight_old_04 | R19-27-Big Fight Punches.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/483272/ | CC0 1.0 |
| combat/punch_and_fall | S03-14 Punch & body fall; short.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/675930/ | CC0 1.0 |
| combat/whoosh | Fast whoosh, bamboo swoosh through air, version 2 | zapsplat.com | https://freesound.org/people/zapsplat.com/sounds/719637/ | CC0 1.0 |
| combat/whoosh_2 | Swinging staff whoosh (strong) 04.wav | Nightflame | https://freesound.org/people/Nightflame/sounds/422513/ | CC0 1.0 |
| police/siren_mechanical_police_old | S06-04 Old mechanical police siren.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/675700/ | CC0 1.0 |
| police/siren_hand_cranked | G20-38-Hand Cranked Ambulance Siren.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438253/ | CC0 1.0 |
| police/siren_electromechanical | Real electro-mechanical fire siren | AudioPapkin | https://freesound.org/people/AudioPapkin/sounds/715561/ | CC0 1.0 |
| police/whistle_traffic | Police in traffic whistle | erosax | https://freesound.org/people/erosax/sounds/846254/ | CC0 1.0 |
| police/whistle | TEVENY_Manuel_2019_whistle.wav | iut_Paris8 | https://freesound.org/people/iut_Paris8/sounds/466801/ | CC0 1.0 |
| shops/shop_bell | shop_door_bell.wav | 3bagbrew | https://freesound.org/people/3bagbrew/sounds/57743/ | CC0 1.0 |
| shops/shop_bell_2 | Shop door bell.wav | 775noise | https://freesound.org/people/775noise/sounds/494565/ | CC0 1.0 |
| shops/shop_bell_3 | Shop Bell | NachtmahrTV | https://freesound.org/people/NachtmahrTV/sounds/556710/ | CC0 1.0 |
| shops/cash_register_old_01, shops/cash_register_old_02 | old cash register open and close with a bing | clubmydia+ | https://freesound.org/people/clubmydia+/sounds/584168/ | CC0 1.0 |
| shops/door_creak | Opening a creaking door | Ryding | https://freesound.org/people/Ryding/sounds/125957/ | CC0 1.0 |
| shops/door_creak_heavy | Heavy Door Creaking_05.wav | rambler52 | https://freesound.org/people/rambler52/sounds/455324/ | CC0 1.0 |
| shops/coins | Coins in the machine.wav | ArnyDnD | https://freesound.org/people/ArnyDnD/sounds/232557/ | CC0 1.0 |
| shops/coin_drop | Coin_C_07 | cabled_mess | https://freesound.org/people/cabled_mess/sounds/350875/ | CC0 1.0 |
| misc/typewriter_loop | Typewriter snippet 01 mono [loop] | cabled_mess | https://freesound.org/people/cabled_mess/sounds/360603/ | CC0 1.0 |
| misc/typewriter_bell | Typewriter Bell.wav | ramsamba | https://freesound.org/people/ramsamba/sounds/318687/ | CC0 1.0 |
| misc/flashbulb | Flashbulb heavy | schots | https://freesound.org/people/schots/sounds/382732/ | CC0 1.0 |
| misc/telephone_ring_old_01, misc/telephone_ring_old_02 | R20-21-Telephone Rings - Metal Bell.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/483339/ | CC0 1.0 |
