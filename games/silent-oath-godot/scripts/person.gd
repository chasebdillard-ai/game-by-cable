class_name Person
extends Node3D
## A Rocketbox avatar (MIT, full body under the clothes) driven by Rocketbox motion clips that the
## browser build already ships as JSON. Locomotion is speed-matched: each gait clip's own stride speed
## is measured from its root track, and playback rate = ground speed / stride speed, so feet stay
## planted (no skating). Gaits cross-fade; turning leans the body slightly.

const FEMALE := ["Business_Female_01", "Business_Female_03", "Female_Adult_04", "Female_Adult_09"]

static var _libs := {}        # "m"/"f" -> AnimationLibrary
const LOOPS := ["Idle", "Breathe", "Walk", "Stroll", "Run", "Sprint", "Talk", "Listen", "Sit", "Look",
	"Idle2", "Walk2", "WalkFormal", "Jog", "Sprint2", "Talk2", "PistolIdle", "PistolAim", "PistolAimUp", "PistolAimDown",
	"CrouchIdle", "CrouchWalk", "SitIdle", "SitTalk", "Drive", "Push", "FoldArms", "Phone", "WalkCarry", "JumpLoop", "Guard"]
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
	_build_tree(anim_root)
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
				m.alpha_scissor_threshold = 0.4
				m.alpha_antialiasing_mode = BaseMaterial3D.ALPHA_ANTIALIASING_ALPHA_TO_COVERAGE
				m.cull_mode = BaseMaterial3D.CULL_DISABLED
				m.roughness = 0.9
				# hair cards: no glossy streaks (they read as white stripes on dark braids)
				m.metallic_specular = 0.2
				m.diffuse_mode = BaseMaterial3D.DIFFUSE_LAMBERT_WRAP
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
	# Quaternius Universal Animation Library (CC0), retargeted onto this rig by tools/retarget_ual.py:
	# combat (pistol idle/aim/shoot, punches, hits, death), crouch, sitting, driving, alternative gaits
	var fu := FileAccess.open("res://assets/people/anims_ual_%s.json" % sx, FileAccess.READ)
	if fu:
		clips.append_array(JSON.parse_string(fu.get_as_text()))
	var bip: Node3D = anim_root.find_child("Bip01", true, false)
	var sk: Skeleton3D = bip.find_children("*", "Skeleton3D", true, false)[0]
	var bip_path := String(anim_root.get_path_to(bip))
	var sk_path := String(anim_root.get_path_to(sk))
	var scale_m := 0.01   # Rocketbox root track is in centimetres under a 0.01 node
	for c in clips:
		var a := Animation.new()
		a.length = float(c["d"])
		var loop := LOOPS.has(c["key"])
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

# ------------------------------------------------------------------------------------------- animation tree
## AnimationTree (2026-12-27 polish): locomotion is a synced BlendSpace1D whose points sit at each gait's own
## stride speed (Idle 0, Walk, Run, Sprint), so the blend weight itself matches foot speed to ground speed and
## gaits cross-fade continuously instead of snapping; above the fastest gait a TimeScale keeps the feet honest.
## On top: an upper-body layer (pistol low-ready / two-hand aim with up/down pitch / boxing guard, filtered to
## spine, arms and head) and a filtered one-shot for punches, recoil and hit reactions. A Transition picks
## locomotion, crouch (cover), mood idles (talk/listen/look/angry, cross-faded) or a full-body "special"
## clip (sitting, driving, falling, getting up). Combat/crouch/sit/drive/death clips are Quaternius' Universal
## Animation Library (CC0) retargeted to the Rocketbox rig (tools/retarget_ual.py).
var tree: AnimationTree
var _speed_s := 0.0
var _bs_top := 5.6
var _mood_node: AnimationNodeAnimation
var _upper_node: AnimationNodeAnimation
var _act_node: AnimationNodeAnimation
var _spec_node: AnimationNodeAnimation
var upper := ""                 # "" / "pistol" (low ready) / "aim" (two-hand aim) / "guard" (fists up)
var aim_pitch := 0.0            # -1 (down) .. 1 (up) while aiming
var crouching := false
var _upper_w := 0.0
var _state := "loco"
var _special_left := 0.0        # seconds until the special clip hands back to locomotion (INF = hold)
var _getting_up := false
var _punch_i := 0

const UPPER_BONES := ["Bip01_Spine", "Bip01_Spine1", "Bip01_Spine2", "Bip01_Neck", "Bip01_Head"]

