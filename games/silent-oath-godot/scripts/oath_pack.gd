extends Node
## Oath Keeper Pack / add-ons, the in-world part (Extras autoload holds what is unlocked). Built by the World after the
## hideout; rebuilt piece by piece when a code is redeemed mid-game (Extras.changed). Everything sits in the
## "Marine Storage" hideout at the dead end of Pier Row (scripts/hideout.gd frame: +X along the front, +Z inwards):
##   sedan        Brancati Black Sedan in its own spot between bays 1 and 3 (always comes back on load; never "stored")
##   engraved38   olive steel weapon locker, front right corner of the garage: [E] takes the Engraved .38 + rounds
##   sunday_best  [E] at the apartment bedroom wardrobe toggles the Sunday Best outfit (kept in the save)
##   hideout      jukebox (9 period-style tracks, CC-BY) + pool table in the upstairs hall, bar cart in the living room
##   noir         black-and-white film overlay with grain (Settings > Noir Mode)
##   stake        +$5,000 once per save
##   first_favor  gold-star marker beside Valli Motors that starts the 1953 bonus mission (scripts/first_favor.gd)

const SONGS := [
	["in_your_arms", "In Your Arms"], ["hard_boiled", "Hard Boiled"], ["bushwick_tarantella", "Bushwick Tarantella"],
	["night_in_venice", "Night in Venice"], ["spy_glass", "Spy Glass"], ["vivacity", "Vivacity"],
	["sidewalk_shade", "Sidewalk Shade"], ["happy_bee", "Happy Bee"], ["dances_and_dames", "Dances and Dames"],
]
const GOLD := Color(0.86, 0.68, 0.3)

var world: Node3D
var ho: Hideout
var built := {}
var sedan: Car
var spots := {}               # name -> world position of the [E] spot
var juke_player: AudioStreamPlayer3D
var juke_light: OmniLight3D
var juke_i := -1
var noir_layer: CanvasLayer
var marker: Node3D
var music: AudioStreamPlayer
var outfit_on := false
var _acc: Array = []          # Sunday Best accessories [attachment, node, local offset, frames]
var _hat_band_orig: Material
var _drink_cd := 0.0
var body: StaticBody3D

func setup(w: Node3D) -> void:
	world = w
	ho = world.get("hideout")
	body = StaticBody3D.new()
	add_child(body)
	music = AudioStreamPlayer.new()
	music.stream = load("res://assets/audio/music/covert_affair.ogg")
	music.volume_db = -60.0
	add_child(music)
	Extras.changed.connect(refresh)
	refresh()

func refresh() -> void:
	if ho != null:
		if Extras.has("sedan") and not built.has("sedan"):
			_build_sedan()
		if Extras.has("engraved38") and not built.has("locker"):
			_build_locker()
		if Extras.has("sunday_best") and not built.has("wardrobe"):
			built["wardrobe"] = true
			spots["wardrobe"] = ho.lp(9.0, Hideout.H0, ho.D - 1.25)
		if Extras.has("hideout") and not built.has("hideout"):
			_build_jukebox()
			_build_pool_table()
			_build_bar_cart()
			built["hideout"] = true
	if Extras.has("sunday_best") and String(SaveGame.get_flag("outfit", "")) == "sunday_best" and not outfit_on:
		set_outfit(true)
	if Extras.has("first_favor") and not built.has("marker"):
		_build_marker()
	if Extras.has("stake") and not bool(SaveGame.get_flag("ok_stake", false)):
		SaveGame.set_flag("ok_stake", true)
		world.cash += 5000
		if world.get("ui"):
			world.ui.toast("Oath Keeper starting stake: +$5,000", 4.0)
	_noir()

# ------------------------------------------------------------------------------------------------ helpers
func _xf(x: float, y: float, z: float, yaw := 0.0) -> Transform3D:
	return ho.lxf(x, y, z, yaw)

func _mesh(parent: Node3D, mesh: Mesh, mat: Material, xf: Transform3D) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.transform = xf
	parent.add_child(mi)
	return mi

func _box(parent: Node3D, mat: Material, c: Vector3, s: Vector3) -> MeshInstance3D:
	var bm := BoxMesh.new()
	bm.size = s
	return _mesh(parent, bm, mat, Transform3D(Basis.IDENTITY, c))

