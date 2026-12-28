class_name PolishTest
extends RefCounted
## Headless checks for the 2026-12-27 polish pass. godot --headless -- --shot pt_<name> --frames 99999
##   pt_hats   every avatar + fedora/cap/flat cap: band sits below the top of the skull, level, at rest and
##             while animating (prints HATTEST ... and HATTEST PASS/FAIL)
##   pt_walls  locals, story NPCs and Renzo for 40 s: reports anyone whose body is inside static geometry
##             (prints WALLTEST ... and WALLTEST PASS/FAIL)
##   pt_anims  retargeted combat/locomotion clips exist for both sexes (ANIMTEST PASS/FAIL)

static var f := 0
static var actors: Array = []
static var bad := 0
static var seen := {}

static func tick(w: Node, shot: String) -> void:
	f += 1
	match shot:
		"pt_hats":
			_hats(w)
		"pt_walls":
			_walls(w)
		"pt_anims":
			_anims(w)
		_:
			w.get_tree().quit()

# ------------------------------------------------------------------------------------------------ hats
static func _hats(w: Node) -> void:
	if f == 2:
		var avs := ["Business_Male_01", "Business_Male_02", "Business_Male_03", "Business_Male_04", "Business_Male_05", "Delivery_Male_01", "Male_Adult_02", "Male_Adult_03", "Male_Adult_14", "Police_Male_03", "Business_Female_01", "Female_Adult_04"]
		var k := 0
		for av in avs:
			for kind in ["fedora", "cap", "flat"]:
				var p := Person.new()
				w.add_child(p)
				p.position = Vector3(400 + k * 2.0, 0, 400)
				p.setup(av)
				match kind:
					"fedora":
						p.add_hat(Color(0.2, 0.18, 0.16))
					"cap":
						p.add_cap(Color(0.1, 0.12, 0.2))
					_:
						p.add_flatcap(Color(0.3, 0.26, 0.2))
				actors.append([p, kind])
				k += 1
	if f == 40 or f == 41:
		# f 40: animating (Idle); f 41: reset to rest
		for e in actors:
			var p: Person = e[0]
			if f == 41:
				p.anim.stop()
				p.skel.reset_bone_poses()
				p.skel.force_update_all_bone_transforms()
			var att: BoneAttachment3D = null
			for c in p.skel.get_children():
				if c is BoneAttachment3D and c.name.begins_with("HeadWear"):
					att = c
			if att == null:
				print("HATTEST ", p.avatar, " ", e[1], " no attachment")
				bad += 1
				continue
			var hat: Node3D = att.get_child(0)
			var head := p.skel.global_transform * p.skel.get_bone_global_pose(p.skel.find_bone("Bip01_Head"))
			var hx := head * hat.transform
			var fit := Person.head_fit(p.avatar)
			var top: Array = fit["top"]
			var top_w := p.global_transform * Vector3(float(top[0]), float(top[1]), float(top[2]))
			# top of the skull follows the head in animation: carry it through the head bone's motion
			var head_rest := p.skel.global_transform * p.skel.get_bone_global_rest(p.skel.find_bone("Bip01_Head"))
			var top_now := head * (head_rest.affine_inverse() * top_w)
			var below := top_now.y - hx.origin.y
			var tilt := rad_to_deg(hx.basis.y.normalized().angle_to(Vector3.UP))
			var ok := below > 0.04 and below < 0.11 and tilt < (12.0 if f == 41 else 25.0)
			if not ok:
				bad += 1
			if f == 41 or not ok:
				print("HATTEST %s %s %s band %.3f m below skull top, tilt %.1f deg, width %.3f %s" % ["rest" if f == 41 else "anim", p.avatar, e[1], below, tilt, float(fit["width"]), "ok" if ok else "BAD"])
	if f == 42:
		print("HATTEST ", "PASS" if bad == 0 else "FAIL %d" % bad)
		w.get_tree().quit()

# ------------------------------------------------------------------------------------------------ walls
static func _inside(space: PhysicsDirectSpaceState3D, p: Vector3, exclude: Array) -> Object:
	var q := PhysicsShapeQueryParameters3D.new()
	var sh := SphereShape3D.new()
	sh.radius = 0.12
	q.shape = sh
	q.transform = Transform3D(Basis.IDENTITY, p)
	q.collision_mask = 1
	q.exclude = exclude
	for hit in space.intersect_shape(q, 8):
		var c: Object = hit["collider"]
		if c is StaticBody3D and not (c is AnimatableBody3D):
			return c
	return null

