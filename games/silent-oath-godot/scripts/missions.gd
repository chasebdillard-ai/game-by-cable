class_name Missions
extends Node
## G3 mission framework + Act I/II missions 1–19 ported from the browser build (games/silent-oath/src/missions.ts);
## G4 adds missions 20–22 from the GDD (docs/gdd/03-missions.md) and steps if / ledge / roofchase / choice / tween.
## Each mission is a list of step dictionaries run in order. Steps: say (voiced scene, waits for the audio),
## card (title card), npc / car (spawn), enter, board / unboard, goto, route, fight, targets, give, wanted,
## lose_heat, pickup, timer, weather, tail, ram, race, chase, barricades, fire, boxing, wait.
## Progress (missions done, cash) is saved in user:// through SaveGame. A failed mission offers a retry.

const DEFS := [
	# id, title, giver, letter, start place, fallback start, reward, kicker
	["offTheBoat", "Off the Boat", "Gino Valli", "G", "Pier 9", Vector3(36, 0.2, 112), 50, "ACT I · PIER 9"],
	["breadAndButter", "Bread and Butter", "Rosa Valli", "R", "Forno Valli", Vector3(-20, 0.15, -6.5), 40, "ACT I · FORNO VALLI"],
	["protectionMoney", "Protection Money", "Rosa Valli", "R", "Forno Valli", Vector3(-20, 0.15, -6.5), 60, "ACT I · FORNO VALLI"],
	["uncleFausto", "Uncle Fausto", "Fausto Ricci", "F", "Club Corallo", Vector3(140, 0.15, -20), 150, "ACT I · CLUB CORALLO"],
	["ginosMarker", "Gino's Marker", "Fausto Ricci", "F", "Club Corallo", Vector3(140, 0.15, -20), 300, "ACT I · CLUB CORALLO"],
	["hotIron", "Hot Iron", "Tavi Russo", "T", "Russo Auto Wrecking", Vector3(30, 0.15, 72), 350, "ACT I · RUSSO AUTO WRECKING"],
	["paperRoute", "Paper Route", "Fausto Ricci", "F", "Club Corallo", Vector3(140, 0.15, -20), 250, "ACT I · CLUB CORALLO"],
	["shootingGallery", "The Shooting Gallery", "Fausto Ricci", "F", "Club Corallo", Vector3(140, 0.15, -20), 400, "ACT I · CLUB CORALLO"],
	["rainCheck", "Rain Check", "Don Aurelio Brancati", "B", "Santa Lucella", Vector3(60, 0.15, -88), 600, "ACT I · SANTA LUCELLA"],
	["lastCallAlabaster", "Last Call at the Alabaster", "Teddy Silk", "S", "The Alabaster Room", Vector3(140, 0.15, 20), 500, "ACT I · CLUB ALABASTER"],
	["whoseGarage", "Whose Garage?", "Gino Valli", "G", "Valli Motors", Vector3(140, 0.15, -40), 750, "ACT I · VALLI MOTORS"],
	["kissTheRing", "Kiss the Ring", "Don Aurelio Brancati", "B", "Club Corallo", Vector3(140, 0.15, -20), 1500, "ACT I · CHRISTMAS EVE"],
	["ironAndAsphalt", "Iron and Asphalt", "Gino Valli", "G", "Harbor Bar", Vector3(60, 0.15, 72), 900, "ACT II · EAST WHARF"],
	["docksideManifest", "The Midnight Manifest", "Tavi Russo", "T", "Ship Chandler", Vector3(90, 0.15, 72), 1200, "ACT II · PIER 8"],
	["harborRun", "Run the Channel", "Nino", "N", "Pier Row Fish Market", Vector3(110, 0.15, 72), 1400, "ACT II · THE QUAY"],
	["theSyndicateOath", "Porto Vero Rising", "Don Aurelio Brancati", "B", "Santa Lucella", Vector3(60, 0.15, -88), 2500, "ACT II · SANTA LUCELLA"],
	["fixIsIn", "The Fix Is In", "Fausto Ricci", "F", "Salerno's Boxing Club", Vector3(56, 0.15, 89), 1200, "ACT II · SALERNO'S BOXING CLUB"],
	["armored", "Armored", "Tavi Russo", "T", "Russo Auto Wrecking", Vector3(30, 0.15, 72), 6000, "ACT II · RUSSO AUTO WRECKING"],
	["whitewalls", "Whitewalls", "Rocco Corvo", "C", "Garment Mile start", Vector3(26, 0.15, -74), 500, "ACT II · GARMENT MILE · MIDNIGHT"],
	["unionDues", "Union Dues", "Donna Ottavia Sabatelli", "O", "Union Hall Local 54", Vector3(100, 0.15, -73.5), 1500, "ACT II · GARMENT MILE"],
	["ratOnPier9", "A Rat on Pier 9", "Fausto Ricci", "F", "Club Corallo", Vector3(140, 0.15, -20), 900, "ACT II · CLUB CORALLO"],
	["silkSheets", "Silk Sheets", "Teddy Silk", "S", "The Alabaster Room", Vector3(140, 0.15, 20), 1200, "ACT II · CLUB ALABASTER"],
]

const AV_THUG := ["Male_Adult_03", "Business_Male_04", "Male_Adult_14", "Business_Male_05", "Business_Male_03", "Delivery_Male_01"]

var world: Node
var active := ""
var prompt_text := ""
var autoplay := false          # headless test: satisfy every step automatically
var _def: Array = []
var _steps: Array = []
var _si := 0
var _st := {}
var _target = null
var _keys := {}
var _spawned: Array = []
var _timer := -1.0
var _retry := false
var _retry_id := ""
var _retry_t := 0.0
var _busy := false
var _lenient := false
var _lines := {}
var _marker: Node3D
var _beam: MeshInstance3D
var _beam_label: Label3D
var _fail_reason := ""
var _gen := 0                  # bumps on every start/stop so stale awaits do nothing

func setup(w: Node) -> void:
	world = w
	var f := FileAccess.open("res://data/mission_lines.json", FileAccess.READ)
	var d = JSON.parse_string(f.get_as_text())
	for k in d:
		for sc in d[k]:
			_lines[sc["scene"]] = sc["lines"]
	_beam = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.55
	cm.bottom_radius = 0.55
	cm.height = 30.0
	cm.cap_top = false
	cm.cap_bottom = false
	_beam.mesh = cm
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(1.0, 0.74, 0.3, 0.14)
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_beam.material_override = m
	_beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_beam.visible = false
	world.add_child(_beam)
	_beam_label = Label3D.new()
	_beam_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_beam_label.no_depth_test = true
	_beam_label.fixed_size = true
	_beam_label.pixel_size = 0.0018
	_beam_label.font_size = 30
	_beam_label.outline_size = 8
	_beam_label.modulate = Color(1.0, 0.8, 0.4)
	_beam_label.visible = false
	world.add_child(_beam_label)
	_build_marker()

# ------------------------------------------------------------------------------------------------ queries
func police_lenient() -> bool:
	return active != "" and _lenient

func blocks_interactions() -> bool:
	return prompt_text != ""

func is_done(id: String) -> bool:
	return bool(SaveGame.get_flag("m_" + id, false))

func next_def() -> Array:
	for d in DEFS:
		if not is_done(d[0]):
			return d
	return []

func done_count() -> int:
	var n := 0
	for d in DEFS:
		if is_done(d[0]):
			n += 1
	return n

func markers() -> Array:
	if active != "":
		return []
	var d := next_def()
	return [] if d.is_empty() else [[start_pos(d), d[3]]]

func target_pos():
	return _target if active != "" else null

func start_pos(d: Array) -> Vector3:
	return P(d[4], d[5])

## World point for a place name (falls back to `fb`), snapped to the ground.
func P(n: String, fb := Vector3.ZERO) -> Vector3:
	var p: Array = world.place(n)
	var v: Vector3 = p[0] if p.size() > 0 else fb
	return ground(v)

func yaw_of(n: String) -> float:
	var p: Array = world.place(n)
	return float(p[1]) if p.size() > 0 else 0.0

## A road spot in front of a place: [position, yaw along the street].
func curbside(n: String, fb: Vector3) -> Array:
	var p: Array = world.place(n)
	if p.is_empty():
		return [ground(fb), 0.0]
	var y: float = p[1]
	var fwd := Vector3(sin(y), 0, cos(y))
	return [ground((p[0] as Vector3) - fwd * 4.8), y + PI * 0.5]

func ground(v: Vector3) -> Vector3:
	var space: PhysicsDirectSpaceState3D = (world as Node3D).get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(v + Vector3(0, 6, 0), v - Vector3(0, 12, 0), 1)
	var ex: Array = [world.player.get_rid()]
	for c in world.cars:
		if is_instance_valid(c):
			ex.append((c as Car).get_rid())
	q.exclude = ex
	var hit := space.intersect_ray(q)
	return (hit["position"] as Vector3) + Vector3(0, 0.02, 0) if hit else Vector3(v.x, maxf(v.y, 0.0), v.z)

func ppos() -> Vector3:
	var pl: Player = world.player
	return (pl.vehicle as Node3D).global_position if pl.vehicle else pl.global_position

# ------------------------------------------------------------------------------------------------ marker
func _build_marker() -> void:
	_marker = Node3D.new()
	world.add_child(_marker)
	var ring := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.8
	cm.bottom_radius = 0.8
	cm.height = 1.1
	cm.cap_top = false
	cm.cap_bottom = false
	ring.mesh = cm
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(1.0, 0.72, 0.28, 0.16)
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	ring.material_override = m
	ring.position.y = 0.55
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_marker.add_child(ring)
	var l := Label3D.new()
	l.name = "Letter"
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = 96
	l.pixel_size = 0.006
	l.outline_size = 16
	l.modulate = Color(1.0, 0.78, 0.36)
	l.position.y = 2.4
	_marker.add_child(l)
	_refresh_marker()

func _refresh_marker() -> void:
	var d := next_def()
	_marker.visible = active == "" and not d.is_empty() and world.get("cinematic") != true
	if not d.is_empty():
		_marker.global_position = start_pos(d)
		(_marker.get_node("Letter") as Label3D).text = d[3]

# ------------------------------------------------------------------------------------------------ per frame
func _process(dt: float) -> void:
	if world.player == null:
		return
	var pl: Player = world.player
	prompt_text = ""
	if _retry_t > 0.0:
		_retry_t -= dt
		if active == "" and not pl.dead:
			prompt_text = "[E / X]  Retry %s" % _title(_retry_id)
			if Input.is_action_just_pressed("interact") or autoplay:
				_retry_t = 0.0
				start(_retry_id, true)
				return
	# cinematics (trailer shots, cutscene cameras): no gameplay markers floating in frame
	var cine: bool = world.get("cinematic") == true
	_marker.visible = _marker.visible and not cine
	if active == "":
		_beam.visible = false
		_beam_label.visible = false
		var d := next_def()
		if not d.is_empty() and pl.vehicle == null and not pl.input_locked and prompt_text == "":
			if pl.global_position.distance_to(start_pos(d)) < 2.4:
				prompt_text = "[E / X]  %s — %s" % [d[1], d[2]]
				if Input.is_action_just_pressed("interact"):
					start(d[0])
		return
	# objective beam
	if _target != null and not cine:
		var t: Vector3 = _target
		_beam.visible = true
		_beam.global_position = t + Vector3(0, 15.0, 0)
		_beam_label.visible = true
		_beam_label.global_position = t + Vector3(0, 3.2, 0)
		_beam_label.text = "%d m" % int(ppos().distance_to(t))
	else:
		_beam.visible = false
		_beam_label.visible = false
	if _timer >= 0.0:
		_timer -= dt
		if _timer <= 0.0:
			_timer = -1.0
			fail("Out of time")
			return
	if _busy:
		if autoplay:
			world.ui._skip = true
		return
	_check_fail()
	if active == "":
		return
	if _si >= _steps.size():
		_complete()
		return
	_tick(_steps[_si], dt)

func _title(id: String) -> String:
	for d in DEFS + [FirstFavor.DEF]:
		if d[0] == id:
			return d[1]
	return id

# ------------------------------------------------------------------------------------------------ start / end
func start(id: String, retry := false) -> void:
	_def = []
	for d in DEFS + [FirstFavor.DEF]:      # + Oath Keeper Pack bonus mission (scripts/first_favor.gd)
		if d[0] == id:
			_def = d
	if _def.is_empty():
		return
	_cleanup()
	_gen += 1
	active = id
	_retry = retry
	_si = 0
	_st = {}
	_timer = -1.0
	_lenient = false
	_steps = call("_m_" + id)
	world.ui.objective("")
	_marker.visible = false
	if retry:
		var pl: Player = world.player
		if pl.vehicle:
			world._exit_car()
		pl.global_position = start_pos(_def) + Vector3(0, 0.1, 0)
		pl.velocity = Vector3.ZERO
		pl.snap_camera()
	world.police.clear()
	if not retry:
		world.ui.show_title_card(_def[7], String(_def[1]).to_upper(), "%s" % _def[2], 2.6)
	Sfx.play_ui(world, "blip")

