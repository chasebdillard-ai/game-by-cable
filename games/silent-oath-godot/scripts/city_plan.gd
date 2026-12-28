class_name CityPlan
extends RefCounted
## Porto Vero city expansion (2026-12-27): the street plan, districts, blocks, landmarks and points of
## interest of the seven new districts around the original core (Little Calabria, Garment Mile, Pier Row,
## Via del Porto, the quay). Pure data, built once (CityPlan.get_plan()); CityLayout merges its nodes and
## edges into the traffic / police / GPS graph and CityBuilder turns it into streamed geometry.
##
## +X east, +Z south, Y up. The harbour is south (z > 100). Old core: x -100..175, z -110..100.
##
##   Monte Sereno (hills, x < -430) | Duomo Quarter (x -430..-150) | Corso Vittoria downtown (x -150..450, z -100..-340)
##                                  | Little Calabria + old core     | Freight yards + docks (x 158..560, z -80..100)
##   Borgo Fiore suburbs (z -340..-560) with the Circonvallazione highway (z -540) and the Causeway (x 960)
##   Stadium District (x 450..640, z -80..-340), the Lido (x 600..960, z -240..160) with the amusement pier.

const HILL_C := Vector2(-760, -150)     # summit of Monte Sereno
const HILL_R := 380.0
const HILL_H := 36.0
const WALK := 3.5

static var _inst: CityPlan

var nodes := {}          # id -> Vector3 (y = road surface height)
var edges: Array = []    # [a, b, half, name, flags]; flags: Dictionary {traffic, surf, hill, bridge, trolley, walk}
var lights: Array = []   # node ids with signals
var districts: Array = []  # {name, rect: Rect2 (x, z, w, h), label: Vector2, kind}
var blocks: Array = []   # {rect: Rect2, district, style}
var specials: Array = [] # {kind, rect: Rect2 or pos, name, ...} landmarks built by CityBuilder
var pois: Array = []     # {name, kind, pos: Vector3}
var land: Array = []     # Rect2 land areas at y = 0 (ground + collision); hills are a separate terrain
var water: Array = []    # Rect2 extra water (canal, causeway sea) for the map
var ghost_rects: Array = []  # Rect2 (x, z) in the old core whose facades are dropped to open new streets
var _seq := 0

static func get_plan() -> CityPlan:
	if _inst == null:
		var t0 := Time.get_ticks_msec()
		_inst = CityPlan.new()
		_inst._build()
		print("CITY plan %d nodes, %d edges, %d blocks in %d ms" % [_inst.nodes.size(), _inst.edges.size(), _inst.blocks.size(), Time.get_ticks_msec() - t0])
	return _inst

# ------------------------------------------------------------------------------------------ heights
static func _ss(e0: float, e1: float, x: float) -> float:
	var t := clampf((x - e0) / (e1 - e0), 0.0, 1.0)
	return t * t * (3.0 - 2.0 * t)

## Terrain height of Monte Sereno (0 on the flat city). Roads on the hill use it for their node heights.
static func height(x: float, z: float) -> float:
	if x > -432.0:
		return 0.0
	var d := Vector2(x, z).distance_to(HILL_C)
	var s := clampf(1.0 - d / HILL_R, 0.0, 1.0)
	var h := HILL_H * s * s * (3.0 - 2.0 * s)
	return h * _ss(-432.0, -482.0, x)

# ------------------------------------------------------------------------------------------ graph helpers
const BASE := {
	"C1": Vector3(63, 0, 0), "C2": Vector3(150, 0, 0), "N1": Vector3(63, 0, -80), "N2": Vector3(150, 0, -80),
	"S1": Vector3(63, 0, 80), "S2": Vector3(150, 0, 80),
}

func _node_at(p: Vector3) -> String:
	for id in BASE:
		if Vector2((BASE[id] as Vector3).x, (BASE[id] as Vector3).z).distance_to(Vector2(p.x, p.z)) < 1.0:
			return id
	for id in nodes:
		if Vector2((nodes[id] as Vector3).x, (nodes[id] as Vector3).z).distance_to(Vector2(p.x, p.z)) < 1.0:
			return id
	_seq += 1
	var id := "X%d" % _seq
	nodes[id] = p
	return id

