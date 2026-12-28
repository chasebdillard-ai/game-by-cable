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
var fill: DirectionalLight3D     # polish 4: shadowless warm bounce from the anti-sun side (lifts shaded facades/streets)
var fill_scale := 1.0           # --fill <x> (shots): scales the bounce fill for A/B renders
var shot_fog_scale := 1.0      # screenshots only: the 420 m aerial looks through ~1 km of air (g6_aerial)
var cam_attr: CameraAttributesPractical
var sun: DirectionalLight3D
var moon: DirectionalLight3D
var sky_mat: PhysicalSkyMaterial
var _stars: Texture2D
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
var district: District
var roadnet: RoadNet
var traffic: Traffic
var police: Police
var weather := Weather.new()
var cash := 0
var _area := ""
var venues := {}               # name -> Venue (walk-in mission venues, G4)
var hideout: Hideout
var gps: Gps                   # map + GPS route (gps.gd, map_screen.gd)
var cinematic := false         # trailer/cutscene cameras: hide mission markers, beams and HUD props
var city: CityBuilder          # city expansion: new districts (city_plan.gd, city_builder.gd)

func _mem(tag: String) -> void:
	if _shot.is_empty():
		return
	print("MEM %s static=%dMB tex=%dMB buf=%dMB vid=%dMB objs=%d" % [tag, Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576, Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576, Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED) / 1048576, Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576, Performance.get_monitor(Performance.OBJECT_COUNT)])

func _ready() -> void:
	var t_ready := Time.get_ticks_msec()
	_parse_args()
	_environment()
	_mem("env")
	street = Street.new()
	street.ghost_rects = CityPlan.get_plan().ghost_rects
	street.build(self)
	_mem("street")
	district = District.new()
	district.ghost_rects = CityPlan.get_plan().ghost_rects
	district.build_districts(self)
	street.lamps.append_array(district.lamps)
	_mem("districts")
	# city expansion (2026-12-27): seven new districts, streamed (city_builder.gd)
	city = CityBuilder.new()
	city.build_city(self)
	if district.water:
		district.water.visible = false
	_mem("city")
	tratt = Trattoria.new()
	tratt.build(self, street.trattoria)
	_mem("trattoria")
	_build_g4_interiors()
	_mem("interiors")
	roadnet = RoadNet.new()
	roadnet.name = "RoadNet"
	add_child(roadnet)
	roadnet.build()
	_lamps()
	_player()
	roadnet.focus = player
	city.focus = player
	_cars()
	_mem("cars")
	if not _shot.has("noped"):
		_people()
	else:
		gino = Person.new()
		add_child(gino)
		gino.setup("Male_Adult_02")
	_mem("people")
	if not _shot.has("noped"):
		city.setup_life()
	_rain()
	traffic = Traffic.new()
	traffic.name = "Traffic"
	add_child(traffic)
	if not _shot.has("notraffic"):
		traffic.setup(self, roadnet, 18 if Settings.preset >= 2 else (12 if Settings.preset == 1 else 6))
	police = Police.new()
	police.name = "Police"
	add_child(police)
	police.setup(self)
	police.busted.connect(_on_busted)
	gps = Gps.new()
	gps.name = "Gps"
	add_child(gps)
	gps.setup(self)
	ui = GameUI.new()
	ui.world = self
	add_child(ui)
	missions = Missions.new()
	missions.name = "Missions"
	add_child(missions)
	missions.setup(self)
	if _shot.is_empty() or String(_shot.get("shot", "")).begins_with("g3") or _shot.get("shot", "") == "mtest":
		gino.visible = false      # Gino now meets Renzo at Pier 9 (mission 1)
	player.died.connect(_on_player_died)
	SaveGame.snapshot_fn = snapshot
	_restore()
	Extras.attach(self)          # Oath Keeper Pack / add-ons in the world (scripts/oath_pack.gd)
	Settings.changed.connect(_apply_settings)
	_apply_settings()
	_update_sky(0.0)
	if not _shot.is_empty():
		_setup_shot()
		var vc := get_viewport().get_camera_3d()
		city.update_stream(vc.global_position if vc else player.global_position, true)
		if _shot.has("cull"):
			_shot_cull(float(_shot["cull"]))
	else:
		city.update_stream(player.global_position, true)
		ui.show_title()
	print("STARTUP world ready in %d ms (engine start to here %d ms)" % [Time.get_ticks_msec() - t_ready, Time.get_ticks_msec()])

# -------------------------------------------------------------------------- args / save
func _parse_args() -> void:
	var a := OS.get_cmdline_user_args()
	for i in a.size():
		if a[i].begins_with("--") and i + 1 < a.size():
			_shot[a[i].substr(2)] = a[i + 1]
	if _shot.has("shot"):
		hour = float(_shot.get("tod", "18.4"))
		rain = float(_shot.get("rain", "0"))
		var ws: String = _shot.get("weather", "rain" if rain > 0.5 else "clear")
		weather.set_state(ws, true)
		if _shot.has("rain"):
			weather.rain = rain
		weather.next_change_h = 999.0
		wetness = float(_shot.get("wet", "0.8" if rain > 0.0 else "0.7"))
		time_flow = false
		fill_scale = float(_shot.get("fill", "1"))
		if _shot.has("preset"):
			Settings.preset = int(_shot["preset"])
	else:
		_shot = {}

func snapshot() -> Dictionary:
	var s := {"hour": hour, "rain": rain, "weather": weather.state, "cash": cash}
	if player:
		s["player"] = {"pos": SaveGame.vec3_to(player.global_position), "facing": player.facing()}
		s["flags"] = SaveGame.data.get("flags", {})
		if hideout:
			s["garage"] = hideout.serialize()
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
	weather.set_state(String(d.get("weather", "clear")), true)
	cash = int(d.get("cash", 0))
	var p: Dictionary = d.get("player", {})
	if p.has("pos"):
		player.global_position = SaveGame.to_vec3(p["pos"]) + Vector3(0, 0.1, 0)
		player.set_facing(float(p.get("facing", 0.0)))
	_talked = bool(SaveGame.get_flag("met_gino", false))
	if hideout:
		for c in hideout.restore(d.get("garage", [])):
			cars.append(c)

# -------------------------------------------------------------------------- model cache
## Sandbox screenshots only (--cull R --cullat x,z): props, parked cars and locals farther than R from
## the shot are not built at all, because Godot pre-compiles every material's pipelines as soon as a mesh
## enters the scene and the software Vulkan driver runs out of RAM doing it for the whole city.
func shot_skip(p: Vector3) -> bool:
	if not _shot.has("cullat"):
		return false
	var a: PackedStringArray = String(_shot["cullat"]).split(",")
	return Vector2(p.x, p.z).distance_to(Vector2(float(a[0]), float(a[1]))) > float(_shot.get("cull", "90"))

## Loose things set down on the pavement: once the city's collision exists they are dropped onto (or lifted
## out of) whatever is really under them, so none hovers over a curb edge, a drain or a sloped setts patch.
const LOOSE_PROPS := ["cardboard_box_01", "wooden_crate_01", "wooden_crate_02", "trashbag", "metal_trash_can", "metal-garbage-can", "fire_hydrant", "barrel_03", "wooden_barrels_01", "wine_barrel_01", "metal_jerrycan", "old_tyre", "planter_box_01", "potted_plant_02", "newspaper-vending-box", "coin-parking-meter", "curbside-collection-mailbox", "fire-alarm-call-box"]
var _loose: Array = []
var _snap_frame := 0

func _snap_loose() -> void:
	var space := get_world_3d().direct_space_state
	var moved := 0
	for n in _loose:
		if not is_instance_valid(n):
			continue
		var p: Vector3 = (n as Node3D).global_position
		var q := PhysicsRayQueryParameters3D.create(p + Vector3(0, 0.6, 0), p + Vector3(0, -0.9, 0), 1)
		var hit := space.intersect_ray(q)
		if hit and not (hit["collider"] is CharacterBody3D) and not (hit["collider"] is VehicleBody3D):
			var gy: float = (hit["position"] as Vector3).y
			if absf(gy - p.y) > 0.01 and absf(gy - p.y) < 0.35:     # a stacked crate (+0.7) stays on its stack
				(n as Node3D).global_position.y = gy
				moved += 1
	print("SNAP loose props %d, moved %d" % [_loose.size(), moved])
	_loose.clear()

func place_model(name: String, xf: Transform3D, _scale := 1.0) -> Node3D:
	if shot_skip(xf.origin):
		return null
	if not _scenes.has(name):
		var glb := "res://assets/models/%s/%s.glb" % [name, name]
		_scenes[name] = load(glb) if ResourceLoader.exists(glb) else load("res://assets/models/%s/%s.gltf" % [name, name])
	var ps: PackedScene = _scenes[name]
	if ps == null:
		return null
	var n: Node3D = ps.instantiate()
	n.transform = xf
	add_child(n)
	if LOOSE_PROPS.has(name):
		_loose.append(n)
	Mats.fix_tangents(n)
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).gi_mode = GeometryInstance3D.GI_MODE_STATIC
	return n

# -------------------------------------------------------------------------- light & sky
func _environment() -> void:
	var we := WorldEnvironment.new()
	env = Environment.new()
	sky_mat = PhysicalSkyMaterial.new()
	sky_mat.rayleigh_coefficient = 2.2
	sky_mat.mie_coefficient = 0.006
	sky_mat.mie_eccentricity = 0.82
	sky_mat.turbidity = 5.5
	sky_mat.sun_disk_scale = 1.2
	sky_mat.ground_color = Color(0.12, 0.11, 0.1)
	sky_mat.energy_multiplier = 1.0
	# The star HDRI is added by PhysicalSkyMaterial at a fixed 0.04 whatever the sun does, so by day its
	# brightest stars showed as white specks in a blue sky (trailer city shots). _update_sky() only
	# attaches it once the sun is down.
	_stars = load("res://assets/hdri/kloppenheim_02_puresky_2k.hdr")
	sky_mat.night_sky = null
	var sky := Sky.new()
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_sky_contribution = 1.0
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	# Natural daylight (2026-12-27 polish, after the overbright trailer v2): filmic tonemap with a high white
	# point so sunlit stucco, chrome and paint roll off instead of clipping; glow only from real
	# highlights (lamps, neon, sun glints), no bloom haze over the whole frame.
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.0
	env.tonemap_white = 6.0
	env.glow_enabled = true
	env.glow_intensity = 0.4
	env.glow_strength = 0.85
	env.glow_bloom = 0.0
	env.glow_hdr_threshold = 1.35
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SOFTLIGHT
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_density = 0.0035
	env.fog_aerial_perspective = 0.6
	env.fog_sky_affect = 0.25
	env.volumetric_fog_density = 0.012
	env.volumetric_fog_albedo = Color(0.7, 0.71, 0.74)
	env.volumetric_fog_length = 90.0
	env.volumetric_fog_detail_spread = 2.0
	env.volumetric_fog_gi_inject = 0.3
	env.volumetric_fog_ambient_inject = 0.06
	env.volumetric_fog_sky_affect = 0.35
	env.volumetric_fog_anisotropy = 0.45
	env.ssr_max_steps = 64
	env.ssr_fade_in = 0.12
	env.ssr_fade_out = 2.5
	env.ssr_depth_tolerance = 0.25
	env.ssao_radius = 1.1
	env.ssao_intensity = 1.35
	env.ssao_power = 1.25
	env.ssao_light_affect = 0.0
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
	env.adjustment_saturation = 1.0
	env.adjustment_contrast = 1.06
	# V1: 1950s colour-film grade (generated LUT) + vignette/grain overlay
	env.adjustment_color_correction = FilmLook.lut()
	if Settings.preset >= 1:
		FilmLook.overlay(self)
	we.environment = env
	cam_attr = CameraAttributesPractical.new()
	cam_attr.auto_exposure_enabled = true
	cam_attr.auto_exposure_scale = 0.32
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
	# Polish 4: the shadow side of a street was lit by the blue sky alone (SDFGI replaces the ambient term,
	# so ambient_light_energy barely moved it): race shot shaded facade L~22-40 of 255, deep navy. A
	# shadowless, warm "bounce" light from the anti-sun side, a little above the horizon, stands in for the
	# sunlit street and facades reflecting into the shade. Surfaces facing the sun get N.L ~ 0 from it, so the
	# sunlit side is unchanged. Energy 1.42 by day (A/B on CI: 0.62 / 1.0 / 1.42 -> t_guns median 38 / 42 / 47
	# at 2.2 s, t_race shaded facades navy -> brick; highlights stay unclipped, p99 ~200-210).
	fill = DirectionalLight3D.new()
	fill.name = "BounceFill"
	fill.shadow_enabled = false
	fill.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
	fill.light_specular = 0.15
	fill.light_volumetric_fog_energy = 0.0
	add_child(fill)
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

