class_name Hideout
extends RefCounted
## G4 hideout at the dead end of Pier Row: a "Marine Storage" building with a corrugated roll-up door
## that opens only for Renzo. Ground floor = garage for up to three stolen cars (kept in the save);
## inside, with the door down, the police lose sight and the heat cools. A stair along the back wall
## climbs to a small run-down apartment (kitchen, bedroom, living room) — not Renzo's family home.
## Sleeping in the bed advances the clock eight hours and saves. No loading anywhere.
## Built in the facade frame from Street.hideout (+X along the front, +Z into the building, y up).

const H0 := 4.4          # garage height = apartment floor
const HF := 3.3          # apartment height
const MAX_CARS := 3
const STEPS := 24

var world: Node3D
var xf: Transform3D
var inv: Transform3D
var w := 15.5
var D := 12.0
var root: Node3D
var batch := MeshBatch.new()
var body: StaticBody3D
var door_pivot: Node3D
var door_col: CollisionShape3D
var door_center := Vector3.ZERO
var door_open := 0.0
var bed_point := Vector3.ZERO
var stored: Array = []         # [{car: Car, model, paint, repaint, pos, yaw}]
var lights: Array = []
var _door_x := 9.5
var _door_w := 3.8
var _door_h := 3.4

func lp(x: float, y: float, z: float) -> Vector3:
	return xf * Vector3(x, y, z)

func lxf(x: float, y: float, z: float, yaw := 0.0, s := 1.0) -> Transform3D:
	return xf * Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3.ONE * s), Vector3(x, y, z))

func _col(c: Vector3, s: Vector3) -> void:
	var cs := CollisionShape3D.new()
	var b := BoxShape3D.new()
	b.size = s
	cs.shape = b
	cs.transform = xf * Transform3D(Basis.IDENTITY, c)
	body.add_child(cs)

func _box(key: String, m: Material, c: Vector3, s: Vector3, collide := false) -> void:
	batch.box(key, m, xf, c, s)
	if collide:
		_col(c, s)

func _bulb(p: Vector3, energy := 0.9, rng_m := 6.0, shadow := false) -> void:
	var l := OmniLight3D.new()
	l.light_color = Color(1.0, 0.72, 0.45)
	l.light_energy = energy
	l.omni_range = rng_m
	l.omni_attenuation = 1.4
	l.light_size = 0.05
	l.shadow_enabled = shadow
	l.position = lp(p.x, p.y, p.z)
	root.add_child(l)
	lights.append(l)
	# bare bulb on a flex
	var g := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.05
	sm.height = 0.1
	g.mesh = sm
	var em := StandardMaterial3D.new()
	em.emission_enabled = true
	em.emission = Color(1.0, 0.75, 0.45)
	em.emission_energy_multiplier = 4.0
	g.material_override = em
	g.position = lp(p.x, p.y + 0.05, p.z)
	root.add_child(g)
	_box("flex", Mats.plain(Color(0.05, 0.05, 0.05), 0.8, 0.0, "flex"), Vector3(p.x, p.y + 0.35, p.z), Vector3(0.012, 0.55, 0.012))

func model(n: String, x: float, y: float, z: float, yaw := 0.0, s := 1.0) -> Node3D:
	return world.call("place_model", n, lxf(x, y, z, yaw, s), 1.0)

func build(p_world: Node3D, info: Dictionary) -> void:
	world = p_world
	xf = info["xf"]
	inv = xf.affine_inverse()
	w = info["w"]
	D = info["D"]
	_door_x = info["door_x"]
	_door_w = info["door_w"]
	_door_h = info["door_h"]
	root = Node3D.new()
	root.name = "Hideout"
	world.add_child(root)
	body = StaticBody3D.new()
	root.add_child(body)
	_shell()
	_garage()
	_stairs()
	_apartment()
	_roll_door()
	batch.commit(root, "hideout")

