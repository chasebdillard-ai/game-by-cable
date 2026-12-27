class_name Combat
extends RefCounted
## Weapons and hits, shared by Renzo and every armed NPC. Hitscan with spread; muzzle flash light and a
## short tracer; damage falls off with range. Original procedural gun meshes (no third-party models).

const WEAPONS := {
	"fists":    {"name": "Fists", "dmg": 14.0, "range": 1.5, "rate": 0.55, "spread": 0.0, "pellets": 1, "mag": 0},
	"revolver": {"name": "Revolver", "dmg": 34.0, "range": 60.0, "rate": 0.45, "spread": 0.012, "pellets": 1, "mag": 6},
	"shotgun":  {"name": "Pump shotgun", "dmg": 13.0, "range": 22.0, "rate": 0.95, "spread": 0.06, "pellets": 8, "mag": 6},
	"tommy":    {"name": "Drum-fed SMG", "dmg": 17.0, "range": 45.0, "rate": 0.09, "spread": 0.03, "pellets": 1, "mag": 50},
	# Oath Keeper Pack: nickel .38 with ivory grips and the family crest (hideout weapon locker, scripts/oath_pack.gd)
	"engraved38": {"name": "Engraved .38", "dmg": 36.0, "range": 62.0, "rate": 0.42, "spread": 0.009, "pellets": 1, "mag": 6, "sfx": "revolver"},
}

## Fire one shot from `from` toward `dir`. `shooter` is excluded. Returns the first collider hit (or null).
static func fire(world: Node3D, shooter: CollisionObject3D, weapon: String, from: Vector3, dir: Vector3, extra_spread := 0.0) -> Object:
	var w: Dictionary = WEAPONS[weapon]
	var space := world.get_world_3d().direct_space_state
	var first: Object = null
	for k in int(w["pellets"]):
		var sp: float = w["spread"] + extra_spread
		var d := (dir + Vector3(randf_range(-sp, sp), randf_range(-sp, sp), randf_range(-sp, sp))).normalized()
		var to: Vector3 = from + d * float(w["range"])
		var q := PhysicsRayQueryParameters3D.create(from, to, 0xFFFFFFFF, [shooter.get_rid()] if shooter else [])
		var hit := space.intersect_ray(q)
		var end := to
		if hit:
			end = hit["position"]
			var c: Object = hit["collider"]
			var dist := from.distance_to(end)
			var dmg: float = w["dmg"] * clampf(1.2 - dist / float(w["range"]), 0.35, 1.0)
			_apply(world, c, dmg, from, end, shooter)
			if first == null:
				first = c
		if k == 0 or randf() < 0.3:
			_tracer(world, from, end)
	Sfx.play(world, String(w.get("sfx", weapon)), from)
	_flash(world, from + dir * 0.4)
	world.call("danger", from, 30.0)
	return first

static func _apply(world: Node3D, c: Object, dmg: float, from: Vector3, at: Vector3, shooter: Object) -> void:
	if c is StoryNPC:
		(c as StoryNPC).hurt(dmg, from, shooter)
	elif c is Player:
		(c as Player).hurt(dmg, from)
	elif c is Pedestrian:
		(c as Pedestrian).hit_by((at - from).normalized(), 9.0)
		world.call("ped_shot", c, shooter)
	elif c is Officer:
		world.call("officer_shot", c, shooter)
	elif c is Car:
		(c as Car).damage(dmg * 0.35)
	elif c is TrafficCar:
		pass
	elif c.has_method("on_shot"):
		c.call("on_shot")

## Melee: everything hittable in a short cone in front of `who`.
static func punch(world: Node3D, who: Node3D, fwd: Vector3, dmg: float) -> bool:
	var hit_any := false
	var origin := who.global_position + Vector3(0, 1.2, 0)
	var targets: Array = world.call("hittables")
	for t in targets:
		if t == who or not is_instance_valid(t):
			continue
		var d: Vector3 = (t as Node3D).global_position - who.global_position
		d.y = 0
		if d.length() < 1.55 and d.normalized().dot(fwd) > 0.45:
			hit_any = true
			if t is StoryNPC:
				(t as StoryNPC).hurt(dmg, origin, who)
			elif t is Player:
				(t as Player).hurt(dmg, origin)
			elif t is Pedestrian:
				(t as Pedestrian).hit_by(fwd, 4.0)
				world.call("ped_punched", t)
	Sfx.play(world, "punch" if hit_any else "click", origin, -2.0 if hit_any else -12.0)
	return hit_any

