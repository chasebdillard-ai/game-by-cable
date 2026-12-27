class_name Street
extends RefCounted
## Little Calabria, Porto Vero, 1954 — the G1 street block.
## Via Lucella (cobbled, runs east-west along X) crossed at its east end by Via Sant'Anna (asphalt, along Z).
## +X east, +Z south, Y up. Road surface y = 0, sidewalks y = 0.15.
## Every building is built in its own facade frame: origin at the front-left corner at street level,
## +X along the facade, +Z into the building, front face on z = 0 looking toward -Z (the street).

const CURB_H := 0.15
const ROAD_HALF := 5.0
const WALK := 3.5
const FRONT := ROAD_HALF + WALK          # 8.5: building line on Via Lucella
const X_WEST := -92.0
const X_EAST := 138.0                     # rows end at Via del Porto's building line (G2)
const SANT_Z := 86.0                      # Via Sant'Anna runs z -86..86 (Garment Mile to Pier Row)
const CROSS_X0 := 58.0                    # Via Sant'Anna road x range
const CROSS_X1 := 68.0
const WALL_T := 0.45
const H0 := 4.4                           # ground-floor height
const HF := 3.3                           # upper-floor height

const SHOP_NAMES := ["Salumeria Greco", "Barbiere Totò", "Farmacia Santa Lucella", "Caffè Napoli", "Macelleria Conti", "Tabacchi", "Pasticceria Esposito", "Ferramenta Rizzo", "Lavanderia", "Frutta e Verdura", "Banco di Porto Vero", "Drogheria Ferri", "Libreria Dante", "Vini e Olio", "Gioielleria Amato", "Pizzeria Vesuvio", "Pensione Lucia", "Sartoria Bellini", "Latteria", "Forno Valli"]
const GENERIC := ["Rooms to Let", "Groceries", "Notions", "Shoe Shine", "Wines", "Bar", "Dry Goods", "Barber", "Bakery", "Cafe", "Newsstand", "Lunch Counter"]
const AWNINGS := [[Color(0.48, 0.10, 0.09), Color(0.86, 0.82, 0.72)], [Color(0.12, 0.29, 0.17), Color(0.86, 0.82, 0.72)], [Color(0.14, 0.21, 0.37), Color(0.84, 0.80, 0.70)], [Color(0.54, 0.40, 0.16), Color(0.25, 0.18, 0.10)], [Color(0.35, 0.16, 0.28), Color(0.86, 0.82, 0.72)]]
const PAINTS := [Color(0.16, 0.23, 0.18), Color(0.23, 0.14, 0.12), Color(0.12, 0.16, 0.23), Color(0.22, 0.20, 0.16), Color(0.36, 0.11, 0.09), Color(0.82, 0.79, 0.70)]
const PLASTER_TINTS := [Color(0.92, 0.80, 0.62), Color(0.86, 0.68, 0.52), Color(0.95, 0.88, 0.74), Color(0.84, 0.64, 0.55), Color(0.80, 0.76, 0.66), Color(0.90, 0.74, 0.56)]

var world: Node3D
var root: Node3D
var rng := RandomNumberGenerator.new()
var batch := MeshBatch.new()
var body: StaticBody3D
var lamps: Array = []            # Vector3 light positions
var walk_lanes: Array = []       # [Vector3 a, Vector3 b] sidewalk centre lines
var park_spots: Array = []       # [Vector3, heading]
var trattoria := {}              # frame + door info for the interior builder
var font: Font
var shop_names: Array = SHOP_NAMES
var places := {}                 # shop name -> [world point on the sidewalk in front of the door, yaw facing the door]
var _used := {}
var style_walls: Array = []      # district override: [[set, metres, tint], ...]
var awning_chance := 0.65
var floors_range := Vector2i(3, 5)
# G4: facade info by shop name (frame, width, floors, roof height), walk-in venues, the hideout
const VENUES := {"Club Corallo": "club", "The Alabaster Room": "jazz", "Pensione Lucia": "home"}
var facades := {}
var venues: Array = []
var hideout := {}
var _cur := {}
var _skip_room_floor := -1
var spill_lights: Array = []    # V1: shop-window light on the sidewalk at night
var palazzo_next := false        # V1: the next _facade is an ornate palazzo (piazza sides)
var palazzo_chance := 0.25       # share of Little Calabria facades built as cream/ochre palazzi

func build(parent: Node3D) -> void:
	world = parent
	rng.seed = 1954
	root = Node3D.new()
	root.name = "LittleCalabria"
	parent.add_child(root)
	body = StaticBody3D.new()
	body.name = "StreetCollision"
	root.add_child(body)
	font = load("res://assets/fonts/PlayfairDisplay.ttf")
	_ground()
	_rows()
	_lamps_and_props()
	batch.commit(root, "street")

# ------------------------------------------------------------------------------------------ helpers
func _col_box(c: Vector3, s: Vector3, rot_y := 0.0) -> void:
	var cs := CollisionShape3D.new()
	var b := BoxShape3D.new()
	b.size = s
	cs.shape = b
	cs.transform = Transform3D(Basis(Vector3.UP, rot_y), c)
	body.add_child(cs)

## Walkable wedge from road level up onto a curb. `a`/`b` are the ends of the curb's road edge,
## `out` the horizontal direction pointing onto the sidewalk.
func _curb_ramp(a: Vector3, b: Vector3, out: Vector3) -> void:
	var cs := CollisionShape3D.new()
	var sh := ConvexPolygonShape3D.new()
	var lo := -0.02
	var p := PackedVector3Array()
	for e in [a, b]:
		p.append(e - out * 0.25 + Vector3(0, lo, 0))
		p.append(e + out * 0.2 + Vector3(0, CURB_H, 0))
		p.append(e + out * 0.2 + Vector3(0, lo, 0))
	sh.points = p
	cs.shape = sh
	body.add_child(cs)

func _frame(x: float, z: float, facing_south: bool) -> Transform3D:
	# facing_south: the facade looks toward +Z (building on the north side of the street)
	if facing_south:
		return Transform3D(Basis(Vector3.UP, PI), Vector3(x, 0, z))
	return Transform3D(Basis.IDENTITY, Vector3(x, 0, z))

