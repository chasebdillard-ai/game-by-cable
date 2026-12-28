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
## V1: closer, lower over-the-shoulder camera so Renzo reads at a real person's size on screen
const CAM_DIST := 2.6
var vehicle: Node = null
var input_locked := false
var touch_move := Vector2.ZERO
var touch_look := Vector2.ZERO
var touch_run := false
var _cam_pos := Vector3.ZERO
var _cam_vel := Vector3.ZERO
var _facing := 0.0
var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)

signal died
var health := 100.0
var dead := false
var ammo := {"fists": 0}          # weapon -> rounds carried (fists always available)
var weapon := "fists"
var aiming := false
var push := Vector3.ZERO        # external shove (ledge wind gusts), decays by itself
var walk_only := false         # no running (ledges, rooftop planks)
var _fire_cd := 0.0
var _guard_t := 0.0             # seconds the boxing guard stays up after a punch
var _ready_t := 0.0             # seconds the gun stays at low ready after a shot
var _hurt_t := 10.0
var _gun: Node3D

func give_weapon(w: String, rounds: int) -> void:
	ammo[w] = int(ammo.get(w, 0)) + rounds
	weapon = w
	_refresh_gun()

func _refresh_gun() -> void:
	if _gun:
		_gun.queue_free()
		_gun = null
	if weapon != "fists":
		_gun = Combat.gun_mesh(weapon)
		add_child(_gun)
		person.hold(_gun, Combat.grip(weapon))

var no_damage := false          # trailer shots: shots fired at Renzo land nowhere (no red hurt flash)

func hurt(dmg: float, from: Vector3) -> void:
	if dead or input_locked or no_damage:
		return
	if vehicle:
		dmg *= 0.4                    # the car body stops most of it
	health -= dmg
	_hurt_t = 0.0
	var ui = get_parent().get("ui")
	if ui:
		ui.hurt_flash()
	if vehicle == null and health > dmg:
		person.hit_react(randf() < 0.3)
	if health <= 0.0:
		health = 0.0
		dead = true
		died.emit()

func revive() -> void:
	dead = false
	health = 100.0
	person.down = false
	person.model.rotation = Vector3.ZERO
	person.model.position = Vector3.ZERO

func _cycle_weapon(step: int) -> void:
	var owned: Array = []
	for w in ["fists", "revolver", "engraved38", "shotgun", "tommy"]:
		if w == "fists" or int(ammo.get(w, 0)) > 0:
			owned.append(w)
	var i := owned.find(weapon)
	weapon = owned[(i + step + owned.size()) % owned.size()]
	_refresh_gun()

