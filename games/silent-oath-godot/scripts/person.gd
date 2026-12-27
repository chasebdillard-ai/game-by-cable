class_name Person
extends Node3D
## A Rocketbox avatar (MIT, full body under the clothes) driven by Rocketbox motion clips that the
## browser build already ships as JSON. Locomotion is speed-matched: each gait clip's own stride speed
## is measured from its root track, and playback rate = ground speed / stride speed, so feet stay
## planted (no skating). Gaits cross-fade; turning leans the body slightly.

const FEMALE := ["Business_Female_01", "Business_Female_03", "Female_Adult_04", "Female_Adult_09"]

static var _libs := {}        # "m"/"f" -> AnimationLibrary
static var _stride := {}      # "m"/"f" -> {clip: metres per second}

var avatar := ""
var sex := "m"
var model: Node3D
var skel: Skeleton3D
var anim: AnimationPlayer
var ground_speed := 0.0
var talking := false
var mood := "Idle"
var _gait := ""
var _lean := 0.0
var _last_yaw := 0.0
var use_rig := true           # foot IK + arm reach (BodyRig); off for distant extras
var rig: BodyRig
var down := false             # knocked down (lying on the ground)
var _down_t := 0.0
var _seated := false
var _body_mats: Array = []
# Held weapon: placed in the right palm from the FINAL pose (after BodyRig's arm IK) on every
# skeleton_updated, so it sits in the hand while aiming instead of at the un-IK'd hip position.
var held: Node3D
var held_dir := Vector3.FORWARD
var held_grip := Vector3.ZERO
var _hand_b := -1
var _fore_b := -1
var _head_b := -1
var _pending_hats: Array = []   # [attachment, hat, frames to wait]

var variant := ""     # V1: clothing texture variant ("Avatar:polka" -> assets/people/Avatar/polka/body_color.webp)

func setup(p_avatar: String) -> void:
	if p_avatar.contains(":"):
		variant = p_avatar.get_slice(":", 1)
		p_avatar = p_avatar.get_slice(":", 0)
	avatar = p_avatar
	sex = "f" if FEMALE.has(avatar) else "m"
	var scene: PackedScene = load("res://assets/people/%s/%s.glb" % [avatar, avatar])
	model = scene.instantiate()
	add_child(model)
	# Rocketbox faces -Z in glTF; turn it to face +Z like every other actor in the game
	model.rotation.y = 0.0
	skel = model.find_children("*", "Skeleton3D", true, false)[0]
	_apply_materials()
	var anim_root: Node = skel.get_parent().get_parent()   # the scaled "Node" above Bip01
	anim = AnimationPlayer.new()
	anim.name = "Anim"
	anim_root.add_child(anim)
	anim.root_node = NodePath("..")
	anim.add_animation_library("", _library(sex, anim_root))
	anim.playback_default_blend_time = 0.25
	anim.play("Idle")
	anim.seek(randf() * 4.0, true)
	for mi in model.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	if use_rig:
		rig = BodyRig.attach(self, skel)
	_hand_b = skel.find_bone("Bip01_R_Hand")
	_fore_b = skel.find_bone("Bip01_R_Forearm")
	_head_b = skel.find_bone("Bip01_Head")
	skel.skeleton_updated.connect(_on_skel_updated)

## Put a weapon mesh in the right hand; `grip` is the point of the mesh (its own space) that sits in the palm.
func hold(item: Node3D, grip: Vector3) -> void:
	held = item
	held_grip = grip
	if item:
		item.top_level = true
		item.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF

func _on_skel_updated() -> void:
	# final pose of this frame (animation + foot/arm IK) is readable here
	if held and is_instance_valid(held) and held.is_visible_in_tree() and _hand_b >= 0:
		var skx := skel.get_global_transform_interpolated()
		var hp := skx * skel.get_bone_global_pose(_hand_b).origin
		var fp := skx * skel.get_bone_global_pose(_fore_b).origin
		var palm := hp + (hp - fp).normalized() * 0.07
		var d := held_dir.normalized() if held_dir.length() > 0.01 else global_transform.basis.z
		var b := Basis.looking_at(-d, Vector3.UP if absf(d.y) < 0.95 else Vector3.FORWARD)
		held.global_transform = Transform3D(b, palm - b * held_grip)
	if not _pending_hats.is_empty() and _head_b >= 0:
		for e in _pending_hats.duplicate():
			e[2] -= 1
			if e[2] > 0:
				continue
			_pending_hats.erase(e)
			var hat: Node3D = e[1]
			if not is_instance_valid(hat):
				continue
			# hat placed level on the skull facing forward, expressed relative to the head bone's
			# final pose, so it is correct whatever the attachment had cached
			var head_w := skel.global_transform * skel.get_bone_global_pose(_head_b)
			var top := head_w.origin + Vector3.UP * float(hat.get_meta("lift", 0.125)) - global_transform.basis.z * 0.012
			var want := Transform3D(global_transform.basis.orthonormalized(), top)
			hat.transform = head_w.affine_inverse() * want


