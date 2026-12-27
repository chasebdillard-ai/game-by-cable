class_name GameUI
extends CanvasLayer
## HUD, title, pause, settings, credits, dialogue with voice, and touch controls.
## Layout uses anchors only (no fixed pixel positions across the screen), so it holds at 16:9,
## 16:10 and 21:9/32:9 ultrawide; menus stay centred in a 16:9-safe column.

var world: Node
var font_ui: Font
var font_title: Font
var hud: Control
var loc_label: Label
var clock_label: Label
var obj_label: Label
var speedo: Control
var prompt_label: Label
var sub_panel: PanelContainer
var sub_label: RichTextLabel
var menu_layer: Control
var voice: AudioStreamPlayer
var _skip := false
var _lines := {}
var _touch: Control
var _stick_id := -1
var _look_id := -1
var _stick_origin := Vector2.ZERO
var _in_menu := false

const AMBER := Color(0.93, 0.72, 0.36)
const INK := Color(0.07, 0.07, 0.07, 0.86)

func _ready() -> void:
	layer = 10
	process_mode = Node.PROCESS_MODE_ALWAYS
	font_ui = load("res://assets/fonts/Oswald.ttf")
	font_title = load("res://assets/fonts/PlayfairDisplay.ttf")
	voice = AudioStreamPlayer.new()
	voice.bus = "Master"
	add_child(voice)
	var f := FileAccess.open("res://data/voice_lines.json", FileAccess.READ)
	for l in JSON.parse_string(f.get_as_text()):
		_lines[l["id"]] = l
	_build_hud()
	_build_hud2()
	_build_hud3()
	menu_layer = Control.new()
	menu_layer.set_anchors_preset(Control.PRESET_FULL_RECT)
	menu_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(menu_layer)
	if DisplayServer.is_touchscreen_available():
		_build_touch()

func _lbl(text: String, size: int, col := Color.WHITE, title := false) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", font_title if title else font_ui)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.7))
	l.add_theme_constant_override("shadow_offset_x", 1)
	l.add_theme_constant_override("shadow_offset_y", 2)
	return l

func _build_hud() -> void:
	hud = Control.new()
	hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hud)
	var tl := VBoxContainer.new()
	tl.position = Vector2(36, 26)
	hud.add_child(tl)
	tl.add_child(_lbl("PORTO VERO · 1954", 16, Color(1, 1, 1, 0.6)))
	loc_label = _lbl("Little Calabria — Via Lucella", 26, Color.WHITE, true)
	tl.add_child(loc_label)
	clock_label = _lbl("", 22, AMBER)
	clock_label.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	clock_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	clock_label.position = Vector2(-260, 30)
	clock_label.size = Vector2(224, 30)
	hud.add_child(clock_label)
	# V1: small objective text top-left under the location line (clean modern HUD)
	obj_label = _lbl("Meet your brother Gino outside Trattoria Da Marco.", 17)
	obj_label.set_anchors_preset(Control.PRESET_TOP_LEFT)
	obj_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	obj_label.position = Vector2(26, 76)
	obj_label.size = Vector2(620, 28)
	obj_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud.add_child(obj_label)
	# V1: speedometer while driving (bottom right), km/h with a thin arc
	speedo = Speedo.new()
	speedo.ui = self
	speedo.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	speedo.position = Vector2(-230, -200)
	speedo.size = Vector2(190, 170)
	speedo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(speedo)
	prompt_label = _lbl("", 24, AMBER)
	prompt_label.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	prompt_label.position = Vector2(-300, -210)
	prompt_label.size = Vector2(600, 36)
	hud.add_child(prompt_label)
	sub_panel = PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0, 0, 0, 0.55)
	sb.set_corner_radius_all(6)
	sb.content_margin_left = 22
	sb.content_margin_right = 22
	sb.content_margin_top = 12
	sb.content_margin_bottom = 12
	sub_panel.add_theme_stylebox_override("panel", sb)
	sub_panel.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	sub_panel.position = Vector2(-560, -160)
	sub_panel.size = Vector2(1120, 90)
	sub_panel.visible = false
	hud.add_child(sub_panel)
	sub_label = RichTextLabel.new()
	sub_label.bbcode_enabled = true
	sub_label.fit_content = true
	sub_label.scroll_active = false
	sub_label.add_theme_font_override("normal_font", font_ui)
	sub_label.add_theme_font_override("bold_font", font_ui)
	sub_label.add_theme_font_size_override("normal_font_size", 26)
	sub_label.add_theme_font_size_override("bold_font_size", 26)
	sub_panel.add_child(sub_label)