# ------------------------------------------------------------------------------------------------ shell
func _shell() -> void:
	var x0 := 0.3
	var x1 := w - 0.3
	var z0 := 0.45
	var z1 := D - 0.3
	var brick := Mats.surface("brick_wall_001", 2.0, Color(0.8, 0.72, 0.66))
	var garage_wall := Mats.surface("plastered_wall_04", 2.6, Color(0.58, 0.56, 0.52))
	var concrete := Mats.surface("concrete_floor_02", 2.0, Color(0.55, 0.53, 0.5), 1.0)
	var top := H0 + HF
	# outer skin on the three walls the street does not build (seen from the quay and the stub)
	_box("hbrick", brick, Vector3(-0.05, top * 0.5, D * 0.5), Vector3(0.1, top, D))
	_box("hbrick", brick, Vector3(w + 0.05, top * 0.5, D * 0.5), Vector3(0.1, top, D))
	_box("hbrick", brick, Vector3(w * 0.5, top * 0.5, D + 0.05), Vector3(w + 0.2, top, 0.1))
	# garage: concrete floor (the street slab is the collision), plaster walls, a timber ceiling
	_box("hconc", concrete, Vector3(w * 0.5, 0.005, D * 0.5 + 0.2), Vector3(w - 0.6, 0.01, D - 0.4))
	for s in [[Vector3(x0 - 0.15, H0 * 0.5, D * 0.5), Vector3(0.3, H0, D)], [Vector3(x1 + 0.15, H0 * 0.5, D * 0.5), Vector3(0.3, H0, D)], [Vector3(w * 0.5, H0 * 0.5, z1 + 0.15), Vector3(w, H0, 0.3)]]:
		_box("hgwall", garage_wall, s[0], s[1], true)
	# oil stains under the bays
	var oil := Mats.plain(Color(0.03, 0.03, 0.03), 0.25, 0.0, "oilstain")
	for b in bays():
		_box("oilstain", oil, Vector3(b.x, 0.012, b.z + 0.6), Vector3(1.1, 0.004, 1.6))

func bays() -> Array:
	return [Vector3(3.6, 0, 6.0), Vector3(13.0, 0, 6.0), Vector3(_door_x, 0, 7.4)]

func bay_world(i: int) -> Transform3D:
	var b: Vector3 = bays()[i]
	var dir := (xf.basis * Vector3(0, 0, 1)).normalized()
	return Transform3D(Basis(Vector3.UP, atan2(dir.x, dir.z)), lp(b.x, 0.05, b.z))

# ------------------------------------------------------------------------------------------------ garage
func _garage() -> void:
	var timber := Mats.surface("old_wood_floor", 2.0, Color(0.42, 0.33, 0.26))
	var steel := Mats.plain(Color(0.22, 0.22, 0.21), 0.5, 0.8, "hsteel")
	# joists under the apartment floor
	var jx := 0.8
	while jx < w:
		_box("htimber", timber, Vector3(jx, H0 - 0.32, D * 0.5), Vector3(0.12, 0.24, D - 0.6))
		jx += 1.2
	_box("htimber", timber, Vector3(w * 0.5, H0 - 0.17, D * 0.5), Vector3(w - 0.6, 0.06, D - 0.6))
	# a steel column and a workbench, tools, cans, tyres, crates
	_box("hsteel", steel, Vector3(7.0, H0 * 0.5, 4.0), Vector3(0.2, H0, 0.2), true)
	var bench := Mats.surface("weathered_planks", 1.5, Color(0.55, 0.45, 0.35))
	_box("hbench", bench, Vector3(0.75, 0.9, 2.6), Vector3(0.8, 0.08, 2.4), true)
	_box("hbench", bench, Vector3(0.75, 0.45, 1.6), Vector3(0.7, 0.9, 0.08))
	_box("hbench", bench, Vector3(0.75, 0.45, 3.6), Vector3(0.7, 0.9, 0.08))
	model("tool_cart", 1.2, 0.0, 5.0, PI * 0.5)
	model("metal_jerrycan", 0.6, 0.94, 2.2, PI * 0.5)
	model("metal_jerrycan", w - 0.6, 0.0, 9.6, -PI * 0.4)
	model("metal_jerrycan", w - 0.65, 0.0, 10.1, -PI * 0.55)
	for k in 3:
		model("old_tyre", w - 0.7, 0.0 + k * 0.22, 2.2, 0.0)
	model("wooden_crate_02", w - 1.0, 0.0, 11.0, 0.3)
	model("cardboard_box_01", 0.9, 0.0, 9.0, 0.6)
	model("wall_clock", w * 0.5, 3.4, D - 0.32, PI)
	for p in [Vector3(4.0, 0, 5.0), Vector3(12.0, 0, 5.0)]:
		model("hanging_industrial_lamp", p.x, H0 - 0.45, p.z)
		_bulb(Vector3(p.x, H0 - 1.6, p.z), 2.4, 9.0, lights.is_empty())

