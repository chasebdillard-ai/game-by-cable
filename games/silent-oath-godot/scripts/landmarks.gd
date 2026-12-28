class_name Landmarks
extends RefCounted
## V1 visual pass (2026-12-27): period landmarks and street life, built into a Street/District's batch.
##  - Piazza Santa Lucella off Via Lucella: baroque fountain, palazzo facades, outdoor café, market stalls
##  - Via Lucella market dressing: produce stalls, laundry lines overhead, kiosks, mailboxes, clutter
##  - Via del Porto: streamline moderne corner block, a chrome diner, a Googie filling station with a
##    starburst neon sign (Halo Gasoline)
## Original geometry; scanned/modelled props are Mint (CC0) and Poly Haven (CC0), see ASSETS.md.

const PIAZZA_X0 := 20.0
const PIAZZA_X1 := 44.0
const PIAZZA_Z1 := 34.0          # back (south) building line of the piazza

static func neon(c: Color, e := 5.0) -> StandardMaterial3D:
	var key := "neon_%s_%.1f" % [c.to_html(), e]
	if Mats._cache.has(key):
		return Mats._cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.emission_enabled = true
	m.emission = c
	m.emission_energy_multiplier = e
	m.roughness = 0.4
	Mats._cache[key] = m
	return m

static func chrome() -> StandardMaterial3D:
	return Mats.plain(Color(0.9, 0.9, 0.92), 0.06, 1.0, "chrome")

static func steel() -> StandardMaterial3D:
	return Mats.plain(Color(0.74, 0.75, 0.77), 0.2, 1.0, "steel")

static func enamel(c: Color) -> StandardMaterial3D:
	var m := Mats.plain(c, 0.22, 0.0, "enamel")
	return m

static func _mi(parent: Node3D, mesh: Mesh, mat: Material, xf: Transform3D) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.transform = xf
	parent.add_child(mi)
	return mi

static func _cyl(parent: Node3D, r_top: float, r_bot: float, h: float, mat: Material, xf: Transform3D, seg := 32) -> MeshInstance3D:
	var c := CylinderMesh.new()
	c.top_radius = r_top
	c.bottom_radius = r_bot
	c.height = h
	c.radial_segments = seg
	return _mi(parent, c, mat, xf)

static func _neon_text(st: Street, xf: Transform3D, p: Vector3, text: String, px: float, col: Color) -> Label3D:
	var l := st._label(xf, p, text, px, col)
	l.shaded = false
	l.modulate = Color(col.r * 1.6, col.g * 1.6, col.b * 1.6)
	l.outline_size = 10
	l.outline_modulate = Color(col.r, col.g, col.b, 0.35)
	return l

static func _glow(st: Street, p: Vector3, c: Color, energy := 1.6, rng_m := 6.0) -> void:
	var l := OmniLight3D.new()
	l.light_color = c
	l.light_energy = energy
	l.omni_range = rng_m
	l.shadow_enabled = false
	l.position = p
	st.root.add_child(l)

# ============================================================================== Piazza Santa Lucella
## Paved square on the south side of Via Lucella (x 20..44) with palazzo facades round it, a baroque
## fountain, an outdoor café with white cloths and a few market stalls. Street._rows leaves the gap.
static func piazza(st: Street) -> void:
	var y := Street.CURB_H
	var F := Street.FRONT
	var cx := (PIAZZA_X0 + PIAZZA_X1) * 0.5
	var cz := (F + PIAZZA_Z1) * 0.5
	var paving := Mats.ground("cobblestone_floor_08", 1.6, Color(0.96, 0.92, 0.86), 0.3, 1.1)
	var c := Vector3(cx, y - 0.2, cz)
	var s := Vector3(PIAZZA_X1 - PIAZZA_X0, 0.4, PIAZZA_Z1 - F)
	st.batch.box(_k(paving), paving, Transform3D.IDENTITY, c, s, 1.0, ["ny"])
	st._col_box(c, s)
	# travertine bands across the paving (a period grid)
	var trav := Mats.surface("concrete_floor_02", 1.4, Color(0.92, 0.88, 0.8), 0.8)
	for k in range(1, 6):
		var z := F + (PIAZZA_Z1 - F) * k / 6.0
		st.batch.box(_k(trav), trav, Transform3D.IDENTITY, Vector3(cx, y + 0.005, z), Vector3(PIAZZA_X1 - PIAZZA_X0, 0.012, 0.35))
	for k in range(1, 4):
		var x := PIAZZA_X0 + (PIAZZA_X1 - PIAZZA_X0) * k / 4.0
		st.batch.box(_k(trav), trav, Transform3D.IDENTITY, Vector3(x, y + 0.005, cz), Vector3(0.35, 0.012, PIAZZA_Z1 - F))
	# palazzo facades closing the square: back (looks north), west side (looks east), east side (looks west)
	var idx := 900
	var x := PIAZZA_X0
	while x < PIAZZA_X1 - 1.0:
		var w := minf(12.0, PIAZZA_X1 - x)
		st.palazzo_next = true
		st._facade(Transform3D(Basis.IDENTITY, Vector3(x, 0, PIAZZA_Z1)), w, 4, idx, "", true)
		idx += 1
		x += w
	for side in [[PIAZZA_X0, -PI * 0.5], [PIAZZA_X1, PI * 0.5]]:
		var z := F + 0.0
		while z < PIAZZA_Z1 - 1.0:
			var w := minf(13.0, PIAZZA_Z1 - z)
			var xf: Transform3D
			if side[1] < 0:
				xf = Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(side[0], 0, z + w))
			else:
				xf = Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(side[0], 0, z))
			st.palazzo_next = true
			st._facade(xf, w, 4, idx, "", true)
			idx += 1
			z += w
	fountain(st, Vector3(cx, y, cz + 1.5))
	cafe(st, Vector3(PIAZZA_X0 + 2.2, y, F + 6.0), Vector3(0, 0, 1), 5)
	for k in 3:
		stall(st, Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(PIAZZA_X1 - 2.2, y, F + 5.5 + k * 3.2)), k)
	# laundry strung across the square between upper windows
	for k in 3:
		laundry(st, Vector3(PIAZZA_X0 + 0.3, Street.H0 + 2.6 + k * 3.3, F + 8.0 + k * 5.0), Vector3(PIAZZA_X1 - 0.3, Street.H0 + 2.4 + k * 3.3, F + 9.0 + k * 5.0), 100 + k)
	st.places["Piazza Santa Lucella"] = [Vector3(cx, y, F + 3.0), 0.0]
	# the leaning white bell tower rises behind the square's south side
	leaning_tower(st, Vector3(cx + 4.0, 0.0, PIAZZA_Z1 + 22.0))
	st.walk_lanes.append([Vector3(PIAZZA_X0 + 4.0, y, F + 4.5), Vector3(PIAZZA_X1 - 5.0, y, PIAZZA_Z1 - 5.0)])
	st.walk_lanes.append([Vector3(PIAZZA_X1 - 6.0, y, F + 3.0), Vector3(PIAZZA_X0 + 6.0, y, PIAZZA_Z1 - 4.0)])

