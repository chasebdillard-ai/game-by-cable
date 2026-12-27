class_name Police
extends Node3D
## Wanted level and the Porto Vero police. Crimes seen by a witness (a patrolman, or a local who runs
## to report it) raise the wanted level (0-5 stars). Each star brings another patrol car that chases
## with its siren, following the street graph when it cannot see the player and driving straight at
## him when it can. Out of sight long enough, the heat cools one star at a time. Caught on foot (or
## boxed in a stopped car) next to an officer = busted: the night in the 9th Precinct and a fine.

signal wanted_changed(level: int, cooling: bool)
signal busted

const MAX_LEVEL := 5
const PRECINCT := Vector3(160.0, 0.2, -10.0)     # front steps of the 9th Precinct on Via del Porto

var world: Node
var level := 0
var heat := 0.0                 # seconds since a policeman last saw the player
var cars: Array = []
var officers: Array = []
var _busted_t := 0.0
var _spawn_cd := 0.0
var _seen := false
var _rng := RandomNumberGenerator.new()
var _last_crime := {}
var _last_seen := Vector3.ZERO

func setup(p_world: Node) -> void:
	world = p_world

func cool_time() -> float:
	return 7.0 + level * 3.0

func is_cooling() -> bool:
	return level > 0 and not _seen

## Report a crime at `pos`. `stars` is how serious it is; `witnessed` true skips the witness check.
func crime(kind: String, pos: Vector3, stars := 1, witnessed := false) -> void:
	if not witnessed and not _witness(pos):
		return
	var now := Time.get_ticks_msec() / 1000.0
	if now - float(_last_crime.get(kind, -99.0)) < 5.0:
		heat = 0.0
		return
	_last_crime[kind] = now
	var nl := mini(MAX_LEVEL, maxi(level + 1, stars))
	if kind == "assault_police" or kind == "shooting":
		nl = maxi(nl, 2)
	if nl != level:
		level = nl
		wanted_changed.emit(level, false)
	heat = 0.0
	_spawn_cd = 0.0
	world.call("danger", pos, 18.0)

func _witness(pos: Vector3) -> bool:
	for c in cars:
		if is_instance_valid(c) and (c as Node3D).global_position.distance_to(pos) < 60.0:
			return true
	for o in officers:
		if is_instance_valid(o) and (o as Node3D).global_position.distance_to(pos) < 40.0:
			return true
	var n := 0
	for p in world.peds:
		if is_instance_valid(p) and (p as Node3D).global_position.distance_to(pos) < 26.0:
			n += 1
	# each nearby local has a fair chance of running to a call box
	return n > 0 and _rng.randf() < 1.0 - pow(0.45, n)

func clear() -> void:
	level = 0
	heat = 0.0
	for c in cars:
		if is_instance_valid(c):
			(c as Car).siren_on = false
			(c as Car).ai_goal = null
	wanted_changed.emit(0, false)

