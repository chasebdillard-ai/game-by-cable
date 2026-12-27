
extends Node
## Scripted trailer shots for Godot Movie Maker (--write-movie). Started by world.gd for `--shot t_<name>`.
## Each shot stages a scene (time of day / weather come from the usual --tod / --rain / --weather args),
## holds its first camera key for --warm frames (default 45, shader compile + settle; trimmed in the edit)
## and then plays its camera keys / actors. Frame count: --frames = warm + seconds * 30.
## Example: godot --path . --write-movie /tmp/t/rain.png --fixed-fps 30 -- --shot t_rain --tod 21.6 --rain 1
##          --weather storm --frames 195

var world: Node3D
var shot := ""
var cam: Camera3D
var keys: Array = []          # [t, from, at, fov]
var follow: Node3D            # when set: camera = follow.xf * f_off, looks at follow.xf * f_look
var f_off := Vector3.ZERO
var f_look := Vector3.ZERO
var warm := 45
var frame := 0
var t := 0.0                  # seconds since the warm-up ended
var drive_car: Car            # player-driven car: steered along drive_path with simulated input
var drive_path: Array = []
var drive_speed := 15.0
var ai_cars: Array = []       # [car, path] pure-pursuit AI cars (driver == null)
var chasers: Array = []       # police cars chasing chase_target
var chase_target: Node3D
var fire_every := 0.0         # seconds between simulated trigger pulls (0 = off)
var _fire_t := 0.0
var god := true
var dbg := false
var total := 150
var look_node: Node3D        # static camera position (first key) that pans to follow this node
var look_off := Vector3(0, 0.9, 0)
var kin: Array = []           # [node, path, speed]: kinematic movers along a path

func setup(w: Node3D, name: String, args: Dictionary) -> void:
	world = w
	shot = name
	warm = int(args.get("warm", "45"))
	dbg = args.has("tdebug")
	total = int(args.get("frames", "150"))
	cam = Camera3D.new()
	cam.name = "TrailerCam"
	cam.near = 0.05
	cam.far = 1500.0
	cam.fov = 55.0
	world.add_child(cam)
	var ui: GameUI = world.ui
	ui.hud.visible = false
	world.player.input_locked = false
	call("_s_" + shot.substr(2))
	if keys.size() > 0 or follow:
		cam.make_current()
	_apply_cam(0.0)
	print("TRAILER ", shot, " warm ", warm)

# ------------------------------------------------------------------------------------------- helpers
func key(tt: float, from: Vector3, at: Vector3, fov := 55.0) -> void:
	keys.append([tt, from, at, fov])

func _ease(x: float) -> float:
	x = clampf(x, 0.0, 1.0)
	return x * x * (3.0 - 2.0 * x)

func _apply_cam(tt: float) -> void:
	if follow and is_instance_valid(follow):
		var xf := follow.global_transform
		var b := Basis(Vector3.UP, xf.basis.get_euler().y)
		var p := xf.origin + b * f_off
		var a := xf.origin + b * f_look
		cam.global_position = cam.global_position.lerp(p, 0.25) if frame > warm else p
		cam.look_at(a, Vector3.UP)
		return
	if look_node and is_instance_valid(look_node) and keys.size() > 0:
		var want := look_node.global_position + look_off
		var cur := cam.global_position - cam.global_basis.z * 10.0
		var tgt := want if frame <= warm else cur.lerp(want, 0.35)
		cam.global_position = keys[0][1]
		cam.fov = float(keys[0][3])
		cam.look_at(tgt, Vector3.UP)
		return
	if keys.is_empty():
		return
	var k0: Array = keys[0]
	var k1: Array = keys[0]
	for i in keys.size():
		if float(keys[i][0]) <= tt:
			k0 = keys[i]
			k1 = keys[min(i + 1, keys.size() - 1)]
	var span := float(k1[0]) - float(k0[0])
	var u := 0.0 if span <= 0.0 else _ease((tt - float(k0[0])) / span)
	var from: Vector3 = (k0[1] as Vector3).lerp(k1[1], u)
	var at: Vector3 = (k0[2] as Vector3).lerp(k1[2], u)
	cam.fov = lerpf(float(k0[3]), float(k1[3]), u)
	if from.distance_to(at) > 0.01:
		cam.look_at_from_position(from, at, Vector3.UP)