func _next() -> void:
	_si += 1
	_st = {}

func fail(reason: String) -> void:
	if active == "":
		return
	print("MISSION FAIL ", active, " step ", _si, ": ", reason)
	var id := active
	_fail_reason = reason
	world.player.input_locked = false
	_end()
	_retry_id = id
	_retry_t = 12.0
	world.ui.objective("")
	world.ui.banner("MISSION FAILED", reason, 2.5)

func _complete() -> void:
	var id := active
	var reward: int = _def[6]
	world.cash += reward
	SaveGame.set_flag("m_" + id, true)
	_end()
	var n := next_def()
	var sub := "%s · +$%d" % [_def[1], reward]
	if not n.is_empty():
		sub += " · Next: %s (%s, %s on the map)" % [n[1], n[2], n[3]]
	else:
		sub += " · More of Act II is on the way"
	Sfx.play_ui(world, "cash")
	world.ui.banner("MISSION PASSED", sub, 4.0)
	world.ui.objective("" if n.is_empty() else "Next: %s — find %s (%s on the map)" % [n[1], String(n[2]).split(" ")[0], n[3]])
	SaveGame.save_slot()

func _end() -> void:
	_gen += 1
	active = ""
	_busy = false
	_timer = -1.0
	_target = null
	_lenient = false
	_cleanup()
	_refresh_marker()

func _cleanup() -> void:
	var pl: Player = world.player
	for n in _spawned:
		if not is_instance_valid(n):
			continue
		if n is Car and pl.vehicle == n:
			continue            # leave the car the player sits in
		if n is Car:
			world.cars.erase(n)
		if n is StoryNPC:
			world.npcs.erase(n)
		(n as Node).queue_free()
	_spawned.clear()
	_keys.clear()

# ------------------------------------------------------------------------------------------------ spawning
func _npc(key: String, display: String, avatar: String, at: Vector3, yaw := 0.0, hostile := false, weapon := "fists", hat := "") -> StoryNPC:
	var n := StoryNPC.new()
	world.add_child(n)
	n.setup(world, avatar, display, hat)
	n.place(ground(at), yaw)
	n.hostile = hostile
	n.invulnerable = not hostile
	n.arm(weapon)
	if hostile:
		n.target = world.player
		n.mode = "fight"
	world.npcs.append(n)
	_spawned.append(n)
	if key != "":
		_keys[key] = n
	return n

func _car(key: String, model: String, at: Vector3, yaw: float, paint = null) -> Car:
	var c := Car.new()
	c.model_name = model
	if paint != null:
		c.paint = paint
		c.repaint = true
	c.set_meta("owned", true)
	world.add_child(c)
	c.global_transform = Transform3D(Basis(Vector3.UP, yaw), ground(at) + Vector3(0, 0.15, 0))
	world.cars.append(c)
	_spawned.append(c)
	if key != "":
		_keys[key] = c
	return c

func _prop_box(at: Vector3, size: Vector3, col: Color) -> StaticBody3D:
	var b := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = size
	cs.shape = bs
	cs.position.y = size.y * 0.5
	b.add_child(cs)
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.position.y = size.y * 0.5
	mi.material_override = Mats.plain(col, 0.8, 0.0, "mprop_%s" % col.to_html())
	b.add_child(mi)
	world.add_child(b)
	b.global_position = ground(at)
	_spawned.append(b)
	return b

# ------------------------------------------------------------------------------------------------ fail checks
func _check_fail() -> void:
	for k in _keys:
		var n = _keys[k]
		if not is_instance_valid(n):
			continue
		if n is Car and (n as Car).get_meta("protect", false) and (n as Car).health <= 0.0:
			fail(String((n as Car).get_meta("protect_msg", "The car was wrecked")))
			return
		if n is StoryNPC and (n as StoryNPC).get_meta("protect", false) and not (n as StoryNPC).alive():
			fail("%s didn't make it" % (n as StoryNPC).display_name)
			return

func _obj(t: String) -> void:
	world.ui.objective(t)

func _protect_car(c: Car, msg: String) -> void:
	c.set_meta("protect", true)
	c.set_meta("protect_msg", msg)

# ------------------------------------------------------------------------------------------------ steps
func _tick(s: Dictionary, dt: float) -> void:
	var pl: Player = world.player
	if s.has("if"):
		var cond: Array = s["if"]
		if String(SaveGame.get_flag(cond[0], "")) != String(cond[1]):
			_next()
			return
	var first := not _st.has("init")
	if first:
		_st["init"] = true
		if s.has("obj"):
			_obj(s["obj"])
		if s.has("lenient"):
			_lenient = bool(s["lenient"])
	match String(s["t"]):
		"say":
			if _retry and not s.get("always", false):
				_next()
				return
			_say(s)
		"say_async":
			_say_async(s)
			_next()
		"card":
			world.ui.show_title_card(s["kicker"], s["title"], s.get("sub", ""), 2.6)
			_next()
		"npc":
			var n := _npc(s["key"], s["name"], s.get("avatar", "Male_Adult_02"), s["at"], float(s.get("yaw", 0.0)), false, s.get("weapon", "fists"), s.get("hat", ""))
			if s.get("protect", false):
				n.set_meta("protect", true)
			if s.has("tint"):
				n.person.tint_clothes(s["tint"])
			if s.get("follow", false):
				n.target = pl
				n.mode = "follow"
			_next()
		"car":
			var c := _car(s["key"], s.get("model", "1950s-sedan"), s["at"], float(s.get("yaw", 0.0)), s.get("paint", null))
			if s.has("protect"):
				_protect_car(c, s["protect"])
			_next()
		"enter":
			var c: Car = _keys[s["car"]]
			_target = c.global_position
			if autoplay and pl.vehicle != c:
				if pl.vehicle:
					world._exit_car()
				pl.global_position = c.global_position + Vector3(2, 0.3, 0)
				world._enter_car(c)
			if pl.vehicle == c:
				_next()
		"board":
			var n: StoryNPC = _keys[s["npc"]]
			n.hide_in_car()
			_next()
		"unboard":
			var c: Car = _keys[s["car"]]
			var n: StoryNPC = _keys[s["npc"]]
			n.show_at(ground(c.global_position + c.global_transform.basis.x * -1.8), c.global_rotation.y)
			n.invulnerable = true
			_next()
		"goto":
			_goto(s, dt)
		"route":
			_route(s)
		"fight":
			_fight(s)
		"targets":
			_targets(s)
		"give":
			pl.give_weapon(s["weapon"], int(s["rounds"]))
			world.ui.toast(s.get("msg", "+%d rounds" % int(s["rounds"])), 2.5)
			_next()
		"wanted":
			world.police.crime(s.get("kind", "mission"), ppos(), int(s["level"]), true)
			_next()
		"lose_heat":
			_target = null
			if autoplay:
				world.police.clear()
			if world.police.level == 0:
				_next()
		"pickup":
			_pickup(s, dt)
		"timer":
			_timer = float(s["secs"])
			_next()
		"timer_off":
			_timer = -1.0
			_next()
		"weather":
			world.weather.set_state(s["state"], false)
			_next()
		"hour":
			world.hour = float(s["h"])
			_next()
		"tail":
			_tail(s, dt)
		"ram":
			_ram(s, dt)
		"race":
			_race(s, dt)
		"chase":
			_chase(s)
			_next()
		"barricades":
			_barricades(s)
		"fire":
			_fire(s["at"])
			_next()
		"boxing":
			_boxing(s, dt)
		"wait":
			_st["t"] = float(_st.get("t", 0.0)) + dt
			if _st["t"] >= float(s["secs"]) or autoplay:
				_next()
		"tp":
			if s.get("fade", false) and not autoplay:
				_tp_fade(s)
			else:
				pl.global_position = (s["at"] if s.get("exact", false) else ground(s["at"])) + Vector3(0, 0.1, 0)
				pl.velocity = Vector3.ZERO
				pl.snap_camera()
				if s.has("toast"):
					world.ui.toast(s["toast"], 2.5)
				_next()
		"ledge":
			_ledge(s, dt)
		"roofchase":
			_roofchase(s, dt)
		"choice":
			_choice(s)
		"flag":
			SaveGame.set_flag(s["k"], s["v"])
			_next()
		"stat":
			# story standing (GDD: Honor, Brancati Respect, Sabatelli standing) kept in the save flags
			SaveGame.set_flag(s["k"], int(SaveGame.get_flag(s["k"], 0)) + int(s["d"]))
			world.ui.toast("%s %+d" % [s.get("label", s["k"]), int(s["d"])], 2.5)
			_next()
		"sfx":
			Sfx.play(world, s["kind"], s.get("at", ppos()), float(s.get("db", 0.0)))
			_next()
		"tween":
			var nd = _keys.get(s["key"])
			if nd is Node3D:
				var tw := (nd as Node3D).create_tween()
				tw.tween_property(nd, "global_position", s["to"], float(s.get("secs", 8.0))).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN)
			_next()
		"hide":
			var hn = _keys.get(s["key"])
			if hn is StoryNPC:
				(hn as StoryNPC).hide_in_car()
			_next()
		"heal":
			pl.health = 100.0
			_next()
		"free":
			var n = _keys.get(s["key"])
			if n is StoryNPC:
				(n as StoryNPC).mode = "flee"
				(n as StoryNPC).target = pl
			_next()
		_:
			push_warning("mission step %s unknown" % s["t"])
			_next()

func _speakers() -> Dictionary:
	var sp := {"Renzo": world.player.person}
	for k in _keys:
		var n = _keys[k]
		if n is StoryNPC and is_instance_valid(n) and (n as StoryNPC).visible:
			sp[(n as StoryNPC).display_name] = (n as StoryNPC).person
	return sp

func _ids(s: Dictionary) -> Array:
	var lines: Array = _lines.get(s["scene"], [])
	var a: int = int(s.get("from", 0))
	var b: int = int(s.get("to", lines.size()))
	var ids: Array = []
	for i in range(a, mini(b, lines.size())):
		ids.append(lines[i]["voice"])
	return ids

func _say(s: Dictionary) -> void:
	_busy = true
	var g := _gen
	var lock: bool = s.get("lock", world.player.vehicle == null)
	if lock:
		world.player.input_locked = true
	# face the speaker
	if s.has("face") and _keys.has(s["face"]):
		var n: StoryNPC = _keys[s["face"]]
		var to: Vector3 = n.global_position - world.player.global_position
		if world.player.vehicle == null:
			world.player.set_facing(atan2(to.x, to.z))
		n.face_yaw = atan2(-to.x, -to.z)
	await world.ui.dialogue(_ids(s), _speakers())
	if g != _gen:
		return
	if lock:
		world.player.input_locked = false
	_busy = false
	_next()

func _say_async(s: Dictionary) -> void:
	world.ui.dialogue(_ids(s), _speakers())

func _goto(s: Dictionary, _dt: float) -> void:
	var pl: Player = world.player
	var at: Vector3 = s["at"]
	if s.has("car"):
		var c: Car = _keys[s["car"]]
		if pl.vehicle != c:
			_target = c.global_position
			_obj(s.get("back", "Get back in the car"))
			_st["warned"] = true
			if autoplay:
				world._enter_car(c)
			return
		elif _st.get("warned", false):
			_st["warned"] = false
			_obj(s.get("obj", ""))
	_target = at
	if autoplay:
		if s.get("on_foot", false) and pl.vehicle:
			world._exit_car()
		var v: Node3D = pl.vehicle if pl.vehicle else pl
		if v is Car:
			(v as Car).linear_velocity = Vector3.ZERO
			v.global_position = at + Vector3(0, 0.5, 0)
		else:
			v.global_position = at + Vector3(0, 0.1, 0)
	var r := float(s.get("r", 4.0 if pl.vehicle else 2.2))
	if ppos().distance_to(at) < r:
		if s.get("on_foot", false) and pl.vehicle:
			_obj("Get out of the car")
			return
		if pl.vehicle and (pl.vehicle as Car).linear_velocity.length() > 4.0 and s.get("stop", true):
			return
		_next()