static func _flash(world: Node3D, p: Vector3) -> void:
	var l := OmniLight3D.new()
	l.light_color = Color(1.0, 0.78, 0.45)
	l.light_energy = 6.0
	l.omni_range = 6.0
	world.add_child(l)
	l.global_position = p
	var tw := l.create_tween()
	tw.tween_property(l, "light_energy", 0.0, 0.06)
	tw.tween_callback(l.queue_free)

static var _tracer_mat: StandardMaterial3D
static func _tracer(world: Node3D, a: Vector3, b: Vector3) -> void:
	if _tracer_mat == null:
		_tracer_mat = StandardMaterial3D.new()
		_tracer_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_tracer_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_tracer_mat.albedo_color = Color(1.0, 0.85, 0.55, 0.5)
	var m := MeshInstance3D.new()
	var bm := BoxMesh.new()
	var L := a.distance_to(b)
	bm.size = Vector3(0.012, 0.012, L)
	m.mesh = bm
	m.material_override = _tracer_mat
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world.add_child(m)
	m.global_transform = Transform3D(Basis.looking_at((b - a).normalized() if L > 0.01 else Vector3.FORWARD, Vector3.UP if absf((b - a).normalized().y) < 0.99 else Vector3.RIGHT), (a + b) * 0.5)
	var tw := m.create_tween()
	tw.tween_interval(0.05)
	tw.tween_callback(m.queue_free)

## A small period revolver / shotgun / SMG built from boxes and cylinders (original geometry).
## Point of each gun mesh that sits in the right palm.
static func grip(kind: String) -> Vector3:
	match kind:
		"shotgun":
			return Vector3(0, -0.01, -0.1)
		"tommy":
			return Vector3(0, -0.02, -0.08)
	return Vector3(0, -0.03, -0.04)

static func gun_mesh(kind: String) -> Node3D:
	var root := Node3D.new()
	var steel := Mats.plain(Color(0.08, 0.08, 0.09), 0.35, 0.9, "gunsteel")
	var wood := Mats.plain(Color(0.32, 0.18, 0.09), 0.55, 0.0, "gunwood")
	var parts := []
	match kind:
		"revolver":
			parts = [[steel, Vector3(0, 0.03, 0.09), Vector3(0.022, 0.022, 0.16)], [steel, Vector3(0, 0.025, 0.0), Vector3(0.04, 0.045, 0.05)], [wood, Vector3(0, -0.03, -0.04), Vector3(0.03, 0.08, 0.035)]]
		"shotgun":
			parts = [[steel, Vector3(0, 0.03, 0.3), Vector3(0.028, 0.028, 0.6)], [wood, Vector3(0, 0.0, 0.2), Vector3(0.04, 0.04, 0.18)], [wood, Vector3(0, -0.01, -0.2), Vector3(0.04, 0.08, 0.3)]]
		"tommy":
			parts = [[steel, Vector3(0, 0.03, 0.2), Vector3(0.03, 0.03, 0.36)], [steel, Vector3(0, -0.04, 0.1), Vector3(0.11, 0.11, 0.04)], [wood, Vector3(0, -0.01, -0.18), Vector3(0.04, 0.07, 0.28)], [wood, Vector3(0, -0.05, 0.26), Vector3(0.03, 0.07, 0.04)]]
		"engraved38":
			var nickel := Mats.plain(Color(0.78, 0.78, 0.76), 0.16, 1.0, "gunnickel")
			var ivory := Mats.plain(Color(0.92, 0.88, 0.78), 0.35, 0.0, "gunivory")
			var gold := Mats.plain(Color(0.86, 0.68, 0.3), 0.25, 1.0, "guncrest")
			parts = [[nickel, Vector3(0, 0.03, 0.09), Vector3(0.022, 0.022, 0.16)], [nickel, Vector3(0, 0.03, 0.015), Vector3(0.034, 0.012, 0.03)], [nickel, Vector3(0, 0.025, 0.0), Vector3(0.042, 0.046, 0.05)],
				[nickel, Vector3(0, -0.005, 0.02), Vector3(0.012, 0.02, 0.04)], [ivory, Vector3(0, -0.03, -0.04), Vector3(0.032, 0.08, 0.036)],
				[gold, Vector3(0.0175, -0.025, -0.04), Vector3(0.002, 0.022, 0.018)], [gold, Vector3(-0.0175, -0.025, -0.04), Vector3(0.002, 0.022, 0.018)],
				[gold, Vector3(0.0215, 0.025, 0.0), Vector3(0.002, 0.03, 0.036)], [gold, Vector3(-0.0215, 0.025, 0.0), Vector3(0.002, 0.03, 0.036)]]
	for p in parts:
		var m := MeshInstance3D.new()
		var b := BoxMesh.new()
		b.size = p[2]
		m.mesh = b
		m.material_override = p[0]
		m.position = p[1]
		root.add_child(m)
	return root
