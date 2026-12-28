class_name CityBuilder
extends District
## City expansion (2026-12-27): builds the seven new districts of CityPlan around the original core.
##
## Two layers, bucketed in 160 m cells:
##  - base (always loaded, cheap): ground, roads, sidewalks, curbs, Monte Sereno terrain, water and quay
##    walls, every building as a facade-textured mass (box + setbacks, tinted per building through vertex
##    colours, lit windows at night from the facade's emission map), low proxies of the landmarks, and all
##    collision. One MeshInstance per material per cell, so frustum culling works per cell.
##  - detail (streamed): within LOAD_R of the camera a cell builds its dressing over a few frames (shop
##    fronts, signs, awnings, cornices, rooftop tanks, lamps, trees and street furniture as MultiMeshes,
##    the landmarks' full geometry); beyond DROP_R it is freed. Detail meshes end at LOAD_R + 40 (visibility
##    range) and landmark proxies begin there (HLOD), measured from the same cell centre.
## Reuses the Street/District/Landmarks kits (diner, gas station, fountain, café, market stalls, labels).

const CELL := 160.0
const CRANE_X := [222.0, 335.0, 405.0, 475.0, 540.0]   # dock gantries, clear of the Viale del Mercato junction
const LOAD_R := 430.0
const DROP_R := 700.0
const H0C := 4.4                 # ground floor
const HFC := 3.4                 # upper floors (towers 3.5)
## Old core footprint: no new sidewalks or ground dressing inside (its own streets live there).
const OLD := Rect2(-122, -89.4, 280.4, 189.4)

var plan: CityPlan
var cells := {}                  # Vector2i -> {base: Node3D, detail, jobs: [], body: StaticBody3D, hlod}
var _bb := {}                    # Vector2i -> FastBatch (base, during build)
var _hb := {}                    # Vector2i -> FastBatch (landmark proxies)
var fac := {}                    # facade style -> material
var lamp_pts: Array = []         # lamp light positions (expansion)
var city_walk: Array = []        # pedestrian lanes [a, b] on the new sidewalks
var city_park: Array = []        # parking spots [pos, yaw]
var _wire_mat: BaseMaterial3D
var wheel: Node3D                # Lido Ferris wheel (turns)
var carousel: Node3D
var focus: Node3D
var _queue: Array = []
var _light_pool: Array = []
var _light_t := 0.0
var _mm_meshes := {}             # model name -> [[mesh, local xf]]
var _cur_mm := {}                # during a detail build: key -> {parts, xfs}
var _proxy: Node3D
var _built_total := 0
var stats := {}

class _ModelProxy extends Node3D:
	var w: Node
	var target: Node3D
	func place_model(n, xf, s := 1.0):
		var m = w.call("place_model", n, xf, s)
		if m and target:
			m.reparent(target, true)
		return m

# ======================================================================================= build
func build_city(parent: Node3D) -> void:
	world = parent
	plan = CityPlan.get_plan()
	rng.seed = 1960
	root = Node3D.new()
	root.name = "CityExpansion"
	parent.add_child(root)
	font = load("res://assets/fonts/PlayfairDisplay.ttf")
	_proxy = _ModelProxy.new()
	_proxy.w = parent
	_proxy.name = "ModelProxy"
	root.add_child(_proxy)
	_materials()
	var t0 := Time.get_ticks_msec()
	_ground_and_water()
	_roads_and_walks()
	_terrain()
	_ramps()
	_ghost_fill()
	_buildings()
	_special_proxies()
	_trees_and_lamps()
	for k in _bb:
		var c := _cell(k)
		(_bb[k] as FastBatch).commit(c["base"], "base")
	for k in _hb:
		var c := _cell(k)
		(_hb[k] as FastBatch).commit(c["base"], "hlod", false)
	_bb.clear()
	_hb.clear()
	stats = plan.stats()
	stats["cells"] = cells.size()
	stats["build_ms"] = Time.get_ticks_msec() - t0
	print("CITY built %d cells, %.1f km of streets, %.0f m² road, %d ms, %d base vertices" % [cells.size(), stats["km"], stats["area_m2"], stats["build_ms"], FastBatch.verts_total])
	for i in (12 if Settings.preset >= 2 else (8 if Settings.preset == 1 else 5)):
		var l := OmniLight3D.new()
		l.light_color = Color(1.0, 0.73, 0.45)
		l.omni_range = 17.0
		l.omni_attenuation = 1.6
		l.light_volumetric_fog_energy = 2.2
		l.visible = false
		root.add_child(l)
		_light_pool.append(l)

func _ck(p: Vector3) -> Vector2i:
	return Vector2i(int(floor(p.x / CELL)), int(floor(p.z / CELL)))

func _cell(k: Vector2i) -> Dictionary:
	if not cells.has(k):
		var n := Node3D.new()
		n.name = "Cell_%d_%d" % [k.x, k.y]
		root.add_child(n)
		var b := StaticBody3D.new()
		b.name = "Col"
		n.add_child(b)
		cells[k] = {"base": n, "detail": null, "jobs": [], "body": b, "center": Vector3((k.x + 0.5) * CELL, 0, (k.y + 0.5) * CELL)}
	return cells[k]

func _bat(p: Vector3) -> FastBatch:
	var k := _ck(p)
	if not _bb.has(k):
		var b := FastBatch.new()
		b.origin = Vector3((k.x + 0.5) * CELL, 0, (k.y + 0.5) * CELL)
		b.vis_end = 1400.0
		_bb[k] = b
	return _bb[k]

func _hlod(p: Vector3) -> FastBatch:
	var k := _ck(p)
	if not _hb.has(k):
		var b := FastBatch.new()
		b.origin = Vector3((k.x + 0.5) * CELL, 0, (k.y + 0.5) * CELL)
		b.vis_begin = LOAD_R + 30.0
		b.vis_end = 1400.0
		_hb[k] = b
	return _hb[k]

func _job(p: Vector3, fn: String, args: Array) -> void:
	_cell(_ck(p))["jobs"].append([fn, args])

## Collision box in the cell's body (always loaded).
func _cbox(c: Vector3, s: Vector3, rot_y := 0.0) -> void:
	var cs := CollisionShape3D.new()
	var b := BoxShape3D.new()
	b.size = s
	cs.shape = b
	cs.transform = Transform3D(Basis(Vector3.UP, rot_y), c)
	(_cell(_ck(c))["body"] as StaticBody3D).add_child(cs)

## Sidewalk collision: a slab whose kerb face (toward `out`, the road side) and both ends slope over 0.4 m,
## so a wheel or a bumper riding into the kerb climbs it instead of catching on a square 15 cm step.
func _walk_col(c: Vector3, s: Vector3, road: Vector3, along: Vector3) -> void:
	var hx := s.x * 0.5
	var hz := s.z * 0.5
	var hy := s.y * 0.5
	var bev := 0.4
	var pts := PackedVector3Array()
	# road side = -road; inset the top on that side and along both ends
	var ix0 := bev if road.x > 0.5 else 0.0      # road on -x side
	var ix1 := bev if road.x < -0.5 else 0.0
	var iz0 := bev if road.z > 0.5 else 0.0
	var iz1 := bev if road.z < -0.5 else 0.0
	if absf(along.x) > 0.5:
		ix0 = bev
		ix1 = bev
	else:
		iz0 = bev
		iz1 = bev
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			pts.append(Vector3(sx * hx, -hy, sz * hz))
			var tx: float = sx * (hx - (ix0 if sx < 0 else ix1))
			var tz: float = sz * (hz - (iz0 if sz < 0 else iz1))
			pts.append(Vector3(tx, hy, tz))
	var cs := CollisionShape3D.new()
	var sh := ConvexPolygonShape3D.new()
	sh.points = pts
	cs.shape = sh
	cs.position = c
	(_cell(_ck(c))["body"] as StaticBody3D).add_child(cs)

# ======================================================================================= materials
const FSTYLE := {
	# style: [tile width m, tile height m, roughness]
	"palazzo": [12.0, 13.6], "oldtown": [12.0, 13.6], "tenement": [12.0, 13.6], "warehouse": [16.0, 18.0],
	"stucco": [12.0, 13.6], "villa": [12.0, 13.6], "tower_brick": [21.0, 21.0], "tower_stone": [21.0, 21.0],
	"tower_pier": [21.0, 21.0], "shops": [12.0, 4.5],
}

func _materials() -> void:
	for st in FSTYLE:
		var m := ORMMaterial3D.new()
		var ext := "jpg" if String(st).begins_with("tower") else "png"
		m.albedo_texture = load("res://assets/tex/city/%s_diff.%s" % [st, ext])
		m.vertex_color_use_as_albedo = true
		m.normal_enabled = true
		m.normal_texture = load("res://assets/tex/city/%s_nor.%s" % [st, ext])
		m.normal_scale = 0.9
		m.orm_texture = load("res://assets/tex/city/%s_arm.%s" % [st, ext])
		m.emission_enabled = true
		m.emission_texture = load("res://assets/tex/city/%s_emit.%s" % [st, ext])
		m.emission = Color(1, 1, 1)
		m.emission_energy_multiplier = 0.0
		m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		m.resource_name = "facade_" + st
		fac[st] = m

## Night factor 0..1 from the hour (lit windows, shop windows, lamps of the expansion).
func night_factor(h: float) -> float:
	if h >= 19.5 or h < 5.5:
		return 1.0
	if h >= 17.8:
		return (h - 17.8) / 1.7
	if h < 7.0:
		return (7.0 - h) / 1.5
	return 0.0