func _route(s: Dictionary) -> void:
	var pl: Player = world.player
	var pts: Array = s["pts"]
	var i: int = int(_st.get("i", 0))
	if s.has("car"):
		var c: Car = _keys[s["car"]]
		if pl.vehicle != c:
			_target = c.global_position
			_obj(s.get("back", "Get back in the car"))
			if autoplay:
				world._enter_car(c)
			return
	var p: Vector3 = pts[i]
	_target = p
	_obj(String(s["obj"]) % [i, pts.size()] if String(s["obj"]).count("%d") == 2 else s["obj"])
	if autoplay:
		var v: Node3D = pl.vehicle if pl.vehicle else pl
		v.global_position = p + Vector3(0, 0.4, 0)
		if v is Car:
			(v as Car).linear_velocity = Vector3.ZERO
	if ppos().distance_to(p) < float(s.get("r", 4.5)):
		Sfx.play_ui(world, "cash" if s.get("cash", false) else "blip")
		if s.has("pay"):
			world.cash += int(s["pay"])
		i += 1
		_st["i"] = i
		var ev: Dictionary = s.get("on", {})
		if ev.has(str(i)):
			var e: Dictionary = ev[str(i)]
			if e.has("wanted"):
				world.police.crime("mission", ppos(), int(e["wanted"]), true)
			if e.has("say"):
				_say_async({"scene": e["say"], "from": e.get("from", 0), "to": e.get("to", 99)})
			if e.has("toast"):
				world.ui.toast(e["toast"], 2.5)
		if i >= pts.size():
			_next()

func _fight(s: Dictionary) -> void:
	if not _st.has("spawned"):
		_st["spawned"] = true
		_lenient = true
		var at: Vector3 = s["at"]
		var n: int = s["n"]
		var list: Array = []
		var weapons: Array = s.get("weapons", ["fists"])
		for k in n:
			var a := TAU * float(k) / n + 0.4
			var off := Vector3(cos(a), 0, sin(a)) * float(s.get("spread", 4.0))
			var w: String = weapons[k % weapons.size()]
			var nm: String = s.get("name", "Thug")
			var npc := _npc("", nm, AV_THUG[k % AV_THUG.size()], at + off, 0.0, true, w, "fedora" if k % 2 == 0 else "flatcap")
			npc.ko_only = s.get("ko", false)
			npc.accuracy = float(s.get("acc", 0.5))
			npc.health = float(s.get("hp", 60.0))
			npc.max_health = npc.health
			list.append(npc)
		if s.has("boss"):
			var b: Dictionary = s["boss"]
			var bn := _npc("boss", b["name"], b.get("avatar", "Business_Male_01"), at + Vector3(0, 0, -2), 0.0, true, b.get("weapon", "revolver"), "fedora")
			bn.health = float(b.get("hp", 200.0))
			bn.max_health = bn.health
			bn.accuracy = 0.6
			list.append(bn)
		if s.has("extra") and _keys.has(s["extra"]):
			var x: StoryNPC = _keys[s["extra"]]
			x.hostile = true
			x.invulnerable = false
			x.ko_only = s.get("ko", false)
			x.health = float(s.get("hp", 60.0))
			x.max_health = x.health
			x.target = world.player
			x.mode = "fight"
			list.append(x)
		_st["list"] = list
		if s.has("say"):
			_say_async({"scene": s["say"], "from": s.get("from", 0), "to": s.get("to", 99)})
	var left := 0
	for npc in _st["list"]:
		var e := npc as StoryNPC
		if not is_instance_valid(e):
			continue
		if autoplay and e.alive():
			e.hurt(9999.0, e.global_position + Vector3(1, 0, 0), world.player)
		var out := not e.alive() or (e.ko_only and e.mode == "down")
		if out:
			if e.ko_only and not e.get_meta("out", false):
				e.set_meta("out", true)
		else:
			left += 1
	var total: int = (_st["list"] as Array).size()
	_target = null
	var o: String = s["obj"]
	_obj(o % [total - left, total] if o.count("%d") == 2 else o)
	if left == 0:
		for npc in _st["list"]:
			var e := npc as StoryNPC
			if is_instance_valid(e) and e.ko_only:
				e.hostile = false
				e.mode = "flee"
				e.target = world.player
		_lenient = bool(s.get("keep_lenient", false))
		_next()

## Shooting-gallery boards: StaticBody3D with on_shot().
class Target extends StaticBody3D:
	var hit := false
	func on_shot() -> void:
		if hit:
			return
		hit = true
		var t := create_tween()
		t.tween_property(self, "rotation:x", -PI * 0.5, 0.25)

func _targets(s: Dictionary) -> void:
	if not _st.has("list"):
		_lenient = true
		var at: Vector3 = s["at"]
		var dir: Vector3 = s.get("dir", Vector3(1, 0, 0))
		var list: Array = []
		for k in int(s["n"]):
			var t := Target.new()
			var cs := CollisionShape3D.new()
			var bs := BoxShape3D.new()
			bs.size = Vector3(0.6, 1.0, 0.06)
			cs.shape = bs
			cs.position.y = 1.2
			t.add_child(cs)
			var mi := MeshInstance3D.new()
			var bm := BoxMesh.new()
			bm.size = bs.size
			mi.mesh = bm
			mi.position.y = 1.2
			mi.material_override = Mats.plain(Color(0.78, 0.66, 0.45), 0.8, 0.0, "target_board")
			t.add_child(mi)
			var bull := MeshInstance3D.new()
			var cm := CylinderMesh.new()
			cm.top_radius = 0.12
			cm.bottom_radius = 0.12
			cm.height = 0.07
			bull.mesh = cm
			bull.rotation.x = PI * 0.5
			bull.position = Vector3(0, 1.35, 0)
			bull.material_override = Mats.plain(Color(0.5, 0.08, 0.06), 0.7, 0.0, "target_bull")
			t.add_child(bull)
			var post := MeshInstance3D.new()
			var pm := BoxMesh.new()
			pm.size = Vector3(0.06, 0.7, 0.06)
			post.mesh = pm
			post.position.y = 0.35
			post.material_override = Mats.plain(Color(0.3, 0.2, 0.1), 0.8, 0.0, "target_post")
			t.add_child(post)
			world.add_child(t)
			t.global_position = ground(at + dir * (float(s.get("first", 6.0)) + k * float(s.get("spacing", 2.2))))
			t.rotation.y = atan2(dir.x, dir.z) + PI * 0.5
			_spawned.append(t)
			list.append(t)
		_st["list"] = list
	var left := 0
	for t in _st["list"]:
		if autoplay:
			(t as Target).on_shot()
		if not (t as Target).hit:
			left += 1
	var total: int = (_st["list"] as Array).size()
	_obj(String(s["obj"]) % [total - left, total])
	_target = null
	if left == 0:
		_next()

func _pickup(s: Dictionary, dt: float) -> void:
	var pl: Player = world.player
	var at: Vector3 = s["at"]
	_target = at
	if autoplay:
		if pl.vehicle:
			world._exit_car()
		pl.global_position = at + Vector3(0, 0.1, 0)
	if pl.vehicle == null and pl.global_position.distance_to(at) < 2.0:
		var hold := float(s.get("hold", 0.0))
		if hold > 0.0:
			prompt_text = "Hold [E / X]  %s  %d%%" % [s["label"], int(100.0 * float(_st.get("h", 0.0)) / hold)]
			if Input.is_action_pressed("interact") or autoplay:
				_st["h"] = float(_st.get("h", 0.0)) + dt * (hold if autoplay else 1.0)
				if float(_st["h"]) >= hold:
					_picked(s)
		else:
			prompt_text = "[E / X]  %s" % s["label"]
			if Input.is_action_just_pressed("interact") or autoplay:
				_picked(s)

func _picked(s: Dictionary) -> void:
	prompt_text = ""
	Sfx.play_ui(world, "cash" if s.get("cash", false) else "blip")
	if s.has("toast"):
		world.ui.toast(s["toast"], 2.5)
	if s.has("wanted"):
		world.police.crime("mission", ppos(), int(s["wanted"]), true)
	_next()

func _tail(s: Dictionary, dt: float) -> void:
	var n: StoryNPC = _keys[s["key"]]
	if not _st.has("go"):
		_st["go"] = true
		n.path = (s["path"] as Array).duplicate()
		n.run = false
		n.mode = "path"
		_st["far"] = 0.0
		_st["near"] = 0.0
	if autoplay:
		n.global_position = (n.path[n.path.size() - 1] if n.path.size() > 0 else n.global_position)
		n.path = []
		world.player.global_position = n.global_position + Vector3(0, 0.1, -8)
	_target = n.global_position
	var d := ppos().distance_to(n.global_position)
	_st["far"] = float(_st["far"]) + dt if d > float(s.get("far", 35.0)) else 0.0
	_st["near"] = float(_st["near"]) + dt if d < float(s.get("near", 4.0)) else 0.0
	if float(_st["far"]) > 6.0:
		fail("You lost him")
		return
	if float(_st["near"]) > 2.5:
		fail("He made you")
		return
	if n.path.is_empty():
		n.mode = "idle"
		_next()

func _ram(s: Dictionary, dt: float) -> void:
	var pl: Player = world.player
	var truck: Car = _keys[s["truck"]]
	if not _st.has("go"):
		_st["go"] = true
		_st["hits"] = 0
		_st["cd"] = 0.0
		_st["wp"] = 0
		truck.ai_max_speed = float(s.get("speed", 11.0))
		truck.start_engine()
	var route: Array = s["route"]
	var wp: int = _st["wp"]
	if wp < route.size():
		truck.ai_goal = route[wp]
		var tg: Vector3 = route[wp]
		if Vector2(truck.global_position.x - tg.x, truck.global_position.z - tg.z).length() < 8.0:
			_st["wp"] = wp + 1
			if wp + 1 >= route.size():
				fail(s.get("fail", "It got away"))
				return
	_target = truck.global_position
	_st["cd"] = float(_st["cd"]) - dt
	var hit := false
	if pl.vehicle and float(_st["cd"]) <= 0.0:
		for b in (pl.vehicle as Car).get_colliding_bodies():
			if b == truck and (pl.vehicle as Car).linear_velocity.length() > 3.0:
				hit = true
	if autoplay and float(_st["cd"]) <= 0.0:
		hit = true
	if hit:
		_st["cd"] = 1.2
		_st["hits"] = int(_st["hits"]) + 1
		truck.damage(18.0)
		Sfx.play(world, "punch", truck.global_position, 6.0)
		if int(_st["hits"]) == 1 and s.has("wanted"):
			world.police.crime("mission", truck.global_position, int(s["wanted"]), true)
	_obj(String(s["obj"]) % [int(_st["hits"]), int(s["hits"])])
	if int(_st["hits"]) >= int(s["hits"]):
		truck.ai_goal = null
		truck.stop_engine()
		_next()

func _race(s: Dictionary, dt: float) -> void:
	var pl: Player = world.player
	var mine: Car = _keys[s["car"]]
	var rival: Car = _keys[s["rival"]]
	var finish_x: float = s["finish_x"]
	if pl.vehicle != mine:
		_obj("Get back in your car")
		_target = mine.global_position
		if autoplay:
			world._enter_car(mine)
		return
	if not _st.has("t"):
		_st["t"] = 0.0
		_st["start"] = mine.global_position
		rival.start_engine()
		world.ui.toast("Amber…", 1.0)
	_st["t"] = float(_st["t"]) + dt
	var t: float = _st["t"]
	_target = Vector3(finish_x, 0.1, mine.global_position.z)
	if t < 3.0:
		_obj("Hold at the line… wait for green")
		if t > 1.5 and not _st.has("a2"):
			_st["a2"] = true
			world.ui.toast("Amber…", 1.0)
		if mine.global_position.distance_to(_st["start"]) > 2.2 and not autoplay:
			fail("Jumped the light — the slip goes to Corvo")
		return
	if not _st.has("green"):
		_st["green"] = true
		world.ui.toast("GREEN!", 1.2)
		Sfx.play_ui(world, "blip", 0.0)
		rival.ai_max_speed = float(s.get("rival_speed", 27.0))
		rival.ai_goal = Vector3(finish_x + 60.0, 0, rival.global_position.z)
	if autoplay:
		mine.global_position = Vector3(finish_x + 2.0, mine.global_position.y, mine.global_position.z)
	var lead := mine.global_position.x - rival.global_position.x
	_obj("Beat Rocco to the finish line · %s by %.1f m" % ["leading" if lead >= 0 else "trailing", absf(lead)])
	if rival.global_position.x >= finish_x and mine.global_position.x < finish_x:
		fail("Corvo took the quarter mile")
		return
	if mine.global_position.x >= finish_x:
		rival.ai_goal = null
		_next()

## A hostile car that runs at the player until the step list moves on (it is cleaned up with the mission).
func _chase(s: Dictionary) -> void:
	var c := _car(s.get("key", "chaser"), s.get("model", "classic-car"), s["at"], float(s.get("yaw", 0.0)), Color(0.18, 0.3, 0.2))
	c.ai_max_speed = float(s.get("speed", 20.0))
	c.start_engine()
	c.set_meta("chaser", true)

