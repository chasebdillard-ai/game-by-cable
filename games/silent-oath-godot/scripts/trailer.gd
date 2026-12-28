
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
var _f_aim := Vector3.ZERO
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
	world.cinematic = true          # no mission markers / beams in the shot
	_v2_look_setup(args)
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
		# the aim point is eased too: a body that rocks on its springs no longer shakes the whole frame
		_f_aim = _f_aim.lerp(a, 0.2) if frame > warm and _f_aim != Vector3.ZERO else a
		cam.look_at(_f_aim, Vector3.UP)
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
	if drive_speed <= 0.0:
		_press("accelerate", 0.0)
		_press("brake", 0.0)
		Input.action_press("handbrake")
		return
	Input.action_release("handbrake")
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
	_run_events()
	if frame == warm - 10 and kick > 0.0:
		_kick()
	if frame >= total + 2:
		print("SHOT_DONE trailer frames=%d" % frame)    # CI watchdog: kills Godot if it then hangs on exit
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
		o += " renzo=%s" % (world.player.vehicle.global_position if world.player.vehicle else world.player.global_position)
		for n in world.npcs:
			if is_instance_valid(n) and (n as Node3D).visible:
				o += " %s=%s" % [(n as StoryNPC).display_name.replace(" ", ""), (n as Node3D).global_position]
		if door_from >= 0.0:
			o += " door=%.2f" % world.hideout.door_open
		o += " lvl=%d" % world.police.level
		print(o)

func _late() -> void:
	_apply_cam(t)
	_v2_late()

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

## Headless probe for staging trailer v2 shots: prints places, facades and venue spots, then quits.
func _s_probe() -> void:
	for vn in world.venues:
		var v = world.venues[vn]
		print("VENUE ", vn, " spots=", v.spots, " xf=", v.xf, " w=", v.w, " D=", v.D)
	print("TRATT xf=", world.tratt.xf, " w=", world.tratt.w, " D=", world.tratt.D, " door=", world.tratt.door_center)
	if world.hideout:
		print("HIDEOUT xf=", world.hideout.xf, " door_x=", world.hideout._door_x, " center=", world.hideout.door_center)
	var c: Dictionary = world.missions._rooftops("Lavanderia")
	print("ROOF y=", c["y"], " yaw=", c["yaw"], " path=", c["path"])
	print("PLAYER ", world.player.global_position)
	get_tree().quit()

# =============================================================================================== trailer v2
# Brighter, story-driven shots for trailer v2 (2026-12-27). Shared look: lifted exposure and ambient, thinner
# fog, warmer sun, optional depth of field on the trailer camera; per-shot overrides via args
# (--ex tonemap exposure, --aes auto-exposure scale, --amb ambient, --fogk fog, --sunk sun) or the shot's own
# fields below. Events: at(t, callable) runs once t seconds after the warm-up (t < 0 = during it).

# 2026-12-27 polish: neutral by default - the shots show the game's own exposure (v2's lifted exposure,
# auto-exposure and ambient plus the edit's auto-brighten blew out highlights); override per shot via args.
var lk_ex := 1.0
var lk_aes := 1.0
var lk_amb := 1.0
var lk_fog := 0.8
var lk_sun := 1.0
var lk_sat := 0.0
var cam_dof: CameraAttributesPractical
var events: Array = []         # [t, Callable, done]
var hours_per_s := 0.0         # time-lapse
var door_from := -1.0          # hideout door opening window (seconds)
var door_to := -1.0
var hud_wanted := false
var hud_level := 0              # staged wanted stars (HUD only, no cruisers spawned)
var talkers: Array = []        # [Person, t_on, t_off]

var A := {}

func _v2_look_setup(args: Dictionary) -> void:
	A = args
	lk_ex = float(args.get("ex", str(lk_ex)))
	lk_aes = float(args.get("aes", str(lk_aes)))
	lk_amb = float(args.get("amb", str(lk_amb)))
	lk_fog = float(args.get("fogk", str(lk_fog)))
	lk_sun = float(args.get("sunk", str(lk_sun)))

func at(tt: float, fn: Callable) -> void:
	events.append([tt, fn, false])

func _run_events() -> void:
	var now := t if frame > warm else -float(warm - frame) / 30.0
	for e in events:
		if not e[2] and now >= float(e[0]):
			e[2] = true
			(e[1] as Callable).call()
	for tk in talkers:
		var p: Person = tk[0]
		if is_instance_valid(p):
			p.talking = now >= float(tk[1]) and now < float(tk[2])