## Point on a polyline `ahead` metres past the point closest to p.
static func _ahead(path: Array, p: Vector3, ahead: float) -> Vector3:
	var best := 0
	var bd := INF
	for i in path.size() - 1:
		var a: Vector3 = path[i]
		var b: Vector3 = path[i + 1]
		var q := Geometry3D.get_closest_point_to_segment(p, a, b)
		var d := q.distance_to(p)
		if d < bd:
			bd = d
			best = i
	var a0: Vector3 = path[best]
	var b0: Vector3 = path[best + 1]
	var q0 := Geometry3D.get_closest_point_to_segment(p, a0, b0)
	var left := ahead
	var cur := q0
	var i := best
	while i < path.size() - 1:
		var nxt: Vector3 = path[i + 1]
		var seg := cur.distance_to(nxt)
		if seg >= left:
			return cur + (nxt - cur).normalized() * left
		left -= seg
		cur = nxt
		i += 1
	return path[path.size() - 1]

## Kinematic mover: node follows the polyline at `speed` m/s after the warm-up, facing along it.
func _kin_step(e: Array, dt: float) -> void:
	var n: Node3D = e[0]
	var path: Array = e[1]
	var d: float = e[3]
	if frame > warm - 10:
		d += float(e[2]) * dt
		e[3] = d
	var left := d
	var i := 0
	while i < path.size() - 2 and left > (path[i] as Vector3).distance_to(path[i + 1]):
		left -= (path[i] as Vector3).distance_to(path[i + 1])
		i += 1
	var a: Vector3 = path[i]
	var b: Vector3 = path[i + 1]
	var dir := (b - a).normalized()
	var p := a + dir * minf(left, a.distance_to(b))
	var yaw := atan2(dir.x, dir.z)
	var cy: float = e[4]
	cy = lerp_angle(cy, yaw, clampf(dt * 3.0, 0.0, 1.0)) if frame > 1 else yaw
	e[4] = cy
	n.global_transform = Transform3D(Basis(Vector3.UP, cy), p)

func _smooth(pts: Array, steps := 6) -> Array:
	# Catmull-Rom through the points
	var out: Array = []
	for i in pts.size() - 1:
		var p0: Vector3 = pts[max(i - 1, 0)]
		var p1: Vector3 = pts[i]
		var p2: Vector3 = pts[i + 1]
		var p3: Vector3 = pts[min(i + 2, pts.size() - 1)]
		for k in steps:
			var u := float(k) / steps
			out.append(0.5 * ((2.0 * p1) + (-p0 + p2) * u + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u * u + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * u * u * u))
	out.append(pts[pts.size() - 1])
	return out

func _car(model: String, at: Vector3, yaw: float, police := false) -> Car:
	var c := Car.new()
	c.model_name = model
	if police:
		c.make_police()
	world.add_child(c)
	c.global_transform = Transform3D(Basis(Vector3.UP, yaw), at)
	world.cars.append(c)
	return c

func _clear_lane(p: Vector3, r: float) -> void:
	# park any parked / traffic car near the drive line somewhere out of sight
	for c in world.cars:
		if c is Car and c != drive_car and not ai_cars.any(func(e): return e[0] == c) and not chasers.has(c):
			if (c as Node3D).global_position.distance_to(p) < r and absf((c as Node3D).global_position.z - p.z) < 3.4:
				(c as Node3D).global_position += Vector3(0, -50, 0)
				(c as Node3D).process_mode = Node.PROCESS_MODE_DISABLED

