class_name Mats
extends RefCounted
## Shared PBR materials. Surface sets are Poly Haven CC0 scans (diffuse + OpenGL normal + ARM),
## see ASSETS.md. Walls use world-space triplanar mapping so merged geometry tiles seamlessly.

static var _cache := {}
static var wet_materials: Array = []   # ShaderMaterials whose "wetness" the weather drives

static func tex(set_name: String, kind: String) -> Texture2D:
	for ext in ["jpg", "png"]:
		var p := "res://assets/tex/%s/%s_%s.%s" % [set_name, set_name, kind, ext]
		if ResourceLoader.exists(p):
			return load(p)
	return null

## Triplanar scanned surface. `meters` = real-world size of one texture tile.
static func surface(set_name: String, meters := 2.0, tint := Color.WHITE, rough_mul := 1.0, triplanar := true) -> BaseMaterial3D:
	var key := "s_%s_%.2f_%s_%.2f_%s" % [set_name, meters, tint.to_html(), rough_mul, triplanar]
	if _cache.has(key):
		return _cache[key]
	var arm := tex(set_name, "arm")
	var m: BaseMaterial3D = ORMMaterial3D.new() if arm else StandardMaterial3D.new()
	m.albedo_texture = tex(set_name, "diff")
	m.albedo_color = tint
	var n := tex(set_name, "nor")
	if n:
		m.normal_enabled = true
		m.normal_texture = n
		m.normal_scale = 1.0
	if arm:
		(m as ORMMaterial3D).orm_texture = arm
		m.roughness = rough_mul
		m.metallic = 0.0
		m.metallic_specular = 0.5
	else:
		m.roughness = 0.85 * rough_mul
	if triplanar:
		m.uv1_triplanar = true
		m.uv1_world_triplanar = true
		m.uv1_triplanar_sharpness = 4.0
		m.uv1_scale = Vector3.ONE / meters
	else:
		m.uv1_scale = Vector3(1.0 / meters, 1.0 / meters, 1.0)
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_cache[key] = m
	return m

## Ground surfaces with wetness, darkening and noise-masked puddles (shaders/wet_ground.gdshader).
static func ground(set_name: String, meters: float, tint := Color.WHITE, puddles := 0.45, normal_strength := 1.0) -> ShaderMaterial:
	var key := "g_%s_%.2f_%s_%.2f" % [set_name, meters, tint.to_html(), puddles]
	if _cache.has(key):
		return _cache[key]
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/wet_ground.gdshader")
	m.set_shader_parameter("albedo_tex", tex(set_name, "diff"))
	m.set_shader_parameter("normal_tex", tex(set_name, "nor"))
	m.set_shader_parameter("arm_tex", tex(set_name, "arm"))
	m.set_shader_parameter("puddle_noise", puddle_noise())
	m.set_shader_parameter("uv_scale", 1.0 / meters)
	m.set_shader_parameter("tint", Color(tint.r, tint.g, tint.b))
	m.set_shader_parameter("puddle_amount", puddles)
	m.set_shader_parameter("normal_strength", normal_strength)
	_cache[key] = m
	wet_materials.append(m)
	return m

static func puddle_noise() -> Texture2D:
	if _cache.has("noise"):
		return _cache["noise"]
	var t := NoiseTexture2D.new()
	t.width = 512
	t.height = 512
	t.seamless = true
	var n := FastNoiseLite.new()
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = 0.012
	n.fractal_octaves = 4
	n.seed = 1954
	t.noise = n
	_cache["noise"] = t
	return t

static func plain(c: Color, rough := 0.6, metal := 0.0, key_extra := "") -> StandardMaterial3D:
	var key := "p_%s_%.2f_%.2f_%s" % [c.to_html(), rough, metal, key_extra]
	if _cache.has(key):
		return _cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	_cache[key] = m
	return m

## Painted wood (window frames, doors, shutters): scanned wood normal/roughness under a paint colour.
static func painted(c: Color) -> StandardMaterial3D:
	var key := "paint_%s" % c.to_html()
	if _cache.has(key):
		return _cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = 0.55
	m.normal_enabled = true
	m.normal_texture = tex("painted_metal_shutter", "nor")
	m.normal_scale = 0.35
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * 0.8
	_cache[key] = m
	return m

static func glass(lit := false) -> StandardMaterial3D:
	var key := "glass_%s" % lit
	if _cache.has(key):
		return _cache[key]
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.05, 0.06, 0.065, 0.3)
	m.blend_mode = BaseMaterial3D.BLEND_MODE_PREMULT_ALPHA
	m.roughness = 0.03
	m.metallic = 0.0
	m.metallic_specular = 0.9
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_cache[key] = m
	return m

## Back wall of the fake room seen through an upper window; `lit` rooms glow warm at night.
static func room(lit: bool, hue: int) -> StandardMaterial3D:
	var key := "room_%s_%d" % [lit, hue]
	if _cache.has(key):
		return _cache[key]
	var cols := [Color(0.42, 0.33, 0.25), Color(0.35, 0.36, 0.30), Color(0.45, 0.38, 0.30), Color(0.30, 0.27, 0.26)]
	var m := StandardMaterial3D.new()
	m.albedo_color = cols[hue % cols.size()]
	m.roughness = 0.9
	if hue % 2 == 0:
		# V1: mid-century patterned wallpaper in some of the apartments seen through the windows
		m.albedo_texture = FilmLook.wallpaper("atomic")
		m.albedo_color = (cols[hue % cols.size()] as Color).lightened(0.35)
	if lit:
		m.emission_enabled = true
		m.emission = Color(1.0, 0.68, 0.38)
		m.emission_energy_multiplier = 0.0   # driven by World at night
	_cache[key] = m
	return m