func dof(far_m: float, amount := 0.08, near_m := -1.0) -> void:
	cam_dof = CameraAttributesPractical.new()
	cam_dof.dof_blur_far_enabled = true
	cam_dof.dof_blur_far_distance = far_m
	cam_dof.dof_blur_far_transition = maxf(2.0, far_m * 0.8)
	cam_dof.dof_blur_amount = amount
	if near_m > 0.0:
		cam_dof.dof_blur_near_enabled = true
		cam_dof.dof_blur_near_distance = near_m
		cam_dof.dof_blur_near_transition = near_m * 0.6
	cam.attributes = cam_dof

func _v2_late() -> void:
	var env: Environment = world.env
	env.tonemap_exposure = lk_ex
	env.ambient_light_energy *= lk_amb
	env.fog_density *= lk_fog
	env.volumetric_fog_density *= lk_fog
	env.adjustment_saturation += lk_sat
	world.sun.light_energy *= lk_sun
	world.cam_attr.auto_exposure_scale = 0.32 * lk_aes
	if cam_dof:
		cam_dof.auto_exposure_enabled = true
		cam_dof.auto_exposure_scale = world.cam_attr.auto_exposure_scale
		cam_dof.auto_exposure_speed = world.cam_attr.auto_exposure_speed
		cam_dof.auto_exposure_min_sensitivity = world.cam_attr.auto_exposure_min_sensitivity
		cam_dof.auto_exposure_max_sensitivity = world.cam_attr.auto_exposure_max_sensitivity
	if hours_per_s != 0.0 and frame > warm:
		world.hour = fmod(world.hour + hours_per_s / 30.0, 24.0)
	if door_from >= 0.0 and world.hideout:
		var u := clampf((t - door_from) / maxf(0.01, door_to - door_from), 0.0, 1.0) if frame > warm else 0.0
		var e := u * u * (3.0 - 2.0 * u)
		world.hideout.door_open = u
		world.hideout.door_pivot.scale = Vector3(1.0, maxf(0.04, 1.0 - e), 1.0)
		world.hideout.door_col.disabled = u > 0.8
	if hud_wanted:
		world.ui.set_wanted(maxi(world.police.level, hud_level), false)
		world.ui.set_health(world.player.health, world.player.weapon, int(world.player.ammo.get(world.player.weapon, 0)))

func _g(v: Vector3) -> Vector3:
	return world.missions.ground(v)

func _who(avatar: String, nm: String, p: Vector3, yaw: float, hat := "") -> StoryNPC:
	var n: StoryNPC = world.missions._npc("", nm, avatar, p, yaw, false, "fists", hat)
	return n

func talk(n: Node, t0: float, t1: float) -> void:
	var p: Person = n.person if n is StoryNPC else (n as Person)
	talkers.append([p, t0, t1])

func fill(p: Vector3, energy := 1.2, rng_m := 8.0, col := Color(1.0, 0.86, 0.7)) -> void:
	var l := OmniLight3D.new()
	l.light_color = col
	l.light_energy = energy
	l.omni_range = rng_m
	l.shadow_enabled = false
	world.add_child(l)
	l.global_position = p

func _renzo(p: Vector3, facing: float) -> Player:
	var pl: Player = world.player
	pl.global_position = _g(p) + Vector3(0, 0.05, 0)
	pl.set_facing(facing)
	pl.yaw = facing + PI
	pl.pitch = -0.05
	pl.snap_camera()
	return pl

## Walk (or run) Renzo straight ahead along `facing` from t0 to t1 seconds.
func walk(facing: float, t0: float, t1: float, run_it := false) -> void:
	at(t0, func():
		world.player.yaw = facing + PI
		Input.action_press("move_forward")
		if run_it:
			Input.action_press("sprint"))
	at(t1, func():
		Input.action_release("move_forward")
		Input.action_release("sprint"))

func _quiet_lane(p: Vector3, r: float) -> void:
	for tc in world.traffic.cars:
		if (tc as Node3D).global_position.distance_to(p) < r:
			(tc as Node3D).global_position += Vector3(0, -60, 0)
			(tc as Node).process_mode = Node.PROCESS_MODE_DISABLED