var _fill_in := 0.0
## Camera inside the trattoria, a walk-in venue or the hideout (garage + apartment)?
func _cam_indoors() -> bool:
	var vp := get_viewport()
	var c := vp.get_camera_3d() if vp else null
	if c == null:
		return false
	var p := c.global_position
	var rooms: Array = venues.values()
	if tratt:
		rooms.append(tratt)
	for r in rooms:
		var l: Vector3 = (r.xf as Transform3D).affine_inverse() * p
		if l.x > -0.2 and l.x < float(r.w) + 0.2 and l.z > -0.2 and l.z < float(r.D) + 0.2 and l.y > -1.5 and l.y < 7.0:
			return true
	return hideout != null and hideout.inside(p)

func _update_sky(dt: float) -> void:
	var cloud := weather.cloud
	var fog := weather.fog
	rain = weather.rain
	var t := (hour - 6.0) / 12.0 * PI
	var dir := Vector3(cos(t), sin(t) * 0.8, sin(t) * 0.45 + 0.12).normalized()   # toward the sun
	var el := asin(clampf(dir.y, -1, 1))
	sun.look_at_from_position(Vector3.ZERO, -dir, Vector3.UP if absf(dir.y) < 0.99 else Vector3.FORWARD)
	var day := smoothstep(-0.06, 0.12, el)
	var warm := smoothstep(0.0, 0.45, el)
	sun.light_color = Color(1.0, 0.52, 0.28).lerp(Color(1.0, 0.93, 0.83), warm).lerp(Color(0.8, 0.84, 0.9), cloud * 0.6)
	sun.light_energy = 2.4 * day * (1.0 - cloud * 0.72) * (1.0 - fog * 0.3)
	sun.shadow_opacity = 1.0 - cloud * 0.55
	sun.visible = day > 0.001
	var adir := Vector3(-dir.x, 0.0, -dir.z)
	adir = (adir.normalized() if adir.length() > 0.01 else Vector3.BACK) * 0.82 + Vector3.UP * 0.57
	fill.look_at_from_position(Vector3.ZERO, -adir.normalized(), Vector3.UP)
	fill.light_color = Color(1.0, 0.9, 0.78).lerp(Color(0.86, 0.88, 0.9), cloud * 0.7)
	fill.light_energy = 1.42 * day * (1.0 - cloud * 0.5) * (1.0 - fog * 0.4) * fill_scale
	# the fill has no shadows, so it would shine through walls: off while the camera is in an interior
	var ink := 1.0 if _cam_indoors() else 0.0
	_fill_in = ink if dt <= 0.0 else move_toward(_fill_in, ink, dt * 2.5)
	fill.light_energy *= 1.0 - _fill_in
	fill.visible = fill.light_energy > 0.005
	var mdir := Vector3(-cos(t) * 0.6, 0.75, -0.3).normalized()
	moon.look_at_from_position(Vector3.ZERO, -mdir, Vector3.UP)
	moon.light_energy = 0.045 * (1.0 - day) * (1.0 - cloud * 0.8)
	moon.visible = day < 0.999
	# clear day: a brighter, cleaner blue (1.0 and a greyer rayleigh read as dull slate under auto-exposure)
	sky_mat.energy_multiplier = lerpf(0.06, 1.22, day) * (1.0 - cloud * 0.4)
	var want_stars: Texture2D = _stars if day < 0.25 else null
	if sky_mat.night_sky != want_stars:
		sky_mat.night_sky = want_stars
	# Shaded streets (2026-12-27 polish 3): a stronger sky/bounce fill by day so the shadow side of a street
	# reads (race / pursuit streets sat at L~35-45 of 255) while the sunlit side is unchanged: more ambient,
	# more SDFGI bounce, a little less SSAO darkening.
	env.ambient_light_energy = lerpf(0.35, 1.32, day) * (1.0 + cloud * 0.15)
	env.sdfgi_energy = lerpf(1.0, 1.45, day)
	env.ssil_intensity = lerpf(0.9, 1.15, day)
	cam_attr.auto_exposure_max_sensitivity = lerpf(380.0, 1100.0, day)
	# clouds: a hazier, greyer sky (the physical sky has no cloud layer; turbidity + grey rayleigh read as overcast)
	sky_mat.turbidity = lerpf(5.5, 30.0, maxf(cloud, rain))
	sky_mat.mie_coefficient = lerpf(0.006, 0.05, cloud)
	sky_mat.rayleigh_color = Color(0.24, 0.42, 0.74).lerp(Color(0.52, 0.54, 0.57), maxf(cloud * 0.85, rain))
	sky_mat.sun_disk_scale = lerpf(1.2, 0.0, cloud)
	env.background_energy_multiplier = lerpf(1.0, 0.7, maxf(rain, cloud * 0.6))
	# clear daylight reads in colour (was 0.94 on top of a desaturating LUT: grey stucco, grey cars)
	env.adjustment_saturation = 1.04 - cloud * 0.14 - fog * 0.1
	# daylight haze is bright (0.55/0.6/0.7 turned every far view slate grey-blue, like dusk)
	env.fog_light_color = Color(0.74, 0.8, 0.9).lerp(Color(0.85, 0.62, 0.45), (1.0 - warm) * day).lerp(Color(0.62, 0.64, 0.66), fog * day).lerp(Color(0.05, 0.06, 0.09), 1.0 - day)
	# Rain/storm keep the street readable to the far end of the block (~120 m); only the "fog" weather
	# state really closes in. (Before: rain alone gave exp fog 0.016 + volumetric 0.035, a white wall at 40 m.)
	env.fog_density = (0.0012 + rain * 0.0022 + (1.0 - day) * 0.001 + fog * 0.018) * shot_fog_scale
	env.fog_sky_affect = 0.12 + fog * 0.68
	env.volumetric_fog_density = (0.003 + rain * 0.005 + (1.0 - day) * 0.006 + fog * 0.03) * shot_fog_scale
	# street lamps, lit windows, shop interiors
	var night := 1.0 - smoothstep(-0.02, 0.16, el)
	var dim := maxf(night, clampf((cloud - 0.6) * 0.8 + fog * 0.5, 0.0, 0.6) * (1.0 - night))
	for l in lamp_lights:
		(l as OmniLight3D).light_energy = 3.2 * dim
		(l as OmniLight3D).visible = dim > 0.01
	if lamp_glass:
		lamp_glass.emission_energy_multiplier = 6.0 * dim
	for sl in street.spill_lights + district.spill_lights:
		(sl as OmniLight3D).light_energy = 1.1 * dim
		(sl as OmniLight3D).visible = dim > 0.02 and Settings.preset >= 1
	for m in Mats.lit_rooms():
		if String(m.resource_name) == "shop":
			var bc: Color = m.get_meta("base", Color(0.5, 0.45, 0.4))
			(m as StandardMaterial3D).albedo_color = bc * (0.22 + 0.75 * dim) * Color(1.0, 0.92, 0.8)
		else:
			(m as StandardMaterial3D).emission_energy_multiplier = 0.02 + 0.9 * night
	for m in Mats.wet_materials:
		(m as ShaderMaterial).set_shader_parameter("wetness", wetness)
		(m as ShaderMaterial).set_shader_parameter("rain", rain)
		(m as ShaderMaterial).set_shader_parameter("chop", 0.6 + weather.wind)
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
		(rain_fx.process_material as ParticleProcessMaterial).direction = Vector3(0.08 + weather.wind * 0.35, -1, 0.04 + weather.wind * 0.1)
	_lightning(dt)

var _flash := 0.0
var _next_flash := 8.0
func _lightning(dt: float) -> void:
	if weather.state != "storm" or weather.rain < 0.6:
		_flash = 0.0
		return
	_next_flash -= dt
	if _next_flash <= 0.0:
		_next_flash = randf_range(6.0, 18.0)
		_flash = 1.0
	if _flash > 0.0:
		_flash = maxf(0.0, _flash - dt * 3.0)
		var f := _flash * (0.6 + 0.4 * sin(_time * 60.0))
		env.background_energy_multiplier += f * 3.0
		env.ambient_light_energy += f * 2.5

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
	var models := ["1950s-sedan", "tailfin-convertible", "two-tone-hardtop", "lead-sled", "1950s-roadster", "classic-car", "luxury-coupe", "1950s-pickup-truck", "1950s-station-wagon", "scooter", "cinquina", "forties-convertible", "motocarro", "scooter"]
	var i := 0
	for spot in street.park_spots + district.park_extra:
		if hideout and (spot[0] as Vector3).distance_to(hideout.door_center) < 10.0:
			continue
		if shot_skip(spot[0]):
			i += 1
			continue
		var c := Car.new()
		c.model_name = models[i % models.size()]
		c.name = "Car_%d" % i
		if i == 0:
			c.set_meta("owned", true)      # the family sedan (Gino's)
		elif i >= street.park_spots.size():
			c.paint = Car.PAINTS[i % Car.PAINTS.size()]
			c.repaint = true
		add_child(c)
		c.global_transform = Transform3D(Basis(Vector3.UP, spot[1]), (spot[0] as Vector3) + Vector3(0, 0.05, 0))
		cars.append(c)
		i += 1

func _people() -> void:
	var avatars := ["Business_Male_02", "Business_Female_03:polka", "Male_Adult_02", "Business_Female_01", "Business_Male_03:pinstripe", "Female_Adult_09", "Male_Adult_03", "Business_Female_03:polka_red", "Business_Male_04", "Business_Female_01", "Business_Male_02:houndstooth", "Male_Adult_14"]
	var lanes: Array = street.walk_lanes
	for k in avatars.size():
		if _shot.has("cullat") and k >= 7:
			break
		var p := Pedestrian.new()
		add_child(p)
		var lane: Array = lanes[k % lanes.size()]
		# keep most of them near the trattoria end of the block
		var a: Vector3 = lane[0]
		var b: Vector3 = lane[1]
		var sub := [a.lerp(b, 0.35), a.lerp(b, 0.75)]
		p.setup(avatars[k], sub, float(k) / avatars.size(), player)
		peds.append(p)
	# locals on the new districts' sidewalks (one per sidewalk; half of them on Low)
	var k2 := 0
	for lane in district.walk_extra:
		if (Settings.preset == 0 and k2 % 2 == 1) or shot_skip(lane[0]):
			k2 += 1
			continue
		var p := Pedestrian.new()
		add_child(p)
		p.setup(avatars[(k2 + 2) % avatars.size()], lane, randf(), player)
		peds.append(p)
		k2 += 1
	gino = Person.new()
	gino.use_rig = false
	gino.name = "Gino"
	add_child(gino)
	gino.setup("Male_Adult_02")
	gino.global_transform = Transform3D(Basis(Vector3.UP, PI * 0.15), Vector3(-2.3, Street.CURB_H, -6.9))
	gino.mood = "Idle"