# ------------------------------------------------------------------------------------------ ground
func _ground() -> void:
	var cobble := Mats.ground("cobblestone_floor_08", 2.2, Color(0.9, 0.88, 0.85), 0.42, 1.25)
	var asphalt := Mats.ground("asphalt_02", 4.0, Color(0.85, 0.85, 0.88), 0.5, 1.0)
	var walk := Mats.ground("concrete_pavement", 2.5, Color(0.95, 0.93, 0.9), 0.3, 1.2)
	var curb := Mats.surface("concrete_floor_02", 1.2, Color(0.78, 0.76, 0.72), 0.9)
	var I := Transform3D.IDENTITY
	# Via Lucella (cobbles), west of the crossing and east of it
	for seg in [[X_WEST - 30.0, CROSS_X0], [CROSS_X1, CityLayout.AVE_X0]]:
		var x0: float = seg[0]
		var x1: float = seg[1]
		batch.box("cobble", cobble, I, Vector3((x0 + x1) * 0.5, -0.15, 0), Vector3(x1 - x0, 0.3, ROAD_HALF * 2.0), 1.0, ["ny"])
	# Via Sant'Anna (asphalt) incl. the intersection
	batch.box("asphalt", asphalt, I, Vector3((CROSS_X0 + CROSS_X1) * 0.5, -0.15, 0), Vector3(CROSS_X1 - CROSS_X0, 0.3, SANT_Z * 2.0), 1.0, ["ny"])
	# big collision slab under everything at y = 0
	_col_box(Vector3(10, -0.5, -25), Vector3(400, 1.0, 250))   # ends at the quay edge (z = 100)
	# sidewalks along Via Lucella (four corners) and along Via Sant'Anna
	var walks := [
		[Vector3(X_WEST - 30.0, 0, -FRONT), Vector3(CROSS_X0, 0, -ROAD_HALF)],
		[Vector3(X_WEST - 30.0, 0, ROAD_HALF), Vector3(CROSS_X0, 0, FRONT)],
		[Vector3(CROSS_X1, 0, -FRONT), Vector3(CityLayout.AVE_X0 - WALK, 0, -ROAD_HALF)],
		[Vector3(CROSS_X1, 0, ROAD_HALF), Vector3(CityLayout.AVE_X0 - WALK, 0, FRONT)],
		[Vector3(CROSS_X0 - WALK, 0, -CityLayout.N_Z1), Vector3(CROSS_X0, 0, -ROAD_HALF)],
		[Vector3(CROSS_X0 - WALK, 0, ROAD_HALF), Vector3(CROSS_X0, 0, CityLayout.S_Z0)],
		[Vector3(CROSS_X1, 0, -CityLayout.N_Z1), Vector3(CROSS_X1 + WALK, 0, -ROAD_HALF)],
		[Vector3(CROSS_X1, 0, ROAD_HALF), Vector3(CROSS_X1 + WALK, 0, CityLayout.S_Z0)],
	]
	for wk in walks:
		var a: Vector3 = wk[0]
		var b: Vector3 = wk[1]
		var c := Vector3((a.x + b.x) * 0.5, CURB_H - 0.2, (a.z + b.z) * 0.5)
		var s := Vector3(b.x - a.x, 0.4, b.z - a.z)
		batch.box("walk", walk, I, c, s, 1.0, ["ny"])
		_col_box(c, s)
	# curbs (stone) on the road edges of the sidewalks + ramps for walking/driving over them
	var curbs := [
		[Vector3(X_WEST - 30.0, 0, -ROAD_HALF), Vector3(CROSS_X0, 0, -ROAD_HALF), Vector3(0, 0, -1)],
		[Vector3(X_WEST - 30.0, 0, ROAD_HALF), Vector3(CROSS_X0, 0, ROAD_HALF), Vector3(0, 0, 1)],
		[Vector3(CROSS_X1, 0, -ROAD_HALF), Vector3(CityLayout.AVE_X0 - WALK, 0, -ROAD_HALF), Vector3(0, 0, -1)],
		[Vector3(CROSS_X1, 0, ROAD_HALF), Vector3(CityLayout.AVE_X0 - WALK, 0, ROAD_HALF), Vector3(0, 0, 1)],
		[Vector3(CROSS_X0, 0, -CityLayout.N_Z1), Vector3(CROSS_X0, 0, -ROAD_HALF), Vector3(-1, 0, 0)],
		[Vector3(CROSS_X0, 0, ROAD_HALF), Vector3(CROSS_X0, 0, CityLayout.S_Z0), Vector3(-1, 0, 0)],
		[Vector3(CROSS_X1, 0, -CityLayout.N_Z1), Vector3(CROSS_X1, 0, -ROAD_HALF), Vector3(1, 0, 0)],
		[Vector3(CROSS_X1, 0, ROAD_HALF), Vector3(CROSS_X1, 0, CityLayout.S_Z0), Vector3(1, 0, 0)],
	]
	for cb in curbs:
		var a: Vector3 = cb[0]
		var b: Vector3 = cb[1]
		var out: Vector3 = cb[2]
		var along := (b - a)
		var c := (a + b) * 0.5 + out * 0.12 + Vector3(0, CURB_H * 0.5 - 0.06, 0)
		var s := Vector3(absf(along.x) + absf(out.x) * 0.24, CURB_H + 0.14, absf(along.z) + absf(out.z) * 0.24)
		batch.box("curb", curb, I, c, s, 1.0, ["ny"])
		# G2: no ramps; curbs are real 15 cm steps (the player steps up, see player.gd)
	# gutters: a strip of standing water along each curb (part of the cobble puddle mask is enough)

# ------------------------------------------------------------------------------------------ building rows
func _rows() -> void:
	var name_i := 0
	# north side of Via Lucella (facades look south, +Z); trattoria sits around x = 0
	var rows := [
		# [x_start, x_end, facade z, facing_south, along Via Lucella]
		[X_WEST, CROSS_X0 - WALK, -FRONT, true],
		[X_WEST, CROSS_X0 - WALK, FRONT, false],
		[CROSS_X1 + WALK, X_EAST, -FRONT, true],
		[CROSS_X1 + WALK, X_EAST, FRONT, false],
	]
	for r in rows:
		var x: float = r[0]
		var x_end: float = r[1]
		while x < x_end - 4.0:
			var w := rng.randf_range(8.5, 13.0)
			if x_end - (x + w) < 7.0:
				w = x_end - x
			var special := ""
			# V1: the piazza opens off the south side of Via Lucella between x 20 and 44
			if r == rows[1]:
				if x >= Landmarks.PIAZZA_X0 - 0.01 and x < Landmarks.PIAZZA_X1:
					x = Landmarks.PIAZZA_X1
					continue
				if x < Landmarks.PIAZZA_X0 and x + w > Landmarks.PIAZZA_X0:
					w = Landmarks.PIAZZA_X0 - x
					if w < 4.0:
						x = Landmarks.PIAZZA_X0
						continue
			# V1: the last lot before Via del Porto on the south side is a streamline moderne corner block
			if r == rows[3] and x + w >= x_end - 0.01:
				Landmarks.streamline(self, Transform3D(Basis.IDENTITY, Vector3(x, 0, r[2])), w, 5, name_i)
				name_i += 1
				x += w
				continue
			if r[3] and x < -7.0 and x + w > -7.0 and r[0] == X_WEST:
				# make the trattoria lot exactly x in [-7, 7]
				if x < -7.0:
					var gap := -7.0 - x
					if gap > 4.0:
						_building(x, gap, r[2], r[3], name_i, "")
						name_i += 1
					x = -7.0
					w = 14.0
					special = "trattoria"
			var floors := rng.randi_range(3, 5)
			if special == "trattoria":
				floors = 4
			_building(x, w, r[2], r[3], name_i, special)
			name_i += 1
			x += w
	# rows facing Via Sant'Anna (side streets), shorter blocks so the crossing has depth
	for side in [-1, 1]:
		for zr in [[-70.0, -FRONT - 12.5], [FRONT + 12.5, 70.0]]:
			var z: float = zr[0]
			var z_end: float = zr[1]
			while z < z_end - 4.0:
				var w := rng.randf_range(9.0, 14.0)
				if z_end - (z + w) < 7.0:
					w = z_end - z
				var floors := rng.randi_range(3, 5)
				var xf: Transform3D
				if side == -1:
					# west row, facade looks east (+X); frame +X runs along -Z... use rotation -90°
					xf = Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(CROSS_X0 - WALK, 0, z))
				else:
					xf = Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(CROSS_X1 + WALK, 0, z + w))
				_facade(xf, w, floors, name_i, "", true)
				name_i += 1
				z += w
	Landmarks.piazza(self)
	# closing buildings at the west end of Via Lucella and the east end
	_facade(Transform3D(Basis(Vector3.UP, -PI * 0.5), Vector3(X_WEST - 8.0, 0, -FRONT)), FRONT * 2.0, 5, name_i, "", false)
	# far skyline massing so the sky never shows between roofs
	var mass := Mats.surface("brick_wall_001", 2.5, Color(0.62, 0.55, 0.5))
	for i in 10:
		var bx := rng.randf_range(-120, 18)
		var bz := (rng.randf_range(26, 50)) * (1 if i % 2 == 0 else -1)
		var hh := rng.randf_range(18, 32)
		batch.box("mass", mass, Transform3D.IDENTITY, Vector3(bx, hh * 0.5, bz), Vector3(rng.randf_range(14, 26), hh, 12), 1.0, ["ny"])

