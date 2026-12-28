extends SceneTree
## Contact sheet of dressed car models (paint shader, glass, wheels) under the game's daylight sky, no city.
## godot --path . --script tools/car_preview.gd -- --out /tmp/cars.png --models 1950s-sedan,classic-car
##   [--tints 0.6,0.07,0.08;1,1,1] [--hour 16] [--yaw 0.6] [--w 1600 --h 700]
##   [--tiles 1 --cols 5 --tw 640 --th 400]  one close tile per model (own world each), --models all = every model
var frame := 0
var args := {}
var tiles: Array = []

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	for i in a.size():
		if a[i].begins_with("--") and i + 1 < a.size():
			args[a[i].substr(2)] = a[i + 1]
	if args.get("models", "") == "all":
		var f := FileAccess.open("res://data/cars.json", FileAccess.READ)
		args["models"] = ",".join(PackedStringArray((JSON.parse_string(f.get_as_text()) as Dictionary).keys()))
	if args.get("tiles", "0") == "1":
		_tiles()
		return
	var root := Node3D.new()
	get_root().add_child(root)
	_stage(root)
	var models: PackedStringArray = String(args.get("models", "1950s-sedan,classic-car,tailfin-convertible,armored-truck")).split(",")
	var tints: PackedStringArray = String(args.get("tints", "")).split(";", false)
	var n := models.size()
	var yaw := float(args.get("yaw", "0.6"))
	for i in n:
		var inst := _car(models[i], tints[i] if i < tints.size() else "-")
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

func _car(model: String, tint_s: String) -> Node3D:
	var inst: Node3D = load("res://assets/cars/%s.glb" % model).instantiate()
	var tint = null
	if tint_s != "-" and tint_s != "":
		var c := tint_s.split(",")
		tint = Color(float(c[0]), float(c[1]), float(c[2]))
	CarLook.dress_model(inst, tint, model)
	return inst

## One SubViewport per model, each its own world, composed into a grid.
func _tiles() -> void:
	var models: PackedStringArray = String(args["models"]).split(",")
	var tints: PackedStringArray = String(args.get("tints", "")).split(";", false)
	var tw := int(args.get("tw", "640"))
	var th := int(args.get("th", "400"))
	for i in models.size():
		var sv := SubViewport.new()
		sv.size = Vector2i(tw, th)
		sv.own_world_3d = true
		sv.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		sv.msaa_3d = Viewport.MSAA_4X if args.get("msaa", "0") == "1" else Viewport.MSAA_DISABLED
		get_root().add_child(sv)
		var root := Node3D.new()
		sv.add_child(root)
		_stage(root)
		var inst := _car(models[i], tints[i] if i < tints.size() else "-")
		inst.rotation.y = float(args.get("yaw", "0.6"))
		root.add_child(inst)
		var m := CarLook.meta(models[i])
		var b: Array = m.get("bounds", [[-1, 0, -2.4], [1, 1.5, 2.4]])
		var size := Vector3(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]).length()
		var cam := Camera3D.new()
		cam.fov = 30.0
		root.add_child(cam)
		var dist := size * 0.62 / tan(deg_to_rad(15.0)) * float(args.get("zoom", "0.5"))
		var ca := float(args.get("cyaw", "0.0"))
		cam.look_at_from_position(Vector3(sin(ca) * dist, size * 0.3 + 0.4, cos(ca) * dist), Vector3(0, size * 0.1 + 0.25, 0), Vector3.UP)
		cam.current = true
		tiles.append([sv, models[i]])
	get_root().size = Vector2i(320, 200)

func _stage(root: Node3D) -> void:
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

func _process(_dt: float) -> bool:
	frame += 1
	if frame == int(args.get("frames", "20")):
		var img: Image
		if tiles.size() > 0:
			var cols := int(args.get("cols", "5"))
			var t0: Image = (tiles[0][0] as SubViewport).get_texture().get_image()
			img = Image.create(t0.get_width() * cols, t0.get_height() * ceili(tiles.size() / float(cols)), false, t0.get_format())
			for k in tiles.size():
				var ti: Image = (tiles[k][0] as SubViewport).get_texture().get_image()
				img.blit_rect(ti, Rect2i(Vector2i.ZERO, ti.get_size()), Vector2i((k % cols) * ti.get_width(), (k / cols) * ti.get_height()))
		else:
			img = get_root().get_texture().get_image()
		img.save_png(String(args.get("out", "/tmp/cars.png")))
		print("CARS saved ", args.get("out", "/tmp/cars.png"))
		return true
	return false