func _press(action: String, s: float) -> void:
	if s > 0.02:
		Input.action_press(action, clampf(s, 0.0, 1.0))
	else:
		Input.action_release(action)

func _drive(dt: float) -> void:
	if drive_car == null:
		return
	var c := drive_car
	var fwd := c.global_transform.basis.z
	fwd.y = 0
	fwd = fwd.normalized()
	var g := _ahead(drive_path, c.global_position, 9.0 + c.linear_velocity.length() * 0.5)
	var to := g - c.global_position
	to.y = 0
	var ang := atan2(fwd.cross(to.normalized()).y, fwd.dot(to.normalized()))
	var sp := c.linear_velocity.dot(fwd)
	var go := frame > warm - 10
	_press("move_left", clampf(ang * 2.2, 0, 1) if go else 0.0)
	_press("move_right", clampf(-ang * 2.2, 0, 1) if go else 0.0)
	_press("accelerate", (1.0 if sp < drive_speed - 1.0 else 0.25) if go else 0.0)
	_press("brake", 0.5 if go and sp > drive_speed + 3.0 else 0.0)

var kick := 0.0               # m/s given to the moving cars when the warm-up ends (they start at speed)

func _kick() -> void:
	var cs: Array = []
	if drive_car:
		cs.append([drive_car, drive_speed])
	for e in ai_cars:
		cs.append([e[0], minf(kick, (e[0] as Car).ai_max_speed)])
	for c in chasers:
		cs.append([c, drive_speed])
	for e in cs:
		var c: Car = e[0]
		c.linear_velocity = c.global_transform.basis.z * float(e[1])

func _process(dt: float) -> void:
	frame += 1
	if frame == warm - 10 and kick > 0.0:
		_kick()
	if frame >= total + 2:
		get_tree().quit()
	for e in kin:
		_kin_step(e, dt)
	if frame > warm:
		t += dt
	for e in ai_cars:
		var c: Car = e[0]
		c.ai_goal = _ahead(e[1], c.global_position, 12.0 + c.linear_velocity.length() * 0.5) if frame > warm - 10 else null
	for c in chasers:
		if chase_target and frame > warm - 10:
			var tp := chase_target.global_position
			(c as Car).ai_goal = tp + (tp - (c as Node3D).global_position).normalized() * 8.0
		else:
			(c as Car).ai_goal = null
	_drive(dt)
	if god:
		world.player.health = 100.0
	if fire_every > 0.0 and frame > warm - 5:
		_fire_t -= dt
		if _fire_t <= 0.0:
			_fire_t = fire_every
			Input.action_press("fire")
		elif _fire_t < fire_every - 0.06:
			Input.action_release("fire")
	call_deferred("_late")
	if dbg and frame % 15 == 0:
		var o := "TDBG f=%d t=%.2f cam=%s" % [frame, t, cam.global_position if cam.current else world.get_viewport().get_camera_3d().global_position]
		if drive_car:
			o += " drive=%s v=%.1f" % [drive_car.global_position, drive_car.linear_velocity.length()]
		for e in ai_cars:
			o += " ai=%s v=%.1f" % [(e[0] as Node3D).global_position, (e[0] as Car).linear_velocity.length()]
		for c in chasers:
			o += " cop=%s" % (c as Node3D).global_position
		for e in kin:
			o += " kin=%s" % (e[0] as Node3D).global_position
		if look_node:
			o += " look=%s fwd=%s" % [look_node.global_position, -cam.global_basis.z]
		print(o)

func _late() -> void:
	_apply_cam(t)

# --------------------------------------------------------------------------------------------- shots
## Via Lucella at night in the rain: low dolly along the wet cobbles, lamps and shop signs reflected.
func _s_rain() -> void:
	world.player.global_position = Vector3(-60, 0.2, -7.0)
	key(0.0, Vector3(-34.0, 0.42, 4.6), Vector3(6.0, 2.2, -1.2), 52.0)
	key(4.0, Vector3(-28.5, 0.75, 3.6), Vector3(10.0, 2.6, -1.8), 50.0)

