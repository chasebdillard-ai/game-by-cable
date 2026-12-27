class_name MapScreen
extends Control
## Full-screen pause map of Porto Vero (M / Select / the MAP touch button): a printed 1950s street map
## with named streets, district names, emblems for every point of interest (legend on the right), the
## GPS route and Renzo's position. Set a route: click / tap / A on a spot or an emblem; the same spot or
## emblem again clears it; right click / X / Backspace clears too. Pan: drag, WASD, sticks. Zoom: wheel,
## +/-, LT/RT, the touch buttons. LB/RB jump the cursor between emblems. Close: M, Esc, B, Select, Start.

signal closed

const PAPER := Color(0.87, 0.82, 0.69)
const LAND := Color(0.8, 0.74, 0.6)
const BLOCK := Color(0.74, 0.67, 0.53)
const ROAD := Color(0.97, 0.94, 0.86)
const INK := Color(0.16, 0.13, 0.1)
const WATER := Color(0.55, 0.64, 0.66)
const ROUTE := Color(0.72, 0.13, 0.08)
const BOUNDS := Rect2(-1000, -600, 2040, 900)   # x, z extents of the drawn city (with the expansion)

var world: Node
var gps: Gps
var font: Font
var font_title: Font
var zoom := 3.0                 # px per metre
var center := Vector2(40, 10)   # world x, z at the screen centre
var cursor := Vector2.ZERO
var _drag := false
var _drag_from := Vector2.ZERO
var _press_pos := Vector2.ZERO
var _pad_mode := false
var _emblem_i := -1
var _legend_rows: Array = []    # [Rect2, kind]
var _hover := ""
var _msg := ""
var _msg_t := 0.0

func _init() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	focus_mode = Control.FOCUS_ALL

func setup(w: Node, f: Font, ft: Font) -> void:
	world = w
	gps = w.gps
	font = f
	font_title = ft
	var bar := HBoxContainer.new()
	bar.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	bar.position = Vector2(-560, -84)
	bar.size = Vector2(530, 60)
	bar.add_theme_constant_override("separation", 10)
	add_child(bar)
	for b in [["+", func(): _zoom_at(size * 0.5, 1.35)], ["−", func(): _zoom_at(size * 0.5, 1.0 / 1.35)], ["Clear route", _clear], ["Close", close]]:
		var bt := Button.new()
		bt.text = b[0]
		bt.focus_mode = Control.FOCUS_NONE
		bt.add_theme_font_override("font", font)
		bt.add_theme_font_size_override("font_size", 24)
		bt.custom_minimum_size = Vector2(64 if String(b[0]).length() == 1 else 150, 56)
		bt.pressed.connect(b[1])
		bar.add_child(bt)

func open() -> void:
	visible = true
	var p: Vector3 = gps._here()
	center = Vector2(p.x, p.z)
	zoom = clampf(minf(size.x / 180.0, size.y / 150.0), 1.5, 8.0)
	cursor = size * 0.5
	_emblem_i = -1
	_layout_legend()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	grab_focus()
	queue_redraw()

func close() -> void:
	visible = false
	closed.emit()

# ------------------------------------------------------------------------------------------- coords
func w2s(p: Vector3) -> Vector2:
	return (Vector2(p.x, p.z) - center) * zoom + size * 0.5

func s2w(s: Vector2) -> Vector3:
	var v := (s - size * 0.5) / zoom + center
	return Vector3(v.x, 0, v.y)

func _zoom_at(s: Vector2, f: float) -> void:
	var before := s2w(s)
	zoom = clampf(zoom * f, 0.32, 14.0)
	var after := s2w(s)
	center += Vector2(before.x - after.x, before.z - after.z)
	_clamp_center()
	queue_redraw()

func _clamp_center() -> void:
	center.x = clampf(center.x, BOUNDS.position.x, BOUNDS.end.x)
	center.y = clampf(center.y, BOUNDS.position.y, BOUNDS.end.y)