func _upper_filter(n: AnimationNode, sk_path: String, with_spine := true) -> void:
	n.filter_enabled = true
	var bones: Array = []
	if with_spine:
		bones.append_array(UPPER_BONES)
	for side in ["L", "R"]:
		for b in ["Clavicle", "UpperArm", "Forearm", "Hand"]:
			bones.append("Bip01_%s_%s" % [side, b])
		for f in 5:
			for k in ["", "1", "2"]:
				bones.append("Bip01_%s_Finger%d%s" % [side, f, k])
	for b in bones:
		if skel.find_bone(b) >= 0:
			n.set_filter_path(NodePath(sk_path + ":" + b), true)

func _clip_node(clip: String) -> AnimationNodeAnimation:
	var n := AnimationNodeAnimation.new()
	n.animation = clip if has_clip(clip) else "Idle"
	return n

func _build_tree(anim_root: Node) -> void:
	var sk_path := String(anim_root.get_path_to(skel))
	var bt := AnimationNodeBlendTree.new()
	# locomotion
	var bs := AnimationNodeBlendSpace1D.new()
	bs.sync = true
	bs.min_space = 0.0
	var gaits := ["Walk", "Run", "Sprint"] if has_clip("Sprint") else ["Walk", "Run"]
	bs.add_blend_point(_clip_node("Idle"), 0.0, -1, &"idle")
	var last := 0.0
	for g in gaits:
		var sp := maxf(stride(g), last + 0.4)
		bs.add_blend_point(_clip_node(g), sp, -1, StringName(g.to_lower()))
		last = sp
	_bs_top = last
	bs.max_space = last
	bt.add_node("loco", bs, Vector2(0, 0))
	var ts := AnimationNodeTimeScale.new()
	bt.add_node("loco_ts", ts, Vector2(200, 0))
	bt.connect_node("loco_ts", 0, "loco")
	# crouch (cover)
	var cbs := AnimationNodeBlendSpace1D.new()
	cbs.sync = true
	cbs.min_space = 0.0
	cbs.max_space = 1.2
	cbs.add_blend_point(_clip_node("CrouchIdle"), 0.0, -1, &"idle")
	cbs.add_blend_point(_clip_node("CrouchWalk"), 1.2, -1, &"walk")
	bt.add_node("crouch", cbs, Vector2(0, 150))
	_mood_node = _clip_node("Idle")
	bt.add_node("mood", _mood_node, Vector2(0, 300))
	_spec_node = _clip_node("Idle")
	bt.add_node("special", _spec_node, Vector2(0, 450))
	var seek := AnimationNodeTimeSeek.new()
	bt.add_node("spec_seek", seek, Vector2(200, 450))
	bt.connect_node("spec_seek", 0, "special")
	var base := AnimationNodeTransition.new()
	for nm in ["loco", "crouch", "mood", "special"]:
		base.add_input(nm)
	base.xfade_time = 0.3
	bt.add_node("base", base, Vector2(400, 150))
	bt.connect_node("base", 0, "loco_ts")
	bt.connect_node("base", 1, "crouch")
	bt.connect_node("base", 2, "mood")
	bt.connect_node("base", 3, "spec_seek")
	# upper-body layer: centre clip swapped (PistolIdle / PistolAim / Guard), pitch blends aim up/down
	var ubs := AnimationNodeBlendSpace1D.new()
	ubs.min_space = -1.0
	ubs.max_space = 1.0
	ubs.sync = true
	_upper_node = _clip_node("PistolIdle")
	ubs.add_blend_point(_clip_node("PistolAimDown"), -1.0, -1, &"down")
	ubs.add_blend_point(_upper_node, 0.0, -1, &"mid")
	ubs.add_blend_point(_clip_node("PistolAimUp"), 1.0, -1, &"up")
	bt.add_node("upper", ubs, Vector2(400, 350))
	var ub := AnimationNodeBlend2.new()
	_upper_filter(ub, sk_path)
	bt.add_node("upper_blend", ub, Vector2(600, 150))
	bt.connect_node("upper_blend", 0, "base")
	bt.connect_node("upper_blend", 1, "upper")
	# one-shot actions (punch, recoil, hit react) over the upper body
	_act_node = _clip_node("PunchJab")
	bt.add_node("act", _act_node, Vector2(600, 350))
	var os := AnimationNodeOneShot.new()
	os.fadein_time = 0.06
	os.fadeout_time = 0.18
	_upper_filter(os, sk_path)
	bt.add_node("shot", os, Vector2(800, 150))
	bt.connect_node("shot", 0, "upper_blend")
	bt.connect_node("shot", 1, "act")
	bt.connect_node("output", 0, "shot")
	tree = AnimationTree.new()
	tree.name = "AnimTree"
	anim_root.add_child(tree)
	tree.root_node = NodePath("..")
	tree.anim_player = tree.get_path_to(anim)
	tree.tree_root = bt
	tree.active = true
	tree.set("parameters/loco/blend_position", 0.0)
	tree.set("parameters/loco_ts/scale", 1.0)
	tree.set("parameters/upper_blend/blend_amount", 0.0)
	tree.set("parameters/upper/blend_position", 0.0)
	tree.set("parameters/crouch/blend_position", 0.0)
	# the Transition has no current state until one is requested: an actor that only ever locomotes
	# (never sat, talked or crouched) evaluated nothing and lay in the rig's rest pose
	tree.set("parameters/base/transition_request", "loco")
	tree.advance(randf() * 4.0)