## Chase, part 1: Renzo's sedan down Via Lucella with a police car on its tail, the game's own chase cam.
func _s_chase() -> void:
	var y := 0.35
	drive_path = [Vector3(-80, y, 2.4), Vector3(130, y, 2.4)]
	drive_speed = 17.0
	kick = 17.0
	drive_car = _car("1950s-sedan", Vector3(-62, y, 2.4), PI * 0.5)
	world.player.global_position = Vector3(-62, 1.0, 2.4)
	world.call("_enter_car", drive_car)
	drive_car.set_lights(true)
	world.player.yaw = drive_car.global_rotation.y + PI
	world.player.pitch = -0.1
	world.player.snap_camera()
	var pc := _car("1950s-sedan", Vector3(-76, y, 1.2), PI * 0.5, true)
	pc.start_engine()
	pc.set_lights(true)
	pc.siren_on = true
	pc.ai_max_speed = 22.0
	chasers.append(pc)
	chase_target = drive_car
	_clear_lane(Vector3(20, 0, 2.4), 120.0)
	# pursuit camera: over the police car's roof light, Renzo's sedan ahead (the game's own driving camera
	# rendered sideways in the CI captures, so the trailer flies its own)
	follow = pc
	f_off = Vector3(0.55, 1.85, -5.2)
	f_look = Vector3(0.0, 0.9, 16.0)
	cam.fov = 58.0
	cam.make_current()

## Chase, part 2: reverse tracking shot ahead of the sedan, the police car's light flashing behind it.
func _s_chase2() -> void:
	_s_chase()
	follow = drive_car
	f_off = Vector3(-1.6, 0.9, 10.0)
	f_look = Vector3(-0.2, 0.9, -6.0)
	cam.fov = 48.0
	cam.make_current()

## Police car at speed, siren wailing, past a low kerbside camera.
func _s_police() -> void:
	var y := 0.35
	var pc := _car("1950s-sedan", Vector3(-40, y, 2.4), PI * 0.5, true)
	pc.start_engine()
	pc.set_lights(true)
	pc.siren_on = true
	pc.ai_max_speed = 20.0
	kick = 18.0
	ai_cars.append([pc, [Vector3(-60, y, 2.4), Vector3(130, y, 2.4)]])
	_clear_lane(Vector3(0, 0, 2.4), 80.0)
	world.player.global_position = Vector3(-60, 0.2, -7.0)
	key(0.0, Vector3(-4.0, 0.32, 6.4), Vector3(-30.0, 0.9, 2.4), 44.0)
	look_node = pc
	look_off = Vector3(0, 0.8, 0)

## Scooter across Piazza Santa Lucella, round the fountain.
func _s_scooter() -> void:
	var y := Street.CURB_H + 0.3
	var cx := (Landmarks.PIAZZA_X0 + Landmarks.PIAZZA_X1) * 0.5
	var cz := (Street.FRONT + Landmarks.PIAZZA_Z1) * 0.5 + 1.5
	y = Street.CURB_H
	# across the front of the square, then round the east side of the fountain
	var path := [Vector3(cx - 11.0, y, Street.FRONT + 3.0), Vector3(cx - 4.0, y, Street.FRONT + 3.2), Vector3(cx + 2.0, y, Street.FRONT + 4.0), Vector3(cx + 6.5, y, cz - 3.0), Vector3(cx + 7.0, y, cz + 3.0), Vector3(cx + 4.0, y, cz + 8.0)]
	var s := _car("scooter", path[0], PI * 0.5)
	s.health = 1.0e9          # kinematic moves must never read as crash damage (no smoke)
	s.set_rider(true)
	s.start_engine()
	s.freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
	s.freeze = true
	kin.append([s, _smooth(path), 6.0, 0.0, PI * 0.5])
	world.player.global_position = Vector3(cx - 14.0, 0.2, Street.FRONT + 1.0)
	# high wide from the square's north-east corner, panning with the rider; fountain behind
	key(0.0, Vector3(cx + 10.0, 3.6, Street.FRONT + 0.6), Vector3(cx - 8.0, 0.8, Street.FRONT + 4.0), 50.0)
	look_node = s
	look_off = Vector3(0, 0.6, 0)