# ------------------------------------------------------------------------------------------- actions
func activate(s: Vector2) -> void:
	# legend row: route to the nearest emblem of that kind (again: clear)
	for row in _legend_rows:
		if (row[0] as Rect2).has_point(s):
			_route_to_kind(row[1])
			return
	var poi := _poi_at(s)
	if not poi.is_empty():
		if poi["kind"] == "waypoint":
			gps.clear_waypoint()
			_flash("Route cleared")
		elif gps.toggle_waypoint(poi["pos"], poi["name"]):
			_flash("Route set: %s" % poi["name"])
		else:
			_flash("Route cleared")
	else:
		if gps.toggle_waypoint(s2w(s), ""):
			_flash("Waypoint set")
		else:
			_flash("Route cleared")
	queue_redraw()

func _route_to_kind(kind: String) -> void:
	var here: Vector3 = gps._here()
	var best := {}
	var bd := INF
	for p in gps.live_pois():
		if p["kind"] == kind and kind != "waypoint":
			var d := here.distance_to(p["pos"])
			if d < bd:
				bd = d
				best = p
	if best.is_empty():
		return
	if gps.toggle_waypoint(best["pos"], best["name"]):
		_flash("Route set: %s" % best["name"])
		center = Vector2(best["pos"].x, best["pos"].z)
		cursor = size * 0.5
	else:
		_flash("Route cleared")
	queue_redraw()

func _clear() -> void:
	gps.clear_waypoint()
	_flash("Route cleared")
	queue_redraw()

func _flash(t: String) -> void:
	_msg = t
	_msg_t = 2.2

func _poi_at(s: Vector2) -> Dictionary:
	var best := {}
	var bd := 18.0
	for p in gps.live_pois():
		var d := w2s(p["pos"]).distance_to(s)
		if d < bd:
			bd = d
			best = p
	return best

func _jump_emblem(dirn: int) -> void:
	var list: Array = gps.live_pois()
	if list.is_empty():
		return
	list.sort_custom(func(a, b): return a["pos"].x < b["pos"].x if absf(a["pos"].x - b["pos"].x) > 1.0 else a["pos"].z < b["pos"].z)
	_emblem_i = wrapi(_emblem_i + dirn, 0, list.size())
	var p: Vector3 = list[_emblem_i]["pos"]
	center = Vector2(p.x, p.z)
	cursor = size * 0.5
	queue_redraw()

# ------------------------------------------------------------------------------------------- input
func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton:
		var mb: InputEventMouseButton = e
		_pad_mode = false
		cursor = mb.position
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				_drag = true
				_drag_from = mb.position
				_press_pos = mb.position
			else:
				_drag = false
				if mb.position.distance_to(_press_pos) < 8.0:
					activate(mb.position)
		elif mb.button_index == MOUSE_BUTTON_RIGHT and mb.pressed:
			_clear()
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			_zoom_at(mb.position, 1.15)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			_zoom_at(mb.position, 1.0 / 1.15)
		accept_event()
		queue_redraw()
	elif e is InputEventMouseMotion:
		var mm: InputEventMouseMotion = e
		_pad_mode = false
		cursor = mm.position
		if _drag and mm.position.distance_to(_press_pos) >= 8.0:
			center -= mm.relative / zoom
			_clamp_center()
		accept_event()
		queue_redraw()

func _input(e: InputEvent) -> void:
	if not visible:
		return
	var handled := true
	if e.is_action_pressed("map") or e.is_action_pressed("pause") or e.is_action_pressed("ui_cancel"):
		close()
	elif e is InputEventJoypadButton and e.pressed:
		_pad_mode = true
		match (e as InputEventJoypadButton).button_index:
			JOY_BUTTON_A: activate(cursor)
			JOY_BUTTON_X: _clear()
			JOY_BUTTON_B: close()
			JOY_BUTTON_LEFT_SHOULDER: _jump_emblem(-1)
			JOY_BUTTON_RIGHT_SHOULDER: _jump_emblem(1)
			_: handled = false
	elif e is InputEventKey and e.pressed and not e.echo:
		match (e as InputEventKey).physical_keycode:
			KEY_ENTER, KEY_SPACE: activate(cursor)
			KEY_BACKSPACE, KEY_C, KEY_DELETE: _clear()
			KEY_EQUAL, KEY_KP_ADD: _zoom_at(size * 0.5, 1.25)
			KEY_MINUS, KEY_KP_SUBTRACT: _zoom_at(size * 0.5, 0.8)
			KEY_TAB: _jump_emblem(-1 if (e as InputEventKey).shift_pressed else 1)
			_: handled = false
	else:
		handled = false
	if handled:
		get_viewport().set_input_as_handled()