func _go(state: String) -> void:
	if state != _state:
		_state = state
		tree.set("parameters/base/transition_request", state)

## Full-body clip (sitting, driving, a fall). `hold` keeps it until something else is asked for.
func special(clip: String, hold := true, from := 0.0) -> void:
	if not has_clip(clip):
		return
	_spec_node.animation = clip
	tree.set("parameters/spec_seek/seek_request", from)
	_special_left = INF if hold else maxf(0.1, anim.get_animation(clip).length - from - 0.15)
	_state = ""
	_go("special")

func _act(clip: String) -> void:
	if not has_clip(clip):
		return
	_act_node.animation = clip
	tree.set("parameters/shot/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)

## A punch (jab / cross combinations).
func punch() -> void:
	# (the UAL "Melee_Hook" is an overhead weapon swing - it read as a wild haymaker with the other arm
	# flung back - so a boxer throws jab / cross combinations at head height with the guard up)
	var seq := ["PunchJab", "PunchCross", "PunchJab", "PunchJab", "PunchCross"]
	_act(seq[_punch_i % seq.size()])
	_punch_i += 1

## Recoil of a single shot (pistol / revolver / shotgun); the tommy gun just shakes.
func fire_kick() -> void:
	_act("PistolShoot")

## Flinch: hit in the head or the body.
func hit_react(head := false) -> void:
	_act("HitHead" if head else "HitChest")

## Call every frame with the actor's horizontal ground speed (m/s) and yaw.
func locomote(speed: float, yaw: float, dt: float) -> void:
	ground_speed = speed
	# turning on the spot steps the feet round (a short walk cycle) instead of spinning on planted soles
	var turn := absf(wrapf(yaw - _last_yaw, -PI, PI)) / maxf(dt, 0.001)
	var eff := maxf(speed, clampf((turn - 1.2) * 0.45, 0.0, 0.9)) if speed < 0.6 and not crouching else speed
	_speed_s = lerpf(_speed_s, eff, clampf(dt * 9.0, 0.0, 1.0))
	# upper-body layer weight
	var want_w := 1.0 if upper != "" and not down and not _seated else 0.0
	_upper_w = move_toward(_upper_w, want_w, dt * 5.0)
	tree.set("parameters/upper_blend/blend_amount", _upper_w)
	if upper != "":
		var clip: String = {"pistol": "PistolIdle", "aim": "PistolAim", "guard": "Guard"}.get(upper, "PistolIdle")
		if not has_clip(clip):
			clip = "PistolIdle"
		if _upper_node.animation != clip:
			_upper_node.animation = clip
		tree.set("parameters/upper/blend_position", clampf(aim_pitch, -1.0, 1.0) if upper == "aim" else 0.0)
	if down:
		_down_t -= dt
		if _down_t <= 0.0 and not _getting_up:
			_getting_up = true
			special("GetUp", false) if has_clip("GetUp") else _got_up()
		elif _getting_up:
			_special_left -= dt
			if _special_left <= 0.0:
				_got_up()
		return
	if _seated:
		return
	if _state == "special":
		_special_left -= dt
		if _special_left > 0.0:
			return
	if crouching:
		tree.set("parameters/crouch/blend_position", clampf(_speed_s, 0.0, 1.2))
		_go("crouch")
	elif _speed_s < 0.15 and eff < 0.15 and (talking or mood != "Idle"):
		var want := "Talk" if talking else mood
		if not has_clip(want):
			want = "Idle"
		if _state != "mood" and _mood_node.animation != want:
			_mood_node.animation = want
			tree.set("parameters/base/transition_request", "mood")
			_state = "mood"
		elif _state == "mood" and _mood_node.animation != want:
			_go("loco")       # fade out, the next frame fades the new mood in
		else:
			_go("mood")
	else:
		_go("loco")
	tree.set("parameters/loco/blend_position", minf(_speed_s, _bs_top))
	tree.set("parameters/loco_ts/scale", clampf(_speed_s / _bs_top, 1.0, 1.5) if _speed_s > _bs_top else 1.0)
	_gait = "Walk" if _speed_s > 0.2 else "Idle"
	# lean into turns (body roll proportional to yaw rate * speed)
	var yaw_rate := wrapf(yaw - _last_yaw, -PI, PI) / maxf(dt, 0.001)
	_last_yaw = yaw
	_lean = lerpf(_lean, clampf(-yaw_rate * speed * 0.015, -0.12, 0.12), clampf(dt * 6.0, 0.0, 1.0))
	model.rotation.z = _lean

func play_once(clip: String) -> void:
	special(clip, LOOPS.has(clip))

## Freeze a pose for stills (tools/pose_preview.gd).
func hold_pose(clip: String, u: float) -> void:
	if has_clip(clip):
		((tree.tree_root as AnimationNodeBlendTree).get_node("base") as AnimationNodeTransition).xfade_time = 0.0
		special(clip, true, u * anim.get_animation(clip).length)
		tree.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		tree.advance(0.0)

## Hats (original geometry) sit on the measured skull of each avatar (data/head_fit.json, made by
## tools/head_fit.py from the GLB: top of skull/hair, cranium centre, band width/depth). The offset is
## worked out once against the head bone's REST pose and parented to a BoneAttachment3D, so the hat follows
## every head turn/nod exactly and never depends on the pose of the frame it was fitted in (the old fit read
## the animated pose two frames in, which left hats tilted or floating above the hair).
static var _fits := {}

static func head_fit(av: String) -> Dictionary:
	if _fits.is_empty():
		var f := FileAccess.open("res://data/head_fit.json", FileAccess.READ)
		if f:
			_fits = JSON.parse_string(f.get_as_text())
	return _fits.get(av, {"top": [0.0, 1.8, 0.015], "width": 0.19, "depth": 0.215, "front": 0.127, "fwd": 1.0})

## Transform of a hat (origin = band/brim plane centre, +Y up, +Z front) relative to the head bone.
## `sink` = how far the band sits below the top of the skull (metres, before scaling).
func _hat_xf(sink: float, tilt := -0.06) -> Array:
	var fit := head_fit(avatar)
	var top: Array = fit["top"]
	var sx := clampf(float(fit["width"]) / 0.19, 0.88, 1.12)
	var sz := clampf(float(fit["depth"]) / 0.215, 0.9, 1.12)
	var fw := float(fit.get("fwd", 1.0))
	var basis := Basis(Vector3.UP, 0.0 if fw > 0 else PI) * Basis(Vector3.RIGHT, -tilt)
	basis = basis.scaled(Vector3(sx, (sx + sz) * 0.5, sz))
	var origin := Vector3(float(top[0]), float(top[1]) - sink * (sx + sz) * 0.5, float(top[2]) + 0.004 * fw)
	var want_model := Transform3D(basis, origin)
	# head bone rest pose in model space (Skeleton3D may sit under scaled/rotated nodes)
	var model_from_skel := Transform3D.IDENTITY
	var n: Node = skel
	while n != null and n != model:
		model_from_skel = (n as Node3D).transform * model_from_skel
		n = n.get_parent()
	var head_rest := model_from_skel * skel.get_bone_global_rest(_head_b)
	return [head_rest.affine_inverse() * want_model, sx]

func _attach_head(hat: Node3D, sink: float, tilt := -0.06) -> void:
	if _head_b < 0:
		return
	var att := BoneAttachment3D.new()
	att.name = "HeadWear"
	att.bone_name = "Bip01_Head"
	skel.add_child(att)
	att.add_child(hat)
	hat.transform = _hat_xf(sink, tilt)[0]
	for mi in hat.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON

## Lathe a closed profile [(r, y), ...] around Y; `shape` bends each vertex (angle a: 0 = front/+Z).
static func _lathe(prof: Array, segs: int, shape: Callable) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows := prof.size()
	var grid: Array = []
	for i in rows:
		var row: Array = []
		for k in segs + 1:
			var a := TAU * float(k) / segs
			var pr: Vector2 = prof[i]
			row.append(shape.call(pr.x, pr.y, a))
		grid.append(row)
	for i in rows - 1:
		for k in segs:
			var p00: Vector3 = grid[i][k]
			var p01: Vector3 = grid[i][k + 1]
			var p10: Vector3 = grid[i + 1][k]
			var p11: Vector3 = grid[i + 1][k + 1]
			var v0 := float(i) / (rows - 1)
			var v1 := float(i + 1) / (rows - 1)
			for tri in [[p00, Vector2(float(k) / segs, v0)], [p10, Vector2(float(k) / segs, v1)], [p11, Vector2(float(k + 1) / segs, v1)], [p00, Vector2(float(k) / segs, v0)], [p11, Vector2(float(k + 1) / segs, v1)], [p01, Vector2(float(k + 1) / segs, v0)]]:
				st.set_uv(tri[1])
				st.add_vertex(tri[0])
	st.generate_normals()
	return st.commit()

static var _hat_meshes := {}

## Fedora: oval crown with a centre crease and front pinch, a snap brim (down in front, up at the back),
## grosgrain band. Inner band fits a 19 cm wide head; scaled per avatar.
static func fedora_meshes() -> Array:
	if _hat_meshes.has("fedora"):
		return _hat_meshes["fedora"]
	var shape := func(r: float, y: float, a: float) -> Vector3:
		var ca := cos(a)
		var sa := sin(a)
		var rr := r
		var yy := y
		if r > 0.112:
			var u := (r - 0.112) / 0.05
			yy += (0.026 * sa * sa - 0.012 * maxf(ca, 0.0) + 0.014 * maxf(-ca, 0.0)) * u * u
		if y > 0.045 and r <= 0.112:
			var up := clampf((y - 0.045) / 0.08, 0.0, 1.0)
			var pinch := exp(-pow((absf(wrapf(a, -PI, PI)) - 0.62) / 0.3, 2.0)) * (1.0 if ca > 0.0 else 0.0)
			rr *= 1.0 - 0.16 * pinch * up
		var x := rr * sa
		var z := rr * ca * 1.06
		if r < 0.095 and y > 0.09:
			var top := clampf((0.095 - r) / 0.095, 0.0, 1.0)
			yy -= 0.03 * exp(-pow(x / 0.032, 2.0)) * smoothstep(0.0, 0.5, top) * (0.75 + 0.25 * ca)
		return Vector3(x, yy, z)
	# 1950s brim: ~5 cm all round (2 in; the 7.6 cm brim read as a sombrero on screen)
	var crown := [Vector2(0.162, 0.009), Vector2(0.152, 0.005), Vector2(0.132, 0.002), Vector2(0.114, 0.0),
		Vector2(0.108, 0.004), Vector2(0.106, 0.03), Vector2(0.102, 0.075), Vector2(0.096, 0.108),
		Vector2(0.084, 0.124), Vector2(0.06, 0.13), Vector2(0.03, 0.126), Vector2(0.0, 0.122)]
	var under := [Vector2(0.105, -0.004), Vector2(0.132, -0.004), Vector2(0.152, 0.0), Vector2(0.162, 0.006)]
	var band := [Vector2(0.1095, 0.003), Vector2(0.1085, 0.016), Vector2(0.1075, 0.03)]
	var out := [_lathe(crown, 48, shape), _lathe(under, 48, shape), _lathe(band, 48, shape)]
	_hat_meshes["fedora"] = out
	return out

## Fedora for Renzo and the men of 1954 (original geometry).
func add_hat(col: Color) -> void:
	var hat := Node3D.new()
	hat.name = "Fedora"
	var felt := StandardMaterial3D.new()
	felt.albedo_color = col
	felt.roughness = 0.88
	felt.cull_mode = BaseMaterial3D.CULL_DISABLED
	felt.rim_enabled = Person.forward_plus()
	felt.rim = 0.3
	felt.rim_tint = 0.8
	var ms := Person.fedora_meshes()
	for i in 3:
		var mi := MeshInstance3D.new()
		mi.mesh = ms[i]
		mi.material_override = felt if i < 2 else Mats.plain(Color(0.07, 0.055, 0.045), 0.55)
		hat.add_child(mi)
	_attach_head(hat, 0.072)

## Peaked patrolman's cap (original geometry).
func add_cap(col: Color) -> void:
	var cap := Node3D.new()
	cap.name = "PatrolCap"
	var cloth := StandardMaterial3D.new()
	cloth.albedo_color = col
	cloth.roughness = 0.8
	cloth.cull_mode = BaseMaterial3D.CULL_DISABLED
	var plain := func(r: float, y: float, a: float) -> Vector3:
		return Vector3(r * sin(a), y, r * cos(a) * 1.08)
	var crown := MeshInstance3D.new()
	crown.mesh = Person._lathe([Vector2(0.104, 0.0), Vector2(0.106, 0.04), Vector2(0.125, 0.085), Vector2(0.128, 0.095), Vector2(0.08, 0.1), Vector2(0.0, 0.1)], 40, plain)
	crown.material_override = cloth
	cap.add_child(crown)
	var visor := MeshInstance3D.new()
	var vm := BoxMesh.new()
	vm.size = Vector3(0.17, 0.008, 0.075)
	visor.mesh = vm
	visor.material_override = Mats.plain(Color(0.03, 0.03, 0.03), 0.2, 0.0, "visor")
	visor.position = Vector3(0, -0.004, 0.135)
	visor.rotation.x = 0.28
	cap.add_child(visor)
	var badge := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.032, 0.034, 0.008)
	badge.mesh = bm
	badge.material_override = Mats.plain(Color(0.8, 0.65, 0.3), 0.3, 1.0, "brass")
	badge.position = Vector3(0, 0.055, 0.118)
	badge.rotation.x = -0.35
	cap.add_child(badge)
	_attach_head(cap, 0.07)

