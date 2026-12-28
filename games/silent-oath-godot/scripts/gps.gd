class_name Gps
extends Node
## Map + GPS (2026-12-27): the street graph, the points of interest drawn as emblems on the full map
## and the minimap, the player's waypoint, and an A* route along the streets to the current destination.
##
## Destination priority: a mission objective sets the route automatically whenever it changes; the
## player can override it with a waypoint (map: click / tap / A on a spot or an emblem; the same spot
## again clears it). When the mission objective ends, a mission-set route clears itself.
## The route is recomputed when Renzo strays from it (> STRAY m) or the destination moves.
## While driving, chevrons on the road show the next stretch (Settings.gps_road).

const STRAY := 9.0
const ROAD_AHEAD := 70.0

## Street graph: intersections and dead ends (CityLayout.NODES plus the west ends, the quay and the piers).
## Edges: [a, b, street name]. Everything a car or Renzo can follow.
var nodes := {}
var edges: Array = []
var adj := {}

## Points of interest: [{name, kind, pos, label}] (label = initials for mission givers)
var pois: Array = []

var world: Node
var waypoint = null                 # Vector3 or null (player-set)
var waypoint_name := ""
var dest = null                     # Vector3 or null (what the route leads to)
var dest_source := ""               # "mission" | "player" | ""
var route: PackedVector3Array = PackedVector3Array()
var _last_mission_t = null
var _recalc_t := 0.0
var _road: MeshInstance3D
var _road_mesh: ImmediateMesh
var _road_t := 0.0
var _road_on := false

const KINDS := {
	# kind: [legend name, colour]
	"giver": ["Mission giver", Color(0.93, 0.72, 0.36)],
	"objective": ["Objective", Color(0.85, 0.22, 0.16)],
	"waypoint": ["Your waypoint", Color(0.3, 0.78, 0.85)],
	"hideout": ["Hideout garage", Color(0.45, 0.5, 0.42)],
	"home": ["Renzo's room", Color(0.62, 0.36, 0.22)],
	"trattoria": ["Trattoria", Color(0.55, 0.12, 0.1)],
	"gym": ["Boxing gym", Color(0.3, 0.3, 0.55)],
	"club": ["Club / bar", Color(0.52, 0.18, 0.42)],
	"diner": ["Diner", Color(0.2, 0.52, 0.55)],
	"gas": ["Gas station", Color(0.78, 0.36, 0.1)],
	"church": ["Church", Color(0.35, 0.32, 0.28)],
	"police": ["Police precinct", Color(0.13, 0.2, 0.42)],
	"shop": ["Shop", Color(0.3, 0.42, 0.26)],
	"landmark": ["Landmark", Color(0.5, 0.44, 0.3)],
	# city expansion (2026-12-27)
	"theater": ["Theatre / drive-in", Color(0.62, 0.14, 0.2)],
	"market": ["Market", Color(0.42, 0.5, 0.18)],
	"stadium": ["Stadium", Color(0.18, 0.42, 0.3)],
	"beach": ["Beach / pier", Color(0.2, 0.48, 0.66)],
	"motel": ["Motel", Color(0.75, 0.3, 0.45)],
	"overlook": ["Overlook", Color(0.36, 0.46, 0.22)],
	"rail": ["Rail yard / works", Color(0.38, 0.34, 0.3)],
}
const CLUBS := ["Club Corallo", "The Alabaster Room", "Harbor Bar", "Caffè Napoli"]
const LANDMARKS := ["Torre Bianca", "Piazza Santa Lucella", "Bank of Porto Vero", "Cinema Odeon", "Hotel Esperia", "Union Hall Local 54", "Porto Wire & Telegraph", "Pier 9", "Pier 8"]

func setup(w: Node) -> void:
	world = w
	_build_graph()
	_build_pois()
	_road_mesh = ImmediateMesh.new()
	_road = MeshInstance3D.new()
	_road.name = "GpsRoad"
	_road.mesh = _road_mesh
	_road.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.98, 0.78, 0.38, 0.42)
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.vertex_color_use_as_albedo = true
	m.render_priority = 1
	_road.material_override = m
	world.add_child(_road)