func _physics_process(dt: float) -> void:
	var player: Player = world.player
	if player == null:
		return
	var target: Vector3 = player.vehicle.global_position if player.vehicle else player.global_position
	# hideout (G4): with the roll-up door down nobody sees Renzo; patrols search where he was last seen
	var hidden: bool = world.has_method("player_hidden") and world.call("player_hidden")
	if hidden:
		target = _last_seen
	else:
		_last_seen = target
	# keep enough cruisers on the road for the level
	var want := 0 if level == 0 else mini(level, 4)
	_spawn_cd -= dt
	if _alive_cars() < want and _spawn_cd <= 0.0:
		_spawn_car(target)
		_spawn_cd = 3.0
	# sight check + driving
	_seen = false
	for c in cars:
		if not is_instance_valid(c):
			continue
		var car: Car = c
		if level == 0:
			car.siren_on = false
			car.ai_goal = null
			if car.global_position.distance_to(target) > 90.0:
				_despawn(car)
			continue
		car.siren_on = true
		var sees := not hidden and _los(car.global_position + Vector3(0, 1.3, 0), target + Vector3(0, 1.0, 0)) and car.global_position.distance_to(target) < 80.0
		if sees:
			_seen = true
			car.ai_goal = target
		else:
			car.ai_goal = _route(car.global_position, target)
		car.ai_max_speed = 20.0 + level * 2.0
	for o in officers:
		if not hidden and is_instance_valid(o) and (o as Officer).sees(target):
			_seen = true
	# heat: out of sight long enough drops a star
	if level > 0:
		if _seen:
			heat = 0.0
		else:
			heat += dt * (1.6 if hidden else 1.0)
			if heat > cool_time():
				heat = 0.0
				level -= 1
				wanted_changed.emit(level, false)
				if level == 0:
					clear()
	# officers on foot: when a cruiser stops near the player on foot, a patrolman gets out
	if level > 0 and player.vehicle == null:
		for c in cars:
			if is_instance_valid(c) and (c as Car).linear_velocity.length() < 3.0 and (c as Node3D).global_position.distance_to(target) < 16.0 and officers.size() < 2:
				_spawn_officer((c as Node3D).global_position + (c as Node3D).global_transform.basis.x * 1.4)
	# busted
	var close := false
	for o in officers:
		if is_instance_valid(o) and (o as Node3D).global_position.distance_to(player.global_position) < 1.5 and player.vehicle == null:
			close = true
	if player.vehicle and level > 0 and player.vehicle.linear_velocity.length() < 1.0:
		for c in cars:
			if is_instance_valid(c) and (c as Node3D).global_position.distance_to(target) < 7.0:
				close = true
	_busted_t = _busted_t + dt if close and level > 0 and not hidden else 0.0
	if _busted_t > 2.0:
		_busted_t = 0.0
		busted.emit()
	officers = officers.filter(func(o): return is_instance_valid(o))

func _alive_cars() -> int:
	cars = cars.filter(func(c): return is_instance_valid(c) and (c as Car).health > 0.0)
	return cars.size()

func _los(a: Vector3, b: Vector3) -> bool:
	var space := get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(a, b, 1)
	var ex: Array = []
	for c in cars:
		if is_instance_valid(c):
			ex.append((c as CollisionObject3D).get_rid())
	if world.player:
		ex.append(world.player.get_rid())
		if world.player.vehicle:
			ex.append(world.player.vehicle.get_rid())
	q.exclude = ex
	var hit := space.intersect_ray(q)
	return hit.is_empty() or hit["collider"] is Car or hit["collider"] is TrafficCar or hit["collider"] is Pedestrian

## Next point toward the target along the street graph (corner to corner).
func _route(from: Vector3, to: Vector3) -> Vector3:
	var net: RoadNet = world.roadnet
	var a := net.nearest_node(from)
	var b := net.nearest_node(to)
	var path := net.path(a, b)
	var first: Vector3 = CityLayout.NODES[path[0]]
	if path.size() > 1 and from.distance_to(first) < 9.0:
		return CityLayout.NODES[path[1]]
	if a == b:
		return to
	return first

func _spawn_car(target: Vector3) -> void:
	# a corner of the grid out of sight, 60-160 m away, prefer behind the player
	var best := ""
	var bs := -INF
	for id in CityLayout.NODES:
		var p: Vector3 = CityLayout.NODES[id]
		var d := p.distance_to(target)
		if d < 55.0 or d > 170.0:
			continue
		var score := -absf(d - 90.0) + (30.0 if not _los(p + Vector3(0, 1.3, 0), target + Vector3(0, 1, 0)) else 0.0) + _rng.randf() * 10.0
		if score > bs:
			bs = score
			best = id
	if best == "":
		best = CityLayout.NODES.keys()[_rng.randi() % CityLayout.NODES.size()]
	var c := Car.new()
	c.model_name = "1950s-sedan"
	c.make_police()
	world.add_child(c)
	var p0: Vector3 = CityLayout.NODES[best]
	var dir := (target - p0)
	c.global_transform = Transform3D(Basis(Vector3.UP, atan2(dir.x, dir.z)), p0 + Vector3(0, 0.3, 0))
	c.start_engine()
	if world.hour < 6.5 or world.hour > 18.8:
		c.set_lights(true)
	cars.append(c)

func _despawn(c: Car) -> void:
	cars.erase(c)
	c.queue_free()

func _spawn_officer(p: Vector3) -> void:
	var o := Officer.new()
	o.police = self
	world.add_child(o)
	o.global_position = Vector3(p.x, 0.2, p.z)
	officers.append(o)

func all_cars() -> Array:
	return cars.filter(func(c): return is_instance_valid(c))