func _cyl(parent: Node3D, mat: Material, c: Vector3, r: float, h: float, basis := Basis.IDENTITY, r_top := -1.0) -> MeshInstance3D:
	var cm := CylinderMesh.new()
	cm.top_radius = r if r_top < 0.0 else r_top
	cm.bottom_radius = r
	cm.height = h
	cm.radial_segments = 16
	cm.rings = 1
	return _mesh(parent, cm, mat, Transform3D(basis, c))

func _collide(xf: Transform3D, size: Vector3) -> void:
	var cs := CollisionShape3D.new()
	var b := BoxShape3D.new()
	b.size = size
	cs.shape = b
	cs.transform = xf
	body.add_child(cs)

func _root_at(xf: Transform3D, nm: String) -> Node3D:
	var n := Node3D.new()
	n.name = nm
	n.transform = xf
	add_child(n)
	return n

# ------------------------------------------------------------------------------------------------ Brancati Black Sedan
func _build_sedan() -> void:
	built["sedan"] = true
	var c := Car.new()
	c.model_name = "1950s-sedan"
	c.paint = Color(0.018, 0.018, 0.022)
	c.repaint = true
	c.set_meta("owned", true)
	c.set_meta("reserved", "The Brancati Black Sedan keeps its own spot in the hideout.")
	c.name = "BrancatiSedan"
	world.add_child(c)
	var dir := (ho.xf.basis * Vector3(0, 0, 1)).normalized()
	c.global_transform = Transform3D(Basis(Vector3.UP, atan2(dir.x, dir.z)), ho.lp(6.35, 0.05, 7.75))
	world.cars.append(c)
	sedan = c
	_dress_sedan(c)

func _dress_sedan(c: Car) -> void:
	var sh_body: Shader = load("res://shaders/brancati_paint.gdshader")
	var sh_wheel: Shader = load("res://shaders/whitewall.gdshader")
	for mi in c.find_children("*", "MeshInstance3D", true, false):
		var m3 := mi as MeshInstance3D
		var n := String(m3.name)
		if n.ends_with("_body"):
			var src = m3.get_surface_override_material(0)
			if src is ShaderMaterial:
				var m: ShaderMaterial = (src as ShaderMaterial).duplicate()
				m.shader = sh_body
				m3.set_surface_override_material(0, m)
		elif n.contains("_wheel_"):
			var sm := m3.mesh.surface_get_material(0) as StandardMaterial3D
			if sm == null:
				continue
			var w := ShaderMaterial.new()
			w.shader = sh_wheel
			w.set_shader_parameter("albedo_tex", sm.albedo_texture)
			w.set_shader_parameter("mr_tex", sm.roughness_texture if sm.roughness_texture else sm.metallic_texture)
			w.set_shader_parameter("normal_tex", sm.normal_texture)
			var aabb := m3.mesh.get_aabb()
			var R := maxf(aabb.size.y, aabb.size.z) * 0.5
			w.set_shader_parameter("r_in", R * 0.58)
			w.set_shader_parameter("r_out", R * 0.81)
			m3.set_surface_override_material(0, w)

# ------------------------------------------------------------------------------------------------ weapon locker
func _build_locker() -> void:
	built["locker"] = true
	var x := ho.w - 0.62
	var z := 1.2
	var r := _root_at(_xf(x, 0.0, z, -PI * 0.5), "WeaponLocker")      # front faces -X (into the garage)
	var olive := Mats.plain(Color(0.24, 0.27, 0.19), 0.55, 0.6, "lockerolive")
	var dark := Mats.plain(Color(0.06, 0.06, 0.06), 0.5, 0.6, "lockerdark")
	var brass := Mats.plain(Color(0.78, 0.62, 0.3), 0.3, 1.0, "lockerbrass")
	_box(r, olive, Vector3(0, 0.95, 0), Vector3(0.95, 1.9, 0.5))
	_box(r, dark, Vector3(0, 0.95, 0.252), Vector3(0.012, 1.8, 0.01))          # door seam
	for sx in [-1.0, 1.0]:
		for k in 4:
			_box(r, dark, Vector3(sx * 0.24, 1.55 + k * 0.05, 0.252), Vector3(0.3, 0.012, 0.006))   # vents
		_box(r, brass, Vector3(sx * 0.05, 1.0, 0.265), Vector3(0.02, 0.14, 0.02))                  # handles
	# brass name plate: the family crest
	_box(r, brass, Vector3(0, 1.32, 0.258), Vector3(0.22, 0.07, 0.008))
	var crest := Label3D.new()
	crest.text = "B"
	crest.font_size = 64
	crest.pixel_size = 0.0009
	crest.modulate = Color(0.25, 0.18, 0.08)
	crest.position = Vector3(0, 1.32, 0.263)
	r.add_child(crest)
	_collide(_xf(x, 0.95, z), Vector3(0.5, 1.9, 0.95))
	spots["locker"] = ho.lp(x - 1.0, 0.0, z)

