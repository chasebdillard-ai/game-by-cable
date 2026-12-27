class_name Officer
extends CharacterBody3D
## A Porto Vero patrolman on foot (Rocketbox police avatar, MIT): runs at the player and makes the
## arrest when close.

var police: Police
var person: Person
var _g: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)
var _yaw := 0.0

func _ready() -> void:
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.3
	cap.height = 1.8
	cs.shape = cap
	cs.position.y = 0.9
	add_child(cs)
	floor_snap_length = 0.35
	person = Person.new()
	add_child(person)
	person.setup("Police_Male_03")

func sees(t: Vector3) -> bool:
	if global_position.distance_to(t) > 30.0:
		return false
	var q := PhysicsRayQueryParameters3D.create(global_position + Vector3(0, 1.6, 0), t + Vector3(0, 1.2, 0), 1, [get_rid()])
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	return hit.is_empty() or hit["collider"] is Player or hit["collider"] is Car

func _physics_process(dt: float) -> void:
	var w = police.world
	var t: Vector3 = w.player.global_position
	if police.level == 0:
		# walk back to the cruiser and disappear when nobody watches
		if global_position.distance_to(t) > 45.0:
			queue_free()
		person.locomote(0.0, _yaw, dt)
		return
	var to := t - global_position
	to.y = 0
	var sp := 0.0
	if to.length() > 1.1:
		sp = 4.6
		_yaw = lerp_angle(_yaw, atan2(to.x, to.z), clampf(dt * 8.0, 0, 1))
	var v := Vector3(sin(_yaw), 0, cos(_yaw)) * sp
	velocity.x = v.x
	velocity.z = v.z
	velocity.y = -0.5 if is_on_floor() else velocity.y - _g * dt
	move_and_slide()
	Player.step_up(self, dt)
	person.rotation.y = _yaw
	person.locomote(Vector3(velocity.x, 0, velocity.z).length(), _yaw, dt)
