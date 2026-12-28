class_name Car
extends VehicleBody3D
const SkidMarks = preload("res://scripts/skids.gd")
## A 1954 sedan on real suspension (VehicleBody3D raycast wheels). Grab3D CC0 body, separate wheels.
## Speed-sensitive steering, weight transfer from the suspension, lights, a synthesized engine note.

@export var model_name := "1950s-sedan"
var driver: Player = null
var steer_target := 0.0
var lights_on := false
var paint := Color(1, 1, 1)
var repaint := false
var police := false
var health := 100.0
var layout := "car"           # car / bike (scooter) / trike (three-wheeler)
var top_speed := 42.0         # m/s where the engine runs out of pull
var power := 1.0              # engine/brake scale (mass / 1480 kg)
var _vw: Array = []
var _follow: Array = []       # [visible centre wheel, rest transform, index of its hidden physics pair]
var rider: Person = null
## [mass kg, top speed m/s] per model; everything else is a 1950s sedan.
const SPECS := {"scooter": [120.0, 21.0], "motocarro": [420.0, 17.0], "cinquina": [520.0, 26.0], "1950s-roadster": [700.0, 36.0], "1950s-pickup-truck": [1700.0, 34.0], "delivery-truck": [1900.0, 30.0], "limousine": [2100.0, 40.0]}          # 0 = wrecked: the engine dies and the car stops driving
var _head: Array = []
var _tail: Array = []
var _gen: AudioStreamGeneratorPlayback
var _phase := 0.0
var _rpm := 800.0
var _audio: AudioStreamPlayer3D

func _ready() -> void:
	mass = 1480.0
	center_of_mass_mode = RigidBody3D.CENTER_OF_MASS_MODE_CUSTOM
	center_of_mass = Vector3(0, 0.55, 0.1)
	can_sleep = true
	contact_monitor = true
	max_contacts_reported = 6
	var inst: Node3D = load("res://assets/cars/%s.glb" % model_name).instantiate()
	add_child(inst)
	var wheels := Car.dress_model(inst, paint if repaint else null, model_name)
	var meta: Dictionary = Car.meta(model_name)
	layout = String(meta.get("layout", "car"))
	var spec: Array = SPECS.get(model_name, [1480.0, 42.0])
	mass = float(spec[0])
	top_speed = float(spec[1])
	power = mass / 1480.0
	if meta.get("src", "") == "mint":
		var bb: Array = meta["bounds"]
		var L := float(bb[1][2]) - float(bb[0][2])
		var W := float(bb[1][0]) - float(bb[0][0])
		var Hh := float(bb[1][1])
		center_of_mass = Vector3(0, minf(0.48, Hh * 0.28), 0.05)
		var boxes := [[Vector3(0, Hh * 0.3 + 0.12, 0), Vector3(W * 0.92, Hh * 0.5, L * 0.96)], [Vector3(0, Hh * 0.72, -L * 0.04), Vector3(W * 0.8, Hh * 0.42, L * 0.5)]]
		if layout == "bike":
			boxes = [[Vector3(0, 0.55, 0), Vector3(0.6, 0.8, L * 0.92)]]
		for bx_ in boxes:
			var cs := CollisionShape3D.new()
			var bx := BoxShape3D.new()
			bx.size = bx_[1]
			cs.shape = bx
			cs.position = bx_[0]
			add_child(cs)
	else:
		# collision: lower body + cabin (sized from the model's bounds when cars.json has them: trucks, limousine)
		var cb := [[Vector3(0, 0.78, 0.03), Vector3(1.95, 0.75, 5.4)], [Vector3(0, 1.3, -0.4), Vector3(1.6, 0.45, 2.3)]]
		if meta.has("bounds"):
			var bb2: Array = meta["bounds"]
			var L2 := float(bb2[1][2]) - float(bb2[0][2])
			var W2 := float(bb2[1][0]) - float(bb2[0][0])
			var H2 := float(bb2[1][1])
			var zc := (float(bb2[1][2]) + float(bb2[0][2])) * 0.5
			center_of_mass = Vector3(0, minf(0.6, H2 * 0.3), zc)
			cb = [[Vector3(0, H2 * 0.3 + 0.14, zc), Vector3(W2 * 0.94, H2 * 0.42, L2 * 0.97)], [Vector3(0, H2 * 0.7, zc - L2 * 0.04), Vector3(W2 * 0.9, H2 * 0.5, L2 * 0.62)]]
		for b in cb:
			var cs := CollisionShape3D.new()
			var bx := BoxShape3D.new()
			bx.size = b[1]
			cs.shape = bx
			cs.position = b[0]
			add_child(cs)
	# physics wheels: one per visible wheel; a scooter (or the three-wheeler's single front wheel) rides on a
	# hidden pair either side of the centre line so it stays upright, and the visible wheel copies their spin/steer
	var phys := []   # [name, position, radius, mesh or null]
	for w in wheels:
		var mi: MeshInstance3D = wheels[w]
		var parent_xf: Transform3D = (mi.get_parent() as Node3D).transform
		var p: Vector3 = parent_xf * mi.transform.origin
		var r := Car.wheel_r(model_name, w)
		if absf(p.x) < 0.05:
			_follow.append([mi, mi.transform, phys.size()])
			var off := 0.24 if layout == "bike" else 0.3
			phys.append([w.substr(0, 1) + "l", p + Vector3(off, 0, 0), r, null])
			phys.append([w.substr(0, 1) + "r", p + Vector3(-off, 0, 0), r, null])
		else:
			phys.append([w, p, r, mi])
	# 2026-12-27 polish: softer 1950s springs with real damping (body rolls, pitches under braking and settles
	# instead of riding like a brick), and the wheel mount raised by the static sag so at rest each wheel sits
	# exactly where the model draws it, centred in its arch (it used to sink ~8 cm into the fender).
	var k_spring := 24.0 if layout == "car" else 36.0
	var rest_len := 0.2 if layout == "car" else 0.14
	var sag := 9.8 / (k_spring * float(phys.size()))
	for ph in phys:
		var w: String = ph[0]
		var vw := VehicleWheel3D.new()
		vw.name = "wheel_" + w
		vw.position = (ph[1] as Vector3) + Vector3(0, rest_len - sag, 0)
		vw.wheel_radius = float(ph[2])
		vw.wheel_rest_length = rest_len
		vw.suspension_travel = 0.24 if layout == "car" else 0.12
		vw.suspension_stiffness = k_spring
		vw.suspension_max_force = 12000.0 * maxf(power, 0.25)
		vw.damping_compression = 0.42 if layout == "car" else 0.5
		vw.damping_relaxation = 0.62 if layout == "car" else 0.7
		vw.wheel_friction_slip = 3.1 if w.begins_with("f") else 2.9
		vw.wheel_roll_influence = 0.12 if layout == "car" else 0.05
		vw.use_as_steering = w.begins_with("f")
		vw.use_as_traction = w.begins_with("r")
		add_child(vw)
		_vw.append(vw)
		var mi = ph[3]
		if mi != null:
			(mi as Node3D).get_parent().remove_child(mi)
			vw.add_child(mi)
			(mi as Node3D).transform = Transform3D.IDENTITY
	_lights()
	_dash()
	_engine_audio()
	if police:
		_police_dress()