# ======================================================================================= ground + water
func _ground_and_water() -> void:
	var g := Mats.ground("concrete_pavement", 3.2, Color(0.78, 0.76, 0.72), 0.25, 1.0)
	for r in plan.land:
		var rr: Rect2 = r
		# split into cell-sized tiles (culling)
		var x := rr.position.x
		while x < rr.end.x - 0.01:
			var x1 := minf(rr.end.x, (floor(x / CELL) + 1.0) * CELL)
			var z := rr.position.y
			while z < rr.end.y - 0.01:
				var z1 := minf(rr.end.y, (floor(z / CELL) + 1.0) * CELL)
				var c := Vector3((x + x1) * 0.5, -0.06, (z + z1) * 0.5)
				if not OLD.grow(-2.0).encloses(Rect2(x, z, x1 - x, z1 - z)):
					var b := _bat(c)
					b.quad_uv("ground", g, Vector3(x, -0.06, z), Vector3(x1, -0.06, z), Vector3(x1, -0.06, z1), Vector3(x, -0.06, z1), Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
				# 6 m thick (top at y 0): a car squeezed down against a wall (Borgo Fiore drivetest, 2026-12-27)
				# was pushed out through the bottom of the old 1 m slab and fell under the street
				_cbox(Vector3((x + x1) * 0.5, -3.0, (z + z1) * 0.5), Vector3(x1 - x, 6.0, z1 - z))
				z = z1
			x = x1
	# under the west half of Viale Monte Sereno (x -436..-432), where the land slab ends and the hill terrain
	# only starts rising: a ray found no ground there (roadcheck, 2026-12-27)
	for z0 in range(-560, 90, 160):
		var z1 := minf(90.0, z0 + 160.0)
		_cbox(Vector3(-438.0, -3.0, (z0 + z1) * 0.5), Vector3(12.0, 6.0, z1 - z0))
	# quay walls where land meets water (sampled along every land edge)
	var stone := Mats.surface("stone_wall", 2.5, Color(0.7, 0.68, 0.64))
	for r in plan.land:
		var rr: Rect2 = r
		var sides := [[rr.position, Vector2(rr.end.x, rr.position.y), Vector2(0, -1)], [Vector2(rr.position.x, rr.end.y), rr.end, Vector2(0, 1)],
			[rr.position, Vector2(rr.position.x, rr.end.y), Vector2(-1, 0)], [Vector2(rr.end.x, rr.position.y), rr.end, Vector2(1, 0)]]
		for sd in sides:
			var a: Vector2 = sd[0]
			var b: Vector2 = sd[1]
			var o: Vector2 = sd[2]
			var L := a.distance_to(b)
			var n := int(ceil(L / 8.0))
			var run_s := -1.0
			for i in n + 1:
				var t := minf(1.0, float(i) / n)
				var p := a.lerp(b, t)
				var wet := i < n and _is_water(p.lerp(a.lerp(b, minf(1.0, float(i + 1) / n)), 0.5) + o * 1.5)
				if wet and run_s < 0.0:
					run_s = t
				if (not wet or i == n) and run_s >= 0.0:
					var p0 := a.lerp(b, run_s)
					var p1 := a.lerp(b, t)
					var mid := (p0 + p1) * 0.5 + o * 0.3
					var sz := Vector3(maxf(absf(p1.x - p0.x), 0.6), 5.0, maxf(absf(p1.y - p0.y), 0.6))
					_bat(Vector3(mid.x, 0, mid.y)).box("quaywall", stone, Transform3D.IDENTITY, Vector3(mid.x, -2.45, mid.y), sz, 1.0, ["ny"])
					_cbox(Vector3(mid.x, -2.45, mid.y), sz)
					run_s = -1.0
	# the sea and the canal: one big water plane south (old harbour plane is hidden), one east, the canal
	var wm := Mats.water()
	for wr in [Rect2(-1300, 96, 2700, 900), Rect2(898, -300, 500, 400), Rect2(558, -42, 44, 140)]:
		var mi := MeshInstance3D.new()
		var pm := PlaneMesh.new()
		pm.size = (wr as Rect2).size
		mi.mesh = pm
		mi.material_override = wm
		mi.position = Vector3((wr as Rect2).get_center().x, CityLayout.WATER_Y, (wr as Rect2).get_center().y)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(mi)
	# sea bed so nothing falls forever
	for wr in [Rect2(-1300, 96, 2700, 900), Rect2(898, -300, 500, 400), Rect2(558, -42, 44, 140)]:
		var rr: Rect2 = wr
		var st := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = Vector3(rr.size.x, 1.0, rr.size.y)
		cs.shape = bs
		cs.position = Vector3(rr.get_center().x, -7.5, rr.get_center().y)
		st.add_child(cs)
		root.add_child(st)

func _is_land(p: Vector2) -> bool:
	if OLD.has_point(p) or Rect2(0, 86, 180, 14).has_point(p):
		return true
	if p.x < -430.0 and p.y < 100.0:
		return true
	for r in plan.land:
		if (r as Rect2).has_point(p):
			return true
	return Rect2(600, 100, 300, 80).has_point(p) or Rect2(755, 100, 40, 175).has_point(p)    # beach, pier

func _is_water(p: Vector2) -> bool:
	return not _is_land(p)

# ======================================================================================= roads + sidewalks
func _surf_mat(s: String) -> Material:
	match s:
		"cobble":
			return Mats.ground("cobblestone_floor_08", 2.2, Color(0.9, 0.88, 0.85), 0.42, 1.25)
		"setts":
			return Mats.ground("cobblestone_floor_08", 2.6, Color(0.8, 0.8, 0.8), 0.55, 1.25)
	return Mats.ground("asphalt_02", 4.0, Color(0.85, 0.85, 0.88), 0.5, 1.0)

## Clearance at a node for an edge: half width of the widest other street that is not its straight continuation.
func _clear_for(id: String, e: Array) -> float:
	var a := plan.npos(e[0])
	var b := plan.npos(e[1])
	var d := Vector2(b.x - a.x, b.z - a.z).normalized()
	var h := 0.0
	for e2 in plan.edges:
		if e2 == e or not (e2[0] == id or e2[1] == id):
			continue
		var c := plan.npos(e2[0])
		var f := plan.npos(e2[1])
		var d2 := Vector2(f.x - c.x, f.z - c.z).normalized()
		if absf(d.dot(d2)) > 0.985 and absf(float(e2[2]) - float(e[2])) < 0.5:
			continue
		h = maxf(h, float(e2[2]))
	if CityPlan.BASE.has(id):
		h = maxf(h, 6.0)
	return h

func _roads_and_walks() -> void:
	var walk := Mats.ground("concrete_pavement", 2.5, Color(0.95, 0.93, 0.9), 0.3, 1.2)
	var curb := Mats.surface("concrete_floor_02", 1.2, Color(0.78, 0.76, 0.72), 0.9)
	var paint := Mats.plain(Color(0.82, 0.8, 0.72), 0.7, 0.0, "lanepaint")
	var median := Mats.surface("concrete_floor_02", 1.4, Color(0.85, 0.83, 0.78), 0.9)
	for e in plan.edges:
		var f: Dictionary = e[4]
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		var half: float = e[2]
		var d := b - a
		var d2 := Vector2(d.x, d.z)
		var L := d2.length()
		if L < 0.5:
			continue
		var dir := Vector3(d2.x, 0, d2.y) / L
		var right := Vector3(-dir.z, 0, dir.x)
		if String(f["surf"]) != "none":
			var mat := _surf_mat(f["surf"])
			var key := "road_" + String(f["surf"])
			# carriageway strip, extended by half its width at each end so crossings are paved
			var ext := half if not f["hill"] else 1.6
			var n := maxi(1, int(ceil(L / 40.0)))
			for k in n:
				var t0 := float(k) / n
				var t1 := float(k + 1) / n
				var p0 := a.lerp(b, t0) - (dir * ext if k == 0 else Vector3.ZERO)
				var p1 := a.lerp(b, t1) + (dir * ext if k == n - 1 else Vector3.ZERO)
				var y0 := p0.y + (0.02 if f["hill"] else 0.0)
				var y1 := p1.y + (0.02 if f["hill"] else 0.0)
				if f["bridge"]:
					y0 = 0.0
					y1 = 0.0
				var c := (p0 + p1) * 0.5
				_bat(c).quad_uv(key, mat, Vector3(p0.x, y0, p0.z) - right * half, Vector3(p1.x, y1, p1.z) - right * half, Vector3(p1.x, y1, p1.z) + right * half, Vector3(p0.x, y0, p0.z) + right * half, Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
			# centre line (dashed) or the Corso's median
			if not f["hill"] and String(f["surf"]) == "asphalt":
				if half >= 10.0:
					var c0 := a + dir * (_clear_for(e[0], e) + 3.0)
					var c1 := b - dir * (_clear_for(e[1], e) + 3.0)
					var ml := (c1 - c0).dot(dir)
					if ml > 10.0:
						# a low kerbed median (0.18 m, like the sidewalk curbs) that a car can bump over, with
						# tapered noses at both ends (3 m, stepping down and narrowing) so a car cutting the
						# corner of a junction rides up onto it instead of hanging on a square end
						var yaw := atan2(dir.x, dir.z)
						var mc := (c0 + c1) * 0.5
						var body := Vector3(2.0, 0.18, ml - 6.0)
						_bat(mc).box("median", median, Transform3D(Basis(Vector3.UP, yaw), mc + Vector3(0, 0.09, 0)), Vector3.ZERO, body, 1.0, ["ny"])
						for endp in [[c0, 1.0], [c1, -1.0]]:
							for k in 3:
								var w := 1.5 - k * 0.5
								var h := 0.14 - k * 0.04
								var pc: Vector3 = (endp[0] as Vector3) + dir * float(endp[1]) * (2.5 - k) + Vector3(0, h * 0.5, 0)
								_bat(pc).box("median", median, Transform3D(Basis(Vector3.UP, yaw), pc), Vector3.ZERO, Vector3(w, h, 1.0), 1.0, ["ny"])
						# collision: one low frustum with sloped sides and ends (3.2 m wide at the road, 1.6 m on
						# top, 0.16 m high, the ends ramping down over 3 m), so wheels roll up onto it and the car
						# body slides over instead of beaching on a vertical edge
						var hull := PackedVector3Array()
						for sx in [-1.0, 1.0]:
							for sz in [-1.0, 1.0]:
								hull.append(Vector3(sx * 1.6, -0.02, sz * ml * 0.5))
								hull.append(Vector3(sx * 0.8, 0.16, sz * (ml * 0.5 - 3.0)))
						var cs := CollisionShape3D.new()
						var sh := ConvexPolygonShape3D.new()
						sh.points = hull
						cs.shape = sh
						cs.transform = Transform3D(Basis(Vector3.UP, yaw), mc)
						(_cell(_ck(mc))["body"] as StaticBody3D).add_child(cs)
				else:
					var s := _clear_for(e[0], e) + 3.0
					while s < L - _clear_for(e[1], e) - 3.0:
						var p := a + dir * s
						var sz := Vector3(0.14, 0.01, 3.0) if absf(dir.z) > 0.5 else Vector3(3.0, 0.01, 0.14)
						_bat(p).box("lanepaint", paint, Transform3D.IDENTITY, Vector3(p.x, 0.006, p.z), sz, 1.0, ["ny"])
						s += 7.0
		if f["hill"] or not f["walk"]:
			continue
		# sidewalks both sides, stopping at the crossing streets' curbs, outside the old core
		var s0 := _clear_for(e[0], e)
		var s1 := L - _clear_for(e[1], e)
		if s1 - s0 < 1.0:
			continue
		for side in [-1.0, 1.0]:
			var off: Vector3 = right * side * (half + WALK * 0.5)
			# runs outside OLD
			var runs: Array = []
			var cur := -1.0
			var stp := 2.0
			var s := s0
			while s <= s1 + 0.001:
				var p := a + dir * minf(s, s1) + off
				var inside := OLD.has_point(Vector2(p.x, p.z))
				if not inside and cur < 0.0:
					cur = minf(s, s1)
				if (inside or s >= s1) and cur >= 0.0:
					var endp := minf(s, s1) if not inside else s - stp
					if endp - cur > 1.0:
						runs.append([cur, endp])
					cur = -1.0
				s += stp
			# close a run still open at the far end: s steps by 2 m from s0 and only lands on s1 when s1 - s0 is
			# even, so most blocks lost their whole sidewalk (no pavement, kerb, lamps, parking or walkers)
			if cur >= 0.0 and s1 - cur > 1.0:
				runs.append([cur, s1])
			for rn in runs:
				var pa := a + dir * float(rn[0]) + off
				var pb := a + dir * float(rn[1]) + off
				var c := (pa + pb) * 0.5
				var sz := Vector3(absf((pb - pa).x) + absf(right.x) * WALK, 0.4, absf((pb - pa).z) + absf(right.z) * WALK)
				_bat(c).box("walk", walk, Transform3D.IDENTITY, Vector3(c.x, CURB_H - 0.2, c.z), sz, 1.0, ["ny"])
				_walk_col(Vector3(c.x, CURB_H - 0.2, c.z), sz, right * side, dir)
				var cc: Vector3 = c - right * side * (WALK * 0.5 - 0.12)
				var csz := Vector3(absf((pb - pa).x) + absf(right.x) * 0.24, CURB_H + 0.14, absf((pb - pa).z) + absf(right.z) * 0.24)
				_bat(c).box("curb", curb, Transform3D.IDENTITY, Vector3(cc.x, CURB_H * 0.5 - 0.06, cc.z), csz, 1.0, ["ny"])
				# pedestrian lane, parking along the curb, lamps
				var lane_off: Vector3 = right * side * (half + WALK * 0.55)
				city_walk.append([a + dir * float(rn[0]) + lane_off + Vector3(0, CURB_H, 0), a + dir * float(rn[1]) + lane_off + Vector3(0, CURB_H, 0)])
				var yaw := atan2(dir.x, dir.z) + (0.0 if side > 0 else PI)
				# parking along the kerb only where a parked car leaves the traffic lane clear: 6-7 m half-width
				# streets (lane centre at half/2, the car's inner side ~half-2.1) and the Corso's outer lanes
				# (traffic keeps to the inner lane); never on 5 m streets, where a parked car filled the lane
				# and squeezed cars onto the sidewalk (Lido drivetest, 2026-12-27)
				if (half >= 6.0 and half <= 7.0) or half >= 9.0:
					var ps := float(rn[0]) + 12.0
					var pgap := 16.0 if half >= 9.0 else 23.0
					while ps < float(rn[1]) - 12.0:
						city_park.append([a + dir * ps + right * side * (half - 1.1), yaw + (PI if side > 0 else 0.0)])
						ps += pgap + rng.randf() * 14.0
				# lamps 0.9 m in from the kerb (trees stand at 1.4) and 12+ m from the corners, where cars cut across the kerb
				var ls := float(rn[0]) + 12.0 + (12.0 if side > 0 else 0.0)
				while ls < float(rn[1]) - 12.0:
					var lp: Vector3 = a + dir * ls + right * side * (half + 0.9)
					_job(lp, "_lamp", [Vector3(lp.x, CURB_H, lp.z), atan2(-right.x * side, -right.z * side)])
					lamp_pts.append(Vector3(lp.x, CURB_H + 3.62 * 1.18, lp.z))
					_cbox(Vector3(lp.x, 2.0, lp.z), Vector3(0.25, 4.0, 0.25))
					ls += 34.0
				# street furniture and trees on wide sidewalks (detail)
				_job(c, "_furniture", [pa + right * side * (WALK * 0.35), pb + right * side * (WALK * 0.35), String(e[3]), half])
				if String(e[3]) == "Corso Vittoria":
					_job(c, "_corso_dress", [pa, pb, right * side])

# ======================================================================================= Monte Sereno terrain
func _terrain() -> void:
	var grass := Mats.surface("aerial_grass_rock", 18.0, Color(0.9, 0.95, 0.82), 1.0)
	var rock := Mats.surface("stone_wall", 3.0, Color(0.72, 0.7, 0.66))
	var X0 := -1004.0
	var X1 := -428.0
	var Z0 := -604.0
	var Z1 := 140.0
	var sp := 4.0
	var nx := int((X1 - X0) / sp) + 1
	var nz := int((Z1 - Z0) / sp) + 1
	# hill road segments bucketed (40 m) for flattening
	var hill_e: Array = []
	for e in plan.edges:
		if (e[4] as Dictionary)["hill"]:
			hill_e.append(e)
	var buckets := {}
	for i in hill_e.size():
		var a := plan.npos(hill_e[i][0])
		var b := plan.npos(hill_e[i][1])
		var mn := Vector2(minf(a.x, b.x), minf(a.z, b.z)) - Vector2(16, 16)
		var mx := Vector2(maxf(a.x, b.x), maxf(a.z, b.z)) + Vector2(16, 16)
		for bx in range(int(floor(mn.x / 40.0)), int(floor(mx.x / 40.0)) + 1):
			for bz in range(int(floor(mn.y / 40.0)), int(floor(mx.y / 40.0)) + 1):
				var key := Vector2i(bx, bz)
				if not buckets.has(key):
					buckets[key] = []
				buckets[key].append(i)
	var H := PackedFloat32Array()
	H.resize(nx * nz)
	for iz in nz:
		for ix in nx:
			var x := X0 + ix * sp
			var z := Z0 + iz * sp
			var h := CityPlan.height(x, z)
			if z > 92.0:
				h = lerpf(h, -5.5, CityPlan._ss(92.0, 118.0, z))
			# flatten onto the hill roads (road surface - 8 cm, blended out over 7 m beyond the shoulder)
			var key := Vector2i(int(floor(x / 40.0)), int(floor(z / 40.0)))
			if buckets.has(key):
				var bestd := INF
				var besty := 0.0
				var besth := 5.0
				for i in buckets[key]:
					var e: Array = hill_e[i]
					var a := plan.npos(e[0])
					var b := plan.npos(e[1])
					var a2 := Vector2(a.x, a.z)
					var ab := Vector2(b.x, b.z) - a2
					var t := clampf((Vector2(x, z) - a2).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
					var dd := (a2 + ab * t).distance_to(Vector2(x, z))
					if dd < bestd:
						bestd = dd
						besty = lerpf(a.y, b.y, t)
						besth = e[2]
				var w := 1.0 - CityPlan._ss(besth + 1.5, besth + 8.5, bestd)
				h = lerpf(h, besty - 0.08, w)
			H[iz * nx + ix] = h
	# visual mesh per 160 m cell, one trimesh collision per cell
	var faces_by_cell := {}
	for iz in nz - 1:
		for ix in nx - 1:
			var x := X0 + ix * sp
			var z := Z0 + iz * sp
			var p00 := Vector3(x, H[iz * nx + ix], z)
			var p10 := Vector3(x + sp, H[iz * nx + ix + 1], z)
			var p01 := Vector3(x, H[(iz + 1) * nx + ix], z + sp)
			var p11 := Vector3(x + sp, H[(iz + 1) * nx + ix + 1], z + sp)
			var c := (p00 + p11) * 0.5
			var steep := absf(p00.y - p11.y) > 3.2 or absf(p10.y - p01.y) > 3.2
			var b := _bat(c)
			var key := "rock" if steep else "terrain"
			var m: Material = rock if steep else grass
			b.tri(key, m, p00, p10, p11, 1.0)
			b.tri(key, m, p00, p11, p01, 1.0)
			var ck := _ck(c)
			if not faces_by_cell.has(ck):
				faces_by_cell[ck] = PackedVector3Array()
			var fa: PackedVector3Array = faces_by_cell[ck]
			# ConcavePolygonShape3D faces: clockwise from the front, same as the mesh
			fa.append_array([p00, p10, p11, p00, p11, p01])
	for ck in faces_by_cell:
		var cs := CollisionShape3D.new()
		var sh := ConcavePolygonShape3D.new()
		sh.set_faces(faces_by_cell[ck])
		cs.shape = sh
		(_cell(ck)["body"] as StaticBody3D).add_child(cs)
	# stone kerbs / low walls along the hill roads (detail) + guard posts on the outside of bends
	for e in hill_e:
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		_job((a + b) * 0.5, "_hill_edge", [a, b, float(e[2])])

# ======================================================================================= ramps (old curbs)
## Raised crossings where the new streets cross the old core's sidewalks, and the quay ramps.
func _ramps() -> void:
	var asph := _surf_mat("asphalt")
	# Via del Porto north over Garment Mile's north sidewalk (road along z), x 145..155
	_table(Vector3(150, 0, -87.75), Vector3(0, 0, 1), 10.0, 4.0, 0.17, 1.6, asph)
	# Garment Mile east over Via del Porto's east sidewalk (road along x), z -86..-74
	_table(Vector3(156.75, 0, -80), Vector3(1, 0, 0), 12.0, 4.0, 0.17, 1.6, asph)
	# Pier Row onto the quay apron (z 86) and the Banchina down off the apron's east end (x 178.5)
	_ramp(Vector3(150, 0, 85.3), Vector3(0, 0, 1), 10.0, 2.4, 0.0, 0.17, asph)
	_ramp(Vector3(181.25, 0, 93.0), Vector3(1, 0, 0), 14.0, 5.5, 0.15, 0.0, asph)

func _ramp(c: Vector3, along: Vector3, width: float, length: float, h0: float, h1: float, mat: Material) -> void:
	var r := Vector3(-along.z, 0, along.x) * width * 0.5
	var a := c - along * length * 0.5
	var b := c + along * length * 0.5
	var p0 := a + Vector3(0, h0, 0)
	var p1 := b + Vector3(0, h1, 0)
	_bat(c).quad_uv("road_asphalt", mat, p0 - r, p1 - r, p1 + r, p0 + r, Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
	_bat(c).quad_uv("road_asphalt", mat, p0 + r, p1 + r, p1 - r, p0 - r, Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
	var cs := CollisionShape3D.new()
	var sh := ConvexPolygonShape3D.new()
	sh.points = PackedVector3Array([p0 - r, p0 + r, p1 - r, p1 + r, a - r + Vector3(0, -0.05, 0), a + r + Vector3(0, -0.05, 0), b - r + Vector3(0, -0.05, 0), b + r + Vector3(0, -0.05, 0)])
	cs.shape = sh
	(_cell(_ck(c))["body"] as StaticBody3D).add_child(cs)

func _table(c: Vector3, along: Vector3, width: float, flat: float, h: float, slope: float, mat: Material) -> void:
	_ramp(c - along * (flat * 0.5 + slope * 0.5), along, width, slope, 0.0, h, mat)
	_ramp(c, along, width, flat, h, h, mat)
	_ramp(c + along * (flat * 0.5 + slope * 0.5), along, width, slope, h, 0.0, mat)

## Fill what is left of the ghosted old-core lots beside the new streets with plain buildings facing them.
func _ghost_fill() -> void:
	var lots: Array = []
	for st in [world.get("street"), world.get("district")]:
		if st:
			lots.append_array(st.ghosted)
	var corridors := [Rect2(141.5, -120, 17.0, 40), Rect2(150, -89.5, 40, 19.0), Rect2(-160, -8.6, 60, 17.2)]
	for g in lots:
		var fp: Rect2 = g["rect"]
		for cor in corridors:
			var i := (cor as Rect2).intersection(fp)
			if i.size.x < 0.3 or i.size.y < 0.3:
				continue
			# pieces of fp outside the corridor along the corridor's cross axis
			var pieces: Array = []
			if (cor as Rect2).size.y > (cor as Rect2).size.x:     # corridor runs along z: cut in x
				if fp.position.x < cor.position.x - 1.0:
					pieces.append([Rect2(fp.position.x, fp.position.y, cor.position.x - fp.position.x, fp.size.y), Vector3(1, 0, 0)])
				if fp.end.x > cor.end.x + 1.0:
					pieces.append([Rect2(cor.end.x, fp.position.y, fp.end.x - cor.end.x, fp.size.y), Vector3(-1, 0, 0)])
			else:
				if fp.position.y < cor.position.y - 1.0:
					pieces.append([Rect2(fp.position.x, fp.position.y, fp.size.x, cor.position.y - fp.position.y), Vector3(0, 0, 1)])
				if fp.end.y > cor.end.y + 1.0:
					pieces.append([Rect2(fp.position.x, cor.end.y, fp.size.x, fp.end.y - cor.end.y), Vector3(0, 0, -1)])
			for pc in pieces:
				var r: Rect2 = pc[0]
				var floors := int(g["floors"])
				_mass(r, H0C + floors * HFC, "tenement", Color(0.95, 0.88, 0.8), [pc[1]], false)

# ======================================================================================= buildings
const SHOPS := {
	"downtown": ["Gioielleria Ricci", "Sartoria Moderna", "Caffè Vittoria", "Libreria Mondo", "Profumeria Elena", "Ottica Sereni", "Radio & Televisori", "Calzature Rossi", "Agenzia Viaggi Sole", "Pasticceria Doria", "Tabaccheria", "Fotografo Lanza", "Cappelleria Moretti", "Orologeria Conti", "Dischi & Musica", "Farmacia Centrale", "Bar Corso", "Ristorante Al Porto", "Pellicceria Bruni", "Assicurazioni Vittoria", "Cartoleria", "Guanti & Cravatte", "Merceria Fina", "Banco Lotto"],
	"old": ["Forno San Vero", "Macelleria Bruno", "Merceria Lina", "Osteria del Duomo", "Candele & Ceri", "Arte Sacra", "Ferramenta Bassi", "Erbe e Spezie", "Vini Sfusi", "Barbiere Nino", "Latteria Rosa", "Calzolaio", "Trattoria Il Pozzo", "Salumeria", "Frutta e Verdura", "Pescheria", "Tabacchi", "Caffè del Duomo", "Drogheria", "Sartoria"],
	"arena": ["Bar Tre Leoni", "Dugout Tavern", "Bar Campione", "Pizzeria Diamante", "Tickets", "Ringside Grill", "Sports & Trophies", "Hot Dogs", "Birra Fresca", "Caffè Stadio"],
	"lido": ["Caffè del Mare", "Gelateria Riviera", "Caffè Riviera", "Bagni Aurora", "Frutti di Mare", "Pesca & Sport", "Costumi da Bagno", "Souvenirs", "Fritto Misto", "Bar Spiaggia", "Pizzeria Marechiaro", "Salt Water Taffy"],
	"palazzo": ["Banca Popolare", "Notaio Ferri", "Galleria d'Arte", "Hotel Duomo", "Studio Legale", "Antiquario"],
}
const TINTS := {
	"old": [Color(0.98, 0.84, 0.62), Color(0.95, 0.74, 0.55), Color(0.98, 0.9, 0.74), Color(0.92, 0.66, 0.52), Color(0.86, 0.82, 0.7), Color(0.97, 0.78, 0.6)],
	"palazzo": [Color(1.0, 0.92, 0.76), Color(0.98, 0.84, 0.6), Color(1.0, 0.96, 0.86), Color(0.95, 0.8, 0.62)],
	"tower": [Color(1, 1, 1), Color(0.95, 0.93, 0.9), Color(1.0, 0.97, 0.92), Color(0.9, 0.9, 0.92)],
	"stucco": [Color(0.98, 0.9, 0.86), Color(0.86, 0.95, 0.93), Color(0.98, 0.96, 0.84), Color(0.92, 0.88, 0.98), Color(1, 1, 1), Color(0.96, 0.86, 0.78)],
}

func _pick(a: Array):
	return a[rng.randi() % a.size()]

func _buildings() -> void:
	var special_rects: Array = []
	for sp in plan.specials:
		if sp.has("rect"):
			special_rects.append(sp["rect"])
	for bk in plan.blocks:
		var r: Rect2 = bk["rect"]
		var style: String = bk["style"]
		if style == "none":
			continue
		if style == "suburb":
			_suburb_block(r, special_rects)
			continue
		if style == "motel":
			_motel_block(r)
			continue
		# inset per side by the street that bounds it
		var sides := {"n": [Vector2(r.position.x, r.position.y), Vector2(r.end.x, r.position.y)], "s": [Vector2(r.position.x, r.end.y), Vector2(r.end.x, r.end.y)],
			"w": [Vector2(r.position.x, r.position.y), Vector2(r.position.x, r.end.y)], "e": [Vector2(r.end.x, r.position.y), Vector2(r.end.x, r.end.y)]}
		var ins := {}
		var has := {}
		for k in sides:
			var st := plan.street_along(sides[k][0], sides[k][1])
			has[k] = not st.is_empty() and String((st[4] as Dictionary).get("surf", "")) != "none"
			ins[k] = (float(st[2]) + (WALK if (st[4] as Dictionary)["walk"] else 1.5)) if has[k] else 1.0
		var x0: float = r.position.x + ins["w"]
		var x1: float = r.end.x - ins["e"]
		var z0: float = r.position.y + ins["n"]
		var z1: float = r.end.y - ins["s"]
		if x1 - x0 < 6.0 or z1 - z0 < 6.0:
			continue
		var D := {"downtown": 20.0, "old": 12.0, "palazzo": 16.0, "warehouse": 30.0, "arena": 14.0, "lido": 13.0}.get(style, 12.0) as float
		D = minf(D, minf(x1 - x0, z1 - z0) * 0.5)
		# north + south rows span the full width; west + east rows fill between them
		var rows := [
			["n", Vector2(x0, z0), Vector2(1, 0), x1 - x0, Vector3(0, 0, -1)],
			["s", Vector2(x1, z1), Vector2(-1, 0), x1 - x0, Vector3(0, 0, 1)],
			["w", Vector2(x0, z1 - (D if has["s"] else 0.0)), Vector2(0, -1), (z1 - z0) - (D if has["s"] else 0.0) - (D if has["n"] else 0.0), Vector3(-1, 0, 0)],
			["e", Vector2(x1, z0 + (D if has["n"] else 0.0)), Vector2(0, 1), (z1 - z0) - (D if has["s"] else 0.0) - (D if has["n"] else 0.0), Vector3(1, 0, 0)],
		]
		for row in rows:
			if not has[row[0]]:
				continue
			_row_lots(row[1], row[2], row[3], D, row[4], style, special_rects)

## One row of lots: start point (left corner of the facade line seen from the street), direction along
## the street, length, depth, outward normal.
func _row_lots(start: Vector2, along: Vector2, length: float, D: float, out: Vector3, style: String, special_rects: Array) -> void:
	var wr := {"downtown": Vector2(15, 26), "old": Vector2(7, 12), "palazzo": Vector2(14, 20), "warehouse": Vector2(22, 40), "arena": Vector2(9, 14), "lido": Vector2(11, 18)}.get(style, Vector2(9, 14)) as Vector2
	var s := 0.0
	while s < length - 3.0:
		var w := rng.randf_range(wr.x, wr.y)
		if length - (s + w) < wr.x * 0.6:
			w = length - s
		var p0 := start + along * s
		var p1 := start + along * (s + w)
		var inward := Vector2(-out.x, -out.z)
		var a := p0
		var b := p1 + inward * D
		var rect := Rect2(Vector2(minf(a.x, b.x), minf(a.y, b.y)), Vector2(absf(b.x - a.x), absf(b.y - a.y)))
		s += w
		var blocked := false
		for sr in special_rects:
			if (sr as Rect2).intersects(rect.grow(-0.5)):
				blocked = true
		if blocked:
			continue
		_lot(rect, out, style, p0, p1)

## A building on a lot: its massing (base layer) plus its street dressing (detail job).
func _lot(rect: Rect2, out: Vector3, style: String, p0: Vector2, p1: Vector2) -> void:
	var fstyle := "oldtown"
	var floors := 3
	var tint := Color.WHITE
	var shop := true
	var hf := HFC
	match style:
		"downtown":
			var t := rng.randf()
			if t < 0.5:
				fstyle = _pick(["tower_brick", "tower_stone", "tower_pier"])
				floors = rng.randi_range(8, 15)
				hf = 3.5
				tint = _pick(TINTS["tower"])
			elif t < 0.8:
				fstyle = "palazzo"
				floors = rng.randi_range(5, 7)
				tint = _pick(TINTS["palazzo"])
			else:
				fstyle = "tenement"
				floors = rng.randi_range(5, 8)
				tint = Color(0.95, 0.9, 0.86)
		"old":
			var t := rng.randf()
			fstyle = "oldtown" if t < 0.6 else ("palazzo" if t < 0.85 else "tenement")
			floors = rng.randi_range(3, 5)
			tint = _pick(TINTS["old"]) if fstyle != "tenement" else Color(0.95, 0.9, 0.86)
			shop = rng.randf() < 0.75
		"palazzo":
			fstyle = "palazzo"
			floors = rng.randi_range(4, 6)
			tint = _pick(TINTS["palazzo"])
		"warehouse":
			fstyle = "warehouse"
			floors = rng.randi_range(2, 4)
			hf = 4.5
			tint = Color(0.95, 0.9, 0.86)
			shop = false
		"arena":
			fstyle = _pick(["tenement", "stucco", "tenement"])
			floors = rng.randi_range(2, 4)
			tint = Color(0.95, 0.9, 0.86) if fstyle == "tenement" else _pick(TINTS["stucco"])
		"lido":
			fstyle = "stucco"
			floors = rng.randi_range(1, 2)
			tint = _pick(TINTS["stucco"])
	var H := H0C + floors * hf
	var setback := fstyle.begins_with("tower") and floors >= 10
	_mass(rect, H, fstyle, tint, [out], setback)
	if H > 14.0 and rect.size.x > 12.0 and rect.size.y > 12.0:
		var oc := OccluderInstance3D.new()
		var bo := BoxOccluder3D.new()
		bo.size = Vector3(rect.size.x - 1.0, H0C + 4.0 * hf - 1.0, rect.size.y - 1.0)
		oc.occluder = bo
		oc.position = Vector3(rect.get_center().x, bo.size.y * 0.5, rect.get_center().y)
		_cell(_ck(oc.position))["base"].add_child(oc)
	var nm := ""
	if shop:
		var lst: Array = SHOPS.get(style, SHOPS["old"])
		nm = lst[rng.randi() % lst.size()]
	_job(Vector3(rect.get_center().x, 0, rect.get_center().y), "_dress", [Vector3(p0.x, 0, p0.y), Vector3(p1.x, 0, p1.y), out, H, fstyle, nm, rng.randi(), style])

## Facade-textured mass: box on the rect, every side textured (windows), roof on top. `fronts` are the
## street sides (their ground floor gets the shop band in the detail layer). Towers can step back.
func _mass(rect: Rect2, H: float, fstyle: String, tint: Color, fronts: Array, setback: bool) -> void:
	var c := Vector3(rect.get_center().x, 0, rect.get_center().y)
	var b := _bat(c)
	var m: Material = fac[fstyle]
	var tw: float = FSTYLE[fstyle][0]
	var th: float = FSTYLE[fstyle][1]
	var Hb := H
	if setback:
		Hb = H0C + rng.randi_range(4, 6) * 3.5
	_box_fac(b, m, fstyle, rect, 0.0, Hb, tw, th, tint)
	var roof := Mats.surface("roof_3", 3.0, Color(0.6, 0.58, 0.56))
	if setback:
		var r2 := rect.grow(-3.5)
		if r2.size.x > 6.0 and r2.size.y > 6.0:
			_box_fac(b, m, fstyle, r2, Hb, H, tw, th, tint)
			b.box("roof", roof, Transform3D.IDENTITY, Vector3(c.x, H + 0.15, c.z), Vector3(r2.size.x, 0.3, r2.size.y), 1.0, ["ny"])
			_cbox(Vector3(c.x, (Hb + H) * 0.5, c.z), Vector3(r2.size.x, H - Hb, r2.size.y))
	b.box("roof", roof, Transform3D.IDENTITY, Vector3(c.x, Hb + 0.15, c.z), Vector3(rect.size.x, 0.3, rect.size.y), 1.0, ["ny"])
	# parapet
	var trim := Mats.surface("concrete_floor_02", 1.5, Color(0.86, 0.83, 0.77), 1.0)
	b.box("trim", trim, Transform3D.IDENTITY, Vector3(c.x, Hb + 0.55, rect.position.y + 0.15), Vector3(rect.size.x, 0.8, 0.3), 1.0, ["ny"])
	b.box("trim", trim, Transform3D.IDENTITY, Vector3(c.x, Hb + 0.55, rect.end.y - 0.15), Vector3(rect.size.x, 0.8, 0.3), 1.0, ["ny"])
	b.box("trim", trim, Transform3D.IDENTITY, Vector3(rect.position.x + 0.15, Hb + 0.55, c.z), Vector3(0.3, 0.8, rect.size.y), 1.0, ["ny"])
	b.box("trim", trim, Transform3D.IDENTITY, Vector3(rect.end.x - 0.15, Hb + 0.55, c.z), Vector3(0.3, 0.8, rect.size.y), 1.0, ["ny"])
	_cbox(Vector3(c.x, Hb * 0.5, c.z), Vector3(rect.size.x, Hb, rect.size.y))

## Four facade faces of a box from y0 to y1; UVs snap to whole bays/floors, offset by a random bay.
func _box_fac(b: FastBatch, m: Material, fstyle: String, r: Rect2, y0: float, y1: float, tw: float, th: float, tint: Color) -> void:
	var key := "fac_" + fstyle
	var corners := [Vector3(r.position.x, 0, r.end.y), Vector3(r.end.x, 0, r.end.y), Vector3(r.end.x, 0, r.position.y), Vector3(r.position.x, 0, r.position.y)]
	# faces: south (+z) a->b = (x0,z1)->(x1,z1) seen from +z; east (x1,z1)->(x1,z0); north (x1,z0)->(x0,z0); west (x0,z0)->(x0,z1)
	var bays_per_tile := 4.0 if tw < 20.0 else 6.0
	var vtop := 0.0
	for i in 4:
		var pa: Vector3 = corners[i]
		var pb: Vector3 = corners[(i + 1) % 4]
		var L := pa.distance_to(pb)
		var bay := tw / bays_per_tile
		var nb := maxf(1.0, round(L / bay))
		var u0 := float(rng.randi_range(0, int(bays_per_tile) - 1)) / bays_per_tile
		var u1 := u0 + nb / bays_per_tile
		var v0 := vtop
		var v1 := vtop + (y1 - y0) / th
		if y0 < 0.1:
			# the ground floor starts the bottom of a floor band: align so that floors end at the top
			v0 = vtop
		b.quad_uv(key, m, Vector3(pa.x, y1, pa.z), Vector3(pb.x, y1, pb.z), Vector3(pb.x, y0, pb.z), Vector3(pa.x, y0, pa.z), Vector2(u0, v0), Vector2(u1, v0), Vector2(u1, v1), Vector2(u0, v1), tint)

# ----------------------------------------------------------------------------- suburbs + motels
func _suburb_block(r: Rect2, special_rects: Array) -> void:
	var lawn := Mats.surface("leafy_grass", 4.0, Color(0.8, 0.9, 0.7), 1.0)
	# lawns over the whole block (base) at y 0.02
	var b := _bat(Vector3(r.get_center().x, 0, r.get_center().y))
	var g := r.grow(-9.0)
	for sr in special_rects:
		if (sr as Rect2).intersects(r):
			return
	if g.size.x > 4.0 and g.size.y > 4.0:
		b.quad_uv("lawn", lawn, Vector3(g.position.x, 0.02, g.position.y), Vector3(g.end.x, 0.02, g.position.y), Vector3(g.end.x, 0.02, g.end.y), Vector3(g.position.x, 0.02, g.end.y), Vector2(g.position.x, g.position.y) / 4.0, Vector2(g.end.x, g.position.y) / 4.0, Vector2(g.end.x, g.end.y) / 4.0, Vector2(g.position.x, g.end.y) / 4.0)
	# houses along the two long sides (facing the streets north and south), driveways, gardens
	for side in [-1.0, 1.0]:
		var zf := (r.position.y + 9.0 + 7.0) if side < 0 else (r.end.y - 9.0 - 7.0)
		var x := r.position.x + 18.0
		while x < r.end.x - 22.0:
			var w := rng.randf_range(9.0, 12.0)
			var d := rng.randf_range(8.0, 10.0)
			var hr := Rect2(x, zf - (0.0 if side < 0 else d), w, d)
			if side < 0:
				hr = Rect2(x, zf, w, d)
			var tint: Color = _pick(TINTS["stucco"])
			_bungalow(hr, Vector3(0, 0, side), tint)
			x += w + rng.randf_range(10.0, 16.0)

func _bungalow(r: Rect2, out: Vector3, tint: Color) -> void:
	var c := Vector3(r.get_center().x, 0, r.get_center().y)
	var b := _bat(c)
	_box_fac(b, fac["stucco"], "stucco", r, 0.0, 3.4, 12.0, 13.6, tint)
	# hipped roof (four sloped faces to a ridge)
	var roofm := Mats.surface("roof_3", 2.2, [Color(0.75, 0.42, 0.32), Color(0.4, 0.42, 0.45), Color(0.55, 0.38, 0.3)][rng.randi() % 3], 1.0)
	var y0 := 3.4
	var y1 := 3.4 + 2.2
	var ov := 0.5
	var x0 := r.position.x - ov
	var x1 := r.end.x + ov
	var z0 := r.position.y - ov
	var z1 := r.end.y + ov
	var inset := minf(r.size.x, r.size.y) * 0.5 + ov
	var rx0 := x0 + inset
	var rx1 := x1 - inset
	if rx1 < rx0:
		rx0 = (x0 + x1) * 0.5
		rx1 = rx0
	var zc := (z0 + z1) * 0.5
	var A := Vector3(x0, y0, z0)
	var B := Vector3(x1, y0, z0)
	var C := Vector3(x1, y0, z1)
	var Dd := Vector3(x0, y0, z1)
	var R0 := Vector3(rx0, y1, zc)
	var R1 := Vector3(rx1, y1, zc)
	# north slope (faces -z): A,B,R1,R0 ; south: C,Dd,R0,R1 ; west: Dd,A,R0 ; east: B,C,R1 (clockwise from outside)
	b.tri("broof", roofm, A, R0, R1, 0.5)
	b.tri("broof", roofm, A, R1, B, 0.5)
	b.tri("broof", roofm, C, R1, R0, 0.5)
	b.tri("broof", roofm, C, R0, Dd, 0.5)
	b.tri("broof", roofm, Dd, R0, A, 0.5)
	b.tri("broof", roofm, B, R1, C, 0.5)
	_cbox(Vector3(c.x, 1.7, c.z), Vector3(r.size.x, 3.4, r.size.y))
	_job(c, "_bungalow_dress", [r, out])

func _motel_block(r: Rect2) -> void:
	# long two-storey motel wings facing Viale delle Palme (south side of the block) + parking courts
	var z1 := r.end.y - 6.0 - WALK
	var x := r.position.x + 12.0
	var names := ["MOTEL CORALLINA", "SEA BREEZE MOTOR COURT", "MOTEL STELLA MARINA", "PALM COURT MOTEL", "MOTEL AZZURRO", "SAND DOLLAR MOTEL"]
	while x < r.end.x - 40.0:
		var w := rng.randf_range(44.0, 58.0)
		w = minf(w, r.end.x - 12.0 - x)
		var mr := Rect2(x, z1 - 24.0, w, 11.0)
		var tint: Color = _pick(TINTS["stucco"])
		_mass(mr, 7.2, "stucco", tint, [Vector3(0, 0, 1)], false)
		_job(Vector3(mr.get_center().x, 0, mr.get_center().y), "_motel_dress", [mr, names[rng.randi() % names.size()], rng.randi()])
		x += w + rng.randf_range(14.0, 22.0)
	# the north half of the block: bungalow rows
	var r2 := Rect2(r.position.x, r.position.y, r.size.x, r.size.y - 60.0)
	if r2.size.y > 40.0:
		_suburb_block(r2, [])

# ======================================================================================= landmarks
func _special_proxies() -> void:
	var stone := Mats.surface("plaster_stone_wall_01", 2.0, Color(0.9, 0.87, 0.8))
	for sp in plan.specials:
		var k: String = sp["kind"]
		if sp.has("rect"):
			var r: Rect2 = sp["rect"]
			var c := Vector3(r.get_center().x, 0, r.get_center().y)
			_job(c, "_sp_" + k, [sp])
			# low proxies seen from afar (HLOD), plus the landmark's collision (always loaded)
			match k:
				"duomo":
					_hlod(c).box("hl", stone, Transform3D.IDENTITY, Vector3(c.x, 14, -110), Vector3(52, 28, 70))
					_hlod(c).box("hl", stone, Transform3D.IDENTITY, Vector3(-230, 26, -73), Vector3(10, 52, 10))
					_hlod(c).box("hl", stone, Transform3D.IDENTITY, Vector3(-200, 26, -73), Vector3(10, 52, 10))
					_cbox(Vector3(-215, 14, -110), Vector3(52, 28, 70))
					_cbox(Vector3(-215, 20, -73), Vector3(42, 40, 8))
				"cityhall", "theater", "bank", "department":
					var hh: float = {"cityhall": 22.0, "theater": 20.0, "bank": 16.0, "department": 24.0}[k]
					_hlod(c).box("hl", stone, Transform3D.IDENTITY, Vector3(c.x, hh * 0.5, c.z), Vector3(r.size.x, hh, r.size.y))
					_cbox(Vector3(c.x, hh * 0.5, c.z), Vector3(r.size.x, hh, r.size.y))
				"stadium":
					_hlod(c).box("hl", stone, Transform3D.IDENTITY, Vector3(c.x, 9, r.position.y + 10), Vector3(r.size.x, 18, 20))
					_hlod(c).box("hl", stone, Transform3D.IDENTITY, Vector3(c.x, 9, r.end.y - 10), Vector3(r.size.x, 18, 20))
					_hlod(c).box("hl", stone, Transform3D.IDENTITY, Vector3(r.position.x + 10, 9, c.z), Vector3(20, 18, r.size.y))
					_hlod(c).box("hl", stone, Transform3D.IDENTITY, Vector3(r.end.x - 10, 9, c.z), Vector3(20, 18, r.size.y))
					for sd in [[c.x, r.position.y + 10, r.size.x, 20], [c.x, r.end.y - 10, r.size.x, 20], [r.position.x + 10, c.z, 20, r.size.y], [r.end.x - 10, c.z, 20, r.size.y]]:
						_cbox(Vector3(sd[0], 9, sd[1]), Vector3(sd[2], 18, sd[3]))
				"gasworks":
					for gp in [Vector3(214, 0, -30), Vector3(254, 0, 20)]:
						_hlod(c).box("hl", Mats.plain(Color(0.42, 0.46, 0.44), 0.6, 0.3, "gasholder"), Transform3D.IDENTITY, gp + Vector3(0, 13, 0), Vector3(30, 26, 30))
						_cbox(gp + Vector3(0, 13, 0), Vector3(28, 26, 28))
				"liftbridge":
					for tx in [562.0, 598.0]:
						for tz in [85.5, 100.5]:
							_cbox(Vector3(tx, 14, tz), Vector3(2.2, 28, 2.2))
					# drivable deck over the canal
					_bat(c).box("road_asphalt", _surf_mat("asphalt"), Transform3D.IDENTITY, Vector3(580, -0.3, 93), Vector3(42, 0.6, 15), 1.0)
					_cbox(Vector3(580, -0.3, 93), Vector3(42, 0.6, 15))
				"beach":
					_beach(r)
				"amusement":
					var deck := Mats.surface("weathered_planks", 2.0, Color(0.85, 0.8, 0.74), 1.0, false)
					var pr := Rect2(r.position.x, 110, r.size.x, 160)
					_bat(c).box("pierdeck", deck, Transform3D.IDENTITY, Vector3(pr.get_center().x, CURB_H - 0.12, pr.get_center().y), Vector3(pr.size.x, 0.24, pr.size.y), 0.5)
					_cbox(Vector3(pr.get_center().x, CURB_H - 0.12, pr.get_center().y), Vector3(pr.size.x, 0.24, pr.size.y))
					_hlod(c).box("hl", Mats.plain(Color(0.9, 0.9, 0.9), 0.5, 0.2, "wheelproxy"), Transform3D.IDENTITY, Vector3(c.x, 18, 235), Vector3(2, 34, 34))
				"drivein":
					_hlod(c).box("hl", Mats.plain(Color(0.92, 0.92, 0.9), 0.8, 0.0, "screenproxy"), Transform3D.IDENTITY, Vector3(c.x, 9, r.position.y + 4), Vector3(36, 16, 1.5))
					_cbox(Vector3(c.x, 9, r.position.y + 4), Vector3(36, 16, 1.5))
				"cranes":
					for cx0 in CRANE_X:
						var cx: float = cx0
						_hlod(Vector3(cx, 0, 98)).box("hl", Mats.plain(Color(0.55, 0.22, 0.12), 0.6, 0.4, "craneproxy"), Transform3D.IDENTITY, Vector3(cx, 16, 96), Vector3(10, 32, 3))
						for lx in [cx - 5.0, cx + 5.0]:
							_cbox(Vector3(lx, 8, 84.2), Vector3(0.8, 16, 0.8))
							_cbox(Vector3(lx, 8, 99.5), Vector3(0.8, 16, 0.8))
				"market":
					_cbox(Vector3(c.x, 4, -57), Vector3(48, 8, 26))
		else:
			_job(sp["pos"], "_sp_" + k, [sp])
	# Googie diners, gas stations and the police stations at their POIs (detail jobs; proxies + collision)
	for p in plan.pois:
		var k2: String = p["kind"]
		if k2 in ["diner", "gas", "police"]:
			# the building stands behind the sidewalk of its street and clear of the other streets (the plan's
			# POI points sit inside wide carriageways; roadcheck found diners / gas stations 1-3 m into the road)
			var an: Array = _poi_anchor(p["pos"], 20.0 if k2 == "gas" else 16.0)
			var pos: Vector3 = an[0]
			var bk: Vector3 = an[1]
			var q: Dictionary = (p as Dictionary).duplicate()
			q["pos"] = pos
			q["back"] = bk
			_job(pos, "_poi_building", [q])
			var bsz := Vector3(14, 5, 10) if k2 != "police" else Vector3(16, 9, 12)
			if absf(bk.x) > 0.5:
				bsz = Vector3(bsz.z, bsz.y, bsz.x)
			_cbox(pos + Vector3(0, bsz.y * 0.5, 0) + bk * (9.0 if k2 != "police" else 7.2), bsz)

## Where a POI building's street front goes: the point at the back of the nearest street's sidewalk (half +
## WALK - 0.4 from its centre line), slid along that street until a `w`-wide, 15 m deep lot behind it keeps
## 2.5 m clear of every other carriageway. Returns [anchor, back].
func _poi_anchor(p0: Vector3, w: float) -> Array:
	var back := _poi_back(p0)
	var best_e: Array = []
	var bd := INF
	for e in plan.edges:
		if String((e[4] as Dictionary)["surf"]) == "none":
			continue
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		var a2 := Vector2(a.x, a.z)
		var ab := Vector2(b.x, b.z) - a2
		var t := clampf((Vector2(p0.x, p0.z) - a2).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
		var d := (a2 + ab * t).distance_to(Vector2(p0.x, p0.z))
		var dir := ab.normalized()
		# the street the building faces runs across `back`
		if absf(dir.dot(Vector2(back.x, back.z))) < 0.3 and d < bd:
			bd = d
			best_e = e
	if best_e.is_empty():
		return [p0, back]
	var half: float = best_e[2]
	var ea := plan.npos(best_e[0])
	var eb := plan.npos(best_e[1])
	var along := Vector3(eb.x - ea.x, 0, eb.z - ea.z).normalized()
	# foot of p0 on the street line, then out to the back of the sidewalk
	var foot := ea + along * (p0 - ea).dot(along)
	foot.y = p0.y
	var base := foot + back * (half + WALK - 0.4)
	for k in 31:
		var off := float((k + 1) / 2) * 2.0 * (1.0 if k % 2 == 1 else -1.0)
		var c := base + along * off
		if _lot_clear(c, back, along, w, best_e):
			return [c, back]
	return [base, back]

func _lot_clear(c: Vector3, back: Vector3, along: Vector3, w: float, own: Array) -> bool:
	for e in plan.edges:
		if e == own or String((e[4] as Dictionary)["surf"]) == "none":
			continue
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		var a2 := Vector2(a.x, a.z)
		var ab := Vector2(b.x, b.z) - a2
		var lim := float(e[2]) + 2.5
		for u in [-0.5, 0.0, 0.5]:
			for v in [0.0, 7.5, 15.0]:
				var q := c + along * (w * float(u) + signf(float(u)) * 1.0) + back * float(v)
				var q2 := Vector2(q.x, q.z)
				var t := clampf((q2 - a2).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
				if (a2 + ab * t).distance_to(q2) < lim:
					return false
	return true

## Unit vector from a POI on the sidewalk to the lot behind it (away from the nearest street).
func _poi_back(p: Vector3) -> Vector3:
	var best := Vector3(0, 0, -1)
	var bd := INF
	for e in plan.edges:
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		var a2 := Vector2(a.x, a.z)
		var ab := Vector2(b.x, b.z) - a2
		var t := clampf((Vector2(p.x, p.z) - a2).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
		var q := a2 + ab * t
		var d := q.distance_to(Vector2(p.x, p.z))
		if d < bd and d > 0.01:
			bd = d
			var v := (Vector2(p.x, p.z) - q).normalized()
			best = Vector3(v.x, 0, v.y)
	if absf(best.x) > absf(best.z):
		return Vector3(signf(best.x), 0, 0)
	return Vector3(0, 0, signf(best.z))

func _beach(r: Rect2) -> void:
	var sand := Mats.surface("coast_sand_01", 4.0, Color(1.0, 0.95, 0.85), 1.0)
	var boards := Mats.surface("weathered_planks", 2.0, Color(0.85, 0.8, 0.74), 1.0, false)
	var z0 := 110.0
	var z1 := 172.0
	var n := 8
	var faces := PackedVector3Array()
	var x := r.position.x
	while x < r.end.x - 0.1:
		var x1 := minf(r.end.x, x + 50.0)
		for k in n:
			var za := lerpf(z0, z1, float(k) / n)
			var zb := lerpf(z0, z1, float(k + 1) / n)
			var ya := lerpf(0.0, -2.6, pow(float(k) / n, 1.3))
			var yb := lerpf(0.0, -2.6, pow(float(k + 1) / n, 1.3))
			var p00 := Vector3(x, ya, za)
			var p10 := Vector3(x1, ya, za)
			var p01 := Vector3(x, yb, zb)
			var p11 := Vector3(x1, yb, zb)
			_bat((p00 + p11) * 0.5).quad_uv("sand", sand, p00, p10, p11, p01, Vector2(x, za) / 4.0, Vector2(x1, za) / 4.0, Vector2(x1, zb) / 4.0, Vector2(x, zb) / 4.0)
			faces.append_array([p00, p10, p11, p00, p11, p01])
		x = x1
	var cs := CollisionShape3D.new()
	var sh := ConcavePolygonShape3D.new()
	sh.set_faces(faces)
	cs.shape = sh
	(_cell(_ck(Vector3(r.get_center().x, 0, 120)))["body"] as StaticBody3D).add_child(cs)
	# the boardwalk (z 103.5..110, top at sidewalk height)
	var bx := r.position.x
	while bx < r.end.x - 0.1:
		var bx1 := minf(r.end.x, bx + 60.0)
		_bat(Vector3((bx + bx1) * 0.5, 0, 106.75)).box("boardwalk", boards, Transform3D.IDENTITY, Vector3((bx + bx1) * 0.5, 0.0, 106.75), Vector3(bx1 - bx, 0.3, 6.5), 0.5)
		_cbox(Vector3((bx + bx1) * 0.5, 0.0, 106.75), Vector3(bx1 - bx, 0.3, 6.5))
		bx = bx1
	city_walk.append([Vector3(r.position.x + 5, 0.15, 107), Vector3(r.end.x - 5, 0.15, 107)])

# ======================================================================================= trees + lamps (lists)
func _trees_and_lamps() -> void:
	# avenue trees along the Corso and the Lungomare; cypresses and umbrella pines on Monte Sereno
	for e in plan.edges:
		var f: Dictionary = e[4]
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		var nm: String = e[3]
		var d := b - a
		var L := Vector2(d.x, d.z).length()
		if L < 1.0:
			continue
		var dir := Vector3(d.x, 0, d.z) / L
		var right := Vector3(-dir.z, 0, dir.x)
		var kind := ""
		var gap := 16.0
		var off := float(e[2]) + 1.4
		if nm == "Corso Vittoria":
			kind = "plane"
		elif nm in ["Lungomare", "Viale delle Palme", "Viale del Lido", "the Causeway"]:
			kind = "palm"
			gap = 18.0
			if nm == "the Causeway":
				off = float(e[2]) + 1.2
		elif f["hill"]:
			kind = "hill"
			gap = 13.0
			off = float(e[2]) + 4.0
		elif nm in ["Viale dei Pini", "Viale Monte Sereno", "Via Nazionale"]:
			kind = "pine"
			gap = 24.0
		if nm == "Corso Vittoria":
			# overhead in self-contained spans (two poles + the wires between them), each a job in its own cell,
			# so streaming never shows a stretch of wire without its poles (two floated over the Corso)
			var t0 := _clear_for(e[0], e) + WALK + 1.5
			var t1 := L - _clear_for(e[1], e) - WALK - 1.5
			if t1 - t0 > 8.0:
				var nsp := maxi(1, int(round((t1 - t0) / 35.0)))
				for k in nsp:
					var pa := a + dir * lerpf(t0, t1, float(k) / nsp)
					var pb := a + dir * lerpf(t0, t1, float(k + 1) / nsp)
					_job((pa + pb) * 0.5, "_trolley", [pa, pb, k == 0])
		if kind == "":
			continue
		var s := 10.0
		while s < L - 10.0:
			for side in [-1.0, 1.0]:
				var p: Vector3 = a.lerp(b, s / L) + right * side * (off + (rng.randf_range(0.0, 6.0) if kind == "hill" else 0.0))
				if OLD.has_point(Vector2(p.x, p.z)):
					continue
				var k := kind
				if kind == "hill":
					k = "cypress" if rng.randf() < 0.6 else "umbrella"
					p.y = CityPlan.height(p.x, p.z) - 0.2
					if rng.randf() < 0.35:
						continue
				else:
					p.y = CURB_H
				_job(p, "_tree", [p, k, rng.randf() * TAU, rng.randf_range(0.85, 1.2)])
			s += gap + rng.randf_range(-2.0, 2.0)
	# scattered pines and cypresses on the open hillside
	for i in 260:
		var p := Vector3(rng.randf_range(-990, -470), 0, rng.randf_range(-590, 95))
		if CityPlan.height(p.x, p.z) < 2.0:
			continue
		var near_road := false
		for e in plan.edges:
			if not (e[4] as Dictionary)["hill"]:
				continue
			var a := plan.npos(e[0])
			var b := plan.npos(e[1])
			var a2 := Vector2(a.x, a.z)
			var ab := Vector2(b.x, b.z) - a2
			var t := clampf((Vector2(p.x, p.z) - a2).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
			if (a2 + ab * t).distance_to(Vector2(p.x, p.z)) < 10.0:
				near_road = true
				break
		if near_road:
			continue
		p.y = CityPlan.height(p.x, p.z) - 0.3
		_job(p, "_tree", [p, "cypress" if rng.randf() < 0.45 else "umbrella", rng.randf() * TAU, rng.randf_range(0.8, 1.3)])
	# villas along the hill roads (gates, gardens, stone plinths)
	var vi := 0
	for e in plan.edges:
		if not (e[4] as Dictionary)["hill"]:
			continue
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		if a.distance_to(b) < 18.0:
			continue
		vi += 1
		if vi % 3 != 0:
			continue
		var d := (b - a)
		var dir := Vector3(d.x, 0, d.z).normalized()
		var right := Vector3(-dir.z, 0, dir.x)
		var side := 1.0 if vi % 2 == 0 else -1.0
		var m := (a + b) * 0.5
		var vc := m + right * side * (float(e[2]) + 16.0)
		vc.y = CityPlan.height(vc.x, vc.z)
		if vc.z > 88.0:
			continue
		var out := -right * side
		var sd := rng.randi()
		# keep the plinth off every carriageway (one stood 1.8 m into Salita dei Pini at a bend; roadcheck)
		var pw := 22.0 + float(sd % 6)
		var pd := 18.0 + float(sd % 4)
		if _rect_near_road(Rect2(vc.x - pw * 0.5, vc.z - pd * 0.5, pw, pd), 1.0):
			continue
		_villa(vc, out, sd)

## True when any point of `r` (sampled every ~2 m) is within half + `margin` of a street's centre line.
func _rect_near_road(r: Rect2, margin: float) -> bool:
	var nx := int(ceil(r.size.x / 2.0))
	var nz := int(ceil(r.size.y / 2.0))
	for e in plan.edges:
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		var a2 := Vector2(a.x, a.z)
		var ab := Vector2(b.x, b.z) - a2
		var lim := float(e[2]) + margin
		# quick reject: segment bbox vs rect grown by lim
		var bb := Rect2(a2, Vector2.ZERO).expand(a2 + ab).grow(lim)
		if not bb.intersects(r):
			continue
		for ix in nx + 1:
			for iz in nz + 1:
				var q := r.position + Vector2(r.size.x * float(ix) / nx, r.size.y * float(iz) / nz)
				var t := clampf((q - a2).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
				if (a2 + ab * t).distance_to(q) < lim:
					return true
	return false

func _villa(c: Vector3, out: Vector3, seed_i: int) -> void:
	var w := 16.0 + float(seed_i % 6)
	var d := 12.0 + float(seed_i % 4)
	var r := Rect2(c.x - w * 0.5, c.z - d * 0.5, w, d)
	var b := _bat(c)
	var base_y := c.y - 3.0
	var top := c.y + 0.2
	var stone := Mats.surface("stone_wall", 2.4, Color(0.86, 0.82, 0.74))
	b.box("plinth", stone, Transform3D.IDENTITY, Vector3(c.x, (base_y + top) * 0.5, c.z), Vector3(w + 6, top - base_y, d + 6), 1.0, ["ny"])
	_cbox(Vector3(c.x, (base_y + top) * 0.5, c.z), Vector3(w + 6, top - base_y, d + 6))
	var tint: Color = [Color(1, 0.98, 0.94), Color(1.0, 0.92, 0.8), Color(0.98, 0.86, 0.76), Color(0.95, 0.95, 0.9)][seed_i % 4]
	var H := 7.6 if seed_i % 3 else 11.0
	var fb := FastBatch.new()
	fb.origin = b.origin
	_box_fac(b, fac["villa"], "villa", r, top, top + H, 12.0, 13.6, tint)
	var roofm := Mats.surface("roof_3", 2.2, Color(0.78, 0.45, 0.33), 1.0)
	# low hipped terracotta roof
	var y0 := top + H
	var y1 := y0 + 2.6
	var ov := 0.7
	var A := Vector3(r.position.x - ov, y0, r.position.y - ov)
	var B := Vector3(r.end.x + ov, y0, r.position.y - ov)
	var C := Vector3(r.end.x + ov, y0, r.end.y + ov)
	var Dd := Vector3(r.position.x - ov, y0, r.end.y + ov)
	var inset := minf(w, d) * 0.5 + ov
	var R0 := Vector3(r.position.x - ov + inset, y1, c.z)
	var R1 := Vector3(r.end.x + ov - inset, y1, c.z)
	b.tri("vroof", roofm, A, R0, R1, 0.5)
	b.tri("vroof", roofm, A, R1, B, 0.5)
	b.tri("vroof", roofm, C, R1, R0, 0.5)
	b.tri("vroof", roofm, C, R0, Dd, 0.5)
	b.tri("vroof", roofm, Dd, R0, A, 0.5)
	b.tri("vroof", roofm, B, R1, C, 0.5)
	_cbox(Vector3(c.x, top + H * 0.5, c.z), Vector3(w, H, d))
	_job(c, "_villa_dress", [c, out, w, d, top, seed_i])

# ======================================================================================= street life
## Locals and parked cars for the new districts live in pools that follow Renzo: a pedestrian far behind
## him is moved to a sidewalk 40-140 m away (out of view), a parked car to a free kerb spot nearby.
var ped_pool: Array = []
var car_pool: Array = []
var _life_t := 0.0
var _life_rng := RandomNumberGenerator.new()

func setup_life() -> void:
	_life_rng.seed = 77
	var avatars := ["Business_Male_02", "Business_Female_03:polka", "Male_Adult_02", "Business_Female_01", "Business_Male_03:pinstripe", "Female_Adult_09", "Male_Adult_03", "Business_Female_03:polka_red", "Business_Male_04", "Male_Adult_14"]
	var n := 18 if Settings.preset >= 2 else (12 if Settings.preset == 1 else 6)
	for i in n:
		var p := Pedestrian.new()
		p.name = "CityLocal_%d" % i
		world.add_child(p)
		p.setup(avatars[i % avatars.size()], city_walk[_life_rng.randi() % city_walk.size()], randf(), world.get("player"))
		p.global_position = Vector3(0, -50, 0)
		p.set_meta("parked", true)
		p.visible = false
		p.process_mode = Node.PROCESS_MODE_DISABLED
		ped_pool.append(p)
		(world.get("peds") as Array).append(p)
	var models := ["1950s-sedan", "two-tone-hardtop", "1950s-station-wagon", "lead-sled", "classic-car", "1950s-pickup-truck", "luxury-coupe", "forties-convertible", "cinquina", "tailfin-convertible"]
	var nc := 14 if Settings.preset >= 2 else (10 if Settings.preset == 1 else 6)
	for i in nc:
		var c := Car.new()
		c.model_name = models[i % models.size()]
		c.paint = Car.PAINTS[(i * 3 + 1) % Car.PAINTS.size()]
		c.repaint = true
		c.name = "CityParked_%d" % i
		world.add_child(c)
		c.global_position = Vector3(0, -60 - i * 4, 0)
		c.freeze = true
		c.visible = false
		c.set_meta("parked", true)
		car_pool.append(c)
		(world.get("cars") as Array).append(c)

func _life_tick(pp: Vector3) -> void:
	var cam := world.get_viewport().get_camera_3d()
	var inside := OLD.grow(-20.0).has_point(Vector2(pp.x, pp.z))
	for p in ped_pool:
		var pd := p as Pedestrian
		if not is_instance_valid(pd):
			continue
		var far := pd.global_position.distance_to(pp) > 170.0 or pd.has_meta("parked")
		if not far:
			continue
		if inside:
			continue
		for tries in 8:
			var ln: Array = city_walk[_life_rng.randi() % city_walk.size()]
			var t := _life_rng.randf()
			var q: Vector3 = (ln[0] as Vector3).lerp(ln[1], t)
			var d := q.distance_to(pp)
			if d < 35.0 or d > 140.0:
				continue
			if cam and cam.is_position_in_frustum(q + Vector3(0, 1, 0)) and d < 70.0:
				continue
			pd.lane = ln
			pd.global_position = q
			pd.flee_t = 0.0
			pd.call("_pick")
			pd.visible = true
			pd.process_mode = Node.PROCESS_MODE_INHERIT
			pd.remove_meta("parked")
			break
	for c in car_pool:
		var car := c as Car
		if not is_instance_valid(car) or world.get("player") == null:
			continue
		if (world.get("player") as Player).vehicle == car:
			car.remove_meta("parked")
			continue
		if not car.has_meta("parked"):
			# taken by Renzo once: leave it where he left it until it is far away
			if car.global_position.distance_to(pp) > 260.0:
				car.set_meta("parked", true)
			else:
				continue
		if car.visible and car.global_position.distance_to(pp) < 200.0:
			continue
		if inside or city_park.is_empty():
			continue
		for tries in 10:
			var sp: Array = city_park[_life_rng.randi() % city_park.size()]
			var q: Vector3 = sp[0]
			var d := q.distance_to(pp)
			if d < 50.0 or d > 170.0:
				continue
			if cam and cam.is_position_in_frustum(q + Vector3(0, 1, 0)) and d < 110.0:
				continue
			var busy := false
			for o in car_pool:
				if o != car and (o as Node3D).global_position.distance_to(q) < 7.0:
					busy = true
			if busy:
				continue
			car.freeze = false
			car.global_transform = Transform3D(Basis(Vector3.UP, sp[1]), q + Vector3(0, 0.08, 0))
			car.linear_velocity = Vector3.ZERO
			car.angular_velocity = Vector3.ZERO
			car.visible = true
			break

## Screenshots only (g6_* shots): put the street-life pools (locals, parked cars) where the camera looks,
## 12-110 m ahead, the way the game's bubble would have them around a player standing there.
func stage_view(from: Vector3, at: Vector3) -> void:
	var fwd := Vector3(at.x - from.x, 0, at.z - from.z).normalized()
	var ok := func(q: Vector3, dmin: float, dmax: float) -> bool:
		var v := Vector3(q.x - from.x, 0, q.z - from.z)
		var d := v.length()
		return d > dmin and d < dmax and v.normalized().dot(fwd) > 0.82
	# every sidewalk point (4 m apart) and parking spot in the view cone, then a random pick for each actor
	var walk_pts: Array = []
	for ln in city_walk:
		var a: Vector3 = ln[0]
		var b: Vector3 = ln[1]
		var n := maxi(1, int(a.distance_to(b) / 4.0))
		for k in n + 1:
			var q := a.lerp(b, float(k) / n)
			if ok.call(q, 12.0, 90.0):
				walk_pts.append([ln, q])
	var park_pts: Array = []
	for sp in city_park:
		if ok.call(sp[0], 10.0, 130.0):
			park_pts.append(sp)
	print("STAGE view: %d sidewalk points, %d parking spots in view" % [walk_pts.size(), park_pts.size()])
	if not walk_pts.is_empty():
		for p in ped_pool:
			var w: Array = walk_pts[_life_rng.randi() % walk_pts.size()]
			var pd := p as Pedestrian
			pd.lane = w[0]
			pd.global_position = w[1]
			pd.call("_pick")
			pd.visible = true
			pd.process_mode = Node.PROCESS_MODE_INHERIT
			pd.remove_meta("parked")
	park_pts.shuffle()
	var used: Array = []
	var ci := 0
	for sp in park_pts:
		if ci >= car_pool.size():
			break
		var q: Vector3 = sp[0]
		var busy := false
		for u in used:
			if (u as Vector3).distance_to(q) < 8.0:
				busy = true
		if busy:
			continue
		var car := car_pool[ci] as Car
		car.freeze = false
		car.global_transform = Transform3D(Basis(Vector3.UP, sp[1]), q + Vector3(0, 0.08, 0))
		car.visible = true
		used.append(q)
		ci += 1

# ======================================================================================= streaming
func tick(dt: float) -> void:
	var cam := world.get_viewport().get_camera_3d()
	var fp: Vector3 = cam.global_position if cam else (focus.global_position if focus else Vector3.ZERO)
	if focus and is_instance_valid(focus):
		fp = focus.global_position if not cam or cam.global_position.distance_to(focus.global_position) < 60.0 else cam.global_position
	update_stream(fp, false)
	# night: lit windows / signs
	var h: float = world.get("hour") if world.get("hour") != null else 12.0
	var nf := night_factor(h)
	for k in fac:
		(fac[k] as BaseMaterial3D).emission_energy_multiplier = nf * (2.4 if k == "shops" else 1.6)
	_light_t -= dt
	if _light_t <= 0.0:
		_light_t = 0.4
		_lamp_pool(fp, nf)
	if wheel:
		wheel.rotate_object_local(Vector3(0, 0, 1), dt * 0.08)
		for g in wheel.get_children():
			if g.has_meta("gondola"):
				(g as Node3D).global_basis = Basis.IDENTITY
	if carousel:
		carousel.rotate_y(dt * 0.45)
	_life_t -= dt
	if _life_t <= 0.0 and (not ped_pool.is_empty() or not car_pool.is_empty()):
		_life_t = 1.0
		var pl = world.get("player")
		if pl:
			_life_tick((pl as Player).vehicle.global_position if (pl as Player).vehicle else (pl as Node3D).global_position)

## Build the detail of cells within LOAD_R (nearest first, a budget per frame), free those beyond DROP_R.
## `sync` builds everything in range at once (start-up, screenshots, tests).
func update_stream(fp: Vector3, sync: bool) -> void:
	var todo: Array = []
	for k in cells:
		var c: Dictionary = cells[k]
		var d := Vector2(fp.x, fp.z).distance_to(Vector2((c["center"] as Vector3).x, (c["center"] as Vector3).z))
		if c["detail"] == null and d < LOAD_R + CELL * 0.71 and not (c["jobs"] as Array).is_empty():
			todo.append([d, k])
		elif c["detail"] != null and d > DROP_R + CELL * 0.71:
			(c["detail"] as Node3D).queue_free()
			c["detail"] = null
	todo.sort_custom(func(x, y): return x[0] < y[0])
	var budget := 1 if not sync else 9999
	for t in todo:
		if budget <= 0:
			break
		_build_detail(t[1])
		budget -= 1

func loaded_cells() -> int:
	var n := 0
	for k in cells:
		if cells[k]["detail"] != null:
			n += 1
	return n

func _build_detail(k: Vector2i) -> void:
	var c: Dictionary = cells[k]
	var n := Node3D.new()
	n.name = "Detail"
	(c["base"] as Node3D).add_child(n)
	c["detail"] = n
	var keep_batch := batch
	var keep_root := root
	var keep_body := body
	var keep_world := world
	var fb := FastBatch.new()
	fb.origin = c["center"]
	fb.vis_end = LOAD_R + 40.0
	batch = fb
	root = n
	var db := StaticBody3D.new()
	db.name = "DetailCol"
	n.add_child(db)
	body = db
	_proxy.target = n
	world = _proxy
	_cur_mm = {}
	var saved_seed := rng.seed
	var saved_state := rng.state
	rng.seed = hash(k)
	for j in c["jobs"]:
		callv(j[0], j[1])
	rng.seed = saved_seed
	rng.state = saved_state
	fb.commit(n, "detail")
	_commit_mm(n, c["center"])
	batch = keep_batch
	root = keep_root
	body = keep_body
	world = keep_world
	_built_total += 1

# ----------------------------------------------------------------------------- multimesh helpers
## Meshes of a model (GLB/glTF scene), each with its transform relative to the scene root (cached).
func _model_parts(name: String) -> Array:
	if _mm_meshes.has(name):
		return _mm_meshes[name]
	var out: Array = []
	var glb := "res://assets/models/%s/%s.glb" % [name, name]
	var ps: PackedScene = load(glb) if ResourceLoader.exists(glb) else load("res://assets/models/%s/%s.gltf" % [name, name])
	if ps:
		var inst: Node3D = ps.instantiate()
		Mats.fix_tangents(inst)
		for mi in inst.find_children("*", "MeshInstance3D", true, false):
			var m := mi as MeshInstance3D
			var xf := Transform3D.IDENTITY
			var nd: Node = m
			while nd and nd != inst:
				xf = (nd as Node3D).transform * xf
				nd = nd.get_parent()
			var mesh: Mesh = m.mesh
			if m.material_override:
				mesh = mesh.duplicate()
				for si in mesh.get_surface_count():
					mesh.surface_set_material(si, m.material_override)
			out.append([mesh, xf])
		inst.free()
	_mm_meshes[name] = out
	return out

func _mm_add(key: String, parts: Array, xf: Transform3D, vis := 160.0, col := Color.WHITE) -> void:
	if not _cur_mm.has(key):
		_cur_mm[key] = {"parts": parts, "xfs": [], "cols": [], "vis": vis}
	_cur_mm[key]["xfs"].append(xf)
	_cur_mm[key]["cols"].append(col)

func _commit_mm(parent: Node3D, origin: Vector3) -> void:
	for key in _cur_mm:
		var d: Dictionary = _cur_mm[key]
		for part in d["parts"]:
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.use_colors = true
			mm.mesh = part[0]
			mm.instance_count = (d["xfs"] as Array).size()
			for i in mm.instance_count:
				var xf: Transform3D = d["xfs"][i]
				mm.set_instance_transform(i, Transform3D(xf.basis, xf.origin - origin) * (part[1] as Transform3D))
				mm.set_instance_color(i, d["cols"][i])
			var mmi := MultiMeshInstance3D.new()
			mmi.multimesh = mm
			mmi.position = origin
			mmi.visibility_range_end = float(d["vis"])
			mmi.visibility_range_end_margin = 10.0
			mmi.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
			if float(d["vis"]) < 200.0:
				mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			parent.add_child(mmi)
	_cur_mm = {}

# ----------------------------------------------------------------------------- dynamic lamp lights
func _lamp_pool(fp: Vector3, nf: float) -> void:
	if _light_pool.is_empty():
		return
	if nf <= 0.01:
		for l in _light_pool:
			(l as OmniLight3D).visible = false
		return
	var near: Array = []
	for p in lamp_pts:
		var d := (p as Vector3).distance_squared_to(fp)
		if d < 120.0 * 120.0:
			near.append([d, p])
	near.sort_custom(func(x, y): return x[0] < y[0])
	var e := 1.0
	var ll: Array = world.get("lamp_lights") if world.get("lamp_lights") != null else []
	if not ll.is_empty():
		e = (ll[0] as OmniLight3D).light_energy
	for i in _light_pool.size():
		var l := _light_pool[i] as OmniLight3D
		if i < near.size():
			l.visible = true
			l.position = (near[i][1] as Vector3) - Vector3(0, 0.12, 0)
			l.light_energy = maxf(e, 1.2 * nf)
		else:
			l.visible = false

# ======================================================================================= detail jobs
var _bulb: SphereMesh
func _lamp(p: Vector3, yaw: float) -> void:
	_mm_add("lamp", _model_parts("street_lamp_01"), Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3.ONE * 1.18), p), 260.0)
	if _bulb == null:
		_bulb = SphereMesh.new()
		_bulb.radius = 0.1
		_bulb.height = 0.2
		_bulb.radial_segments = 8
		_bulb.rings = 4
		_bulb.material = _proxy.w.get("lamp_glass")
	_mm_add("bulb", [[_bulb, Transform3D.IDENTITY]], Transform3D(Basis.IDENTITY, p + Vector3(0, 3.62 * 1.18 - 0.12, 0)), 400.0)

func _furniture(a: Vector3, b: Vector3, street: String, half: float) -> void:
	var L := a.distance_to(b)
	if L < 20.0:
		return
	var dir := (b - a) / L
	var yaw := atan2(dir.x, dir.z)
	var s := rng.randf_range(8.0, 20.0)
	var items := ["painted_wooden_bench", "metal_trash_can", "fire_hydrant", "newspaper-vending-box", "curbside-collection-mailbox", "coin-parking-meter", "telephone-kiosk"]
	while s < L - 6.0:
		var it: String = items[rng.randi() % items.size()]
		if it == "telephone-kiosk" and rng.randf() < 0.7:
			it = "metal_trash_can"
		var p := a + dir * s
		p.y = CURB_H
		_mm_add("f_" + it, _model_parts(it), Transform3D(Basis(Vector3.UP, yaw + (PI * 0.5 if it == "painted_wooden_bench" else 0.0)), p), 120.0)
		s += rng.randf_range(16.0, 34.0)

## Corso Vittoria street life on the building side of a sidewalk run (pa..pb on the sidewalk centre line,
## `out` toward the buildings): café tables under umbrellas, newsstand kiosks, planters and menu boards.
func _corso_dress(pa: Vector3, pb: Vector3, out: Vector3) -> void:
	var L := pa.distance_to(pb)
	if L < 24.0:
		return
	var dir := (pb - pa) / L
	var yaw := atan2(dir.x, dir.z)
	var s := rng.randf_range(10.0, 18.0)
	var k := rng.randi() % 3
	while s < L - 10.0:
		var p := pa + dir * s + out * 0.95
		p.y = CURB_H
		match k % 3:
			0:
				# café: two bistro tables with chairs under an umbrella, a menu board by the door
				for j in [-1.3, 1.3]:
					var t := p + dir * float(j)
					_mm_add("c_table", _model_parts("cafe-bistro-table"), Transform3D(Basis(Vector3.UP, yaw), t), 120.0)
					for cj in [-0.55, 0.55]:
						_mm_add("c_chair", _model_parts("stackable-cafe-chair"), Transform3D(Basis(Vector3.UP, yaw + (PI * 0.5 if cj > 0 else -PI * 0.5)), t + dir * float(cj)), 100.0)
				_mm_add("c_umb", _model_parts("patio-umbrella"), Transform3D(Basis(Vector3.UP, yaw), p), 160.0)
				_mm_add("c_board", _model_parts("standing_chalkboard_01"), Transform3D(Basis(Vector3.UP, yaw + 0.4), p + dir * 2.9 - out * 0.9), 90.0)
			1:
				# newsstand kiosk against the building line
				_mm_add("c_kiosk", _model_parts("street-newsstand-kiosk"), Transform3D(Basis(Vector3.UP, atan2(-out.x, -out.z)), p + out * 0.2), 200.0)
				_col_box(p + out * 0.2 + Vector3(0, 1.2, 0), Vector3(2.2, 2.4, 2.2))
			2:
				# planters either side of a shop door
				for j in [-2.2, 2.2]:
					_mm_add("c_planter", _model_parts("planter_box_01"), Transform3D(Basis(Vector3.UP, yaw), p + dir * float(j) + out * 0.3), 110.0)
				_mm_add("c_pot", _model_parts("potted_plant_02"), Transform3D(Basis(Vector3.UP, yaw), p + dir * 3.4 + out * 0.4), 90.0)
		k += 1 + rng.randi() % 2
		s += rng.randf_range(22.0, 34.0)

func _tree(p: Vector3, kind: String, yaw: float, sc: float) -> void:
	var parts := _tree_parts(kind)
	var tint := Color(rng.randf_range(0.85, 1.1), rng.randf_range(0.9, 1.1), rng.randf_range(0.85, 1.05))
	_mm_add("t_" + kind, parts, Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3.ONE * sc), p), 420.0, tint)

var _tree_cache := {}
## Procedural trees (original): trunk + canopy shapes with a leaf material that takes the instance tint.
func _tree_parts(kind: String) -> Array:
	if _tree_cache.has(kind):
		return _tree_cache[kind]
	var bark := StandardMaterial3D.new()
	bark.albedo_texture = Mats.tex("old_wood_floor", "diff")
	bark.albedo_color = Color(0.45, 0.38, 0.32)
	bark.uv1_scale = Vector3(1, 3, 1)
	bark.roughness = 0.95
	var leaf := StandardMaterial3D.new()
	leaf.albedo_texture = Mats.tex("leafy_grass", "diff")
	leaf.vertex_color_use_as_albedo = true
	leaf.uv1_triplanar = true
	leaf.uv1_scale = Vector3.ONE * 0.6
	leaf.roughness = 0.9
	leaf.backlight_enabled = true
	leaf.backlight = Color(0.25, 0.32, 0.15)
	var parts: Array = []
	match kind:
		"cypress":
			leaf.albedo_color = Color(0.32, 0.42, 0.26)
			var tr := CylinderMesh.new()
			tr.top_radius = 0.12
			tr.bottom_radius = 0.18
			tr.height = 2.0
			tr.radial_segments = 6
			tr.material = bark
			parts.append([tr, Transform3D(Basis.IDENTITY, Vector3(0, 1.0, 0))])
			var cn := CylinderMesh.new()
			cn.top_radius = 0.05
			cn.bottom_radius = 1.25
			cn.height = 9.0
			cn.radial_segments = 8
			cn.material = leaf
			parts.append([cn, Transform3D(Basis.IDENTITY, Vector3(0, 6.0, 0))])
		"umbrella":
			leaf.albedo_color = Color(0.36, 0.46, 0.28)
			var tr := CylinderMesh.new()
			tr.top_radius = 0.22
			tr.bottom_radius = 0.32
			tr.height = 7.5
			tr.radial_segments = 6
			tr.material = bark
			parts.append([tr, Transform3D(Basis(Vector3.FORWARD, 0.08), Vector3(0, 3.75, 0))])
			var sp := SphereMesh.new()
			sp.radius = 4.2
			sp.height = 3.0
			sp.radial_segments = 10
			sp.rings = 5
			sp.material = leaf
			parts.append([sp, Transform3D(Basis.IDENTITY, Vector3(0.3, 8.0, 0))])
		"plane", "pine":
			leaf.albedo_color = Color(0.42, 0.54, 0.3) if kind == "plane" else Color(0.3, 0.4, 0.26)
			var tr := CylinderMesh.new()
			tr.top_radius = 0.16
			tr.bottom_radius = 0.24
			tr.height = 4.0
			tr.radial_segments = 6
			tr.material = bark
			parts.append([tr, Transform3D(Basis.IDENTITY, Vector3(0, 2.0, 0))])
			var sp := SphereMesh.new()
			sp.radius = 2.8 if kind == "plane" else 2.2
			sp.height = 5.2 if kind == "plane" else 6.5
			sp.radial_segments = 10
			sp.rings = 6
			sp.material = leaf
			parts.append([sp, Transform3D(Basis.IDENTITY, Vector3(0, 6.2, 0))])
		"palm":
			leaf.albedo_color = Color(0.4, 0.52, 0.28)
			leaf.cull_mode = BaseMaterial3D.CULL_DISABLED
			var trunk := Mats.plain(Color(0.5, 0.42, 0.33), 0.95, 0.0, "palmtrunk")
			var tr := CylinderMesh.new()
			tr.top_radius = 0.17
			tr.bottom_radius = 0.28
			tr.height = 9.0
			tr.radial_segments = 7
			tr.material = trunk
			parts.append([tr, Transform3D(Basis(Vector3.FORWARD, 0.06), Vector3(0.25, 4.5, 0))])
			for k in 8:
				var fr := BoxMesh.new()
				fr.size = Vector3(0.9, 0.05, 4.2)
				fr.material = leaf
				var bs := Basis(Vector3.UP, k * TAU / 8.0) * Basis(Vector3.RIGHT, 0.45)
				parts.append([fr, Transform3D(bs, Vector3(0.55, 9.0, 0) + bs * Vector3(0, 0, 1.9))])
	_tree_cache[kind] = parts
	return parts

# ----------------------------------------------------------------------------- street dressing of a lot
## Shop band, sign, awning and cornice on the street face p0->p1 (out = outward normal), rooftop items.
func _dress(p0: Vector3, p1: Vector3, out: Vector3, H: float, fstyle: String, shop_name: String, seed_i: int, style: String) -> void:
	var r := RandomNumberGenerator.new()
	r.seed = seed_i
	var along := (p1 - p0)
	var w := along.length()
	if w < 2.0:
		return
	along /= w
	var trim := Mats.surface("concrete_floor_02", 1.5, Color(0.86, 0.83, 0.77), 1.0)
	var o := out * 0.03
	if shop_name != "":
		# shop band over the ground floor: whole shopfront bays from the shops atlas
		var nb := maxf(1.0, round(w / 3.0))
		var u0 := float(r.randi_range(0, 3)) / 4.0
		var tint := Color(1, 1, 1)
		batch.quad_uv("fac_shops", fac["shops"], p0 + o + Vector3(0, H0C, 0), p1 + o + Vector3(0, H0C, 0), p1 + o, p0 + o, Vector2(u0, 0), Vector2(u0 + nb / 4.0, 0), Vector2(u0 + nb / 4.0, 1), Vector2(u0, 1), tint)
		# sign on the fascia
		var mid := (p0 + p1) * 0.5 + out * 0.08 + Vector3(0, 3.62, 0)
		var l := Label3D.new()
		l.text = shop_name.to_upper()
		l.font = font
		l.pixel_size = 0.0085
		l.font_size = 64
		l.modulate = Color(0.95, 0.9, 0.78) if r.randf() < 0.6 else Color(0.98, 0.82, 0.45)
		l.outline_size = 0
		l.double_sided = false
		l.visibility_range_end = 110.0
		l.transform = Transform3D(Basis(Vector3.UP, atan2(out.x, out.z)), mid)
		root.add_child(l)
		# awning over part of the front
		if r.randf() < (0.55 if style != "downtown" else 0.35):
			var cols: Array = Street.AWNINGS[r.randi() % Street.AWNINGS.size()]
			var am := Mats.awning(cols[0], cols[1])
			var aw := minf(w - 1.0, 8.0)
			var ac := (p0 + p1) * 0.5 + out * 0.9 + Vector3(0, 3.0, 0)
			var bs := Basis(Vector3.UP, atan2(out.x, out.z)) * Basis(Vector3.RIGHT, -0.38)
			batch.box("awning_%s" % am.get_instance_id(), am, Transform3D(bs, ac), Vector3.ZERO, Vector3(aw, 0.05, 2.0), 0.5)
	# belt course over the ground floor and a cornice at the top of the street face
	var cm := (p0 + p1) * 0.5
	var bsz := Vector3(absf(along.x) * w + absf(out.x) * 0.3, 0.3, absf(along.z) * w + absf(out.z) * 0.3)
	batch.box("trim", trim, Transform3D.IDENTITY, cm + out * 0.15 + Vector3(0, H0C + 0.1, 0), bsz)
	var csz := Vector3(absf(along.x) * w + absf(out.x) * 0.7, 0.45, absf(along.z) * w + absf(out.z) * 0.7)
	batch.box("trim", trim, Transform3D.IDENTITY, cm + out * 0.3 + Vector3(0, H - 0.3, 0), csz)
	# rooftop: water tanks on towers and tenements, chimneys on the old town
	var inward := -out
	if fstyle.begins_with("tower") or fstyle == "tenement" or fstyle == "warehouse":
		if r.randf() < 0.45:
			var tp := cm + inward * 7.0
			tp.y = H + 0.3
			_mm_add("tank", _model_parts("wooden-water-tower"), Transform3D(Basis(Vector3.UP, r.randf() * TAU).scaled(Vector3.ONE * 1.4), tp), 400.0)
	elif r.randf() < 0.6:
		var wall := Mats.surface("brick_wall_001", 2.0, Color(0.85, 0.78, 0.72))
		var cp := cm + inward * r.randf_range(3.0, 8.0) + along * r.randf_range(-w * 0.3, w * 0.3)
		batch.box("chimney", wall, Transform3D.IDENTITY, cp + Vector3(0, H + 1.0, 0), Vector3(0.8, 2.0, 0.7), 1.0, ["ny"])

func _bungalow_dress(r: Rect2, out: Vector3) -> void:
	var c := Vector3(r.get_center().x, 0, r.get_center().y)
	var door := c + out * (r.size.y * 0.5 + 0.05)
	var conc := Mats.ground("concrete_pavement", 3.0, Color(0.9, 0.9, 0.88), 0.25, 1.0)
	# driveway to the street and a path to the door
	var dw := c + Vector3(r.size.x * 0.5 + 2.0, 0, 0)
	var len_ := 9.0
	batch.box("drive", conc, Transform3D.IDENTITY, dw + out * (r.size.y * 0.5 + len_ * 0.5) + Vector3(0, 0.03, 0), Vector3(3.0 if absf(out.z) > 0.5 else len_, 0.06, len_ if absf(out.z) > 0.5 else 3.0), 1.0, ["ny"])
	# picket fence along the front
	var white := Mats.plain(Color(0.94, 0.93, 0.9), 0.7, 0.0, "picket")
	var fz := c + out * (r.size.y * 0.5 + 6.0)
	var fl := r.size.x + 6.0
	for k in int(fl / 0.5):
		var fp := fz + Vector3(-fl * 0.5 + k * 0.5, 0.45, 0) if absf(out.z) > 0.5 else fz + Vector3(0, 0.45, -fl * 0.5 + k * 0.5)
		batch.box("picket", white, Transform3D.IDENTITY, fp, Vector3(0.08, 0.9, 0.04))
	batch.box("picket", white, Transform3D.IDENTITY, fz + Vector3(0, 0.7, 0), Vector3(fl if absf(out.z) > 0.5 else 0.05, 0.06, 0.05 if absf(out.z) > 0.5 else fl))
	var dc: Color = [Color(0.7, 0.2, 0.15), Color(0.2, 0.45, 0.5), Color(0.85, 0.7, 0.2), Color(0.2, 0.3, 0.5)][rng.randi() % 4]
	batch.box("door_%s" % dc.to_html(), Mats.painted(dc), Transform3D.IDENTITY, door + Vector3(0, 1.05, 0), Vector3(1.0 if absf(out.z) > 0.5 else 0.08, 2.1, 0.08 if absf(out.z) > 0.5 else 1.0))
	if rng.randf() < 0.5:
		_tree(c - out * 8.0 + Vector3(rng.randf_range(-4, 4), 0.02, 0), "pine", rng.randf() * TAU, rng.randf_range(0.8, 1.1))

func _motel_dress(r: Rect2, nm: String, seed_i: int) -> void:
	var rr := RandomNumberGenerator.new()
	rr.seed = seed_i
	var c := Vector3(r.get_center().x, 0, r.get_center().y)
	# gallery walkway + railing along the upper floor, room doors
	var conc := Mats.surface("concrete_floor_02", 1.5, Color(0.92, 0.9, 0.86), 1.0)
	var front := r.end.y
	batch.box("gallery", conc, Transform3D.IDENTITY, Vector3(c.x, 3.5, front + 1.0), Vector3(r.size.x, 0.25, 2.0))
	var rail := Mats.plain(Color(0.9, 0.9, 0.88), 0.4, 0.2, "motelrail")
	batch.box("mrail", rail, Transform3D.IDENTITY, Vector3(c.x, 4.5, front + 1.95), Vector3(r.size.x, 0.06, 0.06))
	var x := r.position.x + 1.5
	while x < r.end.x - 1.0:
		batch.box("mrail", rail, Transform3D.IDENTITY, Vector3(x, 4.0, front + 1.95), Vector3(0.06, 1.0, 0.06))
		batch.box("mrail", rail, Transform3D.IDENTITY, Vector3(x, 1.75, front + 1.95), Vector3(0.12, 3.5, 0.12))
		x += 3.0
	var door := Mats.painted([Color(0.2, 0.5, 0.55), Color(0.75, 0.3, 0.25), Color(0.85, 0.7, 0.25)][rr.randi() % 3])
	x = r.position.x + 2.0
	while x < r.end.x - 1.0:
		for fy in [1.05, 4.45]:
			batch.box("mdoor_%s" % door.get_instance_id(), door, Transform3D.IDENTITY, Vector3(x, fy, front + 0.04), Vector3(0.95, 2.1, 0.06))
		x += 4.0
	# googie pylon sign with neon lettering
	var red := Landmarks.enamel(Color(0.72, 0.06, 0.05))
	var teal := Landmarks.enamel(Color(0.2, 0.62, 0.6))
	var sp := Vector3(r.end.x + 4.0, 0, front + 8.0)
	batch.box("pylon", red, Transform3D.IDENTITY, sp + Vector3(0, 4.5, 0), Vector3(0.6, 9.0, 0.6))
	batch.box("pylon_t", teal, Transform3D(Basis(Vector3.FORWARD, 0.35), sp + Vector3(0, 8.2, 0)), Vector3.ZERO, Vector3(6.0, 1.4, 0.3))
	var star := Landmarks.neon(Color(1.0, 0.85, 0.4), 4.0)
	batch.box("star", star, Transform3D(Basis(Vector3.FORWARD, 0.78), sp + Vector3(0, 10.0, 0)), Vector3.ZERO, Vector3(1.2, 1.2, 0.2))
	var l := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, nm, 0.012, Color(1.0, 0.35, 0.3))
	l.transform = Transform3D(Basis.IDENTITY, sp + Vector3(0, 6.4, 0.35))
	l.visibility_range_end = 220.0
	var l2 := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, "VACANCY", 0.008, Color(0.4, 1.0, 0.7))
	l2.transform = Transform3D(Basis.IDENTITY, sp + Vector3(0, 5.4, 0.35))
	l2.visibility_range_end = 160.0
	# parked car silhouettes are real cars from the parking pool; lay stall lines
	var paint := Mats.plain(Color(0.9, 0.88, 0.8), 0.7, 0.0, "lanepaint")
	x = r.position.x + 2.0
	while x < r.end.x:
		batch.box("lanepaint", paint, Transform3D.IDENTITY, Vector3(x, 0.01, front + 6.5), Vector3(0.12, 0.01, 4.5), 1.0, ["ny"])
		x += 3.0

func _villa_dress(c: Vector3, out: Vector3, w: float, d: float, top: float, seed_i: int) -> void:
	# garden wall with a wrought-iron gate toward the road, cypresses either side, a terrace balustrade
	var stone := Mats.surface("plastered_wall_04", 2.4, Color(0.96, 0.93, 0.86))
	var iron := Mats.plain(Color(0.08, 0.08, 0.08), 0.5, 0.6, "iron")
	var fc := c + out * (maxf(w, d) * 0.5 + 3.5)
	var acr := Vector3(-out.z, 0, out.x)
	for side in [-1.0, 1.0]:
		var wc: Vector3 = fc + acr * side * 6.5
		wc.y = CityPlan.height(wc.x, wc.z)
		batch.box("vwall", stone, Transform3D(Basis(Vector3.UP, atan2(acr.x, acr.z)), wc + Vector3(0, 0.9, 0)), Vector3.ZERO, Vector3(0.5, 1.8, 9.0))
		var pc: Vector3 = fc + acr * side * 2.0
		pc.y = CityPlan.height(pc.x, pc.z)
		batch.box("vwall", stone, Transform3D.IDENTITY, pc + Vector3(0, 1.3, 0), Vector3(0.7, 2.6, 0.7))
		_tree(fc + acr * side * 3.2 + Vector3(0, CityPlan.height(fc.x, fc.z) - 0.1, 0), "cypress", 0.0, 0.9)
	var gc := fc
	gc.y = CityPlan.height(gc.x, gc.z)
	for k in 14:
		var gp := gc + acr * (-1.6 + k * 0.25) + Vector3(0, 1.0, 0)
		batch.box("gate", iron, Transform3D.IDENTITY, gp, Vector3(0.04, 2.0, 0.04))
	batch.box("gate", iron, Transform3D(Basis(Vector3.UP, atan2(acr.x, acr.z)), gc + Vector3(0, 2.0, 0)), Vector3.ZERO, Vector3(0.06, 0.06, 3.4))

func _hill_edge(a: Vector3, b: Vector3, half: float) -> void:
	# low dry-stone wall on the downhill side, white-banded guard posts on the outside
	var stone := Mats.surface("stone_wall", 2.4, Color(0.82, 0.78, 0.7))
	var d := b - a
	var L := Vector2(d.x, d.z).length()
	var dir := Vector3(d.x, 0, d.z) / maxf(L, 0.01)
	var right := Vector3(-dir.z, 0, dir.x)
	var hr := CityPlan.height(a.x + right.x * 12.0, a.z + right.z * 12.0)
	var hl := CityPlan.height(a.x - right.x * 12.0, a.z - right.z * 12.0)
	var side := 1.0 if hr < hl else -1.0
	var post := Mats.plain(Color(0.94, 0.94, 0.92), 0.6, 0.0, "guardpost")
	var s := 2.0
	while s < L:
		var p := a.lerp(b, s / L) + right * side * (half + 1.0)
		batch.box("gpost", post, Transform3D.IDENTITY, p + Vector3(0, 0.5, 0), Vector3(0.22, 1.0, 0.22))
		s += 6.0
	var m := (a + b) * 0.5 + right * side * (half + 1.8)
	batch.box("hwall", stone, Transform3D(Basis(Vector3.UP, atan2(dir.x, dir.z)), m + Vector3(0, 0.25, 0)), Vector3.ZERO, Vector3(0.6, 1.1, L))

## Diners, gas stations, police stations at their POIs (built with the Landmarks kits).
func _poi_building(p: Dictionary) -> void:
	var pos: Vector3 = p["pos"]
	var back: Vector3 = p["back"] if p.has("back") else _poi_back(pos)
	var out := -back
	# frame: origin at the facade's left corner seen from the street, +Z into the lot (Street convention)
	var w := 16.0
	var yaw := atan2(back.x, back.z)
	var bs := Basis(Vector3.UP, yaw)
	var origin := pos + back * 0.4 - (bs * Vector3(w * 0.5, 0, 0))
	var xf := Transform3D(bs, Vector3(origin.x, 0, origin.z))
	shop_names = [String(p["name"])]
	_used = {}
	match String(p["kind"]):
		"diner":
			Landmarks.diner(self, xf, w, 0)
		"gas":
			Landmarks.gas_station(self, xf, 20.0, 0)
		"police":
			var wall := Mats.surface("plaster_stone_wall_01", 2.0, Color(0.9, 0.88, 0.82))
			var c := pos + back * 7.2
			batch.box("pwall", wall, Transform3D(bs, c + Vector3(0, 4.5, 0)), Vector3.ZERO, Vector3(16, 9, 12))
			var blue := Landmarks.neon(Color(0.35, 0.55, 1.0), 3.0)
			for sx in [-3.0, 3.0]:
				var lp := pos + back * 1.0 + bs * Vector3(sx, 0, 0) + Vector3(0, 2.8, 0)
				batch.box("pglobe", blue, Transform3D.IDENTITY, lp, Vector3(0.45, 0.45, 0.45))
			var l := _label(Transform3D.IDENTITY, Vector3.ZERO, "POLICE · " + String(p["name"]).to_upper(), 0.011, Color(0.95, 0.92, 0.85))
			l.transform = Transform3D(Basis(Vector3.UP, atan2(out.x, out.z)), pos + back * 1.1 + Vector3(0, 6.2, 0))
			l.visibility_range_end = 160.0
			var dm := Mats.painted(Color(0.12, 0.16, 0.24))
			batch.box("pdoor", dm, Transform3D(bs, pos + back * 1.15 + Vector3(0, 1.3, 0)), Vector3.ZERO, Vector3(2.2, 2.6, 0.1))

# ======================================================================================= landmark builders
func _pyramid(key: String, mat: Material, c: Vector3, hw: float, h: float) -> void:
	var a := c + Vector3(-hw, 0, -hw)
	var b := c + Vector3(hw, 0, -hw)
	var cc := c + Vector3(hw, 0, hw)
	var d := c + Vector3(-hw, 0, hw)
	var t := c + Vector3(0, h, 0)
	batch.tri(key, mat, a, t, b, 0.5)
	batch.tri(key, mat, b, t, cc, 0.5)
	batch.tri(key, mat, cc, t, d, 0.5)
	batch.tri(key, mat, d, t, a, 0.5)

## Dark pointed-arch window (gothic lancet) on a wall facing `n`, centred at c (bottom), width w, height h.
func _lancet(key: String, mat: Material, c: Vector3, n: Vector3, w: float, h: float) -> void:
	var u := Vector3(n.z, 0, -n.x) * (w * 0.5)
	var o := n * 0.06
	var top := c + Vector3(0, h, 0) + o
	var sh := c + Vector3(0, h - w * 0.9, 0) + o
	batch.quad_uv(key, mat, sh - u, sh + u, c + u + o, c - u + o, Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1))
	batch.tri(key, mat, sh - u, top, sh + u, 1.0)

func _gothic_mats() -> Array:
	var stone := Mats.surface("plaster_stone_wall_01", 2.2, Color(0.93, 0.89, 0.8))
	var dark := Mats.surface("stone_wall", 2.4, Color(0.78, 0.75, 0.7))
	var lead := Mats.plain(Color(0.33, 0.36, 0.38), 0.55, 0.5, "lead")
	var glass := StandardMaterial3D.new()
	glass.albedo_color = Color(0.08, 0.09, 0.12)
	glass.roughness = 0.15
	glass.emission_enabled = true
	glass.emission = Color(0.95, 0.65, 0.35)
	glass.emission_energy_multiplier = 0.35
	glass.cull_mode = BaseMaterial3D.CULL_DISABLED
	return [stone, dark, lead, glass]

func _sp_duomo(sp: Dictionary) -> void:
	var M := _gothic_mats()
	var stone: Material = M[0]
	var dark: Material = M[1]
	var lead: Material = M[2]
	var glass: Material = M[3]
	var I := Transform3D.IDENTITY
	# piazza paving (granite) in front of the west front, fountain, café tables, a few stalls
	var pave := Mats.ground("granite_tile", 2.0, Color(0.95, 0.92, 0.86), 0.3, 1.0)
	batch.box("piazza", pave, I, Vector3(-215, 0.08, -38), Vector3(112, 0.16, 66), 1.0, ["ny"])
	Landmarks.fountain(self, Vector3(-215, 0.16, -36))
	Landmarks.cafe(self, Vector3(-262, 0.16, -20), Vector3(0, 0, -1), 6)
	for k in 4:
		Landmarks.stall(self, Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(-170, 0.16, -14 - k * 6.0)), k)
	# nave, aisles, transept, apse
	batch.box("dstone", stone, I, Vector3(-215, 13, -108), Vector3(30, 26, 66), 1.0, ["ny"])
	for sx in [-1.0, 1.0]:
		batch.box("dstone", stone, I, Vector3(-215 + sx * 22, 7.5, -108), Vector3(14, 15, 66), 1.0, ["ny"])
		# aisle lean-to roofs
		var r0 := Vector3(-215 + sx * 15, 18, -141)
		var r1 := Vector3(-215 + sx * 15, 18, -75)
		var e0 := Vector3(-215 + sx * 29.5, 15, -141)
		var e1 := Vector3(-215 + sx * 29.5, 15, -75)
		if sx < 0:
			batch.quad_uv("dlead", lead, r1, r0, e0, e1, Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
		else:
			batch.quad_uv("dlead", lead, r0, r1, e1, e0, Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
	batch.box("dstone", stone, I, Vector3(-215, 11, -126), Vector3(74, 22, 13), 1.0, ["ny"])
	_cyl_y("dstone", stone, Vector3(-215, 0, -141), 15.0, 24.0, 16, true)
	# steep nave + transept roofs (gables)
	for rf in [[Vector3(-215, 26, -141), Vector3(-215, 26, -75), 15.0, 12.0, true], [Vector3(-252, 22, -126), Vector3(-178, 22, -126), 6.5, 9.0, false]]:
		var a: Vector3 = rf[0]
		var b: Vector3 = rf[1]
		var hw: float = rf[2]
		var hh: float = rf[3]
		var acr := Vector3(1, 0, 0) if rf[4] else Vector3(0, 0, 1)
		var ra := a + Vector3(0, hh, 0)
		var rb := b + Vector3(0, hh, 0)
		batch.quad_uv("dlead", lead, ra, rb, b - acr * hw, a - acr * hw, Vector2.ZERO, Vector2(1, 0), Vector2.ONE, Vector2(0, 1))
		batch.quad_uv("dlead", lead, rb, ra, a + acr * hw, b + acr * hw, Vector2.ZERO, Vector2(1, 0), Vector2.ONE, Vector2(0, 1))
		batch.tri("dstone", stone, a - acr * hw, ra, a + acr * hw, 0.5)
		batch.tri("dstone", stone, b + acr * hw, rb, b - acr * hw, 0.5)
	# west front: twin towers with spires, rose window, three portals, gable
	var fz := -74.0
	batch.box("dstone", dark, I, Vector3(-215, 15, fz - 1.0), Vector3(42, 30, 4), 1.0, ["ny"])
	batch.tri("dstone", stone, Vector3(-230, 30, fz + 1.0), Vector3(-215, 42, fz + 1.0), Vector3(-200, 30, fz + 1.0), 0.5)
	for tx in [-230.0, -200.0]:
		batch.box("dstone", stone, I, Vector3(tx, 23, fz - 1.5), Vector3(11, 46, 11), 1.0, ["ny"])
		_pyramid("dlead", lead, Vector3(tx, 46, fz - 1.5), 5.8, 18.0)
		for cx in [-1.0, 1.0]:
			for cz in [-1.0, 1.0]:
				var pp := Vector3(tx + cx * 5.2, 46, fz - 1.5 + cz * 5.2)
				batch.box("dstone", stone, I, pp + Vector3(0, 1.5, 0), Vector3(0.9, 3.0, 0.9))
				_pyramid("dlead", stone, pp + Vector3(0, 3.0, 0), 0.6, 3.0)
		for lv in [14.0, 30.0]:
			_lancet("dglass", glass, Vector3(tx, lv, fz + 4.05), Vector3(0, 0, 1), 2.4, 8.0)
	_rose(Vector3(-215, 21, fz + 1.08), 5.0, glass, stone)
	for px in [-222.0, -215.0, -208.0]:
		var pw := 4.6 if px == -215.0 else 3.4
		_lancet("dportal", Mats.plain(Color(0.05, 0.04, 0.035), 0.9, 0.0, "portal"), Vector3(px, 0.16, fz + 1.05), Vector3(0, 0, 1), pw, 8.5 if px == -215.0 else 7.0)
		# gabled hood over each portal
		batch.tri("dstone", stone, Vector3(px - pw * 0.7, 9.0 if px == -215.0 else 7.5, fz + 1.4), Vector3(px, 12.5 if px == -215.0 else 10.0, fz + 1.4), Vector3(px + pw * 0.7, 9.0 if px == -215.0 else 7.5, fz + 1.4), 0.5)
	# side windows, buttresses with pinnacles, flying buttresses
	for sx in [-1.0, 1.0]:
		var z := -80.0
		while z > -136.0:
			_lancet("dglass", glass, Vector3(-215 + sx * 15.06, 16.5, z), Vector3(sx, 0, 0), 2.2, 8.5)
			_lancet("dglass", glass, Vector3(-215 + sx * 29.06, 4.0, z), Vector3(sx, 0, 0), 2.0, 8.0)
			var bp := Vector3(-215 + sx * 30.5, 0, z - 4.0)
			batch.box("dstone", stone, I, bp + Vector3(0, 9.5, 0), Vector3(2.2, 19, 2.4), 1.0, ["ny"])
			_pyramid("dstone", stone, bp + Vector3(0, 19, 0), 1.1, 4.0)
			var fb := Transform3D(Basis(Vector3.FORWARD, sx * 0.62), Vector3(-215 + sx * 22.5, 19.5, z - 4.0))
			batch.box("dstone", stone, fb, Vector3.ZERO, Vector3(16.0, 1.0, 1.4))
			z -= 11.0
	# crossing spire (flèche)
	batch.box("dstone", stone, I, Vector3(-215, 36, -126), Vector3(5, 6, 5))
	_pyramid("dlead", lead, Vector3(-215, 39, -126), 2.8, 16.0)
	var l := _label(Transform3D.IDENTITY, Vector3.ZERO, "DUOMO DI SAN VERO", 0.016, Color(0.25, 0.22, 0.2))
	l.transform = Transform3D(Basis.IDENTITY, Vector3(-215, 10.2, fz + 1.5))
	l.visibility_range_end = 160.0

func _cyl_y(key: String, mat: Material, base: Vector3, r: float, h: float, seg: int, half_only := false) -> void:
	var n := seg
	var a0 := PI if half_only else 0.0
	var a1 := TAU
	for i in n:
		var t0 := lerpf(a0, a1, float(i) / n)
		var t1 := lerpf(a0, a1, float(i + 1) / n)
		var p0 := base + Vector3(cos(t0) * r, 0, sin(t0) * r)
		var p1 := base + Vector3(cos(t1) * r, 0, sin(t1) * r)
		batch.quad_uv(key, mat, p1 + Vector3(0, h, 0), p0 + Vector3(0, h, 0), p0, p1, Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1))
		batch.tri(key, mat, base + Vector3(0, h, 0), p1 + Vector3(0, h, 0), p0 + Vector3(0, h, 0), 0.5)

func _rose(c: Vector3, r: float, glass: Material, stone: Material) -> void:
	var n := 24
	for i in n:
		var a0 := TAU * i / n
		var a1 := TAU * (i + 1) / n
		var p0 := c + Vector3(cos(a0) * r, sin(a0) * r, 0)
		var p1 := c + Vector3(cos(a1) * r, sin(a1) * r, 0)
		batch.tri("dglass", glass, c, p1, p0, 1.0)
		var q0 := c + Vector3(cos(a0) * (r + 0.7), sin(a0) * (r + 0.7), 0.05)
		var q1 := c + Vector3(cos(a1) * (r + 0.7), sin(a1) * (r + 0.7), 0.05)
		batch.quad_uv("dstone", stone, q0, q1, p1 + Vector3(0, 0, 0.05), p0 + Vector3(0, 0, 0.05), Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
	for i in 12:
		var a := TAU * i / 12.0
		var tr := Transform3D(Basis(Vector3.BACK, a), c + Vector3(0, 0, 0.08))
		batch.box("dstone", stone, tr, Vector3(r * 0.5, 0, 0), Vector3(r, 0.18, 0.1))

func _sp_market(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	var pave := Mats.ground("cobblestone_floor_08", 2.2, Color(0.9, 0.88, 0.85), 0.42, 1.25)
	batch.box("mpave", pave, I, Vector3(r.get_center().x, 0.07, r.get_center().y), Vector3(r.size.x, 0.14, r.size.y), 1.0, ["ny"])
	# covered market hall: cast-iron columns, glass clerestory, pitched roof
	var iron := Mats.plain(Color(0.16, 0.24, 0.2), 0.45, 0.6, "mktiron")
	var glass := Mats.glass(false)
	var roof := Mats.plain(Color(0.36, 0.4, 0.4), 0.5, 0.5, "mktroof")
	var hc := Vector3(r.get_center().x, 0, -57)
	for ix in 7:
		for iz in 3:
			var cp := hc + Vector3(-22 + ix * 7.33, 0, -12 + iz * 12)
			batch.box("miron", iron, I, cp + Vector3(0, 3.5, 0), Vector3(0.35, 7.0, 0.35))
	batch.box("miron", iron, I, hc + Vector3(0, 7.1, 0), Vector3(48, 0.4, 26))
	for sz in [-1.0, 1.0]:
		var e0 := hc + Vector3(-24, 7.3, sz * 13.5)
		var e1 := hc + Vector3(24, 7.3, sz * 13.5)
		var r0 := hc + Vector3(-24, 11.5, 0)
		var r1 := hc + Vector3(24, 11.5, 0)
		if sz < 0:
			batch.quad_uv("mroof", roof, r0, r1, e1, e0, Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
		else:
			batch.quad_uv("mroof", roof, r1, r0, e0, e1, Vector2.ZERO, Vector2.ONE, Vector2.ONE, Vector2.ZERO)
	batch.box("mglass", glass, I, hc + Vector3(0, 9.2, 0), Vector3(46, 3.4, 0.08))
	for k in 6:
		Landmarks.stall(self, Transform3D(Basis(Vector3.UP, PI), hc + Vector3(-18 + k * 7.2, 0.14, -4)), k)
		Landmarks.stall(self, Transform3D(Basis.IDENTITY, hc + Vector3(-18 + k * 7.2, 0.14, 6)), k + 2)
	# open-air stalls on the square in front
	for k in 5:
		Landmarks.stall(self, Transform3D(Basis(Vector3.UP, PI * 0.5 * (k % 2)), Vector3(r.position.x + 10 + k * 11.0, 0.14, r.end.y - 16)), k)
	var l := _label(Transform3D.IDENTITY, Vector3.ZERO, "MERCATO DI SAN VERO", 0.016, Color(0.92, 0.88, 0.76))
	l.transform = Transform3D(Basis.IDENTITY, hc + Vector3(0, 8.2, 13.6))
	l.visibility_range_end = 150.0

func _civic(r: Rect2, face_z: float, out_z: float, H: float, style: String, tint: Color) -> void:
	_mass(r, H, style, tint, [Vector3(0, 0, out_z)], false)

func _sp_cityhall(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	var stone := Mats.surface("plaster_stone_wall_01", 2.0, Color(0.95, 0.9, 0.8))
	var fb := FastBatch.new()
	# the palazzo itself is a detail mass here (its proxy is in the HLOD layer)
	var keep := batch
	_mass(r, 22.0, "palazzo", Color(0.98, 0.86, 0.66), [Vector3(0, 0, 1)], false)
	batch = keep
	var fz := r.end.y
	var cx := r.get_center().x
	# portico: steps + eight columns + entablature
	batch.box("chstep", stone, I, Vector3(cx, 0.35, fz + 2.5), Vector3(34, 0.7, 5), 1.0, ["ny"])
	for k in 8:
		var px := cx - 14 + k * 4.0
		_cyl_y("chcol", stone, Vector3(px, 0.7, fz + 3.6), 0.55, 9.5, 12)
	batch.box("chstone", stone, I, Vector3(cx, 10.8, fz + 3.0), Vector3(34, 1.6, 6.4))
	batch.tri("chstone", stone, Vector3(cx - 17, 11.6, fz + 6.2), Vector3(cx, 15.5, fz + 6.2), Vector3(cx + 17, 11.6, fz + 6.2), 0.5)
	# clock tower
	batch.box("chstone", stone, I, Vector3(cx, 30, r.get_center().y), Vector3(8, 16, 8), 1.0, ["ny"])
	_pyramid("chroof", Mats.plain(Color(0.33, 0.38, 0.36), 0.5, 0.5, "copper"), Vector3(cx, 38, r.get_center().y), 4.6, 8.0)
	var face := Mats.plain(Color(0.95, 0.93, 0.86), 0.4, 0.0, "clockface")
	face.emission_enabled = true
	face.emission = Color(1.0, 0.9, 0.7)
	face.emission_energy_multiplier = 0.6
	for o in [Vector3(0, 0, 4.05), Vector3(0, 0, -4.05), Vector3(4.05, 0, 0), Vector3(-4.05, 0, 0)]:
		var cc: Vector3 = Vector3(cx, 33, r.get_center().y) + o
		batch.box("clock", face, Transform3D(Basis(Vector3.UP, atan2(o.x, o.z)), cc), Vector3.ZERO, Vector3(3.6, 3.6, 0.1))
		var hand := Mats.plain(Color(0.05, 0.05, 0.05), 0.5, 0.0, "hand")
		batch.box("hand", hand, Transform3D(Basis(Vector3.UP, atan2(o.x, o.z)) * Basis(Vector3.BACK, 0.5), cc + o.normalized() * 0.08), Vector3(0, 0.6, 0), Vector3(0.12, 1.3, 0.04))
	# flags
	for k in 3:
		var fp := Vector3(cx - 10 + k * 10, 0, fz + 9.0)
		batch.box("flagpole", Mats.plain(Color(0.85, 0.85, 0.85), 0.3, 0.8, "flagpole"), I, fp + Vector3(0, 6, 0), Vector3(0.14, 12, 0.14))
		batch.box("flag%d" % k, Mats.plain([Color(0.1, 0.45, 0.2), Color(0.92, 0.92, 0.9), Color(0.75, 0.1, 0.1)][k], 0.8, 0.0, "flag%d" % k), I, fp + Vector3(0.9, 10.8, 0), Vector3(1.7, 1.1, 0.03))
	var l := _label(Transform3D.IDENTITY, Vector3.ZERO, "MUNICIPIO DI PORTO VERO", 0.014, Color(0.22, 0.2, 0.17))
	l.transform = Transform3D(Basis.IDENTITY, Vector3(cx, 10.8, fz + 6.25))
	l.visibility_range_end = 160.0

func _sp_theater(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	_mass(r, 20.0, "palazzo", Color(1.0, 0.95, 0.85), [Vector3(0, 0, 1)], false)
	var fz := r.end.y
	var cx := r.get_center().x
	var gold := Landmarks.neon(Color(1.0, 0.78, 0.4), 2.5)
	var red := Landmarks.enamel(Color(0.55, 0.06, 0.06))
	var cm := Landmarks.chrome()
	# marquee canopy with bulb strips
	batch.box("tcanopy", red, I, Vector3(cx, 4.6, fz + 3.0), Vector3(26, 1.2, 6.0))
	batch.box("tbulbs", gold, I, Vector3(cx, 4.0, fz + 6.02), Vector3(26, 0.18, 0.05))
	batch.box("tbulbs", gold, I, Vector3(cx, 5.2, fz + 6.02), Vector3(26, 0.18, 0.05))
	for sx in [-1.0, 1.0]:
		batch.box("tbulbs", gold, I, Vector3(cx + sx * 13.0, 4.6, fz + 3.0), Vector3(0.05, 1.2, 6.0))
	# vertical blade sign
	batch.box("tblade", red, I, Vector3(cx, 13.0, fz + 1.6), Vector3(0.5, 12.0, 3.0))
	for k in 6:
		var lt := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, "REALE"[k % 5] if k < 5 else "", 0.03, Color(1.0, 0.85, 0.45))
		lt.transform = Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(cx + 0.27, 17.5 - k * 2.2, fz + 1.6))
		lt.visibility_range_end = 300.0
	var l := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, "TEATRO REALE", 0.02, Color(1.0, 0.85, 0.5))
	l.transform = Transform3D(Basis.IDENTITY, Vector3(cx, 4.6, fz + 6.08))
	l.visibility_range_end = 250.0
	var l2 := _label(Transform3D.IDENTITY, Vector3.ZERO, "STASERA · LA TRAVIATA", 0.012, Color(0.98, 0.95, 0.85))
	l2.transform = Transform3D(Basis.IDENTITY, Vector3(cx, 2.6, fz + 0.3))
	l2.visibility_range_end = 90.0
	# glass doors and poster cases
	var glass := Mats.glass(true)
	for k in 5:
		batch.box("tdoor", cm, I, Vector3(cx - 8 + k * 4.0, 1.4, fz + 0.06), Vector3(2.8, 2.8, 0.08))
	Landmarks._glow(self, Vector3(cx, 3.6, fz + 4.0), Color(1.0, 0.8, 0.5), 3.0, 14.0)

func _sp_bank(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	var stone := Mats.surface("plaster_stone_wall_01", 2.0, Color(0.92, 0.9, 0.86))
	_mass(r, 16.0, "tower_stone", Color(0.96, 0.95, 0.92), [Vector3(0, 0, -1)], false)
	var fz := r.position.y
	var cx := r.get_center().x
	batch.box("bstep", stone, I, Vector3(cx, 0.3, fz - 2.0), Vector3(30, 0.6, 4), 1.0, ["ny"])
	for k in 6:
		_cyl_y("bcol", stone, Vector3(cx - 12.5 + k * 5.0, 0.6, fz - 3.0), 0.75, 11.0, 14)
	batch.box("bstone", stone, I, Vector3(cx, 12.4, fz - 2.6), Vector3(30, 2.2, 6.0))
	batch.tri("bstone", stone, Vector3(cx + 15, 13.5, fz - 5.6), Vector3(cx, 17.5, fz - 5.6), Vector3(cx - 15, 13.5, fz - 5.6), 0.5)
	var l := _label(Transform3D(Basis(Vector3.UP, PI), Vector3.ZERO), Vector3.ZERO, "BANCA COMMERCIALE DI PORTO VERO", 0.012, Color(0.2, 0.18, 0.16))
	l.transform = Transform3D(Basis(Vector3.UP, PI), Vector3(cx, 12.4, fz - 5.65))
	l.visibility_range_end = 150.0

func _sp_department(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	# Street frame (+Z into the building, front at z = 0 facing the Corso to the north); it was turned PI,
	# which stood its 12 m deep front block out in the Corso's carriageway (roadcheck, 2026-12-27)
	Landmarks.streamline(self, Transform3D(Basis.IDENTITY, Vector3(r.position.x, 0, r.position.y)), r.size.x, 6, 0)
	var l := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, "GRANDI MAGAZZINI VITTORIA", 0.022, Color(1.0, 0.9, 0.6))
	l.transform = Transform3D(Basis(Vector3.UP, PI), Vector3(r.get_center().x, 26.5, r.position.y - 0.4))
	l.visibility_range_end = 400.0
	_mass(Rect2(r.position.x, r.position.y + 12.5, r.size.x, r.size.y - 12.5), 24.0, "tower_pier", Color(1, 0.97, 0.92), [], false)

func _sp_stadium(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	var conc := Mats.surface("concrete_floor_02", 2.0, Color(0.88, 0.86, 0.82), 1.0)
	var seat := Mats.plain(Color(0.2, 0.32, 0.5), 0.7, 0.0, "seats")
	var grass := Mats.surface("leafy_grass", 3.0, Color(0.6, 0.85, 0.5), 1.0)
	var dirt := Mats.plain(Color(0.62, 0.42, 0.3), 0.95, 0.0, "infield")
	var c := Vector3(r.get_center().x, 0, r.get_center().y)
	# field + baseball diamond
	batch.box("sgrass", grass, I, c + Vector3(0, 0.05, 0), Vector3(r.size.x - 40, 0.1, r.size.y - 40), 1.0, ["ny"])
	var home := c + Vector3(-40, 0.11, 30)
	batch.box("sdirt", dirt, Transform3D(Basis(Vector3.UP, PI * 0.25), home + Vector3(18, 0, -18)), Vector3.ZERO, Vector3(28, 0.02, 28))
	var white := Mats.plain(Color(0.95, 0.95, 0.95), 0.6, 0.0, "base")
	for bp in [Vector3(0, 0, 0), Vector3(27.4, 0, 0), Vector3(27.4, 0, -27.4), Vector3(0, 0, -27.4)]:
		var q: Vector3 = home + Basis(Vector3.UP, PI * 0.25) * (bp - Vector3(13.7, 0, -13.7)) + Vector3(18, 0.02, -18) - Basis(Vector3.UP, PI * 0.25) * Vector3(-13.7, 0, 13.7) * 0.0
		batch.box("sbase", white, Transform3D(Basis(Vector3.UP, PI * 0.25), q), Vector3.ZERO, Vector3(0.4, 0.05, 0.4))
	# four stands: stepped seating rising outward + an outer wall with arches
	var sides := [[Vector3(c.x, 0, r.position.y), Vector3(1, 0, 0), Vector3(0, 0, -1), r.size.x], [Vector3(c.x, 0, r.end.y), Vector3(1, 0, 0), Vector3(0, 0, 1), r.size.x],
		[Vector3(r.position.x, 0, c.z), Vector3(0, 0, 1), Vector3(-1, 0, 0), r.size.y], [Vector3(r.end.x, 0, c.z), Vector3(0, 0, 1), Vector3(1, 0, 0), r.size.y]]
	for sd in sides:
		var edge: Vector3 = sd[0]
		var along: Vector3 = sd[1]
		var out: Vector3 = sd[2]
		var L: float = sd[3]
		for k in 9:
			var dep := 20.0 - k * 2.0
			var cc := edge - out * (dep * 0.5 + (20.0 - dep) * 0.0) - out * 0.0
			var y := 1.0 + k * 1.8
			var sz := along * L + out.abs() * (20.0 - k * 2.0)
			batch.box("sseat" if k % 2 else "sconc", seat if k % 2 else conc, I, edge - out * (10.0 + k) + Vector3(0, y * 0.5, 0) + out * (k * 1.0), Vector3(absf(sz.x) + 0.01, y, absf(sz.z) + 0.01), 1.0, ["ny"])
		var wc := edge + out * 0.0 + Vector3(0, 9.5, 0)
		var wsz := along * L + out.abs() * 0.8
		batch.box("swall", conc, I, wc, Vector3(absf(wsz.x) + 0.8, 19.0, absf(wsz.z) + 0.8))
		# arches on the outer wall (dark recesses)
		var dark := Mats.plain(Color(0.08, 0.07, 0.07), 0.9, 0.0, "arch")
		var n := int(L / 9.0)
		for k in n:
			var ap := edge + along * (-L * 0.5 + 4.5 + k * 9.0) + out * 0.42
			batch.box("sarch", dark, Transform3D(Basis(Vector3.UP, atan2(out.x, out.z)), ap + Vector3(0, 3.2, 0)), Vector3.ZERO, Vector3(4.0, 6.0, 0.05))
	# light towers
	var steel := Landmarks.steel()
	var lamp := Landmarks.neon(Color(1.0, 0.97, 0.88), 3.0)
	for corner in [Vector2(r.position.x, r.position.y), Vector2(r.end.x, r.position.y), Vector2(r.position.x, r.end.y), Vector2(r.end.x, r.end.y)]:
		var tp := Vector3(corner.x, 0, corner.y)
		batch.box("ltower", steel, I, tp + Vector3(0, 19, 0), Vector3(1.0, 38, 1.0))
		batch.box("lpanel", lamp, Transform3D(Basis(Vector3.UP, atan2(c.x - tp.x, c.z - tp.z)), tp + Vector3(0, 38.5, 0)), Vector3.ZERO, Vector3(7.0, 4.0, 0.4))
	# scoreboard + name
	var sb := Mats.plain(Color(0.08, 0.2, 0.12), 0.8, 0.0, "scoreboard")
	batch.box("sboard", sb, I, Vector3(c.x, 24, r.end.y - 2), Vector3(26, 10, 1.0))
	var l := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, "STADIO VITTORIA", 0.05, Color(1.0, 0.86, 0.5))
	l.transform = Transform3D(Basis(Vector3.UP, PI), Vector3(c.x, 15.0, r.position.y - 0.6))
	l.visibility_range_end = 450.0
	var l2 := _label(Transform3D.IDENTITY, Vector3.ZERO, "BASEBALL · BOXE · SATURDAY NIGHT FIGHTS", 0.016, Color(0.95, 0.92, 0.85))
	l2.transform = Transform3D(Basis(Vector3.UP, PI), Vector3(c.x, 8.0, r.position.y - 0.6))
	l2.visibility_range_end = 160.0
	# ticket booths at the Corso entrance
	var red := Landmarks.enamel(Color(0.72, 0.06, 0.05))
	for k in 3:
		var bp := Vector3(c.x - 20 + k * 20, 0, r.position.y - 3.5)
		batch.box("booth", red, I, bp + Vector3(0, 1.4, 0), Vector3(2.4, 2.8, 2.0))
		var lb := _label(Transform3D.IDENTITY, Vector3.ZERO, "TICKETS", 0.01, Color(1, 0.95, 0.8))
		lb.transform = Transform3D(Basis(Vector3.UP, PI), bp + Vector3(0, 2.4, -1.05))
		lb.visibility_range_end = 70.0
	# boxing hall sign over the arena block across the Corso
	var bl := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, "PALAZZO DELLO SPORT · BOXE STASERA", 0.014, Color(1.0, 0.45, 0.35))
	bl.transform = Transform3D(Basis.IDENTITY, Vector3(478, 7.0, -254.2))
	bl.visibility_range_end = 220.0

func _sp_gasworks(sp: Dictionary) -> void:
	var I := Transform3D.IDENTITY
	var iron := Mats.plain(Color(0.36, 0.4, 0.38), 0.55, 0.55, "gasiron")
	var bell := Mats.plain(Color(0.46, 0.5, 0.46), 0.5, 0.4, "gasbell")
	for gp in [Vector3(214, 0, -30), Vector3(254, 0, 20)]:
		_cyl_y("gbell", bell, gp, 13.5, 20.0, 28)
		for k in 10:
			var a := TAU * k / 10.0
			var cp: Vector3 = gp + Vector3(cos(a) * 15.0, 0, sin(a) * 15.0)
			batch.box("giron", iron, I, cp + Vector3(0, 13, 0), Vector3(0.7, 26, 0.7))
		for ring in [9.0, 17.5, 26.0]:
			for k in 10:
				var a0 := TAU * k / 10.0
				var a1 := TAU * (k + 1) / 10.0
				var p0: Vector3 = gp + Vector3(cos(a0) * 15.0, ring, sin(a0) * 15.0)
				var p1: Vector3 = gp + Vector3(cos(a1) * 15.0, ring, sin(a1) * 15.0)
				var mid: Vector3 = (p0 + p1) * 0.5
				batch.box("giron", iron, Transform3D(Basis(Vector3.UP, atan2((p1 - p0).x, (p1 - p0).z)), mid), Vector3.ZERO, Vector3(0.4, 0.5, p0.distance_to(p1)))
	# retort house and the chimney
	_mass(Rect2(186, 48, 60, 28), 12.0, "warehouse", Color(0.9, 0.85, 0.8), [], false)
	var brick := Mats.surface("factory_brick", 2.4, Color(0.9, 0.82, 0.78))
	_cyl_y("gchim", brick, Vector3(262, 0, 60), 2.2, 42.0, 12)
	var l := _label(Transform3D.IDENTITY, Vector3.ZERO, "PORTO VERO GAS LIGHT & COKE CO.", 0.016, Color(0.92, 0.88, 0.8))
	l.transform = Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(185.8, 9.0, 62))
	l.visibility_range_end = 150.0

func _sp_railyard(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	var gravel := Mats.ground("gravel", 3.0, Color(0.85, 0.82, 0.78), 0.15, 1.0)
	batch.box("ballast", gravel, I, Vector3(r.get_center().x, 0.03, r.get_center().y), Vector3(r.size.x, 0.06, r.size.y), 1.0, ["ny"])
	var rail := Mats.plain(Color(0.42, 0.38, 0.34), 0.35, 0.8, "rail")
	var sleeper := BoxMesh.new()
	sleeper.size = Vector3(0.25, 0.14, 2.6)
	sleeper.material = Mats.surface("old_wood_floor", 1.0, Color(0.45, 0.38, 0.32))
	var tracks := 9
	for t in tracks:
		var z := r.position.y + 8.0 + t * 10.5
		var x := r.position.x + 4.0
		while x < r.end.x - 4.0:
			var x1 := minf(r.end.x - 4.0, x + 60.0)
			for side in [-0.72, 0.72]:
				batch.box("rail", rail, I, Vector3((x + x1) * 0.5, 0.16, z + side), Vector3(x1 - x, 0.14, 0.09))
			x = x1
		var sx := r.position.x + 4.0
		while sx < r.end.x - 4.0:
			_mm_add("sleeper", [[sleeper, Transform3D.IDENTITY]], Transform3D(Basis.IDENTITY, Vector3(sx, 0.07, z)), 160.0)
			sx += 1.6
		# freight cars on most tracks
		if t % 3 != 1:
			var cx := r.position.x + 20.0 + rng.randf_range(0, 30)
			while cx < r.end.x - 25.0:
				_freight_car(Vector3(cx, 0.3, z), rng.randi() % 3)
				cx += 15.5 + (rng.randf_range(10, 40) if rng.randf() < 0.25 else 0.0)
	# yard office and a signal gantry
	_mass(Rect2(r.position.x, r.end.y - 14.0, 26.0, 12.0), 8.4, "tenement", Color(0.95, 0.9, 0.86), [Vector3(0, 0, 1)], false)
	var l := _label(Transform3D.IDENTITY, Vector3.ZERO, "SCALO MERCI · PORTO VERO", 0.014, Color(0.92, 0.9, 0.84))
	l.transform = Transform3D(Basis.IDENTITY, Vector3(r.position.x + 13.0, 6.6, r.end.y - 1.9))
	l.visibility_range_end = 150.0
	var steel := Landmarks.steel()
	var gx := r.position.x + 120.0
	batch.box("gantry", steel, I, Vector3(gx, 7, r.position.y + 1), Vector3(0.6, 14, 0.6))
	batch.box("gantry", steel, I, Vector3(gx, 7, r.end.y - 1), Vector3(0.6, 14, 0.6))
	batch.box("gantry", steel, I, Vector3(gx, 13.6, r.get_center().y), Vector3(0.8, 0.8, r.size.y))
	world.call("place_model", "wooden-water-tower", Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 2.2), Vector3(r.end.x - 12.0, 0, r.end.y - 8.0)), 1.0)

func _freight_car(p: Vector3, kind: int) -> void:
	var I := Transform3D.IDENTITY
	var dark := Mats.plain(Color(0.1, 0.1, 0.1), 0.6, 0.5, "bogie")
	batch.box("bogie", dark, I, p + Vector3(-4.5, 0.45, 0), Vector3(2.4, 0.7, 2.2))
	batch.box("bogie", dark, I, p + Vector3(4.5, 0.45, 0), Vector3(2.4, 0.7, 2.2))
	match kind:
		0:
			var c: Color = [Color(0.45, 0.2, 0.14), Color(0.36, 0.24, 0.18), Color(0.5, 0.36, 0.2)][rng.randi() % 3]
			var m := Mats.surface("wood_planks", 1.6, c, 1.0)
			batch.box("boxcar_%s" % c.to_html(), m, I, p + Vector3(0, 2.6, 0), Vector3(13.5, 3.6, 2.9))
			batch.box("bogie", dark, I, p + Vector3(0, 4.45, 0), Vector3(13.6, 0.12, 3.0))
		1:
			var tm := Mats.plain(Color(0.12, 0.12, 0.12), 0.35, 0.4, "tankcar")
			var tr := Transform3D(Basis(Vector3.FORWARD, PI * 0.5), p + Vector3(0, 2.6, 0))
			var cy := CylinderMesh.new()
			cy.top_radius = 1.4
			cy.bottom_radius = 1.4
			cy.height = 12.5
			cy.radial_segments = 14
			cy.material = tm
			_mm_add("tank_car", [[cy, Transform3D.IDENTITY]], tr, 260.0)
			batch.box("bogie", dark, I, p + Vector3(0, 1.0, 0), Vector3(13.0, 0.4, 2.6))
		_:
			batch.box("bogie", dark, I, p + Vector3(0, 1.1, 0), Vector3(13.5, 0.5, 2.8))
			for k in 3:
				world.call("place_model", "wooden_crate_01", Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 1.6), p + Vector3(-4 + k * 4.0, 1.35, 0)), 1.0)

func _sp_canal(sp: Dictionary) -> void:
	# bollards along the canal edges
	for x in [559.6, 600.4]:
		var z := -36.0
		while z < 96.0:
			batch.box("bollard", Mats.plain(Color(0.08, 0.08, 0.08), 0.5, 0.6, "bollard"), Transform3D.IDENTITY, Vector3(x, 0.3, z), Vector3(0.32, 0.6, 0.32))
			z += 12.0

func _sp_liftbridge(sp: Dictionary) -> void:
	var I := Transform3D.IDENTITY
	var steel := Mats.plain(Color(0.2, 0.32, 0.3), 0.5, 0.6, "bridgesteel")
	for tx in [562.0, 598.0]:
		for tz in [85.5, 100.5]:
			batch.box("bsteel", steel, I, Vector3(tx, 14, tz), Vector3(1.8, 28, 1.8))
			for k in 6:
				batch.box("bsteel", steel, Transform3D(Basis(Vector3.BACK, 0.7 * (1 if k % 2 else -1)), Vector3(tx, 3 + k * 4.4, tz)), Vector3.ZERO, Vector3(0.25, 5.6, 0.25))
		batch.box("bsteel", steel, I, Vector3(tx, 27.5, 93), Vector3(1.6, 2.0, 16.6))
		batch.box("bsteel", Mats.plain(Color(0.4, 0.4, 0.38), 0.8, 0.0, "counterweight"), I, Vector3(tx, 22, 93), Vector3(3.0, 4.0, 10.0))
	# deck girders and railings
	for tz in [86.0, 100.0]:
		batch.box("bsteel", steel, I, Vector3(580, 0.6, tz), Vector3(40, 1.2, 0.4))
		batch.box("bsteel", steel, I, Vector3(580, 28.0, tz), Vector3(38, 0.8, 0.8))
	var l := _label(Transform3D.IDENTITY, Vector3.ZERO, "PONTE LEVATOIO · 1931", 0.014, Color(0.92, 0.9, 0.84))
	l.transform = Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(561.0, 7.5, 93))
	l.visibility_range_end = 120.0