# ------------------------------------------------------------------------------------------------ stairs
## 24 steps along the back wall, bottom at x = 0.5, top landing at x = 7.2 on the apartment floor.
func _stairs() -> void:
	var wood := Mats.surface("old_wood_floor", 1.5, Color(0.5, 0.38, 0.28))
	var rail := Mats.plain(Color(0.18, 0.12, 0.08), 0.6, 0.0, "hrail")
	var rise := H0 / STEPS
	var run := 0.28
	var z0 := 10.55
	var z1 := D - 0.3
	var zc := (z0 + z1) * 0.5
	for i in STEPS:
		var x := 0.5 + i * run
		var top := (i + 1) * rise
		batch.box("hstair", wood, xf, Vector3(x + run * 0.5, top - 0.03, zc), Vector3(run, 0.06, z1 - z0))
		batch.box("hstair", wood, xf, Vector3(x + 0.01, top - rise * 0.5, zc), Vector3(0.02, rise, z1 - z0))
		_col(Vector3(x + run * 0.5, top * 0.5, zc), Vector3(run, top, z1 - z0))
	# stringer + handrail on the open side
	var top_x := 0.5 + STEPS * run
	var ang := atan2(H0, top_x - 0.5)
	var mid := Vector3((0.5 + top_x) * 0.5, H0 * 0.5 + 0.95, z0 - 0.02)
	batch.box("hrail", rail, xf * Transform3D(Basis(Vector3.BACK, ang), mid), Vector3.ZERO, Vector3((top_x - 0.5) / cos(ang), 0.06, 0.06))
	for k in 6:
		var px := 0.7 + k * 1.2
		var py := (px - 0.5) / run * rise
		batch.box("hrail", rail, xf, Vector3(px, py + 0.45, z0 - 0.02), Vector3(0.04, 0.9, 0.04))

