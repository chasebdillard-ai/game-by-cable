extends Node3D
## Silent Oath — G1 vertical slice: one Little Calabria block of Porto Vero, 1954.
## Builds the street, the trattoria, light/sky/weather, Renzo, a drivable sedan, locals and the UI.
## Screenshot mode (for the build pipeline): godot -- --shot <name> [--tod 18.5] [--rain 1] [--preset 3]
##   [--frames 40] [--out path.png]

const DAY_MINUTES := 48.0          # real minutes per in-game day

var hour := 18.4
var time_flow := true
var wetness := 0.75
var rain := 0.0
var env: Environment
var cam_attr: CameraAttributesPractical
var sun: DirectionalLight3D
var moon: DirectionalLight3D
var sky_mat: PhysicalSkyMaterial
var street: Street
var tratt: Trattoria
var player: Player
var cars: Array = []
var peds: Array = []
var gino: Person
var ui: GameUI
var lamp_lights: Array = []
var lamp_glass: StandardMaterial3D
var rain_fx: GPUParticles3D
var _scenes := {}
var _time := 0.0
var _shot := {}
var _shot_frames := 0
var _talked := false

func _mem(tag: String) -> void:
	if _shot.is_empty():
		return
	print("MEM %s static=%dMB tex=%dMB buf=%dMB vid=%dMB objs=%d" % [tag, Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576, Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576, Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED) / 1048576, Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576, Performance.get_monitor(Performance.OBJECT_COUNT)])

func _ready() -> void:
	_parse_args()
	_environment()
	_mem("env")
	street = Street.new()
	street.build(self)
	_mem("street")
	tratt = Trattoria.new()
	tratt.build(self, street.trattoria)
	_mem("trattoria")
	_lamps()
	_player()
	_cars()
	_mem("cars")
	if not _shot.has("noped"):
		_people()
	else:
		gino = Person.new()
		add_child(gino)
		gino.setup("Male_Adult_02")
	_mem("people")
	_rain()
	ui = GameUI.new()
	ui.world = self
	add_child(ui)
	SaveGame.snapshot_fn = snapshot
	_restore()
	Settings.changed.connect(_apply_settings)
	_apply_settings()
	_update_sky(0.0)
	if not _shot.is_empty():
		_setup_shot()
	else:
		ui.show_title()

# -------------------------------------------------------------------------- args / save
func _parse_args() -> void:
	var a := OS.get_cmdline_user_args()
	for i in a.size():
		if a[i].begins_with("--") and i + 1 < a.size():
			_shot[a[i].substr(2)] = a[i + 1]
	if _shot.has("shot"):
		hour = float(_shot.get("tod", "18.4"))
		rain = float(_shot.get("rain", "0"))
		wetness = float(_shot.get("wet", "0.8" if rain > 0.0 else "0.7"))
		time_flow = false
		if _shot.has("preset"):
			Settings.preset = int(_shot["preset"])
	else:
		_shot = {}

func snapshot() -> Dictionary:
	var s := {"hour": hour, "rain": rain}
	if player:
		s["player"] = {"pos": SaveGame.vec3_to(player.global_position), "facing": player.facing()}
		s["flags"] = SaveGame.data.get("flags", {})
		if player.vehicle:
			var c: Car = player.vehicle
			s["car"] = {"pos": SaveGame.vec3_to(c.global_position), "yaw": c.global_rotation.y}
	return s

func _restore() -> void:
	if not _shot.is_empty() or not SaveGame.has_save():
		return
	var d := SaveGame.data
	hour = float(d.get("hour", hour))
	rain = float(d.get("rain", 0.0))
	var p: Dictionary = d.get("player", {})
	if p.has("pos"):
		player.global_position = SaveGame.to_vec3(p["pos"]) + Vector3(0, 0.1, 0)
		player.set_facing(float(p.get("facing", 0.0)))
	_talked = bool(SaveGame.get_flag("met_gino", false))

# -------------------------------------------------------------------------- model cache
func place_model(name: String, xf: Transform3D, _scale := 1.0) -> Node3D:
	if not _scenes.has(name):
		_scenes[name] = load("res://assets/models/%s/%s.gltf" % [name, name])
	var ps: PackedScene = _scenes[name]
	if ps == null:
		return null
	var n: Node3D = ps.instantiate()
	n.transform = xf
	add_child(n)
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).gi_mode = GeometryInstance3D.GI_MODE_STATIC
	return n