func _physics_process(_dt: float) -> void:
	if active == "":
		return
	for k in _keys:
		var c = _keys[k]
		if c is Car and is_instance_valid(c) and (c as Car).get_meta("chaser", false):
			(c as Car).ai_goal = ppos() if (c as Car).global_position.distance_to(ppos()) > 3.0 else null

func _barricades(s: Dictionary) -> void:
	var pl: Player = world.player
	if not _st.has("list"):
		_lenient = true
		var list: Array = []
		for p in s["pts"]:
			var b := _prop_box(p, Vector3(3.6, 1.3, 1.2), Color(0.42, 0.3, 0.18))
			list.append(b)
		_st["list"] = list
	var left := 0
	for b in _st["list"]:
		var sb := b as StaticBody3D
		if not is_instance_valid(sb) or sb.get_meta("down", false):
			continue
		var hit := autoplay
		if pl.vehicle and (pl.vehicle as Car).global_position.distance_to(sb.global_position) < 3.4 and (pl.vehicle as Car).linear_velocity.length() > 4.0:
			hit = true
		if hit:
			sb.set_meta("down", true)
			sb.collision_layer = 0
			Sfx.play(world, "punch", sb.global_position, 8.0)
			var tw := sb.create_tween()
			tw.tween_property(sb, "rotation:x", PI * 0.5, 0.35)
			tw.parallel().tween_property(sb, "position:y", sb.position.y - 0.5, 0.35)
			continue
		left += 1
	var total: int = (_st["list"] as Array).size()
	var nxt: Vector3 = Vector3.ZERO
	for b in _st["list"]:
		if is_instance_valid(b) and not (b as Node).get_meta("down", false):
			nxt = (b as Node3D).global_position
			break
	_target = nxt if left > 0 else null
	_obj(String(s["obj"]) % [total - left, total])
	if left == 0:
		_next()

func _fire(at: Vector3) -> void:
	var root := Node3D.new()
	world.add_child(root)
	root.global_position = ground(at)
	_spawned.append(root)
	for k in 3:
		var l := OmniLight3D.new()
		l.light_color = Color(1.0, 0.5, 0.18)
		l.light_energy = 5.0
		l.omni_range = 9.0
		l.position = Vector3(k * 2.0 - 2.0, 1.5, 1.0)
		root.add_child(l)
		var tw := l.create_tween().set_loops()
		tw.tween_property(l, "light_energy", 2.5 + randf() * 2.0, 0.1 + randf() * 0.12)
		tw.tween_property(l, "light_energy", 5.5, 0.1 + randf() * 0.1)
	var p := GPUParticles3D.new()
	p.amount = 160
	p.lifetime = 1.4
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(3.0, 0.4, 0.8)
	pm.direction = Vector3(0, 1, 0)
	pm.spread = 12.0
	pm.initial_velocity_min = 1.5
	pm.initial_velocity_max = 3.5
	pm.gravity = Vector3(0, 1.0, 0)
	pm.scale_min = 0.4
	pm.scale_max = 1.1
	var grad := Gradient.new()
	grad.set_color(0, Color(1.0, 0.75, 0.3, 0.9))
	grad.set_color(1, Color(0.15, 0.12, 0.1, 0.0))
	var gt := GradientTexture1D.new()
	gt.gradient = grad
	pm.color_ramp = gt
	p.process_material = pm
	var qm := QuadMesh.new()
	qm.size = Vector2(0.8, 0.8)
	var fm := StandardMaterial3D.new()
	fm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	fm.vertex_color_use_as_albedo = true
	fm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	qm.material = fm
	p.draw_pass_1 = qm
	p.position = Vector3(0, 0.6, 0.8)
	root.add_child(p)

func _boxing(s: Dictionary, dt: float) -> void:
	var pl: Player = world.player
	var ring: Vector3 = s["at"]
	if not _st.has("round"):
		_st["round"] = 1
		_st["rest"] = 0.0
		_lenient = true
		var foe := _npc("foe", s["name"], "Business_Male_04", ring + Vector3(2.5, 0, 0), -PI * 0.5, true, "fists")
		foe.ko_only = true
		foe.health = float(s.get("hp", 120.0))
		foe.max_health = foe.health
		foe.melee_dmg = float(s.get("dmg", 7.0))
		pl.weapon = "fists"
		pl._refresh_gun()
		_st["foe"] = foe
		world.ui.toast("Round 1", 2.0)
	var foe: StoryNPC = _st["foe"]
	var rounds: int = s.get("rounds", 3)
	if float(_st["rest"]) > 0.0:
		_st["rest"] = float(_st["rest"]) - dt
		_obj("Catch your breath in your corner")
		if float(_st["rest"]) <= 0.0:
			foe.health = foe.max_health * (1.0 + 0.15 * float(_st["round"]))
			foe.mode = "fight"
			foe.hostile = true
			world.ui.toast("Round %d" % int(_st["round"]), 2.0)
		return
	if pl.global_position.distance_to(ring) > 9.0:
		_obj("Get back in the ring (round %d/%d)" % [int(_st["round"]), rounds])
		_target = ring
	else:
		_target = null
		_obj("Round %d/%d — put %s on the canvas" % [int(_st["round"]), rounds, s["name"]])
	if autoplay and foe.mode != "down":
		foe.hurt(9999.0, foe.global_position + Vector3(1, 0, 0), pl)
	if foe.mode == "down":
		if int(_st["round"]) >= rounds:
			foe.mode = "down"
			foe.hostile = false
			_next()
			return
		_st["round"] = int(_st["round"]) + 1
		_st["rest"] = 5.0
		pl.health = minf(100.0, pl.health + 40.0)
		world.ui.toast("Down! Back to your corner.", 2.0)

# ------------------------------------------------------------------------------------------------ G4 steps
func _tp_fade(s: Dictionary) -> void:
	_busy = true
	var g := _gen
	var pl: Player = world.player
	pl.input_locked = true
	await world.ui.fade_out(0.5)
	if g != _gen:
		return
	pl.global_position = (s["at"] if s.get("exact", false) else ground(s["at"])) + Vector3(0, 0.1, 0)
	pl.velocity = Vector3.ZERO
	if s.has("face"):
		pl.set_facing(float(s["face"]))
		pl.yaw = float(s["face"]) + PI
	pl.snap_camera()
	await world.get_tree().create_timer(0.3).timeout
	await world.ui.fade_in(0.5)
	if g != _gen:
		return
	pl.input_locked = false
	if s.has("toast"):
		world.ui.toast(s["toast"], 2.5)
	_busy = false
	_next()

## Walk a narrow stone ledge high on a facade in gusting wind: from Renzo's position to `to`. Gusts shove
## him toward the street (`out`); dropping more than 3 m below the ledge fails the mission.
func _ledge(s: Dictionary, dt: float) -> void:
	var pl: Player = world.player
	var to: Vector3 = s["to"]
	var ly: float = s["y"]
	if not _st.has("go"):
		_st["go"] = true
		_st["gust"] = 3.0
		pl.walk_only = true
	_target = to
	if autoplay:
		pl.global_position = to + Vector3(0, 0.1, 0)
	if pl.global_position.y < ly - 3.0:
		pl.walk_only = false
		fail("Renzo fell from the ledge")
		return
	_st["gust"] = float(_st["gust"]) - dt
	if float(_st["gust"]) <= 0.0:
		_st["gust"] = randf_range(3.5, 6.5)
		pl.push = (s["out"] as Vector3) * float(s.get("gust", 1.6))
		Sfx.play(world, "gust", pl.global_position + (s["out"] as Vector3) * 2.0, 4.0)
		world.ui.toast("A gust! Hold on…", 1.2)
	if Vector2(pl.global_position.x - to.x, pl.global_position.z - to.z).length() < 1.0:
		pl.walk_only = false
		_next()

## Rooftop chase: the runner (`key`) follows `path`; catch him (within `catch` m) before the end.
func _roofchase(s: Dictionary, dt: float) -> void:
	var pl: Player = world.player
	var n: StoryNPC = _keys[s["key"]]
	if not _st.has("go"):
		_st["go"] = true
		n.path = (s["path"] as Array).duplicate()
		n.run = true
		n.run_speed = float(s.get("speed", 2.9))
		n.mode = "path"
	if autoplay:
		pl.global_position = n.global_position + Vector3(0.8, 0.1, 0)
	_target = n.global_position
	# sheets on the lines swing aside as people push through them
	for sh in _st.get("sheets", s.get("sheets", [])):
		if not is_instance_valid(sh):
			continue
		var sn := sh as Node3D
		var near := minf(sn.global_position.distance_to(pl.global_position + Vector3(0, 1.2, 0)), sn.global_position.distance_to(n.global_position + Vector3(0, 1.2, 0)))
		var want := clampf((1.6 - near) / 1.2, 0.0, 1.0) * 1.2
		sn.rotation.z = lerpf(sn.rotation.z, want, clampf(dt * 6.0, 0, 1))
	if pl.global_position.y < float(s.get("y", 0.0)) - 3.0:
		fail("Renzo fell off the roof")
		return
	if pl.global_position.distance_to(n.global_position) < float(s.get("catch", 2.2)):
		n.path = []
		n.run = false
		n.run_speed = 4.0
		n.mode = "idle"
		_next()
		return
	if n.path.is_empty():
		fail(s.get("fail", "He got away over the roofs"))

## A choice: [E / X] takes `yes` (sets flag = "spare"); killing the NPC sets flag = "kill".
func _choice(s: Dictionary) -> void:
	var n: StoryNPC = _keys[s["key"]]
	if not _st.has("go"):
		_st["go"] = true
		_lenient = true
		n.invulnerable = false
		n.health = 30.0
		n.max_health = 30.0
	_target = null
	_obj(s["obj"])
	if autoplay:
		SaveGame.set_flag(s["flag"], "spare")
		_next()
		return
	if not n.alive():
		SaveGame.set_flag(s["flag"], "kill")
		_lenient = false
		_next()
		return
	if world.player.global_position.distance_to(n.global_position) < 3.5 and world.player.vehicle == null:
		prompt_text = "[E / X]  %s" % s["yes"]
		if Input.is_action_just_pressed("interact"):
			prompt_text = ""
			n.invulnerable = true
			SaveGame.set_flag(s["flag"], "spare")
			_lenient = false
			_next()

## Facade info for a named shop (frame, width, floors, roof height) or {} if the name was not placed.
func _facade(n: String) -> Dictionary:
	if world.street.facades.has(n):
		return world.street.facades[n]
	if world.district.facades.has(n):
		return world.district.facades[n]
	return {}

func _geo_box(parent: Node3D, mat: Material, xf: Transform3D, c: Vector3, sz: Vector3, collide: bool) -> void:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = sz
	mi.mesh = bm
	mi.material_override = mat
	mi.transform = xf * Transform3D(Basis.IDENTITY, c)
	parent.add_child(mi)
	if collide:
		var b := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = sz
		cs.shape = bs
		b.add_child(cs)
		b.transform = xf * Transform3D(Basis.IDENTITY, c)
		parent.add_child(b)

func _geo_root(nm: String) -> Node3D:
	var r := Node3D.new()
	r.name = nm
	world.add_child(r)
	_spawned.append(r)
	return r

# ================================================================================================ missions
# Places used below come from the facades the districts build (see Street.places / District.places).

func _m_firstFavor() -> Array:
	return FirstFavor.steps(self)

func _m_offTheBoat() -> Array:
	var pier := P("Pier 9", Vector3(36, 0.2, 112))
	var vm := P("Valli Motors", Vector3(140, 0.15, -40))
	return [
		{"t": "hour", "h": 7.2}, {"t": "weather", "state": "rain"},
		{"t": "say", "scene": "offTheBoat_intro"},
		{"t": "npc", "key": "gino", "name": "Gino", "avatar": "Male_Adult_02", "at": pier + Vector3(1.5, 0, 2.0), "yaw": PI, "protect": true},
		{"t": "goto", "at": pier + Vector3(1.5, 0, 0.5), "r": 3.0, "obj": "Walk down Pier 9 and meet your brother Gino"},
		{"t": "say", "scene": "offTheBoat_reunion", "to": 3, "face": "gino"},
		{"t": "car", "key": "car", "model": "1950s-sedan", "at": Vector3(36, 0.2, 83), "yaw": PI * 0.5, "protect": "Gino's Regent was wrecked"},
		{"t": "enter", "car": "car", "obj": "Get in Gino's Albrecht Regent (F / Y)"},
		{"t": "board", "npc": "gino"},
		{"t": "say_async", "scene": "offTheBoat_reunion", "from": 3},
		{"t": "goto", "at": vm, "car": "car", "r": 6.0, "obj": "Drive Gino home to Valli Motors", "back": "Get back in the car — Gino is waiting"},
		{"t": "unboard", "npc": "gino", "car": "car"},
		{"t": "say", "scene": "offTheBoat_arrival", "always": true},
	]