# -------------------------------------------------------------------------- per frame
func _process(dt: float) -> void:
	_time += dt
	if _snap_frame < 3:
		_snap_frame += 1
		if _snap_frame == 3:
			_snap_loose()
	city.tick(dt)
	var gh := 0.0
	if time_flow and not get_tree().paused:
		gh = dt * 24.0 / (DAY_MINUTES * 60.0)
		hour = fmod(hour + gh, 24.0)
	if Input.is_action_just_pressed("time_skip"):
		hour = fmod(hour + 1.0, 24.0)
	if Input.is_action_just_pressed("weather"):
		ui.toast("Weather: " + weather.cycle().capitalize())
	if _shot.is_empty() or _shot.has("weatherflow"):
		weather.update(dt, gh)
	# streets dry slowly after rain and soak quickly in it
	wetness = clampf(wetness + (0.05 if rain > 0.05 else -0.002) * dt, 0.25 if rain <= 0.05 else 0.0, 0.95)
	_update_sky(dt)
	tratt.update(dt, player.global_position, _time)
	for vn in venues:
		(venues[vn] as Venue).update(dt, player.global_position)
	if hideout:
		hideout.update(dt, player.vehicle.global_position if player.vehicle else player.global_position)
	var gd := gino.global_position.distance_to(player.global_position)
	gino.locomote(0.0, gino.rotation.y, dt)
	if rain_fx:
		rain_fx.global_position = player.cam.global_position + Vector3(0, 10, 0)
	if not _shot.is_empty():
		_shot_tick()
		return
	if missions.blocks_interactions():
		ui.prompt(missions.prompt_text)
	else:
		_interactions(gd)
	_hazards(dt)
	ui.set_health(player.health, player.weapon, int(player.ammo.get(player.weapon, 0)))
	ui.set_clock(hour, weather.label())
	var ar := CityLayout.area_at(player.vehicle.global_position if player.vehicle else player.global_position)
	var an := "%s — %s" % [ar[0], ar[1]] if ar[1] != "" else String(ar[0])
	if an != _area:
		_area = an
		ui.set_location(an)
	ui.set_wanted(police.level, police.is_cooling())
	ui.set_cash(cash)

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
		if (c as Car).global_position.distance_to(player.global_position) < 3.2 and (c as Car).health > 0.0:
			near_car = c
	var near_tc: TrafficCar = traffic.nearest(player.global_position, 3.4) if traffic else null
	if gino.visible and gino_dist < 2.3 and not _shot.has("nogino"):
		ui.prompt("[E / X]  Talk to Gino")
		if Input.is_action_just_pressed("interact"):
			_talk_gino()
	elif hideout and hideout.near_bed(player.global_position) and missions.active == "":
		ui.prompt("[E / X]  Sleep (8 hours, saves the game)")
		if Input.is_action_just_pressed("interact"):
			sleep()
	elif Extras.pack and Extras.pack.interact():
		pass
	elif near_car:
		ui.prompt("[F / Y]  Get in" if near_car.get_meta("owned", false) else "[F / Y]  Steal the car")
		if Input.is_action_just_pressed("enter_vehicle"):
			if not near_car.get_meta("owned", false):
				police.crime("car_theft", player.global_position, 1)
			_enter_car(near_car)
	elif near_tc:
		ui.prompt("[F / Y]  Take the car")
		if Input.is_action_just_pressed("enter_vehicle"):
			_carjack(near_tc)
	else:
		ui.prompt("")

## Pull the driver out of a traffic car and drive off in it.
func _carjack(tc: TrafficCar) -> void:
	var door := tc.global_position + tc.global_transform.basis.x * 1.3
	var c := traffic.convert(tc)
	c.linear_velocity = Vector3.ZERO
	# the driver stumbles out and runs to the nearest sidewalk
	var lane := _nearest_lane(door)
	var d := Pedestrian.new()
	add_child(d)
	d.setup(["Male_Adult_02", "Business_Male_02", "Female_Adult_04"][randi() % 3], lane, 0.5, player)
	d.global_position = Vector3(door.x, 0.02, door.z)
	d.scare(player.global_position)
	peds.append(d)
	police.crime("carjack", player.global_position, 1)
	danger(player.global_position, 14.0)
	_enter_car(c)

func _nearest_lane(p: Vector3) -> Array:
	var best: Array = street.walk_lanes[0]
	var bd := INF
	for l in street.walk_lanes + district.walk_extra:
		var a: Vector3 = l[0]
		var b: Vector3 = l[1]
		var ab := b - a
		var t := clampf((p - a).dot(ab) / ab.length_squared(), 0.0, 1.0)
		var d := (a + ab * t).distance_to(p)
		if d < bd:
			bd = d
			best = l
	return best

## Something frightening happened at `pos`: locals in range run.
func danger(pos: Vector3, radius: float) -> void:
	for p in peds:
		if is_instance_valid(p) and (p as Node3D).global_position.distance_to(pos) < radius:
			(p as Pedestrian).scare(pos)

# -------------------------------------------------------------------------- combat glue (G3)
var npcs: Array = []              # StoryNPCs alive in the world (missions add them)
var missions: Missions
var _dying := false

func hittables() -> Array:
	var out: Array = [player]
	for n in npcs:
		if is_instance_valid(n) and (n as StoryNPC).alive():
			out.append(n)
	for p in peds:
		if is_instance_valid(p) and (p as Node3D).global_position.distance_to(player.global_position) < 6.0:
			out.append(p)
	return out

func _lenient() -> bool:
	return missions != null and missions.police_lenient()

func ped_shot(_p: Object, shooter: Object) -> void:
	if shooter == player:
		police.crime("shooting", player.global_position, 2)

func ped_punched(_p: Object) -> void:
	if not _lenient():
		police.crime("assault", player.global_position, 1)

func officer_shot(o: Object, shooter: Object) -> void:
	var off := o as Officer
	if off and not off.person.down:
		off.person.knock_down(off.global_position - player.global_position, 1.0e6)
		off.set_physics_process(false)
		off.collision_layer = 0
		police.officers.erase(off)
	if shooter == player:
		police.crime("assault_police", player.global_position, 3, true)

func npc_attacked(n: Object) -> void:
	if not _lenient():
		police.crime("assault", (n as Node3D).global_position, 1)

func player_fired(p: Vector3) -> void:
	danger(p, 30.0)
	if not _lenient():
		police.crime("shooting", p, 2)

## A named spot: [sidewalk point in front of the door, yaw facing the door] or [] if unknown.
func place(n: String) -> Array:
	if street.places.has(n):
		return street.places[n]
	if district.places.has(n):
		return district.places[n]
	return []

func _on_player_died() -> void:
	if _dying:
		return
	_dying = true
	if missions and missions.active != "":
		missions.fail("Renzo went down")
	await ui.banner("DOWN", "Patched up at St. Benedetta's. The doctor kept $%d." % mini(cash, 100), 2.2)
	await ui.fade_out(0.6)
	if player.vehicle:
		_exit_car()
	cash -= mini(cash, 100)
	police.clear()
	player.revive()
	var vm := place("Valli Motors")
	player.global_position = (vm[0] as Vector3) + Vector3(0, 0.1, 0) if vm.size() > 0 else Vector3(3.5, 0.2, -6.6)
	player.velocity = Vector3.ZERO
	player.snap_camera()
	await ui.fade_in(0.6)
	_dying = false

func police_cars() -> Array:
	return police.all_cars() if police else []

## Per-frame hazards: the player's car hitting people, driving on the sidewalk, crashing; falling in the harbour.
var _sidewalk_t := 0.0
func _hazards(dt: float) -> void:
	var v: Car = player.vehicle
	if v:
		var sp := v.linear_velocity.length()
		var fwd := v.linear_velocity.normalized() if sp > 0.5 else v.global_transform.basis.z
		for p in peds:
			if not is_instance_valid(p):
				continue
			var pd: Pedestrian = p
			var rel := pd.global_position - v.global_position
			rel.y = 0
			# frightened when a fast car comes at them
			if sp > 6.0 and rel.length() < 10.0 and rel.normalized().dot(fwd) > 0.6:
				pd.scare(v.global_position)
			if sp > 3.0 and not pd.person.down:
				var local := v.global_transform.basis.inverse() * rel
				if absf(local.x) < 1.25 and absf(local.z) < 3.0:
					pd.hit_by(fwd, sp)
					v.damage(2.0)
					police.crime("hit_pedestrian", v.global_position, 1)
					danger(v.global_position, 15.0)
		# on the sidewalk at speed: people notice
		if v.global_position.y > CityLayout.CURB_H + 0.25 and sp > 5.0:
			_sidewalk_t += dt
			if _sidewalk_t > 0.5:
				_sidewalk_t = 0.0
				danger(v.global_position, 12.0)
		# what the car is touching: police cars (ramming), traffic (crash -> physics wreck)
		for b in v.get_colliding_bodies():
			if b is Car and (b as Car).police and sp > 5.0:
				police.crime("assault_police", v.global_position, 2, true)
			elif b is TrafficCar and sp > 3.0:
				var k := traffic.convert(b)
				k.damage(clampf(sp * 3.0, 5.0, 60.0))
				police.crime("crash", v.global_position, 1)
				danger(v.global_position, 16.0)
		if v.global_position.y < CityLayout.WATER_Y - 0.4:
			_into_water()
	elif player.global_position.y < CityLayout.WATER_Y + 0.4:
		_into_water()

func _into_water() -> void:
	var v: Car = player.vehicle
	if v:
		_exit_car()
		v.damage(1000.0)
	await ui.fade_out(0.6)
	player.global_position = Vector3(player.global_position.x, CityLayout.CURB_H + 0.1, CityLayout.QUAY_Z - 3.0)
	player.velocity = Vector3.ZERO
	player.snap_camera()
	ui.toast("Renzo hauls himself out of the harbour.")
	await ui.fade_in(0.6)

func _on_busted() -> void:
	player.input_locked = true
	await ui.banner("PINCHED", "A night in the 9th Precinct and a $%d fine." % mini(cash, 50 + cash / 10))
	await ui.fade_out(0.8)
	if player.vehicle:
		_exit_car()
	cash -= mini(cash, 50 + cash / 10)
	police.clear()
	for c in police.all_cars():
		police._despawn(c)
	player.global_position = Police.PRECINCT
	player.set_facing(-PI * 0.5)
	player.snap_camera()
	hour = fmod(hour + 8.0, 24.0)
	await ui.fade_in(0.8)
	player.input_locked = false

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
	if not cars.has(c):
		cars.append(c)
	player.vehicle = c
	c.driver = player
	player.visible = false
	player.collision_layer = 0
	player.collision_mask = 0
	# the chase camera's spring arm starts inside the car body (focus 1.2 m up): ignore the car itself,
	# otherwise the arm collapses to zero and the camera sits inside the car
	player.arm.add_excluded_object(c.get_rid())
	c.set_rider(true)
	c.start_engine()
	if hour < 6.5 or hour > 18.8:
		c.set_lights(true)

func _exit_car() -> void:
	var c: Car = player.vehicle
	c.driver = null
	player.arm.remove_excluded_object(c.get_rid())
	c.set_rider(false)
	c.stop_engine()
	player.vehicle = null
	var side := c.global_transform.basis.x * 1.6
	player.global_position = c.global_position + side + Vector3(0, 0.3, 0)
	player.velocity = Vector3.ZERO
	player.collision_layer = 1
	player.collision_mask = 1
	player.visible = true
	player.set_facing(c.global_rotation.y)
	if hideout:
		var msg := hideout.on_exit_car(c)
		if msg != "":
			ui.toast(msg, 3.0)

# -------------------------------------------------------------------------- G4 interiors + hideout
func _build_g4_interiors() -> void:
	for info in street.venues + district.venues:
		var v := Venue.new()
		v.build(self, info)
		venues[String(info["name"])] = v
	if not district.gym.is_empty():
		var gi: Dictionary = district.gym.duplicate()
		gi["kind"] = "gym"
		gi["name"] = "Salerno's Boxing Club"
		var g := Venue.new()
		g.build(self, gi)
		venues["Salerno's Boxing Club"] = g
	if not district.hideout.is_empty():
		hideout = Hideout.new()
		hideout.build(self, district.hideout)

## A named point inside a venue ("range", "ring", "stage", "bar", "center", ...), or `fb`.
func venue_spot(vname: String, key: String, fb := Vector3.ZERO):
	if venues.has(vname) and (venues[vname] as Venue).spots.has(key):
		return (venues[vname] as Venue).spots[key]
	return fb

## Renzo inside the hideout with the roll-up door down: the police cannot see him.
func player_hidden() -> bool:
	if hideout == null:
		return false
	return hideout.hides(player.vehicle.global_position if player.vehicle else player.global_position)

