class_name Trattoria
extends RefCounted
## Trattoria Da Marco — the walk-in interior behind the storefront on Via Lucella.
## Same facade frame as the street builder (local +Z goes into the room, front glass at z ≈ 0.2).
## No loading: the hinged door swings open as Renzo approaches; the room is lit by its own lamps,
## the wood-fired oven and the daylight through the glass (SDFGI bounce + a box reflection probe).

const FLOOR_Y := 0.16
const CEIL_Y := 4.3

var world: Node3D
var xf: Transform3D
var w := 14.0
var D := 12.0
var root: Node3D
var batch := MeshBatch.new()
var body: StaticBody3D
var door_hinge: Node3D
var door_col: CollisionShape3D
var door_center := Vector3.ZERO
var door_open := 0.0
var lamps: Array = []
var oven_light: OmniLight3D
var npcs: Array = []
var seats: Array = []          # diners' chair transforms (world)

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

func build(p_world: Node3D, info: Dictionary) -> void:
	world = p_world
	xf = info["xf"]
	w = info["w"]
	D = info["D"]
	root = Node3D.new()
	root.name = "TrattoriaDaMarco"
	world.add_child(root)
	body = StaticBody3D.new()
	root.add_child(body)
	var x0 := 0.45
	var x1 := w - 0.45
	var z0 := 0.3
	var z1 := D - 0.4
	var I := Transform3D.IDENTITY
	var floor_m := Mats.surface("terracotta_floor_tiles", 1.6, Color(0.92, 0.85, 0.8), 0.85)
	var plaster := Mats.surface("plastered_wall_04", 2.2, Color(0.95, 0.84, 0.66))
	var wains := Mats.surface("wood_planks", 1.4, Color(0.55, 0.36, 0.24), 0.9)
	var beam := Mats.surface("old_wood_floor", 2.0, Color(0.42, 0.3, 0.22))
	var trim := Mats.painted(Color(0.24, 0.13, 0.08))
	var brick := Mats.surface("brick_wall_001", 1.6, Color(0.85, 0.7, 0.6))
	# floor, ceiling, walls
	batch.box("floor", floor_m, xf, Vector3(w * 0.5, FLOOR_Y - 0.08, (z0 + z1) * 0.5), Vector3(x1 - x0, 0.16, z1 - z0 + 0.3))
	_col(Vector3(w * 0.5, FLOOR_Y - 0.08, (z0 + z1) * 0.5), Vector3(x1 - x0, 0.16, z1 - z0))
	batch.box("ceil", plaster, xf, Vector3(w * 0.5, CEIL_Y + 0.05, (z0 + z1) * 0.5), Vector3(x1 - x0, 0.1, z1 - z0 + 0.3))
	var walls := [
		[Vector3(x0 - 0.15, 0, (z0 + z1) * 0.5), Vector3(0.3, 0, z1 - z0), Vector3(1, 0, 0)],
		[Vector3(x1 + 0.15, 0, (z0 + z1) * 0.5), Vector3(0.3, 0, z1 - z0), Vector3(-1, 0, 0)],
		[Vector3(w * 0.5, 0, z1 + 0.15), Vector3(x1 - x0 + 0.6, 0, 0.3), Vector3(0, 0, -1)],
	]
	for wl in walls:
		var c: Vector3 = wl[0]
		var s: Vector3 = wl[1]
		var n: Vector3 = wl[2]
		batch.box("plaster", plaster, xf, Vector3(c.x, (FLOOR_Y + CEIL_Y) * 0.5, c.z), Vector3(s.x, CEIL_Y - FLOOR_Y, s.z))
		_col(Vector3(c.x, 2.2, c.z), Vector3(s.x, 4.4, s.z))
		# wainscot + chair rail + skirting
		var inset := n * 0.165
		var ws := Vector3(maxf(s.x, 0.03) if n.x == 0 else 0.03, 1.1, maxf(s.z, 0.03) if n.z == 0 else 0.03)
		batch.box("wains", wains, xf, Vector3(c.x, FLOOR_Y + 0.55, c.z) + inset, ws)
		batch.box("trim", trim, xf, Vector3(c.x, FLOOR_Y + 1.12, c.z) + n * 0.18, Vector3(ws.x if n.x == 0 else 0.06, 0.06, ws.z if n.z == 0 else 0.06))
		batch.box("trim", trim, xf, Vector3(c.x, FLOOR_Y + 0.06, c.z) + n * 0.18, Vector3(ws.x if n.x == 0 else 0.05, 0.12, ws.z if n.z == 0 else 0.05))
	# inside face of the front wall below the glass and the soffit above it are the storefront itself
	batch.box("plaster", plaster, xf, Vector3(w * 0.5, 3.85, 0.4), Vector3(x1 - x0, 0.9, 0.12))
	# ceiling beams
	var bz := z0 + 1.0
	while bz < z1:
		batch.box("beam", beam, xf, Vector3(w * 0.5, CEIL_Y - 0.12, bz), Vector3(x1 - x0, 0.24, 0.22))
		bz += 2.1
	# ---- bar counter (right side at the back), marble top, foot rail
	var marble := Mats.plain(Color(0.86, 0.84, 0.8), 0.14, 0.0, "marble")
	var bar_c := Vector3(10.6, 0, 8.2)
	batch.box("wains", wains, xf, Vector3(bar_c.x, FLOOR_Y + 0.52, bar_c.z), Vector3(4.6, 1.04, 0.62))
	batch.box("marble", marble, xf, Vector3(bar_c.x, FLOOR_Y + 1.07, bar_c.z - 0.05), Vector3(4.8, 0.05, 0.8))
	batch.box("brass", Mats.plain(Color(0.78, 0.6, 0.32), 0.25, 1.0, "brass"), xf, Vector3(bar_c.x, FLOOR_Y + 0.2, bar_c.z - 0.42), Vector3(4.5, 0.04, 0.04))
	_col(Vector3(bar_c.x, 0.6, bar_c.z), Vector3(4.6, 1.2, 0.62))
	# back bar shelving with bottles
	for k in 3:
		world.call("place_model", "wooden_display_shelves_01", lxf(9.0 + k * 1.15, FLOOR_Y, z1 - 0.22, PI * 0.5), 1.0)
	for k in 3:
		for shelf in [1.02, 1.42]:
			world.call("place_model", "wine_bottles_01", lxf(8.7 + k * 1.15, FLOOR_Y + shelf, z1 - 0.25, PI, 1.0), 1.0)
	world.call("place_model", "CashRegister_01", lxf(12.2, FLOOR_Y + 1.1, bar_c.z + 0.05, PI, 0.8), 1.0)
	world.call("place_model", "wine_bottles_01", lxf(9.4, FLOOR_Y + 1.1, bar_c.z - 0.1, 0.1, 0.9), 1.0)
	for k in 3:
		world.call("place_model", "bar_chair_round_01", lxf(9.2 + k * 1.1, FLOOR_Y, bar_c.z - 0.85, randf() * TAU), 1.0)
	world.call("place_model", "wall_clock", lxf(10.6, 3.3, z1 - 0.02, PI), 1.0)
	# ---- wood-fired oven in the back-left corner (brick dome, glowing mouth)
	var oc := Vector3(2.0, 0, z1 - 1.35)
	batch.box("plaster", plaster, xf, Vector3(oc.x, FLOOR_Y + 0.5, oc.z), Vector3(2.4, 1.0, 2.2))
	_col(Vector3(oc.x, 0.8, oc.z), Vector3(2.4, 1.6, 2.2))
	var dome := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 1.05
	sm.height = 2.1
	sm.is_hemisphere = true
	dome.mesh = sm
	dome.material_override = brick
	dome.transform = lxf(oc.x, FLOOR_Y + 1.0, oc.z)
	dome.scale = Vector3(1.0, 0.78, 1.0)
	root.add_child(dome)
	var mouth := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(0.62, 0.42)
	mouth.mesh = qm
	var fire := StandardMaterial3D.new()
	fire.albedo_color = Color(0.1, 0.03, 0.0)
	fire.emission_enabled = true
	fire.emission = Color(1.0, 0.42, 0.1)
	fire.emission_energy_multiplier = 3.5
	mouth.material_override = fire
	mouth.transform = lxf(oc.x, FLOOR_Y + 1.24, oc.z - 1.06, PI)
	root.add_child(mouth)
	oven_light = OmniLight3D.new()
	oven_light.light_color = Color(1.0, 0.5, 0.2)
	oven_light.light_energy = 1.6
	oven_light.omni_range = 5.0
	oven_light.shadow_enabled = false
	oven_light.position = lp(oc.x, FLOOR_Y + 1.25, oc.z - 1.4)
	root.add_child(oven_light)
	for k in 2:
		world.call("place_model", "wine_barrel_01", lxf(4.0 + k * 0.85, FLOOR_Y, z1 - 0.55, k * 0.7), 1.0)
	# ---- tables with gingham cloths and chairs
	var cloth := Mats.gingham_red()
	var tables := [Vector3(2.7, 0, 2.5), Vector3(11.3, 0, 2.6), Vector3(3.0, 0, 6.2), Vector3(6.9, 0, 5.6), Vector3(10.6, 0, 5.4)]
	var ti := 0
	for t in tables:
		world.call("place_model", "round_wooden_table_01", lxf(t.x, FLOOR_Y, t.z, 0.3 * ti, 0.75), 1.0)
		var top_y := FLOOR_Y + 1.005 * 0.75
		var cm := CylinderMesh.new()
		cm.top_radius = 0.56
		cm.bottom_radius = 0.6
		cm.height = 0.26
		cm.radial_segments = 40
		cm.cap_bottom = false
		var cmi := MeshInstance3D.new()
		cmi.mesh = cm
		cmi.material_override = cloth
		cmi.transform = lxf(t.x, top_y - 0.12, t.z)
		root.add_child(cmi)
		_col(Vector3(t.x, 0.5, t.z), Vector3(0.9, 1.0, 0.9))
		var n_ch := 3 if ti % 2 == 0 else 2
		for c in n_ch:
			var a := TAU * c / n_ch + ti
			var cp := Vector3(t.x + sin(a) * 0.82, FLOOR_Y, t.z + cos(a) * 0.82)
			world.call("place_model", "dining_chair_02", lxf(cp.x, cp.y, cp.z, a + PI), 1.0)
			if [[0, 0], [0, 1], [2, 0], [3, 1], [4, 0], [4, 1]].has([ti, c]):
				seats.append(lxf(cp.x - sin(a) * 0.06, FLOOR_Y, cp.z - cos(a) * 0.06, a + PI))
		# bottle + glass on each table
		_bottle(Vector3(t.x + 0.12, top_y + 0.01, t.z - 0.05))
		ti += 1
	# ---- lamps over the tables, fan, pictures, chalkboard, plant
	for t in [Vector3(2.9, 0, 4.3), Vector3(6.9, 0, 5.6), Vector3(10.9, 0, 4.0), Vector3(10.6, 0, 8.4)]:
		world.call("place_model", "hanging_industrial_lamp", lxf(t.x, CEIL_Y - 0.02, t.z), 1.0)
		var l := OmniLight3D.new()
		l.light_color = Color(1.0, 0.7, 0.42)
		l.light_energy = 1.4
		l.omni_range = 6.5
		l.omni_attenuation = 1.3
		l.light_size = 0.08
		l.shadow_enabled = lamps.size() < 2
		l.position = lp(t.x, CEIL_Y - 1.28, t.z)
		root.add_child(l)
		lamps.append(l)
	world.call("place_model", "ceiling_fan", lxf(6.9, CEIL_Y - 0.02, 3.2), 1.0)
	for k in 3:
		world.call("place_model", "fancy_picture_frame_01", lxf(x0 + 0.02, 2.2, 2.6 + k * 2.4, PI * 0.5), 1.0)
	for k in 2:
		world.call("place_model", "fancy_picture_frame_01", lxf(x1 - 0.02, 2.3, 3.0 + k * 2.6, -PI * 0.5), 1.0)
		world.call("place_model", "industrial_wall_lamp", lxf(x1 - 0.02, 2.6, 4.3 + k * 2.6, -PI * 0.5), 1.0)
	world.call("place_model", "standing_chalkboard_01", lxf(5.2, FLOOR_Y, 1.1, -0.5), 1.0)
	world.call("place_model", "potted_plant_02", lxf(12.9, FLOOR_Y, 0.9), 1.0)
	world.call("place_model", "potted_plant_02", lxf(1.1, FLOOR_Y, 0.95), 1.0)
	# ---- the door (hinged on its left jamb, swings into the room)
	var dw: float = info["door_w"]
	var dx: float = info["door_x"]
	door_hinge = Node3D.new()
	door_hinge.transform = lxf(dx - dw * 0.5, FLOOR_Y, 0.24)
	root.add_child(door_hinge)
	var red := Mats.painted(Color(0.42, 0.07, 0.06))
	var db := MeshBatch.new()
	var I2 := Transform3D.IDENTITY
	db.box("red", red, I2, Vector3(dw * 0.5, 0.4, 0), Vector3(dw - 0.04, 0.8, 0.055))
	db.box("red", red, I2, Vector3(dw * 0.5, 2.38, 0), Vector3(dw - 0.04, 0.14, 0.055))
	for s in [0.06, dw - 0.06]:
		db.box("red", red, I2, Vector3(s, 1.6, 0), Vector3(0.1, 1.45, 0.055))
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
	# ---- reflection probe for the room
	var rp := ReflectionProbe.new()
	rp.size = Vector3(x1 - x0, CEIL_Y - FLOOR_Y, z1 - z0)
	rp.transform = lxf(w * 0.5, (CEIL_Y + FLOOR_Y) * 0.5, (z0 + z1) * 0.5)
	rp.interior = true
	rp.box_projection = true
	rp.ambient_mode = ReflectionProbe.AMBIENT_COLOR
	rp.ambient_color = Color(0.32, 0.22, 0.14)
	rp.ambient_color_energy = 0.35
	rp.update_mode = ReflectionProbe.UPDATE_ONCE
	root.add_child(rp)
	batch.commit(root, "trattoria")
	# ---- people: the owner behind the bar, a regular leaning on it
	var marco := Person.new()
	marco.use_rig = false
	root.add_child(marco)
	marco.setup("Business_Male_02")
	marco.global_transform = lxf(10.9, FLOOR_Y, 9.05, PI)
	marco.mood = "Idle"
	npcs.append(marco)
	var regular := Person.new()
	regular.use_rig = false
	root.add_child(regular)
	regular.setup("Male_Adult_02")
	regular.global_transform = lxf(9.0, FLOOR_Y, 7.45, 0.25)
	regular.mood = "Talk"
	npcs.append(regular)
	# diners at the tables (seated, eating and talking)
	var who := ["Business_Female_01", "Male_Adult_02", "Female_Adult_04", "Business_Male_02", "Female_Adult_04", "Male_Adult_02"]
	var k := 0
	for sxf in seats:
		var d := Person.new()
		d.use_rig = false
		root.add_child(d)
		d.setup(who[k % who.size()])
		d.sit_at(sxf)
		k += 1

