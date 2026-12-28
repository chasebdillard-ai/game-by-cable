class_name CarLook
extends RefCounted
## How a car looks: clear-coated paint (repaint / two-tone), chrome, glass, tyres. Shared by driven/parked
## cars (car.gd), traffic (traffic_car.gd) and the tools/car_preview.gd contact sheet. No autoload use.
##  - Mint models (cars.json "src": "mint") carry one generated texture; shaders/car_paint.gdshader redraws the
##    paint as one clean colour (two-tone roof above "belt" when "roof" is set) under a glossy clear coat,
##    chrome as a mirror and glass lighter + reflective, from a mask baked per model (tools/car_masks.py,
##    assets/cars/masks/<model>_mask.png). Re-run the bake after changing a model or its cars.json colours.
##  - The armored truck (Grab3D-style named materials): body gets a clear coat, tyres become dark rubber
##    (their texture is mid grey and read as plastic), rims satin steel, hub caps chrome.

static var _meta := {}
static func wheel_r(model: String, w: String) -> float:
	if _meta.is_empty():
		var f := FileAccess.open("res://data/cars.json", FileAccess.READ)
		_meta = JSON.parse_string(f.get_as_text())
	return float(_meta.get(model, {}).get("wheels", {}).get(w, {}).get("r", 0.36))

static func meta(model: String) -> Dictionary:
	if _meta.is_empty():
		wheel_r("", "fl")
	return _meta.get(model, {})

static func dress_model(inst: Node3D, tint, model := "") -> Dictionary:
	var wheels := {}
	var m: Dictionary = meta(model)
	Mats.fix_tangents(inst)
	for mi in inst.find_children("*", "MeshInstance3D", true, false):
		var n := String(mi.name)
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		for w in ["fl", "fr", "rl", "rr"]:
			if n.ends_with("_wheel_" + w):
				wheels[w] = mi
		if n.ends_with("_windows"):
			(mi as MeshInstance3D).material_override = glass_mat()
		elif n.ends_with("_body"):
			if m.get("src", "") == "mint":
				mint_paint(mi, tint, model, m)
			else:
				paint_body(mi, tint)
		elif n.contains("_wheel_") and m.get("src", "") != "mint":
			dress_wheel(mi)
		elif n.contains("_wheel_") and m.get("src", "") == "mint":
			# the wheel shares the body texture and the baked mask (a fender chunk on it gets the paint)
			var body := inst.find_child("*_body", true, false) as MeshInstance3D
			if body != null:
				mint_paint(body, tint, model, m)
				(mi as MeshInstance3D).set_surface_override_material(0, body.get_surface_override_material(0))
	return wheels

## Period glass: a faint smoke tint you can see the cabin through, with a strong sky/street reflection at
## grazing angles. Premultiplied alpha keeps the reflection at full strength (plain alpha blending faded it
## with the tint, so windows read as flat black holes).
static var _glass: StandardMaterial3D
static func glass_mat() -> StandardMaterial3D:
	if _glass == null:
		_glass = StandardMaterial3D.new()
		_glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_glass.blend_mode = BaseMaterial3D.BLEND_MODE_PREMULT_ALPHA
		_glass.albedo_color = Color(0.17, 0.19, 0.21, 0.3)   # a touch lighter (cabin + sky read)
		_glass.roughness = 0.02
		_glass.metallic = 0.0
		_glass.metallic_specular = 1.0
		_glass.rim_enabled = false
	return _glass

