class_name Player
extends CharacterBody3D
## Renzo Valli on foot: third-person (default) or first-person camera, keyboard/mouse, gamepad or touch.
## The camera rig is top-level and follows with critical damping so it never jitters; a SpringArm keeps
## it out of walls. Driving hands the same rig to the car.

const WALK := 1.45
const RUN := 3.7
const SPRINT := 5.6
const ACCEL := 9.0
const TURN := 10.0

var person: Person
var rig: Node3D
var arm: SpringArm3D
var cam: Camera3D
var yaw := 0.0
var pitch := -0.12
var first_person := false
var vehicle: Node = null
var input_locked := false
var touch_move := Vector2.ZERO
var touch_look := Vector2.ZERO
var touch_run := false
var _cam_pos := Vector3.ZERO
var _cam_vel := Vector3.ZERO
var _facing := 0.0
var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)

func _ready() -> void:
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.3
	cap.height = 1.8
	cs.shape = cap
	cs.position.y = 0.9
	add_child(cs)
	floor_snap_length = 0.35
	floor_max_angle = deg_to_rad(50)
	safe_margin = 0.02
	person = Person.new()
	person.name = "Renzo"
	add_child(person)
	person.setup("Business_Male_01")
	person.add_hat(Color(0.11, 0.095, 0.085))
	for mi in person.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).layers = 2
	# camera rig
	rig = Node3D.new()
	rig.name = "CameraRig"
	rig.top_level = true
	add_child(rig)
	arm = SpringArm3D.new()
	arm.spring_length = 3.4
	arm.margin = 0.15
	arm.collision_mask = 1
	var sph := SphereShape3D.new()
	sph.radius = 0.2
	arm.shape = sph
	arm.add_excluded_object(get_rid())
	rig.add_child(arm)
	cam = Camera3D.new()
	cam.name = "PlayerCamera"
	cam.current = true
	cam.near = 0.05
	cam.far = 900.0
	arm.add_child(cam)
	_apply_fov()
	Settings.changed.connect(_apply_fov)
	_cam_pos = global_position + Vector3(0, 1.6, 0)
	yaw = rotation.y + PI
	_facing = rotation.y
	rotation.y = 0.0
	person.rotation.y = _facing

func _apply_fov() -> void:
	cam.fov = Settings.fov

func _unhandled_input(e: InputEvent) -> void:
	if input_locked:
		return
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var m: InputEventMouseMotion = e
		yaw -= m.relative.x * Settings.mouse_sens * 0.01
		pitch -= m.relative.y * Settings.mouse_sens * 0.01 * (-1.0 if Settings.invert_y else 1.0)
	if e.is_action_pressed("camera_toggle"):
		first_person = not first_person

func cam_target_height() -> float:
	return 1.62 if not first_person else 1.66

func _physics_process(dt: float) -> void:
	if vehicle != null:
		return
	var stick := Input.get_vector("move_left", "move_right", "move_forward", "move_back") + touch_move
	if input_locked:
		stick = Vector2.ZERO
	stick = stick.limit_length(1.0)
	var look := Input.get_vector("look_left", "look_right", "look_up", "look_down") + touch_look
	yaw -= look.x * 2.6 * dt
	pitch -= look.y * 1.8 * dt * (-1.0 if Settings.invert_y else 1.0)
	pitch = clampf(pitch, -1.2, 0.75)
	var basis_y := Basis(Vector3.UP, yaw)
	var dir := basis_y * Vector3(stick.x, 0, stick.y)
	var target := WALK
	if Input.is_action_pressed("sprint") or touch_run:
		target = RUN
	var want := dir * target * clampf(stick.length() * 1.15, 0.0, 1.0)
	var hv := Vector3(velocity.x, 0, velocity.z)
	hv = hv.move_toward(want, ACCEL * dt)
	velocity.x = hv.x
	velocity.z = hv.z
	if not is_on_floor():
		velocity.y -= _gravity * dt
	else:
		velocity.y = -0.5
	move_and_slide()
	Player.step_up(self, dt)
	var sp := Vector3(velocity.x, 0, velocity.z).length()
	if sp > 0.15:
		var face := atan2(velocity.x, velocity.z)
		_facing = lerp_angle(_facing, face, clampf(TURN * dt, 0, 1))
	person.rotation.y = _facing
	person.visible = true
	person.locomote(sp, _facing, dt)