func _building(x: float, w: float, z: float, facing_south: bool, idx: int, special: String) -> void:
	var xf: Transform3D
	if facing_south:
		xf = Transform3D(Basis(Vector3.UP, PI), Vector3(x + w, 0, z))
	else:
		xf = Transform3D(Basis.IDENTITY, Vector3(x, 0, z))
	var floors := rng.randi_range(floors_range.x, floors_range.y)
	if special == "trattoria":
		floors = 4
	_facade(xf, w, floors, idx, special, true)

# ------------------------------------------------------------------------------------------ ghost lots
## City expansion (2026-12-27): lots whose footprint overlaps one of these (x, z) rects are built into a
## throwaway sink instead of the street, so new streets can pass where an old facade stood. The random
## sequence (sizes, styles, shop names of every other lot) stays exactly as before.
var ghost_rects: Array = []
var ghosted: Array = []          # [{rect: Rect2 footprint, xf, w, D, names: [...]}]

class _Sink extends Node3D:
	func place_model(_n, _xf, _s := 1.0):
		return null

func _footprint(xf: Transform3D, w: float, D: float) -> Rect2:
	var r := Rect2(Vector2((xf * Vector3.ZERO).x, (xf * Vector3.ZERO).z), Vector2.ZERO)
	for p in [Vector3(w, 0, 0), Vector3(0, 0, D), Vector3(w, 0, D)]:
		var q: Vector3 = xf * p
		r = r.expand(Vector2(q.x, q.z))
	return r

## Overlap with any ghost rect (touching edges do not count)
func _ghost_hit(fp: Rect2) -> bool:
	for g in ghost_rects:
		var i := (g as Rect2).intersection(fp)
		if i.size.x > 0.3 and i.size.y > 0.3:
			return true
	return false

# ------------------------------------------------------------------------------------------ one facade
func _facade(xf: Transform3D, w: float, floors: int, idx: int, special: String, shopfront: bool) -> void:
	if ghost_rects.is_empty():
		_facade_real(xf, w, floors, idx, special, shopfront)
		return
	var fp := _footprint(xf, w, 12.0)
	if not _ghost_hit(fp):
		_facade_real(xf, w, floors, idx, special, shopfront)
		return
	var keep := [batch, body, root, world, places.keys(), lamps.size(), spill_lights.size(), facades.keys(), walk_lanes.size(), park_spots.size()]
	var sink := _Sink.new()
	var sb := StaticBody3D.new()
	sink.add_child(sb)
	batch = MeshBatch.new()
	body = sb
	root = sink
	world = sink
	_facade_real(xf, w, floors, idx, special, shopfront)
	var names: Array = []
	for k in places.keys():
		if not (keep[4] as Array).has(k):
			names.append(k)
			places.erase(k)
	for k in facades.keys():
		if not (keep[7] as Array).has(k):
			facades.erase(k)
	lamps.resize(keep[5])
	spill_lights.resize(keep[6])
	walk_lanes.resize(keep[8])
	park_spots.resize(keep[9])
	batch = keep[0]
	body = keep[1]
	root = keep[2]
	world = keep[3]
	sink.free()
	ghosted.append({"rect": fp, "xf": xf, "w": w, "floors": floors, "names": names})
	print("CITY ghost lot ", fp, " names ", names)