# -------------------------------------------------------------------------- light & sky
func _environment() -> void:
	var we := WorldEnvironment.new()
	env = Environment.new()
	sky_mat = PhysicalSkyMaterial.new()
	sky_mat.rayleigh_coefficient = 2.2
	sky_mat.mie_coefficient = 0.008
	sky_mat.mie_eccentricity = 0.82
	sky_mat.turbidity = 9.0
	sky_mat.sun_disk_scale = 1.2
	sky_mat.ground_color = Color(0.12, 0.11, 0.1)
	sky_mat.energy_multiplier = 1.0
	sky_mat.night_sky = load("res://assets/hdri/kloppenheim_02_puresky_2k.hdr")
	var sky := Sky.new()
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_sky_contribution = 1.0
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.0
	env.glow_enabled = true
	env.glow_intensity = 0.55
	env.glow_strength = 0.9
	env.glow_bloom = 0.04
	env.glow_hdr_threshold = 1.1
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SOFTLIGHT
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_density = 0.0035
	env.fog_aerial_perspective = 0.6
	env.fog_sky_affect = 0.25
	env.volumetric_fog_density = 0.012
	env.volumetric_fog_albedo = Color(0.82, 0.82, 0.86)
	env.volumetric_fog_length = 90.0
	env.volumetric_fog_detail_spread = 2.0
	env.volumetric_fog_gi_inject = 0.6
	env.volumetric_fog_ambient_inject = 0.12
	env.volumetric_fog_sky_affect = 0.35
	env.volumetric_fog_anisotropy = 0.45
	env.ssr_max_steps = 64
	env.ssr_fade_in = 0.12
	env.ssr_fade_out = 2.5
	env.ssr_depth_tolerance = 0.25
	env.ssao_radius = 1.1
	env.ssao_intensity = 1.8
	env.ssao_power = 1.4
	env.ssao_detail = 0.6
	env.ssil_radius = 4.0
	env.ssil_intensity = 0.9
	env.sdfgi_use_occlusion = true
	env.sdfgi_read_sky_light = true
	env.sdfgi_bounce_feedback = 0.45
	env.sdfgi_cascades = 4
	env.sdfgi_min_cell_size = 0.15
	env.sdfgi_y_scale = Environment.SDFGI_Y_SCALE_75_PERCENT
	env.sdfgi_energy = 1.0
	env.adjustment_enabled = true
	env.adjustment_saturation = 0.94
	env.adjustment_contrast = 1.04
	we.environment = env
	cam_attr = CameraAttributesPractical.new()
	cam_attr.auto_exposure_enabled = true
	cam_attr.auto_exposure_scale = 0.38
	cam_attr.auto_exposure_speed = 1.2
	cam_attr.auto_exposure_min_sensitivity = 60.0
	cam_attr.auto_exposure_max_sensitivity = 1100.0
	we.camera_attributes = cam_attr
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.name = "Sun"
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_blend_splits = true
	sun.light_angular_distance = 0.6
	sun.shadow_bias = 0.03
	sun.shadow_normal_bias = 1.2
	sun.light_volumetric_fog_energy = 1.4
	add_child(sun)
	moon = DirectionalLight3D.new()
	moon.name = "Moon"
	moon.light_color = Color(0.55, 0.65, 0.9)
	moon.shadow_enabled = true
	moon.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	moon.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
	add_child(moon)

func _apply_settings() -> void:
	env.sdfgi_enabled = Settings.feature("sdfgi")
	env.ssil_enabled = Settings.feature("ssil")
	env.ssao_enabled = Settings.feature("ssao")
	env.ssr_enabled = Settings.feature("ssr")
	env.volumetric_fog_enabled = Settings.feature("volumetric_fog")
	sun.directional_shadow_max_distance = Settings.shadow_distance()
	for i in lamp_lights.size():
		(lamp_lights[i] as OmniLight3D).shadow_enabled = Settings.feature("lamp_shadows") and i % 2 == 0
	if player:
		player.cam.fov = Settings.fov