static func _walls(w: Node) -> void:
	if f == 4 and OS.get_cmdline_user_args().has("--probe"):
		var space0: PhysicsDirectSpaceState3D = (w as Node3D).get_world_3d().direct_space_state
		for pp in [Vector3(31, 1.15, 21), Vector3(-9, 1.15, 7.5), Vector3(30, 1.15, 19)]:
			var q := PhysicsShapeQueryParameters3D.new()
			var sh := SphereShape3D.new()
			sh.radius = 0.12
			q.shape = sh
			q.transform = Transform3D(Basis.IDENTITY, pp)
			for hit in space0.intersect_shape(q, 8):
				var co: CollisionObject3D = hit["collider"]
				var own := co.shape_find_owner(int(hit["shape"]))
				var node = co.shape_owner_get_owner(own)
				var shp: Shape3D = co.shape_owner_get_shape(own, 0)
				print("WALLPROBE ", pp, " ", co.name, " ", node.name if node else "", " ", (node as Node3D).global_position if node is Node3D else Vector3.ZERO, " ", (shp as BoxShape3D).size if shp is BoxShape3D else shp)
	if f == 5:
		for p in w.get("peds"):
			actors.append(p)
		actors.append(w.get("player"))
		# Renzo walks a loop through the block for the whole test
		Input.action_press("move_forward")
	var pl: Node3D = w.get("player")
	if f % 90 == 0 and pl:
		pl.set("yaw", float(pl.get("yaw")) + 1.3)
	if f > 5 and f % 6 == 0:
		var space: PhysicsDirectSpaceState3D = (w as Node3D).get_world_3d().direct_space_state
		for a in actors:
			if not is_instance_valid(a):
				continue
			var n: Node3D = a
			if not n.is_visible_in_tree():
				continue
			var ex: Array = [(n as CollisionObject3D).get_rid()] if n is CollisionObject3D else []
			var c := _inside(space, n.global_position + Vector3(0, 1.0, 0), ex)
			if c:
				var key := "%s@%d,%d" % [n.name, int(n.global_position.x), int(n.global_position.z)]
				if not seen.has(key):
					seen[key] = true
					bad += 1
					print("WALLTEST inside: %s %s at %s in %s (%s)" % [n.get_class(), n.name, n.global_position, (c as Node).name, (c as Node).get_parent().name if (c as Node).get_parent() else ""])
	if f == 2400:
		Input.action_release("move_forward")
		print("WALLTEST actors %d, events %d" % [actors.size(), bad])
		print("WALLTEST ", "PASS" if bad == 0 else "FAIL %d" % bad)
		w.get_tree().quit()

# ------------------------------------------------------------------------------------------------ anims
static func _anims(w: Node) -> void:
	if f == 3:
		var need := ["Idle", "Walk", "Run", "PistolIdle", "PistolAim", "PistolShoot", "PunchJab", "PunchCross", "HitChest", "HitHead", "Death", "CrouchIdle", "CrouchWalk", "SitIdle", "Guard"]
		for av in ["Business_Male_01", "Business_Female_01"]:
			var p := Person.new()
			w.add_child(p)
			p.position = Vector3(400, 0, 420)
			p.setup(av)
			for n in need:
				if not p.has_clip(n):
					bad += 1
					print("ANIMTEST missing ", av, " ", n)
			actors.append(p)
	if f == 4:
		var p: Person = actors[0]
		p.play_once("PistolAim")
	if f == 30:
		var p: Person = actors[0]
		var sk := p.skel
		var hand := sk.global_transform * sk.get_bone_global_pose(sk.find_bone("Bip01_R_Hand")).origin
		var sh := sk.global_transform * sk.get_bone_global_pose(sk.find_bone("Bip01_R_UpperArm")).origin
		var fwd := (hand - sh)
		print("ANIMTEST PistolAim hand-shoulder %s (len %.2f, forward z %.2f, up %.2f)" % [fwd, fwd.length(), fwd.z, fwd.y])
		if fwd.z < 0.3:
			bad += 1
			print("ANIMTEST aim arm not forward")
		print("ANIMTEST ", "PASS" if bad == 0 else "FAIL %d" % bad)
		w.get_tree().quit()