# ------------------------------------------------------------------------------------------------ hideout extras
func _build_jukebox() -> void:
	var y := Hideout.H0
	var xf := _xf(0.66, y, 8.6, PI * 0.5)
	world.call("place_model", "retro-jukebox", xf, 1.0)
	_collide(_xf(0.66, y + 0.78, 8.6), Vector3(0.62, 1.55, 1.0))
	juke_light = OmniLight3D.new()
	juke_light.light_color = Color(1.0, 0.62, 0.35)
	juke_light.light_energy = 0.0
	juke_light.omni_range = 3.2
	juke_light.transform = _xf(1.15, y + 1.0, 8.6)
	add_child(juke_light)
	juke_player = AudioStreamPlayer3D.new()
	juke_player.transform = _xf(0.9, y + 0.9, 8.6)
	juke_player.unit_size = 5.0
	juke_player.max_distance = 30.0
	juke_player.volume_db = -4.0
	juke_player.finished.connect(func(): _juke_next(true))
	add_child(juke_player)
	spots["jukebox"] = ho.lp(1.55, y, 8.6)

func _juke_next(auto := false) -> void:
	juke_i += 1
	if juke_i >= SONGS.size():
		if not auto:
			juke_i = -1
			juke_player.stop()
			juke_light.light_energy = 0.0
			world.ui.toast("Jukebox off", 2.0)
			return
		juke_i = 0
	var s: Array = SONGS[juke_i]
	juke_player.stream = load("res://assets/audio/music/%s.ogg" % s[0])
	juke_player.play()
	juke_light.light_energy = 0.9
	world.ui.toast("Jukebox: \"%s\" (Kevin MacLeod)" % s[1], 3.0)