func _facade_real(xf: Transform3D, w: float, floors: int, idx: int, special: String, shopfront: bool) -> void:
	var style := rng.randi_range(0, 3)
	var wall: Material
	match style:
		0: wall = Mats.surface("brick_wall_001", 2.0, Color(0.95, 0.9, 0.86))
		1: wall = Mats.surface("red_brick_plaster_patch_02", 2.6, Color(0.95, 0.92, 0.9))
		2: wall = Mats.surface("plastered_wall_04", 2.4, PLASTER_TINTS[rng.randi() % PLASTER_TINTS.size()])
		_: wall = Mats.surface("worn_plaster_wall", 2.4, PLASTER_TINTS[rng.randi() % PLASTER_TINTS.size()])
	if special == "trattoria":
		wall = Mats.surface("brick_wall_001", 2.0, Color(0.95, 0.9, 0.86))
		style = 0
	elif not style_walls.is_empty():
		var sw: Array = style_walls[rng.randi() % style_walls.size()]
		wall = Mats.surface(sw[0], sw[1], sw[2])
		style = rng.randi_range(0, 1)
	var palazzo := palazzo_next or (style_walls.is_empty() and special == "" and rng.randf() < palazzo_chance)
	palazzo_next = false
	if palazzo:
		wall = Mats.surface("plastered_wall_04", 2.4, [Color(0.96, 0.88, 0.7), Color(0.93, 0.78, 0.52), Color(0.97, 0.92, 0.8), Color(0.9, 0.72, 0.5)][idx % 4])
		style = 2
	var wall_key := "wall%d_%d" % [style, wall.get_instance_id()]
	var trim := Mats.surface("concrete_floor_02", 1.5, Color(0.86, 0.83, 0.77), 1.0)
	var base_stone := Mats.surface("plaster_stone_wall_01", 2.0, Color(0.85, 0.82, 0.78))
	var paint: Color = PAINTS[rng.randi() % PAINTS.size()]
	var frame_mat := Mats.painted(paint if style >= 2 else Color(0.82, 0.79, 0.71))
	var frame_key := "frame_" + frame_mat.resource_name + str(frame_mat.get_instance_id())
	var T := WALL_T
	var D := 12.0
	var H := H0 + floors * HF
	_cur = {"floors": floors, "H": H, "D": D}
	var venue_kind := ""
	if shopfront and special == "" and VENUES.has(_peek_name()):
		venue_kind = VENUES[_peek_name()]
		special = "venue"
	var hide := special == "hideout"
	_skip_room_floor = 0 if hide else -1
	# ---- upper floors: piers + spandrels around window openings
	var ncol: int = maxi(2, int(w / 2.75))
	var sp := w / ncol
	var ww := 1.05
	var wh := 1.9
	var sill := 0.85
	var shutters := style >= 2 and rng.randf() < 0.7
	var shutter_mat := Mats.painted(Color(0.14, 0.27, 0.19) if rng.randf() < 0.6 else Color(0.30, 0.22, 0.15))
	for f in floors:
		var y0 := H0 + f * HF
		batch.box(wall_key, wall, xf, Vector3(w * 0.5, y0 + sill * 0.5, T * 0.5), Vector3(w, sill, T), 1.0, ["pz"])
		var top := y0 + sill + wh
		batch.box(wall_key, wall, xf, Vector3(w * 0.5, (top + y0 + HF) * 0.5, T * 0.5), Vector3(w, y0 + HF - top, T), 1.0, ["pz"])
		var prev := 0.0
		for c in ncol:
			var cx := sp * (c + 0.5)
			var l := cx - ww * 0.5
			if l - prev > 0.01:
				batch.box(wall_key, wall, xf, Vector3((prev + l) * 0.5, y0 + sill + wh * 0.5, T * 0.5), Vector3(l - prev, wh, T), 1.0, ["pz"])
			prev = cx + ww * 0.5
			_window(xf, cx, y0 + sill, ww, wh, frame_mat, frame_key, trim, style, shutters, shutter_mat, f, idx * 31 + c)
		if w - prev > 0.01:
			batch.box(wall_key, wall, xf, Vector3((prev + w) * 0.5, y0 + sill + wh * 0.5, T * 0.5), Vector3(w - prev, wh, T), 1.0, ["pz"])
	# belt course over the shopfront, cornice + parapet at the top
	batch.box("trim", trim, xf, Vector3(w * 0.5, H0 + 0.1, -0.05), Vector3(w, 0.28, 0.14))
	batch.box("trim", trim, xf, Vector3(w * 0.5, H + 0.18, -0.22), Vector3(w, 0.36, 0.5))
	batch.box("trim", trim, xf, Vector3(w * 0.5, H + 0.42, -0.08), Vector3(w, 0.14, 0.24))
	batch.box(wall_key, wall, xf, Vector3(w * 0.5, H + 0.95, T * 0.5), Vector3(w, 1.1, T), 1.0, ["pz"])
	batch.box("trim", trim, xf, Vector3(w * 0.5, H + 1.55, T * 0.5), Vector3(w + 0.04, 0.1, T + 0.1))
	if palazzo:
		_palazzo_dress(xf, w, floors, H, ncol, sp, ww, wh, sill, idx)
	# roof slab + body behind the fake rooms (side walls show where neighbours are lower)
	var roof := Mats.surface("roof_3", 3.0, Color(0.6, 0.58, 0.56))
	batch.box("roof", roof, xf, Vector3(w * 0.5, H + 0.35, D * 0.5), Vector3(w, 0.3, D), 1.0, ["ny"])
	if hide:
		# the garage + apartment floors are real rooms (Hideout builds them); only the upper floors are mass
		batch.box(wall_key, wall, xf, Vector3(w * 0.5, (H0 + HF + H) * 0.5, 2.0 + (D - 2.0) * 0.5), Vector3(w, H - H0 - HF, D - 2.0), 1.0, ["ny", "nz"])
	else:
		batch.box(wall_key, wall, xf, Vector3(w * 0.5, H * 0.5, 2.0 + (D - 2.0) * 0.5), Vector3(w, H, D - 2.0), 1.0, ["ny", "nz"])
	for sx in [0.0, w]:
		batch.box(wall_key, wall, xf, Vector3(sx, H * 0.5 + 0.5, 1.0), Vector3(0.3, H + 1.0, 2.0), 1.0, ["ny"])
	# rooftop chimney / water tank silhouettes
	if rng.randf() < 0.6:
		var cx := rng.randf_range(1.5, w - 1.5)
		batch.box(wall_key, wall, xf, Vector3(cx, H + 1.6, rng.randf_range(4, 9)), Vector3(0.9, 2.2, 0.7), 1.0, ["ny"])
	# drainpipe
	var pipe := Mats.plain(Color(0.25, 0.25, 0.24), 0.45, 0.6, "pipe")
	batch.box("pipe", pipe, xf, Vector3(w - 0.12, H * 0.5, -0.1), Vector3(0.1, H, 0.1))
	# collision for the building mass (the trattoria handles its own ground floor)
	var gc := xf * Vector3(w * 0.5, 0, D * 0.5)
	var rot := xf.basis.get_euler().y
	if special == "trattoria" or special == "venue":
		_col_box(gc + Vector3(0, H0 + (H - H0) * 0.5, 0), Vector3(w, H - H0, D), rot)
	elif hide:
		var hb := H0 + HF
		_col_box(gc + Vector3(0, hb + (H - hb) * 0.5, 0), Vector3(w, H - hb, D), rot)
	else:
		_col_box(gc + Vector3(0, H * 0.5, 0), Vector3(w, H, D), rot)
	# ---- ground floor
	if special == "trattoria":
		_trattoria_front(xf, w, D, wall, wall_key, trim, base_stone)
	elif special == "venue":
		_venue_front(xf, w, D, wall, wall_key, trim, base_stone, paint, idx, venue_kind)
	elif hide:
		_hideout_front(xf, w, D, wall, wall_key, trim, base_stone)
	elif shopfront:
		_shopfront(xf, w, wall, wall_key, trim, base_stone, paint, idx)
	else:
		batch.box(wall_key, wall, xf, Vector3(w * 0.5, H0 * 0.5, T * 0.5), Vector3(w, H0, T), 1.0, ["pz"])

## Ornate cream/ochre palazzo: stone quoins, a deep modillion cornice, rusticated ground-floor bands,
## triangular/segmental pediments over the piano nobile, a wrought-iron balcony or two.
func _palazzo_dress(xf: Transform3D, w: float, floors: int, H: float, ncol: int, sp: float, ww: float, wh: float, sill: float, idx: int) -> void:
	var stone := Mats.surface("concrete_floor_02", 1.4, Color(0.94, 0.9, 0.82), 0.85)
	var k := "pal_stone"
	# quoins up both corners
	for qx in [0.25, w - 0.25]:
		var yq := H0
		var j := 0
		while yq < H - 0.2:
			var wq := 0.62 if j % 2 == 0 else 0.42
			batch.box(k, stone, xf, Vector3(qx + (0.0 if qx < 1.0 else 0.0), yq + 0.22, -0.04), Vector3(wq, 0.4, 0.12))
			yq += 0.46
			j += 1
	# rusticated bands over the ground floor pilasters/fascia
	for yb in [0.9, 1.6, 2.3, 3.0, 3.7]:
		batch.box(k, stone, xf, Vector3(0.3, yb, -0.09), Vector3(0.66, 0.06, 0.05))
		batch.box(k, stone, xf, Vector3(w - 0.3, yb, -0.09), Vector3(0.66, 0.06, 0.05))
	# string course over the piano nobile + deep cornice with modillions
	batch.box(k, stone, xf, Vector3(w * 0.5, H0 + HF - 0.05, -0.08), Vector3(w, 0.18, 0.2))
	batch.box(k, stone, xf, Vector3(w * 0.5, H + 0.05, -0.45), Vector3(w + 0.3, 0.22, 0.9))
	batch.box(k, stone, xf, Vector3(w * 0.5, H + 0.26, -0.55), Vector3(w + 0.4, 0.16, 1.1))
	var mx := 0.3
	while mx < w - 0.2:
		batch.box(k, stone, xf, Vector3(mx, H - 0.14, -0.3), Vector3(0.12, 0.2, 0.5))
		mx += 0.55
	# pediments over the first upper floor windows (alternating triangular / segmental), keystones above
	for c in ncol:
		var cx := sp * (c + 0.5)
		var top := H0 + sill + wh
		if c % 2 == 0:
			for sgn in [-1.0, 1.0]:
				var px := Transform3D(Basis(Vector3.FORWARD, sgn * 0.32), Vector3(cx + sgn * (ww * 0.32), top + 0.38, -0.1))
				batch.box(k, stone, xf * px, Vector3.ZERO, Vector3(ww * 0.72, 0.1, 0.22))
		else:
			batch.box(k, stone, xf, Vector3(cx, top + 0.3, -0.1), Vector3(ww + 0.5, 0.12, 0.24))
			batch.box(k, stone, xf, Vector3(cx, top + 0.42, -0.08), Vector3(ww * 0.6, 0.12, 0.18))
		batch.box(k, stone, xf, Vector3(cx - ww * 0.5 - 0.09, top - wh * 0.5, -0.05), Vector3(0.14, wh, 0.1))
		batch.box(k, stone, xf, Vector3(cx + ww * 0.5 + 0.09, top - wh * 0.5, -0.05), Vector3(0.14, wh, 0.1))
		for f in range(1, floors):
			batch.box(k, stone, xf, Vector3(cx, H0 + f * HF + sill + wh + 0.14, -0.06), Vector3(0.22, 0.3, 0.1))
	# wrought-iron balcony on the middle window of the piano nobile (and the next floor on wide fronts)
	var mid := ncol / 2
	for f in ([0, 2] if ncol >= 4 and floors >= 3 else [0]):
		var bx := sp * (mid + 0.5)
		world.call("place_model", "house-balcony", xf * Transform3D(Basis(Vector3.UP, PI), Vector3(bx, H0 + f * HF + 0.05, -0.55)), 1.0)