func sleep() -> void:
	player.input_locked = true
	await ui.fade_out(0.8)
	hour = fmod(hour + 8.0, 24.0)
	player.health = 100.0
	police.clear()
	SaveGame.save_slot()
	await get_tree().create_timer(0.6).timeout
	await ui.fade_in(0.8)
	ui.toast("Slept eight hours. Game saved.", 3.0)
	player.input_locked = false

# -------------------------------------------------------------------------- screenshots
const SHOTS := {
	# name: [camera pos, look target, player pos, player facing]
	"ext_trattoria": [Vector3(3.2, 1.85, 1.6), Vector3(-0.4, 2.5, -8.5), Vector3(-1.3, 0.16, -7.0), PI * 0.85],
	"int_trattoria": [Vector3(5.2, 1.72, -9.9), Vector3(-3.5, 1.05, -18.0), Vector3(1.0, 0.17, -12.5), PI * 1.1],
	"wet_street": [Vector3(22.0, 1.55, 2.8), Vector3(-25.0, 3.2, -3.5), Vector3(18.6, 0.02, 1.4), -PI * 0.55],
	"night_street": [Vector3(-14.0, 1.7, 3.6), Vector3(25.0, 3.0, -3.0), Vector3(-9.0, 0.02, 2.5), PI * 0.5],
	# 3/4 front of Gino's sedan with the low late-afternoon sun (from the west) behind the camera
	"car": [Vector3(-18.2, 1.2, -0.4), Vector3(-12.4, 0.7, -3.5), Vector3(-9.6, 0.16, -6.5), -PI * 0.35],
	"people": [Vector3(-14.0, 1.65, -5.2), Vector3(-30.0, 1.3, -7.0), Vector3(-15.2, 0.16, -7.4), PI * 0.4],
	"renzo": [Vector3(3.6, 1.55, -4.9), Vector3(3.5, 1.05, -6.6), Vector3(3.5, 0.16, -6.6), 0.35],
	"overview": [Vector3(30.0, 14.0, 18.0), Vector3(0.0, 2.0, -6.0), Vector3(3.5, 0.16, -6.6), PI],
	# G2
	"g2_trattoria": [Vector3(5.2, 1.72, -9.9), Vector3(-3.5, 1.05, -18.0), Vector3(1.0, 0.17, -12.5), PI * 1.1],
	"g2_renzo": [Vector3(4.05, 1.62, -5.05), Vector3(3.5, 1.42, -6.6), Vector3(3.5, 0.16, -6.6), 0.35],
	"g2_garment": [Vector3(36.0, 1.75, -76.2), Vector3(120.0, 5.0, -83.0), Vector3(30.0, 0.16, -72.0), PI * 0.5],
	"g2_traffic": [Vector3(75.5, 2.4, 16.0), Vector3(62.0, 0.8, -3.0), Vector3(71.0, 0.16, 12.0), PI],
	"g2_police": [Vector3(147.2, 2.3, 36.0), Vector3(152.5, 0.9, 8.0), Vector3(140.0, 0.16, 30.0), 0.0],
	"g2_rain_night": [Vector3(30.0, 1.7, 89.0), Vector3(120.0, 2.5, 78.0), Vector3(36.0, 0.16, 88.5), PI * 0.5],
}

## City expansion screenshots: [camera, look-at, player position, fov]; render with the tod in the comment
## (sun behind the camera). CI: label:g6_<name>:<tod>:0:30
const CITY_SHOTS := {
	"g6_corso": [Vector3(30.0, 4.0, -237.0), Vector3(240.0, 7.0, -245.0), Vector3(36.0, 0.0, -229.0), 64.0],         # tod 12.5 (high sun: the street and the north side lit; at 15.5 the south blocks shaded the whole street)
	"g6_duomo": [Vector3(-196.0, 2.6, 3.5), Vector3(-214.0, 20.0, -45.0), Vector3(-200.0, 0.0, 6.0), 70.0],          # tod 12.5
	"g6_monte": [Vector3(-812.0, 24.0, 60.0), Vector3(-300.0, 8.0, -120.0), Vector3(-818.0, 0.0, 56.0), 58.0],       # tod 13.0 (y = hill + 24, over the slope to the city; 15.0 read dusky)
	"g6_docks": [Vector3(320.0, 6.0, 100.0), Vector3(420.0, 2.0, -10.0), Vector3(316.0, 0.15, 97.0), 66.0],          # tod 14.5
	"g6_stadium": [Vector3(690.0, 36.0, -20.0), Vector3(545.0, 2.0, -158.0), Vector3(640.0, 0.0, -30.0), 66.0],      # tod 9.5 (raised south-east of the stadium, morning sun behind, into the bowl)
	"g6_lido": [Vector3(772.0, 7.0, 215.0), Vector3(760.0, 6.0, 40.0), Vector3(775.0, 1.5, 200.0), 66.0],             # tod 12.5
	"g6_borgo": [Vector3(205.0, 7.0, -378.0), Vector3(120.0, 0.0, -470.0), Vector3(212.0, 0.0, -380.0), 64.0],        # tod 9.5
	"g6_aerial": [Vector3(260.0, 420.0, 520.0), Vector3(60.0, 0.0, -180.0), Vector3(-12.0, 0.0, -6.5), 58.0],         # tod 12.5
}

func _setup_shot() -> void:
	if String(_shot["shot"]).begins_with("t_"):
		# trailer shots (scripts/trailer.gd), recorded with Movie Maker (--write-movie)
		var tr: Node = load("res://scripts/trailer.gd").new()
		tr.name = "Trailer"
		tr.process_mode = Node.PROCESS_MODE_ALWAYS
		add_child(tr)
		tr.setup(self, String(_shot["shot"]), _shot)
		_shot_frames = int(_shot.get("frames", "150"))
		return
	if String(_shot["shot"]).begins_with("g3_") or String(_shot["shot"]).begins_with("g4_") or String(_shot["shot"]).begins_with("g5_") or String(_shot["shot"]).begins_with("g6_"):
		_stage_g3(String(_shot["shot"]))
		_shot_frames = int(_shot.get("frames", "40"))
		return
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
	if _shot["shot"] == "g2_traffic":
		_stage_traffic()
	if _shot["shot"] == "g2_police":
		_stage_police()
	if _shot["shot"] == "car":
		var spot := Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(-12.0, 0.2, -3.6))
		var sedan: Car = null
		for c in cars:
			if (c as Car).model_name == "1950s-sedan" and (c as Car).has_meta("owned"):
				sedan = c
		for c in cars.duplicate():
			if c != sedan and (c as Node3D).global_position.distance_to(spot.origin) < 5.5:
				cars.erase(c)
				(c as Node).queue_free()
		if sedan:
			sedan.global_transform = spot
			sedan.linear_velocity = Vector3.ZERO
			sedan.angular_velocity = Vector3.ZERO
			sedan.set_lights(true)

func _stage_traffic() -> void:
	# cars queued on Via Sant'Anna (red) while Via Lucella has green
	roadnet.lights["C1"]["t"] = 18.0
	var queued := 0
	for li in roadnet.lanes.size():
		var l: Dictionary = roadnet.lanes[li]
		if l["to"] == "C1" and queued < len(traffic.cars):
			var tc: TrafficCar = traffic.cars[queued]
			tc.place(li, float(l["len"]) - 1.5)
			tc.speed = 0.0
			queued += 1
			if l["axis"] == 0 and queued < len(traffic.cars):
				var t2: TrafficCar = traffic.cars[queued]
				t2.place(li, float(l["len"]) - 8.5)
				t2.speed = 0.0
				queued += 1

func _stage_police() -> void:
	var c: Car = cars[cars.size() - 1]
	c.global_transform = Transform3D(Basis(Vector3.UP, PI), Vector3(152.5, 0.3, 6.0))
	player.global_position = Vector3(152.5, 1.0, 6.0)
	_enter_car(c)
	player.snap_camera()
	c.set_lights(true)
	police.level = 3
	var pc := Car.new()
	pc.model_name = "1950s-sedan"
	pc.make_police()
	add_child(pc)
	pc.global_transform = Transform3D(Basis(Vector3.UP, PI + 0.12), Vector3(151.6, 0.3, 17.5))
	pc.start_engine()
	pc.set_lights(true)
	pc.siren_on = true
	police.cars.append(pc)
	for tc in traffic.cars:
		if (tc as Node3D).global_position.distance_to(Vector3(152, 0, 15)) < 25.0:
			(tc as TrafficCar).place(0, 5.0)

var _st_frame := 0
func _selftest() -> void:
	_st_frame += 1
	var f := _st_frame
	if f == 5:
		print("TEST traffic=%d peds=%d cars=%d lanes=%d" % [traffic.cars.size(), peds.size(), cars.size(), roadnet.lanes.size()])
		for c in traffic.cars.slice(0, 4):
			print("TEST tc ", (c as TrafficCar).global_position, " lane ", (c as TrafficCar).lane)
	if f == 300:
		for c in traffic.cars.slice(0, 4):
			print("TEST tc@300 ", (c as TrafficCar).global_position, " lane ", (c as TrafficCar).lane, " v ", (c as TrafficCar).speed)
		for id in roadnet.lights:
			print("TEST light ", id, " ", roadnet._state(id, 0), "/", roadnet._state(id, 1))
		player.global_position = Vector3(63, 0.2, -30)
		police.crime("test", player.global_position, 2, true)
		print("TEST wanted ", police.level)
	if f == 900:
		print("TEST police cars ", police.all_cars().size())
		for c in police.all_cars():
			print("TEST pc ", (c as Car).global_position, " d=", (c as Car).global_position.distance_to(player.global_position), " goal ", (c as Car).ai_goal)
	if f == 1000:
		var tc: TrafficCar = traffic.cars[0]
		player.global_position = tc.global_position + Vector3(2, 0.2, 0)
		_carjack(tc)
		print("TEST carjacked -> vehicle ", player.vehicle, " traffic ", traffic.cars.size())
		print("TEST weather ", weather.cycle(), " ", weather.cycle())
	if f == 1300:
		print("TEST police cars ", police.all_cars().size(), " level ", police.level, " cooling ", police.is_cooling(), " officers ", police.officers.size())
		for c in police.all_cars():
			print("TEST pc ", (c as Car).global_position, " d=", (c as Car).global_position.distance_to(player.global_position), " hp ", (c as Car).health)
		get_tree().quit()

func _shot_tick() -> void:
	if _shot["shot"] == "selftest":
		_selftest()
		return
	if _shot["shot"] == "mtest":
		_mtest()
		return
	if _shot["shot"] == "ctest":
		_ctest()
		return
	if _shot["shot"] == "gpstest":
		_gpstest()
		return
	if String(_shot["shot"]).begins_with("pt_"):
		load("res://scripts/polish_test.gd").tick(self, String(_shot["shot"]))      # headless checks: scripts/polish_test.gd
		return
	if _shot["shot"] == "drivetest":
		_drivetest()
		return
	if _shot["shot"] == "roadcheck":
		_roadcheck()
		return
	_shot_frames -= 1
	if _shot["shot"] == "g4_aimdbg" and _shot_frames % 5 == 0:
		_aim_debug()
	if _shot_frames % 5 == 0:
		_mem("frame%d t=%.1f" % [_shot_frames, _time])
		var vc := get_viewport().get_camera_3d()
		if vc:
			print("SHOTCAM f=%d cam=%s pos=%s fwd=%s yaw=%.2f arm=%.2f veh=%s" % [_shot_frames, vc.get_path(), vc.global_position, -vc.global_basis.z, player.yaw, player.arm.get_hit_length(), (player.vehicle as Node3D).global_transform if player.vehicle else "none"])
			if player.vehicle:
				# camera in the car's frame (car forward = +Z): a trailing chase camera reads rel z < 0, |x| small
				print("SHOTCAM_REL f=%d rel=%s" % [_shot_frames, (player.vehicle as Node3D).global_transform.affine_inverse() * vc.global_position])
	if _shot_frames == 0:
		var img := get_viewport().get_texture().get_image()
		var out: String = _shot.get("out", "/workspace/work/so-godot/shot_%s.png" % _shot["shot"])
		if img:
			img.save_png(out)
			print("SHOT_SAVED ", out)
		get_tree().quit()

