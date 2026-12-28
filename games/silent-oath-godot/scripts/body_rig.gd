class_name BodyRig
extends SkeletonModifier3D
## Runs after the animation on a Rocketbox skeleton and drives two TwoBoneIK3D modifiers placed after it:
##  - feet: each foot is ray-cast to the ground under it; the pelvis drops to the lower foot and both
##    legs are solved onto the real ground (curbs, steps, uneven setts) — planted feet, no floating;
##  - right arm: aims a pistol / throws a punch at `arm_target` when `arm_weight` > 0.
## All targets are Marker3D nodes so the stock IK solvers do the bone maths.

var person: Node3D
var legs: TwoBoneIK3D
var arm: TwoBoneIK3D
var foot_t: Array = []        # Marker3D L, R
var knee_p: Array = []        # pole markers L, R
var hand_t: Marker3D
var elbow_p: Marker3D
var feet_enabled := true
var arm_target := Vector3.ZERO   # world point the right hand reaches for
var arm_weight := 0.0
var _pelvis := -1
var _foot := [-1, -1]
var _calf := [-1, -1]
var _shoulder := -1
var _drop := 0.0
var _head := -1
var _head_f := Vector3.ZERO     # head bone's face-forward axis in its own space (from the rest pose)
var _head_w := 0.0
static var level_heads := true   # tools/pose_preview.gd --levelhead 0 shows the raw clip
var _off := [0.0, 0.0]

static func attach(p: Node3D, sk: Skeleton3D) -> BodyRig:
	var r := BodyRig.new()
	r.person = p
	r.name = "BodyRig"
	sk.add_child(r)
	r._setup(sk)
	return r

func _setup(sk: Skeleton3D) -> void:
	_pelvis = sk.find_bone("Bip01_Pelvis")
	_foot = [sk.find_bone("Bip01_L_Foot"), sk.find_bone("Bip01_R_Foot")]
	_calf = [sk.find_bone("Bip01_L_Calf"), sk.find_bone("Bip01_R_Calf")]
	_shoulder = sk.find_bone("Bip01_R_UpperArm")
	_head = sk.find_bone("Bip01_Head")
	for i in 2:
		var m := Marker3D.new()
		person.add_child(m)
		foot_t.append(m)
		var k := Marker3D.new()
		person.add_child(k)
		knee_p.append(k)
	hand_t = Marker3D.new()
	person.add_child(hand_t)
	elbow_p = Marker3D.new()
	person.add_child(elbow_p)
	legs = TwoBoneIK3D.new()
	legs.name = "LegIK"
	sk.add_child(legs)
	legs.setting_count = 2
	var side := ["L", "R"]
	for i in 2:
		legs.set_root_bone_name(i, "Bip01_%s_Thigh" % side[i])
		legs.set_middle_bone_name(i, "Bip01_%s_Calf" % side[i])
		legs.set_end_bone_name(i, "Bip01_%s_Foot" % side[i])
		legs.set_target_node(i, legs.get_path_to(foot_t[i]))
		legs.set_pole_node(i, legs.get_path_to(knee_p[i]))
	legs.influence = 0.0
	arm = TwoBoneIK3D.new()
	arm.name = "ArmIK"
	sk.add_child(arm)
	arm.setting_count = 1
	arm.set_root_bone_name(0, "Bip01_R_UpperArm")
	arm.set_middle_bone_name(0, "Bip01_R_Forearm")
	arm.set_end_bone_name(0, "Bip01_R_Hand")
	arm.set_target_node(0, arm.get_path_to(hand_t))
	arm.set_pole_node(0, arm.get_path_to(elbow_p))
	arm.influence = 0.0