func _apply_materials() -> void:
	var dir := "res://assets/people/%s/" % avatar
	for mi in model.find_children("*", "MeshInstance3D", true, false):
		var m3: MeshInstance3D = mi
		for s in m3.mesh.get_surface_count():
			var src: Material = m3.mesh.surface_get_material(s)
			var n := String(src.resource_name) if src else "body"
			var m := StandardMaterial3D.new()
			if n.begins_with("opacity"):
				m.albedo_texture = load(dir + "opacity.webp")
				m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
				m.alpha_scissor_threshold = 0.5
				m.cull_mode = BaseMaterial3D.CULL_DISABLED
				m.roughness = 0.9
			else:
				var part := "head" if n.begins_with("head") else "body"
				if part == "body" and variant != "" and ResourceLoader.exists(dir + variant + "/body_color.webp"):
					m.albedo_texture = load(dir + variant + "/body_color.webp")
				else:
					m.albedo_texture = load(dir + part + "_color.webp")
				m.normal_enabled = true
				m.normal_texture = load(dir + part + "_normal.webp")
				m.roughness_texture = load(dir + part + "_rough.webp")
				m.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GRAYSCALE
				m.roughness = 0.75 if part == "head" else 1.0
				if part == "head":
					# skin: subsurface scattering + a little back-light transmittance (Forward+)
					m.subsurf_scatter_enabled = true
					m.subsurf_scatter_strength = 0.5
					m.subsurf_scatter_transmittance_enabled = true
					m.subsurf_scatter_transmittance_color = Color(0.9, 0.35, 0.25)
					m.subsurf_scatter_transmittance_depth = 0.12
					m.subsurf_scatter_skin_mode = true
					# rim light only on Forward+ (Godot 4.8's Mobile renderer fails to compile rim + normal map)
					m.rim_enabled = Person.forward_plus()
					m.rim = 0.12
					m.rim_tint = 0.6
				else:
					# wool / cotton: soft sheen at grazing angles
					m.rim_enabled = Person.forward_plus()
					m.rim = 0.25
					m.rim_tint = 0.9
			m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
			# the browser build's avatars are UV-mapped for flipped-Y textures
			m.uv1_scale = Vector3(1, -1, 1)
			m.uv1_offset = Vector3(0, 1, 0)
			m3.set_surface_override_material(s, m)
			if not n.begins_with("head") and not n.begins_with("opacity"):
				_body_mats.append(m)

static func forward_plus() -> bool:
	return RenderingServer.get_current_rendering_method() == "forward_plus"