# ------------------------------------------------------------------------------------------------ apartment
func _apartment() -> void:
	var y := H0
	var ceil := y + HF
	var boards := Mats.surface("old_wood_floor", 1.8, Color(0.62, 0.5, 0.4), 0.9)
	# V1: faded striped wallpaper with water stains and torn patches (generated), on the plaster normal
	var paper := StandardMaterial3D.new()
	paper.albedo_texture = FilmLook.wallpaper("rundown")
	paper.normal_enabled = true
	paper.normal_texture = Mats.tex("plastered_wall_04", "nor")
	paper.roughness = 0.9
	paper.uv1_triplanar = true
	paper.uv1_world_triplanar = true
	paper.uv1_scale = Vector3.ONE * 0.9
	var stain := paper
	var ceil_m := Mats.surface("plastered_wall_04", 2.5, Color(0.72, 0.7, 0.66))
	var tiles := Mats.surface("terracotta_floor_tiles", 0.9, Color(0.75, 0.74, 0.7), 0.8)
	var trim := Mats.painted(Color(0.42, 0.38, 0.3))
	var x0 := 0.3
	var x1 := w - 0.3
	var z0 := 0.45
	var z1 := D - 0.3
	var hole_x := 0.5 + STEPS * 0.28          # 7.22: the stairwell is open from x0 to here, z > 10.4
	# floor slab with the stairwell opening; the kitchen is tiled
	_box("hboards", boards, Vector3(w * 0.5, y - 0.08, (z0 + 10.4) * 0.5), Vector3(x1 - x0, 0.16, 10.4 - z0), true)
	_box("hboards", boards, Vector3((hole_x + x1) * 0.5, y - 0.08, (10.4 + z1) * 0.5), Vector3(x1 - hole_x, 0.16, z1 - 10.4), true)
	_box("htiles", tiles, Vector3((9.5 + x1) * 0.5, y + 0.005, (z0 + 6.0) * 0.5), Vector3(x1 - 9.5, 0.01, 6.0 - z0))
	_box("hceil", ceil_m, Vector3(w * 0.5, ceil - 0.04, D * 0.5), Vector3(w, 0.06, D))
	# plaster skin on the inside of the front wall, with the window openings left clear
	var ncol: int = maxi(2, int(w / 2.75))
	var spc := w / ncol
	var prev := 0.0
	for c in ncol:
		var cx := spc * (c + 0.5)
		var l := cx - 0.56
		_box("hpaper", paper, Vector3((prev + l) * 0.5, y + HF * 0.5, 0.48), Vector3(l - prev, HF, 0.04))
		_box("hpaper", paper, Vector3(cx, y + 0.42, 0.48), Vector3(1.12, 0.84, 0.04))
		_box("hpaper", paper, Vector3(cx, y + (2.77 + HF) * 0.5, 0.48), Vector3(1.12, HF - 2.77, 0.04))
		prev = cx + 0.56
	_box("hpaper", paper, Vector3((prev + w) * 0.5, y + HF * 0.5, 0.48), Vector3(w - prev, HF, 0.04))
	# outer walls (inside faces) + the facade's inner face (windows are glass: keep Renzo in)
	for s in [[Vector3(x0 - 0.15, y + HF * 0.5, D * 0.5), Vector3(0.3, HF, D)], [Vector3(x1 + 0.15, y + HF * 0.5, D * 0.5), Vector3(0.3, HF, D)], [Vector3(w * 0.5, y + HF * 0.5, z1 + 0.15), Vector3(w, HF, 0.3)]]:
		_box("hpaper", paper, s[0], s[1], true)
	_col(Vector3(w * 0.5, y + HF * 0.5, 0.38), Vector3(w, HF, 0.14))
	# railing round the stairwell
	var rail := Mats.plain(Color(0.18, 0.12, 0.08), 0.6, 0.0, "hrail")
	_box("hrail", rail, Vector3((x0 + hole_x) * 0.5, y + 0.95, 10.4), Vector3(hole_x - x0, 0.06, 0.06))
	_col(Vector3((x0 + hole_x) * 0.5, y + 0.5, 10.4), Vector3(hole_x - x0, 1.0, 0.08))
	for k in 8:
		_box("hrail", rail, Vector3(x0 + 0.3 + k * 0.9, y + 0.48, 10.4), Vector3(0.04, 0.95, 0.04))
	# partitions with doorways: A (z = 6) living | hall + bedroom, B (x = 8) hall | bedroom, C (x = 9.5) living | kitchen
	_wall_z(6.0, x0, x1, [[3.6, 4.6], [10.6, 11.6]], y, HF, stain)
	_wall_x(8.0, 6.0, z1, [[8.3, 9.3]], y, HF, stain)
	_wall_x(9.5, z0, 6.0, [[2.8, 3.8]], y, HF, stain)
	# skirting
	_box("htrim", trim, Vector3(w * 0.5, y + 0.06, z1 - 0.01), Vector3(x1 - x0, 0.12, 0.03))
	# ---- living room (front, x 0.3..9.5): sofa, armchair, low table, radio, rug, a bare bulb
	var rug := Mats.plain(Color(0.35, 0.14, 0.1), 0.95, 0.0, "hrug")
	_box("hrug", rug, Vector3(4.2, y + 0.008, 3.6), Vector3(3.0, 0.012, 2.2))
	model("Sofa_01", 4.2, y, 5.45, PI)
	_col(Vector3(4.2, y + 0.4, 5.5), Vector3(1.6, 0.8, 0.7))
	model("ArmChair_01", 7.2, y, 3.2, -PI * 0.55)
	model("WoodenTable_01", 4.2, y, 3.8, 0.0, 0.8)
	model("wooden_crate_01", 1.0, y, 5.3, 0.2, 0.8)
	model("vintage-wooden-radio", 1.0, y + 0.48, 5.3, PI)
	# V1 run-down dressing: a spare mattress on the floor, empties, newspapers, a bin bag, a box
	model("mattress", 1.6, y, 1.6, 0.3, 1.0)
	model("trashbag", 8.9, y, 5.4, 0.0)
	model("cardboard_box_01", 0.8, y, 3.6, 0.5)
	model("green-wine-bottle", 4.0, y + 0.0, 3.0, 1.2)
	model("green-wine-bottle", 4.5, y + 0.52, 3.85, 0.0)
	model("glass-of-red-wine", 4.1, y + 0.52, 3.7, 0.0)
	model("vintage-rotary-telephone", 1.0, y + 0.48, 4.9, 0.2)
	var news := Mats.plain(Color(0.82, 0.8, 0.72), 0.95, 0.0, "newsprint")
	for k in 4:
		_box("hnews", news, Vector3(2.4 + k * 0.5, y + 0.012, 1.2 + (k % 2) * 0.4), Vector3(0.42, 0.006, 0.58))
	model("fancy_picture_frame_01", 0.32, y + 1.8, 2.5, PI * 0.5)
	model("potted_plant_02", 8.9, y, 1.0, 0.0, 0.7)
	_bulb(Vector3(4.5, ceil - 0.65, 3.4), 0.85, 7.0, true)
	# ---- kitchen (front right, x 9.5..15.2): stove, sink cupboard, ice box, table for two
	model("electric_stove", x1 - 0.35, y, 1.3, -PI * 0.5)
	_col(Vector3(x1 - 0.35, y + 0.45, 1.3), Vector3(0.62, 0.9, 0.72))
	model("pot_enamel_01", x1 - 0.4, y + 0.88, 1.2, 0.4)
	var cup := Mats.painted(Color(0.7, 0.72, 0.62))
	_box("hcup", cup, Vector3(x1 - 0.32, y + 0.45, 2.55), Vector3(0.62, 0.9, 1.5), true)
	_box("hsink", Mats.plain(Color(0.88, 0.88, 0.86), 0.2, 0.0, "hsink"), Vector3(x1 - 0.32, y + 0.92, 2.55), Vector3(0.6, 0.05, 1.4))
	_box("hcup", cup, Vector3(x1 - 0.4, y + 0.85, 4.6), Vector3(0.7, 1.7, 0.75), true)
	model("round_wooden_table_01", 11.8, y, 2.6, 0.0, 0.85)
	model("dining_chair_02", 11.0, y, 2.6, PI * 0.5)
	model("dining_chair_02", 12.6, y, 2.6, -PI * 0.5)
	model("wine_bottles_01", 11.85, y + 0.66, 2.55, 0.3, 0.7)
	model("wall_clock", 9.6, y + 2.3, 4.6, PI * 0.5)
	_bulb(Vector3(12.2, ceil - 0.6, 3.0), 0.8, 6.0)
	# ---- hall (back left, over the stair)
	_bulb(Vector3(4.0, ceil - 0.5, 8.0), 0.5, 5.0)
	model("painted_wooden_bench", 2.0, y, 6.4, PI)
	# ---- bedroom (back right, x 8..15.2): iron bed, crate nightstand, wardrobe, chair
	model("old_bed_frame", x1 - 1.05, y, 9.2, PI * 0.5)
	var ticking := Mats.plain(Color(0.75, 0.72, 0.64), 0.95, 0.0, "hmattress")
	var blanket := Mats.plain(Color(0.28, 0.25, 0.32), 0.95, 0.0, "hblanket")
	_box("hmattress", ticking, Vector3(x1 - 1.05, y + 0.5, 9.2), Vector3(1.9, 0.16, 0.86))
	_box("hblanket", blanket, Vector3(x1 - 1.35, y + 0.6, 9.2), Vector3(1.3, 0.05, 0.9))
	_box("hmattress", ticking, Vector3(x1 - 0.25, y + 0.63, 9.2), Vector3(0.35, 0.1, 0.6))
	_col(Vector3(x1 - 1.05, y + 0.3, 9.2), Vector3(2.0, 0.6, 0.9))
	bed_point = lp(x1 - 1.05, y, 8.2)
	model("wooden_crate_01", x1 - 0.4, y, 10.35, 0.0, 0.6)
	model("wine_bottles_01", x1 - 0.4, y + 0.45, 10.35, 0.0, 0.5)
	var wood := Mats.surface("wood_planks", 1.4, Color(0.38, 0.26, 0.18))
	_box("hwardrobe", wood, Vector3(9.0, y + 1.0, z1 - 0.35), Vector3(1.2, 2.0, 0.6), true)
	model("dining_chair_02", 10.8, y, 7.0, 0.4)
	_bulb(Vector3(11.6, ceil - 0.6, 9.0), 0.6, 6.0)
	var rp := ReflectionProbe.new()
	rp.size = Vector3(x1 - x0, HF, z1 - z0)
	rp.transform = lxf(w * 0.5, y + HF * 0.5, D * 0.5)
	rp.interior = true
	rp.box_projection = true
	rp.ambient_mode = ReflectionProbe.AMBIENT_COLOR
	rp.ambient_color = Color(0.25, 0.2, 0.15)
	rp.ambient_color_energy = 0.3
	rp.update_mode = ReflectionProbe.UPDATE_ONCE
	root.add_child(rp)