func set_clock(h: float, wx: String) -> void:
	var hh := int(h)
	var mm := int((h - hh) * 60.0)
	var ampm := "AM" if hh < 12 else "PM"
	var h12 := hh % 12
	if h12 == 0:
		h12 = 12
	clock_label.text = "%d:%02d %s · %s" % [h12, mm, ampm, wx]

var wanted_bar: StarBar
var cash_label: Label
var toast_label: Label
var banner_box: VBoxContainer
var banner_title: Label
var banner_sub: Label
var fade_rect: ColorRect
var _toast_t := 0.0
var _wanted := 0
var _cooling := false

func _build_hud2() -> void:
	wanted_bar = StarBar.new()
	wanted_bar.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	wanted_bar.position = Vector2(-260, 62)
	wanted_bar.size = Vector2(224, 30)
	wanted_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(wanted_bar)
	cash_label = _lbl("", 24, Color(0.75, 0.9, 0.7))
	cash_label.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	cash_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	cash_label.position = Vector2(-260, 98)
	cash_label.size = Vector2(224, 30)
	hud.add_child(cash_label)
	toast_label = _lbl("", 22, Color(1, 1, 1, 0.9))
	toast_label.set_anchors_preset(Control.PRESET_CENTER_TOP)
	toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_label.position = Vector2(-500, 70)
	toast_label.size = Vector2(1000, 30)
	hud.add_child(toast_label)
	banner_box = VBoxContainer.new()
	banner_box.set_anchors_preset(Control.PRESET_CENTER)
	banner_box.position = Vector2(-600, -110)
	banner_box.size = Vector2(1200, 160)
	banner_box.alignment = BoxContainer.ALIGNMENT_CENTER
	banner_box.visible = false
	banner_title = _lbl("", 64, AMBER, true)
	banner_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	banner_sub = _lbl("", 24)
	banner_sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	banner_sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	banner_box.add_child(banner_title)
	banner_box.add_child(banner_sub)
	hud.add_child(banner_box)
	fade_rect = ColorRect.new()
	fade_rect.color = Color(0, 0, 0, 0)
	fade_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	fade_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(fade_rect)

func set_location(t: String) -> void:
	loc_label.text = t

func set_wanted(level: int, cooling: bool) -> void:
	_wanted = level
	_cooling = cooling

func set_cash(c: int) -> void:
	cash_label.text = "$%d" % c

func toast(t: String, secs := 3.0) -> void:
	toast_label.text = t
	_toast_t = secs

func banner(title: String, sub: String, secs := 3.0) -> void:
	banner_title.text = title
	banner_sub.text = sub
	banner_box.visible = true
	banner_box.modulate.a = 0.0
	var tw := create_tween()
	tw.tween_property(banner_box, "modulate:a", 1.0, 0.3)
	tw.tween_interval(secs)
	tw.tween_property(banner_box, "modulate:a", 0.0, 0.5)
	await tw.finished
	banner_box.visible = false

func fade_out(secs := 0.6) -> void:
	var tw := create_tween()
	tw.tween_property(fade_rect, "color:a", 1.0, secs)
	await tw.finished

func fade_in(secs := 0.6) -> void:
	var tw := create_tween()
	tw.tween_property(fade_rect, "color:a", 0.0, secs)
	await tw.finished

func _process(dt: float) -> void:
	if _toast_t > 0.0:
		_toast_t -= dt
		toast_label.modulate.a = clampf(_toast_t, 0.0, 1.0)
	wanted_bar.level = _wanted
	wanted_bar.cooling = _cooling