func npos(id: String) -> Vector3:
	return nodes[id] if nodes.has(id) else BASE[id]

## A street: polyline of (x, z) points; `half` = half carriageway width. Hill streets are cut into
## <= 24 m pieces whose node heights follow the terrain.
func _street(name: String, pts: Array, half: float, flags := {}) -> void:
	var f := {"traffic": true, "surf": "asphalt", "hill": false, "bridge": false, "trolley": false, "walk": true}
	f.merge(flags, true)
	var prev := ""
	var pp := Vector2.ZERO
	for i in pts.size():
		var q: Vector2 = pts[i]
		if i > 0 and f["hill"]:
			# hill roads follow a Catmull-Rom curve through their points (every given point, so junctions,
			# stays on the road) in <= 20 m pieces: bends are rounded instead of kinked
			var p0: Vector2 = pts[i - 2] if i >= 2 else pp * 2.0 - q
			var p3: Vector2 = pts[i + 1] if i + 1 < pts.size() else q * 2.0 - pp
			var n := int(ceil(pp.distance_to(q) / 20.0))
			for k in range(1, n):
				var m := _catmull(p0, pp, q, p3, float(k) / n)
				var mid := _node_at(Vector3(m.x, height(m.x, m.y), m.y))
				edges.append([prev, mid, half, name, f])
				prev = mid
		var id := _node_at(Vector3(q.x, height(q.x, q.y) if f["hill"] else float(flags.get("y", 0.0)), q.y))
		if prev != "":
			edges.append([prev, id, half, name, f])
		prev = id
		pp = q

## Centripetal Catmull-Rom point between p1 and p2 at t (0..1); never overshoots on uneven spacing.
static func _catmull(p0: Vector2, p1: Vector2, p2: Vector2, p3: Vector2, t: float) -> Vector2:
	var t0 := 0.0
	var t1 := t0 + sqrt(maxf(p0.distance_to(p1), 0.01))
	var t2 := t1 + sqrt(maxf(p1.distance_to(p2), 0.01))
	var t3 := t2 + sqrt(maxf(p2.distance_to(p3), 0.01))
	var u := lerpf(t1, t2, t)
	var a1 := p0 * ((t1 - u) / (t1 - t0)) + p1 * ((u - t0) / (t1 - t0))
	var a2 := p1 * ((t2 - u) / (t2 - t1)) + p2 * ((u - t1) / (t2 - t1))
	var a3 := p2 * ((t3 - u) / (t3 - t2)) + p3 * ((u - t2) / (t3 - t2))
	var b1 := a1 * ((t2 - u) / (t2 - t0)) + a2 * ((u - t0) / (t2 - t0))
	var b2 := a2 * ((t3 - u) / (t3 - t1)) + a3 * ((u - t1) / (t3 - t1))
	return b1 * ((t2 - u) / (t2 - t1)) + b2 * ((u - t1) / (t2 - t1))

## Split every edge where another edge's node lies on it (T-junctions) or where two edges cross.
func _split_crossings() -> void:
	var changed := true
	var guard := 0
	while changed and guard < 20:
		changed = false
		guard += 1
		var out: Array = []
		for e in edges:
			var a := npos(e[0])
			var b := npos(e[1])
			var best_t := 2.0
			var best_id := ""
			var a2 := Vector2(a.x, a.z)
			var b2 := Vector2(b.x, b.z)
			# nodes lying on the segment
			for id in nodes:
				if id == e[0] or id == e[1]:
					continue
				var p: Vector3 = nodes[id]
				var p2 := Vector2(p.x, p.z)
				var ab := b2 - a2
				var t := (p2 - a2).dot(ab) / maxf(ab.length_squared(), 0.001)
				if t > 0.001 and t < 0.999 and (a2 + ab * t).distance_to(p2) < 0.8 and t < best_t:
					best_t = t
					best_id = id
			for id in BASE:
				if id == e[0] or id == e[1]:
					continue
				var p2 := Vector2((BASE[id] as Vector3).x, (BASE[id] as Vector3).z)
				var ab := b2 - a2
				var t := (p2 - a2).dot(ab) / maxf(ab.length_squared(), 0.001)
				if t > 0.001 and t < 0.999 and (a2 + ab * t).distance_to(p2) < 0.8 and t < best_t:
					best_t = t
					best_id = id
			# proper crossings with other edges
			if best_id == "":
				for e2 in edges:
					if e2 == e or e2[0] == e[0] or e2[0] == e[1] or e2[1] == e[0] or e2[1] == e[1]:
						continue
					var c := npos(e2[0])
					var d := npos(e2[1])
					var hit = Geometry2D.segment_intersects_segment(a2, b2, Vector2(c.x, c.z), Vector2(d.x, d.z))
					if hit != null:
						var t := a2.distance_to(hit) / maxf(a2.distance_to(b2), 0.001)
						if t > 0.001 and t < 0.999 and t < best_t:
							best_t = t
							best_id = _node_at(Vector3(hit.x, lerpf(a.y, b.y, t), hit.y))
			if best_id != "":
				out.append([e[0], best_id, e[2], e[3], e[4]])
				out.append([best_id, e[1], e[2], e[3], e[4]])
				changed = true
			else:
				out.append(e)
		edges = out