## Scooter down Via Lucella at night (the piazza renders as a void in V1 CI captures), side tracking shot.
func _s_scooter2() -> void:
	var y := 0.05
	var path := [Vector3(10.0, y, -2.2), Vector3(-80.0, y, -2.2)]
	var s := _car("scooter", path[0], -PI * 0.5)
	s.health = 1.0e9
	s.set_rider(true)
	s.start_engine()
	s.set_lights(true)
	s.freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
	s.freeze = true
	kin.append([s, path, 7.5, 0.0, -PI * 0.5])
	_clear_lane(Vector3(-30, 0, -2.2), 60.0)
	world.player.global_position = Vector3(30.0, 0.2, 7.0)
	follow = s
	f_off = Vector3(-3.4, 0.95, 2.6)
	f_look = Vector3(0.2, 0.85, 0.6)
	cam.fov = 50.0

func _facade(nm: String) -> Dictionary:
	if world.district.facades.has(nm):
		return world.district.facades[nm]
	return world.street.facades.get(nm, {})

## Silver Star Diner: slow lateral dolly at dusk, neon on.
func _s_diner() -> void:
	var f := _facade("Silver Star Diner")
	if f.is_empty():
		push_warning("no diner")
		return
	var xf: Transform3D = f["xf"]
	var w: float = f["w"]
	world.player.global_position = xf * Vector3(w * 0.4, 0.2, -1.4)
	world.player.set_facing(xf.basis.get_euler().y + PI)
	key(0.0, xf * Vector3(w * 0.5 - 9.0, 1.3, -9.0), xf * Vector3(w * 0.5 - 1.0, 3.0, 2.0), 58.0)
	key(3.5, xf * Vector3(w * 0.5 - 4.0, 1.5, -8.0), xf * Vector3(w * 0.5 + 1.5, 3.2, 2.0), 58.0)

## Halo Gasoline: Googie canopy, low push in.
func _s_gas() -> void:
	var f := _facade("Halo Gasoline")
	if f.is_empty():
		push_warning("no gas")
		return
	var xf: Transform3D = f["xf"]
	var w: float = f["w"]
	world.player.global_position = xf * Vector3(w * 0.3, 0.2, -1.2)
	key(0.0, xf * Vector3(w * 0.5 + 6.0, 0.7, -12.0), xf * Vector3(w * 0.5, 4.0, 2.0), 60.0)
	key(3.5, xf * Vector3(w * 0.5 + 3.0, 1.0, -9.5), xf * Vector3(w * 0.5, 4.5, 2.0), 60.0)

## Trattoria Da Marco interior: slow push between the tables.
func _s_tratt() -> void:
	world.player.global_position = Vector3(1.0, 0.17, -12.5)
	world.player.set_facing(PI * 1.1)
	key(0.0, Vector3(5.4, 1.5, -9.6), Vector3(-3.5, 1.0, -18.0), 56.0)
	key(3.5, Vector3(4.2, 1.35, -11.0), Vector3(-3.5, 1.0, -18.4), 52.0)