func _update_sky(dt: float) -> void:
	var t := (hour - 6.0) / 12.0 * PI
	var dir := Vector3(cos(t), sin(t) * 0.8, sin(t) * 0.45 + 0.12).normalized()   # toward the sun
	var el := asin(clampf(dir.y, -1, 1))
	sun.look_at_from_position(Vector3.ZERO, -dir, Vector3.UP if absf(dir.y) < 0.99 else Vector3.FORWARD)
	var day := smoothstep(-0.06, 0.12, el)
	var warm := smoothstep(0.0, 0.45, el)
	sun.light_color = Color(1.0, 0.52, 0.28).lerp(Color(1.0, 0.95, 0.88), warm)
	sun.light_energy = 2.4 * day * (1.0 - rain * 0.55)
	sun.visible = day > 0.001
	var mdir := Vector3(-cos(t) * 0.6, 0.75, -0.3).normalized()
	moon.look_at_from_position(Vector3.ZERO, -mdir, Vector3.UP)
	moon.light_energy = 0.045 * (1.0 - day)
	moon.visible = day < 0.999
	sky_mat.energy_multiplier = lerpf(0.06, 1.0, day)
	env.ambient_light_energy = lerpf(0.35, 1.0, day)
	cam_attr.auto_exposure_max_sensitivity = lerpf(380.0, 1100.0, day)
	sky_mat.turbidity = lerpf(9.0, 18.0, rain)
	sky_mat.rayleigh_color = Color(0.3, 0.405, 0.6).lerp(Color(0.5, 0.52, 0.55), rain)
	env.background_energy_multiplier = lerpf(1.0, 0.75, rain)
	env.fog_light_color = Color(0.55, 0.6, 0.7).lerp(Color(0.85, 0.62, 0.45), (1.0 - warm) * day).lerp(Color(0.05, 0.06, 0.09), 1.0 - day)
	env.fog_density = 0.003 + rain * 0.006 + (1.0 - day) * 0.002
	env.volumetric_fog_density = 0.008 + rain * 0.014 + (1.0 - day) * 0.012
	# street lamps, lit windows, shop interiors
	var night := 1.0 - smoothstep(-0.02, 0.16, el)
	for l in lamp_lights:
		(l as OmniLight3D).light_energy = 3.2 * night
		(l as OmniLight3D).visible = night > 0.01
	if lamp_glass:
		lamp_glass.emission_energy_multiplier = 6.0 * night
	for m in Mats.lit_rooms():
		if String(m.resource_name) == "shop":
			var bc: Color = m.get_meta("base", Color(0.5, 0.45, 0.4))
			(m as StandardMaterial3D).albedo_color = bc * (0.22 + 0.75 * night) * Color(1.0, 0.92, 0.8)
		else:
			(m as StandardMaterial3D).emission_energy_multiplier = 0.02 + 0.9 * night
	for m in Mats.wet_materials:
		(m as ShaderMaterial).set_shader_parameter("wetness", wetness)
		(m as ShaderMaterial).set_shader_parameter("rain", rain)
	for c in cars:
		var car: Car = c
		if car.driver == null:
			car.set_lights(false)
		elif night > 0.5 and not car.lights_on and dt > 0.0 and car.get_meta("auto_lights", true):
			car.set_lights(true)
			car.set_meta("auto_lights", false)
	if rain_fx:
		rain_fx.emitting = rain > 0.05
		rain_fx.amount_ratio = clampf(rain, 0.05, 1.0)

func _lamps() -> void:
	lamp_glass = StandardMaterial3D.new()
	lamp_glass.albedo_color = Color(1.0, 0.9, 0.7)
	lamp_glass.emission_enabled = true
	lamp_glass.emission = Color(1.0, 0.74, 0.42)
	lamp_glass.emission_energy_multiplier = 0.0
	var bulb := SphereMesh.new()
	bulb.radius = 0.1
	bulb.height = 0.2
	for p in street.lamps:
		var l := OmniLight3D.new()
		l.light_color = Color(1.0, 0.73, 0.45)
		l.omni_range = 17.0
		l.omni_attenuation = 1.6
		l.light_size = 0.15
		l.light_volumetric_fog_energy = 2.2
		l.shadow_bias = 0.08
		l.position = p - Vector3(0, 0.12, 0)
		l.distance_fade_enabled = true
		l.distance_fade_begin = 70.0
		l.distance_fade_length = 20.0
		add_child(l)
		lamp_lights.append(l)
		var g := MeshInstance3D.new()
		g.mesh = bulb
		g.material_override = lamp_glass
		g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g.position = p - Vector3(0, 0.12, 0)
		add_child(g)