func _window(xf: Transform3D, cx: float, y: float, ww: float, wh: float, frame_mat: Material, fk: String, trim: Material, style: int, shutters: bool, shutter_mat: Material, floor_i: int, seed_i: int) -> void:
	var r := RandomNumberGenerator.new()
	r.seed = seed_i * 7919 + floor_i
	var z := 0.2
	var cy := y + wh * 0.5
	var t := 0.07
	batch.box(fk, frame_mat, xf, Vector3(cx - ww * 0.5 + t * 0.5, cy, z), Vector3(t, wh, 0.1))
	batch.box(fk, frame_mat, xf, Vector3(cx + ww * 0.5 - t * 0.5, cy, z), Vector3(t, wh, 0.1))
	batch.box(fk, frame_mat, xf, Vector3(cx, y + wh - t * 0.5, z), Vector3(ww, t, 0.1))
	batch.box(fk, frame_mat, xf, Vector3(cx, y + t * 0.5, z), Vector3(ww, t, 0.1))
	# double-hung: meeting rail, lower sash slightly forward
	batch.box(fk, frame_mat, xf, Vector3(cx, cy, z - 0.03), Vector3(ww, 0.06, 0.06))
	if style == 0 or style == 1:
		batch.box(fk, frame_mat, xf, Vector3(cx, cy + wh * 0.25, z + 0.01), Vector3(0.035, wh * 0.5, 0.04))
	batch.quad("glass", Mats.glass(), xf, Vector3(cx, cy, z + 0.02), Vector3(-ww * 0.5, 0, 0), Vector3(0, wh * 0.5, 0))
	# room behind: closed box seen from inside, warm when lit
	var lit := r.randf() < 0.6
	var room := Mats.room(lit, r.randi_range(0, 3))
	room.cull_mode = BaseMaterial3D.CULL_DISABLED
	if floor_i != _skip_room_floor:
		batch.box("room_%s_%d" % [lit, room.get_instance_id()], room, xf, Vector3(cx, y + wh * 0.5 - 0.1, 1.15), Vector3(1.8, HF - 0.3, 1.7))
	# curtains (half drawn)
	var cur := Mats.plain([Color(0.78, 0.72, 0.6), Color(0.42, 0.12, 0.1), Color(0.6, 0.55, 0.42), Color(0.26, 0.3, 0.22)][r.randi_range(0, 3)], 0.95, 0.0, "curtain")
	var open := r.randf_range(0.15, 0.4)
	for s in [-1.0, 1.0]:
		var cw := ww * (0.5 - open * 0.5)
		batch.quad("curtain", cur, xf, Vector3(cx + s * (ww * 0.5 - cw * 0.5), cy, z + 0.12), Vector3(-cw * 0.5, 0, 0), Vector3(0, wh * 0.5, 0))
	# sill + head
	batch.box("trim", trim, xf, Vector3(cx, y - 0.04, -0.04), Vector3(ww + 0.26, 0.08, 0.3))
	if style <= 1:
		batch.box("trim", trim, xf, Vector3(cx, y + wh + 0.11, -0.02), Vector3(ww + 0.32, 0.22, 0.08))
		batch.box("trim", trim, xf, Vector3(cx, y + wh + 0.12, -0.05), Vector3(0.16, 0.26, 0.06))
	else:
		batch.box("trim", trim, xf, Vector3(cx, y + wh + 0.06, -0.03), Vector3(ww + 0.2, 0.12, 0.1))
	if shutters:
		var sk := "shutter_%d" % shutter_mat.get_instance_id()
		for s in [-1.0, 1.0]:
			var ang: float = r.randf_range(0.0, 0.35) * s
			var hinge := Vector3(cx + s * (ww * 0.5 + 0.02), cy, -0.03)
			var sxf := xf * Transform3D(Basis(Vector3.UP, ang), hinge)
			batch.box(sk, shutter_mat, sxf, Vector3(s * ww * 0.27, 0, 0), Vector3(ww * 0.52, wh + 0.04, 0.035))
			# louvre slats
			for k in 9:
				batch.box(sk, shutter_mat, sxf, Vector3(s * ww * 0.27, -wh * 0.42 + k * wh * 0.105, -0.022), Vector3(ww * 0.46, 0.03, 0.012))