func _process(dt: float) -> void:
	if not visible:
		return
	var moved := false
	# gamepad: left stick moves the cursor (pans at the edge), right stick pans, triggers zoom
	var ls := Vector2(Input.get_joy_axis(0, JOY_AXIS_LEFT_X), Input.get_joy_axis(0, JOY_AXIS_LEFT_Y))
	var rs := Vector2(Input.get_joy_axis(0, JOY_AXIS_RIGHT_X), Input.get_joy_axis(0, JOY_AXIS_RIGHT_Y))
	if ls.length() > 0.2:
		_pad_mode = true
		cursor += ls * 620.0 * dt
		var m := 90.0
		var push := Vector2.ZERO
		if cursor.x < m: push.x = cursor.x - m
		if cursor.x > size.x - m: push.x = cursor.x - (size.x - m)
		if cursor.y < m: push.y = cursor.y - m
		if cursor.y > size.y - m: push.y = cursor.y - (size.y - m)
		center += push / zoom
		cursor = cursor.clamp(Vector2(m, m), size - Vector2(m, m))
		moved = true
	if rs.length() > 0.2:
		center += rs * 360.0 * dt / zoom
		moved = true
	var lt := Input.get_joy_axis(0, JOY_AXIS_TRIGGER_LEFT)
	var rt := Input.get_joy_axis(0, JOY_AXIS_TRIGGER_RIGHT)
	if rt > 0.2 or lt > 0.2:
		_zoom_at(cursor, 1.0 + (rt - lt) * 1.6 * dt)
		moved = true
	# keyboard pan
	var kp := Vector2(float(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT)) - float(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT)),
		float(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN)) - float(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP)))
	if kp != Vector2.ZERO:
		center += kp * 300.0 * dt / zoom
		moved = true
	if moved:
		_clamp_center()
	if _msg_t > 0.0:
		_msg_t -= dt
		moved = true
	var poi := _poi_at(cursor)
	var hv: String = poi.get("name", "")
	if hv != _hover:
		_hover = hv
		moved = true
	if moved:
		queue_redraw()

# ------------------------------------------------------------------------------------------- drawing
func _road(a: Vector3, b: Vector3, half: float, fill: Color, casing := INK) -> void:
	var ext := (b - a).normalized() * half
	draw_line(w2s(a - ext), w2s(b + ext), casing, (half * 2.0 + 1.2) * zoom)
	draw_line(w2s(a - ext), w2s(b + ext), fill, half * 2.0 * zoom)

func _rect_w(x0: float, z0: float, x1: float, z1: float, col: Color, outline := false) -> void:
	var a := w2s(Vector3(x0, 0, z0))
	var b := w2s(Vector3(x1, 0, z1))
	draw_rect(Rect2(a, b - a), col, not outline, 1.0 if outline else -1.0)

func _label_along(a: Vector3, b: Vector3, text: String, fs: int, col := INK) -> void:
	var sa := w2s(a)
	var sb := w2s(b)
	var ang := (sb - sa).angle()
	if ang > PI * 0.5 or ang < -PI * 0.5:
		ang += PI
	var mid := (sa + sb) * 0.5
	var w := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	if w > sa.distance_to(sb) * 0.9:
		return
	draw_set_transform(mid, ang)
	draw_string(font, Vector2(-w * 0.5, fs * 0.35), text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, col)
	draw_set_transform(Vector2.ZERO, 0.0)

func _text_w(p: Vector3, text: String, fs: int, col: Color, f: Font = null) -> void:
	var ff: Font = f if f else font
	var w := ff.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	draw_string(ff, w2s(p) + Vector2(-w * 0.5, 0), text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, col)