func prompt(t: String) -> void:
	prompt_label.text = t

func objective(t: String) -> void:
	obj_label.text = t

# ------------------------------------------------------------------------------- dialogue + voice
## Plays each line's voice and holds its subtitle until the audio finishes (or the player skips).
func dialogue(ids: Array, speakers: Dictionary) -> void:
	sub_panel.visible = true
	for id in ids:
		var l: Dictionary = _lines.get(id, {"character": "", "text": ""})
		var who: String = l.get("character", "")
		sub_label.text = "[color=#eeb85c]%s[/color]   %s" % [who.to_upper(), l.get("text", "")] if Settings.subtitles else ""
		for k in speakers:
			if is_instance_valid(speakers[k]):
				(speakers[k] as Person).talking = (k == who)
		var path := "res://assets/audio/voice/%s.ogg" % id
		_skip = false
		if ResourceLoader.exists(path):
			voice.stream = load(path)
			voice.volume_db = linear_to_db(Settings.voice_volume)
			voice.play()
			while voice.playing and not _skip:
				await get_tree().process_frame
			voice.stop()
		else:
			var t := 0.0
			var dur := 1.2 + String(l.get("text", "")).length() * 0.055
			while t < dur and not _skip:
				t += get_process_delta_time()
				await get_tree().process_frame
		await get_tree().create_timer(0.25).timeout
	for k in speakers:
		if is_instance_valid(speakers[k]):
			(speakers[k] as Person).talking = false
	sub_panel.visible = false

func _unhandled_input(e: InputEvent) -> void:
	if sub_panel.visible and (e.is_action_pressed("ui_skip") or e.is_action_pressed("interact")):
		_skip = true
	if e.is_action_pressed("map") and not _in_menu and world and world.gps and not world.player.input_locked:
		open_map()
	elif e.is_action_pressed("pause") and not _in_menu:
		show_pause()
	elif e.is_action_pressed("pause") and _in_menu and get_tree().paused:
		_close_menu()
	if e is InputEventMouseButton and e.pressed and not _in_menu and not DisplayServer.is_touchscreen_available():
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

# ------------------------------------------------------------------------------- menus
func _panel() -> VBoxContainer:
	for c in menu_layer.get_children():
		c.queue_free()
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.55)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	menu_layer.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	menu_layer.add_child(center)
	var pc := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = INK
	sb.border_color = Color(AMBER, 0.5)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(4)
	sb.set_content_margin_all(34)
	pc.add_theme_stylebox_override("panel", sb)
	pc.custom_minimum_size = Vector2(560, 0)
	center.add_child(pc)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	pc.add_child(v)
	_in_menu = true
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	hud.visible = false
	return v

