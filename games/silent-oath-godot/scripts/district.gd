class_name District
extends Street
## G2 districts around Little Calabria, connected by drivable streets (see layout.gd):
##  - Via Sant'Anna extended north and south, Via del Porto (east avenue)
##  - Garment Mile (north): five-to-seven storey brick lofts, textile houses, loading doors
##  - Pier Row (south): warehouses, the fish market, the quay, Pier 9 and Pier 8 over the harbour
## Reuses the Street facade/window/shopfront builders with district materials and names.



const GARMENT_NAMES := ["Mulberry Court Lofts", "Bellini Textiles", "Porto Vero Garment Co.", "Sorelle Marino Dresses", "Union Hall Local 54", "Buttons & Trims", "Gallo Shirt Works", "Sartori Sewing Machines", "Wool Exchange", "Moda Ferraro", "Cutting Room", "Pressing & Cleaning", "Hat Blocks · Caputo", "Thread & Needle", "Fur Storage", "Coats · Wholesale Only", "Diner 24 Hrs"]
const PIER_NAMES := ["Russo Auto Wrecking", "Pier Row Fish Market", "Harbor Bar", "Ship Chandler", "Porto Vero Ice Co.", "Seamen's Hall", "Customs Broker", "Rope & Canvas", "Bait & Tackle", "Stevedores Union", "Coffee · Open Early", "Marine Engines", "Cold Storage"]
const PORTO_NAMES := ["Valli Motors", "Club Corallo", "Halo Gasoline", "9th Precinct", "The Alabaster Room", "Hotel Esperia", "Porto Wire & Telegraph", "Pharmacy", "Barber", "Silver Star Diner", "Cigars", "Delicatessen", "Bank of Porto Vero", "Cinema Odeon", "Hardware"]

var walk_extra: Array = []      # pedestrian lanes added by the districts
var park_extra: Array = []      # parking spots [pos, yaw]
var sign_points: Array = []     # [pos, yaw, text]
var water: MeshInstance3D
var gym := {}                    # Salerno's Boxing Club shed (walk-in; Venue fits the ring)

func build_districts(parent: Node3D) -> void:
	world = parent
	rng.seed = 2054
	root = Node3D.new()
	root.name = "Districts"
	parent.add_child(root)
	body = StaticBody3D.new()
	body.name = "DistrictCollision"
	root.add_child(body)
	font = load("res://assets/fonts/PlayfairDisplay.ttf")
	_roads()
	_garment_mile()
	_pier_row()
	_via_del_porto()
	_street_lamps()
	_street_signs()
	_harbour()
	batch.commit(root, "district")

# ----------------------------------------------------------------------------------------- roads
func _slab(mat: Material, key: String, x0: float, z0: float, x1: float, z1: float, top: float, depth := 0.3, collide := false) -> void:
	var c := Vector3((x0 + x1) * 0.5, top - depth * 0.5, (z0 + z1) * 0.5)
	var s := Vector3(x1 - x0, depth, z1 - z0)
	batch.box(key, mat, Transform3D.IDENTITY, c, s, 1.0, ["ny"])
	if collide:
		_col_box(c, s)

func _curb(a: Vector3, b: Vector3, out: Vector3, mat: Material) -> void:
	var along := b - a
	var c := (a + b) * 0.5 + out * 0.12 + Vector3(0, CURB_H * 0.5 - 0.06, 0)
	var s := Vector3(absf(along.x) + absf(out.x) * 0.24, CURB_H + 0.14, absf(along.z) + absf(out.z) * 0.24)
	batch.box("curb", mat, Transform3D.IDENTITY, c, s, 1.0, ["ny"])

func _walk(x0: float, z0: float, x1: float, z1: float) -> void:
	var walk := Mats.ground("concrete_pavement", 2.5, Color(0.95, 0.93, 0.9), 0.3, 1.2)
	var c := Vector3((x0 + x1) * 0.5, CURB_H - 0.2, (z0 + z1) * 0.5)
	var s := Vector3(x1 - x0, 0.4, z1 - z0)
	batch.box("walk", walk, Transform3D.IDENTITY, c, s, 1.0, ["ny"])
	_col_box(c, s)