## Half width of the widest street meeting at a node (sidewalks stop short of the crossing).
func node_clear(id: String) -> float:
	var h := 0.0
	for e in edges:
		if e[0] == id or e[1] == id:
			h = maxf(h, float(e[2]))
	if BASE.has(id):
		h = maxf(h, 6.0)
	return h

func degree(id: String) -> int:
	var n := 0
	for e in edges:
		if e[0] == id or e[1] == id:
			n += 1
	return n

## Street edge (if any) running along the segment p..q (same direction, overlapping its middle).
func street_along(p: Vector2, q: Vector2) -> Array:
	var mid := (p + q) * 0.5
	var dir := (q - p).normalized()
	for e in edges:
		var a := npos(e[0])
		var b := npos(e[1])
		var a2 := Vector2(a.x, a.z)
		var b2 := Vector2(b.x, b.z)
		var d := (b2 - a2).normalized()
		if absf(d.dot(dir)) < 0.995:
			continue
		var t := (mid - a2).dot(b2 - a2) / maxf((b2 - a2).length_squared(), 0.001)
		if t < 0.0 or t > 1.0:
			continue
		if (a2 + (b2 - a2) * t).distance_to(mid) < 1.0:
			return e
	return []

# ------------------------------------------------------------------------------------------ the plan
func _build() -> void:
	nodes["W"] = Vector3(-88, 0, 0)
	nodes["Q2"] = Vector3(150, 0.15, 93)
	# --- old core links (the old Via Lucella, the quay) - no through traffic on the trattoria street
	_street("Via Lucella", [Vector2(-88, 0), Vector2(63, 0)], 5.0, {"traffic": false, "walk": false, "surf": "none"})
	_street("the quay", [Vector2(150, 80), Vector2(150, 93)], 6.0, {"walk": false, "surf": "none", "y": 0.0})
	# --- Duomo Quarter + Via Lucella west
	_street("Via Lucella", [Vector2(-88, 0), Vector2(-150, 0), Vector2(-280, 0), Vector2(-355, 0), Vector2(-430, 0)], 5.0, {"surf": "cobble"})
	_street("Via del Duomo", [Vector2(-150, 0), Vector2(-150, -150), Vector2(-150, -240), Vector2(-150, -340)], 5.0)
	_street("Via dei Canonici", [Vector2(-280, 0), Vector2(-280, -150), Vector2(-280, -240), Vector2(-280, -340), Vector2(-280, -440), Vector2(-280, -540)], 4.5, {"surf": "cobble"})
	_street("Vicolo del Pozzo", [Vector2(-430, -75), Vector2(-355, -75), Vector2(-280, -75)], 3.2, {"surf": "cobble", "traffic": false})
	_street("Vicolo dei Fabbri", [Vector2(-355, 0), Vector2(-355, -75), Vector2(-355, -150)], 3.2, {"surf": "cobble", "traffic": false})
	_street("Viale Monte Sereno", [Vector2(-430, 0), Vector2(-430, -75), Vector2(-430, -150), Vector2(-430, -240), Vector2(-430, -340), Vector2(-430, -440), Vector2(-430, -540)], 6.0)
	# --- Corso Vittoria downtown
	_street("Via dei Mercanti", [Vector2(-430, -150), Vector2(-355, -150), Vector2(-280, -150), Vector2(-150, -150), Vector2(-20, -150), Vector2(63, -150), Vector2(150, -150), Vector2(220, -150), Vector2(290, -150), Vector2(370, -150), Vector2(450, -150)], 6.0)
	_street("Corso Vittoria", [Vector2(-430, -240), Vector2(-280, -240), Vector2(-150, -240), Vector2(-20, -240), Vector2(63, -240), Vector2(150, -240), Vector2(220, -240), Vector2(290, -240), Vector2(370, -240), Vector2(450, -240), Vector2(640, -240), Vector2(800, -240), Vector2(960, -240)], 11.0, {"trolley": true})
	_street("Via Nazionale", [Vector2(-430, -340), Vector2(-280, -340), Vector2(-150, -340), Vector2(-20, -340), Vector2(63, -340), Vector2(150, -340), Vector2(220, -340), Vector2(290, -340), Vector2(370, -340), Vector2(450, -340), Vector2(640, -340), Vector2(800, -340), Vector2(960, -340)], 7.0)
	_street("Via Santo Stefano", [Vector2(-20, -150), Vector2(-20, -240), Vector2(-20, -340), Vector2(-20, -440), Vector2(-20, -540)], 5.0)
	_street("Via San Marco", [Vector2(63, -150), Vector2(63, -240), Vector2(63, -340)], 5.0)
	_street("Via del Porto", [Vector2(150, -80), Vector2(150, -150), Vector2(150, -240), Vector2(150, -340), Vector2(150, -440), Vector2(150, -540)], 5.0)
	_street("Via Fontana", [Vector2(220, -150), Vector2(220, -240), Vector2(220, -340)], 5.0)
	_street("Via dell'Arsenale", [Vector2(370, -80), Vector2(370, -150), Vector2(370, -240), Vector2(370, -340)], 5.0)
	_street("Garment Mile", [Vector2(150, -80), Vector2(290, -80), Vector2(370, -80), Vector2(450, -80)], 6.0)
	# --- freight yards, docks, Stadium District
	_street("Viale del Mercato", [Vector2(290, 93), Vector2(290, -80), Vector2(290, -150), Vector2(290, -240), Vector2(290, -340), Vector2(290, -440), Vector2(290, -540)], 7.0)
	_street("Via dello Stadio", [Vector2(450, -80), Vector2(450, -150), Vector2(450, -240), Vector2(450, -340), Vector2(450, -440), Vector2(450, -540)], 6.0)
	_street("Banchina Est", [Vector2(150, 93), Vector2(176, 93)], 6.0, {"y": 0.15, "walk": false, "surf": "none"})
	_street("Banchina Est", [Vector2(176, 93), Vector2(184, 93)], 6.0, {"walk": false, "surf": "setts"})
	_street("Banchina Est", [Vector2(184, 93), Vector2(290, 93), Vector2(560, 93)], 7.0, {"surf": "setts"})
	_street("Ponte Levatoio", [Vector2(560, 93), Vector2(600, 93)], 7.0, {"bridge": true, "walk": false, "surf": "none"})
	# --- the Lido
	_street("Lungomare", [Vector2(600, 93), Vector2(640, 93), Vector2(800, 93), Vector2(960, 93)], 7.0)
	_street("Viale del Lido", [Vector2(640, 93), Vector2(640, 20), Vector2(640, -240), Vector2(640, -340), Vector2(640, -440), Vector2(640, -540)], 7.0)
	_street("Viale delle Palme", [Vector2(640, 20), Vector2(800, 20), Vector2(960, 20)], 6.0)
	_street("Via Marina", [Vector2(800, 93), Vector2(800, 20), Vector2(800, -240), Vector2(800, -340), Vector2(800, -440), Vector2(800, -540)], 5.0)
	_street("the Causeway", [Vector2(960, 93), Vector2(960, 20), Vector2(960, -240), Vector2(960, -340), Vector2(960, -440), Vector2(960, -540)], 7.0, {"walk": false})
	# --- Borgo Fiore suburbs + the Circonvallazione loop
	_street("Viale dei Pini", [Vector2(-430, -440), Vector2(-280, -440), Vector2(-20, -440), Vector2(150, -440), Vector2(290, -440), Vector2(450, -440), Vector2(640, -440), Vector2(800, -440), Vector2(960, -440)], 5.0)
	_street("Circonvallazione", [Vector2(-640, -540), Vector2(-430, -540), Vector2(-280, -540), Vector2(-20, -540), Vector2(150, -540), Vector2(290, -540), Vector2(450, -540), Vector2(640, -540), Vector2(800, -540), Vector2(960, -540)], 8.0, {"walk": false})
	# --- Monte Sereno (winding hill roads)
	_street("Strada del Monte", [Vector2(-430, 0), Vector2(-480, 40), Vector2(-560, 60), Vector2(-640, 40), Vector2(-690, -20), Vector2(-660, -90), Vector2(-700, -150), Vector2(-780, -170), Vector2(-840, -120), Vector2(-860, -40), Vector2(-835, 35)], 5.0, {"hill": true, "walk": false})
	_street("Salita dei Pini", [Vector2(-780, -170), Vector2(-760, -250), Vector2(-700, -310), Vector2(-620, -340), Vector2(-520, -340), Vector2(-430, -340)], 5.0, {"hill": true, "walk": false})
	_street("Strada Panoramica", [Vector2(-760, -250), Vector2(-740, -400), Vector2(-690, -480), Vector2(-640, -540)], 6.0, {"hill": true, "walk": false})
	_split_crossings()
	# signals on the main crossings (4-way with an avenue)
	for id in nodes:
		var p: Vector3 = nodes[id]
		if degree(id) >= 4 and p.y < 0.5 and node_clear(id) >= 6.0:
			lights.append(id)
	_districts()
	_blocks()
	_specials()
	_pois()
	land = [
		Rect2(-432, -560, 992, 460),          # x -432..560, z -560..-100 (north half)
		Rect2(-432, -100, 332, 200),          # x -432..-100 beside the old core
		Rect2(175, -100, 385, 200),           # x 175..560, z -100..100 (yards + docks)
		Rect2(560, -560, 340, 520),           # x 560..900, z -560..-40
		Rect2(600, -40, 300, 150),            # Lido x 600..900, z -40..110
		Rect2(900, -560, 120, 300),           # x 900..1020, z -560..-260 (land at the causeway's north end)
		Rect2(950, -262, 20, 362),            # the causeway embankment
		Rect2(900, 86, 70, 14),               # Lungomare over the inlet
		Rect2(898, -260, 54, 35),             # Corso Vittoria embankment out to the causeway (x 898..952)
		Rect2(898, 10, 54, 20),               # Viale delle Palme embankment out to the causeway
	]
	water = [Rect2(560, -40, 40, 140), Rect2(900, -260, 50, 346), Rect2(970, -260, 200, 460), Rect2(900, 100, 300, 300)]
	# old-core facades removed to open Via del Porto (north) and Garment Mile (east)
	ghost_rects = [Rect2(141.6, -112, 16.8, 22.0), Rect2(158.6, -86.0, 20.0, 12.0), Rect2(-114, -8, 16, 16)]

