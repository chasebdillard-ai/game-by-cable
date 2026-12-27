class_name StoryNPC
extends CharacterBody3D
## Named characters and hostiles for missions: a Rocketbox Person with health, a weapon and simple
## behaviours. Modes: idle, goto (walk/run to `goal`), path (walk a list of points), follow (stay near
## `target`), fight (engage `target`), flee, down (knocked out), dead, hidden (riding in a car).

signal died(npc: StoryNPC)
signal knocked_out(npc: StoryNPC)

var world: Node
var person: Person
var display_name := ""
var hostile := false
var health := 100.0
var max_health := 100.0
var weapon := "fists"
var mode := "idle"
var goal := Vector3.ZERO
var path: Array = []
var run := false
var target: Node3D
var invulnerable := false
var accuracy := 0.55
var melee_dmg := 9.0
var ko_only := false            # boxing: never dies, goes down instead
var face_yaw := 0.0
var _yaw := 0.0
var _cd := 1.2
var _g: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)
var _gun: Node3D
var _strafe := 1.0
var _strafe_t := 0.0
var _ko_t := 0.0

func setup(p_world: Node, avatar: String, p_name: String, hat := "") -> void:
	world = p_world
	display_name = p_name
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.3
	cap.height = 1.8
	cs.shape = cap
	cs.position.y = 0.9
	add_child(cs)
	floor_snap_length = 0.35
	collision_layer = 1
	collision_mask = 1
	person = Person.new()
	add_child(person)
	person.setup(avatar)
	if hat == "fedora":
		person.add_hat(Color(0.2, 0.18, 0.16))
	elif hat == "flatcap":
		person.add_cap(Color(0.3, 0.26, 0.2))

func arm(kind: String) -> void:
	weapon = kind
	if _gun:
		_gun.queue_free()
		_gun = null
	if kind != "fists":
		_gun = Combat.gun_mesh(kind)
		add_child(_gun)

func place(p: Vector3, yaw: float) -> void:
	global_position = p
	_yaw = yaw
	face_yaw = yaw
	person.rotation.y = yaw

func hurt(dmg: float, from: Vector3, by: Object = null) -> void:
	if invulnerable or mode in ["dead", "hidden"]:
		return
	if mode == "down" and ko_only:
		return
	health -= dmg
	if by and by is Player and not hostile:
		world.call("npc_attacked", self)
	if health <= 0.0:
		if ko_only:
			mode = "down"
			_ko_t = 6.0
			person.knock_down(global_position - from, 6.0)
			knocked_out.emit(self)
			return
		_die(from)
	elif dmg > 20.0 and randf() < 0.3:
		person.knock_down(global_position - from, 1.6)

func _die(from: Vector3) -> void:
	mode = "dead"
	health = 0.0
	person.knock_down(global_position - from, 1.0e6)
	collision_layer = 0
	collision_mask = 1
	if _gun:
		_gun.visible = false
	died.emit(self)

func alive() -> bool:
	return mode != "dead"

func hide_in_car() -> void:
	mode = "hidden"
	visible = false
	collision_layer = 0
	collision_mask = 0

func show_at(p: Vector3, yaw: float) -> void:
	visible = true
	collision_layer = 1
	collision_mask = 1
	mode = "idle"
	place(p, yaw)