## Partition along X at depth z, from xa to xb, with door gaps [[x0, x1], ...].
func _wall_z(z: float, xa: float, xb: float, gaps: Array, y: float, h: float, m: Material) -> void:
	var x := xa
	for g in gaps + [[xb, xb]]:
		var g0: float = g[0]
		if g0 - x > 0.02:
			_box("hpart", m, Vector3((x + g0) * 0.5, y + h * 0.5, z), Vector3(g0 - x, h, 0.12), true)
		if g[1] > g0:
			_box("hpart", m, Vector3((g0 + float(g[1])) * 0.5, y + 2.15 + (h - 2.15) * 0.5, z), Vector3(float(g[1]) - g0, h - 2.15, 0.12))
		x = g[1]

func _wall_x(x: float, za: float, zb: float, gaps: Array, y: float, h: float, m: Material) -> void:
	var z := za
	for g in gaps + [[zb, zb]]:
		var g0: float = g[0]
		if g0 - z > 0.02:
			_box("hpart", m, Vector3(x, y + h * 0.5, (z + g0) * 0.5), Vector3(0.12, h, g0 - z), true)
		if g[1] > g0:
			_box("hpart", m, Vector3(x, y + 2.15 + (h - 2.15) * 0.5, (g0 + float(g[1])) * 0.5), Vector3(0.12, h - 2.15, float(g[1]) - g0))
		z = g[1]