func _build_pool_table() -> void:
	var y := Hideout.H0
	var r := _root_at(_xf(3.85, y, 8.1), "PoolTable")      # long side along X
	var wood := Mats.plain(Color(0.26, 0.13, 0.07), 0.35, 0.0, "poolwood")
	var felt := Mats.plain(Color(0.08, 0.32, 0.2), 0.95, 0.0, "poolfelt")
	var black := Mats.plain(Color(0.02, 0.02, 0.02), 0.6, 0.0, "poolpocket")
	var L := 2.24
	var W := 1.24
	_box(r, wood, Vector3(0, 0.6, 0), Vector3(L, 0.22, W))                     # apron
	_box(r, felt, Vector3(0, 0.715, 0), Vector3(L - 0.16, 0.01, W - 0.16))     # bed
	for s in [[Vector3(0, 0.745, W * 0.5 - 0.04), Vector3(L, 0.06, 0.08)], [Vector3(0, 0.745, -W * 0.5 + 0.04), Vector3(L, 0.06, 0.08)], [Vector3(L * 0.5 - 0.04, 0.745, 0), Vector3(0.08, 0.06, W)], [Vector3(-L * 0.5 + 0.04, 0.745, 0), Vector3(0.08, 0.06, W)]]:
		_box(r, wood, s[0], s[1])
	for px in [-1.0, 0.0, 1.0]:
		for pz in [-1.0, 1.0]:
			_cyl(r, black, Vector3(px * (L * 0.5 - 0.09), 0.72, pz * (W * 0.5 - 0.09)), 0.055, 0.012)
	for lx in [-1.0, 1.0]:
		for lz in [-1.0, 1.0]:
			_box(r, wood, Vector3(lx * (L * 0.5 - 0.15), 0.25, lz * (W * 0.5 - 0.15)), Vector3(0.14, 0.5, 0.14))
	# balls racked at the foot spot, cue ball at the head
	var cols := [Color(0.95, 0.8, 0.1), Color(0.1, 0.2, 0.7), Color(0.8, 0.1, 0.1), Color(0.4, 0.1, 0.5), Color(0.95, 0.45, 0.1), Color(0.1, 0.5, 0.2), Color(0.5, 0.1, 0.1), Color(0.03, 0.03, 0.03)]
	var sm := SphereMesh.new()
	sm.radius = 0.028
	sm.height = 0.056
	sm.radial_segments = 12
	sm.rings = 6
	var k := 0
	for row in 5:
		for j in row + 1:
			var c: Color = cols[k % cols.size()]
			if k == 4:
				c = Color(0.03, 0.03, 0.03)     # the 8 in the middle of the rack
			elif k >= 8:
				c = c.lerp(Color(0.95, 0.93, 0.88), 0.35)
			_mesh(r, sm, Mats.plain(c, 0.15, 0.0, "poolball%d" % k), Transform3D(Basis.IDENTITY, Vector3(0.48 + row * 0.049, 0.748, (j - row * 0.5) * 0.057)))
			k += 1
	_mesh(r, sm, Mats.plain(Color(0.95, 0.94, 0.9), 0.15, 0.0, "poolcue_ball"), Transform3D(Basis.IDENTITY, Vector3(-0.56, 0.748, 0.0)))
	# two cues: one on the table, one leaning on the wall rack behind it
	var cue := Mats.plain(Color(0.62, 0.45, 0.25), 0.4, 0.0, "poolcue")
	_cyl(r, cue, Vector3(-0.2, 0.765, 0.32), 0.012, 1.45, Basis(Vector3.BACK, PI * 0.5) * Basis(Vector3.UP, 0.1), 0.006)
	_box(r, wood, Vector3(0, 1.35, -W * 0.5 - 0.62), Vector3(0.5, 0.06, 0.04))
	_cyl(r, cue, Vector3(0.1, 0.78, -W * 0.5 - 0.6), 0.012, 1.45, Basis(Vector3.RIGHT, -0.04), 0.006)
	_collide(_xf(3.85, y + 0.4, 8.1), Vector3(L, 0.8, W))
	# a pool-table lamp
	var lamp := OmniLight3D.new()
	lamp.light_color = Color(1.0, 0.8, 0.55)
	lamp.light_energy = 0.8
	lamp.omni_range = 3.0
	lamp.transform = _xf(3.85, y + 1.9, 8.1)
	add_child(lamp)
	var shade := Mats.plain(Color(0.1, 0.25, 0.15), 0.5, 0.2, "poolshade")
	_cyl(r, shade, Vector3(0, 2.05, 0), 0.32, 0.18, Basis.IDENTITY, 0.12)
	_box(r, Mats.plain(Color(0.05, 0.05, 0.05), 0.8, 0.0, "flex"), Vector3(0, 2.7, 0), Vector3(0.012, 1.1, 0.012))
	spots["pool"] = ho.lp(3.85, y, 9.2)

func _build_bar_cart() -> void:
	var y := Hideout.H0
	var r := _root_at(_xf(6.5, y, 5.42), "BarCart")
	var brass := Mats.plain(Color(0.8, 0.64, 0.32), 0.25, 1.0, "cartbrass")
	var glass_top := Mats.plain(Color(0.16, 0.12, 0.09), 0.2, 0.0, "cartwood")
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_cyl(r, brass, Vector3(sx * 0.37, 0.42, sz * 0.2), 0.012, 0.84)
	_box(r, glass_top, Vector3(0, 0.78, 0), Vector3(0.78, 0.025, 0.44))
	_box(r, glass_top, Vector3(0, 0.3, 0), Vector3(0.78, 0.025, 0.44))
	_cyl(r, brass, Vector3(-0.42, 0.9, 0), 0.01, 0.4, Basis(Vector3.RIGHT, PI * 0.5))                 # handle
	var wheel := Mats.plain(Color(0.05, 0.05, 0.05), 0.6, 0.0, "cartwheel")
	for sx in [-1.0, 1.0]:
		_cyl(r, wheel, Vector3(sx * 0.37, 0.05, 0.0), 0.05, 0.03, Basis(Vector3.BACK, PI * 0.5))
	var amber := Mats.plain(Color(0.55, 0.28, 0.06), 0.1, 0.0, "bottleamber")
	var clear := Mats.plain(Color(0.85, 0.85, 0.8), 0.05, 0.0, "bottleclear")
	_cyl(r, amber, Vector3(-0.22, 0.92, 0.05), 0.045, 0.24)
	_cyl(r, amber, Vector3(-0.22, 1.07, 0.05), 0.014, 0.07)
	_cyl(r, clear, Vector3(-0.08, 0.89, -0.08), 0.05, 0.18)                 # decanter
	_mesh(r, SphereMesh.new(), clear, Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 0.05), Vector3(-0.08, 1.0, -0.08)))
	_cyl(r, brass, Vector3(0.2, 0.86, 0.0), 0.07, 0.14, Basis.IDENTITY, 0.08)   # ice bucket
	world.call("place_model", "green-wine-bottle", _xf(6.65, y + 0.315, 5.3), 1.0)
	world.call("place_model", "stemmed-wine-glass", _xf(6.62, y + 0.795, 5.5), 1.0)
	world.call("place_model", "stemmed-wine-glass", _xf(6.72, y + 0.795, 5.36), 1.0)
	_collide(_xf(6.5, y + 0.45, 5.42), Vector3(0.8, 0.9, 0.46))
	spots["bar"] = ho.lp(6.5, y, 4.6)