static var _meta := {}
static func wheel_r(model: String, w: String) -> float:
	if _meta.is_empty():
		var f := FileAccess.open("res://data/cars.json", FileAccess.READ)
		_meta = JSON.parse_string(f.get_as_text())
	return float(_meta.get(model, {}).get("wheels", {}).get(w, {}).get("r", 0.36))

## Shared by parked/driven cars and traffic: glass, clear-coat paint (optional repaint), wheel lookup.
## Mint models (cars.json "src": "mint") use shaders/car_paint.gdshader: the colour close to the model's
## primary colour is repainted (two-tone above the belt line where the model asks for it), chrome stays chrome.
static func dress_model(inst: Node3D, tint, model := "") -> Dictionary:
	var wheels := {}
	var meta: Dictionary = Car.meta(model)
	Mats.fix_tangents(inst)
	for mi in inst.find_children("*", "MeshInstance3D", true, false):
		var n := String(mi.name)
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		for w in ["fl", "fr", "rl", "rr"]:
			if n.ends_with("_wheel_" + w):
				wheels[w] = mi
		if n.ends_with("_windows"):
			(mi as MeshInstance3D).material_override = Car.glass_mat()
		elif n.ends_with("_body"):
			if meta.get("src", "") == "mint":
				Car.mint_paint(mi, tint, model, meta)
			else:
				Car.paint_body(mi, tint)
	return wheels

static func meta(model: String) -> Dictionary:
	if _meta.is_empty():
		wheel_r("", "fl")
	return _meta.get(model, {})

