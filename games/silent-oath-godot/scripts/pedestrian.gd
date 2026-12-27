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
	target = a.lerp(b, randf()) + Vector3(0, 0, randf_range(-0.6, 0.6))

func _physics_process(dt: float) -> void:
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
		_yaw = lerp_angle(_yaw, yaw_t, clampf(dt * 5.0, 0, 1))
	var step := Vector3(sin(_yaw), 0, cos(_yaw)) * _vel * dt
	global_position += step
	person.rotation.y = _yaw
	person.locomote(_vel, _yaw, dt)