# ------------------------------------------------------------------------------------------- graph
func _build_graph() -> void:
	for k in CityLayout.NODES:
		nodes[k] = CityLayout.NODES[k]
	for e in CityLayout.EDGES:
		edges.append([e[0], e[1], e[3], float(e[2])])
	var qz := (CityLayout.S_Z + CityLayout.WIDE_HALF + CityLayout.QUAY_Z) * 0.5
	nodes["W"] = Vector3(Street.X_WEST + 4.0, 0, 0)
	nodes["NW"] = Vector3(CityLayout.STUB_X + 4.0, 0, CityLayout.N_Z)
	nodes["SW"] = Vector3(CityLayout.STUB_X + 4.0, 0, CityLayout.S_Z)
	nodes["Q0"] = Vector3(CityLayout.STUB_X + 4.0, 0, qz)
	nodes["Q9"] = Vector3(36, 0, qz)
	nodes["Q1"] = Vector3(63, 0, qz)
	nodes["Q8"] = Vector3(116, 0, qz)
	nodes["Q2"] = Vector3(150, 0, qz)
	nodes["P9"] = Vector3(36, 0, 146)
	nodes["P8"] = Vector3(116, 0, 136)
	edges.append_array([
		["NW", "N1", "Garment Mile", 6.0], ["SW", "S1", "Pier Row", 6.0],
		["Q0", "Q9", "the quay", 6.0], ["Q9", "Q1", "the quay", 6.0], ["Q1", "Q8", "the quay", 6.0], ["Q8", "Q2", "the quay", 6.0],
		["SW", "Q0", "the quay", 6.0], ["S1", "Q1", "the quay", 6.0],
		["Q9", "P9", "Pier 9", 6.0], ["Q8", "P8", "Pier 8", 6.0],
	])
	for k in nodes:
		adj[k] = []
	for i in edges.size():
		var e: Array = edges[i]
		adj[e[0]].append([e[1], i])
		adj[e[1]].append([e[0], i])

## Nearest point on the street graph to `p`: [point, edge index, t along a->b]
func snap(p: Vector3) -> Array:
	var best := [Vector3.ZERO, -1, 0.0]
	var bd := INF
	var q := Vector3(p.x, 0, p.z)
	for i in edges.size():
		var a: Vector3 = nodes[edges[i][0]]
		var b: Vector3 = nodes[edges[i][1]]
		var ab := b - a
		var ab2 := Vector3(ab.x, 0, ab.z)
		var t := clampf((q - Vector3(a.x, 0, a.z)).dot(ab2) / maxf(ab2.length_squared(), 0.001), 0.0, 1.0)
		var c := a + ab * t
		var d := Vector2(c.x, c.z).distance_to(Vector2(q.x, q.z))
		if d < bd:
			bd = d
			best = [c, i, t]
	return best

## A* from `from` to `to` over the street graph (both snapped onto their nearest street).
## Returns the polyline [from, on-street point, intersections..., on-street point, to].
func compute(from: Vector3, to: Vector3) -> PackedVector3Array:
	var out := PackedVector3Array()
	var s := snap(from)
	var g := snap(to)
	var sp: Vector3 = s[0]
	var gp: Vector3 = g[0]
	out.append(Vector3(from.x, 0, from.z))
	if int(s[1]) == int(g[1]) or int(s[1]) < 0 or int(g[1]) < 0:
		out.append(sp)
		out.append(gp)
		out.append(Vector3(to.x, 0, to.z))
		return _clean(out)
	var se: Array = edges[s[1]]
	var ge: Array = edges[g[1]]
	# virtual start S joins both ends of its edge; virtual goal G is reached from both ends of its edge
	var gcost := {}
	gcost[ge[0]] = gp.distance_to(nodes[ge[0]])
	gcost[ge[1]] = gp.distance_to(nodes[ge[1]])
	var dist := {}
	var prev := {}
	var open: Array = []
	for n in [se[0], se[1]]:
		dist[n] = sp.distance_to(nodes[n])
		prev[n] = "S"
		open.append(n)
	var best_goal := ""
	var best_total := INF
	var closed := {}
	while not open.is_empty():
		# pop lowest f = g + h (h = straight-line distance to the goal point: admissible)
		var bi := 0
		var bf := INF
		for i in open.size():
			var f: float = float(dist[open[i]]) + (nodes[open[i]] as Vector3).distance_to(gp)
			if f < bf:
				bf = f
				bi = i
		var u: String = open[bi]
		open.remove_at(bi)
		if bf >= best_total:
			break
		closed[u] = true
		if gcost.has(u):
			var tot: float = float(dist[u]) + float(gcost[u])
			if tot < best_total:
				best_total = tot
				best_goal = u
		for nb in adj[u]:
			var v: String = nb[0]
			if closed.has(v):
				continue
			var nd: float = float(dist[u]) + (nodes[u] as Vector3).distance_to(nodes[v])
			if not dist.has(v) or nd < float(dist[v]):
				dist[v] = nd
				prev[v] = u
				if not open.has(v):
					open.append(v)
	var chain: Array = []
	var cur := best_goal
	while cur != "" and cur != "S":
		chain.push_front(nodes[cur])
		cur = prev.get(cur, "")
	out.append(sp)
	for c in chain:
		out.append(c)
	out.append(gp)
	out.append(Vector3(to.x, 0, to.z))
	return _clean(out)