## Convert the browser build's three.js clip JSON into a Godot AnimationLibrary (once per sex).
static func _library(sx: String, anim_root: Node) -> AnimationLibrary:
	if _libs.has(sx):
		return _libs[sx]
	var lib := AnimationLibrary.new()
	var strides := {}
	var f := FileAccess.open("res://assets/people/anims_%s.json" % sx, FileAccess.READ)
	var clips: Array = JSON.parse_string(f.get_as_text())
	if sx == "f":
		# the female set has no sit/listen/look/angry/crouch: borrow them from the male Biped clips
		var have := {}
		for c in clips:
			have[c["key"]] = true
		var fm := FileAccess.open("res://assets/people/anims_m.json", FileAccess.READ)
		for c in JSON.parse_string(fm.get_as_text()):
			if not have.has(c["key"]) and c["key"] in ["Sit", "Listen", "Look", "Angry", "Crouch", "Stroll", "Sprint"]:
				clips.append(c)
	var bip: Node3D = anim_root.find_child("Bip01", true, false)
	var sk: Skeleton3D = bip.find_children("*", "Skeleton3D", true, false)[0]
	var bip_path := String(anim_root.get_path_to(bip))
	var sk_path := String(anim_root.get_path_to(sk))
	var scale_m := 0.01   # Rocketbox root track is in centimetres under a 0.01 node
	for c in clips:
		var a := Animation.new()
		a.length = float(c["d"])
		var loop := ["Idle", "Breathe", "Walk", "Stroll", "Run", "Sprint", "Talk", "Listen", "Sit", "Look"].has(c["key"])
		a.loop_mode = Animation.LOOP_LINEAR if loop else Animation.LOOP_NONE
		for tr in c["tracks"]:
			var nm: String = tr["n"]
			var parts := nm.split(".")
			var node_name := parts[0]
			var prop := parts[1]
			var times: Array = tr["t"]
			var vals: Array = tr["v"]
			var path := ""
			if node_name == "Bip01":
				path = bip_path
			elif sk.find_bone(node_name) >= 0:
				path = sk_path + ":" + node_name
			else:
				continue
			if prop == "quaternion":
				var ti := a.add_track(Animation.TYPE_ROTATION_3D)
				a.track_set_path(ti, NodePath(path))
				for k in times.size():
					a.rotation_track_insert_key(ti, times[k], Quaternion(vals[k * 4], vals[k * 4 + 1], vals[k * 4 + 2], vals[k * 4 + 3]).normalized())
			elif prop == "position":
				var n := times.size()
				var first := Vector3(vals[0], vals[1], vals[2])
				var last := Vector3(vals[(n - 1) * 3], vals[(n - 1) * 3 + 1], vals[(n - 1) * 3 + 2])
				var travel := Vector2(last.x - first.x, last.z - first.z).length() * scale_m
				if a.length > 0.0:
					strides[c["key"]] = travel / a.length
				var ti := a.add_track(Animation.TYPE_POSITION_3D)
				a.track_set_path(ti, NodePath(path))
				for k in n:
					var v := Vector3(vals[k * 3], vals[k * 3 + 1], vals[k * 3 + 2])
					# in-place: remove forward travel (linear), keep bob and sway
					var t := float(k) / maxf(1.0, float(n - 1))
					v.x -= first.x + (last.x - first.x) * t - first.x * 0.0
					v.z -= first.z + (last.z - first.z) * t
					v.x += 0.0
					a.position_track_insert_key(ti, times[k], v)
		lib.add_animation(c["key"], a)
	_libs[sx] = lib
	_stride[sx] = strides
	return lib

func stride(clip: String) -> float:
	var s: Dictionary = _stride.get(sex, {})
	var d := {"Walk": 1.35, "Stroll": 1.1, "Run": 3.6, "Sprint": 5.6}
	var v: float = s.get(clip, d.get(clip, 1.3))
	return v if v > 0.3 else d.get(clip, 1.3)

func has_clip(n: String) -> bool:
	return anim.has_animation(n)

## Call every frame with the actor's horizontal ground speed (m/s) and yaw.
func locomote(speed: float, yaw: float, dt: float) -> void:
	ground_speed = speed
	if down:
		_down_t -= dt
		return
	if _seated:
		return
	var want := ""
	if speed < 0.12:
		want = mood if not talking else "Talk"
		if not has_clip(want):
			want = "Idle"
	elif speed < 2.3:
		want = "Walk"
	elif speed < 4.6 or not has_clip("Sprint"):
		want = "Run"
	else:
		want = "Sprint"
	if want != _gait:
		var blend := 0.3 if (_gait == "" or want in ["Idle", "Talk", "Listen"] or _gait in ["Idle", "Talk", "Listen"]) else 0.22
		anim.play(want, blend)
		_gait = want
	if want in ["Walk", "Run", "Sprint"]:
		anim.speed_scale = clampf(speed / stride(want), 0.55, 1.6)
	else:
		anim.speed_scale = 1.0
	# lean into turns (body roll proportional to yaw rate * speed)
	var yaw_rate := wrapf(yaw - _last_yaw, -PI, PI) / maxf(dt, 0.001)
	_last_yaw = yaw
	_lean = lerpf(_lean, clampf(-yaw_rate * speed * 0.015, -0.12, 0.12), clampf(dt * 6.0, 0.0, 1.0))
	model.rotation.z = _lean

func play_once(clip: String) -> void:
	if has_clip(clip):
		anim.play(clip, 0.3)
		_gait = clip