func _shopfront(xf: Transform3D, w: float, wall: Material, wall_key: String, trim: Material, base_stone: Material, paint: Color, idx: int) -> void:
	var T := WALL_T
	var pm := Mats.painted(paint)
	var pk := "shopframe_%d" % pm.get_instance_id()
	# pilasters
	for px in [0.3, w - 0.3]:
		batch.box("base", base_stone, xf, Vector3(px, H0 * 0.5, T * 0.5 - 0.06), Vector3(0.6, H0, T + 0.12), 1.0, ["pz"])
	# fascia + sign board
	batch.box(wall_key, wall, xf, Vector3(w * 0.5, H0 - 0.5, T * 0.5), Vector3(w, 1.0, T), 1.0, ["pz"])
	var sign_mat := Mats.painted(paint.darkened(0.35))
	batch.box("sign_%d" % sign_mat.get_instance_id(), sign_mat, xf, Vector3(w * 0.5, H0 - 0.52, -0.05), Vector3(w - 1.5, 0.74, 0.1))
	var shop_name: String = _pick_name(idx)
	_label(xf, Vector3(w * 0.5, H0 - 0.52, -0.105), shop_name, 0.0045, Color(0.86, 0.68, 0.32))
	var x0 := 0.6
	var x1 := w - 0.6
	var door_w := 1.1
	var door_x := w * 0.5 + (rng.randf_range(-1.2, 1.2) if w > 9 else 0.0)
	var top := H0 - 1.0
	# bulkhead panels + display glass either side of the door
	for seg in [[x0, door_x - door_w * 0.5], [door_x + door_w * 0.5, x1]]:
		var a: float = seg[0]
		var b: float = seg[1]
		if b - a < 0.3:
			continue
		var cx := (a + b) * 0.5
		batch.box(pk, pm, xf, Vector3(cx, 0.15 + 0.32, 0.12), Vector3(b - a, 0.64, 0.12))
		batch.box(pk, pm, xf, Vector3(cx, 0.15 + 0.64, 0.06), Vector3(b - a + 0.04, 0.06, 0.2))
		batch.box(pk, pm, xf, Vector3(cx, top - 0.05, 0.12), Vector3(b - a, 0.1, 0.12))
		batch.box(pk, pm, xf, Vector3(cx, top - 0.55, 0.12), Vector3(b - a, 0.06, 0.08))
		var gw := b - a
		var gy0 := 0.15 + 0.67
		batch.quad("glass", Mats.glass(), xf, Vector3(cx, (gy0 + top - 0.1) * 0.5, 0.15), Vector3(-gw * 0.5, 0, 0), Vector3(0, (top - 0.1 - gy0) * 0.5, 0))
		var mulls: int = maxi(1, int(gw / 1.6))
		for m in range(1, mulls):
			batch.box(pk, pm, xf, Vector3(a + gw * m / mulls, (gy0 + top) * 0.5, 0.12), Vector3(0.06, top - gy0, 0.1))
	places[shop_name] = [xf * Vector3(door_x, CURB_H, -1.3), atan2((xf.basis * Vector3(0, 0, 1)).x, (xf.basis * Vector3(0, 0, 1)).z)]
	facades[shop_name] = {"xf": xf, "w": w, "door_x": door_x, "floors": _cur.get("floors", 3), "H": _cur.get("H", 12.0)}
	# door (recessed), door frame, transom
	batch.box(pk, pm, xf, Vector3(door_x, 0.15 + 1.15, 0.55), Vector3(door_w - 0.1, 2.3, 0.06))
	batch.quad("glass", Mats.glass(), xf, Vector3(door_x, 0.15 + 1.6, 0.515), Vector3(-(door_w - 0.4) * 0.5, 0, 0), Vector3(0, 0.55, 0))
	for s in [-1.0, 1.0]:
		batch.box(pk, pm, xf, Vector3(door_x + s * door_w * 0.5, (top + 0.15) * 0.5, 0.3), Vector3(0.08, top - 0.15, 0.6))
	batch.box(pk, pm, xf, Vector3(door_x, 2.5, 0.3), Vector3(door_w, 0.08, 0.6))
	batch.box("brass", Mats.plain(Color(0.75, 0.58, 0.3), 0.3, 1.0, "brass"), xf, Vector3(door_x + door_w * 0.32, 1.15, 0.5), Vector3(0.04, 0.04, 0.08))
	# lit shop interior box behind the glass with simple counters/shelves
	var tone := Color(0.55, 0.48, 0.4).lerp(paint, 0.2)
	var shop := Mats.shop_interior(tone)
	shop.cull_mode = BaseMaterial3D.CULL_DISABLED
	batch.box("shop_%d" % shop.get_instance_id(), shop, xf, Vector3(w * 0.5, (top + 0.15) * 0.5, 2.4), Vector3(w - 1.2, top - 0.15, 4.4))
	var wood := Mats.surface("wood_planks", 1.5, Color(0.55, 0.42, 0.32))
	batch.box("wood", wood, xf, Vector3(w * 0.5, 0.65, 3.4), Vector3(w * 0.55, 1.0, 0.6))
	batch.box("wood", wood, xf, Vector3(w * 0.5, 1.6, 4.45), Vector3(w - 1.6, 2.4, 0.3))
	for k in 4:
		batch.box("goods", Mats.plain([Color(0.6, 0.2, 0.15), Color(0.8, 0.7, 0.5), Color(0.3, 0.4, 0.3), Color(0.7, 0.55, 0.3)][(idx + k) % 4], 0.7), xf, Vector3(w * 0.5, 0.95 + k * 0.5, 4.25), Vector3(w - 2.0, 0.18, 0.2))
	# V1: warm light spilling from the shop glass onto the sidewalk at night (World drives the energy)
	if spill_lights.size() < 70:
		var sl := OmniLight3D.new()
		sl.light_color = Color(1.0, 0.78, 0.5).lerp(paint.lightened(0.5), 0.15)
		sl.light_energy = 0.0
		sl.omni_range = 5.5
		sl.omni_attenuation = 1.4
		sl.shadow_enabled = false
		sl.light_volumetric_fog_energy = 0.4
		sl.position = xf * Vector3(w * 0.5, 2.0, -0.4)
		root.add_child(sl)
		spill_lights.append(sl)
	# awning on most shops
	if rng.randf() < awning_chance:
		var ac: Array = AWNINGS[rng.randi() % AWNINGS.size()]
		_awning(xf, x0, x1, top + 0.02, ac[0], ac[1])
	# wall sconce over the door
	if rng.randf() < 0.5:
		world.call("place_model", "street_lamp_02", xf * Transform3D(Basis(Vector3.UP, PI), Vector3(door_x, top + 0.75, -0.02)), 0.6)

func _peek_name() -> String:
	for n in shop_names:
		if not _used.has(n):
			return n
	return ""

func _pick_name(idx: int) -> String:
	for n in shop_names:
		if not _used.has(n):
			_used[n] = true
			return n
	return GENERIC[idx % GENERIC.size()]

func _awning(xf: Transform3D, x0: float, x1: float, y_top: float, a: Color, b: Color) -> void:
	var m := Mats.awning(a, b)
	var k := "awn_%d" % m.get_instance_id()
	var depth := 1.7
	var drop := 0.9
	var cx := (x0 + x1) * 0.5
	var hw := (x1 - x0) * 0.5
	batch.quad(k, m, xf, Vector3(cx, y_top - drop * 0.5, -depth * 0.5), Vector3(-hw, 0, 0), Vector3(0, drop * 0.5, depth * 0.5))
	batch.quad(k, m, xf, Vector3(cx, y_top - drop - 0.14, -depth), Vector3(-hw, 0, 0), Vector3(0, 0.14, 0))
	var rod := Mats.plain(Color(0.12, 0.12, 0.12), 0.4, 0.8, "rod")
	for s in [x0 + 0.1, x1 - 0.1]:
		var p0 := Vector3(s, y_top - drop - 0.05, -depth)
		var p1 := Vector3(s, y_top - drop - 0.9, -0.02)
		var mid := (p0 + p1) * 0.5
		var dir := (p0 - p1).normalized()
		var bas := Basis(Vector3.RIGHT, -acos(dir.dot(Vector3.UP)))
		batch.box("rod", rod, xf * Transform3D(bas, mid), Vector3.ZERO, Vector3(0.03, (p0 - p1).length(), 0.03))

func _label(xf: Transform3D, p: Vector3, text: String, px: float, col: Color) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.font = font
	l.font_size = 96
	l.pixel_size = px
	l.modulate = col
	l.outline_size = 0
	l.shaded = true
	l.double_sided = false
	l.alpha_cut = Label3D.ALPHA_CUT_OPAQUE_PREPASS
	l.transform = xf * Transform3D(Basis(Vector3.UP, PI), p)
	root.add_child(l)
	return l