func _btn(v: Container, text: String, cb: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_override("font", font_ui)
	b.add_theme_font_size_override("font_size", 26)
	b.custom_minimum_size = Vector2(0, 52)
	b.focus_mode = Control.FOCUS_ALL
	b.pressed.connect(cb)
	v.add_child(b)
	return b

func _close_menu() -> void:
	for c in menu_layer.get_children():
		c.queue_free()
	_in_menu = false
	hud.visible = true
	get_tree().paused = false
	if not DisplayServer.is_touchscreen_available():
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func show_title() -> void:
	get_tree().paused = true
	var v := _panel()
	var logo := TextureRect.new()
	logo.texture = load("res://assets/ui/logo.jpg")
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	logo.custom_minimum_size = Vector2(492, 260)
	v.add_child(logo)
	var first: Button
	if SaveGame.has_save():
		first = _btn(v, "Continue", _close_menu)
		_btn(v, "New Game", _new_game)
	else:
		first = _btn(v, "Start", _close_menu)
	_btn(v, "Settings", show_settings.bind(true))
	_btn(v, "Extras", show_extras.bind(true))
	_btn(v, "Credits", show_credits.bind(true))
	if not OS.has_feature("mobile"):
		_btn(v, "Quit", _quit)
	first.grab_focus()

func _new_game() -> void:
	DirAccess.remove_absolute(SaveGame.PATH)
	SaveGame.data = {}
	get_tree().paused = false
	get_tree().reload_current_scene()

func _quit() -> void:
	SaveGame.save_slot()
	get_tree().quit()

func show_pause() -> void:
	get_tree().paused = true
	var v := _panel()
	v.add_child(_lbl("Paused", 40, AMBER, true))
	var first := _btn(v, "Resume", _close_menu)
	_btn(v, "Save", func():
		SaveGame.save_slot()
		prompt("Saved."))
	_btn(v, "Map", open_map)
	_btn(v, "Settings", show_settings.bind(false))
	_btn(v, "Extras", show_extras.bind(false))
	_btn(v, "Credits", show_credits.bind(false))
	_btn(v, "Quit to Desktop" if not OS.has_feature("mobile") else "Save & Exit", _quit)
	first.grab_focus()

func show_settings(from_title: bool) -> void:
	var v := _panel()
	v.add_child(_lbl("Settings", 36, AMBER, true))
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 24)
	grid.add_theme_constant_override("v_separation", 10)
	v.add_child(grid)
	var add_row := func(name: String, ctl: Control):
		grid.add_child(_lbl(name, 22))
		ctl.custom_minimum_size = Vector2(280, 40)
		grid.add_child(ctl)
	var pre := OptionButton.new()
	for p in Settings.PRESETS:
		pre.add_item(p)
	pre.selected = Settings.preset
	pre.item_selected.connect(func(i): Settings.preset = i)
	add_row.call("Graphics preset", pre)
	var res := OptionButton.new()
	for r in Settings.RESOLUTIONS:
		res.add_item("%d × %d" % [r.x, r.y])
	res.selected = maxi(0, Settings.RESOLUTIONS.find(Settings.resolution))
	res.item_selected.connect(func(i): Settings.resolution = Settings.RESOLUTIONS[i])
	add_row.call("Resolution", res)
	var fs := CheckBox.new()
	fs.button_pressed = Settings.fullscreen
	fs.toggled.connect(func(b): Settings.fullscreen = b)
	add_row.call("Fullscreen", fs)
	var vs := CheckBox.new()
	vs.button_pressed = Settings.vsync
	vs.toggled.connect(func(b): Settings.vsync = b)
	add_row.call("V-Sync", vs)
	var fov := HSlider.new()
	fov.min_value = 55
	fov.max_value = 100
	fov.value = Settings.fov
	fov.value_changed.connect(func(x): Settings.fov = x)
	add_row.call("Field of view", fov)
	var rs := HSlider.new()
	rs.min_value = 0.5
	rs.max_value = 1.0
	rs.step = 0.05
	rs.value = Settings.render_scale
	rs.value_changed.connect(func(x): Settings.render_scale = x)
	add_row.call("Render scale (FSR 2)", rs)
	var ms := HSlider.new()
	ms.min_value = 0.05
	ms.max_value = 1.0
	ms.step = 0.01
	ms.value = Settings.mouse_sens
	ms.value_changed.connect(func(x): Settings.mouse_sens = x)
	add_row.call("Mouse sensitivity", ms)
	var inv := CheckBox.new()
	inv.button_pressed = Settings.invert_y
	inv.toggled.connect(func(b): Settings.invert_y = b)
	add_row.call("Invert look", inv)
	var vol := HSlider.new()
	vol.max_value = 1.0
	vol.step = 0.01
	vol.value = Settings.master_volume
	vol.value_changed.connect(func(x): Settings.master_volume = x)
	add_row.call("Volume", vol)
	var subs := CheckBox.new()
	subs.button_pressed = Settings.subtitles
	subs.toggled.connect(func(b): Settings.subtitles = b)
	add_row.call("Subtitles", subs)
	var gr := CheckBox.new()
	gr.button_pressed = Settings.gps_road
	gr.toggled.connect(func(b): Settings.gps_road = b)
	add_row.call("GPS arrows on the road", gr)
	if Extras.has("noir"):
		var nm := CheckBox.new()
		nm.button_pressed = Extras.noir_on
		nm.toggled.connect(func(b): Extras.set_noir(b))
		add_row.call("Noir Mode (black & white film)", nm)
	var first := _btn(v, "Apply", func(): Settings.set_and_apply())
	_btn(v, "Back", show_title if from_title else show_pause)
	pre.grab_focus()
	first.focus_neighbor_top = first.get_path_to(gr)

