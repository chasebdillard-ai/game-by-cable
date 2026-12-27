extends Node
## Graphics / control settings, stored in user://settings.cfg.
## Presets low → ultra drive the renderer features; resolution, window mode, vsync, FOV and
## mouse sensitivity are separate. The World node listens to `changed` and re-applies the Environment.

signal changed

const PATH := "user://settings.cfg"
const PRESETS := ["Low", "Medium", "High", "Ultra"]
const RESOLUTIONS := [Vector2i(1280, 720), Vector2i(1600, 900), Vector2i(1920, 1080), Vector2i(2560, 1080), Vector2i(2560, 1440), Vector2i(3440, 1440), Vector2i(3840, 2160)]

var preset := 2
var resolution := Vector2i(1920, 1080)
var fullscreen := false
var vsync := true
var fov := 64.0
var render_scale := 1.0
var mouse_sens := 0.25
var invert_y := false
var master_volume := 0.9
var voice_volume := 1.0
var subtitles := true
var gps_road := true          # GPS chevrons on the road while driving

func _ready() -> void:
	_setup_input()
	if OS.has_feature("mobile"):
		preset = 0
		render_scale = 0.75
	load_cfg()
	apply_window()

# ---------------------------------------------------------------- input map (keyboard/mouse + gamepad)
func _key(action: String, keys: Array, pads: Array = [], axes: Array = [], mouse: Array = []) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action, 0.2)
	for k in keys:
		var e := InputEventKey.new(); e.physical_keycode = k; InputMap.action_add_event(action, e)
	for b in pads:
		var j := InputEventJoypadButton.new(); j.button_index = b; InputMap.action_add_event(action, j)
	for a in axes:
		var m := InputEventJoypadMotion.new(); m.axis = a[0]; m.axis_value = a[1]; InputMap.action_add_event(action, m)
	for mb in mouse:
		var e := InputEventMouseButton.new(); e.button_index = mb; InputMap.action_add_event(action, e)

func _setup_input() -> void:
	_key("move_forward", [KEY_W, KEY_UP], [], [[JOY_AXIS_LEFT_Y, -1.0]])
	_key("move_back", [KEY_S, KEY_DOWN], [], [[JOY_AXIS_LEFT_Y, 1.0]])
	_key("move_left", [KEY_A, KEY_LEFT], [], [[JOY_AXIS_LEFT_X, -1.0]])
	_key("move_right", [KEY_D, KEY_RIGHT], [], [[JOY_AXIS_LEFT_X, 1.0]])
	_key("look_left", [], [], [[JOY_AXIS_RIGHT_X, -1.0]])
	_key("look_right", [], [], [[JOY_AXIS_RIGHT_X, 1.0]])
	_key("look_up", [], [], [[JOY_AXIS_RIGHT_Y, -1.0]])
	_key("look_down", [], [], [[JOY_AXIS_RIGHT_Y, 1.0]])
	_key("sprint", [KEY_SHIFT], [JOY_BUTTON_LEFT_STICK, JOY_BUTTON_B])
	_key("walk_slow", [KEY_ALT, KEY_CTRL])
	_key("jump", [KEY_SPACE], [JOY_BUTTON_A])
	_key("interact", [KEY_E], [JOY_BUTTON_X])
	_key("enter_vehicle", [KEY_F], [JOY_BUTTON_Y])
	_key("accelerate", [KEY_W, KEY_UP], [], [[JOY_AXIS_TRIGGER_RIGHT, 1.0]])
	_key("brake", [KEY_S, KEY_DOWN], [], [[JOY_AXIS_TRIGGER_LEFT, 1.0]])
	_key("handbrake", [KEY_SPACE], [JOY_BUTTON_A])
	_key("headlights", [KEY_L], [JOY_BUTTON_DPAD_UP])
	_key("weather", [KEY_F8], [JOY_BUTTON_DPAD_DOWN])
	_key("aim", [], [], [[JOY_AXIS_TRIGGER_LEFT, 1.0]], [MOUSE_BUTTON_RIGHT])
	_key("fire", [], [], [[JOY_AXIS_TRIGGER_RIGHT, 1.0]], [MOUSE_BUTTON_LEFT])
	_key("weapon_next", [KEY_Q], [JOY_BUTTON_RIGHT_SHOULDER], [], [MOUSE_BUTTON_WHEEL_UP])
	_key("weapon_prev", [], [JOY_BUTTON_LEFT_SHOULDER], [], [MOUSE_BUTTON_WHEEL_DOWN])
	_key("camera_toggle", [KEY_V], [JOY_BUTTON_RIGHT_STICK])
	_key("time_skip", [KEY_T], [JOY_BUTTON_DPAD_RIGHT])
	_key("pause", [KEY_ESCAPE, KEY_P], [JOY_BUTTON_START])
	_key("map", [KEY_M], [JOY_BUTTON_BACK])
	_key("ui_skip", [KEY_ENTER], [JOY_BUTTON_A])