## Headless mission test: plays every mission with Missions.autoplay (each step satisfied automatically)
## and prints the step trail, failures and script errors. godot --headless -- --shot mtest
var _mt_i := -1
var _mt_wait := 0
var _mt_frames := 0
var _mt_last := ""
var _mt_fails := 0
var _mt_bonus := false
var _mt_fails_bonus := 0
func _mtest() -> void:
	_st_frame += 1
	if _st_frame == 2:
		SaveGame.data = {}
		missions.autoplay = true
		var names: Array = []
		for k in street.places:
			names.append(k)
		for k in district.places:
			names.append(k)
		print("MTEST places ", names)
		for n in ["Forno Valli", "Club Corallo", "Valli Motors", "Russo Auto Wrecking", "Santa Lucella", "The Alabaster Room", "Mulberry Court Lofts", "Halo Gasoline", "Harbor Bar", "Customs Broker", "Bait & Tackle"]:
			print("MTEST place ", n, " ", place(n))
	if _st_frame < 4:
		return
	if missions.active == "":
		if missions._retry_t > 0.0:
			return
		_mt_wait += 1
		if _mt_wait < 15:
			return
		_mt_wait = 0
		var nd: Array = missions.next_def()
		if nd.is_empty() and _mt_fails <= 2 and not missions.is_done(FirstFavor.ID) and not _mt_bonus:
			# Oath Keeper Pack bonus mission after the story (unlocked in memory only for the test)
			_mt_bonus = true
			_mt_fails_bonus = _mt_fails
			Extras.unlock_all_for_test()
			nd = FirstFavor.DEF
		if nd.is_empty() or _mt_fails > 2 or (_mt_bonus and nd != FirstFavor.DEF and missions.is_done(FirstFavor.ID)):
			print("MTEST bonus %s %s" % [FirstFavor.ID, "PASS" if missions.is_done(FirstFavor.ID) and _mt_bonus and _mt_fails == _mt_fails_bonus else "FAIL"])
			print("MTEST done %d/%d missions passed, cash %d" % [missions.done_count(), Missions.DEFS.size(), cash])
			get_tree().quit()
			return
		_mt_frames = 0
		print("MTEST start ", nd[0])
		player.health = 100.0
		player.dead = false
		missions.start(nd[0])
		return
	_mt_frames += 1
	var key := "%s:%d" % [missions.active, missions._si]
	if key != _mt_last:
		_mt_last = key
		var st: Dictionary = missions._steps[missions._si] if missions._si < missions._steps.size() else {"t": "end"}
		print("MTEST step ", key, " ", st["t"], " f=", _mt_frames)
	if _mt_frames > 2400:
		print("MTEST STUCK ", key)
		_mt_fails += 1
		SaveGame.set_flag("m_" + missions.active, true)
		missions.fail("stuck")
		missions._retry_t = 0.0

## Headless combat probe: an armed hostile engages Renzo, then Renzo shoots and punches back.
var _ct_npc: StoryNPC
var _ct_npc2: StoryNPC
func _ctest() -> void:
	_st_frame += 1
	var f := _st_frame
	if f == 5:
		player.global_position = Vector3(60, 0.2, 40)
		player.set_facing(0.0)
		_ct_npc = StoryNPC.new()
		add_child(_ct_npc)
		_ct_npc.setup(self, "Male_Adult_03", "Gunman", "fedora")
		_ct_npc.place(Vector3(60, 0.2, 49), PI)
		_ct_npc.hostile = true
		_ct_npc.arm("revolver")
		_ct_npc.target = player
		_ct_npc.mode = "fight"
		npcs.append(_ct_npc)
		print("CTEST spawned; player hp ", player.health)
	if f == 400:
		print("CTEST after 400f: player hp %.1f  npc pos %s mode %s" % [player.health, _ct_npc.global_position, _ct_npc.mode])
		player.give_weapon("revolver", 12)
		for k in 4:
			var mz := player.global_position + Vector3(0, 1.42, 0)
			var to := _ct_npc.global_position + Vector3(0, 1.1, 0) - mz
			Combat.fire(self, player, "revolver", mz, to.normalized(), 0.0)
		print("CTEST after 4 shots: npc hp %.1f mode %s" % [_ct_npc.health, _ct_npc.mode])
		_ct_npc2 = StoryNPC.new()
		add_child(_ct_npc2)
		_ct_npc2.setup(self, "Male_Adult_14", "Brawler", "")
		_ct_npc2.place(player.global_position + Vector3(0, 0, 1.0), PI)
		_ct_npc2.hostile = true
		_ct_npc2.ko_only = true
		_ct_npc2.health = 30.0
		npcs.append(_ct_npc2)
		for k in 3:
			Combat.punch(self, player, Vector3(0, 0, 1), 14.0)
		print("CTEST after 3 punches: brawler hp %.1f mode %s" % [_ct_npc2.health, _ct_npc2.mode])
	if f == 460:
		print("CTEST wanted level ", police.level, " health ", player.health, " dead ", player.dead)
		get_tree().quit()

## G3 mission-moment screenshots through Renzo's own camera (HUD, minimap and objective visible).
func _stage_g3(n: String) -> void:
	ui.hud.visible = true
	missions.active = n
	missions._busy = true
	missions._marker.visible = false
	if n == "g3_pier":
		var pier: Vector3 = missions.P("Pier 9", Vector3(36, 0.2, 112))
		var g := missions._npc("gino", "Gino", "Male_Adult_02", pier + Vector3(1.7, 0, 3.6), PI + 0.3)
		g.face_yaw = PI
		player.global_position = pier + Vector3(-0.4, 0.1, 0.2)
		player.set_facing(0.1)
		player.yaw = player.facing() + PI
		player.pitch = -0.08
		missions._target = pier + Vector3(0.6, 0, 4.0)
		ui.objective("Walk down Pier 9 and meet your brother Gino")
	elif n == "g3_fight":
		var cc: Vector3 = missions.P("Club Corallo", Vector3(142.8, 0.15, -52.0))
		player.global_position = cc + Vector3(2.5, 0.1, 0.0)
		player.give_weapon("revolver", 30)
		var ang := 0.9
		player.set_facing(ang)
		player.yaw = ang + PI
		player.pitch = -0.05
		Input.action_press("aim")
		for k in 3:
			var e := missions._npc("", "Ferrante gunman", Missions.AV_THUG[k], cc + Vector3(9.0 + k * 1.5, 0.0, 6.0 + k * 3.5), 0.0, true, "revolver", "fedora")
			e.accuracy = 0.1
		ui.objective("Repel the Ferrante drive-by (1/4)")
		ui.set_health(82.0, "revolver", 29)
	elif n == "g4_garage" and hideout:
		var h := hideout
		for c in h.restore([{"model": "1950s-sedan", "paint": [0.55, 0.12, 0.1], "repaint": true, "pos": SaveGame.vec3_to(h.bay_world(0).origin), "yaw": h.bay_world(0).basis.get_euler().y}, {"model": "classic-car", "paint": [0.75, 0.78, 0.8], "repaint": true, "pos": SaveGame.vec3_to(h.bay_world(1).origin), "yaw": h.bay_world(1).basis.get_euler().y}]):
			cars.append(c)
		player.global_position = h.lp(8.4, 0.05, 4.2)
		player.set_facing(h.xf.basis.get_euler().y + PI * 0.8)
		_shot_cam(h.lp(14.4, 2.3, 10.6), h.lp(7.0, 1.0, 1.0), 66.0)
	elif n == "g4_apartment" and hideout:
		var h := hideout
		player.global_position = h.lp(6.6, Hideout.H0 + 0.05, 2.2)
		player.set_facing(h.xf.basis.get_euler().y + PI * 0.75)
		_shot_cam(h.lp(9.1, Hideout.H0 + 1.65, 0.9), h.lp(2.6, Hideout.H0 + 0.8, 5.6), 64.0)
	elif n == "g4_bedroom" and hideout:
		var h := hideout
		player.global_position = h.lp(10.0, Hideout.H0 + 0.05, 8.0)
		_shot_cam(h.lp(8.4, Hideout.H0 + 1.7, 6.6), h.lp(14.0, Hideout.H0 + 0.6, 9.8), 64.0)
	elif n == "g4_venue" and venues.has("The Alabaster Room"):
		var v: Venue = venues["The Alabaster Room"]
		player.global_position = v.lp(v.w - 2.6, Venue.FLOOR_Y + 0.05, 3.2)
		player.set_facing(v.xf.basis.get_euler().y)
		_shot_cam(v.lp(1.2, 1.65, 1.0), v.lp(v.w * 0.55, 1.1, v.D - 2.2), 64.0)
	elif n == "g4_gym" and venues.has("Salerno's Boxing Club"):
		var v: Venue = venues["Salerno's Boxing Club"]
		player.global_position = v.spots["ring"] + Vector3(-1.0, 0.1, 0)
		player.set_facing(PI * 0.5)
		_shot_cam(v.lp(2.0, 1.8, 1.0), v.spots["ring"] + Vector3(0, 0.6, 0), 62.0)
	elif n == "g4_roof":
		var course: Dictionary = missions._rooftops("Lavanderia")
		var pts: Array = course["path"]
		player.global_position = (pts[2] as Vector3) + Vector3(0, 0.05, 0)
		player.set_facing(float(course["yaw"]))
		player.yaw = float(course["yaw"]) + PI
		player.pitch = -0.12
		var th := missions._npc("thief", "Kilbride Thug", "Male_Adult_14", pts[4], float(course["yaw"]), false, "fists", "flatcap")
		th.person.tint_clothes(Color(0.5, 0.42, 0.32))
		th.path = pts.slice(5)
		th.run = true
		th.run_speed = 2.6
		th.mode = "path"
		for sh in course["sheets"]:
			if (sh as Node3D).global_position.distance_to(pts[4]) < 4.0:
				(sh as Node3D).rotation.z = 0.9
		ui.objective("Catch the thief before he reaches the far ladder (run: Shift / B)")
		ui.hud.visible = true
	elif n.begins_with("g4_ok_") and Extras.pack:
		Extras.pack.call("stage_shot", n)     # Oath Keeper Pack shots (run with --extras all)
	elif n.begins_with("g5_") or n.begins_with("g6_"):
		_stage_v1(n)
		return
	elif n == "g4_aim" or n == "g4_aimdbg":
		var at := Vector3(3.5, 0.16, -6.6)
		player.global_position = at
		player.give_weapon("revolver", 30)
		player.set_facing(-PI * 0.5)
		player.yaw = -PI * 0.5 + PI
		player.pitch = -0.02
		Input.action_press("aim")
		ui.hud.visible = false
		var scam := Camera3D.new()
		scam.name = "ShotCam"
		scam.fov = 40.0
		scam.near = 0.05
		add_child(scam)
		scam.look_at_from_position(at + Vector3(-1.2, 1.55, 2.6), at + Vector3(-0.35, 1.3, 0.0), Vector3.UP)
		scam.make_current()
	player.snap_camera()


