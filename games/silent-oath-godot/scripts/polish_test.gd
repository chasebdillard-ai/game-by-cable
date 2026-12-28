class_name PolishTest
extends RefCounted
## Headless checks for the 2026-12-27 polish pass. godot --headless -- --shot pt_<name> --frames 99999
##   pt_hats   every avatar + fedora/cap/flat cap: band sits below the top of the skull, level, at rest and
##             while animating (prints HATTEST ... and HATTEST PASS/FAIL)
##   pt_walls  locals, story NPCs and Renzo for 40 s: reports anyone whose body is inside static geometry
##             (prints WALLTEST ... and WALLTEST PASS/FAIL)
##   pt_anims  retargeted combat/locomotion clips exist for both sexes (ANIMTEST PASS/FAIL)
##   pt_roll   every car model on a test pad: full-lock turn at ~70 km/h, handbrake flick, slalom, and a 15 cm
##             kerb hit at 45 km/h / 30 deg; FAIL if any car rolls past 45 deg (ROLLTEST ... PASS/FAIL)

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
		"pt_roll":
			_roll(w)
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

# ------------------------------------------------------------------------------------------------ roll
## Test pad far below the city (y = -300). Each model gets its own lane; all run the same script at once.
const ROLL_MODELS := ["1950s-sedan", "classic-car", "1950s-roadster", "1950s-station-wagon", "1950s-pickup-truck", "delivery-truck", "limousine", "armored-truck", "tailfin-convertible", "luxury-coupe", "forties-convertible", "lead-sled", "two-tone-hardtop", "cinquina", "motocarro"]
static var cars: Array = []
static var tt := 0.0
static var legacy := false
static func _roll(w: Node) -> void:
	var Y := -300.0
	if f == 2:
		var pad := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var bx := BoxShape3D.new()
		bx.size = Vector3(1400, 1, 1400)
		cs.shape = bx
		pad.add_child(cs)
		w.add_child(pad)
		pad.global_position = Vector3(0, Y - 0.5, 0)
		for i in ROLL_MODELS.size():
			# turn lane
			var c := Car.new()
			c.model_name = ROLL_MODELS[i]
			c.test_drive = true
			w.add_child(c)
			c.global_transform = Transform3D(Basis.IDENTITY, Vector3(-600 + i * 80.0, Y + 0.2, -500))
			cars.append([c, "turn"])
			# kerb lane: a 15 cm kerb 40 m ahead, met at 30 deg
			var k := Car.new()
			k.model_name = ROLL_MODELS[i]
			k.test_drive = true
			w.add_child(k)
			k.global_transform = Transform3D(Basis(Vector3.UP, deg_to_rad(30)), Vector3(-600 + i * 80.0, Y + 0.2, 200))
			var kb := StaticBody3D.new()
			var kcs := CollisionShape3D.new()
			var kbx := BoxShape3D.new()
			kbx.size = Vector3(60, 0.15, 30)
			kcs.shape = kbx
			kb.add_child(kcs)
			w.add_child(kb)
			kb.global_position = Vector3(-600 + i * 80.0, Y + 0.075, 200 + 40 + 15)
			cars.append([k, "kerb"])
		return
	if f < 2:
		return
	if f == 3:
		# --legacyroll: the suspension as it was before the anti-roll fix, for a before/after
		legacy = OS.get_cmdline_user_args().has("--legacyroll")
		if legacy:
			for e in cars:
				var c: Car = e[0]
				c.anti_roll = false
				c.center_of_mass.y = c.center_of_mass.y / 0.2 * 0.28
				for vw in c.find_children("*", "VehicleWheel3D", false, false):
					(vw as VehicleWheel3D).wheel_roll_influence = 0.12
					(vw as VehicleWheel3D).wheel_friction_slip = 3.1 if String(vw.name).begins_with("wheel_f") else 2.9
	tt += w.get_process_delta_time()
	var t := tt
	for e in cars:
		var c: Car = e[0]
		var sp := c.linear_velocity.length()
		if e[1] == "turn":
			if t < 6.0:
				c.test_input = Vector3(1.0 if sp < 19.5 else 0.0, 0, 0)        # build up to ~70 km/h
			elif t < 10.0:
				c.test_input = Vector3(1.0 if sp < 19.5 else 0.3, 0, 1.0)      # full lock, foot down
			elif t < 10.6:
				c.test_input = Vector3(0, 1.0, -1.0)                           # handbrake flick the other way
			elif t < 12.0:
				c.test_input = Vector3(1.0, 0, 0)
			elif t < 18.0:
				c.test_input = Vector3(1.0 if sp < 19.5 else 0.0, 0, 1.0 if fmod(t, 1.2) < 0.6 else -1.0)   # slalom
			else:
				c.test_input = Vector3(0, 0.5, 0)
		else:
			c.test_input = Vector3(1.0 if sp < 12.5 else 0.0, 0, 0)              # ~45 km/h into the kerb
	if t >= 20.0 and t - w.get_process_delta_time() < 20.0:
		var worst := 0.0
		var fails := 0
		for e in cars:
			var c: Car = e[0]
			var deg := rad_to_deg(c.max_roll)
			var up := c.global_transform.basis.y.y
			var ok := deg < 45.0 and up > 0.7
			if not ok:
				fails += 1
			worst = maxf(worst, deg)
			print("ROLLTEST %-20s %-4s max roll %5.1f deg, upright %.2f %s" % [c.model_name, e[1], deg, up, "ok" if ok else "FLIPPED"])
		print("ROLLTEST worst %.1f deg%s" % [worst, " (legacy suspension)" if legacy else ""])
		print("ROLLTEST PASS" if fails == 0 else "ROLLTEST FAIL %d" % fails)
		w.get_tree().quit()