# ---------------------------------------------------------------- persistence
func load_cfg() -> void:
	var c := ConfigFile.new()
	if c.load(PATH) != OK:
		return
	preset = c.get_value("gfx", "preset", preset)
	resolution = c.get_value("gfx", "resolution", resolution)
	fullscreen = c.get_value("gfx", "fullscreen", fullscreen)
	vsync = c.get_value("gfx", "vsync", vsync)
	fov = c.get_value("gfx", "fov", fov)
	render_scale = c.get_value("gfx", "render_scale", render_scale)
	mouse_sens = c.get_value("input", "mouse_sens", mouse_sens)
	invert_y = c.get_value("input", "invert_y", invert_y)
	master_volume = c.get_value("audio", "master", master_volume)
	voice_volume = c.get_value("audio", "voice", voice_volume)
	subtitles = c.get_value("audio", "subtitles", subtitles)
	gps_road = c.get_value("hud", "gps_road", gps_road)

func save_cfg() -> void:
	var c := ConfigFile.new()
	c.set_value("gfx", "preset", preset)
	c.set_value("gfx", "resolution", resolution)
	c.set_value("gfx", "fullscreen", fullscreen)
	c.set_value("gfx", "vsync", vsync)
	c.set_value("gfx", "fov", fov)
	c.set_value("gfx", "render_scale", render_scale)
	c.set_value("input", "mouse_sens", mouse_sens)
	c.set_value("input", "invert_y", invert_y)
	c.set_value("audio", "master", master_volume)
	c.set_value("audio", "voice", voice_volume)
	c.set_value("audio", "subtitles", subtitles)
	c.set_value("hud", "gps_road", gps_road)
	c.save(PATH)

func set_and_apply() -> void:
	save_cfg()
	apply_window()
	changed.emit()

# ---------------------------------------------------------------- application
func apply_window() -> void:
	if OS.has_feature("mobile") or DisplayServer.get_name() == "headless":
		pass
	elif not OS.get_cmdline_user_args().has("--shot"):
		if fullscreen:
			DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
		else:
			DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
			DisplayServer.window_set_size(resolution)
		DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED if vsync else DisplayServer.VSYNC_DISABLED)
	var vp := get_viewport()
	vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR2 if render_scale < 0.99 and preset >= 1 else Viewport.SCALING_3D_MODE_BILINEAR
	vp.scaling_3d_scale = render_scale
	vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_SMAA if preset >= 1 else Viewport.SCREEN_SPACE_AA_FXAA
	vp.use_taa = preset >= 2 and render_scale >= 0.99
	vp.msaa_3d = Viewport.MSAA_DISABLED
	vp.mesh_lod_threshold = [4.0, 2.0, 1.0, 1.0][preset]
	vp.positional_shadow_atlas_size = [2048, 4096, 4096, 8192][preset]
	RenderingServer.directional_shadow_atlas_set_size([2048, 4096, 4096, 8192][preset], true)
	AudioServer.set_bus_volume_db(0, linear_to_db(master_volume))

## Feature switches the World uses to build its Environment.
func feature(name: String) -> bool:
	match name:
		"sdfgi": return preset >= 2 and not OS.has_feature("mobile")
		"ssil": return preset >= 3 and not OS.has_feature("mobile")
		"ssao": return preset >= 1
		"ssr": return preset >= 2
		"volumetric_fog": return preset >= 1 and not OS.has_feature("mobile")
		"glow": return true
		"lamp_shadows": return preset >= 2
		"puddles_ssr": return preset >= 2
	return false

func shadow_distance() -> float:
	return [40.0, 70.0, 110.0, 160.0][preset]