# ------------------------------------------------------------------------------------------------ roll-up door
func _roll_door() -> void:
	door_pivot = Node3D.new()
	door_pivot.transform = lxf(_door_x, _door_h, 0.22)
	root.add_child(door_pivot)
	var shutter := Mats.surface("painted_metal_shutter", 1.2, Color(0.5, 0.52, 0.5), 1.0, false)
	var db := MeshBatch.new()
	db.box("shutter", shutter, Transform3D.IDENTITY, Vector3(0, -_door_h * 0.5, 0), Vector3(_door_w, _door_h, 0.05))
	db.box("shutter", Mats.plain(Color(0.2, 0.2, 0.2), 0.5, 0.7, "hsteel"), Transform3D.IDENTITY, Vector3(0, -_door_h + 0.05, -0.03), Vector3(_door_w, 0.1, 0.05))
	db.commit(door_pivot, "rolldoor")
	var drum := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.22
	cm.bottom_radius = 0.22
	cm.height = _door_w + 0.1
	drum.mesh = cm
	drum.material_override = Mats.plain(Color(0.25, 0.25, 0.24), 0.5, 0.7, "hdrum")
	drum.transform = lxf(_door_x, _door_h + 0.2, 0.45) * Transform3D(Basis(Vector3.BACK, PI * 0.5), Vector3.ZERO)
	root.add_child(drum)
	var dbody := StaticBody3D.new()
	root.add_child(dbody)
	door_col = CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(_door_w, _door_h, 0.12)
	door_col.shape = bs
	door_col.transform = lxf(_door_x, _door_h * 0.5, 0.22)
	dbody.add_child(door_col)
	door_center = lp(_door_x, 0.0, 0.22)