## Baroque fountain: a lobed stone basin with a moulded rim, a rusticated rock centre carrying a
## sculpted figure, a tiered bowl spilling water, four spouts into the basin.
static func fountain(st: Street, p: Vector3) -> void:
	var stone := Mats.surface("plaster_stone_wall_01", 1.6, Color(0.93, 0.9, 0.84), 0.9)
	var trav := Mats.surface("concrete_floor_02", 1.0, Color(0.95, 0.92, 0.85), 0.7)
	var root := Node3D.new()
	root.name = "Fountain"
	root.position = p
	st.root.add_child(root)
	var R := 4.2
	# basin: eight lobes (cylinders) round a central drum, low moulded rim
	_cyl(root, R, R + 0.15, 0.62, stone, Transform3D(Basis.IDENTITY, Vector3(0, 0.31, 0)), 48)
	_cyl(root, R + 0.28, R + 0.28, 0.12, trav, Transform3D(Basis.IDENTITY, Vector3(0, 0.66, 0)), 48)
	for k in 8:
		var a := k * TAU / 8.0
		var q := Vector3(cos(a), 0, sin(a)) * (R - 0.2)
		_cyl(root, 1.0, 1.05, 0.62, stone, Transform3D(Basis.IDENTITY, q + Vector3(0, 0.31, 0)), 24)
		_cyl(root, 1.12, 1.12, 0.1, trav, Transform3D(Basis.IDENTITY, q + Vector3(0, 0.67, 0)), 24)
	# water surface just below the rim
	var wm := MeshInstance3D.new()
	var disc := CylinderMesh.new()
	disc.top_radius = R - 0.12
	disc.bottom_radius = R - 0.12
	disc.height = 0.02
	disc.radial_segments = 48
	wm.mesh = disc
	wm.material_override = Mats.water()
	wm.position = Vector3(0, 0.56, 0)
	root.add_child(wm)
	for k in 8:
		var a := k * TAU / 8.0
		var d2 := MeshInstance3D.new()
		var dm := CylinderMesh.new()
		dm.top_radius = 0.9
		dm.bottom_radius = 0.9
		dm.height = 0.02
		d2.mesh = dm
		d2.material_override = Mats.water()
		d2.position = Vector3(cos(a), 0, sin(a)) * (R - 0.2) + Vector3(0, 0.561, 0)
		root.add_child(d2)
	# rock pedestal (rusticated, stacked rough drums) + figure on top
	var rock := Mats.surface("stone_wall", 1.2, Color(0.86, 0.83, 0.78), 1.0)
	_cyl(root, 1.1, 1.5, 1.4, rock, Transform3D(Basis.IDENTITY, Vector3(0, 1.2, 0)), 9)
	_cyl(root, 0.8, 1.1, 1.0, rock, Transform3D(Basis(Vector3.UP, 0.4), Vector3(0, 2.4, 0)), 7)
	_cyl(root, 0.9, 0.7, 0.25, trav, Transform3D(Basis.IDENTITY, Vector3(0, 3.0, 0)), 24)
	st.world.call("place_model", "classical-marble-statue", Transform3D(Basis(Vector3.UP, PI).scaled(Vector3.ONE * 1.1), p + Vector3(0, 3.12, 0)), 1.0)
	# tiered bowl spilling into the basin on two sides
	for k in 2:
		var off := Vector3(2.4 * (1 - 2 * k), 0, 0)
		st.world.call("place_model", "stone-garden-fountain", Transform3D(Basis(Vector3.UP, k * PI).scaled(Vector3.ONE * 0.9), p + off + Vector3(0, 0.3, 0)), 1.0)
	# water: falling jets from the rock into the basin (particles) and a soft splash
	for k in 4:
		var a := k * TAU / 4.0 + PI * 0.25
		var jet := GPUParticles3D.new()
		jet.amount = 60
		jet.lifetime = 0.9
		var pm := ParticleProcessMaterial.new()
		pm.direction = Vector3(cos(a), 0.6, sin(a))
		pm.spread = 6.0
		pm.initial_velocity_min = 2.4
		pm.initial_velocity_max = 2.8
		pm.gravity = Vector3(0, -9.8, 0)
		pm.scale_min = 0.5
		pm.scale_max = 0.9
		jet.process_material = pm
		var q := QuadMesh.new()
		q.size = Vector2(0.07, 0.16)
		var m := StandardMaterial3D.new()
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.albedo_color = Color(0.85, 0.92, 0.98, 0.5)
		m.roughness = 0.05
		m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		q.material = m
		jet.draw_pass_1 = q
		jet.position = Vector3(cos(a), 0, sin(a)) * 0.9 + Vector3(0, 1.9, 0)
		root.add_child(jet)
	# collision: the basin rim (sit/stand on it) and the pedestal
	st._col_box(p + Vector3(0, 0.36, 0), Vector3(R * 1.7, 0.72, R * 1.7))
	st._col_box(p + Vector3(0, 1.6, 0), Vector3(2.4, 3.2, 2.4))
	for mi in root.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).gi_mode = GeometryInstance3D.GI_MODE_STATIC

## Outdoor café: `n` bentwood tables with long white cloths, two chairs each, an umbrella over every
## other table, a glass, a carafe or a cup on each.
static func cafe(st: Street, p: Vector3, along: Vector3, n: int) -> void:
	var cloth := Mats.plain(Color(0.96, 0.95, 0.92), 0.85, 0.0, "tablecloth")
	cloth.cull_mode = BaseMaterial3D.CULL_DISABLED
	for k in n:
		var t := p + along * (k * 2.6) + Vector3((k % 2) * 1.4, 0, 0)
		st.world.call("place_model", "cafe-bistro-table", Transform3D(Basis.IDENTITY, t), 1.0)
		# long cloth over the round top, falling to just above the paving
		var root := st.root
		_cyl(root, 0.4, 0.46, 0.5, cloth, Transform3D(Basis.IDENTITY, t + Vector3(0, 0.5, 0)), 28)
		_cyl(root, 0.405, 0.405, 0.012, cloth, Transform3D(Basis.IDENTITY, t + Vector3(0, 0.752, 0)), 28)
		for sgn in [-1.0, 1.0]:
			var cp := t + Vector3(sgn * 0.62, 0, 0.05 * sgn)
			st.world.call("place_model", "stackable-cafe-chair", Transform3D(Basis(Vector3.UP, -sgn * PI * 0.5 + 0.2 * sgn), cp), 1.0)
		var tbl := ["glass-of-red-wine", "green-wine-bottle", "stemmed-wine-glass", "white-porcelain-dinner-plate"]
		st.world.call("place_model", tbl[k % tbl.size()], Transform3D(Basis.IDENTITY, t + Vector3(0.08, 0.76, 0.05)), 1.0)
		if k % 2 == 0:
			st.world.call("place_model", "patio-umbrella", Transform3D(Basis.IDENTITY, t + Vector3(0.0, 0.0, 0.0)), 1.0)
		st._col_box(t + Vector3(0, 0.38, 0), Vector3(0.8, 0.76, 0.8))