func _roads() -> void:
	var asphalt := Mats.ground("asphalt_02", 4.0, Color(0.85, 0.85, 0.88), 0.5, 1.0)
	var setts := Mats.ground("cobblestone_floor_08", 2.6, Color(0.8, 0.8, 0.8), 0.55, 1.25)
	var curb := Mats.surface("concrete_floor_02", 1.2, Color(0.78, 0.76, 0.72), 0.9)
	var nz0 := CityLayout.N_Z - CityLayout.WIDE_HALF          # -86
	var nz1 := CityLayout.N_Z + CityLayout.WIDE_HALF          # -74
	var sz0 := CityLayout.S_Z - CityLayout.WIDE_HALF          # 74
	var sz1 := CityLayout.S_Z + CityLayout.WIDE_HALF          # 86
	# Via del Porto, full length (asphalt)
	_slab(asphalt, "asphalt", CityLayout.AVE_X0, nz0, CityLayout.AVE_X1, sz1, 0.0)
	# Garment Mile (asphalt) and Pier Row (granite setts, a harbour road), both sides of Sant'Anna
	for seg in [[CityLayout.STUB_X, CROSS_X0], [CROSS_X1, CityLayout.AVE_X0]]:
		_slab(asphalt, "asphalt", seg[0], nz0, seg[1], nz1, 0.0)
		_slab(setts, "setts", seg[0], sz0, seg[1], sz1, 0.0)
	# sidewalks
	var ax0 := CityLayout.AVE_X0 - WALK
	var ax1 := CityLayout.AVE_X1 + WALK
	_walk(CityLayout.STUB_X, nz0 - WALK, ax1, nz0)                          # Garment Mile north side (runs to the avenue corner)
	_walk(CityLayout.STUB_X, nz1, CROSS_X0 - WALK, nz1 + WALK)              # Garment Mile south side, west of Sant'Anna
	_walk(CROSS_X1 + WALK, nz1, ax0, nz1 + WALK)                   # ... east of Sant'Anna
	_walk(CityLayout.STUB_X, sz0 - WALK, CROSS_X0 - WALK, sz0)              # Pier Row north side
	_walk(CROSS_X1 + WALK, sz0 - WALK, ax0, sz0)
	_walk(ax0, nz1, CityLayout.AVE_X0, -ROAD_HALF)                          # Via del Porto west side (gap for Via Lucella)
	_walk(ax0, ROAD_HALF, CityLayout.AVE_X0, sz0)
	_walk(CityLayout.AVE_X1, nz0, ax1, sz1)                                  # Via del Porto east side
	# Sant'Anna sidewalk extensions to the cross streets are built by Street (z to ±74)
	_walk(X_EAST, FRONT, ax0, FRONT + 12.5)                         # corner alcoves where Via Lucella meets the avenue
	_walk(X_EAST, -FRONT - 12.5, ax0, -FRONT)
	# curbs (15 cm stone steps)
	var C := [
		[Vector3(CityLayout.STUB_X, 0, nz0), Vector3(CityLayout.AVE_X1, 0, nz0), Vector3(0, 0, -1)],
		[Vector3(CityLayout.STUB_X, 0, nz1), Vector3(CROSS_X0, 0, nz1), Vector3(0, 0, 1)],
		[Vector3(CROSS_X1, 0, nz1), Vector3(CityLayout.AVE_X0, 0, nz1), Vector3(0, 0, 1)],
		[Vector3(CityLayout.STUB_X, 0, sz0), Vector3(CROSS_X0, 0, sz0), Vector3(0, 0, -1)],
		[Vector3(CROSS_X1, 0, sz0), Vector3(CityLayout.AVE_X0, 0, sz0), Vector3(0, 0, -1)],
		[Vector3(CityLayout.STUB_X, 0, sz1), Vector3(CityLayout.AVE_X1 + WALK, 0, sz1), Vector3(0, 0, 1)],
		[Vector3(CityLayout.AVE_X0, 0, nz1), Vector3(CityLayout.AVE_X0, 0, -ROAD_HALF), Vector3(-1, 0, 0)],
		[Vector3(CityLayout.AVE_X0, 0, ROAD_HALF), Vector3(CityLayout.AVE_X0, 0, sz0), Vector3(-1, 0, 0)],
		[Vector3(CityLayout.AVE_X1, 0, nz0), Vector3(CityLayout.AVE_X1, 0, sz1), Vector3(1, 0, 0)],
	]
	for cb in C:
		_curb(cb[0], cb[1], cb[2], curb)
	# lane paint: worn white centre lines on the asphalt streets (period: dashed)
	var paint := Mats.plain(Color(0.82, 0.8, 0.72), 0.7, 0.0, "lanepaint")
	for e in CityLayout.EDGES0:
		var a: Vector3 = CityLayout.NODES0[e[0]]
		var b: Vector3 = CityLayout.NODES0[e[1]]
		if e[3] == "Pier Row" or e[3] == "Via Lucella":
			continue
		var d := (b - a).normalized()
		var n := int((b - a).length() / 6.0)
		for k in range(2, n - 1):
			var p := a + d * (k * 6.0)
			var sz := Vector3(0.14, 0.01, 3.0) if absf(d.z) > 0.5 else Vector3(3.0, 0.01, 0.14)
			batch.box("lanepaint", paint, Transform3D.IDENTITY, p + Vector3(0, 0.006, 0), sz, 1.0, ["ny"])
	# walk lanes (pedestrians) along the new sidewalks
	var y := CURB_H
	walk_extra = [
		[Vector3(CityLayout.STUB_X + 4, y, nz0 - 1.8), Vector3(CityLayout.AVE_X0, y, nz0 - 1.8)],
		[Vector3(CityLayout.STUB_X + 4, y, nz1 + 1.8), Vector3(CROSS_X0 - WALK - 1, y, nz1 + 1.8)],
		[Vector3(CROSS_X1 + WALK + 1, y, nz1 + 1.8), Vector3(ax0 - 1, y, nz1 + 1.8)],
		[Vector3(CityLayout.STUB_X + 4, y, sz0 - 1.8), Vector3(CROSS_X0 - WALK - 1, y, sz0 - 1.8)],
		[Vector3(CROSS_X1 + WALK + 1, y, sz0 - 1.8), Vector3(ax0 - 1, y, sz0 - 1.8)],
		[Vector3(CityLayout.STUB_X + 6, y, sz1 + 4.0), Vector3(CityLayout.AVE_X0, y, sz1 + 4.0)],
		[Vector3(ax0 + 1.8, y, nz1 + 2), Vector3(ax0 + 1.8, y, -12)],
		[Vector3(ax1 - 1.8, y, nz0), Vector3(ax1 - 1.8, y, sz1)],
		[Vector3(CROSS_X0 - 1.8, y, -70), Vector3(CROSS_X0 - 1.8, y, -12)],
		[Vector3(CROSS_X1 + 1.8, y, 12), Vector3(CROSS_X1 + 1.8, y, 70)],
	]
	park_extra = [
		[Vector3(40.0, 0, nz0 + 1.1), PI * 0.5], [Vector3(96.0, 0, nz0 + 1.1), PI * 0.5], [Vector3(118.0, 0, nz1 - 1.3), -PI * 0.5],
		[Vector3(34.0, 0, sz1 - 1.1), -PI * 0.5], [Vector3(92.0, 0, sz0 + 1.3), PI * 0.5], [Vector3(128.0, 0, sz1 - 1.1), -PI * 0.5],
		[Vector3(CityLayout.AVE_X1 - 1.05, 0, -40.0), PI], [Vector3(CityLayout.AVE_X1 - 1.05, 0, 36.0), PI],
	]