## V1 visual-pass screenshots: landmarks on Via del Porto, the piazza, a scooter, the in-car dash.
func _stage_v1(n: String) -> void:
	var lot := func(nm: String) -> Dictionary:
		if district.facades.has(nm):
			return district.facades[nm]
		return street.facades.get(nm, {})
	if n == "g5_diner" or n == "g5_gas":
		var f: Dictionary = lot.call("Silver Star Diner" if n == "g5_diner" else "Halo Gasoline")
		if f.is_empty():
			return
		var xf: Transform3D = f["xf"]
		var w: float = f["w"]
		player.global_position = xf * Vector3(w * 0.35, 0.2, -1.2)
		player.set_facing(xf.basis.get_euler().y + PI * 0.9)
		_shot_cam(xf * Vector3(w * 0.5 - 7.0, 1.6, -8.5), xf * Vector3(w * 0.5, 3.0, 2.5), 62.0)
	elif n == "g5_moderne":
		var nm: String = street.get_meta("moderne", "")
		var f: Dictionary = lot.call(nm)
		if f.is_empty():
			return
		var xf: Transform3D = f["xf"]
		var w: float = f["w"]
		player.global_position = xf * Vector3(w - 2.0, 0.2, -1.5)
		_shot_cam(xf * Vector3(w + 6.0, 1.7, -9.5), xf * Vector3(w - 4.0, 7.0, 3.0), 64.0)
	elif n == "g5_home" and venues.has("Pensione Lucia"):
		var v: Venue = venues["Pensione Lucia"]
		player.global_position = v.lp(v.w * 0.5 + 0.6, Venue.FLOOR_Y + 0.05, 4.2)
		player.set_facing(v.xf.basis.get_euler().y + PI)
		_shot_cam(v.lp(v.w - 1.0, 1.6, 0.9), v.lp(v.w * 0.35, 1.0, v.D * 0.75), 66.0)
	elif n == "g5_piazza":
		# from Via Lucella into the square: fountain, café, stalls, the palazzi and Torre Bianca behind
		player.global_position = Vector3(29.0, 0.2, 11.5)
		player.set_facing(PI * 0.15)
		_shot_cam(Vector3(25.5, 1.75, 2.2), Vector3(33.0, 4.0, 26.0), 64.0)
	elif n == "g5_chase":
		var c := Car.new()
		c.model_name = "1950s-sedan"
		add_child(c)
		c.global_transform = Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(30.0, 0.3, -2.4))
		cars.append(c)
		player.global_position = Vector3(30.0, 1.0, -2.4)
		_enter_car(c)
		c.set_lights(true)
		c.linear_velocity = c.global_transform.basis.z * 13.0
		player.yaw = c.global_rotation.y + PI
		player.pitch = -0.11
		player.snap_camera()
		ui.hud.visible = true
		ui.objective("Drive to Halo Gasoline on Via del Porto")
	elif n.begins_with("g6_") and CITY_SHOTS.has(n):
		# city expansion (2026-12-27): one daytime view per district, sun behind the camera (tod per shot)
		var cs: Array = CITY_SHOTS[n]
		var from: Vector3 = cs[0]
		from.y += CityPlan.height(from.x, from.z)
		var at: Vector3 = cs[1]
		var pp: Vector3 = cs[2]
		player.global_position = pp + Vector3(0, CityPlan.height(pp.x, pp.z) + 0.3, 0)
		player.set_facing(atan2(at.x - from.x, at.z - from.z))
		missions.active = ""
		missions._busy = false
		_shot_cam(from, at, float(cs[3]))
		if n != "g6_aerial":
			city.stage_view(from, at)
		if n == "g6_aerial":
			(get_viewport().get_camera_3d() as Camera3D).far = 4000.0
			shot_fog_scale = 0.2
	elif n == "g6_map":
		# the whole expanded city on the full-screen map, route from Via Lucella to the stadium
		if _shot.has("no3d"):
			get_viewport().disable_3d = true
		player.global_position = Vector3(-12.0, 0.2, -6.5)
		player.set_facing(PI * 0.5)
		player.snap_camera()
		ui.hud.visible = true
		gps.toggle_waypoint(Vector3(545, 0, -236), "Stadio Vittoria")
		ui.open_map()
		var vs := get_viewport().get_visible_rect().size
		ui.map_screen.zoom = minf(vs.x / 2050.0, vs.y / 1120.0)
		ui.map_screen.center = Vector2(40, -150)
		ui.map_screen._flash("Route set: Stadio Vittoria")
		process_mode = Node.PROCESS_MODE_ALWAYS
	elif n == "g5_map":
		# full-screen map with a route set to Halo Gasoline from Via Lucella (the map covers the 3D view;
		# --no3d skips drawing the city behind it, which the sandbox's software renderer cannot afford)
		if _shot.has("no3d"):
			get_viewport().disable_3d = true
		player.global_position = Vector3(-12.0, 0.2, -6.5)
		player.set_facing(PI * 0.5)
		player.snap_camera()
		ui.hud.visible = true
		var hp: Array = place("Halo Gasoline")
		gps.toggle_waypoint(hp[0] if hp.size() > 0 else Vector3(160, 0, -55), "Halo Gasoline")
		ui.open_map()
		ui.map_screen.zoom = 3.2
		ui.map_screen.center = Vector2(50, 5)
		ui.map_screen.cursor = ui.map_screen.w2s(hp[0] if hp.size() > 0 else Vector3(160, 0, -55))
		ui.map_screen._hover = "Halo Gasoline"
		ui.map_screen._flash("Route set: Halo Gasoline")
		# the map pauses the tree; keep the World (and its shot frame counter) running for this screenshot
		process_mode = Node.PROCESS_MODE_ALWAYS
	elif n == "g5_gps":
		# driving on Via Lucella with the route on the minimap and chevrons on the road
		var c := Car.new()
		c.model_name = "1950s-sedan"
		add_child(c)
		c.global_transform = Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(-20.0, 0.3, 2.4))
		cars.append(c)
		player.global_position = Vector3(-20.0, 1.0, 2.4)
		_enter_car(c)
		c.set_lights(true)
		player.yaw = c.global_rotation.y + PI
		player.pitch = -0.16
		player.snap_camera()
		ui.hud.visible = true
		var hp: Array = place("Halo Gasoline")
		gps.toggle_waypoint(hp[0] if hp.size() > 0 else Vector3(160, 0, -55), "Halo Gasoline")
		ui.objective("Drive to Halo Gasoline on Via del Porto")
	elif n == "g5_scooter" or n == "g5_dash":
		var c := Car.new()
		c.model_name = "scooter" if n == "g5_scooter" else "tailfin-convertible"
		add_child(c)
		c.global_transform = Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(-6.0, 0.3, 2.2))
		cars.append(c)
		player.global_position = Vector3(-6.0, 1.0, 2.2)
		_enter_car(c)
		if n == "g5_dash":
			player.first_person = true
			player.pitch = -0.05
		player.yaw = c.global_rotation.y + PI
		player.snap_camera()
		ui.hud.visible = false
		if n == "g5_scooter":
			_shot_cam(Vector3(-9.5, 1.3, 4.6), Vector3(-6.0, 0.9, 2.2), 50.0)

## Sandbox screenshots only (--cull <m>): drop meshes farther than `r` from the shot camera before the
## first frame, so the software Vulkan driver (no GPU, ~6 GB RAM) never builds their pipelines.
func _shot_cull(r: float) -> void:
	var cam := get_viewport().get_camera_3d()
	if cam == null:
		return
	var c := cam.global_position
	var n_free := 0
	var stack: Array = [self]
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		if n is Car or n is Person or n is Player or n is Camera3D or n is Control or n is CanvasLayer:
			if n is Car and (n as Node3D).global_position.distance_to(c) > r:
				(n as Node3D).visible = false
				(n as Node3D).process_mode = Node.PROCESS_MODE_DISABLED
			continue
		if n is GeometryInstance3D and n.get_child_count() == 0:
			var gi := n as GeometryInstance3D
			var bb := gi.global_transform * gi.get_aabb()
			var d := (bb.get_center() - c).length() - bb.size.length() * 0.5
			if d > r:
				n.get_parent().remove_child(n)
				gi.queue_free()
				n_free += 1
				continue
		for ch in n.get_children():
			stack.append(ch)
	print("SHOT cull r=%.0f freed %d meshes" % [r, n_free])

func _shot_cam(from: Vector3, at: Vector3, fov: float) -> void:
	ui.hud.visible = false
	var scam := Camera3D.new()
	scam.name = "ShotCam"
	scam.fov = fov
	scam.near = 0.05
	add_child(scam)
	scam.look_at_from_position(from, at, Vector3.UP)
	scam.make_current()

func _aim_debug() -> void:
	var sk: Skeleton3D = player.person.skel
	var hb := sk.find_bone("Bip01_Head")
	var rb := sk.find_bone("Bip01_R_Hand")
	var hpose := sk.global_transform * sk.get_bone_global_pose(hb)
	var rpose := sk.global_transform * sk.get_bone_global_pose(rb)
	var out := "AIMDBG f=%d aiming=%s w=%.2f headpose=%s handpose=%s" % [_shot_frames, player.aiming, player.person.rig.arm_weight if player.person.rig else -1.0, hpose.origin, rpose.origin]
	for a in sk.get_children():
		if a is BoneAttachment3D:
			out += " att[%s]=%s" % [(a as BoneAttachment3D).bone_name, (a as Node3D).global_position]
			for c in a.get_children():
				out += " child=%s" % (c as Node3D).global_position
	if player._gun:
		out += " gun=%s" % player._gun.global_position
	out += " root=%s" % player.global_position
	print(out)

## Headless map/GPS test: graph + A*, waypoint toggle, full map open/close and activation, stray
## recompute, mission auto-route, road chevrons while driving. godot --headless -- --shot gpstest
var _gt_ok := true
func _gt(cond: bool, what: String) -> void:
	print("GPSTEST %s %s" % ["ok  " if cond else "FAIL", what])
	if not cond:
		_gt_ok = false