func _districts() -> void:
	districts = [
		{"name": "Corso Vittoria", "rect": Rect2(-150, -345, 600, 245), "label": Vector2(150, -300), "kind": "downtown"},
		{"name": "Duomo Quarter", "rect": Rect2(-432, -345, 282, 445), "label": Vector2(-300, -195), "kind": "duomo"},
		{"name": "Monte Sereno", "rect": Rect2(-1000, -600, 568, 740), "label": Vector2(-720, -60), "kind": "hills"},
		{"name": "Freight Yards", "rect": Rect2(158, -80, 402, 186), "label": Vector2(420, -10), "kind": "rail"},
		{"name": "Stadium District", "rect": Rect2(450, -345, 190, 265), "label": Vector2(545, -300), "kind": "arena"},
		{"name": "The Lido", "rect": Rect2(600, -245, 420, 445), "label": Vector2(820, -100), "kind": "lido"},
		{"name": "Borgo Fiore", "rect": Rect2(-432, -560, 1452, 215), "label": Vector2(260, -490), "kind": "suburb"},
	]

func district_at(x: float, z: float) -> Dictionary:
	for d in districts:
		if (d["rect"] as Rect2).has_point(Vector2(x, z)):
			return d
	return {}

func _blk(x0: float, z0: float, x1: float, z1: float, style: String) -> void:
	blocks.append({"rect": Rect2(minf(x0, x1), minf(z0, z1), absf(x1 - x0), absf(z1 - z0)), "style": style})