# ----------------------------------------------------------------------------------------- Garment Mile
func _garment_mile() -> void:
	shop_names = GARMENT_NAMES
	style_walls = [["factory_brick", 2.4, Color(0.95, 0.9, 0.86)], ["dark_brick_wall", 2.2, Color(0.95, 0.9, 0.88)], ["brick_wall_001", 2.0, Color(0.85, 0.78, 0.72)]]
	awning_chance = 0.35
	floors_range = Vector2i(5, 7)
	var nz0 := CityLayout.N_Z - CityLayout.WIDE_HALF - WALK      # north building line
	var nz1 := CityLayout.N_Z + CityLayout.WIDE_HALF + WALK      # south building line
	var idx := 100
	idx = _row(CityLayout.STUB_X, 54.0, nz0, true, idx)
	_church(54.0, 18.0, nz0)
	idx = _row(72.0, CityLayout.AVE_X1 + WALK + 12.0, nz0, true, idx)
	idx = _row(CityLayout.STUB_X, CROSS_X0 - WALK - 13.5, nz1, false, idx)
	idx = _row(CROSS_X1 + WALK + 13.5, CityLayout.AVE_X0 - WALK - 13.0, nz1, false, idx)
	# the west end of the street is closed by a loft facing east
	floors_range = Vector2i(6, 6)
	_facade(Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(CityLayout.STUB_X, 0, nz0)), nz1 - nz0, 6, idx, "", false)
	# loading-dock clutter
	for p in [[30.0, nz0 + 0.6], [64.0 + 22.0, nz0 + 0.6], [110.0, nz0 + 0.6], [128.0, nz1 - 0.6]]:
		world.call("place_model", "cardboard_box_01", Transform3D(Basis(Vector3.UP, rng.randf() * TAU), Vector3(p[0], CURB_H, p[1])), 1.0)
		world.call("place_model", "wooden_crate_02", Transform3D(Basis(Vector3.UP, rng.randf() * TAU), Vector3(p[0] + 1.1, CURB_H, p[1])), 1.0)
	for p in [[46.0, nz1 - 0.5], [104.0, nz0 + 0.5]]:
		world.call("place_model", "trashbag", Transform3D(Basis(Vector3.UP, rng.randf() * TAU), Vector3(p[0], CURB_H, p[1])), 1.0)
		world.call("place_model", "metal_trash_can", Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 0.8), Vector3(p[0] + 0.8, CURB_H, p[1])), 1.0)
	world.call("place_model", "fire_hydrant", Transform3D(Basis.IDENTITY, Vector3(88.0, CURB_H, CityLayout.N_Z - CityLayout.WIDE_HALF - 0.6)), 1.0)
	for fx in [44.0, 100.0]:
		world.call("place_model", "modular_fire_escape", Transform3D(Basis(Vector3.UP, 0.0), Vector3(fx, H0 + 3.65, nz0 + 0.75)), 1.0)