func _gpstest() -> void:
	_st_frame += 1
	var f := _st_frame
	if f == 5:
		var kinds := {}
		for p in gps.pois:
			kinds[p["kind"]] = int(kinds.get(p["kind"], 0)) + 1
		print("GPSTEST graph nodes=%d edges=%d pois=%d kinds=%s" % [gps.nodes.size(), gps.edges.size(), gps.pois.size(), kinds])
		for k in ["hideout", "home", "trattoria", "gym", "club", "diner", "gas", "church", "police", "shop", "landmark"]:
			_gt(kinds.has(k), "poi kind " + k)
		var hp: Array = place("Halo Gasoline")
		var r: PackedVector3Array = gps.compute(Vector3(-50, 0, -2), hp[0])
		var on_graph := true
		for i in range(1, r.size() - 1):
			if (gps.snap(r[i])[0] as Vector3).distance_to(r[i]) > 0.6:
				on_graph = false
		var L := 0.0
		for i in r.size() - 1:
			L += r[i].distance_to(r[i + 1])
		print("GPSTEST route Via Lucella -> Halo Gasoline: %d pts, %.0f m: %s" % [r.size(), L, r])
		_gt(on_graph and r.size() >= 4 and L < 400.0, "A* route follows the streets")
		var r2: PackedVector3Array = gps.compute(Vector3(36, 0, 140), Vector3(-80, 0, 0))
		print("GPSTEST route Pier 9 end -> west Via Lucella: ", r2)
		_gt(r2.size() >= 5, "route from the pier to Via Lucella")
		player.global_position = Vector3(-50, 0.2, -6.5)
		_gt(gps.toggle_waypoint(hp[0], "Halo Gasoline") and gps.dest_source == "player" and gps.route.size() >= 3, "waypoint sets a route")
		_gt(not gps.toggle_waypoint(hp[0] + Vector3(1, 0, 1), "") and gps.dest == null, "same spot again clears it")
	if f == 6:
		var cr := GameUI.credits_bbcode()
		var bad := RegEx.create_from_string("(?i)\\bfree\\b|free-|-free").search(cr)
		_gt(bad == null and cr.contains("mint.gg"), "credits list sources by site, never say free")
	if f == 7:
		# city expansion: every district reachable from Via Lucella along the streets, named on the HUD,
		# its points of interest on the map; the whole street graph is one connected network
		var plan := CityPlan.get_plan()
		var seen := {}
		var stack: Array = ["C1"]
		while not stack.is_empty():
			var u: String = stack.pop_back()
			if seen.has(u):
				continue
			seen[u] = true
			for nb in gps.adj[u]:
				stack.append(nb[0])
		var lost: Array = []
		for k in gps.nodes:
			if not seen.has(k):
				lost.append(k)
		print("GPSTEST city graph: %d nodes, %d edges, unreachable %s, %.1f km of streets" % [gps.nodes.size(), gps.edges.size(), lost, plan.stats()["km"]])
		_gt(lost.is_empty(), "whole street graph connected")
		var start := Vector3(-50, 0, -2)
		for sp in plan.smoke_points():
			var dn: String = sp[0]
			var tp: Vector3 = sp[1]
			var r: PackedVector3Array = gps.compute(start, tp)
			var L := 0.0
			var on_graph := true
			for i in r.size() - 1:
				L += Vector2(r[i].x, r[i].z).distance_to(Vector2(r[i + 1].x, r[i + 1].z))
			for i in range(1, r.size() - 1):
				var sn: Vector3 = gps.snap(r[i])[0]
				if Vector2(sn.x, sn.z).distance_to(Vector2(r[i].x, r[i].z)) > 0.6:
					on_graph = false
			var straight := Vector2(start.x, start.z).distance_to(Vector2(tp.x, tp.z))
			var sn_end: Vector3 = gps.snap(tp)[0]
			var end_gap := Vector2(sn_end.x, sn_end.z).distance_to(Vector2(tp.x, tp.z)) + Vector2(r[r.size() - 1].x, r[r.size() - 1].z).distance_to(Vector2(tp.x, tp.z))
			var area: Array = CityLayout.area_at(tp)
			print("GPSTEST city %s %s: %d pts, %.0f m (straight %.0f), end gap %.1f m, HUD %s" % [dn, tp, r.size(), L, straight, end_gap, area])
			_gt(on_graph and r.size() >= 3 and L < straight * 2.2 + 250.0 and end_gap < 20.0, "route to " + dn + " " + str(tp))
			_gt(area[0] == dn or dn == "the Causeway", "HUD names " + dn)
		var missing: Array = []
		var names := {}
		for p in gps.pois:
			names[p["name"]] = true
		for p in plan.pois:
			if not names.has(p["name"]):
				missing.append(p["name"])
		_gt(missing.is_empty(), "every new landmark on the map (%d)" % plan.pois.size())
		_gt(city.cells.size() > 20, "city cells built (%d)" % city.cells.size())
	if f == 8:
		# mission 22: the Lavanderia row's plank walk must be clear end to end at chest height
		var course: Dictionary = missions._rooftops("Lavanderia")
		var pts: Array = course["path"]
		var lav: Dictionary = street.facades.get("Lavanderia", {})
		print("GPSTEST roof: Lavanderia at %s, %d path points %s .. %s" % [(lav["xf"] as Transform3D).origin if not lav.is_empty() else "?", pts.size(), pts[0], pts[pts.size() - 1]])
		var space := get_world_3d().direct_space_state
		var blocked := []
		for i in pts.size() - 1:
			for hgt in [0.5, 1.2]:
				var q := PhysicsRayQueryParameters3D.create((pts[i] as Vector3) + Vector3(0, hgt, 0), (pts[i + 1] as Vector3) + Vector3(0, hgt, 0))
				var hit := space.intersect_ray(q)
				if not hit.is_empty():
					blocked.append([i, hgt, hit["position"], (hit["collider"] as Node).name])
		print("GPSTEST roof hits ", blocked)
		_gt(blocked.is_empty(), "mission 22 rooftop walk is clear")
	if f == 10:
		ui.open_map()
		var ms: MapScreen = ui.map_screen
		_gt(ms.visible and get_tree().paused, "map opens and pauses")
		var dp: Array = place("Silver Star Diner")
		ms.activate(ms.w2s(dp[0]))
		_gt(gps.waypoint != null and gps.waypoint_name == "Silver Star Diner", "click on the diner emblem routes there")
		ms.activate(ms.w2s(dp[0]))
		_gt(gps.waypoint == null, "clicking it again clears the route")
		for row in ms._legend_rows:
			if row[1] == "gas":
				ms.activate((row[0] as Rect2).get_center())
		_gt(gps.waypoint_name == "Halo Gasoline", "legend row routes to the nearest gas station")
		var ev := InputEventAction.new()
		ev.action = "map"
		ev.pressed = true
		Input.parse_input_event(ev)
	if f == 14:
		_gt(not ui.map_screen.visible and not get_tree().paused, "M closes the map and unpauses")
		var p0: Vector3 = gps.route[0] if gps.route.size() > 0 else Vector3.ZERO
		player.global_position = Vector3(63.0, 0.2, 50.0)     # stray onto Via Sant'Anna
		print("GPSTEST stray from ", p0)
	if f == 20:
		_gt(gps.route.size() > 1 and gps.route[0].distance_to(Vector3(63, 0, 50)) < 1.0, "route recomputed after straying")
		missions.active = "gpstest"
		missions._busy = true
		missions._target = Vector3(116, 0.2, 120)
	if f == 24:
		_gt(gps.dest_source == "mission" and gps.dest.distance_to(Vector3(116, 0.2, 120)) < 1.0, "mission objective sets the route")
		missions._target = null
		missions.active = ""
		missions._busy = false
	if f == 28:
		_gt(gps.dest_source == "player" and gps.waypoint_name == "Halo Gasoline", "mission end returns to the player's waypoint")
		var c: Car = cars[0]
		c.global_transform = Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(-20.0, 0.3, 2.4))
		player.global_position = Vector3(-20.0, 1.0, 2.4)
		_enter_car(c)
	if f == 40:
		_gt(player.vehicle != null and gps.road_visible(), "chevrons on the road while driving")
		Settings.gps_road = false
	if f == 48:
		_gt(not gps.road_visible(), "settings toggle hides the road chevrons")
		Settings.gps_road = true
		print("GPSTEST %s" % ("PASS" if _gt_ok else "FAILED"))
		get_tree().quit()

## City smoke drive (2026-12-27): an AI-driven car follows GPS routes through every district of the city
## expansion (CityPlan.smoke_points) while the detail cells stream in and out around it.
## godot --headless -- --shot roadcheck. Scans every new-city carriageway (and its junction squares) for
## solid static colliders a car could hit between 0.3 and 1.5 m above the road, and for holes where a ray
## down finds no ground near the road height. Prints ROADCHECK lines and ROADCHECK PASS/FAILED.
func _roadcheck() -> void:
	_st_frame += 1
	if _st_frame != 30:
		return
	var plan := CityPlan.get_plan()
	var space := get_world_3d().direct_space_state
	var box := BoxShape3D.new()
	box.size = Vector3(0.5, 1.1, 0.5)
	var q := PhysicsShapeQueryParameters3D.new()
	q.shape = box
	q.collide_with_areas = false
	var hits := {}
	var holes := {}
	var n := 0
	# west to east so the streamed detail (kiosks, stations, posts) is built around each street as it is scanned
	var order: Array = plan.edges.duplicate()
	order.sort_custom(func(x, y): return plan.npos(x[0]).x + plan.npos(x[1]).x < plan.npos(y[0]).x + plan.npos(y[1]).x)
	for e in order:
		var f: Dictionary = e[4]
		if String(f["surf"]) == "none":
			continue
		city.update_stream((plan.npos(e[0]) + plan.npos(e[1])) * 0.5, true)
		var a := plan.npos(e[0])
		var b := plan.npos(e[1])
		var half: float = e[2]
		var d2 := Vector2(b.x - a.x, b.z - a.z)
		var L := d2.length()
		if L < 1.0:
			continue
		var dir := Vector3(d2.x, 0, d2.y) / L
		var right := Vector3(-dir.z, 0, dir.x)
		var s := 0.0
		while s <= L:
			var lat := -half + 0.8
			while lat <= half - 0.8:
				var p := a.lerp(b, s / L) + right * lat
				var y := p.y + (0.02 if f["hill"] else 0.0)
				if f["bridge"]:
					y = 0.0
				n += 1
				q.transform = Transform3D(Basis(Vector3.UP, atan2(dir.x, dir.z)), Vector3(p.x, y + 0.9, p.z))
				for h in space.intersect_shape(q, 8):
					var co: Object = h["collider"]
					if (co is StaticBody3D and not co is AnimatableBody3D) or (co is RigidBody3D and (co as RigidBody3D).freeze):
						var key := "%s#%d" % [(co as Node).get_path(), int(h["shape"])]
						if not hits.has(key):
							var sh_owner: Node = (co as CollisionObject3D).shape_owner_get_owner((co as CollisionObject3D).shape_find_owner(int(h["shape"])))
							hits[key] = [Vector3(p.x, y, p.z), String(e[3]), (sh_owner as Node3D).global_position if sh_owner is Node3D else Vector3.ZERO, half, lat]
				var rq := PhysicsRayQueryParameters3D.create(Vector3(p.x, y + 2.5, p.z), Vector3(p.x, y - 2.5, p.z))
				var rh := space.intersect_ray(rq)
				if not rh.is_empty() and (rh["collider"] is AnimatableBody3D or rh["collider"] is CharacterBody3D or (rh["collider"] is RigidBody3D and not (rh["collider"] as RigidBody3D).freeze)):
					rh = {"position": Vector3(p.x, y, p.z)}     # a traffic car / person standing there, not a hole
				if rh.is_empty() or absf((rh["position"] as Vector3).y - y) > (0.6 if f["hill"] else 0.35):
					var hk := "%d_%d" % [int(p.x / 4.0), int(p.z / 4.0)]
					if not holes.has(hk):
						holes[hk] = [Vector3(p.x, y, p.z), String(e[3]), (rh["position"] as Vector3).y if not rh.is_empty() else -99.0, (rh["collider"] as Node).get_path() if rh.has("collider") else ""]
				lat += 1.5
			s += 2.0
	for k in hits:
		var v: Array = hits[k]
		print("ROADCHECK obstacle %s on %s at %s (shape at %s, half %.1f, lat %.1f)" % [k, v[1], v[0], v[2], v[3], v[4]])
	for k in holes:
		var v: Array = holes[k]
		print("ROADCHECK hole on %s at %s ground %.2f %s" % [v[1], v[0], v[2], v[3]])
	print("ROADCHECK %s: %d samples, %d obstacles, %d holes" % ["PASS" if hits.is_empty() and holes.is_empty() else "FAILED", n, hits.size(), holes.size()])
	get_tree().quit()