func _m_breadAndButter() -> Array:
	var fv := P("Forno Valli", Vector3(-20, 0.15, -6.5))
	var curb := curbside("Forno Valli", Vector3(-20, 0.1, -2.5))
	var drops := []
	for n in [["Caffè Napoli", Vector3(-40, 0.15, -6.5)], ["Pasticceria Esposito", Vector3(-60, 0.15, 6.5)], ["Diner 24 Hrs", Vector3(100, 0.15, -72)], ["Hotel Esperia", Vector3(160, 0.15, 30)], ["Coffee · Open Early", Vector3(100, 0.15, 72)], ["Latteria", Vector3(20, 0.15, 6.5)]]:
		drops.append(P(n[0], n[1]))
	var halo := P("Halo Gasoline", Vector3(160, 0.15, -55))
	return [
		{"t": "hour", "h": 5.4},
		{"t": "npc", "key": "rosa", "name": "Rosa", "avatar": "Business_Female_03", "at": fv, "yaw": yaw_of("Forno Valli") + PI},
		{"t": "say", "scene": "breadAndButter_intro", "face": "rosa"},
		{"t": "car", "key": "van", "model": "1950s-pickup-truck", "at": curb[0], "yaw": curb[1], "paint": Color(0.85, 0.82, 0.72), "protect": "The bakery truck was wrecked"},
		{"t": "enter", "car": "van", "obj": "Get in the Forno Valli truck"},
		{"t": "timer", "secs": 420.0},
		{"t": "route", "car": "van", "pts": drops.slice(0, 3), "obj": "Deliver the bread (%d/%d) before 7:00", "r": 5.5, "cash": true, "back": "Get back in the truck"},
		{"t": "goto", "at": halo, "car": "van", "r": 6.0, "obj": "The truck is nearly dry: fill up at Halo Gasoline (stop at the pump)", "back": "Get back in the truck"},
		{"t": "wait", "secs": 2.0, "obj": "Filling up…"},
		{"t": "route", "car": "van", "pts": drops.slice(3, 6), "obj": "Deliver the rest of the bread (%d/%d)", "r": 5.5, "cash": true, "back": "Get back in the truck"},
		{"t": "timer_off"},
		{"t": "goto", "at": fv, "car": "van", "r": 7.0, "obj": "Bring the truck back to Forno Valli", "back": "Get back in the truck"},
		{"t": "say", "scene": "breadAndButter_outro", "always": true},
	]

func _m_protectionMoney() -> Array:
	var fv := P("Forno Valli", Vector3(-20, 0.15, -6.5))
	var y := yaw_of("Forno Valli")
	var out := Vector3(sin(y), 0, cos(y)) * -2.5
	return [
		{"t": "npc", "key": "rosa", "name": "Rosa", "avatar": "Business_Female_03", "at": fv + Vector3(2.5, 0, 0), "yaw": y + PI},
		{"t": "goto", "at": fv, "r": 2.5, "obj": "See what's wrong at Forno Valli"},
		{"t": "npc", "key": "col", "name": "Collector", "avatar": "Business_Male_04", "at": fv + out + Vector3(-1.5, 0, 0), "yaw": y},
		{"t": "say", "scene": "protectionMoney_intro", "face": "col"},
		{"t": "fight", "n": 2, "extra": "col", "at": fv + out, "spread": 3.0, "ko": true, "hp": 55.0, "name": "Collector", "obj": "Throw out the Ferrante collectors (%d/%d)"},
		{"t": "say", "scene": "protectionMoney_outro", "always": true, "face": "rosa"},
	]

func _m_uncleFausto() -> Array:
	var cc := P("Club Corallo", Vector3(140, 0.15, -20))
	var curb := curbside("Club Corallo", Vector3(148, 0.1, -20))
	var mc := P("Mulberry Court Lofts", Vector3(30, 0.15, -73))
	return [
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": cc, "yaw": yaw_of("Club Corallo") + PI, "hat": "fedora"},
		{"t": "say", "scene": "uncleFausto_intro", "to": 4, "face": "fausto"},
		{"t": "car", "key": "car", "model": "classic-car", "at": curb[0], "yaw": curb[1], "paint": Color(0.1, 0.1, 0.12), "protect": "Fausto's sedan was wrecked"},
		{"t": "enter", "car": "car", "obj": "Get in Fausto's sedan"},
		{"t": "board", "npc": "fausto"},
		{"t": "say_async", "scene": "uncleFausto_intro", "from": 4},
		{"t": "goto", "at": mc, "car": "car", "r": 7.0, "obj": "Drive Uncle Fausto to Mulberry Court"},
		{"t": "unboard", "npc": "fausto", "car": "car"},
		{"t": "npc", "key": "debtor", "name": "Debtor", "avatar": "Business_Male_02", "at": mc + Vector3(0, 0, 1.2), "yaw": PI},
		{"t": "goto", "at": mc, "r": 3.0, "on_foot": true, "obj": "Stand behind Fausto while he talks"},
		{"t": "say", "scene": "uncleFausto_debtor", "face": "debtor"},
		{"t": "board", "npc": "fausto"},
		{"t": "enter", "car": "car", "obj": "Back in the car"},
		{"t": "goto", "at": cc, "car": "car", "r": 7.0, "obj": "Drive Uncle Fausto back to Club Corallo"},
	]

func _m_ginosMarker() -> Array:
	var cc := P("Club Corallo", Vector3(140, 0.15, -20))
	var vm := P("Valli Motors", Vector3(140, 0.15, -40))
	var drops := []
	for n in [["Tabacchi", Vector3(-30, 0.15, 6.5)], ["Barbiere Totò", Vector3(-10, 0.15, 6.5)], ["Libreria Dante", Vector3(30, 0.15, -6.5)], ["Harbor Bar", Vector3(60, 0.15, 72)], ["Seamen's Hall", Vector3(90, 0.15, 72)], ["Cigars", Vector3(160, 0.15, 10)]]:
		drops.append(P(n[0], n[1]))
	return [
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": cc, "yaw": yaw_of("Club Corallo") + PI, "hat": "fedora"},
		{"t": "say", "scene": "ginosMarker_intro", "to": 3, "face": "fausto"},
		{"t": "route", "pts": drops, "obj": "Collect the numbers drops (%d/%d)", "r": 3.5, "cash": true, "on": {"3": {"wanted": 1, "say": "ginosMarker_intro", "from": 3, "to": 5}}},
		{"t": "lose_heat", "obj": "Lose the police heat"},
		{"t": "npc", "key": "gino", "name": "Gino", "avatar": "Male_Adult_02", "at": vm, "yaw": yaw_of("Valli Motors") + PI},
		{"t": "goto", "at": vm, "r": 3.0, "obj": "Bring the envelopes to Gino at Valli Motors"},
		{"t": "say", "scene": "ginosMarker_intro", "from": 5, "always": true, "face": "gino"},
	]

func _m_hotIron() -> Array:
	var ru := P("Russo Auto Wrecking", Vector3(30, 0.15, 72))
	var car_at := Vector3(147.5, 0.2, -55.0)
	return [
		{"t": "npc", "key": "tavi", "name": "Tavi", "avatar": "Male_Adult_14", "at": ru, "yaw": yaw_of("Russo Auto Wrecking") + PI, "hat": "flatcap"},
		{"t": "say", "scene": "hotIron_intro", "to": 4, "face": "tavi"},
		{"t": "car", "key": "regent", "model": "1950s-sedan", "at": car_at, "yaw": PI, "paint": Color(0.55, 0.75, 0.7), "protect": "The Regent was wrecked"},
		{"t": "goto", "at": car_at + Vector3(-2.0, 0, 0), "r": 4.0, "on_foot": true, "obj": "Find the two-tone Albrecht Regent on Via del Porto"},
		{"t": "say_async", "scene": "hotIron_intro", "from": 4},
		{"t": "pickup", "at": ground(car_at + Vector3(-1.6, 0, 0)), "label": "Pick the lock and hotwire", "hold": 3.0, "obj": "Pick the lock and hotwire the Regent", "wanted": 1, "toast": "A dog starts barking up the block…"},
		{"t": "enter", "car": "regent", "obj": "Get in the Regent"},
		{"t": "say_async", "scene": "hotIron_lines"},
		{"t": "goto", "at": ru, "car": "regent", "r": 8.0, "obj": "Deliver the hotwired Regent to Tavi at Russo Auto Wrecking", "back": "Get back in the Regent"},
		{"t": "lose_heat", "obj": "Lose the police before you pull in"},
	]

func _m_paperRoute() -> Array:
	var cc := P("Club Corallo", Vector3(140, 0.15, -20))
	var path := [ground(Vector3(40, 0.2, 72.3)), ground(Vector3(70, 0.2, 72.3)), ground(Vector3(100, 0.2, 72.3)), ground(Vector3(128, 0.2, 72.3))]
	return [
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": cc, "yaw": yaw_of("Club Corallo") + PI, "hat": "fedora"},
		{"t": "say", "scene": "paperRoute_intro", "face": "fausto"},
		{"t": "npc", "key": "book", "name": "Bookkeeper", "avatar": "Male_Adult_03", "at": ground(Vector3(30, 0.2, 72.3)), "yaw": PI * 0.5, "hat": "fedora"},
		{"t": "goto", "at": ground(Vector3(24, 0.2, 72.3)), "r": 9.0, "obj": "Find Ferrante's bookkeeper on Pier Row"},
		{"t": "tail", "key": "book", "path": path, "near": 3.0, "far": 32.0, "obj": "Tail the bookkeeper along Pier Row (don't crowd him)"},
		{"t": "pickup", "at": path[3] + Vector3(-1.2, 0, 0), "label": "Lift the ledger key", "obj": "He stopped — lift the ledger key from his watch chain"},
		{"t": "say_async", "scene": "paperRoute_lines"},
		{"t": "goto", "at": cc, "r": 3.0, "obj": "Return the ledger key to Fausto at Club Corallo"},
	]

func _m_shootingGallery() -> Array:
	var cc := P("Club Corallo", Vector3(140, 0.15, -20))
	var y := yaw_of("Club Corallo")
	var along := Vector3(cos(y), 0, -sin(y))
	var street_side := cc - Vector3(sin(y), 0, cos(y)) * 6.0
	# G4: the boards go up along the sandbagged back wall inside Club Corallo
	var rng_at: Vector3 = world.venue_spot("Club Corallo", "range", cc + along * 6.0)
	var rng_dir: Vector3 = world.venue_spot("Club Corallo", "range_dir", along)
	var line: Vector3 = world.venue_spot("Club Corallo", "shooter", cc)
	var inside: bool = world.venues.has("Club Corallo")
	var tgt := {"t": "targets", "n": 5, "at": rng_at, "dir": rng_dir, "first": -3.2, "spacing": 1.6, "obj": "Shoot Fausto's 5 boards along the back wall (%d/%d)"} if inside else {"t": "targets", "n": 5, "at": cc, "dir": along, "obj": "Shoot the 5 wooden targets down the sidewalk (%d/%d)"}
	return [
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": cc, "yaw": y + PI, "hat": "fedora"},
		{"t": "say", "scene": "shootingGallery_intro", "to": 3, "face": "fausto"},
		{"t": "give", "weapon": "revolver", "rounds": 36, "msg": "Sorrento .38 revolver · aim with right mouse / LT, fire with left mouse / RT"},
		{"t": "goto", "at": line, "r": 1.6, "obj": "Step inside Club Corallo and up to the firing line"} if inside else {"t": "wait", "secs": 0.1},
		tgt,
		{"t": "say", "scene": "shootingGallery_intro", "from": 3, "to": 6},
		{"t": "fight", "n": 4, "at": street_side + along * 10.0, "spread": 5.0, "weapons": ["revolver"], "acc": 0.4, "hp": 50.0, "name": "Ferrante gunman", "obj": "Repel the Ferrante drive-by outside (%d/%d)"},
		{"t": "say", "scene": "shootingGallery_intro", "from": 6, "always": true},
	]