# ------------------------------------------------------------------------------------------------ bonus mission marker
func _build_marker() -> void:
	var m: Missions = world.get("missions")
	if m == null:
		return
	built["marker"] = true
	marker = Node3D.new()
	marker.name = "FirstFavorMarker"
	add_child(marker)
	var ring := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.8
	cm.bottom_radius = 0.8
	cm.height = 1.1
	cm.cap_top = false
	cm.cap_bottom = false
	ring.mesh = cm
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = Color(1.0, 0.86, 0.45, 0.2)
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	ring.material_override = mat
	ring.position.y = 0.55
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	marker.add_child(ring)
	var l := Label3D.new()
	l.text = "G"
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = 88
	l.pixel_size = 0.006
	l.outline_size = 16
	l.modulate = Color(1.0, 0.88, 0.5)
	l.position.y = 2.4
	marker.add_child(l)
	var sub := Label3D.new()
	sub.text = "1953"
	sub.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	sub.font_size = 40
	sub.pixel_size = 0.006
	sub.outline_size = 10
	sub.modulate = Color(1.0, 0.88, 0.5)
	sub.position.y = 1.75
	marker.add_child(sub)
	marker.global_position = FirstFavor.start_pos(m)

# ------------------------------------------------------------------------------------------------ Sunday Best
func set_outfit(on: bool) -> void:
	var pl: Player = world.player
	if pl == null or pl.person == null:
		return
	outfit_on = on
	SaveGame.set_flag("outfit", "sunday_best" if on else "")
	var dir := "res://assets/people/%s/" % pl.person.avatar
	var tex: Texture2D = load(dir + ("sundaybest/body_color.webp" if on else "body_color.webp"))
	for m in pl.person.get("_body_mats"):
		(m as StandardMaterial3D).albedo_texture = tex
		(m as StandardMaterial3D).albedo_color = Color.WHITE
	# fedora: pearl gray felt with a black band (back to the dark everyday felt when off)
	for att in pl.person.skel.get_children():
		if not (att is BoneAttachment3D) or (att as BoneAttachment3D).bone_name != "Bip01_Head" or att.get_child_count() == 0:
			continue
		var hat: Node3D = att.get_child(0)
		var parts := hat.get_children()
		if parts.size() < 3:
			continue
		var felt := (parts[0] as MeshInstance3D).material_override as StandardMaterial3D
		if felt:
			felt.albedo_color = Color(0.7, 0.69, 0.66) if on else Color(0.11, 0.095, 0.085)
		var band := parts[2] as MeshInstance3D
		if _hat_band_orig == null:
			_hat_band_orig = band.material_override
		band.material_override = Mats.plain(Color(0.03, 0.03, 0.035), 0.45, 0.0, "sbband") if on else _hat_band_orig
		break
	# silver tie bar + gold pocket watch on its chain
	for a in _acc:
		if is_instance_valid(a[0]):
			(a[0] as Node).queue_free()
	_acc.clear()
	if on:
		var silver := Mats.plain(Color(0.86, 0.87, 0.88), 0.15, 1.0, "sbsilver")
		var gold := Mats.plain(GOLD, 0.2, 1.0, "sbgold")
		var tb := Node3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(0.05, 0.007, 0.006)
		_mesh(tb, bm, silver, Transform3D.IDENTITY)
		_attach(pl, "Bip01_Spine2", tb, Vector3(0.0, 1.285, 0.128))
		var w := Node3D.new()
		var links := 7
		for i in links:
			var t := float(i) / float(links - 1)
			var p := Vector3(lerpf(-0.015, 0.11, t), -0.035 * sin(t * PI), 0.0)
			var cb := BoxMesh.new()
			cb.size = Vector3(0.022, 0.003, 0.003)
			_mesh(w, cb, gold, Transform3D(Basis.IDENTITY, p))
		_cyl(w, gold, Vector3(0.118, -0.012, 0.004), 0.018, 0.008, Basis(Vector3.RIGHT, PI * 0.5))
		_attach(pl, "Bip01_Spine", w, Vector3(0.0, 1.03, 0.13))