# ---------------------------------------------------------------- ACT I: arrival
## Pier 9, golden hour: crane down from over the harbour to Renzo walking off the pier, Gino waiting.
func _s_arrive() -> void:
	var r := _renzo(Vector3(36.2, 0.3, 124.0), PI)
	r.weapon = "fists"
	var gino := _who("Male_Adult_02", "Gino", Vector3(35.6, 0.3, 112.0), 0.0)
	walk(PI, -0.2, 9.0)
	key(0.0, Vector3(47.0, 13.0, 138.0), Vector3(36.0, 1.0, 116.0), 50.0)
	key(4.6, Vector3(41.5, 2.6, 130.5), Vector3(35.8, 1.3, 116.0), 46.0)

## Pier 9: Gino greets Renzo (over Renzo's shoulder, Gino talking, background soft).
func _s_gino() -> void:
	var r := _renzo(Vector3(36.0, 0.3, 113.2), PI)
	var gino := _who("Male_Adult_02", "Gino", Vector3(36.1, 0.3, 111.4), 0.0)
	talk(gino, -0.5, 9.0)
	var head := _g(Vector3(36.1, 0.3, 111.4)) + Vector3(0, 1.6, 0)
	key(0.0, _g(Vector3(36.62, 0, 114.6)) + Vector3(0, 1.72, 0), head, 40.0)
	key(4.0, _g(Vector3(36.5, 0, 114.1)) + Vector3(0, 1.7, 0), head + Vector3(0, -0.02, 0), 36.0)
	dof(4.5, 0.07)

## Via Lucella on a sunny afternoon: low dolly with traffic and locals, Renzo walking toward camera.
func _s_street() -> void:
	var rz := float(A.get("rz", "7.6"))
	var rx := float(A.get("rx", "-14.0"))
	_renzo(Vector3(rx, 0.15, rz), -PI * 0.5)
	walk(-PI * 0.5, -0.3, 9.0)
	var s := _car("scooter", Vector3(-2.0, 0.05, -2.2), -PI * 0.5)
	s.health = 1.0e9
	s.set_rider(true)
	s.start_engine()
	s.freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
	s.freeze = true
	kin.append([s, [Vector3(-2.0, 0.05, -2.2), Vector3(-120.0, 0.05, -2.2)], 7.5, 0.0, -PI * 0.5])
	_clear_lane(Vector3(-20, 0, -2.2), 40.0)
	key(0.0, Vector3(-27.5, 0.9, 5.2), Vector3(-8.0, 2.4, 2.6), 52.0)
	key(4.5, Vector3(-24.0, 1.2, 5.0), Vector3(-6.0, 2.8, 1.8), 50.0)

# ---------------------------------------------------------------- ACT II: family
## Trattoria Da Marco, lunchtime: slow push past the diners to Fausto and Gino with Renzo.
func _s_family() -> void:
	_renzo(Vector3(1.6, 0.17, -13.6), PI * 1.15)
	var fa := _who("Business_Male_03", "Fausto", Vector3(0.3, 0.17, -15.3), PI * 0.2, "fedora")
	var gi := _who("Male_Adult_02", "Gino", Vector3(-0.4, 0.17, -14.0), PI * 0.55)
	talk(fa, -0.4, 9.0)
	fill(Vector3(1.0, 2.6, -13.0), 1.6, 7.0)
	fill(Vector3(-3.0, 2.6, -17.0), 1.0, 7.0)
	key(0.0, Vector3(5.6, 1.45, -9.4), Vector3(0.0, 1.35, -15.2), 50.0)
	key(4.5, Vector3(4.1, 1.5, -10.6), Vector3(0.0, 1.45, -15.0), 42.0)
	dof(7.0, 0.05)

## Santa Lucella steps, low-angle hero on Don Aurelio with Fausto at his shoulder.
func _s_don() -> void:
	var sl: Vector3 = world.missions.P("Santa Lucella", Vector3(66, 0.15, -86.9))
	var don := _who("Male_Adult_03", "Don Aurelio", sl, 0.0, "fedora")
	var fa := _who("Business_Male_03", "Fausto", sl + Vector3(1.3, 0, -0.5), -0.15, "fedora")
	_renzo(sl + Vector3(-0.6, 0, 3.2), PI)
	talk(don, -0.3, 9.0)
	var head := _g(sl) + Vector3(0, 1.66, 0)
	key(0.0, _g(sl) + Vector3(0.9, 0.55, 3.0), head + Vector3(0, 0.25, 0), 44.0)
	key(4.5, _g(sl) + Vector3(0.55, 0.65, 2.2), head + Vector3(0, 0.15, 0), 40.0)
	dof(6.0, 0.05)