func _m_rainCheck() -> Array:
	var sl := P("Santa Lucella", Vector3(60, 0.15, -88))
	var curb := [ground(sl + Vector3(0, 0, 6.0)), PI * 0.5]
	var pier := P("Pier 9", Vector3(36, 0.2, 112))
	return [
		{"t": "weather", "state": "storm"}, {"t": "hour", "h": 21.0},
		{"t": "npc", "key": "don", "name": "Don Aurelio", "avatar": "Male_Adult_03", "at": sl, "yaw": yaw_of("Santa Lucella") + PI, "hat": "fedora"},
		{"t": "say", "scene": "rainCheck_intro", "face": "don"},
		{"t": "give", "weapon": "revolver", "rounds": 18, "msg": "Fausto's boys slip you a box of .38s"},
		{"t": "car", "key": "car", "model": "classic-car", "at": curb[0], "yaw": curb[1], "paint": Color(0.2, 0.22, 0.3), "protect": "The car was wrecked"},
		{"t": "enter", "car": "car", "obj": "Take the car"},
		{"t": "goto", "at": ground(Vector3(36, 0.2, 90)), "car": "car", "r": 8.0, "obj": "Collect the fishing-fleet payout at Pier 9 in the storm"},
		{"t": "pickup", "at": pier, "label": "Take the payout satchel", "obj": "Collect the payout on Pier 9", "cash": true},
		{"t": "chase", "key": "chaser", "at": Vector3(100, 0.2, 83), "yaw": -PI * 0.5, "speed": 19.0},
		{"t": "say_async", "scene": "rainCheck_lines"},
		{"t": "timer", "secs": 210.0},
		{"t": "goto", "at": sl, "r": 6.0, "obj": "Rush the payout back to Don Aurelio at Santa Lucella!"},
		{"t": "timer_off"},
		{"t": "weather", "state": "rain"},
	]

func _m_lastCallAlabaster() -> Array:
	var al := P("The Alabaster Room", Vector3(140, 0.15, 20))
	var y := yaw_of("The Alabaster Room")
	var out := Vector3(sin(y), 0, cos(y)) * -3.0
	# G4: the fight happens inside the walk-in Alabaster Room
	var inn: Vector3 = world.venue_spot("The Alabaster Room", "center", al + out * 1.5)
	var bar: Vector3 = world.venue_spot("The Alabaster Room", "bar", al + Vector3(1.5, 0, 0))
	var door_in: Vector3 = world.venue_spot("The Alabaster Room", "inside_door", al)
	return [
		{"t": "hour", "h": 22.5},
		{"t": "npc", "key": "teddy", "name": "Teddy Silk", "avatar": "Business_Male_05", "at": al, "yaw": y + PI},
		{"t": "say", "scene": "lastCall_intro", "to": 2, "face": "teddy"},
		{"t": "goto", "at": door_in, "r": 1.8, "obj": "Go into Club Alabaster"},
		{"t": "npc", "key": "thug", "name": "Kilbride Thug", "avatar": "Male_Adult_02", "at": inn, "yaw": y + PI},
		{"t": "say", "scene": "lastCall_intro", "from": 2, "to": 3, "face": "thug"},
		{"t": "fight", "n": 4, "extra": "thug", "at": inn, "spread": 2.2, "ko": true, "hp": 60.0, "name": "Kilbride Boy", "obj": "Clear the Kilbride Boys out of Club Alabaster (%d/%d)"},
		{"t": "npc", "key": "pearl", "name": "Pearl", "avatar": "Female_Adult_04", "at": bar + Vector3(0.0, 0, 0.0), "yaw": y + PI},
		{"t": "npc", "key": "vivian", "name": "Vivian", "avatar": "Business_Female_01", "at": inn, "yaw": y + PI},
		{"t": "say", "scene": "lastCall_intro", "from": 3, "always": true, "face": "vivian"},
	]

func _m_whoseGarage() -> Array:
	var vm := P("Valli Motors", Vector3(140, 0.15, -40))
	var y := yaw_of("Valli Motors")
	var inside := vm + Vector3(sin(y), 0, cos(y)) * 1.0
	return [
		{"t": "hour", "h": 23.0},
		{"t": "fire", "at": vm + Vector3(sin(y), 0, cos(y)) * 1.5},
		{"t": "say", "scene": "whoseGarage_intro", "to": 3, "lock": false},
		{"t": "pickup", "at": inside, "label": "Drag Gino out from under the lift", "hold": 2.5, "obj": "Pull Gino out of burning Valli Motors!"},
		{"t": "npc", "key": "gino", "name": "Gino", "avatar": "Male_Adult_02", "at": vm - Vector3(sin(y), 0, cos(y)) * 2.0, "yaw": y},
		{"t": "say", "scene": "whoseGarage_lines", "to": 2},
		{"t": "say", "scene": "whoseGarage_intro", "from": 3},
		{"t": "give", "weapon": "revolver", "rounds": 18, "msg": "+18 rounds"},
		{"t": "say_async", "scene": "whoseGarage_lines", "from": 2},
		{"t": "goto", "at": ground(Vector3(140, 0.2, -78)), "r": 14.0, "obj": "Chase the arsonists toward Garment Mile"},
		{"t": "fight", "n": 2, "at": ground(Vector3(120, 0.2, -78)), "spread": 4.0, "weapons": ["revolver"], "acc": 0.45, "hp": 60.0, "name": "Ferrante arsonist", "obj": "Take out the Ferrante arsonists (%d/%d)"},
	]

func _m_kissTheRing() -> Array:
	var cc := P("Club Corallo", Vector3(140, 0.15, -20))
	var wh := ground(Vector3(84, 0.2, 89))
	var sl := P("Santa Lucella", Vector3(60, 0.15, -88))
	return [
		{"t": "hour", "h": 20.0},
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": cc, "yaw": yaw_of("Club Corallo") + PI, "hat": "fedora"},
		{"t": "say", "scene": "kissTheRing_lines", "to": 2, "face": "fausto"},
		{"t": "give", "weapon": "shotgun", "rounds": 16, "msg": "Pump shotgun · +16 shells"},
		{"t": "give", "weapon": "revolver", "rounds": 24, "msg": "+24 rounds"},
		{"t": "goto", "at": wh + Vector3(0, 0, -6), "r": 10.0, "obj": "Go to the Ferrante warehouse at the Pier Row cold store"},
		{"t": "say_async", "scene": "kissTheRing_lines", "from": 2},
		{"t": "fight", "n": 6, "at": wh, "spread": 6.0, "weapons": ["revolver", "revolver", "shotgun"], "acc": 0.45, "hp": 65.0, "name": "Ferrante guard", "obj": "Clear the Ferrante warehouse guards (%d/%d)"},
		{"t": "pickup", "at": wh + Vector3(2.0, 0, 1.0), "label": "Take the garage deed from the olive-oil crate", "obj": "Grab the garage deed from the olive-oil crate"},
		{"t": "lose_heat", "obj": "Lose the police first"},
		{"t": "goto", "at": sl, "r": 3.0, "obj": "Bring the garage deed to Don Aurelio at Santa Lucella"},
		{"t": "hour", "h": 23.5},
		{"t": "npc", "key": "don", "name": "Don Aurelio", "avatar": "Male_Adult_03", "at": sl + Vector3(1.2, 0, 0), "yaw": yaw_of("Santa Lucella") + PI, "hat": "fedora"},
		{"t": "npc", "key": "rosa", "name": "Rosa", "avatar": "Business_Female_03", "at": sl + Vector3(-1.4, 0, 0), "yaw": yaw_of("Santa Lucella") + PI},
		{"t": "say", "scene": "kissTheRing_finale", "always": true, "face": "don"},
	]

func _m_ironAndAsphalt() -> Array:
	var hb := P("Harbor Bar", Vector3(60, 0.15, 72))
	var pts := [ground(Vector3(96, 0.1, 80)), ground(Vector3(110, 0.1, 78)), ground(Vector3(124, 0.1, 82)), ground(Vector3(136, 0.1, 80))]
	return [
		{"t": "npc", "key": "gino", "name": "Gino", "avatar": "Male_Adult_02", "at": hb, "yaw": yaw_of("Harbor Bar") + PI},
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": hb + Vector3(1.4, 0, 0), "yaw": yaw_of("Harbor Bar") + PI, "hat": "fedora"},
		{"t": "card", "kicker": "PORTO VERO · EAST WHARF", "title": "IRON & ASPHALT", "sub": "Heavy machinery"},
		{"t": "say", "scene": "ironAndAsphalt_intro", "face": "gino"},
		{"t": "car", "key": "truck", "model": "1950s-pickup-truck", "at": Vector3(70, 0.2, 83), "yaw": PI * 0.5, "paint": Color(0.75, 0.6, 0.2), "protect": "The work truck was wrecked"},
		{"t": "enter", "car": "truck", "obj": "Climb into the work truck"},
		{"t": "barricades", "pts": pts, "obj": "Smash the Ferrante barricades on Pier Row (%d/%d)"},
		{"t": "fight", "n": 2, "at": ground(Vector3(130, 0.2, 90)), "spread": 4.0, "weapons": ["revolver"], "acc": 0.45, "hp": 60.0, "name": "Ferrante guard", "obj": "Clear the remaining Ferrante guards (%d/%d) — run 'em down or shoot"},
	]

func _m_docksideManifest() -> Array:
	var cb := P("Ship Chandler", Vector3(90, 0.15, 72))
	var pier8 := ground(Vector3(116, 0.5, 118))
	var vm := P("Valli Motors", Vector3(140, 0.15, -40))
	return [
		{"t": "hour", "h": 0.3},
		{"t": "npc", "key": "tavi", "name": "Tavi", "avatar": "Male_Adult_14", "at": cb, "yaw": yaw_of("Ship Chandler") + PI, "hat": "flatcap"},
		{"t": "card", "kicker": "ACT II · PIER 8 WAREHOUSE", "title": "THE MIDNIGHT MANIFEST", "sub": "Porto Vero docks"},
		{"t": "say", "scene": "docksideManifest_intro", "to": 1, "face": "tavi"},
		{"t": "give", "weapon": "revolver", "rounds": 24, "msg": "+24 rounds"},
		{"t": "fight", "n": 4, "at": pier8, "spread": 3.0, "weapons": ["revolver", "shotgun"], "acc": 0.45, "hp": 65.0, "name": "Ferrante guard", "obj": "Clear the Pier 8 guards (%d/%d)"},
		{"t": "pickup", "at": pier8 + Vector3(0, 0, 4.0), "label": "Seize Ferrante's shipping manifest", "obj": "Seize the shipping manifest"},
		{"t": "npc", "key": "gino", "name": "Gino", "avatar": "Male_Adult_02", "at": vm, "yaw": yaw_of("Valli Motors") + PI},
		{"t": "goto", "at": vm, "r": 3.0, "obj": "Deliver the shipping manifest to Valli Motors"},
		{"t": "say", "scene": "docksideManifest_intro", "from": 1, "always": true, "face": "gino"},
	]

## The browser build runs this on a harbour runabout; boats come with G4, so here it is a timed run
## along the quay and both piers to pick up the four satchels before the Ferrante boys do.
func _m_harborRun() -> Array:
	var bt := P("Pier Row Fish Market", Vector3(110, 0.15, 72))
	var pts := [ground(Vector3(36, 0.5, 140)), ground(Vector3(60, 0.3, 96)), ground(Vector3(116, 0.5, 130)), ground(Vector3(140, 0.3, 96))]
	return [
		{"t": "npc", "key": "nino", "name": "Nino", "avatar": "Business_Male_04", "at": bt, "yaw": yaw_of("Pier Row Fish Market") + PI, "hat": "flatcap"},
		{"t": "card", "kicker": "ACT II · THE QUAY", "title": "RUN THE CHANNEL", "sub": "Four satchels before dawn"},
		{"t": "say", "scene": "harborRun_intro", "face": "nino"},
		{"t": "timer", "secs": 240.0},
		{"t": "route", "pts": pts, "obj": "Pick up the waterproof satchels on the piers (%d/%d)", "r": 3.5, "cash": true},
		{"t": "timer_off"},
		{"t": "goto", "at": bt, "r": 3.0, "obj": "Bring the satchels back to Nino"},
	]

func _m_theSyndicateOath() -> Array:
	var sl := P("Santa Lucella", Vector3(60, 0.15, -88))
	return [
		{"t": "npc", "key": "don", "name": "Don Aurelio", "avatar": "Male_Adult_03", "at": sl, "yaw": yaw_of("Santa Lucella") + PI, "hat": "fedora"},
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": sl + Vector3(1.4, 0, 0), "yaw": yaw_of("Santa Lucella") + PI, "hat": "fedora"},
		{"t": "card", "kicker": "ACT II · SANTA LUCELLA", "title": "PORTO VERO RISING", "sub": "Claim the waterfront"},
		{"t": "say", "scene": "syndicateOath_intro", "face": "don"},
		{"t": "give", "weapon": "tommy", "rounds": 150, "msg": "Drum-fed SMG · +150 rounds"},
		{"t": "give", "weapon": "revolver", "rounds": 24, "msg": "+24 rounds"},
		{"t": "goto", "at": ground(Vector3(100, 0.2, 80)), "r": 16.0, "obj": "Go to Pier Row"},
		{"t": "fight", "n": 4, "at": ground(Vector3(112, 0.2, 86)), "spread": 6.0, "weapons": ["revolver", "shotgun"], "acc": 0.45, "hp": 70.0, "name": "Ferrante crew", "boss": {"name": "Vittorio Ferrante", "weapon": "tommy", "hp": 220.0}, "obj": "Defeat Capo Vittorio Ferrante & his Pier Row crew (%d/%d)"},
		{"t": "card", "kicker": "SILENT OATH · PORTO VERO 1954", "title": "THE WATERFRONT REMEMBERS", "sub": "Act II · Made in Marble continues"},
		{"t": "say", "scene": "syndicateOath_finale", "always": true},
	]