## Santa Lucella: stone church closing the view up Via Sant'Anna (original geometry, scanned stone).
func _church(x: float, w: float, z: float) -> void:
	var xf := Transform3D(Basis(Vector3.UP, PI), Vector3(x + w, 0, z))   # facade faces south
	var stone := Mats.surface("plaster_stone_wall_01", 2.2, Color(0.92, 0.88, 0.82))
	var trim := Mats.surface("concrete_floor_02", 1.5, Color(0.88, 0.85, 0.8), 1.0)
	var wood := Mats.painted(Color(0.22, 0.12, 0.07))
	var dark := Mats.plain(Color(0.02, 0.02, 0.02), 0.9, 0.0, "churchdark")
	var H := 14.0
	var D := 22.0
	var nave_w := 12.0
	var tw := w - nave_w
	# nave front, pediment, tower
	batch.box("cstone", stone, xf, Vector3(nave_w * 0.5, H * 0.5, D * 0.5), Vector3(nave_w, H, D))
	for s in [-1.0, 1.0]:
		var pxf := xf * Transform3D(Basis(Vector3.FORWARD, s * 0.52), Vector3(nave_w * 0.5 - s * nave_w * 0.25, H + 1.6, -0.1))
		batch.box("ctrim", trim, pxf, Vector3.ZERO, Vector3(nave_w * 0.56, 0.5, 0.6))
	batch.box("cstone", stone, xf, Vector3(nave_w * 0.5, H + 1.2, 0.3), Vector3(nave_w * 0.9, 2.2, 0.4))
	batch.box("cstone", stone, xf, Vector3(nave_w + tw * 0.5, 12.0, 3.0), Vector3(tw, 24.0, 6.0))
	batch.box("ctrim", trim, xf, Vector3(nave_w + tw * 0.5, 24.4, 3.0), Vector3(tw + 0.5, 0.8, 6.5))
	batch.box("cdark", dark, xf, Vector3(nave_w + tw * 0.5, 20.5, -0.02), Vector3(1.6, 3.0, 0.1))
	# cross on the tower
	batch.box("ctrim", trim, xf, Vector3(nave_w + tw * 0.5, 26.2, 3.0), Vector3(0.25, 2.6, 0.25))
	batch.box("ctrim", trim, xf, Vector3(nave_w + tw * 0.5, 26.7, 3.0), Vector3(1.3, 0.25, 0.25))
	# V1: broad stone steps across the whole front up to a raised porch, portal and doors on top
	var porch := 0.96
	for k in 6:
		var top := CURB_H + 0.16 * (k + 1)
		var depth := 3.0 - k * 0.5
		var sw := nave_w + 2.4 - k * 0.35
		var c := Vector3(nave_w * 0.5, (CURB_H - 0.05 + top) * 0.5, -depth * 0.5)
		var sz := Vector3(sw, top - CURB_H + 0.05, depth)
		batch.box("ctrim", trim, xf, c, sz)
		_col_box(xf * c, sz, PI)
	for s in [-1.0, 1.0]:
		batch.box("ctrim", trim, xf, Vector3(nave_w * 0.5 + s * 1.9, 2.9 + porch, -0.2), Vector3(0.45, 5.0, 0.45))
		# stone parapets flanking the flight
		batch.box("ctrim", trim, xf, Vector3(nave_w * 0.5 + s * (nave_w * 0.5 + 1.05), CURB_H + 0.55, -1.5), Vector3(0.5, 1.1, 3.0))
	batch.box("ctrim", trim, xf, Vector3(nave_w * 0.5, 5.6 + porch, -0.25), Vector3(4.6, 0.5, 0.6))
	batch.box("cwood", wood, xf, Vector3(nave_w * 0.5, 2.7 + porch, 0.05), Vector3(2.8, 4.2, 0.12))
	batch.box("cdark", dark, xf, Vector3(nave_w * 0.5, 2.7 + porch, -0.02), Vector3(0.05, 4.2, 0.02))
	# rose window (lit warm at night by the World's lit-room material)
	var rose := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 1.5
	cm.bottom_radius = 1.5
	cm.height = 0.1
	cm.radial_segments = 32
	rose.mesh = cm
	rose.material_override = Mats.room(true, 2)
	rose.transform = xf * Transform3D(Basis(Vector3.RIGHT, PI * 0.5), Vector3(nave_w * 0.5, 9.0, -0.02))
	root.add_child(rose)
	var ring := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 1.45
	tm.outer_radius = 1.75
	ring.mesh = tm
	ring.material_override = trim
	ring.transform = xf * Transform3D(Basis(Vector3.RIGHT, PI * 0.5), Vector3(nave_w * 0.5, 9.0, -0.05))
	root.add_child(ring)
	_col_box(xf * Vector3(w * 0.5, 12.0, D * 0.5), Vector3(w, 24.0, D), PI)
	_label(xf, Vector3(nave_w * 0.5, 7.1, -0.56), "SANTA LUCELLA", 0.006, Color(0.3, 0.28, 0.25))
	places["Santa Lucella"] = [xf * Vector3(nave_w * 0.5, CURB_H, -2.6), atan2((xf.basis * Vector3(0, 0, 1)).x, (xf.basis * Vector3(0, 0, 1)).z)]