## Union Hall Local 54: Donna Ottavia, medium close-up.
func _s_ottavia() -> void:
	var uh: Vector3 = world.missions.P("Union Hall Local 54", Vector3(98, 0.15, -88.2))
	var o := _who("Female_Adult_09", "Ottavia", uh, 0.0)
	_renzo(uh + Vector3(0.3, 0, 2.6), PI)
	talk(o, -0.3, 9.0)
	var head := _g(uh) + Vector3(0, 1.55, 0)
	key(0.0, _g(uh) + Vector3(-0.9, 1.6, 2.1), head, 38.0)
	key(4.0, _g(uh) + Vector3(-0.6, 1.58, 1.6), head, 34.0)
	dof(3.5, 0.08)

# ---------------------------------------------------------------- missions in action
## M18 Armored: the getaway Belle rams the Strongbox on Via Lucella (tracking alongside the truck).
func _s_armored() -> void:
	var y := 0.35
	var truck: Car = world.missions._car("", "armored-truck", Vector3(70, y, -2.5), -PI * 0.5)
	truck.start_engine()
	truck.set_rider(true)
	truck.ai_max_speed = 11.0
	ai_cars.append([truck, [Vector3(80, y, -2.5), Vector3(-130, y, -2.5)]])
	kick = 11.0
	_clear_lane(Vector3(20, 0, -2.5), 110.0)
	_quiet_lane(Vector3(20, 0, -2.5), 120.0)
	# Renzo at the wheel of the getaway Belle, closing in and ramming the Strongbox
	drive_car = world.missions._car("", "classic-car", Vector3(79, y, -1.0), -PI * 0.5, Color(0.3, 0.32, 0.36))
	drive_path = [Vector3(82, y, -1.0), Vector3(66, y, -1.6), Vector3(50, y, -2.5), Vector3(-130, y, -2.5)]
	drive_speed = 17.0
	world.player.global_position = Vector3(79, 1.0, -1.0)
	world.call("_enter_car", drive_car)
	follow = truck
	f_off = Vector3(-3.6, 0.75, 4.5)
	f_look = Vector3(0.6, 0.9, -5.5)
	cam.fov = 54.0
	cam.make_current()

## M19 Whitewalls: two cars launch off the Garment Mile line and blast past a low camera.
func _s_race() -> void:
	var y := 0.35
	var a: Car = world.missions._car("", "1950s-sedan", Vector3(28, y, -81.1), PI * 0.5, Color(0.75, 0.2, 0.18))
	var b: Car = world.missions._car("", "classic-car", Vector3(27, y, -77.6), PI * 0.5, Color(0.92, 0.9, 0.84))
	for c in [a, b]:
		(c as Car).start_engine()
		(c as Car).set_rider(true)
		(c as Car).ai_max_speed = 24.0
	ai_cars.append([a, [Vector3(20, y, -81.1), Vector3(170, y, -81.1)]])
	ai_cars.append([b, [Vector3(20, y, -77.6), Vector3(170, y, -77.6)]])
	kick = 14.0
	world.player.global_position = Vector3(110, 0.2, -88.0)
	var cx := float(A.get("cx", "58.0"))
	key(0.0, Vector3(cx, 0.42, -80.0), Vector3(30.0, 1.0, -80.0), 48.0)
	key(float(A.get("pass", "2.0")), Vector3(cx, 0.45, -80.0), Vector3(cx - 8.0, 0.9, -80.0), 52.0)
	key(float(A.get("pass", "2.0")) + 1.4, Vector3(cx + 0.5, 0.5, -80.0), Vector3(cx + 30.0, 1.0, -80.0), 56.0)

## M20 Union Dues: Renzo edges along the bank's top-floor ledge, Via del Porto far below.
func _s_ledge() -> void:
	world.missions._m_unionDues()        # builds the ledge geometry
	var fi: Dictionary = _facade("Bank of Porto Vero")
	var xf: Transform3D = fi["xf"]
	var floors: int = int(fi.get("floors", 4))
	var ly: float = Street.H0 + (floors - 1) * Street.HF + 0.05
	var along := (xf.basis * Vector3(1, 0, 0)).normalized()
	var yaw := atan2(along.x, along.z)
	var p: Player = world.player
	p.global_position = xf * Vector3(1.2, ly + 0.05, -0.33)
	p.set_facing(yaw)
	p.walk_only = true
	walk(yaw, -0.2, 9.0)
	var mid := xf * Vector3(3.6, ly + 1.0, -0.3)
	key(0.0, xf * Vector3(5.5, ly + 3.2, -7.0), mid, 46.0)
	key(4.5, xf * Vector3(4.0, ly + 1.2, -5.2), mid + along * 0.8, 50.0)