func _blocks() -> void:
	# Duomo Quarter: old town (ochre plaster, shutters), palazzi on the main streets
	_blk(-355, 0, -280, -75, "old")
	_blk(-355, -75, -280, -150, "old")
	_blk(-430, -75, -355, -150, "old")
	_blk(-150, 0, -100, -150, "old")
	_blk(-100, -62, -20, -150, "palazzo")
	for x in [[-430, -280], [-280, -150]]:
		_blk(x[0], -150, x[1], -240, "old")
		_blk(x[0], -240, x[1], -340, "old")
	for x in [[-430, -355], [-355, -280], [-280, -150], [-150, -100]]:
		_blk(x[0], 0, x[1], 98, "old")
	# downtown
	var xs := [-150, -20, 63, 150, 220, 290, 370, 450]
	for i in xs.size() - 1:
		_blk(xs[i], -150, xs[i + 1], -240, "downtown")
		_blk(xs[i], -240, xs[i + 1], -340, "downtown")
	_blk(-20, -150, 150, -101.5, "downtown")
	_blk(150, -80, 220, -150, "downtown")
	_blk(220, -80, 290, -150, "downtown")
	_blk(290, -80, 370, -150, "downtown")
	_blk(370, -80, 450, -150, "downtown")
	# docks: warehouses along the Banchina, a strip behind Via del Porto's east row
	_blk(290, 40, 560, 93, "warehouse")
	_blk(184, 86, 290, 93, "none")
	# Stadium District: bars and cafés facing the Corso, the stadium block is a special
	_blk(450, -240, 640, -340, "arena")
	# the Lido: seaside cafés on the Lungomare, motels on Viale delle Palme
	_blk(640, 20, 800, 93, "lido")
	_blk(800, 20, 960, 93, "lido")
	_blk(640, -240, 800, 20, "motel")
	_blk(800, -240, 960, 20, "motel")
	_blk(640, -240, 800, -340, "suburb")
	_blk(800, -240, 960, -340, "suburb")
	# Borgo Fiore: bungalows on garden lots
	var sx := [-430, -280, -20, 150, 290, 450, 640, 800, 960]
	for i in sx.size() - 1:
		_blk(sx[i], -340, sx[i + 1], -440, "suburb")
		_blk(sx[i], -440, sx[i + 1], -540, "suburb")