## Market stall with produce: baskets, melons, crates under the striped awning of the stall.
## Goods rest ON the counter / crate top (heights measured from the models, data/prop_fit.json via
## tools/prop_fit.py) instead of a guessed 0.95 m that left them floating 18 cm above the counter.
static func stall(st: Street, xf: Transform3D, k: int) -> void:
	st.world.call("place_model", "wooden-market-stall", xf, 1.0)
	var goods := ["wicker-fruit-basket", "whole-watermelon", "wicker-fruit-basket", "wicker_basket_01"]
	for j in 3:
		var lx := -0.6 + j * 0.6
		var item: String = goods[(k + j) % goods.size()]
		var gy := Landmarks.rest_y("wooden-market-stall", lx, 0.35, item, 0.77)
		st.world.call("place_model", item, Transform3D(xf.basis * Basis(Vector3.UP, j * 1.3), xf * Vector3(lx, gy, 0.35)), 1.0)
	var cxf := xf * Transform3D(Basis(Vector3.UP, 0.3), Vector3(1.35, 0, 0.6))
	st.world.call("place_model", "wooden_crate_01", cxf, 1.0)
	var my := Landmarks.rest_y("wooden_crate_01", 0.0, 0.0, "whole-watermelon", 0.34)
	st.world.call("place_model", "whole-watermelon", Transform3D(Basis.IDENTITY, cxf * Vector3(0, my, 0)), 1.0)
	st._col_box(xf * Vector3(0, 1.0, 0), Vector3(2.2, 2.0, 2.2), xf.basis.get_euler().y)

static var _pfit := {}
## Height (support model space) at which `item`'s origin must sit for it to rest on `support` at local x,z.
static func rest_y(support: String, x: float, z: float, item: String, fallback: float) -> float:
	if _pfit.is_empty():
		var f := FileAccess.open("res://data/prop_fit.json", FileAccess.READ)
		_pfit = JSON.parse_string(f.get_as_text()) if f else {"supports": {}, "items": {}}
	var sp: Dictionary = _pfit["supports"].get(support, {})
	var h := fallback
	if not sp.is_empty():
		var ix := int(round((x - float(sp["x0"])) / float(sp["step"])))
		var iz := int(round((z - float(sp["z0"])) / float(sp["step"])))
		if iz >= 0 and iz < int(sp["nz"]) and ix >= 0 and ix < int(sp["nx"]):
			var v := float(sp["h"][iz][ix])
			if v > 0.0:
				h = v
	var it: Dictionary = _pfit["items"].get(item, {})
	return h - float(it.get("min_y", 0.0))

## A washing line between two points with sheets, shirts and towels pegged on it.
static func laundry(st: Street, a: Vector3, b: Vector3, seed_i: int) -> void:
	var r := RandomNumberGenerator.new()
	r.seed = seed_i * 131
	var rope := Mats.plain(Color(0.75, 0.72, 0.65), 0.9, 0.0, "rope")
	var d := b - a
	var L := d.length()
	var n := int(L / 0.35)
	var prev := a
	for i in range(1, n + 1):
		var t := float(i) / n
		var q := a + d * t + Vector3(0, -sin(t * PI) * L * 0.035, 0)
		var mid := (prev + q) * 0.5
		var seg := q - prev
		var bas := Basis.looking_at(seg.normalized(), Vector3.UP) if seg.length() > 0.001 else Basis.IDENTITY
		st.batch.box("rope_%d" % rope.get_instance_id(), rope, Transform3D(bas, mid), Vector3.ZERO, Vector3(0.015, 0.015, seg.length()))
		prev = q
	var cols := [Color(0.95, 0.94, 0.9), Color(0.85, 0.88, 0.95), Color(0.9, 0.86, 0.7), Color(0.7, 0.2, 0.18), Color(0.95, 0.95, 0.95), Color(0.55, 0.65, 0.8), Color(0.92, 0.84, 0.86)]
	var x := 0.6
	while x < L - 0.6:
		var t := x / L
		var q := a + d * t + Vector3(0, -sin(t * PI) * L * 0.035, 0)
		var wdt := r.randf_range(0.45, 1.3)
		var h := r.randf_range(0.5, 1.2) if wdt > 0.9 else r.randf_range(0.5, 0.75)
		var cl := Mats.linen(cols[r.randi() % cols.size()])
		var side := d.normalized()
		var fwd := side.cross(Vector3.UP).normalized()
		var bas := Basis(side, Vector3.UP, fwd)
		# slight sway out of plane so sheets read as cloth, not cards
		bas = bas.rotated(side, r.randf_range(-0.12, 0.12))
		st.batch.quad("linen_%d" % cl.get_instance_id(), cl, Transform3D(bas, q + Vector3(0, -h * 0.5, 0)), Vector3.ZERO, Vector3(wdt * 0.5, 0, 0), Vector3(0, h * 0.5, 0))
		x += wdt + r.randf_range(0.1, 0.4)

# ============================================================================== Via Lucella dressing
## Market stalls and crates along the south sidewalk west of the trattoria, laundry across the street,
## newsstand, telephone kiosk, mailbox, call box, parking meters, bins, a vending box, water tanks.
static func dress_lucella(st: Street) -> void:
	var y := Street.CURB_H
	var F := Street.FRONT
	var R := Street.ROAD_HALF
	# market run on the south sidewalk (between the café/trattoria end and the barber)
	var sx := -30.0
	var k := 0
	while sx < -9.0:
		stall(st, Transform3D(Basis(Vector3.UP, PI), Vector3(sx, y, R + 1.35)), k)
		k += 1
		sx += 3.4
	# crates of produce stacked at shop doors
	for p in [Vector3(-33.5, y, F - 0.55), Vector3(-41.0, y, -F + 0.5), Vector3(12.0, y, -F + 0.5), Vector3(-52.0, y, F - 0.5)]:
		var cb := Basis(Vector3.UP, randf() * 0.4)
		st.world.call("place_model", "wooden_crate_02", Transform3D(cb, p), 1.0)
		st.world.call("place_model", "wicker-fruit-basket", Transform3D(cb, p + Vector3(0, Landmarks.rest_y("wooden_crate_02", 0.0, 0.0, "wicker-fruit-basket", 0.45), 0)), 1.0)
	# laundry across Via Lucella (between opposite upper windows)
	var lx := -46.0
	var i := 0
	while lx < 52.0:
		if absf(lx) > 9.0:
			laundry(st, Vector3(lx, Street.H0 + 2.7 + (i % 2) * 3.3, -F - 0.05), Vector3(lx + 1.5, Street.H0 + 2.5 + (i % 2) * 3.3, F + 0.05), i)
		lx += 7.5 + (i % 3) * 1.5
		i += 1
	# street furniture
	var items := [
		["street-newsstand-kiosk", Vector3(-17.5, y, -R - 1.7), PI * 0.5],
		["telephone-kiosk", Vector3(16.5, y, R + 0.75), PI],
		["curbside-collection-mailbox", Vector3(-24.0, y, -R - 0.45), 0.0],
		["fire-alarm-call-box", Vector3(27.5, y, -R - 0.4), 0.0],
		["newspaper-vending-box", Vector3(-16.2, y, -R - 0.5), 0.0],
		["metal-garbage-can", Vector3(4.6, y, R + 0.55), 0.6],
		["metal-garbage-can", Vector3(-38.0, y, -F + 0.45), 0.2],
		["metal_trash_can", Vector3(40.0, y, R + 0.5), 0.0],
		["painted_wooden_bench", Vector3(-27.0, y, -F + 0.55), 0.0],
		["trashbag", Vector3(-37.4, y, -F + 0.4), 0.0],
		["cardboard_box_01", Vector3(-36.6, y, -F + 0.45), 0.4],
		["wooden_barrels_01", Vector3(46.0, y, -F + 0.6), 0.0],
	]
	for it in items:
		st.world.call("place_model", it[0], Transform3D(Basis(Vector3.UP, it[2]), it[1]), 1.0)
		st._col_box((it[1] as Vector3) + Vector3(0, 0.6, 0), Vector3(0.6, 1.2, 0.6))
	# parking meters along the north curb next to the parking spots
	for mx in [-17.0, -11.0, 11.5, 17.5, 27.0]:
		st.world.call("place_model", "coin-parking-meter", Transform3D(Basis(Vector3.UP, PI), Vector3(mx, y, -R - 0.32)), 1.0)
	# rooftop water tanks on some Via Lucella blocks (none on the Lavanderia row: mission 22's plank walk
	# runs over those roofs, see Missions._rooftops)
	var lav: Dictionary = st.facades.get("Lavanderia", {})
	var n := 0
	for nm in st.facades:
		var fd: Dictionary = st.facades[nm]
		var xf: Transform3D = fd["xf"]
		if absf(xf.origin.z) > 12.0 or absf(xf.origin.x) > 100.0:
			continue
		if not lav.is_empty():
			var lxf: Transform3D = lav["xf"]
			if absf(lxf.origin.z - xf.origin.z) < 0.5 and absf(lxf.origin.x - xf.origin.x) < 60.0:
				continue
		if n % 3 == 0:
			var H: float = fd["H"]
			st.world.call("place_model", "wooden-water-tower", xf * Transform3D(Basis(Vector3.UP, n * 0.7).scaled(Vector3.ONE * 0.8), Vector3(float(fd["w"]) * 0.6, H + 0.5, 9.5)), 1.0)
		n += 1