func _process(dt: float) -> void:
	if vehicle != null:
		return
	update_camera(global_position + Vector3(0, cam_target_height(), 0), dt, 3.4)

## Shared by the car: critically damped follow of `focus`, orbit by yaw/pitch.
func update_camera(focus: Vector3, dt: float, length: float, shoulder := 0.45) -> void:
	var k := 14.0
	var diff := focus - _cam_pos
	_cam_vel = _cam_vel.lerp(diff * k, clampf(dt * 10.0, 0, 1))
	_cam_pos += _cam_vel * dt
	if diff.length() > 6.0:
		_cam_pos = focus
	rig.global_position = _cam_pos
	rig.rotation = Vector3(pitch, yaw, 0)
	if first_person and vehicle == null:
		arm.spring_length = 0.0
		arm.position = Vector3.ZERO
		cam.cull_mask = 0xFFFFF & ~2
		rig.global_position = global_position + Vector3(0, 1.66, 0) + Basis(Vector3.UP, _facing) * Vector3(0, 0, 0.12)
	else:
		arm.spring_length = lerpf(arm.spring_length, length, clampf(dt * 4.0, 0, 1))
		arm.position = Vector3(shoulder, 0, 0)
		cam.cull_mask = 0xFFFFF

func set_view(p_yaw: float, p_pitch: float) -> void:
	yaw = p_yaw
	pitch = p_pitch

func snap_camera() -> void:
	_cam_pos = global_position + Vector3(0, cam_target_height(), 0)
	_cam_vel = Vector3.ZERO
	arm.spring_length = 3.4
	update_camera(_cam_pos, 0.016, 3.4)

func facing() -> float:
	return _facing

func set_facing(a: float) -> void:
	_facing = a
	person.rotation.y = a

## Climb curbs and steps up to 32 cm without ramps: if the capsule is blocked by a low edge and there is
## floor on top of it, lift the body onto it. The visible body eases up after it (no pop), and BodyRig
## plants the feet on both levels while one foot is still below.
static func step_up(b: CharacterBody3D, dt: float, max_h := 0.32) -> float:
	var hv := Vector3(b.velocity.x, 0, b.velocity.z)
	var vis: Node3D = b.get("person")
	var ly: float = b.get_meta("ly", b.global_position.y)
	var dy := b.global_position.y - ly
	b.set_meta("ly", b.global_position.y)
	if vis:
		if b.is_on_floor() and dy < -0.04 and dy > -0.4:
			vis.position.y -= dy          # stepping down a curb: ease the body down too
		vis.position.y = move_toward(vis.position.y, 0.0, dt * 1.6)
	if hv.length() < 0.25 or not b.is_on_floor():
		return 0.0
	var motion := hv.normalized() * maxf(hv.length() * dt, 0.1)
	var xf := b.global_transform.translated(Vector3(0, 0.03, 0))
	var col := KinematicCollision3D.new()
	if not b.test_move(xf, motion, col):
		return 0.0
	if absf(col.get_normal().y) > 0.55:
		return 0.0
	var up := Vector3(0, max_h, 0)
	if b.test_move(xf, up):
		return 0.0
	var raised := xf.translated(up)
	if b.test_move(raised, motion):
		return 0.0
	var fwd := raised.translated(motion)
	var col2 := KinematicCollision3D.new()
	if b.test_move(fwd, Vector3(0, -max_h - 0.1, 0), col2):
		if col2.get_normal().y < 0.7:
			return 0.0
		var land_y := fwd.origin.y + col2.get_travel().y
		var h := land_y - b.global_position.y
		if h > 0.04 and h <= max_h:
			b.global_position = Vector3(b.global_position.x + motion.x * 0.5, land_y + 0.005, b.global_position.z + motion.z * 0.5)
			if vis:
				vis.position.y -= h
			b.set_meta("ly", b.global_position.y)
			return h
	return 0.0