func _rain() -> void:
	rain_fx = GPUParticles3D.new()
	rain_fx.amount = 9000 if Settings.preset >= 2 else 2500
	rain_fx.lifetime = 1.4
	rain_fx.preprocess = 1.4
	rain_fx.visibility_aabb = AABB(Vector3(-25, -25, -25), Vector3(50, 50, 50))
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(22, 0.5, 22)
	pm.direction = Vector3(0.08, -1, 0.04)
	pm.spread = 2.0
	pm.initial_velocity_min = 13.0
	pm.initial_velocity_max = 16.0
	pm.gravity = Vector3(0, -6, 0)
	rain_fx.process_material = pm
	var q := QuadMesh.new()
	q.size = Vector2(0.008, 0.4)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.75, 0.8, 0.88, 0.13)
	m.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
	m.billboard_keep_scale = true
	q.material = m
	rain_fx.draw_pass_1 = q
	rain_fx.emitting = false
	add_child(rain_fx)

# -------------------------------------------------------------------------- actors
func _player() -> void:
	player = Player.new()
	player.name = "Player"
	add_child(player)
	player.global_position = Vector3(3.5, Street.CURB_H + 0.05, -6.6)
	player.set_facing(PI * 0.75)
	player.yaw = player.facing() + PI
	player.snap_camera()

func _cars() -> void:
	var models := ["1950s-sedan", "classic-car", "1950s-pickup-truck", "classic-car"]
	var i := 0
	for spot in street.park_spots:
		var c := Car.new()
		c.model_name = models[i % models.size()]
		c.name = "Car_%d" % i
		add_child(c)
		c.global_transform = Transform3D(Basis(Vector3.UP, spot[1]), (spot[0] as Vector3) + Vector3(0, 0.05, 0))
		cars.append(c)
		i += 1

func _people() -> void:
	var avatars := ["Business_Male_02", "Female_Adult_04", "Male_Adult_02", "Business_Female_01", "Business_Male_02", "Female_Adult_04"]
	var lanes: Array = street.walk_lanes
	for k in avatars.size():
		var p := Pedestrian.new()
		add_child(p)
		var lane: Array = lanes[k % lanes.size()]
		# keep most of them near the trattoria end of the block
		var a: Vector3 = lane[0]
		var b: Vector3 = lane[1]
		var sub := [a.lerp(b, 0.35), a.lerp(b, 0.75)]
		p.setup(avatars[k], sub, float(k) / avatars.size(), player)
		peds.append(p)
	gino = Person.new()
	gino.name = "Gino"
	add_child(gino)
	gino.setup("Male_Adult_02")
	gino.global_transform = Transform3D(Basis(Vector3.UP, PI * 0.15), Vector3(-2.3, Street.CURB_H, -6.9))
	gino.mood = "Idle"

# -------------------------------------------------------------------------- per frame
func _process(dt: float) -> void:
	_time += dt
	if time_flow and not get_tree().paused:
		hour = fmod(hour + dt * 24.0 / (DAY_MINUTES * 60.0), 24.0)
	if Input.is_action_just_pressed("time_skip"):
		hour = fmod(hour + 1.0, 24.0)
	if Input.is_action_just_pressed("weather"):
		rain = 0.0 if rain > 0.05 else 0.8
	# streets dry slowly after rain and soak quickly in it
	wetness = clampf(wetness + (0.05 if rain > 0.05 else -0.002) * dt, 0.25 if rain <= 0.05 else 0.0, 0.95)
	_update_sky(dt)
	tratt.update(dt, player.global_position, _time)
	var gd := gino.global_position.distance_to(player.global_position)
	gino.locomote(0.0, gino.rotation.y, dt)
	if rain_fx:
		rain_fx.global_position = player.cam.global_position + Vector3(0, 10, 0)
	if not _shot.is_empty():
		_shot_tick()
		return
	_interactions(gd)
	ui.set_clock(hour, rain > 0.05)

func _interactions(gino_dist: float) -> void:
	if player.input_locked:
		ui.prompt("")
		return
	if player.vehicle != null:
		ui.prompt("[F / Y]  Get out")
		if Input.is_action_just_pressed("enter_vehicle"):
			_exit_car()
		return
	var near_car: Car = null
	for c in cars:
		if (c as Car).global_position.distance_to(player.global_position) < 3.2:
			near_car = c
	if gino_dist < 2.3:
		ui.prompt("[E / X]  Talk to Gino")
		if Input.is_action_just_pressed("interact"):
			_talk_gino()
	elif near_car:
		ui.prompt("[F / Y]  Get in")
		if Input.is_action_just_pressed("enter_vehicle"):
			_enter_car(near_car)
	else:
		ui.prompt("")