# ------------------------------------------------------------------------------------------ trattoria front
func _trattoria_front(xf: Transform3D, w: float, D: float, wall: Material, wall_key: String, trim: Material, base_stone: Material) -> void:
	var T := WALL_T
	var red := Mats.painted(Color(0.42, 0.07, 0.06))
	var rk := "tratt_red"
	for px in [0.3, w - 0.3]:
		batch.box("base", base_stone, xf, Vector3(px, H0 * 0.5, T * 0.5 - 0.06), Vector3(0.6, H0, T + 0.12), 1.0, ["pz"])
		_col_box(xf * Vector3(px, H0 * 0.5, T * 0.5), Vector3(0.6, H0, T + 0.12), xf.basis.get_euler().y)
	batch.box(wall_key, wall, xf, Vector3(w * 0.5, H0 - 0.5, T * 0.5), Vector3(w, 1.0, T), 1.0, ["pz"])
	var board := Mats.painted(Color(0.1, 0.08, 0.07))
	batch.box("tratt_board", board, xf, Vector3(w * 0.5, H0 - 0.5, -0.06), Vector3(w - 1.6, 0.8, 0.12))
	_label(xf, Vector3(w * 0.5, H0 - 0.5, -0.125), "TRATTORIA DA MARCO", 0.0052, Color(0.9, 0.72, 0.36))
	var top := H0 - 1.0
	var door_x := w * 0.5
	var door_w := 1.3
	for seg in [[0.6, door_x - door_w * 0.5], [door_x + door_w * 0.5, w - 0.6]]:
		var a: float = seg[0]
		var b: float = seg[1]
		var cx := (a + b) * 0.5
		var gw := b - a
		batch.box(rk, red, xf, Vector3(cx, 0.15 + 0.3, 0.2), Vector3(gw, 0.6, 0.14))
		batch.box(rk, red, xf, Vector3(cx, 0.15 + 0.62, 0.14), Vector3(gw + 0.04, 0.06, 0.24))
		batch.box(rk, red, xf, Vector3(cx, top - 0.05, 0.2), Vector3(gw, 0.1, 0.14))
		for m in range(0, 4):
			batch.box(rk, red, xf, Vector3(a + gw * m / 3.0, (0.8 + top) * 0.5, 0.2), Vector3(0.07, top - 0.8, 0.12))
		batch.quad("glass", Mats.glass(), xf, Vector3(cx, (0.8 + top) * 0.5, 0.22), Vector3(-gw * 0.5, 0, 0), Vector3(0, (top - 0.8) * 0.5, 0))
		_col_box(xf * Vector3(cx, top * 0.5, 0.2), Vector3(gw, top, 0.2), xf.basis.get_euler().y)
		# gold-leaf script on the glass
		_label(xf, Vector3(cx, 2.35, 0.205), "Cucina Calabrese", 0.0028, Color(0.88, 0.7, 0.34))
	# door frame + transom
	for s in [-1.0, 1.0]:
		batch.box(rk, red, xf, Vector3(door_x + s * (door_w * 0.5 + 0.04), (top + 0.15) * 0.5, 0.2), Vector3(0.1, top - 0.15, 0.3))
	batch.box(rk, red, xf, Vector3(door_x, 2.62, 0.2), Vector3(door_w + 0.2, 0.1, 0.3))
	batch.quad("glass", Mats.glass(), xf, Vector3(door_x, (2.67 + top) * 0.5, 0.22), Vector3(-door_w * 0.5, 0, 0), Vector3(0, (top - 2.67) * 0.5, 0))
	_awning(xf, 0.6, w - 0.6, top + 0.02, Color(0.62, 0.08, 0.07), Color(0.9, 0.87, 0.8))
	# hand the interior over to the World (door hinge in world space)
	trattoria = {"xf": xf, "w": w, "D": D, "door_x": door_x, "door_w": door_w, "door_z": 0.2}
	# café tables on the sidewalk
	for k in 2:
		world.call("place_model", "outdoor_table_chair_set_01", xf * Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(2.4 + k * 8.8, CURB_H, -1.3)), 1.0)

# ------------------------------------------------------------------------------------------ G4 venue front
## Walk-in venue (Club Corallo, The Alabaster Room): real door opening, glass with collision either side;
## the room behind is built by Venue (no loading).
func _venue_front(xf: Transform3D, w: float, D: float, wall: Material, wall_key: String, trim: Material, base_stone: Material, paint: Color, idx: int, kind: String) -> void:
	var T := WALL_T
	var rot := xf.basis.get_euler().y
	var pm := Mats.painted(paint.darkened(0.2) if kind == "club" else Color(0.08, 0.08, 0.09))
	var pk := "vframe_%d" % pm.get_instance_id()
	for px in [0.3, w - 0.3]:
		batch.box("base", base_stone, xf, Vector3(px, H0 * 0.5, T * 0.5 - 0.06), Vector3(0.6, H0, T + 0.12), 1.0, ["pz"])
		_col_box(xf * Vector3(px, H0 * 0.5, T * 0.5), Vector3(0.6, H0, T + 0.12), rot)
	batch.box(wall_key, wall, xf, Vector3(w * 0.5, H0 - 0.5, T * 0.5), Vector3(w, 1.0, T), 1.0, ["pz"])
	var board := Mats.painted(Color(0.06, 0.05, 0.05) if kind == "jazz" else Color(0.32, 0.06, 0.05))
	batch.box("vboard_%d" % board.get_instance_id(), board, xf, Vector3(w * 0.5, H0 - 0.5, -0.06), Vector3(w - 1.6, 0.8, 0.12))
	var vname: String = _pick_name(idx)
	_label(xf, Vector3(w * 0.5, H0 - 0.5, -0.125), vname.to_upper(), 0.005, Color(0.95, 0.78, 0.42) if kind == "club" else Color(0.92, 0.92, 0.88))
	var top := H0 - 1.0
	var door_x := w * 0.5
	var door_w := 1.4
	for seg in [[0.6, door_x - door_w * 0.5 - 0.1], [door_x + door_w * 0.5 + 0.1, w - 0.6]]:
		var a: float = seg[0]
		var b: float = seg[1]
		var cx := (a + b) * 0.5
		var gw := b - a
		batch.box(pk, pm, xf, Vector3(cx, 0.15 + 0.35, 0.2), Vector3(gw, 0.7, 0.14))
		batch.box(pk, pm, xf, Vector3(cx, top - 0.05, 0.2), Vector3(gw, 0.1, 0.14))
		for m in range(0, 3):
			batch.box(pk, pm, xf, Vector3(a + gw * m / 2.0, (0.85 + top) * 0.5, 0.2), Vector3(0.06, top - 0.85, 0.12))
		batch.quad("glass", Mats.glass(), xf, Vector3(cx, (0.85 + top) * 0.5, 0.22), Vector3(-gw * 0.5, 0, 0), Vector3(0, (top - 0.85) * 0.5, 0))
		_col_box(xf * Vector3(cx, top * 0.5, 0.2), Vector3(gw, top, 0.22), rot)
	for sd in [-1.0, 1.0]:
		batch.box(pk, pm, xf, Vector3(door_x + sd * (door_w * 0.5 + 0.05), (top + 0.15) * 0.5, 0.2), Vector3(0.1, top - 0.15, 0.3))
		_col_box(xf * Vector3(door_x + sd * (door_w * 0.5 + 0.05), top * 0.5, 0.2), Vector3(0.1, top, 0.3), rot)
	batch.box(pk, pm, xf, Vector3(door_x, 2.62, 0.2), Vector3(door_w + 0.2, 0.1, 0.3))
	batch.quad("glass", Mats.glass(), xf, Vector3(door_x, (2.67 + top) * 0.5, 0.22), Vector3(-door_w * 0.5, 0, 0), Vector3(0, (top - 2.67) * 0.5, 0))
	_col_box(xf * Vector3(door_x, (2.67 + H0) * 0.5, 0.2), Vector3(door_w, H0 - 2.67, 0.3), rot)
	if kind == "club":
		_awning(xf, 0.6, w - 0.6, top + 0.02, Color(0.45, 0.07, 0.07), Color(0.2, 0.05, 0.05))
	else:
		# canopy over the jazz room door, the name lit in white
		batch.box("vcanopy", Mats.painted(Color(0.05, 0.05, 0.06)), xf, Vector3(door_x, top + 0.2, -0.9), Vector3(door_w + 1.6, 0.18, 1.9))
	var yaw := atan2((xf.basis * Vector3(0, 0, 1)).x, (xf.basis * Vector3(0, 0, 1)).z)
	places[vname] = [xf * Vector3(door_x, CURB_H, -1.3), yaw]
	places[vname + " (inside)"] = [xf * Vector3(door_x, CURB_H, 4.5), yaw]
	facades[vname] = {"xf": xf, "w": w, "door_x": door_x, "floors": _cur.get("floors", 3), "H": _cur.get("H", 12.0)}
	venues.append({"name": vname, "kind": kind, "xf": xf, "w": w, "D": D, "door_x": door_x, "door_w": door_w, "door_z": 0.2})