static func lit_rooms() -> Array:
	var out := []
	for k in _cache:
		if String(k).begins_with("room_true") or String(k).begins_with("shop_"):
			out.append(_cache[k])
	return out

static func shop_interior(c: Color) -> StandardMaterial3D:
	var key := "shop_%s" % c.to_html()
	if _cache.has(key):
		return _cache[key]
	var m := StandardMaterial3D.new()
	# interiors seen through shop glass: unshaded so daylight never flattens them; World brightens at night
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.resource_name = "shop"
	m.set_meta("base", c)
	m.albedo_color = c * 0.22
	_cache[key] = m
	return m

## Striped awning canvas (generated, original).
static func awning(a: Color, b: Color) -> StandardMaterial3D:
	var key := "awn_%s_%s" % [a.to_html(), b.to_html()]
	if _cache.has(key):
		return _cache[key]
	var img := Image.create(256, 64, true, Image.FORMAT_RGB8)
	for x in 256:
		var c := a if (x / 32) % 2 == 0 else b
		for y in 64:
			var n := 0.94 + 0.06 * sin(float(y) * 1.7 + float(x) * 0.3)
			img.set_pixel(x, y, Color(c.r * n, c.g * n, c.b * n))
	img.generate_mipmaps()
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.roughness = 0.92
	m.normal_enabled = true
	m.normal_texture = tex("gingham_check", "nor")
	m.normal_scale = 0.4
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.uv1_scale = Vector3(4, 1, 1)
	_cache[key] = m
	return m

## Red-and-white gingham tablecloth (generated, original) with the scanned cloth normal map.
static func gingham_red() -> StandardMaterial3D:
	if _cache.has("gingham_red"):
		return _cache["gingham_red"]
	var img := Image.create(256, 256, true, Image.FORMAT_RGB8)
	var red := Color(0.62, 0.07, 0.06)
	var white := Color(0.9, 0.87, 0.82)
	for x in 256:
		for y in 256:
			var a := (x / 32) % 2 == 0
			var b := (y / 32) % 2 == 0
			var c := white
			if a and b:
				c = red
			elif a or b:
				c = white.lerp(red, 0.5)
			var n := 0.96 + 0.04 * sin(float(x) * 2.1) * sin(float(y) * 1.7)
			img.set_pixel(x, y, Color(c.r * n, c.g * n, c.b * n))
	img.generate_mipmaps()
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.normal_enabled = true
	m.normal_texture = tex("gingham_check", "nor")
	m.normal_scale = 0.6
	m.roughness = 0.9
	m.uv1_scale = Vector3(3, 3, 1)
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_cache["gingham_red"] = m
	return m

## Harbour water (shaders/water.gdshader) with generated noise normal maps.
static func water() -> ShaderMaterial:
	if _cache.has("water"):
		return _cache["water"]
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/water.gdshader")
	for k in [["normal_a", 0.006, 11], ["normal_b", 0.02, 29]]:
		var t := NoiseTexture2D.new()
		t.width = 512
		t.height = 512
		t.seamless = true
		t.as_normal_map = true
		t.bump_strength = 6.0
		var n := FastNoiseLite.new()
		n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
		n.frequency = k[1]
		n.fractal_octaves = 3
		n.seed = k[2]
		t.noise = n
		m.set_shader_parameter(k[0], t)
	_cache["water"] = m
	wet_materials.append(m)
	return m

## The Mint CC0 GLBs (cars, most props) ship POSITION + TEXCOORD_0 only: no normals, no tangents. Godot
## imports them without tangents, so their normal maps shade from garbage tangent frames (car bodies came
## out black with floating white whitewall discs). Rebuild each such mesh once with normals + tangents.
static var _tan_meshes := {}
static func fix_tangents(root: Node) -> void:
	for mi in root.find_children("*", "MeshInstance3D", true, false):
		var m: Mesh = (mi as MeshInstance3D).mesh
		if not (m is ArrayMesh) or (mi as MeshInstance3D).skin != null:
			continue
		var id := m.get_instance_id()
		if not _tan_meshes.has(id):
			_tan_meshes[id] = _with_tangents(m as ArrayMesh)
		(mi as MeshInstance3D).mesh = _tan_meshes[id]

static func _with_tangents(m: ArrayMesh) -> ArrayMesh:
	var need := false
	for s in m.get_surface_count():
		var f := m.surface_get_format(s)
		if (f & Mesh.ARRAY_FORMAT_TEX_UV) and not (f & Mesh.ARRAY_FORMAT_TANGENT):
			need = true
	if not need or m.get_blend_shape_count() > 0:
		return m
	var out := ArrayMesh.new()
	for s in m.get_surface_count():
		var f := m.surface_get_format(s)
		var st := SurfaceTool.new()
		st.create_from(m, s)
		if not (f & Mesh.ARRAY_FORMAT_NORMAL):
			st.generate_normals()
		if f & Mesh.ARRAY_FORMAT_TEX_UV:
			st.generate_tangents()
		st.commit(out)
		var i := out.get_surface_count() - 1
		out.surface_set_material(i, m.surface_get_material(s))
		out.surface_set_name(i, m.surface_get_name(s))
	out.resource_name = m.resource_name
	return out

## Washing on the lines: thin double-sided cloth that lets the light through (backlight), with a woven
## normal so sheets read as fabric. Batched with GI off (see MeshBatch.commit): as SDFGI occluders the
## paper-thin quads shadowed themselves and read as dark squares against the sky.
static func linen(c: Color) -> StandardMaterial3D:
	var key := "linen_%s" % c.to_html()
	if _cache.has(key):
		return _cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = 0.92
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if not OS.has_feature("mobile"):
		m.backlight_enabled = true
		m.backlight = Color(c.r * 0.55, c.g * 0.55, c.b * 0.5)
	_cache[key] = m
	return m
