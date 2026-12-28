class_name Pedestrian
extends AnimatableBody3D
## A Little Calabria local strolling a sidewalk lane: walks to random points, pauses to look around,
## gives way to Renzo. Kinematic (AnimatableBody3D) so the player bumps into them.

var person: Person
var lane: Array = []          # [a, b]
var speed := 1.3
var target := Vector3.ZERO
var wait := 0.0
var player: Node3D
var _yaw := 0.0
var _vel := 0.0
var flee_t := 0.0
var _flee_from := Vector3.ZERO

## Danger nearby (gunfire, a crash, a fight, a car on the sidewalk): run away along the sidewalk.
func scare(from: Vector3) -> void:
	if person.down:
		return
	var first := flee_t <= 0.0
	flee_t = randf_range(6.0, 10.0)
	_flee_from = from
	var a: Vector3 = lane[0]
	var b: Vector3 = lane[1]
	target = a if a.distance_to(from) > b.distance_to(from) else b
	wait = 0.0
	if first and randf() < 0.3:
		person.mood = "Angry" if person.has_clip("Angry") else "Idle"

func hit_by(from_dir: Vector3, strength: float) -> void:
	person.knock_down(from_dir, clampf(3.0 + strength * 0.3, 3.0, 9.0))
	flee_t = 0.0

func setup(avatar: String, p_lane: Array, start_t: float, p_player: Node3D) -> void:
	lane = p_lane
	player = p_player
	sync_to_physics = false
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.28
	cap.height = 1.75
	cs.shape = cap
	cs.position.y = 0.88
	add_child(cs)
	person = Person.new()
	person.use_rig = false
	add_child(person)
	person.setup(avatar)
	# 1954: most men wear a hat in town
	if person.sex == "m" and randf() < 0.75:
		person.add_hat([Color(0.16, 0.14, 0.12), Color(0.32, 0.27, 0.22), Color(0.22, 0.24, 0.26), Color(0.45, 0.4, 0.33)][randi() % 4])
	speed = randf_range(1.15, 1.5)
	position = (lane[0] as Vector3).lerp(lane[1], start_t)
	_pick()

func _pick() -> void:
	var a: Vector3 = lane[0]
	var b: Vector3 = lane[1]
	var side := (b - a).cross(Vector3.UP).normalized()
	# a free spot on the lane (not inside a market stall, kiosk or wall)
	for k in 8:
		target = a.lerp(b, randf()) + side * randf_range(-0.6, 0.6)
		if is_inside_tree() and not _blocked_at(target):
			return

## Static geometry (walls, stalls, kiosks, parked cars) at chest height around p.
func _blocked_at(p: Vector3, r := 0.3) -> bool:
	var q := PhysicsShapeQueryParameters3D.new()
	var sh := SphereShape3D.new()
	sh.radius = r
	q.shape = sh
	q.transform = Transform3D(Basis.IDENTITY, Vector3(p.x, global_position.y + 1.0, p.z))
	q.collision_mask = 1
	q.exclude = [get_rid()]
	for h in get_world_3d().direct_space_state.intersect_shape(q, 6):
		var c: Object = h["collider"]
		if _solid(c):
			return true
	return false

static func _solid(c: Object) -> bool:
	return (c is StaticBody3D and not (c is AnimatableBody3D)) or c is VehicleBody3D

## Is the way ahead (heading yaw, `dist` metres) clear at knee and chest height?
func _clear(yaw: float, dist: float) -> bool:
	var space := get_world_3d().direct_space_state
	var dir := Vector3(sin(yaw), 0, cos(yaw))
	for h in [0.45, 1.1]:
		var from := global_position + Vector3(0, h, 0)
		var q := PhysicsRayQueryParameters3D.create(from, from + dir * dist, 1, [get_rid()])
		var hit := space.intersect_ray(q)
		if hit and _solid(hit["collider"]):
			return false
	return true

var _spawn_checked := false
func _ready() -> void:
	_fix_lane.call_deferred()