func _draw() -> void:
	if gps == null:
		return
	draw_rect(Rect2(Vector2.ZERO, size), PAPER)
	var plan := CityPlan.get_plan()
	# water first (harbour, open sea, the canal, the causeway inlet), engraved hatching
	_rect_w(BOUNDS.position.x - 600, BOUNDS.position.y - 600, BOUNDS.end.x + 600, BOUNDS.end.y + 600, WATER)
	var z := CityLayout.QUAY_Z + 4.0
	var step := 6.0 if zoom > 1.0 else 18.0
	while z < BOUNDS.end.y + 60.0:
		draw_line(w2s(Vector3(BOUNDS.position.x - 60, 0, z)), w2s(Vector3(BOUNDS.end.x + 60, 0, z)), Color(0.42, 0.52, 0.55, 0.5), 1.0)
		z += step
	# land: the old core, the expansion's land, Monte Sereno, the beach
	_rect_w(-122, -112, 178, CityLayout.QUAY_Z, LAND)
	_rect_w(-1000, -600, -430, CityLayout.QUAY_Z, LAND)
	for r in plan.land:
		_rect_w((r as Rect2).position.x, (r as Rect2).position.y, (r as Rect2).end.x, (r as Rect2).end.y, LAND)
	_rect_w(600, 110, 900, 165, Color(0.9, 0.84, 0.66))
	_rect_w(-1000, -600, 1020, -560, LAND)
	# Monte Sereno: engraved contour rings every 6 m
	for k in range(1, 7):
		var hk := float(k) * 5.5
		var s01 := 1.0 - _inv_ss(hk / CityPlan.HILL_H)
		var rr := CityPlan.HILL_R * s01
		var pts := PackedVector2Array()
		for i in 49:
			var a := TAU * i / 48.0
			pts.append(w2s(Vector3(CityPlan.HILL_C.x + cos(a) * rr, 0, CityPlan.HILL_C.y + sin(a) * rr)))
		draw_polyline(pts, Color(0.55, 0.45, 0.3, 0.35), 1.0, true)
	# city blocks between the streets (ink outlines, slightly darker)
	var blocks := [
		[Street.X_WEST, -40, 58, -8.5], [Street.X_WEST, 8.5, 20, 40], [44, 8.5, 58, 40],
		[68, -74, 145, -8.5], [68, 8.5, 145, 74], [-10, -40, 58, -86 + 12], [155, -74, 178, 74],
		[CityLayout.STUB_X, -110, 175, -86], [CityLayout.STUB_X, 40, 58, 74],
	]
	for bk in plan.blocks:
		var br: Rect2 = bk["rect"]
		if bk["style"] != "none":
			blocks.append([br.position.x, br.position.y, br.end.x, br.end.y])
	for bk in blocks:
		_rect_w(bk[0], minf(bk[1], bk[3]), bk[2], maxf(bk[1], bk[3]), BLOCK)
		_rect_w(bk[0], minf(bk[1], bk[3]), bk[2], maxf(bk[1], bk[3]), Color(INK, 0.35), true)
	_draw_specials(plan)
	# Piazza Santa Lucella (paved square)
	_rect_w(Landmarks.PIAZZA_X0, 8.5, Landmarks.PIAZZA_X1, Landmarks.PIAZZA_Z1, Color(0.9, 0.86, 0.74))
	_rect_w(Landmarks.PIAZZA_X0, 8.5, Landmarks.PIAZZA_X1, Landmarks.PIAZZA_Z1, Color(INK, 0.5), true)
	draw_circle(w2s(Vector3((Landmarks.PIAZZA_X0 + Landmarks.PIAZZA_X1) * 0.5, 0, (8.5 + Landmarks.PIAZZA_Z1) * 0.5 + 3.0)), 2.2 * zoom, Color(0.55, 0.64, 0.66))
	_rect_w(0, CityLayout.S_Z + CityLayout.WIDE_HALF, CityLayout.AVE_X1 + 23.5, CityLayout.QUAY_Z, Color(0.84, 0.81, 0.73))
	for pr in [[30.0, 42.0, 150.0], [110.0, 122.0, 140.0]]:
		_rect_w(pr[0], CityLayout.QUAY_Z, pr[1], pr[2], Color(0.62, 0.5, 0.36))
		_rect_w(pr[0], CityLayout.QUAY_Z, pr[1], pr[2], INK, true)
	# streets: ink casing + cream carriageway
	for e in gps.edges:
		var a: Vector3 = gps.nodes[e[0]]
		var b: Vector3 = gps.nodes[e[1]]
		var nm: String = e[2]
		if nm.begins_with("Pier") or nm == "the quay":
			continue
		var half: float = float(e[3]) if e.size() > 3 else 5.0
		_road(a, b, half, INK)
	for e in gps.edges:
		var a: Vector3 = gps.nodes[e[0]]
		var b: Vector3 = gps.nodes[e[1]]
		var nm: String = e[2]
		if nm.begins_with("Pier") or nm == "the quay":
			continue
		var half: float = float(e[3]) if e.size() > 3 else 5.0
		var ext := (b - a).normalized() * half
		draw_line(w2s(a - ext), w2s(b + ext), ROAD, (half * 2.0 - 0.6) * zoom)
	# street names (once per street, on its longest edge)
	var longest := {}
	for e in gps.edges:
		var L: float = (gps.nodes[e[0]] as Vector3).distance_to(gps.nodes[e[1]])
		if not longest.has(e[2]) or L > float(longest[e[2]][0]):
			longest[e[2]] = [L, e]
	var fs := int(clampf(zoom * 4.2, 11.0, 30.0))
	for nm in longest:
		var e: Array = longest[nm][1]
		if nm == "the quay":
			continue
		_label_along(gps.nodes[e[0]], gps.nodes[e[1]], String(nm).to_upper() if not String(nm).begins_with("Pier") else String(nm), fs, INK)
	# district names, engraved style
	var dfs := int(clampf(zoom * 6.0, 14.0, 44.0))
	var dcol := Color(0.35, 0.27, 0.18, 0.55)
	_text_w(Vector3(-20, 0, -26), "LITTLE CALABRIA", dfs, dcol, font_title)
	_text_w(Vector3(105, 0, -100), "GARMENT MILE", dfs, dcol, font_title)
	_text_w(Vector3(105, 0, 50), "PIER ROW", dfs, dcol, font_title)
	_text_w(Vector3(170, 0, -40), "PORTO VERO", int(dfs * 0.8), dcol, font_title)
	_text_w(Vector3(75, 0, 128), "THE HARBOUR", dfs, Color(0.25, 0.33, 0.36, 0.7), font_title)
	_text_w(Vector3(32, 0, 30), "Piazza", int(fs * 0.9), INK)
	for d in plan.districts:
		var lp: Vector2 = d["label"]
		_text_w(Vector3(lp.x, 0, lp.y), String(d["name"]).to_upper(), dfs, dcol, font_title)
	_text_w(Vector3(-200, 0, 260), "THE BAY", dfs, Color(0.25, 0.33, 0.36, 0.7), font_title)
	# GPS route
	if gps.route.size() >= 2:
		var rp := PackedVector2Array()
		for q in gps.route:
			rp.append(w2s(q))
		draw_polyline(rp, Color(0.98, 0.92, 0.78), maxf(6.0, zoom * 2.4) + 3.0, true)
		draw_polyline(rp, ROUTE, maxf(4.0, zoom * 2.4), true)
	# emblems (shops smaller so the map stays readable)
	var er := clampf(zoom * 2.6, 8.0, 16.0)
	var live: Array = gps.live_pois()
	for pass_i in 2:
		for p in live:
			var small: bool = p["kind"] == "shop"
			if (pass_i == 0) != small:
				continue
			Emblems.draw(self, p["kind"], w2s(p["pos"]), er * (0.72 if small else 1.0), p["label"], font)
	# Renzo
	var here: Vector3 = gps._here()
	var pl = world.player
	var fy: float = (pl.vehicle as Node3D).global_rotation.y if pl.vehicle else pl.facing()
	var d := Vector2(sin(fy), cos(fy))
	var c := w2s(here)
	var tri := PackedVector2Array([c + d * 14.0, c + d.rotated(2.45) * 9.0, c + d.rotated(-2.45) * 9.0])
	draw_colored_polygon(tri, Color(0.98, 0.98, 0.95))
	draw_polyline(PackedVector2Array([tri[0], tri[1], tri[2], tri[0]]), INK, 2.0, true)
	_draw_frame()
	_draw_legend()
	# cursor + what is under it
	var cc := cursor
	draw_arc(cc, 13.0, 0, TAU, 24, INK, 2.0, true)
	for k in 4:
		var dv := Vector2.RIGHT.rotated(k * PI * 0.5)
		draw_line(cc + dv * 6.0, cc + dv * 20.0, INK, 2.0)
	if _hover != "":
		var tw := font.get_string_size(_hover, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
		draw_rect(Rect2(cc + Vector2(22, -40), Vector2(tw + 20, 34)), Color(INK, 0.88))
		draw_string(font, cc + Vector2(32, -15), _hover, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color(0.95, 0.9, 0.78))
	if _msg_t > 0.0:
		var mw := font.get_string_size(_msg, HORIZONTAL_ALIGNMENT_LEFT, -1, 26).x
		draw_rect(Rect2(Vector2(size.x * 0.5 - mw * 0.5 - 18, 96), Vector2(mw + 36, 44)), Color(INK, 0.9))
		draw_string(font, Vector2(size.x * 0.5 - mw * 0.5, 128), _msg, HORIZONTAL_ALIGNMENT_LEFT, -1, 26, Color(0.95, 0.85, 0.6))

func _draw_frame() -> void:
	# double ink border, title cartouche, compass, scale bar, help line
	draw_rect(Rect2(Vector2(14, 14), size - Vector2(28, 28)), INK, false, 3.0)
	draw_rect(Rect2(Vector2(22, 22), size - Vector2(44, 44)), INK, false, 1.0)
	var t := "PORTO VERO"
	draw_rect(Rect2(Vector2(40, 36), Vector2(360, 92)), Color(PAPER, 0.96))
	draw_rect(Rect2(Vector2(40, 36), Vector2(360, 92)), INK, false, 2.0)
	draw_string(font_title, Vector2(58, 84), t, HORIZONTAL_ALIGNMENT_LEFT, -1, 40, INK)
	draw_string(font, Vector2(60, 114), "City map · 1954", HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(INK, 0.8))
	# compass rose
	var cp := Vector2(size.x - 330, 96)
	draw_colored_polygon(PackedVector2Array([cp + Vector2(0, -42), cp + Vector2(9, 0), cp + Vector2(0, 8), cp + Vector2(-9, 0)]), INK)
	draw_colored_polygon(PackedVector2Array([cp + Vector2(0, 42), cp + Vector2(9, 0), cp + Vector2(0, -8), cp + Vector2(-9, 0)]), Color(INK, 0.35))
	draw_arc(cp, 26.0, 0, TAU, 32, INK, 1.0, true)
	draw_string(font_title, cp + Vector2(-8, -48), "N", HORIZONTAL_ALIGNMENT_LEFT, -1, 22, INK)
	# scale bar (50 m)
	var sb := Vector2(48, size.y - 60)
	var bar_m := 50.0 if zoom > 1.6 else (200.0 if zoom > 0.45 else 500.0)
	var L := bar_m * zoom
	draw_rect(Rect2(sb, Vector2(L, 7)), INK)
	draw_rect(Rect2(sb + Vector2(L * 0.5, 0), Vector2(L * 0.5, 7)), PAPER)
	draw_rect(Rect2(sb, Vector2(L, 7)), INK, false, 1.0)
	draw_string(font, sb + Vector2(0, -6), "%d m" % int(bar_m), HORIZONTAL_ALIGNMENT_LEFT, -1, 18, INK)
	var help := "A set / clear route  ·  X clear  ·  LB RB next emblem  ·  LT RT zoom  ·  B close" if _pad_mode else "Click a spot or an emblem: set route (again: clear)  ·  right click: clear  ·  drag: pan  ·  wheel: zoom  ·  M: close"
	draw_string(font, Vector2(sb.x + maxf(L, 60.0) + 30, size.y - 48), help, HORIZONTAL_ALIGNMENT_LEFT, size.x - 700, 19, Color(INK, 0.85))

const LEGEND := ["giver", "objective", "waypoint", "hideout", "home", "trattoria", "gym", "club", "diner", "gas", "church", "police", "shop", "landmark", "theater", "market", "stadium", "beach", "motel", "overlook", "rail"]

func _rh() -> float:
	return clampf((size.y - 240.0) / LEGEND.size(), 20.0, 34.0)

## Legend rows (also the click / tap targets that route to the nearest emblem of a kind).
func _layout_legend() -> void:
	_legend_rows.clear()
	var rh := _rh()
	var y := 160.0 + 46.0
	for k in LEGEND:
		_legend_rows.append([Rect2(Vector2(size.x - 310.0, y - rh * 0.42), Vector2(270, rh)), k])
		y += rh

func _draw_legend() -> void:
	_layout_legend()
	var kinds: Array = LEGEND
	var x := size.x - 300.0
	var y := 160.0
	var rh := _rh()
	var h := 46.0 + kinds.size() * rh
	draw_rect(Rect2(Vector2(x - 16, y - 14), Vector2(282, h)), Color(PAPER, 0.96))
	draw_rect(Rect2(Vector2(x - 16, y - 14), Vector2(282, h)), INK, false, 2.0)
	draw_string(font_title, Vector2(x, y + 20), "Legend", HORIZONTAL_ALIGNMENT_LEFT, -1, 26, INK)
	y += 46.0
	for k in kinds:
		var lab := "GV" if k == "giver" else ""
		Emblems.draw(self, k, Vector2(x + 14, y + 4), minf(12.0, rh * 0.36), lab, font)
		draw_string(font, Vector2(x + 40, y + rh * 0.35), String((Gps.KINDS[k] as Array)[0]), HORIZONTAL_ALIGNMENT_LEFT, -1, int(minf(21.0, rh * 0.62)), INK)
		y += rh


static func _inv_ss(y: float) -> float:
	# inverse of smoothstep on 0..1 (bisection), for the hill contours
	var lo := 0.0
	var hi := 1.0
	for i in 20:
		var m := (lo + hi) * 0.5
		if m * m * (3.0 - 2.0 * m) < y:
			lo = m
		else:
			hi = m
	return 1.0 - (lo + hi) * 0.5

## City expansion landmarks drawn as on a printed map: the Duomo's cross plan, the stadium, rail tracks,
## gasholders, the canal and lift bridge, the beach and amusement pier, the drive-in, the market hall.
func _draw_specials(plan: CityPlan) -> void:
	var stone := Color(0.66, 0.6, 0.5)
	for sp in plan.specials:
		var k: String = sp["kind"]
		if not sp.has("rect"):
			continue
		var r: Rect2 = sp["rect"]
		match k:
			"duomo":
				_rect_w(r.position.x + 4, -72, r.end.x - 4, -6, Color(0.9, 0.86, 0.74))
				_rect_w(-245, -141, -185, -74, stone)
				_rect_w(-252, -132, -178, -120, stone)
				_rect_w(-245, -141, -185, -74, INK, true)
				draw_circle(w2s(Vector3(-215, 0, -36)), maxf(2.0, 4.2 * zoom), Color(0.55, 0.64, 0.66))
			"stadium":
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, stone)
				_rect_w(r.position.x + 20, r.position.y + 20, r.end.x - 20, r.end.y - 20, Color(0.55, 0.68, 0.42))
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, INK, true)
			"railyard":
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, Color(0.72, 0.68, 0.6))
				for t in 9:
					var tz := r.position.y + 8.0 + t * 10.5
					draw_line(w2s(Vector3(r.position.x + 4, 0, tz)), w2s(Vector3(r.end.x - 4, 0, tz)), Color(INK, 0.55), maxf(1.0, zoom * 0.6))
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, Color(INK, 0.4), true)
			"gasworks":
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, Color(0.72, 0.68, 0.6))
				for gp in [Vector3(214, 0, -30), Vector3(254, 0, 20)]:
					draw_circle(w2s(gp), 15.0 * zoom, stone)
					draw_arc(w2s(gp), 15.0 * zoom, 0, TAU, 32, INK, 1.0, true)
			"canal":
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, WATER)
			"liftbridge":
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, Color(0.4, 0.46, 0.44))
			"beach":
				_rect_w(r.position.x, 103.5, r.end.x, 110, Color(0.62, 0.5, 0.36))
			"amusement":
				_rect_w(r.position.x, 110, r.end.x, 270, Color(0.62, 0.5, 0.36))
				_rect_w(r.position.x, 110, r.end.x, 270, INK, true)
				draw_arc(w2s(Vector3(r.get_center().x, 0, 240)), 8.0 * zoom, 0, TAU, 24, INK, 1.5, true)
			"drivein":
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, Color(0.8, 0.76, 0.66))
				_rect_w(r.position.x + 54, r.position.y + 2, r.end.x - 54, r.position.y + 6, INK)
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, Color(INK, 0.4), true)
			"market":
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, Color(0.9, 0.86, 0.74))
				_rect_w(r.get_center().x - 24, -70, r.get_center().x + 24, -44, stone)
			"cityhall", "theater", "bank", "department":
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, stone)
				_rect_w(r.position.x, r.position.y, r.end.x, r.end.y, INK, true)
