class_name MeshBatch
extends RefCounted
## Merges many boxes/quads into one ArrayMesh per material so a whole street block draws in a
## handful of draw calls (needed for phones and for the software renderer used for screenshots).

var _tools := {}      # key -> SurfaceTool
var _mats := {}       # key -> Material

func _st(key: String, mat: Material) -> SurfaceTool:
	if not _tools.has(key):
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		_tools[key] = st
		_mats[key] = mat
	return _tools[key]

## Axis-aligned box in the frame `xf` (centre `c`, size `s`). UVs are in metres * uv_scale
## (box-mapped per face) so tiling textures stay continuous.
func box(key: String, mat: Material, xf: Transform3D, c: Vector3, s: Vector3, uv_scale := 1.0, skip_faces := []) -> void:
	var st := _st(key, mat)
	var h := s * 0.5
	# face: normal, u axis, v axis (v points down so textures are upright)
	var faces := [
		[Vector3(0, 0, 1), Vector3(1, 0, 0), Vector3(0, -1, 0), "pz"],
		[Vector3(0, 0, -1), Vector3(-1, 0, 0), Vector3(0, -1, 0), "nz"],
		[Vector3(1, 0, 0), Vector3(0, 0, -1), Vector3(0, -1, 0), "px"],
		[Vector3(-1, 0, 0), Vector3(0, 0, 1), Vector3(0, -1, 0), "nx"],
		[Vector3(0, 1, 0), Vector3(1, 0, 0), Vector3(0, 0, 1), "py"],
		[Vector3(0, -1, 0), Vector3(1, 0, 0), Vector3(0, 0, -1), "ny"],
	]
	var basis := xf.basis
	for f in faces:
		if skip_faces.has(f[3]):
			continue
		var n: Vector3 = f[0]
		var u: Vector3 = f[1]
		var v: Vector3 = f[2]
		var hn: float = absf(n.dot(h))
		var hu: float = absf(u.dot(h))
		var hv: float = absf(v.dot(h))
		var center := c + n * hn
		var corners := [center - u * hu - v * hv, center + u * hu - v * hv, center + u * hu + v * hv, center - u * hu + v * hv]
		var uvs := []
		for p in corners:
			var lu: float = ((p as Vector3) - c).dot(u) + hu
			var lv: float = ((p as Vector3) - c).dot(v) + hv
			uvs.append(Vector2(lu, lv) * uv_scale)
		var wn := (basis * n).normalized()
		var wt := (basis * u).normalized()
		var idx := [0, 1, 2, 0, 2, 3]
		for i in idx:
			st.set_normal(wn)
			st.set_tangent(Plane(wt, 1.0))
			st.set_uv(uvs[i])
			st.add_vertex(xf * (corners[i] as Vector3))

## Quad centred at `c`; `u` points to the viewer's right, `v` up (both half-extents). Normal = u x v. UV 0..1.
func quad(key: String, mat: Material, xf: Transform3D, c: Vector3, u: Vector3, v: Vector3) -> void:
	var st := _st(key, mat)
	var p := [c - u + v, c + u + v, c + u - v, c - u - v]
	var uv := [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1)]
	var wn := (xf.basis * u.cross(v)).normalized()
	var wt := (xf.basis * u).normalized()
	for i in [0, 1, 2, 0, 2, 3]:
		st.set_normal(wn)
		st.set_tangent(Plane(wt, 1.0))
		st.set_uv(uv[i])
		st.add_vertex(xf * (p[i] as Vector3))

func commit(parent: Node3D, name_prefix := "batch", shadows := true) -> Array:
	var out := []
	for key in _tools:
		var st: SurfaceTool = _tools[key]
		var mesh := st.commit()
		if mesh.get_surface_count() == 0:
			continue
		mesh.surface_set_material(0, _mats[key])
		var mi := MeshInstance3D.new()
		mi.name = "%s_%s" % [name_prefix, key]
		mi.mesh = mesh
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		# thin cloth/rope: keep it out of the SDFGI bake (it self-occludes there and turns black)
		mi.gi_mode = GeometryInstance3D.GI_MODE_DISABLED if (key.begins_with("linen") or key.begins_with("rope")) else GeometryInstance3D.GI_MODE_STATIC
		parent.add_child(mi)
		out.append(mi)
	_tools.clear()
	_mats.clear()
	return out
