extends SceneTree
## Renders a contact sheet of avatars holding animation poses (no city, so it fits in a small sandbox).
## godot --path . --script tools/pose_preview.gd -- --out /tmp/poses.png --clips Idle,Walk,PistolAim
##   [--t 0.3] [--avatar Business_Male_01] [--hat 1] [--side 1]

var frame := 0
var people: Array = []
var args := {}
var cam: Camera3D

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	for i in a.size():
		if a[i].begins_with("--") and i + 1 < a.size():
			args[a[i].substr(2)] = a[i + 1]
	var root := Node3D.new()
	get_root().add_child(root)
	var we := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.55, 0.57, 0.6)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.7, 0.7, 0.72)
	env.ambient_light_energy = 0.6
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	we.environment = env
	root.add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation = Vector3(-0.9, 0.6, 0)
	sun.light_energy = 1.6
	sun.shadow_enabled = true
	root.add_child(sun)
	var floor_mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(40, 40)
	floor_mi.mesh = pm
	var fm := StandardMaterial3D.new()
	fm.albedo_color = Color(0.4, 0.38, 0.35)
	floor_mi.material_override = fm
	root.add_child(floor_mi)
	BodyRig.level_heads = args.get("levelhead", "1") == "1"
	var clips: PackedStringArray = String(args.get("clips", "Idle,Walk,Run,PistolAim,PunchJab,HitChest")).split(",")
	var avs: PackedStringArray = String(args.get("avatar", "Business_Male_01")).split(",")
	var n := clips.size()
	for i in n:
		var p := Person.new()
		p.use_rig = args.get("rig", "0") == "1"
		root.add_child(p)
		p.setup(avs[i % avs.size()])
		if args.get("hat", "1") == "1" and p.sex == "m":
			p.add_hat(Color(0.18, 0.16, 0.14))
		p.position = Vector3((i - (n - 1) * 0.5) * 1.1, 0, 0)
		if args.get("side", "0") == "1":
			p.rotation.y = PI * 0.5
		people.append([p, clips[i]])
	cam = Camera3D.new()
	cam.fov = 30.0
	root.add_child(cam)
	var w := n * 1.1 + 0.6
	var dist := maxf(4.5, w * 0.5 / tan(deg_to_rad(cam.fov * 0.5 * 16.0 / 9.0)) + 1.0)
	cam.look_at_from_position(Vector3(0, float(args.get("cy", "1.0")), dist), Vector3(0, float(args.get("ly", "0.95")), 0), Vector3.UP)
	cam.make_current()
	get_root().size = Vector2i(int(args.get("w", "1600")), int(args.get("h", "700")))

func _process(dt: float) -> bool:
	frame += 1
	for e in people:
		# "up:aim" / "up:pistol" / "up:guard": the live upper-body layer (AnimationTree + BodyRig), standing
		if String(e[1]).begins_with("up:"):
			var p0: Person = e[0]
			p0.upper = String(e[1]).substr(3)
			p0.locomote(0.0, p0.rotation.y, 1.0 / 30.0)
			p0.tree.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
			p0.tree.advance(1.0 / 30.0)
	if frame == 2:
		for e in people:
			var p: Person = e[0]
			var c: String = e[1]
			if c.begins_with("up:"):
				continue
			if p.has_clip(c):
				p.hold_pose(c, float(args.get("t", "0.3")))
			else:
				print("POSE missing clip ", c)
	if frame == int(args.get("frames", "12")):
		var img := get_root().get_texture().get_image()
		img.save_png(String(args.get("out", "/tmp/poses.png")))
		print("POSE saved ", args.get("out", "/tmp/poses.png"))
		return true
	return false