func _specials() -> void:
	specials = [
		{"kind": "duomo", "name": "Duomo di San Vero", "rect": Rect2(-272, -150, 114, 145)},
		{"kind": "market", "name": "Mercato di San Vero", "rect": Rect2(-426, -71, 67, 67)},
		{"kind": "cityhall", "name": "Municipio di Porto Vero", "rect": Rect2(-11, -329, 65, 74)},
		{"kind": "theater", "name": "Teatro Reale", "rect": Rect2(159, -329, 52, 74)},
		{"kind": "bank", "name": "Banca Commerciale", "rect": Rect2(95, -225, 46, 46)},
		{"kind": "department", "name": "Grandi Magazzini Vittoria", "rect": Rect2(229, -225, 50, 65)},
		{"kind": "stadium", "name": "Stadio Vittoria", "rect": Rect2(462, -228, 166, 140)},
		{"kind": "gasworks", "name": "Porto Vero Gasworks", "rect": Rect2(184, -69, 94, 149)},
		{"kind": "railyard", "name": "Scalo Merci", "rect": Rect2(302, -69, 250, 105)},
		{"kind": "canal", "name": "Canale Nuovo", "rect": Rect2(560, -40, 40, 140)},
		{"kind": "liftbridge", "name": "Ponte Levatoio", "rect": Rect2(560, 86, 40, 14)},
		{"kind": "cranes", "name": "Dock cranes", "rect": Rect2(190, 84, 360, 16)},
		{"kind": "beach", "name": "Lido Beach", "rect": Rect2(600, 100, 300, 70)},
		{"kind": "amusement", "name": "Lido Pier", "rect": Rect2(755, 110, 40, 160)},
		{"kind": "drivein", "name": "Starlite Drive-In", "rect": Rect2(648, -532, 144, 84)},
		{"kind": "belvedere", "name": "Belvedere Monte Sereno", "pos": Vector3(-835, height(-835, 35), 35)},
		{"kind": "promenade", "name": "Passeggiata", "rect": Rect2(-430, 93, 330, 7)},
	]