# ============================================================================== Via del Porto
## Streamline moderne corner block: cream stucco with continuous ribbon windows that wrap a rounded
## corner, horizontal speed lines, a corner drum and a vertical neon fin sign. `xf` is a facade frame
## (front z = 0 toward the street, +X along it); the rounded corner is at x = w.
static func streamline(st: Street, xf: Transform3D, w: float, floors: int, idx: int) -> void:
	var D := 12.0
	var Rr := 4.0
	var H := Street.H0 + floors * Street.HF
	var stucco := Mats.surface("plastered_wall_04", 2.4, Color(0.96, 0.93, 0.84), 0.8)
	var band := Mats.plain(Color(0.08, 0.1, 0.11), 0.06, 0.2, "ribbonglass")
	var vit := Mats.plain(Color(0.03, 0.03, 0.035), 0.05, 0.0, "vitrolite")
	var root := Node3D.new()
	root.name = "Moderne_%d" % idx
	root.transform = xf
	st.root.add_child(root)
	var rot := xf.basis.get_euler().y
	# core masses (dark glass, seen in the ribbon bands)
	st.batch.box(_k(band), band, xf, Vector3((w - Rr) * 0.5, H * 0.5, D * 0.5), Vector3(w - Rr, H, D))
	st.batch.box(_k(band), band, xf, Vector3(w - Rr * 0.5, H * 0.5, Rr + (D - Rr) * 0.5), Vector3(Rr, H, D - Rr))
	_cyl(root, Rr, Rr, H, band, Transform3D(Basis.IDENTITY, Vector3(w - Rr, H * 0.5, Rr)), 40)
	# stucco bands: sill band + lintel band per floor, protruding; they wrap the corner
	var bands := [[0.0, 0.75]]   # base plinth handled below
	for f in floors:
		var y0 := Street.H0 + f * Street.HF
		bands.append([y0 - 0.55, 1.45])        # spandrel between ribbons
	bands.append([H - 0.55, 1.6])               # parapet
	for b in bands.slice(1):
		var yb: float = b[0]
		var hb: float = b[1]
		st.batch.box(_k(stucco), stucco, xf, Vector3((w - Rr) * 0.5, yb + hb * 0.5, D * 0.5 - 0.14), Vector3(w - Rr, hb, D + 0.28))
		st.batch.box(_k(stucco), stucco, xf, Vector3(w - Rr * 0.5 + 0.07, yb + hb * 0.5, Rr + (D - Rr) * 0.5), Vector3(Rr + 0.14, hb, D - Rr))
		_cyl(root, Rr + 0.14, Rr + 0.14, hb, stucco, Transform3D(Basis.IDENTITY, Vector3(w - Rr, yb + hb * 0.5, Rr)), 40)
		# three thin speed lines on each band
		for j in 3:
			var ly := yb + hb * (0.3 + j * 0.2)
			st.batch.box("speed", Mats.plain(Color(0.55, 0.12, 0.1), 0.4, 0.0, "speedline"), xf, Vector3((w - Rr) * 0.5, ly, -0.16), Vector3(w - Rr, 0.05, 0.04))
	# chrome mullions in the ribbons
	var cm := chrome()
	var mx := 1.2
	while mx < w - Rr:
		st.batch.box(_k(cm), cm, xf, Vector3(mx, (Street.H0 + H) * 0.5, -0.02), Vector3(0.05, H - Street.H0, 0.06))
		mx += 1.5
	# lit rooms behind some ribbon panes (warm at night through World's lit-room pass)
	var r := RandomNumberGenerator.new()
	r.seed = idx * 17
	for f in floors:
		var y0 := Street.H0 + f * Street.HF + 0.9
		var px := 0.5
		while px < w - Rr - 1.4:
			if r.randf() < 0.4:
				var room := Mats.room(true, r.randi_range(0, 3))
				st.batch.quad("room_true_%d" % room.get_instance_id(), room, xf, Vector3(px + 0.7, y0 + 0.55, -0.015), Vector3(-0.68, 0, 0), Vector3(0, 0.55, 0))
			px += 1.5
	# ground floor: black vitrolite plinth, wide shop glass with chrome frames, sign band
	st.batch.box(_k(vit), vit, xf, Vector3((w - Rr) * 0.5, 0.4, -0.1), Vector3(w - Rr, 0.8, 0.2))
	_cyl(root, Rr + 0.1, Rr + 0.1, 0.8, vit, Transform3D(Basis.IDENTITY, Vector3(w - Rr, 0.4, Rr)), 40)
	st.batch.box(_k(cm), cm, xf, Vector3((w - Rr) * 0.5, 0.82, -0.18), Vector3(w - Rr, 0.05, 0.06))
	st.batch.box(_k(cm), cm, xf, Vector3((w - Rr) * 0.5, 3.35, -0.18), Vector3(w - Rr, 0.06, 0.08))
	var shop := Mats.shop_interior(Color(0.75, 0.62, 0.48))
	shop.cull_mode = BaseMaterial3D.CULL_DISABLED
	st.batch.box("shop_%d" % shop.get_instance_id(), shop, xf, Vector3((w - Rr) * 0.5, 2.0, 2.2), Vector3(w - Rr - 0.4, 2.6, 4.0))
	st.batch.box(_k(stucco), stucco, xf, Vector3((w - Rr) * 0.5, 3.9, -0.12), Vector3(w - Rr, 1.0, 0.24))
	var name: String = st._pick_name(idx)
	var lbl := st._label(xf, Vector3((w - Rr) * 0.5, 3.9, -0.26), name.to_upper(), 0.0042, Color(0.85, 0.86, 0.9))
	lbl.font = load("res://assets/fonts/Oswald.ttf")
	# corner drum on the roof + flag mast, vertical fin sign with neon letters on the curve
	_cyl(root, Rr * 0.55, Rr * 0.55, 2.2, stucco, Transform3D(Basis.IDENTITY, Vector3(w - Rr, H + 1.1, Rr)), 32)
	for j in 3:
		_cyl(root, Rr * 0.56, Rr * 0.56, 0.06, Mats.plain(Color(0.55, 0.12, 0.1), 0.4, 0.0, "speedline"), Transform3D(Basis.IDENTITY, Vector3(w - Rr, H + 0.8 + j * 0.45, Rr)), 32)
	_cyl(root, 0.04, 0.06, 4.5, cm, Transform3D(Basis.IDENTITY, Vector3(w - Rr, H + 4.4, Rr)), 8)
	var diag := Vector3(1, 0, -1).normalized()
	var fin_c := Vector3(w - Rr, 0, Rr) + diag * (Rr + 0.75)
	var fin_xf := Transform3D(Basis(Vector3.UP, -PI * 0.25), fin_c)
	var fh := minf(7.5, H - Street.H0 - 0.5)
	_mi(root, _box(0.25, fh, 1.1), enamel(Color(0.55, 0.08, 0.07)), fin_xf.translated_local(Vector3(0, Street.H0 + 0.5 + fh * 0.5, 0)))
	var letters := name.to_upper().replace(" ", "")
	if letters.length() > 8:
		letters = letters.substr(0, 8)
	var col := Color(1.0, 0.82, 0.45)
	for j in letters.length():
		for sgn in [-1.0, 1.0]:
			var lp := fin_xf * Vector3(sgn * 0.14, Street.H0 + 0.5 + fh - 0.5 - j * (fh - 0.6) / letters.length(), 0)
			var l := Label3D.new()
			l.text = letters[j]
			l.font = load("res://assets/fonts/Oswald.ttf")
			l.font_size = 96
			l.pixel_size = 0.0075
			l.shaded = false
			l.modulate = col * 1.6
			l.double_sided = false
			l.transform = xf * Transform3D(Basis(Vector3.UP, -PI * 0.25 + (PI * 0.5 if sgn > 0 else -PI * 0.5)), lp)
			st.root.add_child(l)
	_glow(st, xf * (fin_c + Vector3(0, Street.H0 + fh * 0.5, 0)), col, 1.2, 7.0)
	# collision
	st._col_box(xf * Vector3((w - Rr) * 0.5, H * 0.5, D * 0.5), Vector3(w - Rr, H, D), rot)
	st._col_box(xf * Vector3(w - Rr * 0.5, H * 0.5, Rr + (D - Rr) * 0.5), Vector3(Rr, H, D - Rr), rot)
	var cs := CollisionShape3D.new()
	var cyl := CylinderShape3D.new()
	cyl.radius = Rr + 0.1
	cyl.height = H
	cs.shape = cyl
	cs.position = xf * Vector3(w - Rr, H * 0.5, Rr)
	st.body.add_child(cs)
	st.set_meta("moderne", name)
	st.places[name] = [xf * Vector3((w - Rr) * 0.5, Street.CURB_H, -1.3), rot]
	st.facades[name] = {"xf": xf, "w": w, "door_x": (w - Rr) * 0.5, "floors": floors, "H": H}

