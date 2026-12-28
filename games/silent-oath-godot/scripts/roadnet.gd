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
var adj := {}                    # node id -> [[neighbour id, length]] (all streets, for police routing)
var _path_cache := {}
var _vis_t := 0.0
var focus: Node3D                # the player: signals far from it stop updating and hide (city expansion)

func build() -> void:
	for id in CityLayout.NODES:
		out_lanes[id] = []
		var h := 0.0
		for e in CityLayout.EDGES:
			if e[0] == id or e[1] == id:
				h = maxf(h, float(e[2]))
		node_half[id] = h + 2.0
	for id in CityLayout.NODES:
		adj[id] = []
	for e in CityLayout.EDGES:
		var tr := CityLayout.edge_traffic(e)
		_add_lane(e[0], e[1], e[2], e[3], tr)
		_add_lane(e[1], e[0], e[2], e[3], tr)
		var L: float = (CityLayout.NODES[e[0]] as Vector3).distance_to(CityLayout.NODES[e[1]])
		adj[e[0]].append([e[1], L])
		adj[e[1]].append([e[0], L])
	var k := 0
	for id in CityLayout.LIGHTS:
		lights[id] = {"t": float(k) * 5.0, "heads": []}
		k += 1
		_build_signal(id)

func _add_lane(f: String, t: String, half: float, nm: String, traffic := true) -> void:
	var pa: Vector3 = CityLayout.NODES[f]
	var pb: Vector3 = CityLayout.NODES[t]
	var d := (pb - pa).normalized()
	var right := Vector3(-d.z, 0, d.x).normalized()
	var off := half * 0.5 if half < 9.0 else half * 0.32   # the wide Corso: inner lane of two
	var a := pa + d * float(node_half[f]) + right * off
	var b := pb - d * float(node_half[t]) + right * off
	var lane := {"half": half, "from": f, "to": t, "a": a, "b": b, "dir": d, "len": a.distance_to(b), "name": nm, "axis": 0 if absf(d.z) > absf(d.x) else 1, "right": right, "traffic": traffic}
	lanes.append(lane)
	out_lanes[f].append(lanes.size() - 1)

func lane_point(li: int, s: float) -> Vector3:
	var l: Dictionary = lanes[li]
	return (l["a"] as Vector3) + (l["dir"] as Vector3) * s

## Next lane after arriving at the end of lane `li` (never a U-turn unless it is a dead end; never onto a
## street without through traffic, such as the old Via Lucella or the Duomo Quarter's vicoli).
func pick_next(li: int, rng: RandomNumberGenerator) -> int:
	var l: Dictionary = lanes[li]
	var opts: Array = []
	for o in out_lanes[l["to"]]:
		if lanes[o]["to"] != l["from"] and lanes[o]["traffic"]:
			opts.append(o)
	if opts.is_empty():
		for o in out_lanes[l["to"]]:
			if lanes[o]["traffic"]:
				opts.append(o)
	if opts.is_empty():
		for o in out_lanes[l["to"]]:
			opts.append(o)
	return opts[rng.randi() % opts.size()]

## Lanes that carry traffic (spawn / relocation candidates).
func traffic_lanes() -> Array:
	var out: Array = []
	for i in lanes.size():
		if lanes[i]["traffic"] and float(lanes[i]["len"]) > 12.0:
			out.append(i)
	return out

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
	_vis_t -= dt
	var fp = focus.global_position if focus and is_instance_valid(focus) else null
	var vis_pass := _vis_t <= 0.0
	if vis_pass:
		_vis_t = 0.5
	for id in lights:
		lights[id]["t"] = float(lights[id]["t"]) + dt
		var near := true
		if fp != null:
			near = (CityLayout.NODES[id] as Vector3).distance_to(fp) < 240.0
		if vis_pass:
			for h in lights[id]["heads"]:
				(h as Node3D).visible = near
		if not near:
			continue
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
		if id.begins_with("X"):
			# new city (city_plan.gd): the post stands on the approach's own sidewalk, 1.8 m in from its kerb and
			# behind the crossing street's sidewalk, instead of on the corner where cars cutting a right turn
			# climbed onto it (Stadium District drivetest, 2026-12-27)
			var cross := 0.0
			for e in CityLayout.EDGES:
				if (e[0] == id or e[1] == id) and absf((CityLayout.NODES[e[1] if e[0] == id else e[0]] - c).normalized().dot(d)) < 0.5:
					cross = maxf(cross, float(e[2]))
			p = c - d * (cross + 3.5 + 2.0) + r * (float(l["half"]) + 1.8)
		var tl := TrafficLight3D.new()
		tl.axis = int(l["axis"])
		add_child(tl)
		tl.global_position = Vector3(p.x, CityLayout.CURB_H + c.y, p.z)
		tl.rotation.y = atan2(-d.x, -d.z)     # head faces the oncoming drivers
		lights[id]["heads"].append(tl)

## Nearest graph node to a position.
func nearest_node(p: Vector3) -> String:
	var best := ""
	var bd := INF
	for id in CityLayout.NODES:
		var n: Vector3 = CityLayout.NODES[id]
		var d := Vector2(n.x, n.z).distance_to(Vector2(p.x, p.z))
		if d < bd:
			bd = d
			best = id
	return best

## Shortest node path (Dijkstra over the street graph, cached per pair).
func path(from_id: String, to_id: String) -> Array:
	var key := from_id + "|" + to_id
	if _path_cache.has(key):
		return _path_cache[key]
	var dist := {from_id: 0.0}
	var prev := {}
	var open := [from_id]
	var done := {}
	while not open.is_empty():
		var bi := 0
		for i in range(1, open.size()):
			if float(dist[open[i]]) < float(dist[open[bi]]):
				bi = i
		var u: String = open[bi]
		open.remove_at(bi)
		if u == to_id:
			break
		done[u] = true
		for nb in adj.get(u, []):
			var v: String = nb[0]
			if done.has(v):
				continue
			var nd: float = float(dist[u]) + float(nb[1])
			if not dist.has(v) or nd < float(dist[v]):
				dist[v] = nd
				prev[v] = u
				if not open.has(v):
					open.append(v)
	var out := [to_id]
	var cur := to_id
	while prev.has(cur):
		cur = prev[cur]
		out.push_front(cur)
	var res: Array = out if out[0] == from_id else [to_id]
	if _path_cache.size() > 4000:
		_path_cache.clear()
	_path_cache[key] = res
	return res