func _row(x0: float, x1: float, z: float, facing_south: bool, idx: int) -> int:
	var x := x0
	while x < x1 - 4.0:
		var w := rng.randf_range(10.0, 15.0)
		if x1 - (x + w) < 7.0:
			w = x1 - x
		_building(x, w, z, facing_south, idx, "")
		idx += 1
		x += w
	return idx

# ----------------------------------------------------------------------------------------- Pier Row
func _pier_row() -> void:
	shop_names = PIER_NAMES
	style_walls = [["corrugated_iron", 2.0, Color(0.78, 0.76, 0.72)], ["stone_wall", 2.5, Color(0.9, 0.86, 0.8)], ["red_brick_plaster_patch_02", 2.6, Color(0.9, 0.86, 0.82)]]
	awning_chance = 0.5
	floors_range = Vector2i(2, 3)
	var line := CityLayout.S_Z - CityLayout.WIDE_HALF - WALK     # north building line z = 70.5
	var idx := 200
	idx = _row(CityLayout.STUB_X, CROSS_X0 - WALK - 13.5, line, true, idx)
	idx = _row(CROSS_X1 + WALK + 13.5, CityLayout.AVE_X0 - WALK - 13.0, line, true, idx)
	floors_range = Vector2i(3, 3)
	# the dead end of Pier Row is closed by the hideout (roll-up garage door, apartment upstairs)
	_facade(Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(CityLayout.STUB_X, 0, line)), 0.0 + 15.5, 3, idx, "hideout", false)
	# quay sheds (corrugated iron, open loading doors) on the apron between the piers
	_shed(Vector3(56, CURB_H, 94.0), 18.0, 9.0, "SALERNO'S BOXING CLUB", true)
	_shed(Vector3(84, CURB_H, 94.0), 14.0, 8.0, "COLD STORAGE · ICE")

func _shed(c: Vector3, w: float, d: float, label: String, hollow := false) -> void:
	var iron := Mats.surface("corrugated_iron", 2.0, Color(0.72, 0.7, 0.66))
	var dark := Mats.plain(Color(0.03, 0.03, 0.03), 0.95, 0.0, "shedin")
	var h := 6.0
	var I := Transform3D.IDENTITY
	# back + side walls, front wall with a big open door, pitched roof
	batch.box("iron", iron, I, c + Vector3(0, h * 0.5, d * 0.5), Vector3(w, h, 0.2))
	for s in [-1.0, 1.0]:
		batch.box("iron", iron, I, c + Vector3(s * w * 0.5, h * 0.5, 0), Vector3(0.2, h, d))
	var door := w * 0.45
	for s in [-1.0, 1.0]:
		var ww := (w - door) * 0.5
		batch.box("iron", iron, I, c + Vector3(s * (door * 0.5 + ww * 0.5), h * 0.5, -d * 0.5), Vector3(ww, h, 0.2))
	batch.box("iron", iron, I, c + Vector3(0, h - 0.9, -d * 0.5), Vector3(door, 1.8, 0.2))
	if hollow:
		# walk-in: wall collision only, the inside is fitted out by Venue
		_col_box(c + Vector3(0, h * 0.5, d * 0.5), Vector3(w, h, 0.25))
		for s2 in [-1.0, 1.0]:
			_col_box(c + Vector3(s2 * w * 0.5, h * 0.5, 0), Vector3(0.25, h, d))
			var ww2 := (w - door) * 0.5
			_col_box(c + Vector3(s2 * (door * 0.5 + ww2 * 0.5), h * 0.5, -d * 0.5), Vector3(ww2, h, 0.25))
		_col_box(c + Vector3(0, h - 0.9, -d * 0.5), Vector3(door, 1.8, 0.25))
		_col_box(c + Vector3(0, h + 0.3, 0), Vector3(w, 0.4, d))
		gym = {"c": c, "w": w, "d": d, "h": h, "door": door}
		places["Salerno's Boxing Club"] = [c + Vector3(0, 0, -d * 0.5 - 1.5), 0.0]
		places["Salerno's Boxing Club (inside)"] = [c + Vector3(0, 0, -d * 0.5 + 2.0), 0.0]
	else:
		batch.box("shedin", dark, I, c + Vector3(0, (h - 1.8) * 0.5, -d * 0.5 + 0.4), Vector3(door, h - 1.8, 0.05))
	for s in [-1.0, 1.0]:
		var xf := Transform3D(Basis(Vector3.RIGHT, s * 0.32), c + Vector3(0, h + 1.1, s * d * 0.25))
		batch.box("iron", iron, xf, Vector3.ZERO, Vector3(w + 0.4, 0.12, d * 0.56))
	if not hollow:
		_col_box(c + Vector3(0, h * 0.5, 0.0), Vector3(w, h, d))
	var l := _label(Transform3D(Basis(Vector3.UP, PI), Vector3.ZERO), c + Vector3(0, h - 0.9, -d * 0.5 - 0.12), label, 0.006, Color(0.92, 0.88, 0.8))
	l.transform = Transform3D(Basis.IDENTITY, c + Vector3(0, h - 0.9, -d * 0.5 - 0.12))
	l.rotation.y = PI

