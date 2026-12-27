class_name FirstFavor
extends RefCounted
## Oath Keeper Pack bonus mission "The First Favor" — December 1953, before the main story. Renzo, home on ten days'
## leave after the Korean armistice, gets back the gold pocket watch Gino lost in a crooked card game at the Harbor Bar.
## (Pop is still alive here; in the main story he dies in August 1954.) Twelve voiced lines (ElevenLabs, cast voices),
## scenes firstFavor_* in data/mission_lines.json. Started from the gold-star marker next to Valli Motors
## (scripts/oath_pack.gd); never part of the 22-mission story order, so it changes no story progress.

const ID := "firstFavor"
const DEF := [ID, "The First Favor", "Gino Valli", "G", "Valli Motors", Vector3(140, 0.15, -40), 250, "1953 · PROLOGUE · OATH KEEPER PACK"]

## Where the gold-star marker (and Gino, during the mission) stands: three metres along the Valli Motors front.
static func start_pos(m: Missions) -> Vector3:
	var p: Vector3 = m.P("Valli Motors", Vector3(140, 0.15, -40))
	var y := m.yaw_of("Valli Motors")
	var fwd := Vector3(sin(y), 0, cos(y))
	var side := Vector3(fwd.z, 0, -fwd.x)
	return m.ground(p - fwd * 1.2 + side * 3.0)

static func steps(m: Missions) -> Array:
	var gp := start_pos(m)
	var vy := m.yaw_of("Valli Motors")
	var hb: Vector3 = m.P("Harbor Bar", Vector3(60, 0.15, 72))
	var y := m.yaw_of("Harbor Bar")
	var fwd := Vector3(sin(y), 0, cos(y))
	var side := Vector3(fwd.z, 0, -fwd.x)
	var out := -fwd * 2.6
	return [
		{"t": "hour", "h": 20.6}, {"t": "weather", "state": "overcast"},
		{"t": "say", "scene": "firstFavor_intro"},
		{"t": "npc", "key": "gino", "name": "Gino", "avatar": "Male_Adult_02", "at": gp + Vector3(0, 0, 0.6), "yaw": vy + PI, "protect": true},
		{"t": "say", "scene": "firstFavor_gino", "face": "gino"},
		{"t": "npc", "key": "slick", "name": "Slick", "avatar": "Business_Male_05", "at": hb + out + side * 1.4, "yaw": y + PI, "hat": "fedora"},
		{"t": "goto", "at": hb + out, "r": 3.0, "obj": "Get Pop's gold watch back from Slick at the Harbor Bar on Pier Row"},
		{"t": "say", "scene": "firstFavor_bar", "face": "slick"},
		{"t": "fight", "n": 2, "extra": "slick", "at": hb + out, "spread": 3.0, "ko": true, "hp": 60.0, "name": "Slick's muscle", "obj": "Teach Slick's table some manners (%d/%d)"},
		{"t": "pickup", "at": m.ground(hb + out + side * 1.4), "label": "Take Pop's gold watch", "toast": "Pop's gold pocket watch recovered"},
		{"t": "say", "scene": "firstFavor_watch", "always": true},
		{"t": "goto", "at": gp, "r": 3.0, "obj": "Bring the watch back to Gino at Valli Motors"},
		{"t": "say", "scene": "firstFavor_outro", "always": true, "face": "gino"},
	]