## M22 Silk Sheets: the rooftop chase over Via Lucella, washing lines snapping past.
func _s_roof() -> void:
	var course: Dictionary = world.missions._rooftops("Lavanderia")
	var pts: Array = course["path"]
	var dy: float = course["y"]
	var yaw: float = course["yaw"]
	var p: Player = world.player
	p.global_position = (pts[0] as Vector3) + Vector3(0, 0.1, 0)
	p.set_facing(yaw)
	walk(yaw, -0.6, 9.0, true)
	var th := _who("Male_Adult_14", "Kilbride Thug", (pts[1] as Vector3) + Vector3(0, 0.1, 0), yaw, "flatcap")
	th.person.tint_clothes(Color(0.5, 0.42, 0.32))
	th.run = true
	th.run_speed = 3.9
	at(-0.6, func():
		th.path = pts.slice(2)
		th.mode = "path")
	follow = p
	f_off = Vector3(-2.2, 1.0, 4.2)
	f_look = Vector3(3.5, 0.9, 0.0)
	cam.fov = 56.0

## M21 A Rat on Pier 9: Pasquale at the trawler, Renzo's revolver on him.
func _s_rat() -> void:
	world.missions._m_ratOnPier9()       # builds the trawler
	var pz := _g(Vector3(40.4, 0.3, 142.2))
	var pq := _who("Male_Adult_03", "Pasquale", pz, PI + 0.5, "flatcap")
	pq.person.tint_clothes(Color(0.42, 0.46, 0.55))
	talk(pq, -0.3, 9.0)
	var r := _renzo(Vector3(38.6, 0.3, 139.0), 0.5)
	r.give_weapon("revolver", 24)
	r.weapon = "revolver"
	Input.action_press("aim")
	var head := pz + Vector3(0, 1.58, 0)
	key(0.0, _g(Vector3(37.7, 0.3, 137.6)) + Vector3(0, 1.62, 0), head, 42.0)
	key(4.0, _g(Vector3(38.0, 0.3, 138.1)) + Vector3(0, 1.6, 0), head, 36.0)
	dof(5.5, 0.06)

## M15 quay run: Renzo sprinting down Pier 8 against the clock, camera dollying back ahead of him.
func _s_quay() -> void:
	var p := _renzo(Vector3(116.0, 0.3, 131.0), PI)
	walk(PI, -0.8, 9.0, true)
	key(0.0, _g(Vector3(115.2, 0.3, 124.0)) + Vector3(0, 0.75, 0), _g(Vector3(116.0, 0.3, 131.0)) + Vector3(0, 1.2, 0), 50.0)
	key(4.5, _g(Vector3(115.0, 0.3, 105.0)) + Vector3(0, 1.0, 0), _g(Vector3(116.0, 0.3, 112.0)) + Vector3(0, 1.2, 0), 50.0)
	look_node = p
	look_off = Vector3(0, 1.2, 0)

## Salerno's ring: Renzo trading punches, low angle under the ring lights.
func _s_ring() -> void:
	var v = world.venues.get("Salerno's Boxing Club")
	var ring: Vector3 = v.spots["ring"] if v else Vector3(56.0, 0.57, 94.6)
	var p: Player = world.player
	p.global_position = ring + Vector3(-0.75, 0.1, 0)
	p.weapon = "fists"
	p.set_facing(PI * 0.5)
	p.yaw = PI * 0.5 + PI
	var e: StoryNPC = world.missions._npc("", "Dutch Malone", "Male_Adult_14", ring + Vector3(0.75, 0.0, 0.0), -PI * 0.5, true, "fists", "")
	e.invulnerable = true
	e.melee_dmg = 0.0
	fire_every = 0.42
	_who("Business_Male_03", "Fausto", ring + Vector3(-1.5, -0.42, 3.4), PI, "fedora")
	_who("Delivery_Male_01", "Kid Salerno", ring + Vector3(1.0, -0.42, 3.6), PI)
	fill(ring + Vector3(0, 3.2, 0), 2.6, 9.0, Color(1.0, 0.93, 0.8))
	fill(ring + Vector3(0, 2.0, 3.5), 1.2, 7.0)
	key(0.0, ring + Vector3(-1.6, 0.7, 2.4), ring + Vector3(0.0, 1.4, 0.0), 48.0)
	key(4.0, ring + Vector3(0.9, 0.85, 2.2), ring + Vector3(-0.1, 1.45, 0.0), 44.0)

