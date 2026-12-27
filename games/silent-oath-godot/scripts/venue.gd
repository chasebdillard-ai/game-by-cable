class_name Venue
extends RefCounted
## G4 walk-in interiors for the mission venues (no loading, same approach as Trattoria):
##  - "club": Club Corallo, Fausto's social club on Via del Porto (card tables, banquettes, bar, a back
##    wall where the shooting-gallery boards go up)
##  - "jazz": The Alabaster Room, Teddy Silk's jazz bar (bandstand, upright piano, cocktail tables, bar)
##  - "gym":  Salerno's Boxing Club in the quay shed (raised ring with ropes, heavy bags, benches)
## Club/jazz rooms sit in the facade frame of their building (+Z into the room, door at z = 0.2) and get a
## hinged glass door that swings open as Renzo walks up. The gym is the open shed door.

const FLOOR_Y := 0.16
const CEIL_Y := 4.3

var world: Node3D
var kind := ""
var vname := ""
var xf: Transform3D
var w := 12.0
var D := 12.0
var root: Node3D
var batch := MeshBatch.new()
var body: StaticBody3D
var door_hinge: Node3D
var door_col: CollisionShape3D
var door_center := Vector3.ZERO
var door_open := 0.0
var lights: Array = []
var npcs: Array = []
var spots := {}          # named world points for missions: "stage", "range", "ring", "bar", "center"
var _floor_y := FLOOR_Y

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

func _lamp(p: Vector3, col: Color, energy: float, rng_m: float, shadow := false) -> OmniLight3D:
	var l := OmniLight3D.new()
	l.light_color = col
	l.light_energy = energy
	l.omni_range = rng_m
	l.omni_attenuation = 1.3
	l.light_size = 0.08
	l.shadow_enabled = shadow
	l.position = lp(p.x, p.y, p.z)
	root.add_child(l)
	lights.append(l)
	return l

