class_name Car
extends VehicleBody3D
## A 1954 sedan on real suspension (VehicleBody3D raycast wheels). Grab3D CC0 body, separate wheels.
## Speed-sensitive steering, weight transfer from the suspension, lights, a synthesized engine note.

@export var model_name := "1950s-sedan"
var driver: Player = null
var steer_target := 0.0
var lights_on := false
var paint := Color(1, 1, 1)
var repaint := false
var police := false
var health := 100.0          # 0 = wrecked: the engine dies and the car stops driving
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
	var wheels := Car.dress_model(inst, paint if repaint else null)
	# collision: lower body + cabin
	for b in [[Vector3(0, 0.78, 0.03), Vector3(1.95, 0.75, 5.4)], [Vector3(0, 1.3, -0.4), Vector3(1.6, 0.45, 2.3)]]:
		var cs := CollisionShape3D.new()
		var bx := BoxShape3D.new()
		bx.size = b[1]
		cs.shape = bx
		cs.position = b[0]
		add_child(cs)
	for w in wheels:
		var mi: MeshInstance3D = wheels[w]
		var vw := VehicleWheel3D.new()
		vw.name = "wheel_" + w
		var p: Vector3 = mi.global_transform.origin if mi.is_inside_tree() else mi.transform.origin
		var parent_xf: Transform3D = (mi.get_parent() as Node3D).transform
		p = parent_xf * mi.transform.origin
		vw.position = p + Vector3(0, 0.16, 0)
		vw.wheel_radius = Car.wheel_r(model_name, w)
		vw.wheel_rest_length = 0.16
		vw.suspension_travel = 0.18
		vw.suspension_stiffness = 32.0
		vw.suspension_max_force = 9000.0
		vw.damping_compression = 0.9
		vw.damping_relaxation = 1.2
		vw.wheel_friction_slip = 2.4
		vw.wheel_roll_influence = 0.25
		vw.use_as_steering = w.begins_with("f")
		vw.use_as_traction = w.begins_with("r")
		add_child(vw)
		mi.get_parent().remove_child(mi)
		vw.add_child(mi)
		mi.transform = Transform3D.IDENTITY
		mi.position = Vector3(0, 0, 0)
	_lights()
	_engine_audio()
	if police:
		_police_dress()

static var _meta := {}
static func wheel_r(model: String, w: String) -> float:
	if _meta.is_empty():
		var f := FileAccess.open("res://data/cars.json", FileAccess.READ)
		_meta = JSON.parse_string(f.get_as_text())
	return float(_meta.get(model, {}).get("wheels", {}).get(w, {}).get("r", 0.36))

## Shared by parked/driven cars and traffic: glass, clear-coat paint (optional tint), wheel lookup.
static func dress_model(inst: Node3D, tint) -> Dictionary:
	var wheels := {}
	for mi in inst.find_children("*", "MeshInstance3D", true, false):
		var n := String(mi.name)
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		for w in ["fl", "fr", "rl", "rr"]:
			if n.ends_with("_wheel_" + w):
				wheels[w] = mi
		if n.ends_with("_windows"):
			(mi as MeshInstance3D).material_override = Car.glass_mat()
		elif n.ends_with("_body"):
			Car.paint_body(mi, tint)
	return wheels

static var _glass: StandardMaterial3D
static func glass_mat() -> StandardMaterial3D:
	if _glass == null:
		_glass = StandardMaterial3D.new()
		_glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_glass.albedo_color = Color(0.05, 0.06, 0.07, 0.45)
		_glass.roughness = 0.03
		_glass.metallic_specular = 1.0
	return _glass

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

## Period paint colours (multiplied over the scanned body texture).
const PAINTS := [Color(1, 1, 1), Color(0.55, 0.75, 0.7), Color(0.95, 0.85, 0.7), Color(0.45, 0.5, 0.7), Color(0.75, 0.35, 0.3), Color(0.35, 0.35, 0.36), Color(0.9, 0.9, 0.85), Color(0.5, 0.6, 0.45)]

func _lights() -> void:
	for sx in [-0.68, 0.68]:
		var sl := SpotLight3D.new()
		sl.position = Vector3(sx, 0.82, 2.72)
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
		tl.position = Vector3(sx * 0.9, 0.8, -2.78)
		tl.light_color = Color(1.0, 0.12, 0.06)
		tl.light_energy = 0.0
		tl.omni_range = 2.2
		add_child(tl)
		_tail.append(tl)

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
	steering = move_toward(steering, steer_target, dt * 1.8)
	var torque := 3400.0 * (0.55 + 0.45 * health / 100.0)
	if acc > 0.05:
		engine_force = torque * acc * (1.0 - clampf(fwd_speed / 42.0, 0, 0.92))
		brake = 0.0
	else:
		engine_force = 0.0
	if brk > 0.05:
		if fwd_speed > 1.0:
			brake = 28.0 * brk
			engine_force = 0.0
		else:
			engine_force = -1800.0 * brk
			brake = 0.0
	elif acc <= 0.05:
		brake = 1.2
	if Input.is_action_pressed("handbrake"):
		brake = 40.0
	_rpm = lerpf(_rpm, 800.0 + absf(fwd_speed) * 140.0 + acc * 900.0, clampf(dt * 4.0, 0, 1))

var _t := 0.0
func _process(dt: float) -> void:
	_fill_audio()
	_t += dt
	if police and _roof_light:
		var on := siren_on
		var pulse := (0.5 + 0.5 * sin(_t * 9.0)) if on else 0.0
		_roof_light.light_energy = 2.5 * pulse
		(_roof_dome.material_override as StandardMaterial3D).emission_energy_multiplier = 6.0 * pulse
	if driver != null:
		driver.update_camera(global_position + Vector3(0, 1.5, 0), dt, 6.5, 0.0)
		# camera swings behind the car when the player is not steering the view
		var look := Input.get_vector("look_left", "look_right", "look_up", "look_down")
		if look.length() < 0.1 and Input.mouse_mode != Input.MOUSE_MODE_CAPTURED or linear_velocity.length() > 3.0:
			var behind := global_rotation.y + PI
			driver.yaw = lerp_angle(driver.yaw, behind, clampf(dt * 1.6, 0, 1))
			driver.pitch = lerpf(driver.pitch, -0.2, clampf(dt * 1.6, 0, 1))
		if Input.is_action_just_pressed("headlights"):
			set_lights(not lights_on)