func _m_fixIsIn() -> Array:
	var gym := P("Salerno's Boxing Club", Vector3(56, 0.2, 88))
	# G4: the bout is in the ring inside the walk-in gym
	var ring: Vector3 = world.venue_spot("Salerno's Boxing Club", "ring", gym + Vector3(0, 0, -6.0))
	var corner: Vector3 = world.venue_spot("Salerno's Boxing Club", "corner", ring)
	return [
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": gym + Vector3(-1.5, 0, 0), "yaw": 0.0, "hat": "fedora"},
		{"t": "npc", "key": "kid", "name": "Kid Salerno", "avatar": "Delivery_Male_01", "at": gym + Vector3(1.5, 0, 0), "yaw": 0.0},
		{"t": "card", "kicker": "ACT II · SALERNO'S BOXING CLUB", "title": "THE FIX IS IN", "sub": "Three rounds for the family"},
		{"t": "say", "scene": "fixIsIn_intro", "face": "fausto"},
		{"t": "heal"},
		{"t": "goto", "at": corner, "r": 1.4, "obj": "Duck through the ropes into your corner"},
		{"t": "boxing", "at": ring, "name": "Dutch Malone", "hp": 110.0, "dmg": 7.0, "rounds": 3},
		{"t": "card", "kicker": "SALERNO'S BOXING CLUB · KNOCKOUT", "title": "TEN", "sub": "Salerno by knockout in the third"},
		{"t": "say", "scene": "fixIsIn_ko", "always": true},
	]

func _m_armored() -> Array:
	var ru := P("Russo Auto Wrecking", Vector3(30, 0.15, 72))
	var curb := curbside("Russo Auto Wrecking", Vector3(30, 0.1, 76))
	var route := [Vector3(70, 0, -2.5), Vector3(20, 0, -2.5), Vector3(-120, 0, -2.5)]
	return [
		{"t": "npc", "key": "tavi", "name": "Tavi", "avatar": "Male_Adult_14", "at": ru, "yaw": yaw_of("Russo Auto Wrecking") + PI, "hat": "flatcap"},
		{"t": "npc", "key": "gino", "name": "Gino", "avatar": "Male_Adult_02", "at": ru + Vector3(1.4, 0, 0), "yaw": yaw_of("Russo Auto Wrecking") + PI},
		{"t": "card", "kicker": "ACT II · RUSSO AUTO WRECKING", "title": "ARMORED", "sub": "The Friday payroll"},
		{"t": "say", "scene": "armored_intro", "face": "tavi"},
		{"t": "give", "weapon": "revolver", "rounds": 24, "msg": "+24 rounds"},
		{"t": "car", "key": "belle", "model": "classic-car", "at": curb[0], "yaw": curb[1], "paint": Color(0.3, 0.32, 0.36), "protect": "The getaway car is wrecked"},
		{"t": "enter", "car": "belle", "obj": "Get in the getaway Belle"},
		{"t": "goto", "at": ground(Vector3(66, 0.1, 8)), "car": "belle", "r": 8.0, "obj": "Drive to the Via Lucella crossing and wait for the Strongbox"},
		{"t": "car", "key": "strongbox", "model": "1950s-pickup-truck", "at": Vector3(140, 0.2, -2.5), "yaw": -PI * 0.5, "paint": Color(0.3, 0.36, 0.3)},
		{"t": "ram", "truck": "strongbox", "route": route, "hits": 3, "speed": 10.0, "wanted": 2, "fail": "The Strongbox made it to the bank", "obj": "Here it comes — ram the Strongbox (%d/%d hits)"},
		{"t": "fight", "n": 2, "at": ground(Vector3(40, 0.1, -2.5)), "spread": 3.0, "weapons": ["revolver"], "acc": 0.4, "hp": 55.0, "name": "Duquesne guard", "obj": "Deal with the Duquesne guards (%d/%d)", "keep_lenient": true},
		{"t": "pickup", "at": ground(Vector3(40, 0.1, 0.5)), "label": "Grab the payroll sacks", "hold": 2.0, "cash": true, "obj": "Take the payroll sacks from the Strongbox"},
		{"t": "lose_heat", "obj": "Lose the police before you go back to Tavi", "lenient": false},
		{"t": "goto", "at": ru, "r": 4.0, "obj": "Bring the payroll to Russo Auto Wrecking"},
	]

func _m_whitewalls() -> Array:
	var start := ground(Vector3(30, 0.2, -82.5))
	return [
		{"t": "hour", "h": 0.0},
		{"t": "npc", "key": "rocco", "name": "Rocco Corvo", "avatar": "Delivery_Male_01", "at": ground(Vector3(26, 0.2, -73.5)), "yaw": PI, "hat": "flatcap"},
		{"t": "card", "kicker": "ACT II · GARMENT MILE · MIDNIGHT", "title": "WHITEWALLS", "sub": "Pink slips under the streetlights"},
		{"t": "say", "scene": "whitewalls_intro", "face": "rocco"},
		{"t": "car", "key": "mine", "model": "1950s-sedan", "at": start, "yaw": PI * 0.5, "paint": Color(0.75, 0.35, 0.3), "protect": "Your car is wrecked"},
		{"t": "car", "key": "rival", "model": "classic-car", "at": ground(Vector3(30, 0.2, -77.5)), "yaw": PI * 0.5, "paint": Color(0.9, 0.9, 0.85)},
		{"t": "board", "npc": "rocco"},
		{"t": "enter", "car": "mine", "obj": "Get in your car at the start line"},
		{"t": "race", "car": "mine", "rival": "rival", "finish_x": 138.0, "rival_speed": 26.0},
	]

# ================================================================================================ G4: missions 20-22
## 20 Union Dues (Donna Ottavia Sabatelli): steal back the union pension ledgers from the Westside Mercantile
## office over the Bank of Porto Vero. GDD set piece "ledge walk 14 floors up in the wind" adapted to the
## top-floor ledge of the bank (Via del Porto tops out at six storeys).
func _m_unionDues() -> Array:
	var uh := P("Union Hall Local 54", Vector3(100, 0.15, -73.5))
	var fi := _facade("Bank of Porto Vero")
	if fi.is_empty():
		fi = _facade("Hotel Esperia")
	var xf: Transform3D = fi.get("xf", Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(141.5, 0, -40)))
	var w: float = fi.get("w", 12.0)
	var floors: int = int(fi.get("floors", 4))
	var ly := Street.H0 + (floors - 1) * Street.HF + 0.05
	var ncol: int = maxi(2, int(w / 2.75))
	var sp := w / ncol
	var wx := sp * (minf(2.0, ncol - 1.0) + 0.5)
	var start := xf * Vector3(0.75, ly, -0.33)
	var win := xf * Vector3(wx + 0.75, ly, -0.33)
	var out := (xf.basis * Vector3(0, 0, -1)).normalized()
	var along := (xf.basis * Vector3(1, 0, 0)).normalized()
	var bank := xf * Vector3(w * 0.5, Street.CURB_H, -1.8)
	var alley := xf * Vector3(-0.8, Street.CURB_H, -1.8)
	var g := _geo_root("Ledge")
	var stone := Mats.surface("concrete_floor_02", 1.4, Color(0.82, 0.8, 0.74), 1.0)
	_geo_box(g, stone, xf, Vector3(w * 0.5, ly - 0.13, -0.32), Vector3(w - 0.3, 0.26, 0.64), true)
	_geo_box(g, stone, xf, Vector3(w * 0.5, ly - 0.3, -0.36), Vector3(w - 0.2, 0.1, 0.72), false)
	return [
		{"t": "hour", "h": 22.8}, {"t": "weather", "state": "overcast"},
		{"t": "npc", "key": "ottavia", "name": "Ottavia", "avatar": "Female_Adult_09", "at": uh, "yaw": yaw_of("Union Hall Local 54") + PI},
		{"t": "card", "kicker": "ACT II · GARMENT MILE", "title": "UNION DUES", "sub": "Donna Ottavia Sabatelli"},
		{"t": "say", "scene": "unionDues_intro", "face": "ottavia"},
		{"t": "goto", "at": bank, "r": 3.0, "on_foot": true, "obj": "Go to the Bank of Porto Vero on Via del Porto (the office is on the top floor)"},
		{"t": "tp", "at": start, "exact": true, "fade": true, "face": atan2(along.x, along.z), "toast": "Up the fire escape and out onto the top-floor ledge"},
		{"t": "say_async", "scene": "unionDues_ledge"},
		{"t": "ledge", "to": win, "y": ly, "out": out, "gust": 1.15, "obj": "Edge along the ledge to the third window (walk, don't run)"},
		{"t": "pickup", "at": win, "label": "Open the window and lift the pension ledgers", "hold": 3.0, "obj": "Lift the three ledgers from the Mercantile office", "wanted": 2, "toast": "An alarm bell starts ringing!"},
		{"t": "sfx", "kind": "alarm", "at": win, "db": 4.0},
		{"t": "say_async", "scene": "unionDues_office"},
		{"t": "tp", "at": alley, "fade": true, "toast": "Down the fire escape and into the alley"},
		{"t": "lose_heat", "obj": "Lose the police with the ledgers"},
		{"t": "goto", "at": uh, "r": 3.0, "obj": "Bring the ledgers to Donna Ottavia at Union Hall Local 54"},
		{"t": "say", "scene": "unionDues_outro", "always": true, "face": "ottavia"},
		{"t": "stat", "k": "sabatelli", "d": 15, "label": "Sabatelli standing"},
	]

