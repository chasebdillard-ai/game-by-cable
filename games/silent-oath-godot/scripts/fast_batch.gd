class_name FastBatch
extends MeshBatch
## MeshBatch with packed arrays instead of SurfaceTool (several times faster to fill from GDScript), an
## origin (vertices are stored relative to it, so each streamed city chunk's MeshInstance sits at its own
## centre: frustum culling and visibility ranges work per chunk), optional vertex colours (per-building
## facade tint) and free-form quads with explicit UVs (facade tiles). Used by CityBuilder; Street/District/
## Landmarks kits write into it through the inherited box()/quad() API.

var origin := Vector3.ZERO
var vis_end := 0.0          # visibility_range_end for committed meshes (0 = always)
var vis_begin := 0.0
var cast_shadows := true
var _s := {}                # key -> _Surf
static var verts_total := 0     # vertices committed by every FastBatch (stats)

## One surface being filled. Packed arrays live as members of an object: a packed array taken out of a
## Dictionary is a copy-on-write copy, so appending to it never reached the batch (empty city meshes).
class _Surf:
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedFloat32Array()
	var uv := PackedVector2Array()
	var c := PackedColorArray()
	var mat: Material

func _surf(key: String, mat: Material) -> _Surf:
	if not _s.has(key):
		var sf := _Surf.new()
		sf.mat = mat
		_s[key] = sf
	return _s[key]

func is_empty() -> bool:
	return _s.is_empty()

func _push(s: _Surf, p: Vector3, n: Vector3, t: Vector3, uv: Vector2, c: Color) -> void:
	s.v.append(p - origin)
	s.n.append(n)
	s.t.append(t.x)
	s.t.append(t.y)
	s.t.append(t.z)
	s.t.append(1.0)
	s.uv.append(uv)
	s.c.append(c)

func box(key: String, mat: Material, xf: Transform3D, c: Vector3, s: Vector3, uv_scale := 1.0, skip_faces := []) -> void:
	var sf := _surf(key, mat)
	var h := s * 0.5
	var basis := xf.basis
	for f in _FACES:
		if skip_faces.has(f[3]):
			continue
		var n: Vector3 = f[0]
		var u: Vector3 = f[1]
		var v: Vector3 = f[2]
		var hn: float = absf(n.dot(h))
		var hu: float = absf(u.dot(h))
		var hv: float = absf(v.dot(h))
		var center := c + n * hn
		var p0 := center - u * hu - v * hv
		var p1 := center + u * hu - v * hv
		var p2 := center + u * hu + v * hv
		var p3 := center - u * hu + v * hv
		var uv0 := Vector2(0, 0)
		var uv1 := Vector2(hu * 2.0, 0) * uv_scale
		var uv2 := Vector2(hu * 2.0, hv * 2.0) * uv_scale
		var uv3 := Vector2(0, hv * 2.0) * uv_scale
		var wn := (basis * n).normalized()
		var wt := (basis * u).normalized()
		var q := [xf * p0, xf * p1, xf * p2, xf * p3]
		var uvs := [uv0, uv1, uv2, uv3]
		for i in _IDX:
			_push(sf, q[i], wn, wt, uvs[i], Color.WHITE)

const _IDX := [0, 1, 2, 0, 2, 3]
const _FACES := [
	[Vector3(0, 0, 1), Vector3(1, 0, 0), Vector3(0, -1, 0), "pz"],
	[Vector3(0, 0, -1), Vector3(-1, 0, 0), Vector3(0, -1, 0), "nz"],
	[Vector3(1, 0, 0), Vector3(0, 0, -1), Vector3(0, -1, 0), "px"],
	[Vector3(-1, 0, 0), Vector3(0, 0, 1), Vector3(0, -1, 0), "nx"],
	[Vector3(0, 1, 0), Vector3(1, 0, 0), Vector3(0, 0, 1), "py"],
	[Vector3(0, -1, 0), Vector3(1, 0, 0), Vector3(0, 0, -1), "ny"],
]

func quad(key: String, mat: Material, xf: Transform3D, c: Vector3, u: Vector3, v: Vector3) -> void:
	var sf := _surf(key, mat)
	var p := [c - u + v, c + u + v, c + u - v, c - u - v]
	var uv := [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1)]
	var wn := (xf.basis * u.cross(v)).normalized()
	var wt := (xf.basis * u).normalized()
	for i in _IDX:
		_push(sf, xf * (p[i] as Vector3), wn, wt, uv[i], Color.WHITE)

## World-space quad p0 (top-left), p1 (top-right), p2 (bottom-right), p3 (bottom-left) with its own UVs.
func quad_uv(key: String, mat: Material, p0: Vector3, p1: Vector3, p2: Vector3, p3: Vector3, uv0: Vector2, uv1: Vector2, uv2: Vector2, uv3: Vector2, col := Color.WHITE) -> void:
	var sf := _surf(key, mat)
	var n := (p3 - p0).cross(p1 - p0).normalized()
	var t := (p1 - p0).normalized()
	var q := [p0, p1, p2, p3]
	var uvs := [uv0, uv1, uv2, uv3]
	for i in _IDX:
		_push(sf, q[i], n, t, uvs[i], col)

## Triangle (clockwise seen from the front, Godot's front face), planar UVs from world XZ (roofs, terrain).
func tri(key: String, mat: Material, a: Vector3, b: Vector3, c: Vector3, uv_scale := 1.0, col := Color.WHITE) -> void:
	var sf := _surf(key, mat)
	var n := (c - a).cross(b - a).normalized()
	var t := (b - a).normalized()
	for p in [a, b, c]:
		_push(sf, p, n, t, Vector2((p as Vector3).x, (p as Vector3).z) * uv_scale, col)

func commit(parent: Node3D, name_prefix := "batch", shadows := true) -> Array:
	var out := []
	for key in _s:
		var sf: _Surf = _s[key]
		if sf.v.is_empty():
			continue
		verts_total += sf.v.size()
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = sf.v
		arr[Mesh.ARRAY_NORMAL] = sf.n
		arr[Mesh.ARRAY_TANGENT] = sf.t
		arr[Mesh.ARRAY_TEX_UV] = sf.uv
		arr[Mesh.ARRAY_COLOR] = sf.c
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		mesh.surface_set_material(0, sf.mat)
		var mi := MeshInstance3D.new()
		mi.name = "%s_%s" % [name_prefix, key]
		mi.mesh = mesh
		mi.position = origin
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if (shadows and cast_shadows) else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.gi_mode = GeometryInstance3D.GI_MODE_DISABLED if (key.begins_with("linen") or key.begins_with("rope") or key.begins_with("leaf")) else GeometryInstance3D.GI_MODE_STATIC
		if vis_end > 0.0:
			mi.visibility_range_end = vis_end
			mi.visibility_range_end_margin = 25.0
			mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
		if vis_begin > 0.0:
			mi.visibility_range_begin = vis_begin
			mi.visibility_range_begin_margin = 25.0
		parent.add_child(mi)
		out.append(mi)
	_s.clear()
	return out