## Extras: the Oath Keeper Pack / add-on items and Redeem code (checked offline, scripts/extras.gd).
func show_extras(from_title: bool, msg := "") -> void:
	var v := _panel()
	v.add_child(_lbl("Extras", 36, AMBER, true))
	for it in Extras.ITEMS:
		var row := _lbl(("•  " if Extras.has(it[0]) else "–  ") + String(it[1]), 22, Color.WHITE if Extras.has(it[0]) else Color(1, 1, 1, 0.5))
		v.add_child(row)
		if Extras.has(it[0]):
			var d := _lbl("     " + String(it[2]), 16, Color(1, 1, 1, 0.65))
			d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			d.custom_minimum_size = Vector2(820, 0)
			v.add_child(d)
	v.add_child(_lbl("Redeem code", 22, AMBER))
	var le := LineEdit.new()
	le.placeholder_text = "OATH-XXXX-XXXX-XXXX"
	le.add_theme_font_override("font", font_ui)
	le.add_theme_font_size_override("font_size", 24)
	le.custom_minimum_size = Vector2(820, 52)
	le.max_length = 32
	v.add_child(le)
	var out := _lbl(msg if msg != "" else "Your code is on your purchase page (game.cable-tv.workers.dev/purchase).", 18, Color(1, 1, 1, 0.75))
	out.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	out.custom_minimum_size = Vector2(820, 0)
	v.add_child(out)
	var go := func():
		var r: Dictionary = Extras.redeem(le.text)
		Sfx.play_ui(world, "cash" if r["ok"] else "blip")
		show_extras(from_title, String(r["msg"]))
	le.text_submitted.connect(func(_t): go.call())
	_btn(v, "Redeem", go)
	var back := _btn(v, "Back", show_title if from_title else show_pause)
	if msg == "":
		le.grab_focus()
	else:
		back.grab_focus()

func show_credits(from_title: bool) -> void:
	var v := _panel()
	v.add_child(_lbl("Credits", 36, AMBER, true))
	var rt := RichTextLabel.new()
	rt.bbcode_enabled = true
	rt.custom_minimum_size = Vector2(880, 560)
	rt.add_theme_font_override("normal_font", font_ui)
	rt.add_theme_font_override("bold_font", font_ui)
	rt.add_theme_font_size_override("normal_font_size", 18)
	rt.add_theme_font_size_override("bold_font_size", 22)
	rt.focus_mode = Control.FOCUS_ALL
	rt.text = credits_bbcode()
	v.add_child(rt)
	var b := _btn(v, "Back", show_title if from_title else show_pause)
	b.grab_focus()

## Credits are generated from ASSETS.md so the screen never drifts from the licence log.
static func credits_bbcode() -> String:
	var out := "[b]SILENT OATH[/b]\nA Game by Cable original\n\n"
	var f := FileAccess.open("res://ASSETS.md", FileAccess.READ)
	if f == null:
		return out
	# links show as their site only (full source URLs stay in ASSETS.md)
	var url := RegEx.create_from_string("https?://(?:www\\.)?([^/\\s|)]+)[^\\s|)]*")
	for raw in f.get_as_text().split("\n"):
		var line := url.sub(raw.strip_edges(), "$1", true)
		if line.begins_with("## "):
			out += "\n[b]%s[/b]\n" % line.substr(3)
		elif line.begins_with("|") and not line.begins_with("|---") and not line.begins_with("| File") and not line.begins_with("| Asset"):
			var cells := []
			for c in line.split("|"):
				var t := c.strip_edges()
				if t != "":
					cells.append(t.replace("`", ""))
			out += "  ".join(cells) + "\n"
		elif line != "" and not line.begins_with("#") and not line.begins_with("<!--"):
			out += line.replace("**", "") + "\n"
	return out

