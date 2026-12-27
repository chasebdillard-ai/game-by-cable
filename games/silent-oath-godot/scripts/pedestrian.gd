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
	add_child(person)
	person.setup(avatar)
	speed = randf_range(1.15, 1.5)
	position = (lane[0] as Vector3).lerp(lane[1], start_t)
	_pick()

func _pick() -> void:
	var a: Vector3 = lane[0]
	var b: Vector3 = lane[1]
	target = a.lerp(b, randf()) + Vector3(0, 0, randf_range(-0.6, 0.6))

func _physics_process(dt: float) -> void:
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
	else:
		want = speed
		# give way: slow down if Renzo is right ahead
		if player:
			var pp := player.global_position - global_position
			pp.y = 0
			if pp.length() < 1.6 and pp.normalized().dot(to.normalized()) > 0.5:
				want = 0.0
	_vel = move_toward(_vel, want, dt * 2.5)
	if to.length() > 0.05:
		var yaw_t := atan2(to.x, to.z)
		_yaw = lerp_angle(_yaw, yaw_t, clampf(dt * 5.0, 0, 1))
	var step := Vector3(sin(_yaw), 0, cos(_yaw)) * _vel * dt
	global_position += step
	person.rotation.y = _yaw
	person.locomote(_vel, _yaw, dt)