func _poi(n: String, k: String, x: float, z: float) -> void:
	pois.append({"name": n, "kind": k, "pos": Vector3(x, height(x, z), z)})

func _pois() -> void:
	_poi("Duomo di San Vero", "church", -215, -6)
	_poi("Mercato di San Vero", "market", -392, -4)
	_poi("Municipio di Porto Vero", "landmark", 21, -255)
	_poi("Teatro Reale", "theater", 185, -255)
	_poi("Banca Commerciale", "landmark", 118, -228)
	_poi("Grandi Magazzini Vittoria", "shop", 255, -226)
	_poi("Stadio Vittoria", "stadium", 545, -236)
	_poi("Palazzo dello Sport (boxing)", "gym", 470, -253)
	_poi("Belvedere Monte Sereno", "overlook", -835, 35)
	_poi("Scalo Merci (freight yard)", "rail", 420, -64)
	_poi("Porto Vero Gasworks", "rail", 232, -74)
	_poi("Ponte Levatoio", "landmark", 580, 86)
	_poi("Lido Pier", "beach", 775, 104)
	_poi("Lido Beach", "beach", 700, 104)
	_poi("Starlite Drive-In", "theater", 720, -446)
	_poi("Central Precinct", "police", 105, -156)
	_poi("Lido Precinct", "police", 708, 14)
	_poi("Monte Sereno Station", "police", -437, -300)
	_poi("Borgo Fiore Station", "police", -55, -446)
	_poi("Rocket Diner", "diner", 455, -446)
	_poi("Comet Drive-In Diner", "diner", 297, -546)
	_poi("Starlight Diner", "diner", 806, -246)
	_poi("Jet Gasoline", "gas", 645, -346)
	_poi("Orbit Gasoline", "gas", -273, -446)
	_poi("Saturn Gasoline", "gas", 155, -546)
	_poi("Motel Corallina", "motel", 700, 14)
	_poi("Sea Breeze Motor Court", "motel", 870, 14)
	_poi("Motel Stella Marina", "motel", 870, -234)
	_poi("Bar Tre Leoni", "club", 520, -246)
	_poi("Dugout Tavern", "club", 600, -246)
	_poi("Caffè del Mare", "club", 690, 86)
	_poi("Caffè Riviera", "club", 860, 86)
	_poi("Villa Aurora", "landmark", -700, -140)
	_poi("Grand Hotel Vittoria", "landmark", 335, -248)

## Every point the city smoke test drives through (one or more per district).
func smoke_points() -> Array:
	return [
		["Duomo Quarter", Vector3(-215, 0, -2)], ["Duomo Quarter", Vector3(-280, 0, -200)],
		["Corso Vittoria", Vector3(100, 0, -240)], ["Corso Vittoria", Vector3(370, 0, -200)],
		["Monte Sereno", Vector3(-700, height(-700, -150), -150)], ["Monte Sereno", Vector3(-835, height(-835, 35), 35)],
		["Freight Yards", Vector3(400, 0, 93)], ["Freight Yards", Vector3(290, 0, -20)],
		["Stadium District", Vector3(450, 0, -160)], ["Stadium District", Vector3(545, 0, -240)],
		["The Lido", Vector3(720, 0, 93)], ["The Lido", Vector3(800, 0, -100)],
		["Borgo Fiore", Vector3(150, 0, -440)], ["Borgo Fiore", Vector3(700, 0, -540)],
		["the Causeway", Vector3(960, 0, -100)],
	]

## Total length of the street graph (metres) and the paved road area (m²), for the report / tests.
func stats() -> Dictionary:
	var L := 0.0
	var A := 0.0
	for e in edges:
		var l := npos(e[0]).distance_to(npos(e[1]))
		L += l
		A += l * float(e[2]) * 2.0
	return {"km": L / 1000.0, "area_m2": A}