static var _glass: StandardMaterial3D
static func glass_mat() -> StandardMaterial3D:
	if _glass == null:
		_glass = StandardMaterial3D.new()
		_glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_glass.albedo_color = Color(0.05, 0.06, 0.07, 0.45)
		_glass.roughness = 0.03
		_glass.metallic_specular = 1.0
	return _glass

static var _paint_shader: Shader
static func mint_paint(mi: MeshInstance3D, tint, model: String, meta: Dictionary) -> void:
	var key := "mint_%s_%s" % [model, str(tint)]
	if not _paints.has(key):
		var src: StandardMaterial3D = mi.mesh.surface_get_material(0) as StandardMaterial3D
		if src == null:
			return
		if _paint_shader == null:
			_paint_shader = load("res://shaders/car_paint.gdshader")
		var m := ShaderMaterial.new()
		m.shader = _paint_shader
		m.set_shader_parameter("albedo_tex", src.albedo_texture)
		m.set_shader_parameter("mr_tex", src.roughness_texture if src.roughness_texture else src.metallic_texture)
		m.set_shader_parameter("normal_tex", src.normal_texture)
		var pc: Array = meta.get("prim", [128, 128, 128])
		m.set_shader_parameter("src_col", Color8(int(pc[0]), int(pc[1]), int(pc[2])))
		var b: Array = meta.get("bounds", [[0, 0, 0], [0, 1.6, 0]])
		m.set_shader_parameter("belt_y", float(meta.get("belt", float(b[1][1]) * 0.62)))
		if tint != null and (tint as Color) != Color(1, 1, 1):
			m.set_shader_parameter("body_col", Color(tint.r, tint.g, tint.b, 1.0))
		elif meta.has("factory"):
			var fc: Array = meta["factory"]
			m.set_shader_parameter("body_col", Color(fc[0], fc[1], fc[2], 1.0))
		if meta.has("roof"):
			var rc: Array = meta["roof"]
			m.set_shader_parameter("roof_col", Color(rc[0], rc[1], rc[2], 1.0))
		_paints[key] = m
	mi.set_surface_override_material(0, _paints[key])

static var _paints := {}
static func paint_body(mi: MeshInstance3D, tint) -> void:
	for s in mi.mesh.get_surface_count():
		var src: Material = mi.mesh.surface_get_material(s)
		if not (src is StandardMaterial3D):
			continue
		var key := "%d_%s" % [src.get_instance_id(), str(tint)]
		if not _paints.has(key):
			var m: StandardMaterial3D = (src as StandardMaterial3D).duplicate()
			if String(src.resource_name).contains("body"):
				if tint != null:
					m.albedo_color = tint
				m.clearcoat_enabled = true
				m.clearcoat = 0.8
				m.clearcoat_roughness = 0.08
			_paints[key] = m
		mi.set_surface_override_material(s, _paints[key])

## Period paint colours (repaint the body's main colour; white = factory colour).
const PAINTS := [Color(1, 1, 1), Color(0.25, 0.62, 0.6), Color(0.86, 0.4, 0.34), Color(0.55, 0.78, 0.68), Color(0.42, 0.6, 0.82), Color(0.6, 0.07, 0.08), Color(0.06, 0.06, 0.07), Color(0.92, 0.88, 0.76), Color(0.92, 0.76, 0.3), Color(0.9, 0.6, 0.66)]

func _lights() -> void:
	var bb: Array = Car.meta(model_name).get("bounds", [[-1, 0, -2.78], [1, 1.5, 2.76]])
	var zf := float(bb[1][2]) - 0.04
	var zr := float(bb[0][2]) + 0.06
	for sx in [-0.68, 0.68]:
		var sl := SpotLight3D.new()
		sl.position = Vector3(sx, 0.82, zf)
		sl.rotation = Vector3(deg_to_rad(-4), PI, 0)
		sl.light_color = Color(1.0, 0.86, 0.66)
		sl.light_energy = 0.0
		sl.spot_range = 38.0
		sl.spot_angle = 28.0
		sl.spot_attenuation = 1.2
		sl.shadow_enabled = false
		sl.light_volumetric_fog_energy = 0.6
		add_child(sl)
		_head.append(sl)
		var tl := OmniLight3D.new()
		tl.position = Vector3(sx * 0.9, 0.8, zr)
		tl.light_color = Color(1.0, 0.12, 0.06)
		tl.light_energy = 0.0
		tl.omni_range = 2.2
		add_child(tl)
		_tail.append(tl)