func _clean(pts: PackedVector3Array) -> PackedVector3Array:
	var o := PackedVector3Array()
	for p in pts:
		if o.is_empty() or o[o.size() - 1].distance_to(p) > 0.5:
			o.append(p)
	return o

## Distance from `p` to the route polyline.
func off_route(p: Vector3) -> float:
	if route.size() < 2:
		return INF
	var q := Vector3(p.x, 0, p.z)
	var bd := INF
	for i in route.size() - 1:
		var a := route[i]
		var ab := route[i + 1] - a
		var t := clampf((q - a).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
		bd = minf(bd, (a + ab * t).distance_to(q))
	return bd

func route_length() -> float:
	var l := 0.0
	for i in route.size() - 1:
		l += route[i].distance_to(route[i + 1])
	return l

# ------------------------------------------------------------------------------------------- POIs
static func initials(n: String) -> String:
	var parts: Array = []
	for w in n.split(" ", false):
		if w in ["Don", "Donna", "Uncle", "the", "The"]:
			continue
		parts.append(w)
	if parts.is_empty():
		return "?"
	if parts.size() == 1:
		return String(parts[0]).substr(0, 1).to_upper()
	return (String(parts[0]).substr(0, 1) + String(parts[parts.size() - 1]).substr(0, 1)).to_upper()

static func kind_of(n: String) -> String:
	if n == "Hideout":
		return "hideout"
	if n == "Pensione Lucia":
		return "home"
	if n == "Trattoria Da Marco" or n == "Pizzeria Vesuvio":
		return "trattoria"
	if n.contains("Boxing"):
		return "gym"
	if n in CLUBS:
		return "club"
	if n.contains("Diner"):
		return "diner"
	if n.contains("Gasoline"):
		return "gas"
	if n == "Santa Lucella":
		return "church"
	if n.contains("Precinct"):
		return "police"
	if n in LANDMARKS:
		return "landmark"
	if n in Street.SHOP_NAMES or n in District.PORTO_NAMES or n in District.GARMENT_NAMES or n in District.PIER_NAMES:
		return "shop"
	return ""

func _build_pois() -> void:
	pois.clear()
	var add := func(n: String, k: String, p: Vector3) -> void:
		pois.append({"name": n, "kind": k, "pos": Vector3(p.x, 0, p.z), "label": ""})
	var seen := {}
	for src in [world.street.places, world.district.places]:
		for n in src:
			if String(n).ends_with("(inside)") or seen.has(n):
				continue
			var k := kind_of(n)
			if k == "":
				continue
			seen[n] = true
			add.call(n, k, (src[n] as Array)[0])
	var tr: Dictionary = world.street.trattoria
	if not tr.is_empty():
		add.call("Trattoria Da Marco", "trattoria", (tr["xf"] as Transform3D) * Vector3(float(tr["door_x"]), 0, -1.3))
	if not seen.has("Pier 9"):
		add.call("Pier 9", "landmark", Vector3(36, 0, 112))
	if not seen.has("Pier 8"):
		add.call("Pier 8", "landmark", Vector3(116, 0, 112))
	if not seen.has("9th Precinct"):
		add.call("9th Precinct", "police", Police.PRECINCT)
	# city expansion: landmarks, diners, gas stations, precincts, motels... of the new districts
	for p in CityPlan.get_plan().pois:
		if not seen.has(p["name"]):
			seen[p["name"]] = true
			pois.append({"name": p["name"], "kind": p["kind"], "pos": Vector3((p["pos"] as Vector3).x, 0, (p["pos"] as Vector3).z), "label": ""})

## POIs plus the live ones (next mission giver, active objective, waypoint) for drawing.
func live_pois() -> Array:
	var out := pois.duplicate()
	var ms = world.missions
	if ms:
		if ms.active == "":
			var d: Array = ms.next_def()
			if not d.is_empty():
				out.append({"name": "%s — %s" % [d[2], d[1]], "kind": "giver", "pos": ms.start_pos(d), "label": initials(d[2])})
		var t = ms.target_pos()
		if t != null:
			out.append({"name": "Objective", "kind": "objective", "pos": t, "label": ""})
	if waypoint != null:
		out.append({"name": waypoint_name if waypoint_name != "" else "Waypoint", "kind": "waypoint", "pos": waypoint, "label": ""})
	return out

# ------------------------------------------------------------------------------------------- destination
## Player waypoint: toggles off when set again on (nearly) the same spot. Returns true if now set.
func toggle_waypoint(p: Vector3, nm := "") -> bool:
	if waypoint != null and Vector2(p.x, p.z).distance_to(Vector2(waypoint.x, waypoint.z)) < 4.0:
		clear_waypoint()
		return false
	waypoint = Vector3(p.x, 0, p.z)
	waypoint_name = nm
	_set_dest(waypoint, "player")
	return true

func clear_waypoint() -> void:
	waypoint = null
	waypoint_name = ""
	if dest_source == "player":
		_set_dest(null, "")

func _set_dest(p, src: String) -> void:
	dest = p
	dest_source = src
	_recalc_t = 0.0
	if p == null:
		route = PackedVector3Array()
	else:
		_recalc()

func _here() -> Vector3:
	var pl = world.player
	if pl == null:
		return Vector3.ZERO
	return (pl.vehicle as Node3D).global_position if pl.vehicle else (pl as Node3D).global_position

func _recalc() -> void:
	if dest == null:
		route = PackedVector3Array()
		return
	route = compute(_here(), dest)

func _process(dt: float) -> void:
	if world == null or world.player == null:
		return
	# missions set the route automatically
	var ms = world.missions
	var t = ms.target_pos() if ms else null
	if t != null and (_last_mission_t == null or (t as Vector3).distance_to(_last_mission_t) > 3.0):
		_set_dest(t, "mission")
	elif t == null and _last_mission_t != null and dest_source == "mission":
		_set_dest(waypoint, "player" if waypoint != null else "")
	elif t != null and dest_source == "mission" and dest != null and (t as Vector3).distance_to(dest) > 0.5:
		dest = t                        # moving objective (tail / chase): follow it
	_last_mission_t = t
	if dest == null:
		_draw_road(false)
		return
	var here := _here()
	# arrived at a player waypoint: clear it
	if dest_source == "player" and Vector2(here.x, here.z).distance_to(Vector2(dest.x, dest.z)) < 6.0:
		clear_waypoint()
		_draw_road(false)
		return
	_recalc_t -= dt
	if _recalc_t <= 0.0 or off_route(here) > STRAY:
		_recalc_t = 2.0
		_recalc()
	_road_t -= dt
	var want: bool = world.player.vehicle != null and Settings.gps_road
	if _road_t <= 0.0 or want != _road_on:
		_road_t = 0.15
		_road_on = want
		_draw_road(want)

# ------------------------------------------------------------------------------------------- road arrows
## Subtle chevrons on the road along the next ROAD_AHEAD metres of the route (driving only).
func _draw_road(on: bool) -> void:
	_road_mesh.clear_surfaces()
	if not on or route.size() < 2:
		return
	var here := _here()
	# start at the point of the route nearest the car
	var bi := 0
	var bt := 0.0
	var bd := INF
	for i in route.size() - 1:
		var a := route[i]
		var ab := route[i + 1] - a
		var tt := clampf((Vector3(here.x, 0, here.z) - a).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
		var d := (a + ab * tt).distance_to(Vector3(here.x, 0, here.z))
		if d < bd:
			bd = d
			bi = i
			bt = tt
	var pts: Array = [route[bi].lerp(route[bi + 1], bt)]
	for i in range(bi + 1, route.size()):
		pts.append(route[i])
	var verts: Array = []
	var cols: Array = []
	var walked := 0.0
	var s := 6.0                       # first chevron a little ahead of the bonnet
	var y := 0.035
	for i in pts.size() - 1:
		var a: Vector3 = pts[i]
		var b: Vector3 = pts[i + 1]
		var L := a.distance_to(b)
		if L < 0.01:
			continue
		var d := (b - a) / L
		var r := Vector3(-d.z, 0, d.x)
		while s <= walked + L and s < ROAD_AHEAD:
			var c := a + d * (s - walked)
			var fade := clampf(1.0 - s / ROAD_AHEAD, 0.25, 1.0)
			var tip := c + d * 0.9
			var w := 0.75
			for side in [-1.0, 1.0]:
				var o: Vector3 = c + r * side * w
				var o2: Vector3 = o + d * 0.35
				var t2: Vector3 = tip + d * 0.35
				for v in [o, tip, t2, o, t2, o2]:
					verts.append(Vector3(v.x, y + CityPlan.height(v.x, v.z), v.z))
					cols.append(Color(1, 1, 1, fade))
			s += 5.0
		walked += L
		if walked > ROAD_AHEAD:
			break
	if verts.is_empty():
		return
	_road_mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in verts.size():
		_road_mesh.surface_set_color(cols[i])
		_road_mesh.surface_add_vertex(verts[i])
	_road_mesh.surface_end()

func road_visible() -> bool:
	return _road_mesh.get_surface_count() > 0