func _physics_process(dt: float) -> void:
	if mode in ["dead", "hidden"]:
		if mode == "dead":
			person.locomote(0.0, _yaw, dt)
		return
	if mode == "down":
		_ko_t -= dt
		if _ko_t <= 0.0 and not person.down:
			mode = "fight" if hostile else "idle"
			health = max_health * 0.6
		return
	var want := Vector3.ZERO
	var spd := 4.0 if run else 1.4
	match mode:
		"goto":
			var to := goal - global_position
			to.y = 0
			if to.length() > 0.35:
				want = to.normalized() * spd
			else:
				mode = "idle"
		"path":
			if path.is_empty():
				mode = "idle"
			else:
				var to: Vector3 = (path[0] as Vector3) - global_position
				to.y = 0
				if to.length() < 0.6:
					path.pop_front()
				else:
					want = to.normalized() * spd
		"follow":
			if target:
				var to := target.global_position - global_position
				to.y = 0
				if to.length() > 2.4:
					want = to.normalized() * (4.0 if to.length() > 6.0 else 1.5)
		"flee":
			if target:
				var away := global_position - target.global_position
				away.y = 0
				want = away.normalized() * 4.2
		"fight":
			want = _fight(dt)
	velocity.x = move_toward(velocity.x, want.x, dt * 12.0)
	velocity.z = move_toward(velocity.z, want.z, dt * 12.0)
	velocity.y = -0.5 if is_on_floor() else velocity.y - _g * dt
	move_and_slide()
	Player.step_up(self, dt)
	var hv := Vector3(velocity.x, 0, velocity.z)
	if mode == "fight" and target:
		var tt := target.global_position - global_position
		_yaw = lerp_angle(_yaw, atan2(tt.x, tt.z), clampf(dt * 8.0, 0, 1))
	elif hv.length() > 0.2:
		_yaw = lerp_angle(_yaw, atan2(hv.x, hv.z), clampf(dt * 8.0, 0, 1))
	elif mode == "idle":
		_yaw = lerp_angle(_yaw, face_yaw, clampf(dt * 3.0, 0, 1))
	person.rotation.y = _yaw
	person.locomote(hv.length(), _yaw, dt)
	_update_gun()

func _fight(dt: float) -> Vector3:
	if target == null or not is_instance_valid(target):
		return Vector3.ZERO
	var tpos := target.global_position
	if target is Player and (target as Player).vehicle:
		tpos = (target as Player).vehicle.global_position
	var to := tpos - global_position
	to.y = 0
	var d := to.length()
	_cd -= dt
	_strafe_t -= dt
	if _strafe_t <= 0.0:
		_strafe_t = randf_range(1.2, 3.0)
		_strafe = -_strafe if randf() < 0.6 else _strafe
	if weapon == "fists":
		if d > 1.25:
			return to.normalized() * (4.2 if d > 4.0 else 2.0)
		if _cd <= 0.0:
			_cd = randf_range(0.9, 1.4)
			if person.rig:
				person.rig.arm_target = target.global_position + Vector3(0, 1.45, 0)
			_punch_anim()
			Combat.punch(world, self, to.normalized(), melee_dmg)
		return Vector3.ZERO
	# armed: hold a fighting distance, strafe, shoot when the line is clear
	var mv := Vector3.ZERO
	var pref := 9.0 if weapon != "shotgun" else 6.0
	if d > pref + 4.0:
		mv = to.normalized() * 3.6
	elif d < pref - 3.0:
		mv = -to.normalized() * 2.0
	mv += Vector3(-to.z, 0, to.x).normalized() * _strafe * 1.3
	if _cd <= 0.0 and d < float(Combat.WEAPONS[weapon]["range"]) * 0.9:
		_cd = float(Combat.WEAPONS[weapon]["rate"]) * (2.6 if weapon != "tommy" else 1.0) + randf_range(0.2, 0.9)
		var muzzle := global_position + Vector3(0, 1.45, 0) + to.normalized() * 0.5
		var aim := tpos + Vector3(0, 1.1, 0)
		var moving := target is Player and Vector3((target as Player).velocity.x, 0, (target as Player).velocity.z).length() > 2.0
		var miss := (1.0 - accuracy) * (0.08 if not moving else 0.14)
		Combat.fire(world, self, weapon, muzzle, (aim - muzzle).normalized(), miss)
	return mv

func _punch_anim() -> void:
	if person.rig:
		var tw := create_tween()
		tw.tween_property(person.rig, "arm_weight", 1.0, 0.08)
		tw.tween_property(person.rig, "arm_weight", 0.0, 0.25)

func _update_gun() -> void:
	if _gun == null:
		return
	var armed_pose := mode == "fight"
	if person.rig:
		person.rig.arm_weight = move_toward(person.rig.arm_weight, 1.0 if armed_pose else 0.0, 0.1)
		if armed_pose and target:
			person.rig.arm_target = target.global_position + Vector3(0, 1.3, 0)
	var sk := person.skel
	var hb := sk.find_bone("Bip01_R_Hand")
	var hp := (sk.global_transform * sk.get_bone_global_pose(hb)).origin
	var dir := Vector3(sin(_yaw), 0, cos(_yaw))
	if armed_pose and target:
		dir = (target.global_position + Vector3(0, 1.2, 0) - hp).normalized()
	_gun.global_transform = Transform3D(Basis.looking_at(-dir, Vector3.UP), hp)