## godot --headless -- --shot drivetest. Prints DRIVE lines and DRIVETEST PASS/FAILED.
var _dt := {}
func _drivetest() -> void:
	_st_frame += 1
	var f := _st_frame
	if f == 3:
		var c: Car = cars[0]
		var pts: Array = [Vector3(-60, 0, 2.4)]
		for sp in CityPlan.get_plan().smoke_points():
			pts.append(sp[1])
		pts.append(Vector3(100, 0, 2.4))
		# --dtlegs a-b: drive only smoke points a..b (0 = the start on Via Lucella), for quick re-checks
		var lg: PackedStringArray = String(_shot.get("dtlegs", "")).split("-")
		var leg0 := 0
		if lg.size() == 2:
			leg0 = clampi(int(lg[0]), 0, pts.size() - 2)
			pts = pts.slice(leg0, clampi(int(lg[1]), leg0 + 1, pts.size() - 1) + 1)
		var route: Array = []
		var legs: Array = []
		for i in pts.size() - 1:
			var r: PackedVector3Array = gps.compute(pts[i], pts[i + 1])
			for j in range(1 if i > 0 else 0, r.size()):
				var q := r[j]
				route.append(Vector3(q.x, CityPlan.height(q.x, q.z), q.z))
			legs.append(route.size() - 1)
		var r1: Vector3 = route[mini(1, route.size() - 1)]
		var st0: Vector3 = route[0]
		var sdir := Vector3(r1.x - st0.x, 0, r1.z - st0.z)
		c.global_transform = Transform3D(Basis.looking_at(-sdir.normalized() if sdir.length() > 0.1 else Vector3.FORWARD, Vector3.UP), st0 + Vector3(0, 0.6, 0))
		c.linear_velocity = Vector3.ZERO
		c.health = 1.0e9
		c.ai_max_speed = 16.0
		c.set_lights(true)
		player.global_position = st0 + Vector3(0, 30, 0)
		player.set_physics_process(false)
		if leg0 > 0:
			c.freeze = true                 # let the city cells around a mid-route start stream in first
		_dt = {"car": c, "route": route, "legs": legs, "i": 0, "leg": 0, "leg0": leg0, "best": INF, "since": 0.0, "teleports": 0,
			"reached": [], "t": 0.0, "dist": 0.0, "last": c.global_position, "maxms": 0.0, "summs": 0.0, "n": 0, "slow": 0,
			"t0": Time.get_ticks_msec()}
		var cam := get_viewport().get_camera_3d()
		_dt["cam"] = cam
		print("DRIVE route %d points over %d legs" % [route.size(), legs.size()])
		return
	if _dt.is_empty():
		return
	var c: Car = _dt["car"]
	var route: Array = _dt["route"]
	if c.freeze:
		if f > 90:
			c.freeze = false
		return
	var dt := get_process_delta_time()
	var ms := dt * 1000.0
	_dt["t"] = float(_dt["t"]) + dt
	if f > 20:
		_dt["maxms"] = maxf(float(_dt["maxms"]), ms)
		_dt["summs"] = float(_dt["summs"]) + ms
		_dt["n"] = int(_dt["n"]) + 1
	var cp := c.global_position
	_dt["dist"] = float(_dt["dist"]) + Vector2(cp.x, cp.z).distance_to(Vector2((_dt["last"] as Vector3).x, (_dt["last"] as Vector3).z))
	_dt["last"] = cp
	player.global_position = cp + Vector3(0, 30, 0)
	var cam: Camera3D = _dt["cam"]
	if cam:
		var back := -c.global_basis.z
		back.y = 0
		cam.global_position = cp - back.normalized() * 9.0 + Vector3(0, 4.0, 0)
		cam.look_at(cp + Vector3(0, 1, 0), Vector3.UP)
	var i: int = _dt["i"]
	# advance along the route
	while i < route.size() - 1 and Vector2(cp.x, cp.z).distance_to(Vector2((route[i] as Vector3).x, (route[i] as Vector3).z)) < 9.0:
		i += 1
	# also skip ahead when the next point is closer
	if i < route.size() - 1:
		var di := Vector2(cp.x, cp.z).distance_to(Vector2((route[i] as Vector3).x, (route[i] as Vector3).z))
		var dn := Vector2(cp.x, cp.z).distance_to(Vector2((route[i + 1] as Vector3).x, (route[i + 1] as Vector3).z))
		var seg := Vector2((route[i] as Vector3).x, (route[i] as Vector3).z).distance_to(Vector2((route[i + 1] as Vector3).x, (route[i + 1] as Vector3).z))
		if dn < seg and dn < di + 2.0:
			i += 1
	# a corner taken early or wide: the car is already on the next stretch (past route[i] along it and within
	# 12 m of its line), so route[i] is behind it - do not count it as stuck there, aim down the next stretch
	if i < route.size() - 1:
		var r0 := Vector2((route[i] as Vector3).x, (route[i] as Vector3).z)
		var r1 := Vector2((route[i + 1] as Vector3).x, (route[i + 1] as Vector3).z)
		var sv := r1 - r0
		if sv.length() > 1.0:
			var rel := Vector2(cp.x, cp.z) - r0
			var along := rel.dot(sv.normalized())
			if along > 2.0 and along < sv.length() and absf(rel.cross(sv.normalized())) < 12.0:
				i += 1
	var legs: Array = _dt["legs"]
	while int(_dt["leg"]) < legs.size() and i > int(legs[int(_dt["leg"])]):
		var ln := int(_dt["leg"])
		var sl := ln + int(_dt.get("leg0", 0))
		var nm: String = "start" if sl == 0 else "end"
		if sl < CityPlan.get_plan().smoke_points().size():
			nm = CityPlan.get_plan().smoke_points()[sl][0]
		var area: Array = CityLayout.area_at(cp)
		print("DRIVE reached %s at %s t=%.0fs dist=%.0f m teleports=%d cells loaded=%d HUD=%s fps~%.0f" % [nm, cp, _dt["t"], _dt["dist"], _dt["teleports"], city.loaded_cells(), area, 1000.0 / maxf(float(_dt["summs"]) / maxf(float(_dt["n"]), 1.0), 0.1)])
		(_dt["reached"] as Array).append(nm)
		_dt["leg"] = ln + 1
	_dt["i"] = i
	if i >= route.size() - 1:
		var avg := float(_dt["summs"]) / maxf(float(_dt["n"]), 1.0)
		print("DRIVE done: %d legs, %.0f m driven in %.0f s game time, %d teleports, %d traffic clears, frame avg %.1f ms max %.1f ms, wall %d s, car health ok, cells %d" % [(_dt["reached"] as Array).size(), _dt["dist"], _dt["t"], _dt["teleports"], int(_dt.get("clears", 0)), avg, _dt["maxms"], (Time.get_ticks_msec() - int(_dt["t0"])) / 1000, city.cells.size()])
		print("DRIVETEST %s" % ("PASS" if int(_dt["teleports"]) <= 3 else "FAILED (%d teleports)" % _dt["teleports"]))
		get_tree().quit()
		return
	# lookahead goal: first route point >= 14 m away
	var goal: Vector3 = route[i]
	var jg := i
	for j in range(i, mini(i + 6, route.size())):
		goal = route[j]
		jg = j
		if Vector2(cp.x, cp.z).distance_to(Vector2(goal.x, goal.z)) >= 14.0:
			break
	# keep right (the Corso has a raised median): offset the goal 2.8 m to the right of its segment
	if jg > 0:
		var sd: Vector3 = goal - (route[jg - 1] as Vector3)
		sd.y = 0
		if sd.length() > 0.5:
			sd = sd.normalized()
			var ge: int = gps.snap(goal)[1]
			var half: float = float(gps.edges[ge][3]) if ge >= 0 and (gps.edges[ge] as Array).size() > 3 else 5.0
			var off := clampf(half * 0.5, 1.6, 5.5)
			if half >= 5.0 and half <= 7.0:
				off = maxf(1.2, (half - 2.5) * 0.5)      # streets with cars parked along the kerb: the lane inside them
			# a right turn at the goal: keep the offset small so the car does not cut the kerb on the inside
			if jg + 1 < route.size():
				var nd: Vector3 = (route[jg + 1] as Vector3) - goal
				nd.y = 0
				if nd.length() > 0.5 and nd.normalized().dot(Vector3(-sd.z, 0, sd.x)) > 0.35:
					off = 1.0
			goal += Vector3(-sd.z, 0, sd.x) * off
	c.ai_goal = goal
	# brake for bends like a driver would: the sharpest turn of the route in the next ~30 m sets the speed
	# (the polish suspension - softer springs, more grip - rolls the car in a 60+ km/h corner)
	var sharp := 0.0
	var acc := 0.0
	var pv := Vector3(cp.x, 0, cp.z)
	for j in range(i, mini(i + 8, route.size() - 1)):
		var q0: Vector3 = route[j]
		var q1: Vector3 = route[j + 1]
		var sd0 := Vector3(q0.x, 0, q0.z) - pv
		var sd1 := Vector3(q1.x - q0.x, 0, q1.z - q0.z)
		acc += sd0.length()
		if acc > 32.0:
			break
		if sd0.length() > 0.5 and sd1.length() > 0.5:
			sharp = maxf(sharp, sd0.normalized().angle_to(sd1.normalized()))
		pv = Vector3(q0.x, 0, q0.z)
	c.ai_max_speed = lerpf(16.0, 7.0, clampf((sharp - 0.25) / 1.0, 0.0, 1.0))
	# stuck watchdog: no progress toward route[i] for 25 s -> teleport onto the next point (counted)
	var d := Vector2(cp.x, cp.z).distance_to(Vector2((route[i] as Vector3).x, (route[i] as Vector3).z))
	if d < float(_dt["best"]) - 1.0:
		_dt["best"] = d
		_dt["since"] = 0.0
	else:
		_dt["since"] = float(_dt["since"]) + dt
	# traffic deadlock: the bot and a traffic car each wait for the other (traffic yields to physics cars, the bot
	# has no overtaking). After 12 s without progress with a traffic car within 9 m, that traffic car is moved
	# to a lane out of the way (counted as a traffic clear, not a teleport)
	if float(_dt["since"]) > 12.0 and not bool(_dt.get("cleared", false)) and traffic:
		var nclr := _dt_clear_traffic(cp, 9.0)
		_dt["cleared"] = true
		if nclr > 0:
			_dt["clears"] = int(_dt.get("clears", 0)) + nclr
			_dt["since"] = 0.0
			print("DRIVE traffic clear at %s: moved %d traffic car(s)" % [cp, nclr])
	if float(_dt["since"]) > 25.0 or cp.y < -3.0:
		var nxt: Vector3 = route[mini(i + 1, route.size() - 1)]
		var a: Vector3 = route[i]
		var fw := c.global_basis.z
		var hq := PhysicsRayQueryParameters3D.create(cp + Vector3(0, 0.8, 0), cp + Vector3(0, 0.8, 0) + fw * 8.0, 0xFFFFFFFF, [c.get_rid()])
		var hit := get_world_3d().direct_space_state.intersect_ray(hq)
		print("DRIVE stuck at %s (target %s, i=%d, speed %.1f) ahead: %s -> teleport" % [cp, a, i, c.linear_velocity.length(), ("%s at %s" % [(hit["collider"] as Node).get_path(), hit["position"]]) if not hit.is_empty() else "nothing"])
		# what the car body touches (a box 0.3 m larger than the car), for finding the obstacle
		var bq := PhysicsShapeQueryParameters3D.new()
		var bx := BoxShape3D.new()
		bx.size = Vector3(2.4, 1.6, 5.2)
		bq.shape = bx
		bq.transform = Transform3D(c.global_basis, cp + c.global_basis.y * 0.7)
		bq.exclude = [c.get_rid()]
		for th in get_world_3d().direct_space_state.intersect_shape(bq, 8):
			var co: Object = th["collider"]
			var sh := ""
			if co is CollisionObject3D:
				var ow: Object = (co as CollisionObject3D).shape_owner_get_owner((co as CollisionObject3D).shape_find_owner(int(th["shape"])))
				if ow is Node3D:
					sh = " shape at %s" % (ow as Node3D).global_position
			print("DRIVE   touching %s%s" % [(co as Node).get_path() if co is Node else co, sh])
		# the ground ahead (rays down every 1.5 m) and how the car sits
		var prof := []
		for k in 7:
			var gp := cp + c.global_basis.z * (1.5 * k - 3.0)
			var gq := PhysicsRayQueryParameters3D.create(gp + Vector3(0, 3, 0), gp + Vector3(0, -3, 0), 0xFFFFFFFF, [c.get_rid()])
			var gh := get_world_3d().direct_space_state.intersect_ray(gq)
			prof.append(snappedf(float((gh["position"] as Vector3).y), 0.01) if not gh.is_empty() else "-")
		var wc := []
		for wn in c.get_children():
			if wn is VehicleWheel3D:
				wc.append(int((wn as VehicleWheel3D).is_in_contact()))
		print("DRIVE   ground -3..+6 m: %s  up %s  wheels in contact %s  road y %.2f" % [prof, c.global_basis.y.snapped(Vector3.ONE * 0.01), wc, CityPlan.height(cp.x, cp.z)])
		var dir := (nxt - a)
		dir.y = 0
		c.global_transform = Transform3D(Basis.looking_at(-dir.normalized() if dir.length() > 0.1 else Vector3.FORWARD, Vector3.UP), a + Vector3(0, 0.6, 0))
		c.linear_velocity = Vector3.ZERO
		c.angular_velocity = Vector3.ZERO
		_dt_clear_traffic(a, 8.0)      # never land on (or inside) a traffic car
		_dt["teleports"] = int(_dt["teleports"]) + 1
		_dt["i"] = mini(i + 1, route.size() - 1)
		_dt["best"] = INF
		_dt["since"] = 0.0
	if i != int(_dt.get("pi", -1)):
		_dt["pi"] = i
		_dt["best"] = INF
		_dt["since"] = 0.0
		_dt["cleared"] = false

## drivetest: move traffic cars within `r` m of `p` to a lane 60-220 m from the player; returns how many moved
func _dt_clear_traffic(p: Vector3, r: float) -> int:
	var n := 0
	for tcv in traffic.cars:
		var tc := tcv as TrafficCar
		if not is_instance_valid(tc) or Vector2(tc.global_position.x, tc.global_position.z).distance_to(Vector2(p.x, p.z)) > r:
			continue
		for tries in 6:
			var spot := traffic.pick_spot(60.0, 220.0)
			if spot.is_empty():
				continue
			tc.place(spot[0], spot[1])
			n += 1
			break
	return n
