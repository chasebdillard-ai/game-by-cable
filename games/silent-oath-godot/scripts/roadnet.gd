class_name RoadNet
extends Node3D
## Lanes and traffic signals for the street graph in layout.gd. Right-hand traffic.
## A lane is one direction of one street, from the stop line after node `from` to the stop line before
## node `to`. Signals: phase 0 = traffic running along Z has green, phase 1 = along X.

const GREEN := 12.0
const YELLOW := 3.0
const ALL_RED := 1.5

var lanes: Array = []            # Array of Dictionary {from, to, a, b, dir, len, name, axis}
var out_lanes := {}              # node id -> [lane index]
var lights := {}                 # node id -> {t, heads: [TrafficLight3D...]}
var node_half := {}              # node id -> clearance from centre to the stop line

func build() -> void:
	for id in CityLayout.NODES:
		out_lanes[id] = []
		var h := 0.0
		for e in CityLayout.EDGES:
			if e[0] == id or e[1] == id:
				h = maxf(h, float(e[2]))
		node_half[id] = h + 2.0
	for e in CityLayout.EDGES:
		_add_lane(e[0], e[1], e[2], e[3])
		_add_lane(e[1], e[0], e[2], e[3])
	var k := 0
	for id in CityLayout.LIGHTS:
		lights[id] = {"t": float(k) * 5.0, "heads": []}
		k += 1
		_build_signal(id)

func _add_lane(f: String, t: String, half: float, nm: String) -> void:
	var pa: Vector3 = CityLayout.NODES[f]
	var pb: Vector3 = CityLayout.NODES[t]
	var d := (pb - pa).normalized()
	var right := Vector3(-d.z, 0, d.x)
	var off := half * 0.5
	var a := pa + d * float(node_half[f]) + right * off
	var b := pb - d * float(node_half[t]) + right * off
	var lane := {"from": f, "to": t, "a": a, "b": b, "dir": d, "len": a.distance_to(b), "name": nm, "axis": 0 if absf(d.z) > absf(d.x) else 1, "right": right}
	lanes.append(lane)
	out_lanes[f].append(lanes.size() - 1)

func lane_point(li: int, s: float) -> Vector3:
	var l: Dictionary = lanes[li]
	return (l["a"] as Vector3) + (l["dir"] as Vector3) * s

## Next lane after arriving at the end of lane `li` (never a U-turn unless it is a dead end).
func pick_next(li: int, rng: RandomNumberGenerator) -> int:
	var l: Dictionary = lanes[li]
	var opts: Array = []
	for o in out_lanes[l["to"]]:
		if lanes[o]["to"] != l["from"]:
			opts.append(o)
	if opts.is_empty():
		for o in out_lanes[l["to"]]:
			opts.append(o)
	return opts[rng.randi() % opts.size()]

## Signal state for a car on lane `li` approaching its end: "green", "yellow" or "red".
func signal_for(li: int) -> String:
	var l: Dictionary = lanes[li]
	if not lights.has(l["to"]):
		return "green"
	return _state(l["to"], int(l["axis"]))

func _state(node: String, axis: int) -> String:
	var cyc := (GREEN + YELLOW + ALL_RED) * 2.0
	var t := fmod(float(lights[node]["t"]), cyc)
	var half := GREEN + YELLOW + ALL_RED
	var phase := 0 if t < half else 1
	var lt := t - phase * half
	if phase != axis:
		return "red"
	if lt < GREEN:
		return "green"
	if lt < GREEN + YELLOW:
		return "yellow"
	return "red"

func _process(dt: float) -> void:
	for id in lights:
		lights[id]["t"] = float(lights[id]["t"]) + dt
		for h in lights[id]["heads"]:
			(h as TrafficLight3D).show_state(_state(id, (h as TrafficLight3D).axis))

func _build_signal(id: String) -> void:
	var c: Vector3 = CityLayout.NODES[id]
	var h: float = node_half[id] - 1.2
	# one post on each corner (the near-right corner of each approach), heads facing the approach
	for li in range(lanes.size()):
		var l: Dictionary = lanes[li]
		if l["to"] != id:
			continue
		var d: Vector3 = l["dir"]
		var r: Vector3 = l["right"]
		var p := c - d * h + r * (h + 0.3)
		var tl := TrafficLight3D.new()
		tl.axis = int(l["axis"])
		add_child(tl)
		tl.global_position = Vector3(p.x, CityLayout.CURB_H, p.z)
		tl.rotation.y = atan2(-d.x, -d.z)     # head faces the oncoming drivers
		lights[id]["heads"].append(tl)

## Nearest graph node to a position.
func nearest_node(p: Vector3) -> String:
	var best := ""
	var bd := INF
	for id in CityLayout.NODES:
		var d := (CityLayout.NODES[id] as Vector3).distance_to(Vector3(p.x, 0, p.z))
		if d < bd:
			bd = d
			best = id
	return best

## Shortest node path (Dijkstra over the few edges).
func path(from_id: String, to_id: String) -> Array:
	var dist := {from_id: 0.0}
	var prev := {}
	var open := [from_id]
	while not open.is_empty():
		open.sort_custom(func(x, y): return dist[x] < dist[y])
		var u: String = open.pop_front()
		if u == to_id:
			break
		for e in CityLayout.EDGES:
			var v := ""
			if e[0] == u:
				v = e[1]
			elif e[1] == u:
				v = e[0]
			else:
				continue
			var nd: float = dist[u] + (CityLayout.NODES[u] as Vector3).distance_to(CityLayout.NODES[v])
			if not dist.has(v) or nd < dist[v]:
				dist[v] = nd
				prev[v] = u
				if not open.has(v):
					open.append(v)
	var out := [to_id]
	var cur := to_id
	while prev.has(cur):
		cur = prev[cur]
		out.push_front(cur)
	return out if out[0] == from_id else [to_id]