func _bottle(p: Vector3) -> void:
	var g := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.035
	cm.bottom_radius = 0.037
	cm.height = 0.24
	g.mesh = cm
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.06, 0.16, 0.08)
	m.roughness = 0.05
	m.metallic_specular = 0.9
	g.material_override = m
	g.transform = lxf(p.x, p.y + 0.12, p.z)
	root.add_child(g)
	var nk := MeshInstance3D.new()
	var nm := CylinderMesh.new()
	nm.top_radius = 0.012
	nm.bottom_radius = 0.03
	nm.height = 0.1
	nk.mesh = nm
	nk.material_override = m
	nk.transform = lxf(p.x, p.y + 0.29, p.z)
	root.add_child(nk)

func update(dt: float, player_pos: Vector3, time_s: float) -> void:
	var near := Vector2(player_pos.x - door_center.x, player_pos.z - door_center.z).length() < 2.4
	door_open = move_toward(door_open, 1.0 if near else 0.0, dt * (2.2 if near else 1.0))
	var ease_v := door_open * door_open * (3.0 - 2.0 * door_open)
	door_hinge.rotation.y = xf.basis.get_euler().y - ease_v * deg_to_rad(95)
	door_col.disabled = door_open > 0.05
	# fire flicker
	oven_light.light_energy = 1.5 + sin(time_s * 13.0) * 0.12 + sin(time_s * 7.3) * 0.15
	for n in npcs:
		(n as Person).locomote(0.0, (n as Person).rotation.y, dt)
	# diners keep their seated loop (Person.locomote returns early when seated)