# ----------------------------------------------------------------------------------------- Via del Porto
func _via_del_porto() -> void:
	shop_names = PORTO_NAMES
	style_walls = [["plastered_wall_04", 2.4, Color(0.92, 0.84, 0.7)], ["brick_wall_001", 2.0, Color(0.95, 0.9, 0.86)], ["worn_plaster_wall", 2.4, Color(0.86, 0.74, 0.6)]]
	awning_chance = 0.6
	var idx := 300
	var wx := CityLayout.AVE_X0 - WALK
	var ex := CityLayout.AVE_X1 + WALK
	for zr in [[-70.5, -21.0], [21.0, 70.5]]:
		var z: float = zr[0]
		while z < zr[1] - 4.0:
			var w := rng.randf_range(10.0, 14.0)
			if zr[1] - (z + w) < 7.0:
				w = zr[1] - z
			_porto_lot(Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(wx, 0, z)), w, rng.randi_range(3, 5), idx)
			idx += 1
			z += w
	var z2 := CityLayout.N_Z - CityLayout.WIDE_HALF - WALK
	while z2 < CityLayout.S_Z + CityLayout.WIDE_HALF - 4.0:
		var w := rng.randf_range(11.0, 15.0)
		if CityLayout.S_Z + CityLayout.WIDE_HALF - (z2 + w) < 7.0:
			w = CityLayout.S_Z + CityLayout.WIDE_HALF - z2
		_porto_lot(Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(ex, 0, z2 + w)), w, rng.randi_range(3, 6), idx)
		idx += 1
		z2 += w
	# Via Lucella's east end: the corner buildings meet the avenue's sidewalk (Street rows end at x = 138)

## V1: Halo Gasoline becomes a Googie filling station, the Silver Star a chrome diner; the rest stay facades.
func _porto_lot(xf: Transform3D, w: float, floors: int, idx: int) -> void:
	var nm := _peek_name()
	if nm == "Halo Gasoline":
		Landmarks.gas_station(self, xf, w, idx)
	elif nm == "Silver Star Diner":
		Landmarks.diner(self, xf, w, idx)
	else:
		_facade(xf, w, floors, idx, "", true)

# ----------------------------------------------------------------------------------------- lamps + signs
func _street_lamps() -> void:
	var y := CURB_H
	var pts: Array = []
	var x := CityLayout.STUB_X + 6.0
	var i := 0
	while x < CityLayout.AVE_X0 - 4.0:
		if x < CROSS_X0 - 6.0 or x > CROSS_X1 + 6.0:
			var n := i % 2 == 0
			pts.append([Vector3(x, y, CityLayout.N_Z + (-1 if n else 1) * (CityLayout.WIDE_HALF + 0.55)), n])
			pts.append([Vector3(x + 9.0, y, CityLayout.S_Z + (-1 if not n else 1) * (CityLayout.WIDE_HALF + 0.55)), not n])
			i += 1
		x += 18.0
	for zz in [-62.0, -44.0, -26.0, 26.0, 44.0, 62.0]:
		pts.append([Vector3(CityLayout.AVE_X0 - 0.55, y, zz), null])
		pts.append([Vector3(CityLayout.AVE_X1 + 0.55, y, zz + 9.0), null])
	for zz in [-48.0, 48.0, -64.0, 64.0]:
		pts.append([Vector3(CROSS_X0 - 0.55 if zz < 0 else CROSS_X1 + 0.55, y, zz), null])
	for pp in pts:
		var p: Vector3 = pp[0]
		world.call("place_model", "street_lamp_01", Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 1.18), p), 1.0)
		lamps.append(p + Vector3(0, 3.62 * 1.18, 0))
		_col_box(p + Vector3(0, 2.0, 0), Vector3(0.25, 4.0, 0.25))
	# telephone poles along the harbour road
	for px in [30.0, 75.0, 120.0]:
		world.call("place_model", "modular_electricity_poles", Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(px, CURB_H, CityLayout.S_Z + CityLayout.WIDE_HALF + 0.8)), 1.0)