# ------------------------------------------------------------------------------- touch controls
func _build_touch() -> void:
	_touch = Control.new()
	_touch.set_anchors_preset(Control.PRESET_FULL_RECT)
	_touch.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_touch)
	var names := [["RUN", "sprint"], ["TALK", "interact"], ["CAR", "enter_vehicle"], ["❚❚", "pause"], ["FIRE", "fire"], ["AIM", "aim"], ["GUN", "weapon_next"], ["MAP", "map"]]
	var i := 0
	for n in names:
		var b := Button.new()
		b.text = n[0]
		b.add_theme_font_override("font", font_ui)
		b.add_theme_font_size_override("font_size", 28)
		b.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
		b.position = Vector2(-170 - (i % 2) * 150, -170 - (i / 2) * 120)
		b.size = Vector2(130, 100)
		b.modulate = Color(1, 1, 1, 0.55)
		var act: String = n[1]
		b.button_down.connect(func():
			# menu buttons open their screen directly (Input.action_press sends no InputEvent)
			if act == "pause":
				if not _in_menu: show_pause()
				return
			if act == "map":
				if not _in_menu: open_map()
				return
			Input.action_press(act)
			if act == "sprint":
				world.player.touch_run = true)
		b.button_up.connect(func():
			Input.action_release(act)
			if act == "sprint":
				world.player.touch_run = false)
		_touch.add_child(b)
		i += 1

func _input(e: InputEvent) -> void:
	if _touch == null or _in_menu or world == null or world.player == null:
		return
	var vw := get_viewport().get_visible_rect().size.x
	if e is InputEventScreenTouch:
		var t: InputEventScreenTouch = e
		if t.pressed:
			if t.position.x < vw * 0.4 and _stick_id < 0:
				_stick_id = t.index
				_stick_origin = t.position
			elif t.position.x >= vw * 0.4 and _look_id < 0:
				_look_id = t.index
		else:
			if t.index == _stick_id:
				_stick_id = -1
				world.player.touch_move = Vector2.ZERO
			if t.index == _look_id:
				_look_id = -1
				world.player.touch_look = Vector2.ZERO
	elif e is InputEventScreenDrag:
		var d: InputEventScreenDrag = e
		if d.index == _stick_id:
			world.player.touch_move = ((d.position - _stick_origin) / 110.0).limit_length(1.0)
		elif d.index == _look_id:
			world.player.yaw -= d.relative.x * 0.006
			world.player.pitch = clampf(world.player.pitch - d.relative.y * 0.004, -1.2, 0.75)

# ------------------------------------------------------------------------------- G3: health, weapon, minimap
var health_bar: ProgressBar
var weapon_label: Label
var hurt_rect: ColorRect
var minimap: Minimap
var title_card: VBoxContainer

func _build_hud3() -> void:
	health_bar = ProgressBar.new()
	health_bar.show_percentage = false
	health_bar.max_value = 100.0
	health_bar.value = 100.0
	health_bar.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	health_bar.position = Vector2(36, -44)
	health_bar.size = Vector2(240, 12)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0, 0, 0, 0.5)
	var fg := StyleBoxFlat.new()
	fg.bg_color = Color(0.62, 0.16, 0.13, 0.9)
	health_bar.add_theme_stylebox_override("background", bg)
	health_bar.add_theme_stylebox_override("fill", fg)
	hud.add_child(health_bar)
	weapon_label = _lbl("", 22, Color(1, 1, 1, 0.85))
	weapon_label.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	weapon_label.position = Vector2(290, -56)
	weapon_label.size = Vector2(300, 30)
	hud.add_child(weapon_label)
	minimap = Minimap.new()
	minimap.world = world
	minimap.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	minimap.position = Vector2(36, -270)
	minimap.size = Vector2(240, 210)
	minimap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	minimap.clip_contents = true
	hud.add_child(minimap)
	hurt_rect = ColorRect.new()
	hurt_rect.color = Color(0.6, 0.0, 0.0, 0.0)
	hurt_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	hurt_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(hurt_rect)
	title_card = VBoxContainer.new()
	title_card.set_anchors_preset(Control.PRESET_CENTER)
	title_card.position = Vector2(-600, -140)
	title_card.size = Vector2(1200, 220)
	title_card.alignment = BoxContainer.ALIGNMENT_CENTER
	title_card.visible = false
	for k in [["kicker", 22, AMBER, false], ["title", 72, Color.WHITE, true], ["sub", 26, Color(1, 1, 1, 0.8), false]]:
		var l := _lbl("", k[1], k[2], k[3])
		l.name = k[0]
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		title_card.add_child(l)
	hud.add_child(title_card)