func _sp_cranes(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	var paint := Mats.plain(Color(0.6, 0.24, 0.12), 0.55, 0.4, "cranepaint")
	# gantries stand clear of the Viale del Mercato junction (x 283..297)
	for cx0 in CRANE_X:
		var cx: float = cx0
		for lx in [cx - 5.0, cx + 5.0]:
			batch.box("crane", paint, I, Vector3(lx, 8, 84.2), Vector3(0.8, 16, 0.8))
			batch.box("crane", paint, I, Vector3(lx, 8, 99.5), Vector3(0.8, 16, 0.8))
		batch.box("crane", paint, I, Vector3(cx, 16.5, 91.85), Vector3(11, 1.2, 16.4))
		batch.box("crane", paint, I, Vector3(cx, 20, 91.0), Vector3(6, 6, 7))
		# jib out over the water
		batch.box("crane", paint, Transform3D(Basis(Vector3.RIGHT, -0.25), Vector3(cx, 24.0, 106)), Vector3.ZERO, Vector3(1.2, 1.2, 30))
		batch.box("crane", Mats.plain(Color(0.1, 0.1, 0.1), 0.5, 0.6, "cable"), I, Vector3(cx, 17, 118), Vector3(0.06, 12, 0.06))
	# working quay: iron bollards along the water's edge, cargo stacked against the warehouses and by the
	# gantry legs on the quay side, life rings on posts (CC0 props; stacks get a collision box)
	var iron := Mats.plain(Color(0.12, 0.12, 0.13), 0.55, 0.6, "bollard")
	var x := r.position.x + 6.0
	while x < r.end.x - 4.0:
		if absf(x - 290.0) > 12.0:
			batch.box("bollard", iron, I, Vector3(x, CURB_H + 0.3, 102.6), Vector3(0.36, 0.6, 0.36))
			batch.box("bollard", iron, I, Vector3(x, CURB_H + 0.63, 102.6), Vector3(0.5, 0.08, 0.5))
			_col_box(Vector3(x, CURB_H + 0.3, 102.6), Vector3(0.36, 0.6, 0.36))
		x += 9.0
	var cx_list: Array = CRANE_X
	var dspots: Array = []
	for i in cx_list.size():
		var cx: float = cx_list[i]
		dspots.append([cx + 9.5, 83.6, 0])       # against the warehouse wall
		dspots.append([cx + 21.0, 83.6, 2])
		dspots.append([cx - 12.0, 83.6, 0])
		dspots.append([cx - 8.5, 101.6, 1])      # quay side, between bollards and the gantry
		if i < cx_list.size() - 1:
			dspots.append([(cx + float(cx_list[i + 1])) * 0.5, 83.6, 2])
	for ds in dspots:
		var px: float = ds[0]
		if absf(px - 290.0) < 14.0 or px < r.position.x + 4.0 or px > r.end.x - 4.0:
			continue
		var p := Vector3(px, CURB_H, float(ds[1]))
		var yw := rng.randf_range(-0.15, 0.15)
		match int(ds[2]):
			0:
				for j in 3:
					for h in (2 if j < 2 else 1):
						_mm_add("d_crate2", _model_parts("wooden_crate_02"), Transform3D(Basis(Vector3.UP, PI * 0.5 + yw), p + Vector3(-1.3 + j * 1.3, h * 0.46, 0)), 140.0)
				_mm_add("d_barrels", _model_parts("wooden_barrels_01"), Transform3D(Basis(Vector3.UP, yw), p + Vector3(2.6, 0, 0.1)), 140.0)
				_col_box(p + Vector3(0.6, 0.5, 0), Vector3(5.2, 1.0, 1.1))
			1:
				for j in 4:
					_mm_add("d_barrel", _model_parts("barrel_03"), Transform3D(Basis(Vector3.UP, rng.randf() * TAU), p + Vector3(-1.2 + (j % 2) * 0.75, 0, -0.4 + (j / 2) * 0.75)), 120.0)
				_mm_add("d_crate1", _model_parts("wooden_crate_01"), Transform3D(Basis(Vector3.UP, yw), p + Vector3(1.0, 0, 0)), 100.0)
				_mm_add("d_crate1", _model_parts("wooden_crate_01"), Transform3D(Basis(Vector3.UP, yw + 0.1), p + Vector3(1.05, 0.33, 0.02)), 100.0)
				_mm_add("d_jerry", _model_parts("metal_jerrycan"), Transform3D(Basis(Vector3.UP, yw), p + Vector3(1.9, 0, 0.2)), 80.0)
				_col_box(p + Vector3(0, 0.5, 0), Vector3(3.6, 1.0, 1.6))
				# a life ring on a post at the edge
				batch.box("ringpost", iron, I, p + Vector3(4.0, 0.7, 1.0), Vector3(0.1, 1.4, 0.1))
				_mm_add("d_buoy", _model_parts("lifebuoy"), Transform3D(Basis(Vector3.UP, 0.0), p + Vector3(4.0, 1.1, 0.92)), 100.0)
			2:
				_mm_add("d_crate2", _model_parts("wooden_crate_02"), Transform3D(Basis(Vector3.UP, PI * 0.5 + yw), p), 140.0)
				_mm_add("d_crate1", _model_parts("wooden_crate_01"), Transform3D(Basis(Vector3.UP, yw), p + Vector3(0.05, 0.46, 0)), 100.0)
				_mm_add("d_box", _model_parts("cardboard_box_01"), Transform3D(Basis(Vector3.UP, yw * 3.0), p + Vector3(1.2, 0, 0.1)), 80.0)
				_mm_add("d_tyre", _model_parts("old_tyre"), Transform3D(Basis(Vector3.UP, 0.0), p + Vector3(-1.4, 0, 0.1)), 80.0)
				_col_box(p + Vector3(0, 0.45, 0), Vector3(3.4, 0.9, 1.0))

func _sp_beach(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	# beach umbrellas, cabanas, lifeguard tower, the boardwalk railing and lamps
	var stripe := [[Color(0.8, 0.15, 0.12), Color(0.95, 0.93, 0.88)], [Color(0.12, 0.42, 0.6), Color(0.95, 0.93, 0.88)], [Color(0.95, 0.72, 0.2), Color(0.95, 0.93, 0.88)]]
	var x := r.position.x + 8.0
	while x < r.end.x - 6.0:
		if x > 752.0 and x < 798.0:
			x += 12.0
			continue
		for row in 2:
			if rng.randf() < 0.6:
				var z := 120.0 + row * 9.0
				var y := lerpf(0.0, -2.6, pow((z - 110.0) / 62.0, 1.3))
				var cols: Array = stripe[rng.randi() % stripe.size()]
				var am := Mats.awning(cols[0], cols[1])
				batch.box("upole", Mats.plain(Color(0.9, 0.9, 0.88), 0.5, 0.0, "upole"), Transform3D.IDENTITY, Vector3(x, y + 1.2, z), Vector3(0.06, 2.4, 0.06))
				_pyramid("umb_%d" % am.get_instance_id(), am, Vector3(x, y + 2.1, z), 1.3, 0.6)
		x += rng.randf_range(7.0, 12.0)
	# cabanas (striped bathing huts) on the upper beach
	x = r.position.x + 20.0
	while x < 740.0:
		var cols2: Array = stripe[rng.randi() % stripe.size()]
		var hm := Mats.awning(cols2[0], cols2[1])
		batch.box("cab_%d" % hm.get_instance_id(), hm, Transform3D.IDENTITY, Vector3(x, 0.9, 113.5), Vector3(2.4, 2.2, 2.4))
		x += 3.0
	var white := Mats.plain(Color(0.94, 0.94, 0.92), 0.6, 0.0, "lifeguard")
	batch.box("lg", white, Transform3D.IDENTITY, Vector3(700, 1.6, 126), Vector3(2.2, 0.2, 2.2))
	for o in [Vector3(-1, 0, -1), Vector3(1, 0, -1), Vector3(-1, 0, 1), Vector3(1, 0, 1)]:
		batch.box("lg", white, Transform3D.IDENTITY, Vector3(700, 0.4, 126) + o * 0.9, Vector3(0.12, 2.4, 0.12))
	var rail := Mats.plain(Color(0.95, 0.95, 0.93), 0.5, 0.1, "bwrail")
	batch.box("bwrail", rail, Transform3D.IDENTITY, Vector3(r.get_center().x, 1.1, 109.8), Vector3(r.size.x, 0.08, 0.08))

func _sp_amusement(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	var pile := Mats.surface("old_wood_floor", 1.5, Color(0.35, 0.3, 0.26))
	var z := 112.0
	while z < 270.0:
		for px in [r.position.x + 0.4, r.get_center().x, r.end.x - 0.4]:
			batch.box("pile", pile, I, Vector3(px, -3.0, z), Vector3(0.4, 6.2, 0.4))
		z += 6.0
	var rail := Mats.plain(Color(0.95, 0.95, 0.93), 0.5, 0.1, "bwrail")
	for px in [r.position.x + 0.1, r.end.x - 0.1]:
		batch.box("bwrail", rail, I, Vector3(px, 1.15, 190), Vector3(0.08, 0.08, 160))
	# entrance arch with neon
	var red := Landmarks.enamel(Color(0.72, 0.06, 0.05))
	for px in [r.position.x + 1.0, r.end.x - 1.0]:
		batch.box("parch", red, I, Vector3(px, 3.5, 112), Vector3(0.6, 7, 0.6))
	batch.box("parch", red, I, Vector3(r.get_center().x, 7.2, 112), Vector3(r.size.x, 1.6, 0.5))
	var l := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, "LIDO PIER · RIDES & AMUSEMENTS", 0.014, Color(1.0, 0.9, 0.5))
	l.transform = Transform3D(Basis(Vector3.UP, PI), Vector3(r.get_center().x, 7.2, 111.7))
	l.visibility_range_end = 250.0
	# Ferris wheel (turns): rim of segments, spokes, gondolas that stay level
	var wc := Vector3(r.get_center().x, 19.0, 240.0)
	var steel := Mats.plain(Color(0.95, 0.95, 0.95), 0.35, 0.6, "wheelsteel")
	for sx in [-3.0, 3.0]:
		var bs := Transform3D(Basis(Vector3.BACK, 0.35 * signf(sx)), wc + Vector3(sx * 1.0, -9.5, 0))
		batch.box("wsupport", steel, bs, Vector3.ZERO, Vector3(0.6, 20, 0.6))
		var bs2 := Transform3D(Basis(Vector3.BACK, -0.35 * signf(sx)), wc + Vector3(sx * 1.0, -9.5, 0))
		batch.box("wsupport", steel, bs2, Vector3.ZERO, Vector3(0.6, 20, 0.6))
	wheel = Node3D.new()
	wheel.name = "FerrisWheel"
	wheel.position = wc
	root.add_child(wheel)
	var fb := FastBatch.new()
	var R := 16.0
	var n := 24
	var bulb := Landmarks.neon(Color(1.0, 0.85, 0.5), 2.0)
	for i in n:
		var a0 := TAU * i / n
		var a1 := TAU * (i + 1) / n
		var p0 := Vector3(cos(a0) * R, sin(a0) * R, 0)
		var p1 := Vector3(cos(a1) * R, sin(a1) * R, 0)
		var mid := (p0 + p1) * 0.5
		var seg := Transform3D(Basis(Vector3.BACK, (a0 + a1) * 0.5 + PI * 0.5), mid)
		fb.box("wrim", steel, seg, Vector3.ZERO, Vector3(p0.distance_to(p1) + 0.1, 0.35, 0.35))
		fb.box("wbulb", bulb, seg, Vector3(0, 0, 0.25), Vector3(p0.distance_to(p1) * 0.9, 0.08, 0.08))
		if i % 2 == 0:
			fb.box("wspoke", steel, Transform3D(Basis(Vector3.BACK, a0), Vector3(cos(a0) * R * 0.5, sin(a0) * R * 0.5, 0)), Vector3.ZERO, Vector3(R, 0.15, 0.15))
	fb.box("whub", steel, Transform3D.IDENTITY, Vector3.ZERO, Vector3(1.4, 1.4, 2.0))
	fb.commit(wheel, "wheel")
	var cabin_cols := [Color(0.85, 0.2, 0.15), Color(0.2, 0.5, 0.7), Color(0.95, 0.75, 0.2), Color(0.25, 0.6, 0.35)]
	for i in 12:
		var a := TAU * i / 12.0
		var g := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(1.6, 1.4, 1.4)
		g.mesh = bm
		g.material_override = Landmarks.enamel(cabin_cols[i % 4])
		g.position = Vector3(cos(a) * R, sin(a) * R - 0.9, 0)
		g.set_meta("gondola", true)
		wheel.add_child(g)
	# carousel near the entrance
	carousel = Node3D.new()
	carousel.name = "Carousel"
	carousel.position = Vector3(r.get_center().x, CURB_H, 150)
	root.add_child(carousel)
	var cb := FastBatch.new()
	var canopy := Mats.awning(Color(0.8, 0.15, 0.12), Color(0.95, 0.93, 0.88))
	cb.box("cbase", Landmarks.enamel(Color(0.9, 0.85, 0.7)), Transform3D.IDENTITY, Vector3(0, 0.25, 0), Vector3(12, 0.5, 12))
	cb.box("cpole", Landmarks.chrome(), Transform3D.IDENTITY, Vector3(0, 2.5, 0), Vector3(0.6, 5.0, 0.6))
	for k in 8:
		var a := TAU * k / 8.0
		cb.box("cpole", Landmarks.chrome(), Transform3D.IDENTITY, Vector3(cos(a) * 4.5, 2.3, sin(a) * 4.5), Vector3(0.08, 3.6, 0.08))
		cb.box("chorse", Landmarks.enamel(Color(0.95, 0.94, 0.9)), Transform3D(Basis(Vector3.UP, -a), Vector3(cos(a) * 4.5, 1.4 + 0.3 * (k % 2), sin(a) * 4.5)), Vector3.ZERO, Vector3(0.4, 0.8, 1.4))
	cb.commit(carousel, "carousel")
	var cn := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.3
	cm.bottom_radius = 6.6
	cm.height = 2.0
	cm.radial_segments = 16
	cn.mesh = cm
	cn.material_override = canopy
	cn.position = Vector3(0, 5.2, 0)
	carousel.add_child(cn)
	Landmarks._glow(self, Vector3(r.get_center().x, 6.0, 150), Color(1.0, 0.8, 0.5), 2.0, 14.0)
	city_walk.append([Vector3(r.get_center().x, CURB_H, 118), Vector3(r.get_center().x, CURB_H, 262)])

func _sp_drivein(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var I := Transform3D.IDENTITY
	var white := Mats.plain(Color(0.93, 0.93, 0.9), 0.8, 0.0, "screen")
	white.emission_enabled = true
	white.emission = Color(0.6, 0.62, 0.7)
	white.emission_energy_multiplier = 0.4
	var frame := Mats.plain(Color(0.25, 0.25, 0.27), 0.6, 0.3, "screenframe")
	var c := Vector3(r.get_center().x, 0, r.position.y + 4)
	batch.box("dscreen", white, I, c + Vector3(0, 9, 0.8), Vector3(34, 14, 0.2))
	batch.box("dframe", frame, I, c + Vector3(0, 9, 0), Vector3(36, 16, 1.4))
	for sx in [-14.0, -5.0, 5.0, 14.0]:
		batch.box("dframe", frame, I, c + Vector3(sx, 1.0, -1.0), Vector3(0.6, 2.0, 0.6))
	# gravel field with speaker posts in arcs
	var gravel := Mats.ground("gravel", 3.0, Color(0.85, 0.82, 0.78), 0.2, 1.0)
	batch.box("dgravel", gravel, I, Vector3(r.get_center().x, 0.03, r.get_center().y + 4), Vector3(r.size.x, 0.06, r.size.y - 8), 1.0, ["ny"])
	var post := Mats.plain(Color(0.3, 0.3, 0.3), 0.5, 0.5, "spost")
	for row in 6:
		var rz := r.position.y + 22 + row * 10.0
		var x := r.position.x + 12
		while x < r.end.x - 12:
			batch.box("spost", post, I, Vector3(x, 0.6, rz), Vector3(0.12, 1.2, 0.12))
			batch.box("spost", post, I, Vector3(x, 1.25, rz), Vector3(0.4, 0.25, 0.2))
			x += 7.0
	# Googie marquee sign at the highway with neon
	var red := Landmarks.enamel(Color(0.72, 0.06, 0.05))
	var sp_p := Vector3(r.get_center().x, 0, r.end.y + 4.0)
	batch.box("dsign", red, I, sp_p + Vector3(0, 5, 0), Vector3(0.8, 10, 0.8))
	batch.box("dsign2", Landmarks.enamel(Color(0.95, 0.93, 0.88)), I, sp_p + Vector3(0, 8.5, 0), Vector3(12, 3, 0.4))
	var l := Landmarks._neon_text(self, Transform3D.IDENTITY, Vector3.ZERO, "STARLITE DRIVE-IN", 0.02, Color(1.0, 0.3, 0.3))
	l.transform = Transform3D(Basis.IDENTITY, sp_p + Vector3(0, 9.2, 0.25))
	l.visibility_range_end = 300.0
	var l2 := _label(Transform3D.IDENTITY, Vector3.ZERO, "TONIGHT · TWO FEATURES", 0.01, Color(0.1, 0.1, 0.1))
	l2.transform = Transform3D(Basis.IDENTITY, sp_p + Vector3(0, 7.8, 0.25))
	l2.visibility_range_end = 120.0
	# projection booth / snack bar
	batch.box("dbooth", Mats.surface("plastered_wall_04", 2.4, Color(0.98, 0.95, 0.88)), I, Vector3(r.get_center().x, 2.0, r.end.y - 16), Vector3(10, 4, 7))

func _sp_belvedere(sp: Dictionary) -> void:
	var p: Vector3 = sp["pos"]
	var stone := Mats.surface("plastered_wall_04", 2.4, Color(0.96, 0.93, 0.86))
	var pave := Mats.ground("granite_tile", 2.0, Color(0.95, 0.92, 0.86), 0.25, 1.0)
	var c := p + Vector3(8, 0, 18)
	c.y = p.y
	batch.box("bpave", pave, Transform3D.IDENTITY, c + Vector3(0, 0.1, 0), Vector3(30, 0.4, 18))
	_cbox(c + Vector3(0, 0.1, 0), Vector3(30, 0.4, 18))
	# balustrade on the seaward side
	for k in 30:
		batch.box("bal", stone, Transform3D.IDENTITY, c + Vector3(-14.5 + k * 1.0, 0.75, 8.8), Vector3(0.22, 1.0, 0.22))
	batch.box("bal", stone, Transform3D.IDENTITY, c + Vector3(0, 1.3, 8.8), Vector3(30, 0.2, 0.5))
	_cbox(c + Vector3(0, 0.8, 8.8), Vector3(30, 1.4, 0.5))
	for k in 3:
		_mm_add("f_painted_wooden_bench", _model_parts("painted_wooden_bench"), Transform3D(Basis(Vector3.UP, PI * 0.5), c + Vector3(-8 + k * 8.0, 0.3, 6.5)), 120.0)
	var l := _label(Transform3D.IDENTITY, Vector3.ZERO, "BELVEDERE MONTE SERENO", 0.012, Color(0.25, 0.22, 0.2))
	l.transform = Transform3D(Basis(Vector3.UP, PI), c + Vector3(0, 0.9, 9.1))
	l.visibility_range_end = 60.0

func _sp_promenade(sp: Dictionary) -> void:
	var r: Rect2 = sp["rect"]
	var walk := Mats.ground("concrete_pavement", 2.5, Color(0.95, 0.93, 0.9), 0.3, 1.2)
	batch.box("walk", walk, Transform3D.IDENTITY, Vector3(r.get_center().x, 0.07, r.get_center().y), Vector3(r.size.x, 0.14, r.size.y), 1.0, ["ny"])
	var rail := Mats.plain(Color(0.12, 0.2, 0.18), 0.5, 0.5, "promrail")
	batch.box("prail", rail, Transform3D.IDENTITY, Vector3(r.get_center().x, 1.1, 99.6), Vector3(r.size.x, 0.07, 0.07))
	var x := r.position.x + 2.0
	while x < r.end.x:
		batch.box("prail", rail, Transform3D.IDENTITY, Vector3(x, 0.55, 99.6), Vector3(0.06, 1.1, 0.06))
		x += 2.5
	x = r.position.x + 10.0
	while x < r.end.x - 5.0:
		_lamp(Vector3(x, 0.14, 98.8), PI)
		x += 30.0
	city_walk.append([Vector3(r.position.x + 4, 0.14, 96.5), Vector3(r.end.x - 4, 0.14, 96.5)])

## Corso Vittoria trolleybus overhead: two pairs of wires, span wires between poles every 35 m.
func _trolley(a: Vector3, b: Vector3, first := true) -> void:
	# 3 cm wires alias into loose floating dashes far off: dither them out between 45 and 90 m
	if _wire_mat == null:
		_wire_mat = (Mats.plain(Color(0.06, 0.06, 0.06), 0.4, 0.6, "wire") as BaseMaterial3D).duplicate()
		_wire_mat.resource_name = "trolleywire"
		_wire_mat.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_DITHER
		_wire_mat.distance_fade_min_distance = 90.0
		_wire_mat.distance_fade_max_distance = 45.0
	var wire: BaseMaterial3D = _wire_mat
	var steel := Mats.plain(Color(0.2, 0.22, 0.2), 0.5, 0.5, "trolleypole")
	var L := a.distance_to(b)
	var dir := (b - a) / L
	var right := Vector3(-dir.z, 0, dir.x)
	var mid := (a + b) * 0.5
	for off in [-3.8, -3.2, 3.2, 3.8]:
		var p: Vector3 = mid + right * off + Vector3(0, 7.4, 0)
		batch.box("wire", wire, Transform3D.IDENTITY, p, Vector3(absf(dir.x) * L + 0.03, 0.03, absf(dir.z) * L + 0.03))
	# poles at both ends of the span (the first span of a stretch draws its start pole too)
	for c in ([a, b] if first else [b]):
		for side in [-1.0, 1.0]:
			batch.box("tpole", steel, Transform3D.IDENTITY, c + right * side * 11.7 + Vector3(0, 4.2, 0), Vector3(0.24, 8.4, 0.24))
			_col_box(c + right * side * 11.7 + Vector3(0, 4.2, 0), Vector3(0.24, 8.4, 0.24))
		batch.box("wire", wire, Transform3D.IDENTITY, c + Vector3(0, 7.6, 0), Vector3(absf(right.x) * 23.4 + 0.03, 0.03, absf(right.z) * 23.4 + 0.03))