static func _k(m: Material) -> String:
	return "lm_%d" % m.get_instance_id()

static func _box(x: float, y: float, z: float) -> BoxMesh:
	var b := BoxMesh.new()
	b.size = Vector3(x, y, z)
	return b

## Chrome diner: a rounded-end stainless car with red enamel stripes, a band of windows onto a lit
## counter with stools, a barrel roof and a red neon DINER sign on the roof. Lot frame `xf` (front z = 0).
static func diner(st: Street, xf: Transform3D, w: float, idx: int) -> void:
	var name: String = st._pick_name(idx)
	var rot := xf.basis.get_euler().y
	var root := Node3D.new()
	root.name = "Diner"
	root.transform = xf
	st.root.add_child(root)
	var L := minf(w - 1.6, 15.0)
	var Wd := 5.2
	var x0 := (w - L) * 0.5
	var z0 := 1.2
	var zc := z0 + Wd * 0.5
	var Rr := Wd * 0.5
	var stl := steel()
	var red := enamel(Color(0.68, 0.05, 0.06))
	var cm := chrome()
	var cream := enamel(Color(0.95, 0.92, 0.82))
	var y := Street.CURB_H
	# lot paving + the masonry building behind
	var pave := Mats.ground("concrete_pavement", 2.5, Color(0.95, 0.93, 0.9), 0.3, 1.2)
	st.batch.box(_k(pave), pave, xf, Vector3(w * 0.5, y - 0.2, 4.0), Vector3(w, 0.4, 8.0), 1.0, ["ny"])
	var brick := Mats.surface("brick_wall_001", 2.0, Color(0.9, 0.82, 0.76))
	st.batch.box(_k(brick), brick, xf, Vector3(w * 0.5, 4.5, 10.0), Vector3(w, 9.0, 4.0), 1.0, ["ny"])
	st._col_box(xf * Vector3(w * 0.5, 4.5, 10.0), Vector3(w, 9.0, 4.0), rot)
	# straight body between the rounded ends
	var xs0 := x0 + Rr
	var xs1 := x0 + L - Rr
	var Ls := xs1 - xs0
	var mid := (xs0 + xs1) * 0.5
	# foundation, fluted stainless lower panel, red stripes, window band, upper panel, roof
	st.batch.box("dinerbase", Mats.surface("brick_wall_001", 1.5, Color(0.5, 0.42, 0.38)), xf, Vector3(mid, y + 0.25, zc), Vector3(Ls, 0.5, Wd - 0.1))
	for zz in [z0, z0 + Wd]:
		var sgn := -1.0 if zz == z0 else 1.0
		st.batch.box(_k(stl), stl, xf, Vector3(mid, y + 1.05, zz), Vector3(Ls, 1.1, 0.12))
		var fx := xs0 + 0.06
		while fx < xs1:
			st.batch.box(_k(stl), stl, xf, Vector3(fx, y + 1.05, zz + sgn * 0.07), Vector3(0.035, 1.05, 0.03))
			fx += 0.12
		for j in 3:
			st.batch.box(_k(red), red, xf, Vector3(mid, y + 0.68 + j * 0.16, zz + sgn * 0.09), Vector3(Ls, 0.07, 0.03))
		st.batch.box(_k(cm), cm, xf, Vector3(mid, y + 1.62, zz + sgn * 0.08), Vector3(Ls, 0.06, 0.06))
		st.batch.box(_k(cm), cm, xf, Vector3(mid, y + 2.92, zz + sgn * 0.08), Vector3(Ls, 0.06, 0.06))
		st.batch.box(_k(stl), stl, xf, Vector3(mid, y + 3.35, zz), Vector3(Ls, 0.8, 0.12))
		st.batch.box(_k(red), red, xf, Vector3(mid, y + 3.35, zz + sgn * 0.08), Vector3(Ls, 0.3, 0.03))
		if sgn < 0:
			st.batch.quad("glass", Mats.glass(), xf, Vector3(mid, y + 2.27, zz), Vector3(-Ls * 0.5, 0, 0), Vector3(0, 0.62, 0))
			var wx := xs0 + 0.9
			while wx < xs1 - 0.4:
				st.batch.box(_k(cm), cm, xf, Vector3(wx, y + 2.27, zz - 0.02), Vector3(0.06, 1.26, 0.05))
				wx += 1.1
		else:
			st.batch.box(_k(stl), stl, xf, Vector3(mid, y + 2.27, zz), Vector3(Ls, 1.3, 0.12))
	# rounded ends: stainless drums with the same stripes, glass band on the street half
	for ex in [xs0, xs1]:
		var ep := Vector3(ex, 0, zc)
		_cyl(root, Rr, Rr, 0.5, Mats.surface("brick_wall_001", 1.5, Color(0.5, 0.42, 0.38)), Transform3D(Basis.IDENTITY, ep + Vector3(0, y + 0.25, 0)), 32)
		_cyl(root, Rr, Rr, 1.1, stl, Transform3D(Basis.IDENTITY, ep + Vector3(0, y + 1.05, 0)), 40)
		for j in 3:
			_cyl(root, Rr + 0.02, Rr + 0.02, 0.07, red, Transform3D(Basis.IDENTITY, ep + Vector3(0, y + 0.68 + j * 0.16, 0)), 40)
		_cyl(root, Rr - 0.05, Rr - 0.05, 1.3, Mats.glass(), Transform3D(Basis.IDENTITY, ep + Vector3(0, y + 2.27, 0)), 40)
		_cyl(root, Rr, Rr, 0.8, stl, Transform3D(Basis.IDENTITY, ep + Vector3(0, y + 3.35, 0)), 40)
		_cyl(root, Rr + 0.02, Rr + 0.02, 0.3, red, Transform3D(Basis.IDENTITY, ep + Vector3(0, y + 3.35, 0)), 40)
		_cyl(root, Rr * 0.97, Rr, 0.22, cream, Transform3D(Basis.IDENTITY, ep + Vector3(0, y + 3.86, 0)), 40)
	# barrel roof over the straight part
	var roof := MeshInstance3D.new()
	var rc := CylinderMesh.new()
	rc.top_radius = Rr
	rc.bottom_radius = Rr
	rc.height = Ls
	roof.mesh = rc
	roof.material_override = cream
	roof.transform = Transform3D(Basis(Vector3.FORWARD, PI * 0.5).scaled(Vector3(1.0, 0.3, 1.0)), Vector3(mid, y + 3.75, zc))
	root.add_child(roof)
	# vestibule with a glass door in the middle of the front
	st.batch.box(_k(stl), stl, xf, Vector3(mid, y + 1.6, z0 - 0.6), Vector3(1.8, 3.2, 1.2))
	st.batch.quad("glass", Mats.glass(), xf, Vector3(mid, y + 1.4, z0 - 1.21), Vector3(-0.5, 0, 0), Vector3(0, 1.1, 0))
	st.batch.box(_k(red), red, xf, Vector3(mid, y + 3.0, z0 - 1.22), Vector3(1.8, 0.25, 0.03))
	st.batch.box(_k(pave), pave, xf, Vector3(mid, y + 0.1, z0 - 1.6), Vector3(2.4, 0.2, 0.8))
	# interior seen through the glass: checker floor, counter with red top, stools, jukebox, globes
	var floor_m := checker()
	st.batch.box(_k(floor_m), floor_m, xf, Vector3(mid, y + 0.52, zc), Vector3(Ls + Wd * 0.8, 0.04, Wd - 0.3))
	var inner := Mats.shop_interior(Color(0.95, 0.88, 0.72))
	inner.cull_mode = BaseMaterial3D.CULL_DISABLED
	st.batch.box("shop_%d" % inner.get_instance_id(), inner, xf, Vector3(mid, y + 2.3, zc + 1.9), Vector3(Ls + 1.0, 3.4, 0.2))
	st.batch.box(_k(stl), stl, xf, Vector3(mid, y + 1.05, zc + 0.9), Vector3(Ls - 1.0, 1.0, 0.6))
	st.batch.box(_k(red), red, xf, Vector3(mid, y + 1.58, zc + 0.85), Vector3(Ls - 0.9, 0.06, 0.75))
	var sxp := xs0 + 0.8
	while sxp < xs1 - 0.6:
		st.world.call("place_model", "counter-height-stool", Transform3D(Basis.IDENTITY, xf * Vector3(sxp, y + 0.52, zc + 0.15)), 1.0)
		sxp += 1.0
	st.world.call("place_model", "retro-jukebox", xf * Transform3D(Basis(Vector3.UP, PI), Vector3(xs1 + 0.6, y + 0.52, zc + 0.4)), 1.0)
	for gx in [mid - Ls * 0.3, mid, mid + Ls * 0.3]:
		st.world.call("place_model", "globe-ceiling-lamp", Transform3D(Basis.IDENTITY, xf * Vector3(gx, y + 2.85, zc)), 1.0)
	var il := OmniLight3D.new()
	il.light_color = Color(1.0, 0.88, 0.7)
	il.light_energy = 1.4
	il.omni_range = 7.0
	il.position = xf * Vector3(mid, y + 2.9, zc)
	st.root.add_child(il)
	# roof sign: chrome-framed red enamel board, neon DINER letters, a little star on top
	var sx := mid
	var sy := y + 4.9
	st.batch.box(_k(cm), cm, xf, Vector3(sx - 2.2, y + 4.2, zc), Vector3(0.08, 1.0, 0.08))
	st.batch.box(_k(cm), cm, xf, Vector3(sx + 2.2, y + 4.2, zc), Vector3(0.08, 1.0, 0.08))
	st.batch.box(_k(red), red, xf, Vector3(sx, sy + 0.2, zc), Vector3(5.4, 1.4, 0.25))
	st.batch.box(_k(cm), cm, xf, Vector3(sx, sy + 0.94, zc), Vector3(5.5, 0.08, 0.3))
	st.batch.box(_k(cm), cm, xf, Vector3(sx, sy - 0.54, zc), Vector3(5.5, 0.08, 0.3))
	var nl := _neon_text(st, xf, Vector3(sx, sy + 0.2, zc - 0.14), "DINER", 0.0105, Color(1.0, 0.95, 0.85))
	nl.font = load("res://assets/fonts/Oswald.ttf")
	var top := _neon_text(st, xf, Vector3(sx, y + 3.0, z0 - 1.25), name.to_upper(), 0.0034, Color(1.0, 0.85, 0.5))
	top.font = load("res://assets/fonts/Oswald.ttf")
	_glow(st, xf * Vector3(sx, sy, zc - 1.2), Color(1.0, 0.3, 0.25), 1.4, 8.0)
	# collision: body
	st._col_box(xf * Vector3(mid, y + 2.0, zc), Vector3(L, 4.0, Wd), rot)
	st._col_box(xf * Vector3(mid, y + 1.6, z0 - 0.6), Vector3(1.8, 3.2, 1.2), rot)
	st.places[name] = [xf * Vector3(mid, Street.CURB_H, -1.0), rot]
	st.facades[name] = {"xf": xf, "w": w, "door_x": mid, "floors": 1, "H": 5.5}
	for mi in root.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).gi_mode = GeometryInstance3D.GI_MODE_STATIC