## Rain spray thrown up behind the rear wheels (player's car only; created on first use).
var _spray: Array = []
func _spray_update(sp: float) -> void:
	var w = get_parent().get("weather")
	var rain: float = w.rain if w != null else 0.0
	var on := rain > 0.2 and sp > 4.0 and Settings.preset >= 1
	if on and _spray.is_empty():
		var bb: Array = Car.meta(model_name).get("bounds", [[-0.9, 0, -2.6], [0.9, 1.5, 2.6]])
		for sx in [-0.7, 0.7]:
			var ps := GPUParticles3D.new()
			ps.amount = 90
			ps.lifetime = 0.7
			ps.local_coords = false
			var pm := ParticleProcessMaterial.new()
			pm.direction = Vector3(0, 0.5, -1)
			pm.spread = 22.0
			pm.initial_velocity_min = 1.5
			pm.initial_velocity_max = 3.5
			pm.gravity = Vector3(0, -3.0, 0)
			pm.scale_min = 0.6
			pm.scale_max = 1.8
			pm.damping_min = 1.0
			pm.damping_max = 2.0
			ps.process_material = pm
			var q := QuadMesh.new()
			q.size = Vector2(0.6, 0.45)
			var m := StandardMaterial3D.new()
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			m.albedo_color = Color(0.75, 0.78, 0.82, 0.16)
			m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
			m.shading_mode = BaseMaterial3D.SHADING_MODE_PER_VERTEX
			q.material = m
			ps.draw_pass_1 = q
			ps.position = Vector3(sx, 0.25, float(bb[0][2]) + 0.4)
			add_child(ps)
			_spray.append(ps)
	for ps in _spray:
		(ps as GPUParticles3D).emitting = on
		(ps as GPUParticles3D).amount_ratio = clampf(sp / 25.0, 0.2, 1.0) * clampf(rain, 0.3, 1.0)

## Scooters and the three-wheeler show their rider (Renzo sits on them instead of vanishing into a cabin).
func set_rider(on: bool, avatar := "Business_Male_01") -> void:
	if not on:
		if rider:
			rider.queue_free()
			rider = null
		return
	if layout == "car" or rider != null:
		return
	rider = Person.new()
	rider.use_rig = false
	add_child(rider)
	rider.setup(avatar)
	var seat := Vector3(0, 0.62, -0.32) if layout == "bike" else Vector3(0, 0.72, 0.12)
	rider.sit_at(global_transform * Transform3D(Basis.IDENTITY, seat))
	rider.add_hat(Color(0.16, 0.14, 0.12))