func _process_modification_with_delta(dt: float) -> void:
	var sk := get_skeleton()
	if sk == null or _pelvis < 0 or _foot[0] < 0:
		return
	var skx := sk.global_transform
	var root_y := person.global_position.y
	var fwd := person.global_transform.basis.z.normalized()
	var want := [0.0, 0.0]
	var fpos := [Vector3.ZERO, Vector3.ZERO]
	var any := false
	if feet_enabled and person.visible:
		var space := sk.get_world_3d().direct_space_state
		for i in 2:
			var fp := skx * sk.get_bone_global_pose(_foot[i]).origin
			fpos[i] = fp
			var q := PhysicsRayQueryParameters3D.create(Vector3(fp.x, root_y + 0.55, fp.z), Vector3(fp.x, root_y - 0.4, fp.z), 1)
			q.collide_with_areas = false
			var hit := space.intersect_ray(q)
			if hit and not (hit["collider"] is CharacterBody3D) and not (hit["collider"] is VehicleBody3D):
				var g: float = (hit["position"] as Vector3).y - root_y
				if absf(g) < 0.32:
					want[i] = g
	for i in 2:
		_off[i] = lerpf(_off[i], want[i], clampf(dt * 14.0, 0.0, 1.0))
		if absf(_off[i]) > 0.012:
			any = true
	var drop := minf(0.0, minf(_off[0], _off[1]))
	_drop = lerpf(_drop, drop, clampf(dt * 12.0, 0.0, 1.0))
	if any or absf(_drop) > 0.005:
		# lower the pelvis (skeleton space is scaled, so convert the world-space drop)
		var pp := sk.get_bone_pose_position(_pelvis)
		var parent := sk.get_bone_parent(_pelvis)
		var pxf := skx * (sk.get_bone_global_pose(parent) if parent >= 0 else Transform3D.IDENTITY)
		var local_down := pxf.basis.inverse() * Vector3(0, _drop, 0)
		sk.set_bone_pose_position(_pelvis, pp + local_down)
		for i in 2:
			var tgt: Vector3 = fpos[i] + Vector3(0, _off[i], 0)
			(foot_t[i] as Marker3D).global_position = tgt
			# keep the foot's animated orientation
			(foot_t[i] as Marker3D).global_basis = (skx * sk.get_bone_global_pose(_foot[i])).basis.orthonormalized()
			var kp := skx * sk.get_bone_global_pose(_calf[i]).origin
			(knee_p[i] as Marker3D).global_position = kp + fwd * 0.6
		legs.influence = 1.0
	else:
		legs.influence = 0.0
	# right arm reach (aim / punch)
	if arm_weight > 0.01 and _shoulder >= 0:
		var sp := skx * sk.get_bone_global_pose(_shoulder).origin
		var d := arm_target - sp
		if d.length() > 0.66:
			d = d.normalized() * 0.66
		hand_t.global_position = sp + d
		elbow_p.global_position = sp + d * 0.5 + Vector3(0, -0.5, 0) - fwd * 0.1 + person.global_transform.basis.x * -0.25
		arm.influence = arm_weight
	else:
		arm.influence = 0.0
	_level_head(sk, skx, dt)

## Aim / low-ready / guard: the retargeted UAL clips sight down the barrel with the chin on the chest, so
## under a hat brim the face disappeared. While the upper-body layer is on, the head is pitched back up
## to at most ~8 deg below level (the eyes still follow the gun); it eases in/out with the layer.
func _level_head(sk: Skeleton3D, skx: Transform3D, dt: float) -> void:
	if _head < 0 or not level_heads:
		return
	var S := skx.basis.orthonormalized()
	if _head_f == Vector3.ZERO:
		var f_sk := S.inverse() * person.global_transform.basis.z.normalized()
		_head_f = (sk.get_bone_global_rest(_head).basis.orthonormalized().inverse() * f_sk).normalized()
	var up_mode := String(person.get("upper")) if person.get("upper") != null else ""
	var down_now: bool = person.get("down") == true
	var want := 1.0 if up_mode in ["aim", "pistol", "guard"] and not down_now else 0.0
	_head_w = move_toward(_head_w, want, dt * 4.0)
	if _head_w < 0.01:
		return
	var g := sk.get_bone_global_pose(_head)
	var gb := g.basis.orthonormalized()
	var fw := (S * gb * _head_f).normalized()
	var pitch_down := asin(clampf(-fw.y, -1.0, 1.0))
	var fix := (pitch_down - 0.14) * _head_w
	if fix <= 0.0:
		return
	var axis := fw.cross(Vector3.UP)
	if axis.length() < 0.01:
		return
	var axis_sk := (S.inverse() * axis.normalized()).normalized()
	var nb := Basis(axis_sk, fix) * gb
	var par := sk.get_bone_parent(_head)
	var pb := sk.get_bone_global_pose(par).basis.orthonormalized() if par >= 0 else Basis.IDENTITY
	sk.set_bone_pose_rotation(_head, (pb.inverse() * nb).get_rotation_quaternion())