func _talk_gino() -> void:
	player.input_locked = true
	var to := gino.global_position - player.global_position
	player.set_facing(atan2(to.x, to.z))
	gino.rotation.y = atan2(-to.x, -to.z)
	gino.talking = true
	await ui.dialogue(["game_gino_001", "game_renzo_002", "game_gino_003", "game_gino_004"], {"Gino": gino, "Renzo": player.person})
	gino.talking = false
	player.input_locked = false
	SaveGame.set_flag("met_gino", true)
	ui.objective("Take the sedan for a drive around the block — or step into Trattoria Da Marco.")

func _enter_car(c: Car) -> void:
	player.vehicle = c
	c.driver = player
	player.visible = false
	player.collision_layer = 0
	player.collision_mask = 0
	c.start_engine()
	if hour < 6.5 or hour > 18.8:
		c.set_lights(true)

func _exit_car() -> void:
	var c: Car = player.vehicle
	c.driver = null
	c.stop_engine()
	player.vehicle = null
	var side := c.global_transform.basis.x * 1.6
	player.global_position = c.global_position + side + Vector3(0, 0.3, 0)
	player.velocity = Vector3.ZERO
	player.collision_layer = 1
	player.collision_mask = 1
	player.visible = true
	player.set_facing(c.global_rotation.y)

# -------------------------------------------------------------------------- screenshots
const SHOTS := {
	# name: [camera pos, look target, player pos, player facing]
	"ext_trattoria": [Vector3(3.2, 1.85, 1.6), Vector3(-0.4, 2.5, -8.5), Vector3(-1.3, 0.16, -7.0), PI * 0.85],
	"int_trattoria": [Vector3(5.2, 1.72, -9.9), Vector3(-3.5, 1.05, -18.0), Vector3(1.0, 0.17, -12.5), PI * 1.1],
	"wet_street": [Vector3(22.0, 1.55, 2.8), Vector3(-25.0, 3.2, -3.5), Vector3(18.6, 0.02, 1.4), -PI * 0.55],
	"night_street": [Vector3(-14.0, 1.7, 3.6), Vector3(25.0, 3.0, -3.0), Vector3(-9.0, 0.02, 2.5), PI * 0.5],
	"car": [Vector3(-9.0, 1.4, -1.5), Vector3(-14.0, 0.9, -3.8), Vector3(-10.5, 0.16, -6.4), PI * 0.6],
	"people": [Vector3(-14.0, 1.65, -5.2), Vector3(-30.0, 1.3, -7.0), Vector3(-15.2, 0.16, -7.4), PI * 0.4],
	"renzo": [Vector3(3.6, 1.55, -4.9), Vector3(3.5, 1.05, -6.6), Vector3(3.5, 0.16, -6.6), 0.35],
	"overview": [Vector3(30.0, 14.0, 18.0), Vector3(0.0, 2.0, -6.0), Vector3(3.5, 0.16, -6.6), PI],
}

func _setup_shot() -> void:
	var s: Array = SHOTS.get(_shot["shot"], SHOTS["ext_trattoria"])
	player.global_position = s[2]
	player.set_facing(s[3])
	var cam := Camera3D.new()
	cam.name = "ShotCam"
	cam.fov = 62.0
	cam.near = 0.05
	cam.far = 900.0
	add_child(cam)
	cam.look_at_from_position(s[0], s[1], Vector3.UP)
	cam.current = true
	player.cam.current = false
	cam.make_current()
	for p in peds:
		(p as Pedestrian).set_physics_process(true)
	_shot_frames = int(_shot.get("frames", "40"))
	if _shot["shot"] == "people":
		# walk two locals into frame
		var k := 0
		for p in peds:
			if k < 3:
				(p as Pedestrian).global_position = Vector3(-21.0 - k * 2.6, 0.15, -6.6 - (k % 2) * 0.9)
				(p as Pedestrian).target = Vector3(-14.0 + k, 0.15, -6.6 - (k % 2) * 0.9)
			k += 1
	if _shot["shot"] == "car":
		for c in cars:
			if (c as Car).model_name == "1950s-sedan":
				(c as Car).set_lights(true)

func _shot_tick() -> void:
	_shot_frames -= 1
	if _shot_frames % 5 == 0:
		_mem("frame%d t=%.1f" % [_shot_frames, _time])
	if _shot_frames == 0:
		var img := get_viewport().get_texture().get_image()
		var out: String = _shot.get("out", "/workspace/work/so-godot/shot_%s.png" % _shot["shot"])
		img.save_png(out)
		print("SHOT_SAVED ", out)
		get_tree().quit()
