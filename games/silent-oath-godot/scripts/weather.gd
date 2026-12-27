class_name Weather
extends RefCounted
## Weather states on top of the day/night cycle: clear, overcast, rain, fog (and storm = heavy rain).
## Each state is a set of targets; the World eases toward them over ~a minute of real time, and a new
## state is rolled every few in-game hours (weighted toward Porto Vero's damp autumn).

const STATES := {
	#            cloud, rain, fog, wind
	"clear":    [0.05, 0.0, 0.0, 0.2],
	"overcast": [0.85, 0.0, 0.15, 0.4],
	"rain":     [1.0, 0.75, 0.25, 0.6],
	"storm":    [1.0, 1.0, 0.35, 1.0],
	"fog":      [0.6, 0.0, 1.0, 0.05],
}
const ORDER := ["clear", "overcast", "rain", "fog", "storm"]
const WEIGHTS := {"clear": 3.0, "overcast": 3.0, "rain": 2.5, "fog": 1.2, "storm": 0.6}

var state := "clear"
var cloud := 0.05
var rain := 0.0
var fog := 0.0
var wind := 0.2
var next_change_h := 6.0          # in-game hours until the next roll
var _rng := RandomNumberGenerator.new()

func set_state(s: String, instant := false) -> void:
	state = s
	if instant:
		var t: Array = STATES[s]
		cloud = t[0]
		rain = t[1]
		fog = t[2]
		wind = t[3]

func cycle() -> String:
	var i := (ORDER.find(state) + 1) % ORDER.size()
	set_state(ORDER[i])
	next_change_h = 8.0
	return state

func update(dt: float, game_hours: float) -> void:
	next_change_h -= game_hours
	if next_change_h <= 0.0:
		next_change_h = _rng.randf_range(3.0, 9.0)
		var total := 0.0
		for k in WEIGHTS:
			total += WEIGHTS[k]
		var r := _rng.randf() * total
		for k in WEIGHTS:
			r -= WEIGHTS[k]
			if r <= 0.0:
				set_state(k)
				break
	var t: Array = STATES[state]
	var k := clampf(dt / 40.0, 0.0, 1.0)
	cloud = lerpf(cloud, t[0], k * 1.5)
	rain = move_toward(rain, t[1], dt / 30.0)
	fog = lerpf(fog, t[2], k)
	wind = lerpf(wind, t[3], k)

func label() -> String:
	match state:
		"clear": return "CLEAR"
		"overcast": return "OVERCAST"
		"rain": return "RAIN"
		"storm": return "STORM"
		"fog": return "FOG"
	return ""