## Shootout outside Club Corallo: Renzo with the tommy gun over the shoulder, Ferrante gunmen returning fire.
func _s_shootout() -> void:
	var cc: Vector3 = world.missions.P("Club Corallo", Vector3(142.8, 0.15, -52.0))
	var p: Player = world.player
	p.global_position = cc + Vector3(2.5, 0.1, 0.0)
	p.give_weapon("tommy", 400)
	p.weapon = "tommy"
	var ang := 0.9
	p.set_facing(ang)
	p.yaw = ang + PI
	p.pitch = -0.04
	p.snap_camera()
	Input.action_press("aim")
	for k in 3:
		var e: StoryNPC = world.missions._npc("", "Ferrante gunman", Missions.AV_THUG[k], cc + Vector3(9.0 + k * 1.6, 0.0, 6.0 + k * 3.2), 0.0, true, "revolver", "fedora")
		e.accuracy = 0.05
		e.invulnerable = true
	fire_every = 0.11
	p.cam.make_current()

## Fistfight in Salerno's ring: low side-on camera.
func _s_fight() -> void:
	var v: Venue = world.venues.get("Salerno's Boxing Club")
	if v == null:
		push_warning("no gym")
		return
	var ring: Vector3 = v.spots["ring"]
	var p: Player = world.player
	p.global_position = ring + Vector3(-0.8, 0.1, 0)
	p.weapon = "fists"
	p.set_facing(PI * 0.5)
	var e: StoryNPC = world.missions._npc("", "Kilbride Thug", "Male_Adult_14", ring + Vector3(0.6, 0.0, 0.0), -PI * 0.5, true, "fists", "")
	e.invulnerable = true
	fire_every = 0.55
	key(0.0, ring + Vector3(-0.9, 1.55, 1.9), ring + Vector3(0.0, 1.35, 0.0), 52.0)
	key(3.0, ring + Vector3(0.5, 1.45, 1.7), ring + Vector3(-0.1, 1.4, 0.0), 48.0)

## Torre Bianca over the piazza roofs, seen across Via Lucella from the north pavement, tilting up.
func _s_tower() -> void:
	var cx := (Landmarks.PIAZZA_X0 + Landmarks.PIAZZA_X1) * 0.5
	var base := Vector3(cx + 4.0, 0.0, Landmarks.PIAZZA_Z1 + 22.0)
	world.player.global_position = Vector3(cx - 2.0, 0.2, Street.FRONT + 3.0)
	world.player.set_facing(0.1)
	# from the back of the square (south of the laundry lines), tilting up the tower over the palazzi
	key(0.0, Vector3(cx - 5.0, 1.5, -6.2), base + Vector3(0, 20.0, 0), 50.0)
	key(4.0, Vector3(cx - 3.5, 2.4, -4.5), base + Vector3(0, 32.0, 0), 46.0)

## Renzo close-up under the trattoria lamp, slow push in.
func _s_renzo() -> void:
	var p: Player = world.player
	var at := Vector3(3.5, 0.16, -6.6)
	p.global_position = at
	var f := 0.35
	p.set_facing(f)
	var fw := Vector3(sin(f), 0, cos(f))
	var rt := Vector3(cos(f), 0, -sin(f))
	var head := at + Vector3(0, 1.62, 0)
	key(0.0, head + fw * 1.6 + rt * 0.35 + Vector3(0, 0.02, 0), head + Vector3(0, -0.04, 0), 40.0)
	key(3.5, head + fw * 1.05 + rt * 0.22, head + Vector3(0, -0.02, 0), 36.0)

## The full-screen map with a GPS route, zooming in.
func _s_map() -> void:
	var ui: GameUI = world.ui
	world.player.global_position = Vector3(-12.0, 0.2, -6.5)
	world.player.snap_camera()
	var hp: Array = world.place("Halo Gasoline")
	world.gps.toggle_waypoint(hp[0] if hp.size() > 0 else Vector3(160, 0, -55), "Halo Gasoline")
	ui.open_map()
	ui.map_screen.zoom = 2.4
	ui.map_screen.center = Vector2(50, 5)
	var tw := create_tween()
	tw.tween_interval(float(warm) / 30.0)
	tw.tween_property(ui.map_screen, "zoom", 3.6, 2.5).set_trans(Tween.TRANS_SINE)