func _fix_lane() -> void:
	if _spawn_checked or not is_inside_tree():
		return
	_spawn_checked = true
	# the city's collision reaches the physics server on the next physics steps; query after them
	await get_tree().physics_frame
	await get_tree().physics_frame
	if not is_inside_tree():
		return
	# keep only the longest stretch of the lane that is clear of buildings/stalls (some lanes were laid
	# before landmarks replaced row houses and ran straight through them); a lane with no clear stretch
	# hands this local to another sidewalk
	var cands: Array = [lane]
	var w := get_parent()
	if w and w.get("street") and w.street.get("walk_lanes"):
		var more: Array = (w.street.walk_lanes as Array).duplicate()
		more.shuffle()
		cands.append_array(more)
	for cl in cands:
		var fr := _free_run(cl[0], cl[1])
		if fr.is_empty():
			continue
		lane = fr
		if cl != cands[0] or _blocked_at(global_position, 0.25) or Geometry3D.get_closest_point_to_segment(global_position, lane[0], lane[1]).distance_to(global_position) > 1.0:
			var p: Vector3 = (lane[0] as Vector3).lerp(lane[1], randf())
			global_position = Vector3(p.x, (lane[0] as Vector3).y, p.z)
		_pick()
		return
	visible = false
	process_mode = Node.PROCESS_MODE_DISABLED
	collision_layer = 0

func _free_run(a: Vector3, b: Vector3) -> Array:
	var n := maxi(8, int(a.distance_to(b) / 0.5))
	var best := [-1, -1]
	var run := -1
	for k in n + 1:
		var free := not _blocked_at(a.lerp(b, float(k) / n), 0.32)
		if free and run < 0:
			run = k
		if run >= 0 and (not free or k == n):
			var end := k if free else k - 1
			if end - run > best[1] - best[0]:
				best = [run, end]
			run = -1
	if best[0] < 0 or best[1] - best[0] < 4:
		return []
	return [a.lerp(b, float(best[0]) / n), a.lerp(b, float(best[1]) / n)]

func _physics_process(dt: float) -> void:
	if not _spawn_checked:
		_fix_lane()
		return
	if person.down:
		_vel = 0.0
		return
	var to := target - global_position
	to.y = 0
	var want := 0.0
	if wait > 0.0:
		wait -= dt
	elif to.length() < 0.4:
		wait = randf_range(1.5, 6.0) if randf() < 0.5 else 0.0
		if wait > 0.0 and randf() < 0.5:
			person.mood = "Look" if person.has_clip("Look") else "Idle"
		else:
			person.mood = "Idle"
		_pick()
	elif flee_t > 0.0:
		flee_t -= dt
		want = 4.3
	else:
		want = speed
		# give way: slow down if Renzo is right ahead
		if player:
			var pp := player.global_position - global_position
			pp.y = 0
			if pp.length() < 1.6 and pp.normalized().dot(to.normalized()) > 0.5:
				want = 0.0
	if flee_t > 0.0 and to.length() < 0.6:
		var a: Vector3 = lane[0]
		var b: Vector3 = lane[1]
		target = b if target.distance_to(a) < 1.0 else a
	_vel = move_toward(_vel, want, dt * (5.0 if flee_t > 0.0 else 2.5))
	if to.length() > 0.05:
		var yaw_t := atan2(to.x, to.z)
		# walk around stalls, kiosks, parked cars and corners instead of through them
		if _vel > 0.05 and not _clear(yaw_t, 0.55 + _vel * 0.3):
			var found := false
			for off in [0.5, -0.5, 1.0, -1.0, 1.5, -1.5]:
				if _clear(yaw_t + off, 0.7):
					yaw_t += off
					found = true
					break
			if not found:
				_vel = 0.0
				wait = 0.6
				_pick()
		_yaw = lerp_angle(_yaw, yaw_t, clampf(dt * 5.0, 0, 1))
	var step := Vector3(sin(_yaw), 0, cos(_yaw)) * _vel * dt
	if _vel > 0.05 and not _clear(_yaw, 0.32):
		step = Vector3.ZERO
		_vel = 0.0
		_pick()
	global_position += step
	person.rotation.y = _yaw
	person.locomote(_vel, _yaw, dt)