## Accessory on a torso bone, placed from the character's current pose a few frames later (like Person's hats).
func _attach(pl: Player, bone: String, node: Node3D, offset: Vector3) -> void:
	var skel: Skeleton3D = pl.person.skel
	if skel.find_bone(bone) < 0:
		bone = "Bip01_Spine1" if skel.find_bone("Bip01_Spine1") >= 0 else "Bip01_Spine"
	var att := BoneAttachment3D.new()
	att.bone_name = bone
	skel.add_child(att)
	att.add_child(node)
	node.visible = false
	for mi in node.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).layers = 2
	_acc.append([att, node, offset, 3])

func _fit_accessories() -> void:
	var pl: Player = world.player
	for a in _acc:
		if a[3] <= 0 or not is_instance_valid(a[1]):
			continue
		a[3] -= 1
		if a[3] > 0:
			continue
		var p: Node3D = pl.person
		var want := Transform3D(p.global_transform.basis.orthonormalized(), p.global_transform * (a[2] as Vector3))
		(a[1] as Node3D).transform = (a[0] as Node3D).global_transform.affine_inverse() * want
		(a[1] as Node3D).visible = true

# ------------------------------------------------------------------------------------------------ Noir Mode
func _noir() -> void:
	var want := Extras.has("noir") and Extras.noir_on
	if want and noir_layer == null:
		noir_layer = CanvasLayer.new()
		noir_layer.layer = -1
		noir_layer.name = "NoirMode"
		var cr := ColorRect.new()
		cr.set_anchors_preset(Control.PRESET_FULL_RECT)
		cr.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var sh := Shader.new()
		sh.code = """
shader_type canvas_item;
// Noir Mode (Oath Keeper Pack): black-and-white film stock, crushed blacks, grain, gate weave and flicker.
uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap;
uniform float contrast = 1.28;
uniform float grain = 0.075;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void fragment() {
	vec2 uv = SCREEN_UV + vec2(0.0, sin(TIME * 1.7) * 0.0006);
	vec3 c = texture(screen_tex, uv).rgb;
	float l = dot(c, vec3(0.3, 0.59, 0.11));
	l = clamp((l - 0.5) * contrast + 0.5, 0.0, 1.0);
	l = pow(l, 1.08);
	vec2 px = floor(SCREEN_UV / SCREEN_PIXEL_SIZE * 0.5);
	float n = hash(px + fract(TIME * 13.0) * vec2(97.3, 41.9)) - 0.5;
	l += n * grain * (1.0 - l * 0.6);
	vec2 d = SCREEN_UV - 0.5;
	l *= 1.0 - dot(d, d) * 0.75;
	l *= 0.975 + 0.025 * sin(TIME * 21.0);
	COLOR = vec4(vec3(clamp(l, 0.0, 1.0)) * vec3(1.0, 0.985, 0.95), 1.0);
}
"""
		var sm := ShaderMaterial.new()
		sm.shader = sh
		cr.material = sm
		noir_layer.add_child(cr)
		world.add_child(noir_layer)
	if noir_layer:
		noir_layer.visible = want