## Shootout outside Club Corallo in the gameplay camera: tommy gun, Ferrante gunmen, stars climbing.
func _s_guns() -> void:
	var cc: Vector3 = world.missions.P("Club Corallo", Vector3(142.8, 0.15, -52.7))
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
	world.ui.hud.visible = true
	world.ui.objective("")
	p.no_damage = true              # the gunmen's misses no longer flood the frame with the red hurt flash
	hud_wanted = true
	# Staged, not simulated: the stars climb on the HUD only (a real wanted level spawned cruisers that
	# drove up beside Renzo and filled the frame), traffic is taken off this block (it ploughed into the
	# gunmen), and one patrol car waits with its lights going up the street behind them.
	for k in 4:
		var lv := k + 2
		at(0.5 + k * 1.0, func(): hud_level = maxi(hud_level, lv))
	for tc in world.traffic.cars:
		if (tc as Node3D).global_position.distance_to(cc) < 90.0:
			(tc as Node3D).global_position += Vector3(0, -60, 0)
			(tc as Node).process_mode = Node.PROCESS_MODE_DISABLED
	for c in world.cars:
		if c is Car and (c as Node3D).global_position.distance_to(cc + Vector3(9.0, 0, 9.0)) < 9.0:
			(c as Node3D).global_position += Vector3(0, -50, 0)
	var pc := _car("1950s-sedan", cc + Vector3(10.0, 0.25, 17.0), PI * 0.82, true)
	pc.health = 1.0e9               # stray tommy-gun rounds no longer set it smoking
	pc.siren_on = true
	pc.set_lights(true)
	pc.freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
	pc.freeze = true
	kick = 14.0
	p.cam.make_current()

## Police pursuit through traffic on Via Lucella, in the game's own chase camera (fixed 2026-12-27).
func _s_pursuit() -> void:
	var y := 0.35
	drive_path = [Vector3(-90, y, 2.4), Vector3(-40, y, 2.4), Vector3(-30, y, 1.0), Vector3(-15, y, 2.4), Vector3(140, y, 2.4)]
	drive_speed = 18.0
	kick = 18.0
	drive_car = world.missions._car("", "tailfin-convertible", Vector3(-72, y, 2.4), PI * 0.5, Color(0.62, 0.1, 0.1))
	world.player.global_position = Vector3(-72, 1.0, 2.4)
	world.call("_enter_car", drive_car)
	world.player.yaw = drive_car.global_rotation.y + PI
	world.player.pitch = -0.11
	world.player.snap_camera()
	for k in 2:
		var pc := _car("1950s-sedan", Vector3(-84 - k * 9.0, y, 2.4 - k * 2.2), PI * 0.5, true)
		pc.start_engine()
		pc.set_lights(true)
		pc.siren_on = true
		pc.ai_max_speed = 21.0
		chasers.append(pc)
	chase_target = drive_car
	_clear_lane(Vector3(30, 0, 2.4), 120.0)
	for tc in world.traffic.cars:
		var q := (tc as Node3D).global_position
		if q.z > 0.0 and q.x > -80.0:
			(tc as Node3D).global_position += Vector3(0, -60, 0)
			(tc as Node).process_mode = Node.PROCESS_MODE_DISABLED
	world.player.cam.make_current()

## Same pursuit from a low camera racing ahead of the convertible, police lights behind it.
func _s_pursuit2() -> void:
	_s_pursuit()
	follow = drive_car
	f_off = Vector3(-1.4, 0.75, 9.5)
	f_look = Vector3(-0.1, 0.85, -8.0)
	cam.fov = 46.0
	cam.make_current()

## Scooter through Piazza Santa Lucella in the morning sun, round the fountain.
func _s_piazza() -> void:
	_s_scooter()