static func checker() -> StandardMaterial3D:
	if Mats._cache.has("checker"):
		return Mats._cache["checker"]
	var img := Image.create(256, 256, true, Image.FORMAT_RGB8)
	for yy in 256:
		for xx in 256:
			var on := ((xx / 32) + (yy / 32)) % 2 == 0
			var c := Color(0.93, 0.92, 0.88) if on else Color(0.06, 0.06, 0.07)
			img.set_pixel(xx, yy, c)
	img.generate_mipmaps()
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.roughness = 0.18
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3.ONE * 0.85
	Mats._cache["checker"] = m
	return m

## Googie filling station (Halo Gasoline): open forecourt, an up-swept butterfly canopy on raked
## columns over the pump island, three red pumps with lit globes, a white enamel station with service
## bays at the back, and a tall pole sign with a neon halo and a starburst.
static func gas_station(st: Street, xf: Transform3D, w: float, idx: int) -> void:
	var name: String = st._pick_name(idx)
	var rot := xf.basis.get_euler().y
	var root := Node3D.new()
	root.name = "GasStation"
	root.transform = xf
	st.root.add_child(root)
	var y := Street.CURB_H
	var D := 12.0
	var white := enamel(Color(0.95, 0.95, 0.93))
	var red := enamel(Color(0.72, 0.06, 0.05))
	var teal := enamel(Color(0.2, 0.62, 0.6))
	var cm := chrome()
	var conc := Mats.ground("concrete_pavement", 3.0, Color(0.9, 0.9, 0.88), 0.35, 1.0)
	st.batch.box(_k(conc), conc, xf, Vector3(w * 0.5, y - 0.2, D * 0.5), Vector3(w, 0.4, D), 1.0, ["ny"])
	st._col_box(xf * Vector3(w * 0.5, y - 0.2, D * 0.5), Vector3(w, 0.4, D), rot)
	# station building at the back
	var bz := 8.6
	st.batch.box(_k(white), white, xf, Vector3(w * 0.5, y + 1.9, bz + 1.7), Vector3(w - 1.0, 3.8, 3.4))
	st.batch.box(_k(red), red, xf, Vector3(w * 0.5, y + 3.55, bz - 0.06), Vector3(w - 1.0, 0.5, 0.12))
	st.batch.box(_k(white), white, xf, Vector3(w * 0.5, y + 3.95, bz + 1.3), Vector3(w + 0.4, 0.22, 4.4))
	st.batch.box(_k(teal), teal, xf, Vector3(w * 0.5, y + 3.95, bz - 0.92), Vector3(w + 0.4, 0.24, 0.06))
	# office glass + two service bay doors
	var ow := (w - 1.0) * 0.4
	st.batch.quad("glass", Mats.glass(), xf, Vector3(0.5 + ow * 0.5, y + 1.6, bz - 0.02), Vector3(-ow * 0.5, 0, 0), Vector3(0, 1.2, 0))
	var office := Mats.shop_interior(Color(0.9, 0.86, 0.75))
	office.cull_mode = BaseMaterial3D.CULL_DISABLED
	st.batch.box("shop_%d" % office.get_instance_id(), office, xf, Vector3(0.5 + ow * 0.5, y + 1.6, bz + 1.6), Vector3(ow - 0.2, 2.8, 0.1))
	var bay := Mats.painted(Color(0.55, 0.6, 0.62))
	var bw := (w - 1.0 - ow) * 0.5 - 0.2
	for b in 2:
		var bx := 0.5 + ow + 0.2 + bw * (b + 0.5) + b * 0.2
		st.batch.box("bay_%d" % bay.get_instance_id(), bay, xf, Vector3(bx, y + 1.45, bz - 0.03), Vector3(bw, 2.9, 0.06))
		for k in 6:
			st.batch.box(_k(cm), cm, xf, Vector3(bx, y + 0.3 + k * 0.48, bz - 0.07), Vector3(bw, 0.03, 0.02))
	var sign := st._label(xf, Vector3(w * 0.5, y + 3.55, bz - 0.14), name.to_upper(), 0.004, Color(0.98, 0.96, 0.9))
	sign.font = load("res://assets/fonts/Oswald.ttf")
	sign.shaded = false
	st._col_box(xf * Vector3(w * 0.5, y + 1.9, bz + 1.7), Vector3(w - 1.0, 3.8, 3.4), rot)
	# brick party walls either side so the street wall continues
	var brick := Mats.surface("brick_wall_001", 2.0, Color(0.85, 0.78, 0.72))
	for sx in [0.15, w - 0.15]:
		st.batch.box(_k(brick), brick, xf, Vector3(sx, 4.0, D * 0.5 + 1.0), Vector3(0.3, 8.0, D - 2.0))
	# pump island + canopy
	var ic := Vector3(w * 0.5, 0, 4.4)
	st.batch.box("island", Mats.surface("concrete_floor_02", 1.0, Color(0.85, 0.83, 0.78)), xf, ic + Vector3(0, y + 0.1, 0), Vector3(5.6, 0.2, 1.1))
	st._col_box(xf * (ic + Vector3(0, y + 0.6, 0)), Vector3(5.6, 1.2, 1.1), rot)
	for k in 3:
		var pp := ic + Vector3(-1.8 + k * 1.8, y + 0.2, 0)
		st.batch.box(_k(red), red, xf, pp + Vector3(0, 0.78, 0), Vector3(0.6, 1.56, 0.45))
		st.batch.box(_k(white), white, xf, pp + Vector3(0, 1.0, -0.235), Vector3(0.42, 0.5, 0.02))
		st.batch.box(_k(cm), cm, xf, pp + Vector3(0, 1.58, 0), Vector3(0.64, 0.05, 0.5))
		_mi(root, _sphere(0.22), neon(Color(1.0, 0.97, 0.88), 2.5), Transform3D(Basis.IDENTITY, pp + Vector3(0, 1.85, 0)))
		st.batch.box(_k(cm), cm, xf, pp + Vector3(0.33, 0.9, 0), Vector3(0.05, 0.8, 0.05))
	# butterfly canopy: two up-swept slabs on raked V columns, neon strip on the front edge
	var cw := minf(w - 1.0, 9.0)
	for sgn in [-1.0, 1.0]:
		var slab := Transform3D(Basis(Vector3.FORWARD, sgn * deg_to_rad(10)), ic + Vector3(sgn * cw * 0.25, y + 4.6 + cw * 0.25 * 0.18, 0))
		_mi(root, _box(cw * 0.52, 0.2, 5.0), white, slab)
		_mi(root, _box(cw * 0.52, 0.06, 0.06), neon(Color(0.35, 1.0, 0.9), 4.0), slab.translated_local(Vector3(0, -0.06, -2.5)))
		# soffit glow
		_mi(root, _box(cw * 0.4, 0.02, 3.8), neon(Color(1.0, 0.97, 0.9), 1.2), slab.translated_local(Vector3(0, -0.11, 0)))
	for sgn in [-1.0, 1.0]:
		for lean in [-1.0, 1.0]:
			var col_xf := Transform3D(Basis(Vector3.RIGHT, lean * deg_to_rad(12)), ic + Vector3(sgn * 0.5, y + 2.3, lean * 0.45))
			_mi(root, _box(0.18, 4.6, 0.18), red, col_xf)
	st._col_box(xf * (ic + Vector3(0, y + 2.3, 0)), Vector3(1.4, 4.6, 1.2), rot)
	var lt := OmniLight3D.new()
	lt.light_color = Color(1.0, 0.96, 0.88)
	lt.light_energy = 2.0
	lt.omni_range = 9.0
	lt.position = xf * (ic + Vector3(0, y + 4.0, 0))
	st.root.add_child(lt)
	# pole sign at the front corner: halo ring, boomerang board, starburst
	var sp := Vector3(w - 1.0, 0, 0.7)
	for dx in [-0.35, 0.35]:
		st.batch.box(_k(red), red, xf, sp + Vector3(dx, y + 4.5, 0), Vector3(0.22, 9.0, 0.22))
	st._col_box(xf * (sp + Vector3(0, y + 2.0, 0)), Vector3(1.0, 4.0, 0.4), rot)
	var board := Transform3D(Basis(Vector3.FORWARD, deg_to_rad(-14)), sp + Vector3(-0.6, y + 7.6, 0))
	_mi(root, _box(3.4, 1.2, 0.3), teal, board)
	_mi(root, _box(3.5, 0.06, 0.32), neon(Color(1.0, 0.95, 0.75), 4.0), board.translated_local(Vector3(0, 0.62, 0)))
	_mi(root, _box(3.5, 0.06, 0.32), neon(Color(1.0, 0.95, 0.75), 4.0), board.translated_local(Vector3(0, -0.62, 0)))
	var bl := Label3D.new()
	bl.text = "HALO"
	bl.font = load("res://assets/fonts/Oswald.ttf")
	bl.font_size = 96
	bl.pixel_size = 0.0085
	bl.shaded = false
	bl.modulate = Color(1.6, 1.5, 1.2)
	bl.double_sided = true
	bl.transform = xf * board.translated_local(Vector3(0, 0, -0.17)) * Transform3D(Basis(Vector3.UP, PI), Vector3.ZERO)
	st.root.add_child(bl)
	var ring := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.85
	tm.outer_radius = 0.97
	tm.rings = 48
	ring.mesh = tm
	ring.material_override = neon(Color(1.0, 0.85, 0.3), 6.0)
	ring.transform = Transform3D(Basis(Vector3.RIGHT, PI * 0.5), sp + Vector3(0, y + 9.4, 0))
	root.add_child(ring)
	var star := sp + Vector3(0, y + 9.4, 0)
	_mi(root, _sphere(0.2), neon(Color(1.0, 0.95, 0.8), 6.0), Transform3D(Basis.IDENTITY, star))
	for k in 12:
		var a := k * TAU / 12.0
		var ln := 0.55 if k % 2 == 0 else 0.35
		var rb := Transform3D(Basis(Vector3.FORWARD, a), star).translated_local(Vector3(0, ln * 0.5 + 0.2, 0))
		_mi(root, _box(0.05, ln, 0.05), neon(Color(1.0, 0.92, 0.7), 5.0), rb)
		if k % 2 == 0:
			_mi(root, _sphere(0.06), neon(Color(1.0, 0.6, 0.4), 6.0), Transform3D(Basis(Vector3.FORWARD, a), star).translated_local(Vector3(0, ln + 0.25, 0)))
	_glow(st, xf * (star + Vector3(0, 0, -0.6)), Color(1.0, 0.85, 0.5), 1.6, 10.0)
	st.places[name] = [xf * Vector3(w * 0.5, Street.CURB_H, -1.3), rot]
	st.facades[name] = {"xf": xf, "w": w, "door_x": w * 0.5, "floors": 1, "H": 4.2}