func set_health(h: float, weapon: String, ammo: int) -> void:
	health_bar.value = h
	if weapon == "fists":
		weapon_label.text = "Fists"
	else:
		weapon_label.text = "%s  ·  %d" % [Combat.WEAPONS[weapon]["name"], ammo]

func hurt_flash() -> void:
	hurt_rect.color.a = 0.35
	var tw := create_tween()
	tw.tween_property(hurt_rect, "color:a", 0.0, 0.5)

## Mission title card: kicker / title / sub, fades in and out.
func show_title_card(kicker: String, title: String, sub: String, secs := 3.0) -> void:
	(title_card.get_node("kicker") as Label).text = kicker
	(title_card.get_node("title") as Label).text = title
	(title_card.get_node("sub") as Label).text = sub
	title_card.visible = true
	title_card.modulate.a = 0.0
	var tw := create_tween()
	tw.tween_property(title_card, "modulate:a", 1.0, 0.5)
	tw.tween_interval(secs)
	tw.tween_property(title_card, "modulate:a", 0.0, 0.7)
	await tw.finished
	title_card.visible = false


## V1: round speedometer shown only while driving.
class Speedo extends Control:
	var ui: Node
	func _process(_dt: float) -> void:
		queue_redraw()
	func _draw() -> void:
		var w = ui.get("world")
		if w == null or w.player == null or w.player.vehicle == null:
			return
		var kmh: float = w.player.vehicle.kmh()
		var c := Vector2(size.x * 0.5, size.y * 0.62)
		var r := 64.0
		var a0 := PI * 0.8
		var a1 := PI * 2.2
		draw_arc(c, r, a0, a1, 48, Color(1, 1, 1, 0.18), 5.0, true)
		var f := clampf(kmh / 160.0, 0.0, 1.0)
		draw_arc(c, r, a0, lerpf(a0, a1, f), 48, Color(0.35, 0.9, 0.95, 0.9), 5.0, true)
		var na := lerpf(a0, a1, f)
		draw_line(c, c + Vector2(cos(na), sin(na)) * (r - 10.0), Color(0.95, 0.3, 0.25), 2.5, true)
		var font := get_theme_default_font()
		draw_string(font, c + Vector2(-40, 14), "%d" % int(kmh), HORIZONTAL_ALIGNMENT_CENTER, 80, 30, Color(1, 1, 1, 0.95))
		draw_string(font, c + Vector2(-40, 32), "km/h", HORIZONTAL_ALIGNMENT_CENTER, 80, 12, Color(1, 1, 1, 0.6))

# ------------------------------------------------------------------------------- map + GPS (2026-12-27)
var map_screen: MapScreen

## Full-screen pause map (M / Select / MAP button / pause menu). Pauses the game while open.
func open_map() -> void:
	if world == null or world.gps == null:
		return
	for c in menu_layer.get_children():
		c.queue_free()
	if map_screen == null:
		map_screen = MapScreen.new()
		map_screen.name = "Map"
		add_child(map_screen)
		map_screen.setup(world, font_ui, font_title)
		map_screen.closed.connect(_on_map_closed)
	_in_menu = true
	hud.visible = false
	if _touch:
		_touch.visible = false
	get_tree().paused = true
	map_screen.open()

func _on_map_closed() -> void:
	if _touch:
		_touch.visible = true
	_close_menu()