# ------------------------------------------------------------------------------------------------ per frame
## Called by World._interactions; returns true when it owns the prompt this frame.
func interact() -> bool:
	var pl: Player = world.player
	if pl == null or pl.vehicle != null or pl.input_locked:
		return false
	var p := pl.global_position
	var m: Missions = world.get("missions")
	if marker and marker.visible and m and m.active == "" and p.distance_to(marker.global_position) < 2.4:
		world.ui.prompt("[E / X]  The First Favor — Gino Valli (1953 bonus mission)")
		if Input.is_action_just_pressed("interact"):
			m.start(FirstFavor.ID)
		return true
	for k in spots:
		if p.distance_to(spots[k]) > 1.5:
			continue
		match k:
			"locker":
				world.ui.prompt("[E / X]  Weapon locker — take the Engraved .38")
				if Input.is_action_just_pressed("interact"):
					var have := int(pl.ammo.get("engraved38", 0))
					pl.give_weapon("engraved38", maxi(0, 36 - have))
					world.ui.toast("Engraved .38 · nickel, ivory grips, the family crest · 36 rounds", 3.5)
			"wardrobe":
				world.ui.prompt("[E / X]  Wardrobe — %s" % ("back to the everyday suit" if outfit_on else "put on your Sunday Best"))
				if Input.is_action_just_pressed("interact"):
					set_outfit(not outfit_on)
					world.ui.toast("Sunday Best: charcoal pinstripe, silver tie bar, pearl-gray fedora, gold pocket watch" if outfit_on else "Everyday suit", 3.5)
			"jukebox":
				world.ui.prompt("[E / X]  Jukebox — %s" % ("next record" if juke_i >= 0 else "play a record"))
				if Input.is_action_just_pressed("interact"):
					_juke_next()
			"bar":
				world.ui.prompt("[E / X]  Bar cart — pour a grappa")
				if Input.is_action_just_pressed("interact") and _drink_cd <= 0.0:
					_drink_cd = 30.0
					pl.health = minf(100.0, pl.health + 15.0)
					world.ui.toast("Grappa. Steadies the hands. (+15 health)", 3.0)
			"pool":
				world.ui.prompt("Pool table · the balls are racked")
			_:
				continue
		return true
	return false

func _process(dt: float) -> void:
	if world == null:
		return
	_drink_cd -= dt
	if not _acc.is_empty():
		_fit_accessories()
	var m: Missions = world.get("missions")
	if marker and m:
		marker.visible = m.active == "" and not m.is_done(FirstFavor.ID) and world.get("cinematic") != true
	# the bonus mission's score cue (CC-BY, assets/audio/music/covert_affair.ogg), ducked under dialogue
	var want := -60.0
	if m and m.active == FirstFavor.ID:
		want = -24.0 if (world.ui and world.ui.sub_panel.visible) else -15.0
		if not music.playing:
			music.play()
	music.volume_db = move_toward(music.volume_db, want, dt * 18.0)
	if music.playing and music.volume_db <= -59.0 and want <= -60.0:
		music.stop()

# ------------------------------------------------------------------------------------------------ screenshots
## g4_ok_garage (sedan + locker), g4_ok_hall (jukebox + pool table), g4_ok_bar (bar cart), g4_ok_renzo (Sunday Best).
func stage_shot(n: String) -> void:
	if ho == null:
		return
	var pl: Player = world.player
	var y := Hideout.H0
	match n:
		"g4_ok_garage":
			pl.global_position = ho.lp(11.0, 0.05, 2.4)
			pl.set_facing(ho.xf.basis.get_euler().y + PI)
			world.call("_shot_cam", ho.lp(12.6, 1.7, 1.2), ho.lp(6.3, 0.7, 7.2), 66.0)
		"g4_ok_locker":
			pl.global_position = ho.lp(ho.w - 2.2, 0.05, 2.6)
			world.call("_shot_cam", ho.lp(ho.w - 3.4, 1.6, 2.4), ho.lp(ho.w - 0.6, 1.1, 1.2), 60.0)
		"g4_ok_hall":
			pl.global_position = ho.lp(6.2, y + 0.05, 7.0)
			pl.set_facing(ho.xf.basis.get_euler().y - PI * 0.5)
			world.call("_shot_cam", ho.lp(7.4, y + 1.75, 6.5), ho.lp(1.2, y + 0.8, 8.6), 66.0)
		"g4_ok_bar":
			pl.global_position = ho.lp(4.6, y + 0.05, 4.4)
			world.call("_shot_cam", ho.lp(5.2, y + 1.5, 3.4), ho.lp(6.5, y + 0.7, 5.4), 60.0)
		"g4_ok_renzo":
			set_outfit(true)
			pl.global_position = ho.lp(10.5, y + 0.05, 8.2)
			var f: float = ho.xf.basis.get_euler().y
			pl.set_facing(f)
			var fwd := Vector3(sin(f), 0, cos(f))
			var at := pl.global_position + Vector3(0, 1.25, 0)
			world.call("_shot_cam", at + fwd * 1.9 + Vector3(0, 0.15, 0) + Vector3(fwd.z, 0, -fwd.x) * 0.4, at, 42.0)