## The hideout: a shabby ground floor with a corrugated roll-up door (Hideout builds the garage, the
## stairs and the apartment upstairs). The door sits on the road so a car drives straight in.
func _hideout_front(xf: Transform3D, w: float, D: float, wall: Material, wall_key: String, trim: Material, base_stone: Material) -> void:
	var T := WALL_T
	var rot := xf.basis.get_euler().y
	var door_x := w - 6.0
	var door_w := 3.8
	var door_h := 3.4
	var a := door_x - door_w * 0.5
	var b := door_x + door_w * 0.5
	# wall either side of the opening and above it
	for seg in [[0.0, a], [b, w]]:
		var cx: float = (seg[0] + seg[1]) * 0.5
		var sw: float = seg[1] - seg[0]
		batch.box(wall_key, wall, xf, Vector3(cx, H0 * 0.5, T * 0.5), Vector3(sw, H0, T), 1.0, ["pz"])
		_col_box(xf * Vector3(cx, H0 * 0.5, T * 0.5), Vector3(sw, H0, T), rot)
	batch.box(wall_key, wall, xf, Vector3(door_x, (door_h + H0) * 0.5, T * 0.5), Vector3(door_w, H0 - door_h, T), 1.0, ["pz"])
	_col_box(xf * Vector3(door_x, (door_h + H0) * 0.5, T * 0.5), Vector3(door_w, H0 - door_h, T), rot)
	# steel lintel + jambs, a faded painted sign, two grimy barred windows
	var steel := Mats.plain(Color(0.16, 0.15, 0.14), 0.6, 0.7, "hsteel")
	batch.box("hsteel", steel, xf, Vector3(door_x, door_h + 0.1, -0.04), Vector3(door_w + 0.4, 0.2, 0.1))
	for sd in [-1.0, 1.0]:
		batch.box("hsteel", steel, xf, Vector3(door_x + sd * (door_w * 0.5 + 0.06), door_h * 0.5, -0.04), Vector3(0.12, door_h, 0.1))
	_label(xf, Vector3(door_x, door_h + 0.55, -0.01), "MARINE STORAGE", 0.004, Color(0.62, 0.58, 0.5))
	for wx in [2.2, 5.2]:
		batch.quad("glass", Mats.glass(), xf, Vector3(wx, 2.2, 0.1), Vector3(-0.6, 0, 0), Vector3(0, 0.5, 0))
		for k in 4:
			batch.box("hsteel", steel, xf, Vector3(wx - 0.45 + k * 0.3, 2.2, -0.03), Vector3(0.03, 1.0, 0.03))
	hideout = {"xf": xf, "w": w, "D": D, "door_x": door_x, "door_w": door_w, "door_h": door_h}
	places["Hideout"] = [xf * Vector3(door_x, 0.0, -3.0), atan2((xf.basis * Vector3(0, 0, 1)).x, (xf.basis * Vector3(0, 0, 1)).z)]

# ------------------------------------------------------------------------------------------ lamps, props, lanes
func _lamps_and_props() -> void:
	var lamp_x := X_WEST + 6.0
	var i := 0
	while lamp_x < X_EAST:
		if lamp_x > CROSS_X0 - WALK - 2.0 and lamp_x < CROSS_X1 + WALK + 2.0:
			lamp_x += 14.0
			continue
		var side := -1.0 if i % 2 == 0 else 1.0
		var p := Vector3(lamp_x, CURB_H, side * (ROAD_HALF + 0.55))
		world.call("place_model", "street_lamp_01", Transform3D(Basis(Vector3.UP, PI * 0.5 if side < 0 else -PI * 0.5).scaled(Vector3.ONE * 1.18), p), 1.0)
		lamps.append(p + Vector3(0, 3.62 * 1.18, 0))
		_col_box(p + Vector3(0, 2.0, 0), Vector3(0.25, 4.0, 0.25))
		lamp_x += 14.0
		i += 1
	for zz in [-30.0, -18.0, 18.0, 30.0]:
		var p := Vector3(CROSS_X0 - 0.55 if zz < 0 else CROSS_X1 + 0.55, CURB_H, zz)
		world.call("place_model", "street_lamp_01", Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 1.18), p), 1.0)
		lamps.append(p + Vector3(0, 3.62 * 1.18, 0))
	# street furniture
	var props := [
		["fire_hydrant", Vector3(-20.5, CURB_H, -ROAD_HALF - 0.6), 0.0, 1.0],
		["fire_hydrant", Vector3(31.0, CURB_H, ROAD_HALF + 0.6), PI, 1.0],
		["metal_trash_can", Vector3(-31.0, CURB_H, -FRONT + 0.55), 0.0, 0.8],
		["metal_trash_can", Vector3(18.0, CURB_H, FRONT - 0.5), PI, 0.8],
		["wooden_crate_01", Vector3(-12.5, CURB_H, -FRONT + 0.45), 0.2, 1.0],
		["wooden_crate_01", Vector3(-12.4, CURB_H + 0.35, -FRONT + 0.5), -0.1, 1.0],
		["painted_wooden_bench", Vector3(9.5, CURB_H, FRONT - 0.5), PI, 1.0],
		["planter_box_01", Vector3(-8.0, CURB_H, -FRONT + 0.35), 0.0, 1.0],
		["planter_box_01", Vector3(8.0, CURB_H, -FRONT + 0.35), 0.0, 1.0],
		["water_manhole_cover", Vector3(-4.0, 0.0, 1.5), 0.0, 1.0],
		["water_manhole_cover", Vector3(36.0, 0.0, -2.0), 0.0, 1.0],
		["wine_barrel_01", Vector3(-45.0, CURB_H, -FRONT + 0.5), 0.0, 1.0],
		["potted_plant_02", Vector3(-6.4, CURB_H, -FRONT + 0.4), 0.0, 0.9],
		["standing_chalkboard_01", Vector3(-2.2, CURB_H, -FRONT + 1.2), 0.4, 1.0],
	]
	for pr in props:
		world.call("place_model", pr[0], Transform3D(Basis(Vector3.UP, pr[2]).scaled(Vector3.ONE * pr[3]), pr[1]), 1.0)
	# fire escapes on a few tall facades (north side)
	for fx in [-60.0, -26.0, 26.0]:
		world.call("place_model", "modular_fire_escape", Transform3D(Basis(Vector3.UP, 0.0), Vector3(fx, H0 + 3.65, -FRONT + 0.75)), 1.0)
	Landmarks.dress_lucella(self)
	# sidewalk lanes for pedestrians (centre of each sidewalk)
	walk_lanes += [
		[Vector3(X_WEST + 4, CURB_H, -ROAD_HALF - 1.9), Vector3(CROSS_X0 - WALK - 1, CURB_H, -ROAD_HALF - 1.9)],
		[Vector3(X_WEST + 4, CURB_H, ROAD_HALF + 1.9), Vector3(CROSS_X0 - WALK - 1, CURB_H, ROAD_HALF + 1.9)],
	]
	park_spots = [
		[Vector3(-14.0, 0.0, -ROAD_HALF + 1.25), PI * 0.5],
		[Vector3(14.5, 0.0, -ROAD_HALF + 1.25), PI * 0.5],
		[Vector3(24.0, 0.0, ROAD_HALF - 1.25), -PI * 0.5],
		[Vector3(-36.0, 0.0, ROAD_HALF - 1.25), -PI * 0.5],
	]