## Wool flat cap (newsboy): low crown pulled forward over a short stiff peak (original geometry).
func add_flatcap(col: Color) -> void:
	var cap := Node3D.new()
	cap.name = "FlatCap"
	var wool := StandardMaterial3D.new()
	wool.albedo_color = col
	wool.roughness = 0.95
	wool.cull_mode = BaseMaterial3D.CULL_DISABLED
	var lean := func(r: float, y: float, a: float) -> Vector3:
		var ca := cos(a)
		var fwd := 0.035 * clampf(y / 0.07, 0.0, 1.0)
		var rr := r * (1.0 + 0.12 * clampf(y / 0.07, 0.0, 1.0) * maxf(ca, 0.0))
		return Vector3(rr * sin(a), y - 0.012 * maxf(ca, 0.0) * clampf(y / 0.07, 0.0, 1.0), rr * ca * 1.1 + fwd)
	var crown := MeshInstance3D.new()
	crown.mesh = Person._lathe([Vector2(0.104, 0.0), Vector2(0.11, 0.03), Vector2(0.112, 0.055), Vector2(0.09, 0.072), Vector2(0.0, 0.076)], 40, lean)
	crown.material_override = wool
	cap.add_child(crown)
	var peak := MeshInstance3D.new()
	var pm := BoxMesh.new()
	pm.size = Vector3(0.15, 0.007, 0.06)
	peak.mesh = pm
	peak.material_override = wool
	peak.position = Vector3(0, 0.004, 0.135)
	peak.rotation.x = 0.18
	cap.add_child(peak)
	_attach_head(cap, 0.07, -0.1)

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
	special("Sit")
	tree.advance(randf() * 6.0)
	_gait = "Sit"

## Knocked down (hit by a car, punched out): a real fall (Death clip, UAL), lies still, then gets up
## (LayToIdle) unless `secs` is huge (dead).
func knock_down(from_dir: Vector3, secs := 5.0) -> void:
	if down:
		return
	down = true
	_getting_up = false
	_down_t = secs
	upper = ""
	if has_clip("HitKnock") and randf() < 0.5:
		_act("HitKnock")
	if has_clip("Death"):
		special("Death")
	else:
		var away := from_dir
		away.y = 0
		var local := global_transform.basis.inverse() * away.normalized()
		var tw := create_tween()
		tw.tween_property(model, "rotation", Vector3(-PI * 0.47 * signf(local.z + 0.001), 0, 0), 0.45)

func _got_up() -> void:
	down = false
	_getting_up = false
	model.rotation = Vector3.ZERO
	model.position = Vector3.ZERO
	_state = ""
	_go("loco")
	_gait = ""