static func _sphere(r: float) -> SphereMesh:
	var s := SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	return s

# ============================================================================== skyline landmarks
## Torre Bianca di San Faustino (invented): a leaning white marble bell tower of eight arcaded tiers,
## rising behind the piazza's roofs. Seen from the piazza, Via Lucella and the harbour. Not reachable.
static func leaning_tower(st: Street, base: Vector3) -> void:
	var marble := Mats.surface("concrete_floor_02", 2.0, Color(1.0, 0.98, 0.93), 0.55)
	var shade := Mats.plain(Color(0.42, 0.4, 0.36), 0.8, 0.0, "loggia")
	var tilt := Basis(Vector3(1, 0, 0.3).normalized(), deg_to_rad(4.0))
	var xf := Transform3D(tilt, base)
	var root := Node3D.new()
	root.name = "TorreBianca"
	root.transform = xf
	st.root.add_child(root)
	var R := 4.6
	var y := 0.0
	for t in 8:
		var h := 10.5 if t == 0 else 5.4
		var rr := R if t < 7 else R * 0.72
		# recessed core (dark loggia) + floor ring + arcade of columns + arch band
		_cyl(root, rr - 0.9, rr - 0.9, h, shade if t > 0 else marble, Transform3D(Basis.IDENTITY, Vector3(0, y + h * 0.5, 0)), 24)
		_cyl(root, rr + 0.35, rr + 0.35, 0.55, marble, Transform3D(Basis.IDENTITY, Vector3(0, y + 0.27, 0)), 40)
		_cyl(root, rr + 0.2, rr + 0.2, 0.9, marble, Transform3D(Basis.IDENTITY, Vector3(0, y + h - 0.45, 0)), 40)
		var n := 28 if t < 7 else 16
		for k in n:
			var a := k * TAU / n
			var p := Vector3(cos(a) * rr, y + h * 0.5, sin(a) * rr)
			st.batch.box(_k(marble), marble, xf * Transform3D(Basis(Vector3.UP, -a), p), Vector3.ZERO, Vector3(0.3, h - 1.3, 0.3))
		y += h
	_cyl(root, R * 0.5, R * 0.72, 1.2, marble, Transform3D(Basis.IDENTITY, Vector3(0, y + 0.6, 0)), 32)
	st.places["Torre Bianca"] = [base + Vector3(0, Street.CURB_H, -R - 2.0), 0.0]
