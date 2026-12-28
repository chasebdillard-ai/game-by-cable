extends RefCounted
## Tyre marks (2026-12-27 polish): short dark rubber strips dropped under a sliding wheel (VehicleWheel3D
## skid info), a shared pool of 240 quads in one MultiMesh that fade as they are reused, plus a squeal.

const N := 240
static var _mm: MultiMesh
static var _mmi: MultiMeshInstance3D
static var _i := 0
static var _last := {}           # wheel id -> last mark position
static var _squeal_t := {}

static func _ensure(world: Node) -> void:
	if _mmi and is_instance_valid(_mmi):
		return
	_mm = MultiMesh.new()
	_mm.transform_format = MultiMesh.TRANSFORM_3D
	_mm.use_colors = true
	var q := QuadMesh.new()
	q.size = Vector2(0.2, 1.0)
	q.orientation = PlaneMesh.FACE_Y
	_mm.mesh = q
	_mm.instance_count = N
	_mm.visible_instance_count = N
	for k in N:
		_mm.set_instance_transform(k, Transform3D(Basis.IDENTITY.scaled(Vector3(0.001, 0.001, 0.001)), Vector3(0, -100, 0)))
		_mm.set_instance_color(k, Color(0, 0, 0, 0))
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.vertex_color_use_as_albedo = true
	m.albedo_color = Color(0.04, 0.035, 0.03, 1.0)
	m.roughness = 0.9
	_mmi = MultiMeshInstance3D.new()
	_mmi.name = "SkidMarks"
	_mmi.multimesh = _mm
	_mmi.material_override = m
	_mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world.add_child(_mmi)

static func mark(car: Node3D, w: VehicleWheel3D) -> void:
	var world := car.get_parent()
	_ensure(world)
	var id := w.get_instance_id()
	var p := w.global_position - Vector3(0, w.wheel_radius - 0.02, 0)
	var prev: Vector3 = _last.get(id, p)
	_last[id] = p
	var d := p - prev
	d.y = 0
	if d.length() < 0.25 or d.length() > 3.0:
		return
	var mid := (p + prev) * 0.5
	var dz := d.normalized()
	var b := Basis(Vector3.UP.cross(dz).normalized(), Vector3.UP, dz * d.length())
	_mm.set_instance_transform(_i, Transform3D(b, mid))
	_mm.set_instance_color(_i, Color(1, 1, 1, 0.55 * (1.0 - w.get_skidinfo())))
	_i = (_i + 1) % N
	# squeal (at most every 0.35 s per car)
	var now := Time.get_ticks_msec() / 1000.0
	if now - float(_squeal_t.get(car.get_instance_id(), 0.0)) > 0.35:
		_squeal_t[car.get_instance_id()] = now
		Sfx.play(world, "skid", p, -10.0)