func _probe(x0: float, x1: float, z0: float, z1: float, y0: float, y1: float, amb: Color) -> void:
	var rp := ReflectionProbe.new()
	rp.size = Vector3(x1 - x0, y1 - y0, z1 - z0)
	rp.transform = lxf((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5)
	rp.interior = true
	rp.box_projection = true
	rp.ambient_mode = ReflectionProbe.AMBIENT_COLOR
	rp.ambient_color = amb
	rp.ambient_color_energy = 0.3
	rp.update_mode = ReflectionProbe.UPDATE_ONCE
	root.add_child(rp)

## A person standing in the room (bartender, piano player, trainer): idle loop, no IK.
func _extra(avatar: String, x: float, z: float, yaw: float, mood := "Idle") -> void:
	var p := Person.new()
	p.use_rig = false
	root.add_child(p)
	p.setup(avatar)
	p.global_transform = lxf(x, _floor_y, z, yaw)
	p.mood = mood
	npcs.append(p)

func build(p_world: Node3D, info: Dictionary) -> void:
	world = p_world
	kind = info["kind"]
	vname = info.get("name", kind)
	root = Node3D.new()
	root.name = "Venue_" + kind
	world.add_child(root)
	body = StaticBody3D.new()
	root.add_child(body)
	if kind == "gym":
		_build_gym(info)
	else:
		xf = info["xf"]
		w = info["w"]
		D = info["D"]
		_shell(info)
		if kind == "club":
			_build_club()
		elif kind == "home":
			_build_home()
		else:
			_build_jazz()
		_door(info)
	batch.commit(root, "venue_" + kind)

# ----------------------------------------------------------------------------------------- room shell
func _shell(info: Dictionary) -> void:
	var x0 := 0.45
	var x1 := w - 0.45
	var z0 := 0.3
	var z1 := D - 0.4
	var floor_m: Material
	var wall_m: Material
	var wains: Material
	var ceil_m := Mats.surface("plastered_wall_04", 2.2, Color(0.75, 0.68, 0.6))
	if kind == "home":
		floor_m = Mats.surface("old_wood_floor", 1.6, Color(0.78, 0.6, 0.42), 0.7)
		var wp := StandardMaterial3D.new()
		wp.albedo_texture = FilmLook.wallpaper("atomic")
		wp.roughness = 0.85
		wp.uv1_triplanar = true
		wp.uv1_world_triplanar = true
		wp.uv1_scale = Vector3.ONE * 1.4
		wall_m = wp
		wains = Mats.surface("wood_planks", 1.2, Color(0.55, 0.32, 0.18), 0.6)
	elif kind == "club":
		floor_m = Mats.surface("old_wood_floor", 2.0, Color(0.7, 0.55, 0.42), 0.8)
		wall_m = Mats.surface("plastered_wall_04", 2.2, Color(0.55, 0.2, 0.16))
		wains = Mats.surface("wood_planks", 1.4, Color(0.36, 0.22, 0.14), 0.8)
	else:
		floor_m = Mats.surface("terracotta_floor_tiles", 1.2, Color(0.25, 0.24, 0.24), 0.6)
		wall_m = Mats.surface("plastered_wall_04", 2.2, Color(0.82, 0.8, 0.74))
		wains = Mats.surface("wood_planks", 1.4, Color(0.12, 0.1, 0.09), 0.7)
	_box("vfloor", floor_m, Vector3(w * 0.5, FLOOR_Y - 0.08, (z0 + z1) * 0.5), Vector3(x1 - x0, 0.16, z1 - z0 + 0.3), true)
	_box("vceil", ceil_m, Vector3(w * 0.5, CEIL_Y + 0.05, (z0 + z1) * 0.5), Vector3(x1 - x0, 0.1, z1 - z0 + 0.3))
	var walls := [
		[Vector3(x0 - 0.15, 0, (z0 + z1) * 0.5), Vector3(0.3, 0, z1 - z0), Vector3(1, 0, 0)],
		[Vector3(x1 + 0.15, 0, (z0 + z1) * 0.5), Vector3(0.3, 0, z1 - z0), Vector3(-1, 0, 0)],
		[Vector3(w * 0.5, 0, z1 + 0.15), Vector3(x1 - x0 + 0.6, 0, 0.3), Vector3(0, 0, -1)],
	]
	for wl in walls:
		var c: Vector3 = wl[0]
		var s: Vector3 = wl[1]
		var n: Vector3 = wl[2]
		_box("vwall", wall_m, Vector3(c.x, (FLOOR_Y + CEIL_Y) * 0.5, c.z), Vector3(s.x, CEIL_Y - FLOOR_Y, s.z))
		_col(Vector3(c.x, 2.2, c.z), Vector3(s.x, 4.4, s.z))
		var ws := Vector3(maxf(s.x, 0.03) if n.x == 0 else 0.03, 1.2, maxf(s.z, 0.03) if n.z == 0 else 0.03)
		_box("vwains", wains, Vector3(c.x, FLOOR_Y + 0.6, c.z) + n * 0.165, ws)
	_box("vwall", wall_m, Vector3(w * 0.5, 3.85, 0.4), Vector3(x1 - x0, 0.9, 0.12))
	spots["center"] = lp(w * 0.5, FLOOR_Y, D * 0.5)
	spots["inside_door"] = lp(info["door_x"], FLOOR_Y, 1.6)
	_probe(x0, x1, z0, z1, FLOOR_Y, CEIL_Y, Color(0.3, 0.18, 0.12) if kind == "club" else Color(0.16, 0.16, 0.2))

func _door(info: Dictionary) -> void:
	var dw: float = info["door_w"]
	var dx: float = info["door_x"]
	door_hinge = Node3D.new()
	door_hinge.transform = lxf(dx - dw * 0.5, FLOOR_Y, 0.24)
	root.add_child(door_hinge)
	var paint := Mats.painted(Color(0.3, 0.06, 0.05) if kind == "club" else Color(0.06, 0.06, 0.07))
	var db := MeshBatch.new()
	var I2 := Transform3D.IDENTITY
	db.box("d", paint, I2, Vector3(dw * 0.5, 0.4, 0), Vector3(dw - 0.04, 0.8, 0.055))
	db.box("d", paint, I2, Vector3(dw * 0.5, 2.38, 0), Vector3(dw - 0.04, 0.14, 0.055))
	for s in [0.06, dw - 0.06]:
		db.box("d", paint, I2, Vector3(s, 1.6, 0), Vector3(0.1, 1.45, 0.055))
	db.quad("glass", Mats.glass(), I2, Vector3(dw * 0.5, 1.6, 0.0), Vector3(-(dw - 0.2) * 0.5, 0, 0), Vector3(0, 0.72, 0))
	db.box("brass", Mats.plain(Color(0.78, 0.6, 0.32), 0.25, 1.0, "brass"), I2, Vector3(dw - 0.15, 1.05, -0.05), Vector3(0.03, 0.18, 0.04))
	db.commit(door_hinge, "door")
	var dbody := AnimatableBody3D.new()
	door_hinge.add_child(dbody)
	door_col = CollisionShape3D.new()
	var dbs := BoxShape3D.new()
	dbs.size = Vector3(dw - 0.04, 2.45, 0.06)
	door_col.shape = dbs
	door_col.position = Vector3(dw * 0.5, 1.22, 0)
	dbody.add_child(door_col)
	door_center = lp(dx, FLOOR_Y, 0.2)

# ----------------------------------------------------------------------------------------- Pensione Lucia
## V1 mid-century home (walk-in): living room at the front (green sofa, lounge chair, teak sideboard with
## a console TV and radio, patterned rug, sputnik light), wood-panelled dining corner with a round table
## under a pendant globe, and a 1950s Italian kitchen (pale blue cabinets, patterned cement tiles,
## blue checked tablecloth). Mint (CC0) / Poly Haven (CC0) furniture; the rest original.
func _build_home() -> void:
	var y := FLOOR_Y
	var x0 := 0.45
	var x1 := w - 0.45
	var z1 := D - 0.4
	var zm := D * 0.48
	# living room
	_box("vrug", _rug_mat(), Vector3(w * 0.5, y + 0.006, 3.4), Vector3(3.4, 0.012, 2.4))
	world.call("place_model", "mid-century-sofa-green", lxf(w * 0.5, y, zm - 0.55, PI), 1.0)
	_col(lp(w * 0.5, y + 0.4, zm - 0.55), Vector3(1.6, 0.8, 0.8))
	world.call("place_model", "mid-century-lounge-chair", lxf(x1 - 1.1, y, 2.6, -PI * 0.6), 1.0)
	world.call("place_model", "vintage-wooden-sideboard", lxf(x0 + 0.35, y, 3.2, PI * 0.5), 1.0)
	_col(lp(x0 + 0.35, y + 0.42, 3.2), Vector3(0.6, 0.85, 1.4))
	world.call("place_model", "vintage-crt-television", lxf(x0 + 0.35, y + 0.86, 3.0, PI * 0.5), 1.0)
	world.call("place_model", "vintage-wooden-radio", lxf(x0 + 0.3, y + 0.86, 3.75, PI * 0.5), 1.0)
	world.call("place_model", "WoodenTable_01", lxf(w * 0.5, y, 3.3, 0.0, 0.7), 1.0)
	world.call("place_model", "potted_plant_02", lxf(x1 - 0.5, y, 0.9), 1.0)
	_sputnik(lp(w * 0.5, CEIL_Y - 0.55, 3.2))
	_lamp(lp(w * 0.5, CEIL_Y - 0.7, 3.2), Color(1.0, 0.84, 0.62), 1.3, 7.0, true)
	# wood-panelled dining corner (left back): round table, four chairs, pendant globe
	var teak := Mats.surface("wood_planks", 1.0, Color(0.5, 0.28, 0.15), 0.6)
	_box("vteak", teak, Vector3(x0 + 0.02, (y + CEIL_Y) * 0.5, (zm + z1) * 0.5), Vector3(0.04, CEIL_Y - y, z1 - zm))
	_box("vteak", teak, Vector3((x0 + w * 0.5) * 0.5, (y + CEIL_Y) * 0.5, z1 - 0.02), Vector3(w * 0.5 - x0, CEIL_Y - y, 0.04))
	var tx := x0 + 2.0
	var tz := zm + 2.6
	world.call("place_model", "round_wooden_table_01", lxf(tx, y, tz, 0.0, 0.95), 1.0)
	_col(lp(tx, y + 0.38, tz), Vector3(1.1, 0.76, 1.1))
	for k in 4:
		var a := k * PI * 0.5 + 0.4
		world.call("place_model", "dining_chair_02", lxf(tx + cos(a) * 0.85, y, tz + sin(a) * 0.85, -a - PI * 0.5), 1.0)
	world.call("place_model", "white-porcelain-dinner-plate", lxf(tx - 0.25, y + 0.77, tz), 1.0)
	world.call("place_model", "glass-of-red-wine", lxf(tx + 0.2, y + 0.77, tz + 0.1), 1.0)
	world.call("place_model", "globe-ceiling-lamp", lxf(tx, CEIL_Y - 0.9, tz), 1.0)
	_lamp(lp(tx, CEIL_Y - 1.0, tz), Color(1.0, 0.86, 0.66), 1.0, 5.5)
	# Italian kitchen (right back): cement tiles, pale blue cabinets with a white top, stove, ice box
	_box("vtiles", _tile_mat(), Vector3((w * 0.5 + x1) * 0.5, y + 0.008, (zm + z1) * 0.5), Vector3(x1 - w * 0.5, 0.012, z1 - zm))
	var blue := Mats.painted(Color(0.6, 0.76, 0.82))
	var top := Mats.plain(Color(0.93, 0.92, 0.88), 0.25, 0.0, "worktop")
	var kx0 := w * 0.5 + 0.6
	_box("vblue", blue, Vector3((kx0 + x1) * 0.5, y + 0.43, z1 - 0.32), Vector3(x1 - kx0, 0.86, 0.6), true)
	_box("vtop", top, Vector3((kx0 + x1) * 0.5, y + 0.89, z1 - 0.32), Vector3(x1 - kx0 + 0.04, 0.04, 0.64))
	_box("vblue", blue, Vector3((kx0 + x1) * 0.5, y + 1.95, z1 - 0.2), Vector3(x1 - kx0, 0.7, 0.36))
	var door_line := kx0 + 0.6
	while door_line < x1 - 0.1:
		_box("vchrome", Mats.plain(Color(0.85, 0.85, 0.87), 0.15, 1.0, "chrome"), Vector3(door_line, y + 0.7, z1 - 0.63), Vector3(0.12, 0.02, 0.02))
		door_line += 0.6
	world.call("place_model", "electric_stove", lxf(x1 - 0.4, y, zm + 1.4, -PI * 0.5), 1.0)
	_col(lp(x1 - 0.4, y + 0.45, zm + 1.4), Vector3(0.7, 0.9, 0.7))
	_box("vfridge", Mats.plain(Color(0.94, 0.94, 0.92), 0.2, 0.0, "fridge"), Vector3(x1 - 0.4, y + 0.85, zm + 0.5), Vector3(0.7, 1.7, 0.7), true)
	var kt := Vector3(w * 0.5 + 1.8, 0, zm + 2.2)
	world.call("place_model", "WoodenTable_01", lxf(kt.x, y, kt.z, 0.0, 0.8), 1.0)
	_box("vcheck", _blue_check(), Vector3(kt.x, y + 0.64, kt.z), Vector3(1.15, 0.01, 0.85))
	world.call("place_model", "crusty-bread-loaf", lxf(kt.x - 0.1, y + 0.65, kt.z), 1.0)
	world.call("place_model", "green-wine-bottle", lxf(kt.x + 0.3, y + 0.65, kt.z - 0.2), 1.0)
	world.call("place_model", "pot_enamel_01", lxf(x1 - 0.42, y + 0.9, zm + 1.3, 0.3), 1.0)
	_lamp(lp(kt.x, CEIL_Y - 0.5, kt.z), Color(0.98, 0.95, 0.88), 0.9, 5.0)
	spots["center"] = lp(w * 0.5, y, 2.4)

func _sputnik(p: Vector3) -> void:
	var brass := Mats.plain(Color(0.8, 0.62, 0.3), 0.25, 1.0, "brass")
	var bulb := StandardMaterial3D.new()
	bulb.albedo_color = Color(1, 0.95, 0.85)
	bulb.emission_enabled = true
	bulb.emission = Color(1.0, 0.85, 0.6)
	bulb.emission_energy_multiplier = 3.0
	var hub := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.08
	sm.height = 0.16
	hub.mesh = sm
	hub.material_override = brass
	hub.position = p
	root.add_child(hub)
	var rng := RandomNumberGenerator.new()
	rng.seed = 33
	for k in 18:
		var d := Vector3(rng.randf_range(-1, 1), rng.randf_range(-0.7, 0.7), rng.randf_range(-1, 1)).normalized()
		var rod := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.006
		cm.bottom_radius = 0.006
		cm.height = 0.42
		rod.mesh = cm
		rod.material_override = brass
		var b := Basis.looking_at(d, Vector3.UP if absf(d.y) < 0.95 else Vector3.RIGHT) * Basis(Vector3.RIGHT, PI * 0.5)
		rod.transform = Transform3D(b, p + d * 0.21)
		root.add_child(rod)
		var bl := MeshInstance3D.new()
		var bs := SphereMesh.new()
		bs.radius = 0.03
		bs.height = 0.06
		bl.mesh = bs
		bl.material_override = bulb
		bl.position = p + d * 0.44
		root.add_child(bl)
	var cord := MeshInstance3D.new()
	var cc := CylinderMesh.new()
	cc.top_radius = 0.01
	cc.bottom_radius = 0.01
	cc.height = 0.55
	cord.mesh = cc
	cord.material_override = brass
	cord.position = p + Vector3(0, 0.3, 0)
	root.add_child(cord)

func _gen_tex(key: String, N: int, f: Callable) -> ImageTexture:
	if Mats._cache.has(key):
		return Mats._cache[key]
	var img := Image.create(N, N, true, Image.FORMAT_RGB8)
	for yy in N:
		for xx in N:
			img.set_pixel(xx, yy, f.call(xx, yy))
	img.generate_mipmaps()
	var t := ImageTexture.create_from_image(img)
	Mats._cache[key] = t
	return t

func _tile_mat() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = _gen_tex("cementtile", 128, func(x: int, yv: int) -> Color:
		var u := float(x % 64) - 31.5
		var v := float(yv % 64) - 31.5
		var r := sqrt(u * u + v * v)
		if r > 14.0 and r < 20.0:
			return Color(0.18, 0.32, 0.42)
		if absf(u) + absf(v) < 9.0:
			return Color(0.75, 0.35, 0.2)
		if absf(u) > 30.0 or absf(v) > 30.0:
			return Color(0.55, 0.55, 0.52)
		return Color(0.9, 0.88, 0.82))
	m.roughness = 0.35
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * 2.5
	return m

func _blue_check() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = _gen_tex("bluecheck", 64, func(x: int, yv: int) -> Color:
		var a := (x / 8) % 2 == 0
		var b := (yv / 8) % 2 == 0
		if a and b:
			return Color(0.2, 0.32, 0.6)
		if a or b:
			return Color(0.58, 0.66, 0.84)
		return Color(0.95, 0.95, 0.93))
	m.roughness = 0.9
	m.uv1_scale = Vector3(3, 3, 1)
	return m

func _rug_mat() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = _gen_tex("mcrug", 128, func(x: int, yv: int) -> Color:
		var u := float(x) / 128.0
		var v := float(yv) / 128.0
		if u < 0.06 or u > 0.94 or v < 0.06 or v > 0.94:
			return Color(0.25, 0.3, 0.22)
		var t := fposmod(u * 3.0 + v * 2.0, 1.0)
		if t < 0.18:
			return Color(0.78, 0.35, 0.22)
		if absf(u - 0.5) + absf(v - 0.5) < 0.12:
			return Color(0.85, 0.75, 0.45)
		return Color(0.55, 0.5, 0.4))
	m.roughness = 0.95
	return m

# ----------------------------------------------------------------------------------------- Club Corallo
func _build_club() -> void:
	var z1 := D - 0.4
	var red := Mats.plain(Color(0.42, 0.06, 0.05), 0.75, 0.0, "banquette")
	var wood := Mats.surface("wood_planks", 1.4, Color(0.4, 0.25, 0.15), 0.8)
	var marble := Mats.plain(Color(0.86, 0.84, 0.8), 0.14, 0.0, "marble")
	var felt := Mats.plain(Color(0.08, 0.3, 0.14), 0.95, 0.0, "cardfelt")
	# bar along the left wall, back bar shelves with bottles
	_box("vwood", wood, Vector3(1.6, FLOOR_Y + 0.52, D * 0.55), Vector3(0.62, 1.04, D * 0.5), true)
	_box("marble", marble, Vector3(1.55, FLOOR_Y + 1.07, D * 0.55), Vector3(0.8, 0.05, D * 0.5 + 0.2))
	for k in 3:
		world.call("place_model", "wooden_display_shelves_01", lxf(0.7, FLOOR_Y, D * 0.38 + k * 1.2, PI), 1.0)
		world.call("place_model", "wine_bottles_01", lxf(0.75, FLOOR_Y + 1.02, D * 0.38 + k * 1.2, PI * 0.5), 1.0)
	world.call("place_model", "CashRegister_01", lxf(1.55, FLOOR_Y + 1.1, D * 0.68, PI * 0.5, 0.8), 1.0)
	for k in 3:
		world.call("place_model", "bar_chair_round_01", lxf(2.45, FLOOR_Y, D * 0.42 + k * 1.1, randf() * TAU), 1.0)
	# card tables (green felt) with chairs
	for t in [Vector3(w * 0.55, 0, 3.2), Vector3(w * 0.8, 0, 3.4), Vector3(w * 0.62, 0, 6.2)]:
		world.call("place_model", "round_wooden_table_01", lxf(t.x, FLOOR_Y, t.z), 1.0)
		var disc := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.5
		cm.bottom_radius = 0.5
		cm.height = 0.012
		disc.mesh = cm
		disc.material_override = felt
		disc.transform = lxf(t.x, FLOOR_Y + 0.775, t.z)
		root.add_child(disc)
		for c in 4:
			var a := TAU * c / 4.0 + 0.3
			world.call("place_model", "dining_chair_02", lxf(t.x + sin(a) * 0.85, FLOOR_Y, t.z + cos(a) * 0.85, a + PI), 1.0)
	# red banquette along the right wall
	_box("banquette", red, Vector3(w - 1.0, FLOOR_Y + 0.25, D * 0.45), Vector3(0.6, 0.5, D * 0.5), true)
	_box("banquette", red, Vector3(w - 0.75, FLOOR_Y + 0.75, D * 0.45), Vector3(0.18, 0.6, D * 0.5))
	# the back wall: Fausto's range — a sand-bag ledge and a lamp over it
	var sack := Mats.plain(Color(0.55, 0.47, 0.34), 0.95, 0.0, "sandbag")
	_box("sandbag", sack, Vector3(w * 0.55, FLOOR_Y + 0.4, z1 - 0.6), Vector3(w * 0.6, 0.8, 0.8), true)
	spots["range"] = lp(w * 0.55, FLOOR_Y, z1 - 1.3)
	spots["range_dir"] = (xf.basis * Vector3(1, 0, 0)).normalized()
	spots["shooter"] = lp(w * 0.55, FLOOR_Y, 2.2)
	spots["fausto"] = lp(w * 0.8, FLOOR_Y, 4.6)
	# pictures (the old country), a wall clock, ceiling fans, lamps
	for k in 3:
		world.call("place_model", "fancy_picture_frame_01", lxf(w - 0.47, 2.3, 2.4 + k * 2.6, -PI * 0.5), 1.0)
	world.call("place_model", "wall_clock", lxf(w * 0.5, 3.3, z1 - 0.02, PI), 1.0)
	world.call("place_model", "ceiling_fan", lxf(w * 0.6, CEIL_Y - 0.02, 4.5), 1.0)
	for t in [Vector3(w * 0.55, 0, 3.2), Vector3(w * 0.8, 0, 3.4), Vector3(w * 0.62, 0, 6.2), Vector3(w * 0.55, 0, z1 - 1.5)]:
		world.call("place_model", "hanging_industrial_lamp", lxf(t.x, CEIL_Y - 0.02, t.z), 1.0)
		_lamp(Vector3(t.x, CEIL_Y - 1.3, t.z), Color(1.0, 0.68, 0.4), 1.3, 6.0, lights.size() < 1)
	_extra("Business_Male_02", 1.0, D * 0.6, PI * 0.5)
	_extra("Male_Adult_02", 2.6, D * 0.5, -PI * 0.5, "Talk")

# ----------------------------------------------------------------------------------------- The Alabaster Room
func _build_jazz() -> void:
	var z1 := D - 0.4
	var black := Mats.plain(Color(0.04, 0.04, 0.045), 0.25, 0.0, "lacquer")
	var white := Mats.plain(Color(0.9, 0.88, 0.84), 0.3, 0.0, "ivory")
	var stage := Mats.surface("old_wood_floor", 2.0, Color(0.5, 0.36, 0.26), 0.7)
	var marble := Mats.plain(Color(0.92, 0.9, 0.86), 0.12, 0.0, "marble")
	var chrome := Mats.plain(Color(0.8, 0.8, 0.82), 0.15, 1.0, "chrome")
	# bandstand across the back (one step up), upright piano, microphone stand, a bass drum
	_box("vstage", stage, Vector3(w * 0.5, FLOOR_Y + 0.15, z1 - 1.6), Vector3(w - 1.4, 0.3, 3.0), true)
	_box("lacquer", black, Vector3(w * 0.3, FLOOR_Y + 0.3 + 0.65, z1 - 0.55), Vector3(1.5, 1.3, 0.6), true)
	_box("ivory", white, Vector3(w * 0.3, FLOOR_Y + 0.3 + 0.75, z1 - 0.9), Vector3(1.3, 0.04, 0.2))
	_box("chrome", chrome, Vector3(w * 0.55, FLOOR_Y + 0.3 + 0.75, z1 - 2.2), Vector3(0.025, 1.5, 0.025))
	_box("chrome", chrome, Vector3(w * 0.55, FLOOR_Y + 0.3 + 1.52, z1 - 2.2), Vector3(0.07, 0.1, 0.07))
	var drum := MeshInstance3D.new()
	var dm := CylinderMesh.new()
	dm.top_radius = 0.32
	dm.bottom_radius = 0.32
	dm.height = 0.3
	drum.mesh = dm
	drum.material_override = white
	drum.transform = lxf(w * 0.72, FLOOR_Y + 0.3 + 0.34, z1 - 1.0) * Transform3D(Basis(Vector3.RIGHT, PI * 0.5), Vector3.ZERO)
	root.add_child(drum)
	spots["stage"] = lp(w * 0.5, FLOOR_Y + 0.3, z1 - 1.6)
	# bar along the right wall, black with a marble top and chrome rail
	_box("lacquer", black, Vector3(w - 1.6, FLOOR_Y + 0.52, 4.2), Vector3(0.62, 1.04, 5.0), true)
	_box("marble", marble, Vector3(w - 1.55, FLOOR_Y + 1.07, 4.2), Vector3(0.8, 0.05, 5.2))
	_box("chrome", chrome, Vector3(w - 1.98, FLOOR_Y + 0.2, 4.2), Vector3(0.04, 0.04, 5.0))
	for k in 2:
		world.call("place_model", "wooden_display_shelves_01", lxf(w - 0.7, FLOOR_Y, 3.2 + k * 1.3, 0.0), 1.0)
		world.call("place_model", "wine_bottles_01", lxf(w - 0.75, FLOOR_Y + 1.02, 3.2 + k * 1.3, -PI * 0.5), 1.0)
	for k in 4:
		world.call("place_model", "bar_chair_round_01", lxf(w - 2.5, FLOOR_Y, 2.4 + k * 1.15, randf() * TAU), 1.0)
	spots["bar"] = lp(w - 2.6, FLOOR_Y, 4.2)
	# cocktail tables with little lamps, the floor in front of the band left open
	for t in [Vector3(2.0, 0, 2.6), Vector3(2.2, 0, 5.2), Vector3(4.6, 0, 2.2), Vector3(w * 0.5 + 1.2, 0, 2.4)]:
		world.call("place_model", "round_wooden_table_01", lxf(t.x, FLOOR_Y, t.z, 0.0, 0.8), 1.0)
		for c in 2:
			var a := PI * c + 0.6
			world.call("place_model", "dining_chair_02", lxf(t.x + sin(a) * 0.7, FLOOR_Y, t.z + cos(a) * 0.7, a + PI), 1.0)
		_lamp(Vector3(t.x, FLOOR_Y + 1.15, t.z), Color(1.0, 0.62, 0.36), 0.16, 2.0)
	# a long mirror over the bar, framed photographs of the band on the left wall
	var mirror := Mats.plain(Color(0.7, 0.72, 0.75), 0.02, 1.0, "mirror")
	_box("mirror", mirror, Vector3(w - 0.47, 2.4, 4.2), Vector3(0.02, 1.0, 4.0))
	for k in 4:
		world.call("place_model", "fancy_picture_frame_01", lxf(0.47, 2.3, 1.8 + k * 2.2, PI * 0.5), 1.0)
	# light: low warm house lights, a cool spot on the bandstand
	_lamp(Vector3(w * 0.3, CEIL_Y - 0.4, 3.5), Color(1.0, 0.7, 0.45), 0.9, 7.0, true)
	_lamp(Vector3(w - 1.8, CEIL_Y - 0.4, 4.2), Color(1.0, 0.72, 0.5), 0.8, 5.0)
	var spot := SpotLight3D.new()
	spot.light_color = Color(0.7, 0.8, 1.0)
	spot.light_energy = 3.0
	spot.spot_range = 8.0
	spot.spot_angle = 28.0
	spot.shadow_enabled = false
	spot.transform = Transform3D(Basis.looking_at(lp(w * 0.5, FLOOR_Y + 1.0, z1 - 1.6) - lp(w * 0.5, CEIL_Y - 0.2, 3.0), Vector3.UP), lp(w * 0.5, CEIL_Y - 0.2, 3.0))
	root.add_child(spot)
	lights.append(spot)
	_floor_y = FLOOR_Y + 0.3
	_extra("Business_Male_01", w * 0.3, z1 - 1.4, PI)
	_floor_y = FLOOR_Y
	_extra("Business_Male_02", w - 0.95, 4.6, -PI * 0.5)

# ----------------------------------------------------------------------------------------- Salerno's Boxing Club
func _build_gym(info: Dictionary) -> void:
	var c: Vector3 = info["c"]
	var sw: float = info["w"]
	var sd: float = info["d"]
	var h: float = info["h"]
	xf = Transform3D(Basis.IDENTITY, c - Vector3(sw * 0.5, 0, sd * 0.5))   # local origin: front-left corner, +Z inward
	w = sw
	D = sd
	var fy := 0.02
	var planks := Mats.surface("weathered_planks", 2.0, Color(0.7, 0.62, 0.52), 0.9)
	var canvas := Mats.plain(Color(0.82, 0.78, 0.68), 0.9, 0.0, "canvas")
	var apron := Mats.plain(Color(0.4, 0.08, 0.07), 0.8, 0.0, "ringapron")
	var post := Mats.plain(Color(0.6, 0.6, 0.62), 0.35, 0.9, "ringpost")
	var rope := Mats.plain(Color(0.75, 0.1, 0.08), 0.6, 0.0, "rope")
	var leather := Mats.plain(Color(0.35, 0.16, 0.08), 0.55, 0.0, "leather")
	var iron := Mats.surface("corrugated_iron", 2.0, Color(0.6, 0.58, 0.55))
	# inside faces of the shed + a plank floor
	_box("gplanks", planks, Vector3(w * 0.5, fy + 0.05, D * 0.5), Vector3(w - 0.4, 0.1, D - 0.4), true)
	_box("giron", iron, Vector3(w * 0.5, h * 0.5, D - 0.15), Vector3(w - 0.3, h, 0.05))
	for s in [0.15, w - 0.15]:
		_box("giron", iron, Vector3(s, h * 0.5, D * 0.5), Vector3(0.05, h, D - 0.3))
	_box("giron", iron, Vector3(w * 0.5, h + 0.1, D * 0.5), Vector3(w, 0.06, D))
	# the ring: 5.6 m square, 0.3 m deck (one step up), four posts, three ropes
	var rc := Vector3(w * 0.5, 0, D * 0.5 + 0.6)
	var half := 2.8
	var deck := fy + 0.1 + 0.3
	_box("ringapron", apron, Vector3(rc.x, fy + 0.1 + 0.15, rc.z), Vector3(half * 2.0 + 0.3, 0.3, half * 2.0 + 0.3), true)
	_box("canvas", canvas, Vector3(rc.x, deck + 0.01, rc.z), Vector3(half * 2.0 + 0.32, 0.02, half * 2.0 + 0.32))
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_box("ringpost", post, Vector3(rc.x + sx * half, deck + 0.7, rc.z + sz * half), Vector3(0.1, 1.4, 0.1), true)
	for k in 3:
		var y := deck + 0.45 + k * 0.38
		for sx in [-1.0, 1.0]:
			_box("rope", rope, Vector3(rc.x + sx * half, y, rc.z), Vector3(0.035, 0.035, half * 2.0))
		_box("rope", rope, Vector3(rc.x, y, rc.z + half), Vector3(half * 2.0, 0.035, 0.035))
		# the front ropes stay up at the corners only (Renzo ducks in through the middle)
		for sx in [-1.0, 1.0]:
			_box("rope", rope, Vector3(rc.x + sx * half * 0.75, y, rc.z - half), Vector3(half * 0.5, 0.035, 0.035))
	spots["ring"] = lp(rc.x, deck, rc.z)
	spots["corner"] = lp(rc.x - half + 0.6, deck, rc.z - half + 0.6)
	# heavy bags on chains, a speed bag, benches, buckets
	for k in 3:
		var bx := 1.6 + k * 1.6
		var bag := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.2
		cm.bottom_radius = 0.2
		cm.height = 1.1
		bag.mesh = cm
		bag.material_override = leather
		bag.transform = lxf(bx, fy + 1.25, D - 1.4)
		root.add_child(bag)
		_box("ringpost", post, Vector3(bx, (fy + 1.8 + h) * 0.5, D - 1.4), Vector3(0.02, h - fy - 1.8, 0.02))
		_col(Vector3(bx, fy + 1.25, D - 1.4), Vector3(0.4, 1.1, 0.4))
	world.call("place_model", "painted_wooden_bench", lxf(w - 2.0, fy + 0.1, D - 1.0, PI), 1.0)
	world.call("place_model", "painted_wooden_bench", lxf(w - 1.0, fy + 0.1, 2.5, -PI * 0.5), 1.0)
	world.call("place_model", "metal_trash_can", lxf(rc.x - half - 0.5, fy + 0.1, rc.z - half, 0.0, 0.7), 1.0)
	world.call("place_model", "wall_clock", lxf(w * 0.5, 4.2, D - 0.2, PI), 1.0)
	for k in 2:
		world.call("place_model", "fancy_picture_frame_01", lxf(0.2, 2.4, 2.5 + k * 3.0, PI * 0.5), 1.0)
	# lamps over the ring and the bags
	for p in [Vector3(rc.x - 1.4, 0, rc.z), Vector3(rc.x + 1.4, 0, rc.z), Vector3(3.2, 0, D - 1.6)]:
		world.call("place_model", "hanging_industrial_lamp", lxf(p.x, h - 0.2, p.z), 1.0)
		_lamp(Vector3(p.x, h - 1.4, p.z), Color(1.0, 0.82, 0.6), 1.6, 7.0, lights.size() < 1)
	spots["center"] = lp(w * 0.5, fy + 0.1, D * 0.5)
	spots["inside_door"] = lp(w * 0.5, fy + 0.1, 1.5)
	_probe(0.3, w - 0.3, 0.3, D - 0.3, fy, h, Color(0.25, 0.2, 0.15))
	_floor_y = fy + 0.1
	_extra("Male_Adult_14", w - 1.6, 1.8, -PI * 0.6, "Talk")

func update(dt: float, player_pos: Vector3) -> void:
	if door_hinge:
		var near := Vector2(player_pos.x - door_center.x, player_pos.z - door_center.z).length() < 2.4
		door_open = move_toward(door_open, 1.0 if near else 0.0, dt * (2.2 if near else 1.0))
		var ease_v := door_open * door_open * (3.0 - 2.0 * door_open)
		door_hinge.rotation.y = xf.basis.get_euler().y - ease_v * deg_to_rad(95)
		door_col.disabled = door_open > 0.05
	for n in npcs:
		(n as Person).locomote(0.0, (n as Person).rotation.y, dt)
