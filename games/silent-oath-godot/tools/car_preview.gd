extends SceneTree
## Contact sheet of dressed car models (paint shader, glass, wheels) under the game's daylight sky, no city.
## godot --path . --script tools/car_preview.gd -- --out /tmp/cars.png --models 1950s-sedan,classic-car
##   [--tints 0.6,0.07,0.08;1,1,1] [--hour 16] [--yaw 0.6] [--w 1600 --h 700]
var frame := 0
var args := {}

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	for i in a.size():
		if a[i].begins_with("--") and i + 1 < a.size():
			args[a[i].substr(2)] = a[i + 1]
	var root := Node3D.new()
	get_root().add_child(root)
	var we := WorldEnvironment.new()
	var env := Environment.new()
	var sky_mat := PhysicalSkyMaterial.new()
	sky_mat.rayleigh_coefficient = 2.2
	sky_mat.mie_coefficient = 0.006
	sky_mat.turbidity = 6.0
	sky_mat.rayleigh_color = Color(0.26, 0.4, 0.66)
	sky_mat.ground_color = Color(0.2, 0.19, 0.17)
	var sky := Sky.new()
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = int(args.get("tonemap", str(Environment.TONE_MAPPER_ACES)))
	env.tonemap_white = float(args.get("white", "6.0"))
	env.tonemap_exposure = float(args.get("exposure", "1.0"))
	env.ssr_enabled = true
	we.environment = env
	root.add_child(we)
	var sun := DirectionalLight3D.new()
	var hour := float(args.get("hour", "16"))
	var t := (hour - 6.0) / 12.0 * PI
	var dir := Vector3(cos(t), sin(t) * 0.8, sin(t) * 0.45 + 0.12).normalized()
	sun.look_at_from_position(Vector3.ZERO, -dir, Vector3.UP)
	sun.light_energy = float(args.get("sun", "2.4"))
	sun.light_color = Color(1.0, 0.93, 0.84)
	sun.shadow_enabled = true
	root.add_child(sun)
	var floor_mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(60, 60)
	floor_mi.mesh = pm
	if true:
		var fm := StandardMaterial3D.new()
		fm.albedo_color = Color(0.32, 0.3, 0.28)
		fm.roughness = 0.8
		floor_mi.material_override = fm
	root.add_child(floor_mi)
	var models: PackedStringArray = String(args.get("models", "1950s-sedan,classic-car,tailfin-convertible,armored-truck")).split(",")
	var tints: PackedStringArray = String(args.get("tints", "")).split(";", false)
	var n := models.size()
	var yaw := float(args.get("yaw", "0.6"))
	for i in n:
		var inst: Node3D = load("res://assets/cars/%s.glb" % models[i]).instantiate()
		var tint = null
		if i < tints.size() and tints[i] != "-":
			var c := tints[i].split(",")
			tint = Color(float(c[0]), float(c[1]), float(c[2]))
		CarLook.dress_model(inst, tint, models[i])
		inst.position = Vector3((i - (n - 1) * 0.5) * 6.2, 0, 0)
		inst.rotation.y = yaw
		root.add_child(inst)
	var cam := Camera3D.new()
	cam.fov = float(args.get("fov", "34"))
	root.add_child(cam)
	var w := n * 6.2
	var dist := maxf(7.0, w * 0.5 / tan(deg_to_rad(cam.fov * 0.5 * 16.0 / 9.0)) + 3.0)
	cam.look_at_from_position(Vector3(0, float(args.get("cy", "2.2")), dist), Vector3(0, 0.8, 0), Vector3.UP)
	cam.make_current()
	get_root().size = Vector2i(int(args.get("w", "1600")), int(args.get("h", "700")))

func _process(_dt: float) -> bool:
	frame += 1
	if frame == int(args.get("frames", "20")):
		var img := get_root().get_texture().get_image()
		img.save_png(String(args.get("out", "/tmp/cars.png")))
		print("CARS saved ", args.get("out", "/tmp/cars.png"))
		return true
	return false