## 21 A Rat on Pier 9 (Fausto): tail Pasquale Ruggeri from the Harbor Bar through the fog to a trawler
## at the end of Pier 9. CHOICE 1: shoot him (Brancati Respect +20, Honor -10) or put him on the trawler
## (Honor +15). Saved as flags.choice1 = "kill" / "spare".
func _m_ratOnPier9() -> Array:
	var cc := P("Club Corallo", Vector3(140, 0.15, -20))
	var hb := P("Harbor Bar", Vector3(60, 0.15, 72))
	var tr := Vector3(44.3, 0.0, 145.0)
	var g := _geo_root("Trawler")
	_keys["trawler"] = g
	var hull := Mats.painted(Color(0.16, 0.22, 0.26))
	var deck := Mats.surface("weathered_planks", 1.6, Color(0.7, 0.62, 0.52), 1.0, false)
	var white := Mats.painted(Color(0.82, 0.8, 0.74))
	var I := Transform3D(Basis.IDENTITY, tr)
	_geo_box(g, hull, I, Vector3(0, -0.8, 0), Vector3(4.2, 2.2, 13.0), true)
	_geo_box(g, hull, Transform3D(Basis(Vector3.UP, PI * 0.25), tr + Vector3(0, -0.8, -6.5)), Vector3.ZERO, Vector3(2.97, 2.2, 2.97), true)
	_geo_box(g, deck, I, Vector3(0, 0.29, 0), Vector3(4.0, 0.04, 12.8), false)
	for sx in [-1.0, 1.0]:
		_geo_box(g, hull, I, Vector3(sx * 2.05, 0.55, 0), Vector3(0.12, 0.5, 13.0), sx > 0.0)
	_geo_box(g, white, I, Vector3(0, 1.4, 3.6), Vector3(2.6, 2.2, 3.0), true)
	_geo_box(g, Mats.glass(true), I, Vector3(0, 1.9, 2.08), Vector3(2.0, 0.6, 0.04), false)
	_geo_box(g, Mats.painted(Color(0.3, 0.2, 0.12)), I, Vector3(0, 3.6, -1.5), Vector3(0.18, 6.6, 0.18), false)
	_geo_box(g, Mats.painted(Color(0.3, 0.2, 0.12)), I, Vector3(0, 2.6, -2.6), Vector3(0.1, 0.1, 2.6), false)
	var buoy: Node3D = world.call("place_model", "lifebuoy", Transform3D(Basis(Vector3.UP, PI * 0.5), tr + Vector3(1.32, 1.5, 3.6)), 1.0)
	if buoy:
		buoy.reparent(g)
	var lab := Label3D.new()
	lab.text = "SANTA ROSALIA · BOSTON"
	lab.font_size = 64
	lab.pixel_size = 0.006
	lab.modulate = Color(0.85, 0.82, 0.75)
	lab.transform = Transform3D(Basis.IDENTITY, tr + Vector3(0, -0.1, 6.52))
	g.add_child(lab)
	var lamp := OmniLight3D.new()
	lamp.light_color = Color(1.0, 0.75, 0.45)
	lamp.light_energy = 1.2
	lamp.omni_range = 7.0
	lamp.position = tr + Vector3(0, 2.8, 2.0)
	g.add_child(lamp)
	var path := [ground(hb + Vector3(0, 0, 0.6)), ground(Vector3(hb.x, 0.2, 72.3)), ground(Vector3(40.0, 0.2, 72.3)), ground(Vector3(36.0, 0.2, 90.0)), ground(Vector3(36.0, 0.3, 102.0)), ground(Vector3(36.0, 0.3, 134.0)), ground(Vector3(40.6, 0.3, 142.5)), tr + Vector3(-0.6, 0.33, -1.5)]
	return [
		{"t": "hour", "h": 23.4}, {"t": "weather", "state": "fog"},
		{"t": "npc", "key": "fausto", "name": "Fausto", "avatar": "Business_Male_03", "at": cc, "yaw": yaw_of("Club Corallo") + PI, "hat": "fedora"},
		{"t": "card", "kicker": "ACT II · PIER ROW · FOG", "title": "A RAT ON PIER 9", "sub": "Fausto Ricci"},
		{"t": "say", "scene": "ratOnPier9_intro", "face": "fausto"},
		{"t": "npc", "key": "pasq", "name": "Pasquale", "avatar": "Male_Adult_03", "at": hb, "yaw": yaw_of("Harbor Bar"), "hat": "flatcap", "tint": Color(0.42, 0.46, 0.55)},
		{"t": "goto", "at": ground(Vector3(hb.x + 14.0, 0.2, 76.0)), "r": 8.0, "obj": "Wait for Pasquale outside the Harbor Bar on Pier Row"},
		{"t": "sfx", "kind": "foghorn", "at": Vector3(40, 2, 160), "db": 8.0},
		{"t": "tail", "key": "pasq", "path": path, "near": 3.0, "far": 30.0, "obj": "Tail Pasquale through the fog (don't crowd him, don't lose him)"},
		{"t": "goto", "at": ground(Vector3(41.0, 0.3, 140.5)), "r": 3.2, "obj": "He's boarding a trawler at the end of Pier 9 — go and talk to him"},
		{"t": "say", "scene": "ratOnPier9_trawler", "face": "pasq", "always": true},
		{"t": "choice", "key": "pasq", "flag": "choice1", "yes": "Let him go: put him on the trawler", "obj": "Fausto wants him dead. Shoot him, or let him sail [E / X]"},
		{"t": "say", "scene": "ratOnPier9_spare", "face": "pasq", "always": true, "if": ["choice1", "spare"]},
		{"t": "hide", "key": "pasq", "if": ["choice1", "spare"]},
		{"t": "sfx", "kind": "foghorn", "at": tr, "db": 10.0, "if": ["choice1", "spare"]},
		{"t": "tween", "key": "trawler", "to": Vector3(0, 0, 70), "secs": 30.0, "if": ["choice1", "spare"]},
		{"t": "say", "scene": "ratOnPier9_kill", "always": true, "if": ["choice1", "kill"]},
		{"t": "goto", "at": cc, "r": 3.0, "obj": "Go back to Fausto at Club Corallo"},
		{"t": "say", "scene": "ratOnPier9_outro", "always": true, "face": "fausto"},
		{"t": "say", "scene": "ratOnPier9_outro_spare", "always": true, "face": "fausto", "if": ["choice1", "spare"]},
		{"t": "say", "scene": "ratOnPier9_outro_kill", "always": true, "face": "fausto", "if": ["choice1", "kill"]},
		{"t": "stat", "k": "honor", "d": 15, "label": "Honor", "if": ["choice1", "spare"]},
		{"t": "stat", "k": "respect_brancati", "d": 20, "label": "Brancati Respect", "if": ["choice1", "kill"]},
		{"t": "stat", "k": "honor", "d": -10, "label": "Honor", "if": ["choice1", "kill"]},
		{"t": "weather", "state": "overcast"},
	]

## 22 Silk Sheets (Teddy Silk): chase the laundry thief over the Via Lucella rooftops (a plank walk strung
## with washing lines), take Teddy's cash back, then launder it through three tills on Via del Porto.
func _m_silkSheets() -> Array:
	var al := P("The Alabaster Room", Vector3(140, 0.15, 20))
	var bar: Vector3 = world.venue_spot("The Alabaster Room", "bar", al)
	var lav := P("Lavanderia", Vector3(-10, 0.15, 6.5))
	var course := _rooftops("Lavanderia")
	var pts: Array = course["path"]
	var dy: float = course["y"]
	var stops := []
	for n in [["Porto Wire & Telegraph", Vector3(150, 0.15, -30)], ["Cinema Odeon", Vector3(150, 0.15, 40)], ["Hotel Esperia", Vector3(160, 0.15, 30)]]:
		stops.append(P(n[0], n[1]))
	return [
		{"t": "hour", "h": 16.5},
		{"t": "npc", "key": "teddy", "name": "Teddy Silk", "avatar": "Business_Male_05", "at": al, "yaw": yaw_of("The Alabaster Room") + PI},
		{"t": "card", "kicker": "ACT II · LITTLE CALABRIA", "title": "SILK SHEETS", "sub": "Teddy Silk"},
		{"t": "say", "scene": "silkSheets_intro", "face": "teddy"},
		{"t": "goto", "at": lav, "r": 3.0, "on_foot": true, "obj": "Go to the Lavanderia on Via Lucella"},
		{"t": "tp", "at": pts[0], "exact": true, "fade": true, "face": course["yaw"], "toast": "Up the back stairs and out onto the drying roofs"},
		{"t": "npc", "key": "thief", "name": "Kilbride Thug", "avatar": "Male_Adult_14", "at": pts[3], "yaw": course["yaw"], "hat": "flatcap", "tint": Color(0.5, 0.42, 0.32)},
		{"t": "say", "scene": "silkSheets_roof", "face": "thief", "always": true},
		{"t": "roofchase", "key": "thief", "path": pts.slice(4), "y": dy, "speed": course["speed"], "catch": 2.2, "sheets": course["sheets"], "obj": "Catch the thief before he reaches the far ladder (run: Shift / B)"},
		{"t": "fight", "n": 2, "extra": "thief", "at": pts[pts.size() - 1], "spread": 1.0, "ko": true, "hp": 55.0, "name": "Kilbride Boy", "obj": "Take care of the thief and his pals (%d/%d)"},
		{"t": "pickup", "at": pts[pts.size() - 2], "label": "Take Teddy's cash", "cash": true, "obj": "Get Teddy's four thousand back"},
		{"t": "say_async", "scene": "silkSheets_caught"},
		{"t": "tp", "at": lav, "fade": true, "toast": "Back down to the street"},
		{"t": "route", "pts": stops, "obj": "Launder the cash through three friendly tills (%d/%d)", "r": 3.0, "cash": true},
		{"t": "npc", "key": "teddy2", "name": "Teddy Silk", "avatar": "Business_Male_05", "at": bar, "yaw": yaw_of("The Alabaster Room") + PI},
		{"t": "goto", "at": bar, "r": 2.6, "obj": "Bring the clean money to Teddy at the bar of the Alabaster Room"},
		{"t": "say", "scene": "silkSheets_outro", "always": true, "face": "teddy2"},
	]

## Plank walk over the roofs of the building row that holds `shop` (Via Lucella): a raised boardwalk on
## stilts above the highest roof, rails both sides, washing lines with sheets across it.
## Returns {path: [points], y: deck height, yaw: heading, sheets: [Node3D]}.
func _rooftops(shop: String) -> Dictionary:
	var fi := _facade(shop)
	var rows: Array = []
	var fz := 0.0
	var fdir := 1.0
	if not fi.is_empty():
		var o: Vector3 = (fi["xf"] as Transform3D).origin
		fz = o.z
		fdir = signf(((fi["xf"] as Transform3D).basis * Vector3(0, 0, 1)).z)
		for k in world.street.facades:
			var f: Dictionary = world.street.facades[k]
			var fx: Transform3D = f["xf"]
			if absf(fx.origin.z - fz) < 0.5 and signf((fx.basis * Vector3(0, 0, 1)).z) == fdir:
				var a := fx * Vector3.ZERO
				var b := fx * Vector3(float(f["w"]), 0, 0)
				rows.append([minf(a.x, b.x), maxf(a.x, b.x), float(f["H"]), k])
	rows.sort_custom(func(p, q): return p[0] < q[0])
	var i0 := 0
	for i in rows.size():
		if rows[i][3] == shop:
			i0 = i
	# extend east (then west) over neighbouring roofs while they touch, up to ~44 m
	var lo := i0
	var hi := i0
	while hi + 1 < rows.size() and absf(rows[hi + 1][0] - rows[hi][1]) < 0.6 and rows[hi + 1][1] - rows[lo][0] < 46.0:
		hi += 1
	while lo - 1 >= 0 and absf(rows[lo][0] - rows[lo - 1][1]) < 0.6 and rows[hi][1] - rows[lo - 1][0] < 46.0:
		lo -= 1
	var x0: float = rows[lo][0] + 1.0 if not rows.is_empty() else -20.0
	var x1: float = rows[hi][1] - 1.0 if not rows.is_empty() else 20.0
	var top := 0.0
	for i in range(lo, hi + 1):
		top = maxf(top, float(rows[i][2]))
	if rows.is_empty():
		top = 14.0
		fz = -8.5
	var y := top + 1.45
	var zc := fz + fdir * 6.0
	var g := _geo_root("Rooftops")
	var planks := Mats.surface("weathered_planks", 1.4, Color(0.72, 0.64, 0.54), 1.0, false)
	var post := Mats.painted(Color(0.32, 0.26, 0.2))
	var I := Transform3D.IDENTITY
	var L := x1 - x0
	_geo_box(g, planks, I, Vector3((x0 + x1) * 0.5, y - 0.08, zc), Vector3(L, 0.16, 3.0), true)
	for sz in [-1.0, 1.0]:
		_geo_box(g, post, I, Vector3((x0 + x1) * 0.5, y + 0.9, zc + sz * 1.45), Vector3(L, 0.06, 0.06), false)
		_geo_box(g, post, I, Vector3((x0 + x1) * 0.5, y + 0.5, zc + sz * 1.45), Vector3(L, 1.0, 0.05), true)
	# stilts down to each roof
	var sx := x0 + 0.3
	while sx < x1:
		for sz in [-1.0, 1.0]:
			var ry := 0.0
			for i in range(lo, hi + 1):
				if sx >= rows[i][0] and sx <= rows[i][1]:
					ry = float(rows[i][2]) + 0.5
			var hgt := y - 0.16 - ry
			if hgt > 0.05:
				_geo_box(g, post, I, Vector3(sx, ry + hgt * 0.5, zc + sz * 1.4), Vector3(0.14, hgt, 0.14), false)
			_geo_box(g, post, I, Vector3(sx, y + 1.25, zc + sz * 1.45), Vector3(0.08, 2.5, 0.08), false)
		sx += 3.0
	# washing: sheets along the rails, and sheets across the walk every 6 m that swing aside
	var cloth := [Mats.linen(Color(0.94, 0.93, 0.9)), Mats.linen(Color(0.86, 0.88, 0.92)), Mats.linen(Color(0.92, 0.86, 0.8))]
	var sheets: Array = []
	var cxp := x0 + 5.0
	var k := 0
	while cxp < x1 - 3.0:
		_geo_box(g, post, I, Vector3(cxp, y + 2.42, zc), Vector3(0.02, 0.02, 2.9), false)
		for sz in [-0.72, 0.72]:
			var pv := Node3D.new()
			pv.position = Vector3(cxp, y + 2.4, zc + sz)
			g.add_child(pv)
			var mi := MeshInstance3D.new()
			var bm := BoxMesh.new()
			bm.size = Vector3(0.02, 1.25, 1.35)
			mi.mesh = bm
			mi.material_override = cloth[k % 3]
			mi.position = Vector3(0, -0.62, 0)
			pv.add_child(mi)
			sheets.append(pv)       # swings about the line (z axis) as someone pushes through
			k += 1
		cxp += 6.0
	var dirx := 1.0
	var path: Array = []
	var px := x0 + 1.0
	while px <= x1 - 0.8:
		path.append(Vector3(px, y + 0.05, zc))
		px += 3.0
	# runner speed so a sprinting Renzo (3.7 m/s) catches him with a few metres to spare
	var run_len := maxf(8.0, (path.size() - 4) * 3.0)
	var v := clampf(0.8 * 3.7 * (run_len - 2.0) / (6.8 + run_len - 2.0), 1.6, 3.0)
	return {"path": path, "y": y, "yaw": atan2(dirx, 0.0), "sheets": sheets, "speed": v}