static var _paint_shader: Shader
static var _paints := {}
static func mint_paint(mi: MeshInstance3D, tint, model: String, m: Dictionary) -> void:
	var key := "mint_%s_%s" % [model, str(tint)]
	if not _paints.has(key):
		var src: StandardMaterial3D = mi.mesh.surface_get_material(0) as StandardMaterial3D
		if src == null:
			return
		if _paint_shader == null:
			_paint_shader = load("res://shaders/car_paint.gdshader")
		var sm := ShaderMaterial.new()
		sm.shader = _paint_shader
		sm.set_shader_parameter("albedo_tex", src.albedo_texture)
		sm.set_shader_parameter("mr_tex", src.roughness_texture if src.roughness_texture else src.metallic_texture)
		sm.set_shader_parameter("normal_tex", src.normal_texture)
		var pc: Array = m.get("prim", [128, 128, 128])
		sm.set_shader_parameter("src_col", Color8(int(pc[0]), int(pc[1]), int(pc[2])))
		# paint / chrome / glass mask baked in 3D by tools/car_masks.py (no per-texel colour guessing)
		var mp := "res://assets/cars/masks/%s_mask.png" % model
		if ResourceLoader.exists(mp):
			sm.set_shader_parameter("mask_tex", load(mp))
		var b: Array = m.get("bounds", [[0, 0, 0], [0, 1.6, 0]])
		sm.set_shader_parameter("belt_y", float(m.get("belt", float(b[1][1]) * 0.62)))
		if tint != null and (tint as Color) != Color(1, 1, 1):
			sm.set_shader_parameter("body_col", Color(tint.r, tint.g, tint.b, 1.0))
		elif m.has("factory"):
			var fc: Array = m["factory"]
			sm.set_shader_parameter("body_col", Color(fc[0], fc[1], fc[2], 1.0))
		if m.has("roof"):
			var rc: Array = m["roof"]
			sm.set_shader_parameter("roof_col", Color(rc[0], rc[1], rc[2], 1.0))
			if m.has("roof_z"):
				sm.set_shader_parameter("roof_z", Vector2(m["roof_z"][0], m["roof_z"][1]))
		_paints[key] = sm
	mi.set_surface_override_material(0, _paints[key])

static func paint_body(mi: MeshInstance3D, tint) -> void:
	for s in mi.mesh.get_surface_count():
		var src: Material = mi.mesh.surface_get_material(s)
		if not (src is StandardMaterial3D):
			continue
		var key := "%d_%s" % [src.get_instance_id(), str(tint)]
		if not _paints.has(key):
			var sm: StandardMaterial3D = (src as StandardMaterial3D).duplicate()
			var rn := String(src.resource_name)
			if rn.contains("body") or rn.contains("paint"):
				if tint != null:
					sm.albedo_color = tint
				sm.clearcoat_enabled = true
				sm.clearcoat = 1.0
				sm.clearcoat_roughness = 0.04
			elif rn.contains("chrome"):
				sm.metallic = 1.0
				sm.roughness = 0.08
			_paints[key] = sm
		mi.set_surface_override_material(s, _paints[key])

## Non-Mint wheels (armored truck): black rubber tyre, satin steel rim, chrome hub.
static func dress_wheel(mi: MeshInstance3D) -> void:
	for s in mi.mesh.get_surface_count():
		var src: Material = mi.mesh.surface_get_material(s)
		if not (src is StandardMaterial3D):
			continue
		var key := "w%d" % src.get_instance_id()
		if not _paints.has(key):
			var sm: StandardMaterial3D = (src as StandardMaterial3D).duplicate()
			var rn := String(src.resource_name)
			if rn.contains("tire") or rn.contains("tyre"):
				sm.albedo_color = Color(0.22, 0.22, 0.23)      # x the grey tread texture -> ~0.06 rubber
				sm.roughness = 0.88
				sm.metallic = 0.0
				sm.metallic_specular = 0.3
			elif rn.contains("rim"):
				sm.albedo_color = Color(0.32, 0.33, 0.35)
				sm.metallic = 0.7
				sm.roughness = 0.38
			elif rn.contains("paint") or rn.contains("chrome"):
				sm.albedo_color = Color(0.78, 0.79, 0.8)
				sm.metallic = 1.0
				sm.roughness = 0.1
			_paints[key] = sm
		mi.set_surface_override_material(s, _paints[key])