## Street-name blades on a pole at each corner (period enamel signs, original text).
func _street_signs() -> void:
	var pole := Mats.plain(Color(0.12, 0.13, 0.12), 0.5, 0.7, "signpole")
	var enamel := Mats.plain(Color(0.08, 0.17, 0.32), 0.35, 0.0, "enamel")
	var spots := [
		[Vector3(CROSS_X1 + 0.6, CURB_H, -ROAD_HALF - 0.6), "VIA LUCELLA", "VIA SANT'ANNA"],
		[Vector3(CROSS_X0 - 0.6, CURB_H, ROAD_HALF + 0.6), "VIA LUCELLA", "VIA SANT'ANNA"],
		[Vector3(CROSS_X1 + 0.6, CURB_H, CityLayout.N_Z + CityLayout.WIDE_HALF + 0.6), "GARMENT MILE", "VIA SANT'ANNA"],
		[Vector3(CROSS_X0 - 0.6, CURB_H, CityLayout.S_Z - CityLayout.WIDE_HALF - 0.6), "PIER ROW", "VIA SANT'ANNA"],
		[Vector3(CityLayout.AVE_X0 - 0.6, CURB_H, ROAD_HALF + 0.6), "VIA LUCELLA", "VIA DEL PORTO"],
		[Vector3(CityLayout.AVE_X0 - 0.6, CURB_H, CityLayout.N_Z + CityLayout.WIDE_HALF + 0.6), "GARMENT MILE", "VIA DEL PORTO"],
		[Vector3(CityLayout.AVE_X0 - 0.6, CURB_H, CityLayout.S_Z - CityLayout.WIDE_HALF - 0.6), "PIER ROW", "VIA DEL PORTO"],
	]
	for sp in spots:
		var p: Vector3 = sp[0]
		batch.box("signpole", pole, Transform3D.IDENTITY, p + Vector3(0, 1.45, 0), Vector3(0.07, 2.9, 0.07))
		_col_box(p + Vector3(0, 1.45, 0), Vector3(0.12, 2.9, 0.12))
		# blade along X (names the street running east-west) and blade along Z
		batch.box("enamel", enamel, Transform3D.IDENTITY, p + Vector3(0, 2.75, 0), Vector3(1.3, 0.2, 0.025))
		batch.box("enamel", enamel, Transform3D.IDENTITY, p + Vector3(0, 2.5, 0), Vector3(0.025, 0.2, 1.3))
		for s in [1.0, -1.0]:
			var a := _label(Transform3D.IDENTITY, Vector3.ZERO, sp[1], 0.0016, Color(0.95, 0.93, 0.86))
			a.transform = Transform3D(Basis(Vector3.UP, 0.0 if s > 0 else PI), p + Vector3(0, 2.75, 0.016 * s))
			var b := _label(Transform3D.IDENTITY, Vector3.ZERO, sp[2], 0.0016, Color(0.95, 0.93, 0.86))
			b.transform = Transform3D(Basis(Vector3.UP, PI * 0.5 * s), p + Vector3(0.016 * s, 2.5, 0))