## Fedora for Renzo (original geometry), fitted to the head bone at runtime.
func add_hat(col: Color) -> void:
	var hb := skel.find_bone("Bip01_Head")
	if hb < 0:
		return
	var att := BoneAttachment3D.new()
	att.bone_name = "Bip01_Head"
	skel.add_child(att)
	var hat := Node3D.new()
	var felt := StandardMaterial3D.new()
	felt.albedo_color = col
	felt.roughness = 0.85
	felt.rim_enabled = true
	felt.rim = 0.3
	var brim := MeshInstance3D.new()
	var bm := CylinderMesh.new()
	bm.top_radius = 0.175
	bm.bottom_radius = 0.18
	bm.height = 0.012
	bm.radial_segments = 32
	brim.mesh = bm
	brim.material_override = felt
	hat.add_child(brim)
	var crown := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.085
	cm.bottom_radius = 0.105
	cm.height = 0.13
	cm.radial_segments = 24
	crown.mesh = cm
	crown.position.y = 0.065
	crown.scale = Vector3(1.0, 1.0, 1.18)
	crown.material_override = felt
	hat.add_child(crown)
	var band := MeshInstance3D.new()
	var bandm := CylinderMesh.new()
	bandm.top_radius = 0.104
	bandm.bottom_radius = 0.106
	bandm.height = 0.025
	band.mesh = bandm
	band.position.y = 0.017
	band.scale = Vector3(1.0, 1.0, 1.18)
	band.material_override = Mats.plain(Color(0.08, 0.06, 0.05), 0.6)
	hat.add_child(band)
	att.add_child(hat)
	_queue_fit(att, hat)

func _queue_fit(att: BoneAttachment3D, hat: Node3D) -> void:
	for mi in hat.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_pending_hats.append([att, hat, 2])

## Peaked patrolman's cap (original geometry).
func add_cap(col: Color) -> void:
	var att := BoneAttachment3D.new()
	att.bone_name = "Bip01_Head"
	skel.add_child(att)
	var cap := Node3D.new()
	var cloth := StandardMaterial3D.new()
	cloth.albedo_color = col
	cloth.roughness = 0.8
	var crown := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.125
	cm.bottom_radius = 0.1
	cm.height = 0.09
	crown.mesh = cm
	crown.material_override = cloth
	crown.position.y = 0.045
	crown.scale = Vector3(1.0, 1.0, 1.12)
	cap.add_child(crown)
	var visor := MeshInstance3D.new()
	var vm := BoxMesh.new()
	vm.size = Vector3(0.17, 0.012, 0.08)
	visor.mesh = vm
	visor.material_override = Mats.plain(Color(0.03, 0.03, 0.03), 0.2, 0.0, "visor")
	visor.position = Vector3(0, 0.004, 0.125)
	visor.rotation.x = 0.25
	cap.add_child(visor)
	var badge := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.035, 0.035, 0.01)
	badge.mesh = bm
	badge.material_override = Mats.plain(Color(0.8, 0.65, 0.3), 0.3, 1.0, "brass")
	badge.position = Vector3(0, 0.05, 0.115)
	cap.add_child(badge)
	att.add_child(cap)
	cap.set_meta("lift", 0.115)
	_queue_fit(att, cap)

## Multiply the clothing texture (not skin) by a colour — uniforms, period suits.
func tint_clothes(c: Color) -> void:
	for m in _body_mats:
		(m as StandardMaterial3D).albedo_color = c

## Seat the actor on a chair: `xf` = the seat's transform (origin on the seat, facing the table).
func sit_at(xf: Transform3D) -> void:
	_seated = true
	global_transform = xf
	if rig:
		rig.feet_enabled = false
	anim.play("Sit", 0.0)
	anim.seek(randf() * 6.0, true)
	anim.speed_scale = 1.0
	_gait = "Sit"

## Knocked down (hit by a car, punched out): the body falls back and lies still, then gets up.
func knock_down(from_dir: Vector3, secs := 5.0) -> void:
	if down:
		return
	down = true
	_down_t = secs
	anim.play("Crouch" if has_clip("Crouch") else "Idle", 0.15)
	var away := from_dir
	away.y = 0
	var local := global_transform.basis.inverse() * away.normalized()
	var tw := create_tween()
	tw.tween_property(model, "rotation", Vector3(-PI * 0.47 * signf(local.z + 0.001), 0, 0), 0.45).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.parallel().tween_property(model, "position", Vector3(0, 0.12, -0.5 * signf(local.z + 0.001)), 0.45)
	tw.tween_interval(maxf(0.5, secs - 1.2))
	tw.tween_property(model, "rotation", Vector3.ZERO, 0.8).set_trans(Tween.TRANS_SINE)
	tw.parallel().tween_property(model, "position", Vector3.ZERO, 0.8)
	tw.tween_callback(_got_up)

func _got_up() -> void:
	down = false
	_gait = ""