func _combat(dt: float) -> void:
	_fire_cd -= dt
	_hurt_t += dt
	if _hurt_t > 5.0 and health < 100.0:
		health = minf(100.0, health + 7.0 * dt)
	if Input.is_action_just_pressed("weapon_next"):
		_cycle_weapon(1)
	elif Input.is_action_just_pressed("weapon_prev"):
		_cycle_weapon(-1)
	aiming = Input.is_action_pressed("aim") and weapon != "fists" and not input_locked
	var fwd := Vector3(sin(_facing), 0, cos(_facing))
	var cam_fwd := -cam.global_basis.z
	if aiming:
		_facing = lerp_angle(_facing, atan2(cam_fwd.x, cam_fwd.z), clampf(dt * 14.0, 0, 1))
		fwd = Vector3(sin(_facing), 0, cos(_facing))
	var w: Dictionary = Combat.WEAPONS[weapon]
	var want_fire := Input.is_action_pressed("fire") if weapon == "tommy" else Input.is_action_just_pressed("fire")
	if want_fire and _fire_cd <= 0.0 and not input_locked:
		_fire_cd = float(w["rate"])
		if weapon == "fists":
			person.punch()
			_guard_t = 3.0
			Combat.punch(get_parent(), self, fwd, float(w["dmg"]))
		elif int(ammo.get(weapon, 0)) > 0:
			ammo[weapon] = int(ammo[weapon]) - 1
			var origin := cam.global_position
			var space := get_world_3d().direct_space_state
			var q := PhysicsRayQueryParameters3D.create(origin, origin + cam_fwd * 150.0, 0xFFFFFFFF, [get_rid()])
			var hit := space.intersect_ray(q)
			var aim_pt: Vector3 = hit["position"] if hit else origin + cam_fwd * 150.0
			var muzzle := global_position + Vector3(0, 1.42, 0) + fwd * 0.55
			Combat.fire(get_parent(), self, weapon, muzzle, (aim_pt - muzzle).normalized(), 0.0 if aiming else 0.05)
			if weapon != "tommy":
				person.fire_kick()
			_ready_t = 4.0
			get_parent().call("player_fired", muzzle)
			if int(ammo[weapon]) <= 0:
				_cycle_weapon(-1)
		else:
			_cycle_weapon(-1)
	# upper-body pose (retargeted UAL clips): two-hand aim with pitch, low ready after firing, boxing guard
	_guard_t -= dt
	_ready_t -= dt
	if vehicle != null:
		person.upper = ""
	elif weapon == "fists":
		person.upper = "guard" if _guard_t > 0.0 else ""
	elif aiming:
		person.upper = "aim"
		person.aim_pitch = clampf(asin(clampf(cam_fwd.y, -1.0, 1.0)) / 1.3, -1.0, 1.0)
	else:
		person.upper = "pistol" if _ready_t > 0.0 else ""
	if person.rig:
		person.rig.arm_weight = 0.0
	if _gun:
		_gun.visible = vehicle == null
		# placed in the palm by Person after the arm IK (skeleton_updated)
		person.held_dir = cam_fwd if aiming else (fwd + Vector3(0, -0.8, 0)).normalized()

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
	arm.spring_length = CAM_DIST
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
	return 1.48 if not first_person else 1.66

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
	if (Input.is_action_pressed("sprint") or touch_run) and not aiming and not walk_only:
		target = RUN
	var want := dir * target * clampf(stick.length() * 1.15, 0.0, 1.0)
	var hv := Vector3(velocity.x, 0, velocity.z)
	hv = hv.move_toward(want, ACCEL * dt)
	velocity.x = hv.x + push.x
	velocity.z = hv.z + push.z
	push = push.move_toward(Vector3.ZERO, 2.5 * dt)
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
	if dead:
		return
	_combat(dt)
	person.locomote(sp, _facing, dt)

func _process(dt: float) -> void:
	if vehicle != null:
		return
	cam.h_offset = 0.0
	cam.v_offset = 0.0
	if aiming:
		update_camera(global_position + Vector3(0, cam_target_height(), 0), dt, 1.7, 0.62)
		cam.fov = lerpf(cam.fov, Settings.fov - 16.0, clampf(dt * 10.0, 0, 1))
	else:
		update_camera(global_position + Vector3(0, cam_target_height(), 0), dt, CAM_DIST)
		cam.fov = lerpf(cam.fov, Settings.fov, clampf(dt * 10.0, 0, 1))

## Shared by the car: critically damped follow of `focus`, orbit by yaw/pitch.
func update_camera(focus: Vector3, dt: float, length: float, shoulder := 0.45) -> void:
	var k := 14.0
	# Integrate in sub-steps of at most 1/60 s: the follow is the same at 60 fps, and it stays stable when a
	# frame takes much longer (low-end phones, a hitch, software-rendered captures). Before, one long frame
	# (dt > ~0.15 s) threw the camera far past the car, so the driving camera ended up beside or ahead of
	# it looking at the shopfronts.
	if dt > 1.0 or (focus - _cam_pos).length() > 6.0:
		_cam_pos = focus
		_cam_vel = Vector3.ZERO
	else:
		var left := dt
		while left > 0.0:
			var h := minf(left, 1.0 / 60.0)
			left -= h
			var diff := focus - _cam_pos
			_cam_vel = _cam_vel.lerp(diff * k, clampf(h * 10.0, 0, 1))
			_cam_pos += _cam_vel * h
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
	arm.spring_length = CAM_DIST
	update_camera(_cam_pos, 0.016, CAM_DIST)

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