# ----------------------------------------------------------------------------------------- harbour
func _harbour() -> void:
	var quay := Mats.ground("concrete_floor_02", 3.0, Color(0.82, 0.8, 0.76), 0.5, 1.0)
	var stone := Mats.surface("stone_wall", 2.5, Color(0.7, 0.68, 0.64))
	var deck := Mats.surface("weathered_planks", 2.0, Color(0.85, 0.8, 0.74), 1.0, false)
	var pile := Mats.surface("old_wood_floor", 1.5, Color(0.35, 0.3, 0.26))
	var sz1 := CityLayout.S_Z + CityLayout.WIDE_HALF
	var qx0 := 0.0
	var qx1 := CityLayout.AVE_X1 + WALK + 20.0
	# quay apron (walkable, curb height) and the stone quay wall dropping into the water
	_slab(quay, "quay", qx0, sz1 + 0.0, qx1, CityLayout.QUAY_Z, CURB_H, 0.4, true)
	batch.box("quaywall", stone, Transform3D.IDENTITY, Vector3((qx0 + qx1) * 0.5, -3.0, CityLayout.QUAY_Z - 0.3), Vector3(qx1 - qx0, 6.3, 0.6), 1.0, ["ny"])
	_col_box(Vector3((qx0 + qx1) * 0.5, -3.0, CityLayout.QUAY_Z - 0.3), Vector3(qx1 - qx0, 6.3, 0.6))
	# harbour bed (so anything that falls in stops) and the closing walls left/right of the quay
	_col_box(Vector3(80, -7.0, 170), Vector3(400, 1.0, 140))
	# piers: Pier 9 (x 30..42) and Pier 8 (x 110..122)
	for pr in [[30.0, 42.0, 150.0, "PIER 9"], [110.0, 122.0, 140.0, "PIER 8"]]:
		var x0: float = pr[0]
		var x1: float = pr[1]
		var z1: float = pr[2]
		var c := Vector3((x0 + x1) * 0.5, CURB_H - 0.12, (CityLayout.QUAY_Z + z1) * 0.5)
		var s := Vector3(x1 - x0, 0.24, z1 - CityLayout.QUAY_Z)
		batch.box("deck", deck, Transform3D.IDENTITY, c, s, 0.5)
		_col_box(c, s)
		var z := CityLayout.QUAY_Z + 2.0
		while z < z1:
			for px in [x0 + 0.3, (x0 + x1) * 0.5, x1 - 0.3]:
				batch.box("pile", pile, Transform3D.IDENTITY, Vector3(px, -3.2, z), Vector3(0.36, 6.6, 0.36))
			z += 4.0
		# bollards + a lamp at the end
		for k in 4:
			for px in [x0 + 0.4, x1 - 0.4]:
				batch.box("bollard", Mats.plain(Color(0.08, 0.08, 0.08), 0.5, 0.6, "bollard"), Transform3D.IDENTITY, Vector3(px, CURB_H + 0.3, CityLayout.QUAY_Z + 8.0 + k * 11.0), Vector3(0.3, 0.6, 0.3))
		var lp := Vector3(x1 - 0.6, CURB_H, z1 - 1.0)
		world.call("place_model", "street_lamp_01", Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 1.18), lp), 1.0)
		lamps.append(lp + Vector3(0, 3.62 * 1.18, 0))
		var l := _label(Transform3D.IDENTITY, Vector3.ZERO, pr[3], 0.012, Color(0.92, 0.9, 0.84))
		l.transform = Transform3D(Basis(Vector3.UP, PI), Vector3((x0 + x1) * 0.5, CURB_H + 3.2, CityLayout.QUAY_Z + 0.5))
		var gate := Mats.painted(Color(0.2, 0.24, 0.22))
		for gx in [x0 + 0.2, x1 - 0.2]:
			batch.box("gate", gate, Transform3D.IDENTITY, Vector3(gx, CURB_H + 1.7, CityLayout.QUAY_Z + 0.5), Vector3(0.25, 3.4, 0.25))
		batch.box("gate", gate, Transform3D.IDENTITY, Vector3((x0 + x1) * 0.5, CURB_H + 3.2, CityLayout.QUAY_Z + 0.5), Vector3(x1 - x0, 0.5, 0.12))
	# cargo on the quay
	var cargo := [
		["wooden_crate_01", Vector3(24, CURB_H, 97)], ["wooden_crate_01", Vector3(25.1, CURB_H, 97.2)], ["wooden_crate_02", Vector3(24.5, CURB_H + 0.7, 97.1)],
		["barrel_03", Vector3(46, CURB_H, 97.5)], ["barrel_03", Vector3(46.8, CURB_H, 97.9)], ["wooden_barrels_01", Vector3(100, CURB_H, 97.0)],
		["old_tyre", Vector3(104, CURB_H, 99.4)], ["wine_barrel_01", Vector3(130, CURB_H, 97.5)], ["wooden_crate_02", Vector3(132, CURB_H, 97.0)],
		["cardboard_box_01", Vector3(140, CURB_H, 98.0)],
	]
	for cg in cargo:
		world.call("place_model", cg[0], Transform3D(Basis(Vector3.UP, rng.randf() * TAU), cg[1]), 1.0)
	for k in 14:
		batch.box("bollard", Mats.plain(Color(0.08, 0.08, 0.08), 0.5, 0.6, "bollard"), Transform3D.IDENTITY, Vector3(6.0 + k * 12.0, CURB_H + 0.3, CityLayout.QUAY_Z - 0.6), Vector3(0.32, 0.6, 0.32))
	# the water: a large plane with a scrolling-normal harbour shader
	water = MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(700, 320)
	pm.subdivide_width = 0
	pm.subdivide_depth = 0
	water.mesh = pm
	water.material_override = Mats.water()
	water.position = Vector3(60, CityLayout.WATER_Y, CityLayout.QUAY_Z + 160.0)
	water.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(water)