## Driver's eye point (car space) and the procedural period dashboard: two-tone painted dash with a
## chrome face strip, round chrome-bezel gauges, a big thin ivory steering wheel with a chrome horn ring.
var head_pos := Vector3(0.37, 1.14, -0.25)
func _dash() -> void:
	var m: Dictionary = Car.meta(model_name)
	if m.get("src", "") != "mint":
		return
	if layout != "car":
		head_pos = (Vector3(0, 1.5, -0.3) if layout == "bike" else Vector3(0, 1.6, 0.1))
		return
	var bb: Array = m.get("bounds", [[-1, 0, -2.5], [1, 1.6, 2.5]])
	var wf: Array = m.get("wheels", {}).get("fl", {}).get("pos", [0.85, 0.36, 1.6])
	var half_w := float(bb[1][0])
	var h := float(bb[1][1])
	head_pos = Vector3(half_w * 0.39, minf(1.16, maxf(0.98, h * 0.72)), float(wf[2]) - 1.85)
	var root := Node3D.new()
	root.name = "Dash"
	add_child(root)
	var dz := head_pos.z + 0.78
	var dy := head_pos.y - 0.36
	var tint: Color = paint if repaint and paint != Color(1, 1, 1) else (Color8(int(m["prim"][0]), int(m["prim"][1]), int(m["prim"][2])) if m.has("prim") else Color(0.5, 0.1, 0.1))
	var pm := StandardMaterial3D.new()
	pm.albedo_color = tint
	pm.roughness = 0.18
	pm.clearcoat_enabled = true
	pm.clearcoat = 1.0
	var pad := StandardMaterial3D.new()
	pad.albedo_color = Color(0.92, 0.89, 0.8)
	pad.roughness = 0.55
	var chrome := StandardMaterial3D.new()
	chrome.albedo_color = Color(0.92, 0.92, 0.94)
	chrome.metallic = 1.0
	chrome.roughness = 0.06
	var ivory := StandardMaterial3D.new()
	ivory.albedo_color = Color(0.93, 0.9, 0.82)
	ivory.roughness = 0.25
	ivory.clearcoat_enabled = true
	var dial := StandardMaterial3D.new()
	dial.albedo_color = Color(0.95, 0.92, 0.82)
	dial.emission_enabled = true
	dial.emission = Color(1.0, 0.85, 0.55)
	dial.emission_energy_multiplier = 0.25
	var w := half_w * 1.62
	_dbox(root, Vector3(0, dy, dz), Vector3(w, 0.2, 0.26), pm)
	_dbox(root, Vector3(0, dy + 0.12, dz + 0.04), Vector3(w, 0.05, 0.3), pad)          # crash pad
	_dbox(root, Vector3(0, dy - 0.02, dz - 0.135), Vector3(w * 0.96, 0.035, 0.012), chrome)  # chrome face strip
	_dbox(root, Vector3(0, dy - 0.085, dz - 0.13), Vector3(w * 0.96, 0.012, 0.01), chrome)
	for k in 2:
		var g := MeshInstance3D.new()
		var cy := CylinderMesh.new()
		cy.top_radius = 0.075 - k * 0.02
		cy.bottom_radius = cy.top_radius
		cy.height = 0.02
		g.mesh = cy
		g.material_override = dial
		g.position = Vector3(head_pos.x - 0.06 + k * 0.17, dy + 0.02, dz - 0.14)
		g.rotation.x = PI * 0.5
		root.add_child(g)
		var bz := MeshInstance3D.new()
		var tr := TorusMesh.new()
		tr.inner_radius = cy.top_radius
		tr.outer_radius = cy.top_radius + 0.014
		bz.mesh = tr
		bz.material_override = chrome
		bz.position = g.position + Vector3(0, 0, -0.012)
		bz.rotation.x = PI * 0.5
		root.add_child(bz)
	# radio grille + clock in the middle
	_dbox(root, Vector3(0, dy - 0.01, dz - 0.14), Vector3(0.26, 0.08, 0.012), chrome)
	# steering column + wheel
	var col := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.025
	cm.bottom_radius = 0.035
	cm.height = 0.5
	col.mesh = cm
	col.material_override = ivory
	col.position = Vector3(head_pos.x, dy - 0.12, dz - 0.3)
	col.rotation.x = deg_to_rad(-62)
	root.add_child(col)
	var sw := Node3D.new()
	sw.position = Vector3(head_pos.x, dy - 0.02, dz - 0.5)
	sw.rotation.x = deg_to_rad(-62)
	root.add_child(sw)
	var rim := MeshInstance3D.new()
	var rt := TorusMesh.new()
	rt.inner_radius = 0.2
	rt.outer_radius = 0.218
	rt.rings = 48
	rim.mesh = rt
	rim.material_override = ivory
	sw.add_child(rim)
	var horn := MeshInstance3D.new()
	var ht := TorusMesh.new()
	ht.inner_radius = 0.12
	ht.outer_radius = 0.13
	horn.mesh = ht
	horn.material_override = chrome
	horn.position.y = 0.03
	sw.add_child(horn)
	for a in [0.0, PI * 0.5, PI]:
		var sp := MeshInstance3D.new()
		var sb := BoxMesh.new()
		sb.size = Vector3(0.2, 0.012, 0.016)
		sp.mesh = sb
		sp.material_override = chrome
		sp.rotation.y = a
		sp.position = Vector3(cos(a) * 0.1, 0.02, -sin(a) * 0.1)
		sw.add_child(sp)
	var hub := MeshInstance3D.new()
	var hc := CylinderMesh.new()
	hc.top_radius = 0.04
	hc.bottom_radius = 0.05
	hc.height = 0.04
	hub.mesh = hc
	hub.material_override = chrome
	hub.position.y = 0.03
	sw.add_child(hub)
	for c in root.find_children("*", "MeshInstance3D", true, false):
		(c as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _dbox(parent: Node3D, p: Vector3, sz: Vector3, mat: Material) -> void:
	var mi := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = sz
	mi.mesh = b
	mi.material_override = mat
	mi.position = p
	parent.add_child(mi)

func set_lights(on: bool) -> void:
	lights_on = on
	for l in _head:
		(l as SpotLight3D).light_energy = 4.0 if on else 0.0
		(l as SpotLight3D).shadow_enabled = on and driver != null
	for l in _tail:
		(l as OmniLight3D).light_energy = 0.6 if on else 0.0

func _engine_audio() -> void:
	_audio = AudioStreamPlayer3D.new()
	var gen := AudioStreamGenerator.new()
	gen.mix_rate = 22050
	gen.buffer_length = 0.15
	_audio.stream = gen
	_audio.unit_size = 6.0 if not police else 14.0
	_audio.volume_db = -8.0
	add_child(_audio)

func start_engine() -> void:
	if health <= 0.0:
		return
	_audio.play()
	_gen = _audio.get_stream_playback()

func stop_engine() -> void:
	_audio.stop()
	_gen = null

var siren_on := false
var _siren_t := 0.0
var _siren_phase := 0.0
func _fill_audio() -> void:
	if _gen == null:
		return
	var n := _gen.get_frames_available()
	var f0 := _rpm / 60.0 * 3.0   # firing frequency of a straight six
	var inc := f0 / 22050.0
	for i in n:
		_phase = fmod(_phase + inc, 1.0)
		var saw := _phase * 2.0 - 1.0
		var pulse := 1.0 if _phase < 0.18 else -0.25
		var s := (saw * 0.25 + pulse * 0.35 + randf_range(-0.12, 0.12)) * 0.35
		if siren_on:
			# mechanical wail: a rotor siren winding up and down over ~4 s
			_siren_t += 1.0 / 22050.0
			var sw := 0.5 - 0.5 * cos(_siren_t * TAU / 4.2)
			_siren_phase = fmod(_siren_phase + (520.0 + 760.0 * sw) / 22050.0, 1.0)
			s = s * 0.5 + sin(_siren_phase * TAU) * 0.33 + (0.5 if _siren_phase < 0.5 else -0.5) * 0.08
		_gen.push_frame(Vector2(s, s))

func kmh() -> float:
	return linear_velocity.length() * 3.6

# ------------------------------------------------------------------------------------ damage
signal impacted(car: Car, strength: float)
var _last_v := Vector3.ZERO
var _smoke: GPUParticles3D

func damage(amount: float) -> void:
	if health <= 0.0:
		return
	health = maxf(0.0, health - amount)
	if health < 35.0 and _smoke == null:
		_add_smoke()
	if health <= 0.0:
		stop_engine()
		set_lights(false)
		engine_force = 0.0

func _add_smoke() -> void:
	_smoke = GPUParticles3D.new()
	_smoke.amount = 40
	_smoke.lifetime = 2.2
	var pm := ParticleProcessMaterial.new()
	pm.direction = Vector3(0, 1, 0.2)
	pm.spread = 18.0
	pm.initial_velocity_min = 0.6
	pm.initial_velocity_max = 1.4
	pm.gravity = Vector3(0, 0.4, 0)
	pm.scale_min = 0.6
	pm.scale_max = 1.8
	_smoke.process_material = pm
	var q := QuadMesh.new()
	q.size = Vector2(0.7, 0.7)
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color(0.25, 0.25, 0.25, 0.35)
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	q.material = m
	_smoke.draw_pass_1 = q
	_smoke.position = Vector3(0, 1.0, 2.1)
	add_child(_smoke)

# ------------------------------------------------------------------------------------ AI (police)
var ai_goal = null            # Vector3 the AI drives toward (set every frame by its owner), or null
var ai_max_speed := 24.0
var _stuck := 0.0
var _reverse := 0.0
var _roof_light: OmniLight3D
var _roof_dome: MeshInstance3D

func make_police() -> void:
	police = true
	repaint = true
	paint = Color(0.16, 0.16, 0.17)

func _police_dress() -> void:
	var dm := SphereMesh.new()
	dm.radius = 0.12
	dm.height = 0.18
	dm.is_hemisphere = true
	_roof_dome = MeshInstance3D.new()
	_roof_dome.mesh = dm
	var gm := StandardMaterial3D.new()
	gm.albedo_color = Color(0.6, 0.05, 0.03)
	gm.emission_enabled = true
	gm.emission = Color(1.0, 0.08, 0.04)
	gm.emission_energy_multiplier = 0.0
	_roof_dome.material_override = gm
	_roof_dome.position = Vector3(0, 1.58, -0.3)
	add_child(_roof_dome)
	_roof_light = OmniLight3D.new()
	_roof_light.light_color = Color(1.0, 0.1, 0.05)
	_roof_light.omni_range = 9.0
	_roof_light.light_energy = 0.0
	_roof_light.position = Vector3(0, 1.75, -0.3)
	add_child(_roof_light)
	for s in [-1.0, 1.0]:
		var l := Label3D.new()
		l.text = "POLICE"
		l.font = load("res://assets/fonts/Oswald.ttf")
		l.font_size = 64
		l.pixel_size = 0.004
		l.modulate = Color(0.92, 0.9, 0.84)
		l.shaded = true
		l.double_sided = false
		l.position = Vector3(s * 0.99, 0.95, 0.1)
		l.rotation.y = s * PI * 0.5
		add_child(l)

func _ai(dt: float, fwd_speed: float) -> void:
	if health <= 0.0 or ai_goal == null:
		engine_force = 0.0
		brake = 6.0
		return
	var g: Vector3 = ai_goal
	var to := g - global_position
	to.y = 0
	var dist := to.length()
	var fwd := global_transform.basis.z
	fwd.y = 0
	fwd = fwd.normalized()
	var ang := atan2(fwd.cross(to.normalized()).y, fwd.dot(to.normalized()))
	# whiskers: steer away from walls ahead
	var space := get_world_3d().direct_space_state
	for side in [-1.0, 1.0]:
		var o := global_position + Vector3(0, 0.8, 0) + fwd * 2.6
		var dir: Vector3 = (fwd + global_transform.basis.x * side * 0.45).normalized()
		var q := PhysicsRayQueryParameters3D.create(o, o + dir * (6.0 + absf(fwd_speed) * 0.4), 1, [get_rid()])
		var hit := space.intersect_ray(q)
		if hit and not (hit["collider"] is Player):
			ang -= side * 0.5
	var max_steer := lerpf(0.6, 0.2, clampf(absf(fwd_speed) / 30.0, 0, 1))
	if _reverse > 0.0:
		_reverse -= dt
		steering = move_toward(steering, -signf(ang) * 0.5, dt * 3.0)
		engine_force = -2400.0
		brake = 0.0
		return
	steering = move_toward(steering, clampf(ang * 1.4, -max_steer, max_steer), dt * 2.5)
	var want := clampf(dist * 0.9, 0.0, ai_max_speed) * (1.0 - clampf(absf(ang) / 2.4, 0.0, 0.75))
	if dist < 5.0:
		want = 0.0
	if fwd_speed < want - 1.0:
		engine_force = 3600.0
		brake = 0.0
	elif fwd_speed > want + 2.0:
		engine_force = 0.0
		brake = 14.0
	else:
		engine_force = 600.0
		brake = 0.0
	if engine_force > 0.0 and absf(fwd_speed) < 0.8 and dist > 6.0:
		_stuck += dt
		if _stuck > 1.4:
			_stuck = 0.0
			_reverse = 1.3
	else:
		_stuck = maxf(0.0, _stuck - dt)
	_rpm = lerpf(_rpm, 800.0 + absf(fwd_speed) * 140.0 + 600.0, clampf(dt * 4.0, 0, 1))

func _physics_process(dt: float) -> void:
	# impacts: a sudden change of velocity in one tick is a crash
	var dv := (linear_velocity - _last_v).length()
	_last_v = linear_velocity
	if dv > 5.0:
		damage((dv - 5.0) * 4.5)
		impacted.emit(self, dv)
	var fwd_speed := linear_velocity.dot(global_transform.basis.z)
	if driver == null:
		if ai_goal != null:
			_ai(dt, fwd_speed)
			return
		engine_force = 0.0
		brake = 4.0
		steering = move_toward(steering, 0.0, dt)
		_rpm = 800.0
		return
	if health <= 0.0:
		engine_force = 0.0
		brake = 2.0
		return
	var acc := Input.get_action_strength("accelerate") + driver.touch_move.y * -1.0 * float(driver.touch_move.y < 0)
	var brk := Input.get_action_strength("brake") + driver.touch_move.y * float(driver.touch_move.y > 0)
	var st := Input.get_axis("move_right", "move_left") - driver.touch_move.x
	if driver.input_locked:
		acc = 0.0
		brk = 0.6
		st = 0.0
	var max_steer := lerpf(0.6, 0.16, clampf(absf(fwd_speed) / 30.0, 0, 1))
	steer_target = clampf(st, -1, 1) * max_steer
	# quicker turn-in, quicker self-centring (was a sluggish 1.8 rad/s both ways)
	var st_rate := 2.6 if absf(steer_target) > absf(steering) else 3.6
	steering = move_toward(steering, steer_target, dt * st_rate)
	var torque := 3400.0 * power * (0.55 + 0.45 * health / 100.0)
	if acc > 0.05:
		engine_force = torque * acc * (1.0 - clampf(fwd_speed / top_speed, 0, 0.92))
		brake = 0.0
	else:
		engine_force = 0.0
	if brk > 0.05:
		if fwd_speed > 1.0:
			brake = 28.0 * brk * power
			engine_force = 0.0
		else:
			engine_force = -1800.0 * brk * power
			brake = 0.0
	elif acc <= 0.05:
		brake = 1.2
	if Input.is_action_pressed("handbrake"):
		brake = 40.0 * power
	_rpm = lerpf(_rpm, 800.0 + absf(fwd_speed) * 140.0 + acc * 900.0, clampf(dt * 4.0, 0, 1))

var _t := 0.0
var _braking := false
func _process(dt: float) -> void:
	_fill_audio()
	_t += dt
	# brake lights and skid marks / tyre squeal when a wheel slides
	var braking := brake > 3.0 and linear_velocity.length() > 1.0
	if braking != _braking:
		_braking = braking
		for l in _tail:
			(l as OmniLight3D).light_energy = 1.8 if braking else (0.6 if lights_on else 0.0)
	if linear_velocity.length() > 4.0 and visible:
		for vw in _vw:
			var v: VehicleWheel3D = vw
			if v.is_in_contact() and v.get_skidinfo() < 0.55:
				SkidMarks.mark(self, v)
	for f in _follow:
		var a: VehicleWheel3D = _vw[int(f[2])]
		var rest: Transform3D = f[1]
		(f[0] as Node3D).transform = Transform3D(a.transform.basis, rest.origin)
	if rider != null and layout == "bike":
		# lean into turns
		var lean := clampf(-steering * linear_velocity.length() * 0.09, -0.35, 0.35)
		get_child(0).rotation.z = lerpf(get_child(0).rotation.z, lean, clampf(dt * 4.0, 0, 1))
		rider.rotation.z = get_child(0).rotation.z
	if police and _roof_light:
		var on := siren_on
		var pulse := (0.5 + 0.5 * sin(_t * 9.0)) if on else 0.0
		_roof_light.light_energy = 2.5 * pulse
		(_roof_dome.material_override as StandardMaterial3D).emission_energy_multiplier = 6.0 * pulse
	if driver != null and driver.first_person:
		# in-car view from the driver's seat: chrome dash, big thin wheel, the hood ahead
		driver.update_camera(global_position + Vector3(0, 1.5, 0), dt, 0.0, 0.0)
		driver.arm.spring_length = 0.0
		driver.arm.position = Vector3.ZERO
		driver.rig.global_position = to_global(head_pos)
		driver.rig.global_rotation = Vector3(driver.pitch * 0.4 - 0.06, global_rotation.y + PI + clampf(wrapf(driver.yaw - global_rotation.y - PI, -PI, PI), -1.3, 1.3), 0.0)
		if Input.is_action_just_pressed("headlights"):
			set_lights(not lights_on)
	elif driver != null:
		# V1: lower chase camera, a touch of shake and FOV kick at speed, tyre spray in the rain
		driver.update_camera(global_position + Vector3(0, 1.2 if layout == "car" else 1.35, 0), dt, 5.4 if layout == "car" else 3.6, 0.0)
		var sp := linear_velocity.length()
		var k := clampf((sp - 8.0) / 30.0, 0.0, 1.0)
		driver.cam.h_offset = sin(_t * 31.0) * 0.012 * k + sin(_t * 13.7) * 0.008 * k
		driver.cam.v_offset = sin(_t * 27.0 + 1.3) * 0.01 * k
		driver.cam.fov = lerpf(driver.cam.fov, Settings.fov + 9.0 * k, clampf(dt * 3.0, 0, 1))
		_spray_update(sp)
		# camera swings behind the car when the player is not steering the view
		var look := Input.get_vector("look_left", "look_right", "look_up", "look_down")
		if look.length() < 0.1 and Input.mouse_mode != Input.MOUSE_MODE_CAPTURED or linear_velocity.length() > 3.0:
			var behind := global_rotation.y + PI
			var f := 1.0 - exp(-dt * 1.6)          # frame-rate independent swing-behind
			driver.yaw = lerp_angle(driver.yaw, behind, f)
			driver.pitch = lerpf(driver.pitch, -0.11, f)
		if Input.is_action_just_pressed("headlights"):
			set_lights(not lights_on)
