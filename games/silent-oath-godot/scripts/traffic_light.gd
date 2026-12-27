class_name TrafficLight3D
extends Node3D
## A 1950s cast-iron signal post with a three-lens head (original geometry). Lenses face local +Z.

var axis := 0
var _lens := {}
var _state := ""
static var _mats := {}

static func _lens_mat(col: Color, on: bool) -> StandardMaterial3D:
	var k := "%s_%s" % [col.to_html(), on]
	if _mats.has(k):
		return _mats[k]
	var m := StandardMaterial3D.new()
	m.albedo_color = col.darkened(0.75) if not on else col
	m.roughness = 0.2
	if on:
		m.emission_enabled = true
		m.emission = col
		m.emission_energy_multiplier = 4.0
	_mats[k] = m
	return m

func _ready() -> void:
	var iron := Mats.plain(Color(0.16, 0.19, 0.16), 0.45, 0.6, "signal_iron")
	var post := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.06
	cm.bottom_radius = 0.09
	cm.height = 3.3
	cm.radial_segments = 12
	post.mesh = cm
	post.material_override = iron
	post.position.y = 1.65
	add_child(post)
	var head := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.34, 1.0, 0.3)
	head.mesh = bm
	head.material_override = iron
	head.position = Vector3(0, 3.0, 0)
	add_child(head)
	var lm := SphereMesh.new()
	lm.radius = 0.1
	lm.height = 0.2
	lm.radial_segments = 12
	lm.rings = 6
	var cols := {"red": Color(1.0, 0.12, 0.06), "yellow": Color(1.0, 0.62, 0.08), "green": Color(0.2, 1.0, 0.45)}
	var y := 3.32
	for k in ["red", "yellow", "green"]:
		var l := MeshInstance3D.new()
		l.mesh = lm
		l.position = Vector3(0, y, 0.15)
		l.scale = Vector3(1, 1, 0.5)
		l.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(l)
		_lens[k] = [l, cols[k]]
		# visor
		var v := MeshInstance3D.new()
		var vm := BoxMesh.new()
		vm.size = Vector3(0.26, 0.02, 0.16)
		v.mesh = vm
		v.material_override = iron
		v.position = Vector3(0, y + 0.12, 0.22)
		add_child(v)
		y -= 0.32
	var col := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var sh := CylinderShape3D.new()
	sh.radius = 0.1
	sh.height = 3.3
	cs.shape = sh
	cs.position.y = 1.65
	col.add_child(cs)
	add_child(col)
	show_state("red")

func show_state(s: String) -> void:
	if s == _state:
		return
	_state = s
	for k in _lens:
		var e: Array = _lens[k]
		(e[0] as MeshInstance3D).material_override = _lens_mat(e[1], k == s)