# ------------------------------------------------------------------------------------------------ queries
func local(p: Vector3) -> Vector3:
	return inv * p

func inside(p: Vector3) -> bool:
	var l := local(p)
	return l.x > 0.3 and l.x < w - 0.3 and l.z > 0.5 and l.z < D - 0.3 and l.y < H0 + HF + 0.3 and l.y > -1.0

## Out of the police's sight: inside with the door (nearly) down.
func hides(p: Vector3) -> bool:
	return inside(p) and door_open < 0.35

func near_bed(p: Vector3) -> bool:
	return p.distance_to(bed_point) < 1.6

func update(dt: float, player_pos: Vector3) -> void:
	var l := local(player_pos)
	# opens for Renzo coming up to it from outside (on foot or driving) or walking/driving out from inside
	var near := absf(l.x - _door_x) < 5.0 and l.z > -9.0 and l.z < 4.5 and l.y < 3.0
	door_open = move_toward(door_open, 1.0 if near else 0.0, dt * (0.9 if near else 0.6))
	var e := door_open * door_open * (3.0 - 2.0 * door_open)
	door_pivot.scale = Vector3(1.0, maxf(0.04, 1.0 - e), 1.0)
	door_col.disabled = door_open > 0.8

# ------------------------------------------------------------------------------------------------ stored cars
func bay_free(i: int) -> bool:
	for e in stored:
		if int(e.get("bay", -1)) == i:
			return false
	return true

func entry_for(c: Car) -> Dictionary:
	for e in stored:
		if e.get("car") == c:
			return e
	return {}

## Called when Renzo gets out of a car. Returns a message for the HUD or "".
func on_exit_car(c: Car) -> String:
	if c.has_meta("reserved"):
		return ""          # Oath Keeper Pack sedan: has its own spot, never takes a bay (scripts/oath_pack.gd)
	var e := entry_for(c)
	if inside(c.global_position):
		if e.is_empty():
			if stored.size() >= MAX_CARS:
				return "The garage holds three cars. Take one out to keep this one."
			var bay := 0
			for i in MAX_CARS:
				if bay_free(i):
					bay = i
					break
			e = {"car": c, "bay": bay}
			stored.append(e)
			c.set_meta("owned", true)
			_fill(e)
			return "Car stored in the hideout (%d/%d)." % [stored.size(), MAX_CARS]
		_fill(e)
		return ""
	if not e.is_empty():
		stored.erase(e)
		return "Car taken out of the hideout (%d/%d stored)." % [stored.size(), MAX_CARS]
	return ""

func _fill(e: Dictionary) -> void:
	var c: Car = e["car"]
	e["model"] = c.model_name
	e["paint"] = [c.paint.r, c.paint.g, c.paint.b]
	e["repaint"] = c.repaint
	e["pos"] = SaveGame.vec3_to(c.global_position)
	e["yaw"] = c.global_rotation.y

func serialize() -> Array:
	var out: Array = []
	for e in stored:
		if is_instance_valid(e.get("car")):
			_fill(e)
		var d: Dictionary = (e as Dictionary).duplicate()
		d.erase("car")
		out.append(d)
	return out

## Respawn the saved cars where they were parked. Returns the Car nodes so the World can track them.
func restore(list: Array) -> Array:
	var made: Array = []
	for d in list:
		if stored.size() >= MAX_CARS:
			break
		var c := Car.new()
		c.model_name = String(d.get("model", "1950s-sedan"))
		var p: Array = d.get("paint", [1, 1, 1])
		c.paint = Color(p[0], p[1], p[2])
		c.repaint = bool(d.get("repaint", false))
		c.set_meta("owned", true)
		world.add_child(c)
		var pos := SaveGame.to_vec3(d.get("pos", [])) if d.has("pos") else bay_world(int(d.get("bay", 0))).origin
		c.global_transform = Transform3D(Basis(Vector3.UP, float(d.get("yaw", bay_world(0).basis.get_euler().y))), pos + Vector3(0, 0.05, 0))
		var e: Dictionary = d.duplicate()
		e["car"] = c
		stored.append(e)
		made.append(c)
	return made
