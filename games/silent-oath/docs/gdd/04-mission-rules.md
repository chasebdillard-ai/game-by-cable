## Mission design rules

1. **Start and end in the open world.** Missions begin from a giver in the world (or a payphone call) and end with the player back in free roam, with no loading screen where avoidable.
2. **Checkpoints** at least every 5 minutes and before every set piece; restart costs nothing.
3. **Travel is at most 25% of mission time.** Long drives carry dialogue; the player can skip with a taxi after the first attempt.
4. **Every mission teaches or twists.** Each one introduces a mechanic, a variant of one, or a new place. No two consecutive missions share the same main gameplay type.
5. **Both cameras.** Every mission is tested start to finish in first person and in third person.
6. **Fair fail states.** Clear warnings before failure (the target is getting away, the van is low on fuel). Instant-fail stealth is used at most twice in the story, and always with a checkpoint right before.
7. **Player choice of approach** in at least half of combat missions (quiet, loud, or clever: disguise, bribe, distraction).
8. **Set piece per mission.** One memorable moment (listed in the mission tables), budgeted in advance.
9. **Weather and time** are part of the design: missions lock them only when the drama needs it (section 6.5).
10. **Consequences carry.** Choices, deaths and ownership changes persist; the newspaper and radio report them the next morning.
11. **Difficulty:** Normal targets 1.3 attempts on average per mission; any mission with a median above 2 attempts in playtests is reworked.
12. **Accessibility:** every timed objective respects the slower-timers option; every mini-game has a skip after two failures.

## Dialogue and narrative tools

| Tool | Use |
|---|---|
| **ink** (inkle, MIT license) with the inkjs runtime | All branching dialogue, phone calls, interrogations; variables mirror Honor, Respect, choices and endings |
| Inky editor | Writers author and test branches without the game |
| Mission scripts (TypeScript state machines) | Objectives, triggers, spawns, checkpoints; call ink knots for dialogue |
| Bark system | Ambient lines chosen by context tags (weather, district, heat, outfit, time, Honor) with cooldowns so lines rarely repeat |
| Cutscenes | In-engine, using a timeline (camera tracks, animation clips, facial capture, audio); skippable; letterbox optional |
| Subtitles and localization | Every line has a string id and speaker id; exported to ICU MessageFormat files (section 32) |
| Reactive world text | Newspaper headlines and WPVN news scripts are generated from story flags and recent player actions using templates |
| Narrative QA | A script graph export checks every branch reaches an end, and flags lines with no VO or no translation |