## Hideout: the roll-up door lifts and Renzo noses the sedan out of the garage (low hero angle).
func _s_garage() -> void:
	var y := 0.35
	drive_car = Car.new()
	drive_car.model_name = "1950s-sedan"
	drive_car.paint = Color(0.08, 0.08, 0.09)
	drive_car.repaint = true
	world.add_child(drive_car)
	drive_car.global_transform = Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(14.5, y, 80.0))
	world.cars.append(drive_car)
	drive_path = [Vector3(10, y, 80.0), Vector3(40, y, 80.0), Vector3(60, y, 78.0)]
	drive_speed = 0.0
	world.player.global_position = Vector3(14.5, 1.0, 80.0)
	world.call("_enter_car", drive_car)
	drive_car.set_lights(true)
	door_from = 0.2
	door_to = 1.9
	at(1.5, func(): drive_speed = 7.0)
	key(0.0, Vector3(30.5, 0.45, 77.2), Vector3(21.8, 1.9, 80.0), 50.0)
	key(4.5, Vector3(29.5, 0.55, 76.6), Vector3(22.5, 1.3, 80.0), 52.0)

## Day into night over Via Lucella and Torre Bianca: lamps and windows come on (time-lapse).
func _s_timelapse() -> void:
	world.player.global_position = Vector3(-60, 0.2, -7.0)
	hours_per_s = 1.25
	key(0.0, Vector3(-30.0, 2.0, 0.5), Vector3(30.0, 7.0, 4.0), 54.0)
	key(4.5, Vector3(-28.0, 4.5, 0.5), Vector3(30.0, 9.0, 4.0), 54.0)

## Rain at dusk on Via del Porto: wet reflections under the diner neon and the Halo canopy.
func _s_rain2() -> void:
	world.player.global_position = Vector3(150.0, 0.2, -30.0)
	var y := 0.35
	var c := _car("two-tone-hardtop", Vector3(147.8, 0.05, -40.0), PI)
	c.health = 1.0e9
	c.start_engine()
	c.set_rider(true)
	c.set_lights(true)
	c.freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
	c.freeze = true
	kin.append([c, [Vector3(147.8, 0.05, -40.0), Vector3(147.8, 0.05, -120.0)], 6.5, 0.0, PI])
	key(0.0, Vector3(147.2, 0.5, -76.0), Vector3(152.0, 2.6, -50.0), 50.0)
	key(4.5, Vector3(147.6, 0.7, -72.5), Vector3(152.5, 2.6, -46.0), 50.0)

## '50s cars: a slow lateral dolly along a line of period cars in the golden hour.
func _s_cars() -> void:
	var models := ["tailfin-convertible", "luxury-coupe", "two-tone-hardtop", "1950s-roadster", "lead-sled"]
	var paints := [Color(0.62, 0.1, 0.1), Color(0.12, 0.3, 0.45), Color(0.9, 0.86, 0.72), Color(0.2, 0.42, 0.32), Color(0.08, 0.08, 0.09)]
	var y := 0.35
	world.player.global_position = Vector3(-60, 0.2, -7.0)
	_clear_lane(Vector3(-28, 0, -3.4), 30.0)
	for k in models.size():
		var c: Car = world.missions._car("", models[k], Vector3(-40.0 + k * 5.6, y, -3.4), PI * 0.5 + 0.35, paints[k])
	_quiet_lane(Vector3(-28, 0, 0), 60.0)
	key(0.0, Vector3(-44.0, 1.0, 1.6), Vector3(-37.0, 0.7, -3.4), 42.0)
	key(4.5, Vector3(-26.0, 1.2, 1.8), Vector3(-19.0, 0.7, -3.4), 42.0)

## Car close-up (2026-12-27 polish check): a parked '50s sedan, low three-quarter front, slow arc to the side
## so paint, chrome, whitewalls and wheel-in-arch fit read clearly.
func _s_carclose() -> void:
	var y := 0.35
	var model := String(A.get("car", "1950s-sedan"))
	world.player.global_position = Vector3(-60, 0.2, -7.0)
	_clear_lane(Vector3(-28, 0, -3.4), 14.0)
	_quiet_lane(Vector3(-28, 0, 0), 40.0)
	var c: Car = world.missions._car("", model, Vector3(-28.0, y, -3.4), PI * 0.5, Color(0.55, 0.08, 0.09))
	var at := Vector3(-28.0, 0.75, -3.4)
	key(0.0, Vector3(-23.6, 0.95, -0.6), at, 46.0)
	key(4.5, Vector3(-26.4, 0.9, 0.9), at + Vector3(-0.4, 0, 0), 44.0)
