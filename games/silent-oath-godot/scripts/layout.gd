class_name CityLayout
extends RefCounted
## Porto Vero 1954 — the street plan of the Godot build (G2).
## +X east, +Z south, Y up. Road surface y = 0, sidewalks y = 0.15.
##
##            Garment Mile (z = -80) ─────────────────────────┐
##                │ Via Sant'Anna (x = 63)                     │ Via del Porto (x = 150)
##   Via Lucella (z = 0) ─────────── Little Calabria ──────────┤
##                │                                            │
##            Pier Row (z = 80) ──────────── quay, Pier 9, Pier 8, harbour water (z > 100)

const CURB_H := 0.15
const WALK := 3.5
# Via del Porto (east avenue)
const AVE_X0 := 145.0
const AVE_X1 := 155.0
const AVE_X := 150.0
# Garment Mile (north) and Pier Row (south): wider roads (half 6 m)
const WIDE_HALF := 6.0
const N_Z := -80.0
const S_Z := 80.0
const N_Z1 := 74.0          # |z| where Sant'Anna's sidewalks meet the cross streets
const S_Z0 := 74.0
const STUB_X := 22.0        # west end of Garment Mile / Pier Row (closed by a building)
const QUAY_Z := 100.0       # quay edge; harbour water beyond
const WATER_Y := -1.6

## Road graph for traffic. Nodes are intersection centres; edges are two-way streets.
## Each edge: [node a, node b, half width, street name(, flags)]. The original core is NODES0/EDGES0;
## NODES/EDGES add the city expansion (CityPlan, 2026-12-27): its flags say whether traffic uses an edge.
const NODES0 := {
	"N1": Vector3(63, 0, -80), "N2": Vector3(150, 0, -80),
	"C1": Vector3(63, 0, 0), "C2": Vector3(150, 0, 0),
	"S1": Vector3(63, 0, 80), "S2": Vector3(150, 0, 80),
}
const EDGES0 := [
	["N1", "C1", 5.0, "Via Sant'Anna"], ["C1", "S1", 5.0, "Via Sant'Anna"],
	["N2", "C2", 5.0, "Via del Porto"], ["C2", "S2", 5.0, "Via del Porto"],
	["C1", "C2", 5.0, "Via Lucella"],
	["N1", "N2", 6.0, "Garment Mile"], ["S1", "S2", 6.0, "Pier Row"],
]
## Intersections with traffic lights (phase 0 = traffic along Z has green, phase 1 = along X)
const LIGHTS0 := ["C1", "C2", "N1", "S1"]

static var NODES: Dictionary = _all_nodes()
static var EDGES: Array = _all_edges()
static var LIGHTS: Array = _all_lights()

static func _all_nodes() -> Dictionary:
	var out := NODES0.duplicate()
	var plan := CityPlan.get_plan()
	for k in plan.nodes:
		out[k] = plan.nodes[k]
	return out

static func _all_edges() -> Array:
	var out: Array = EDGES0.duplicate()
	for e in CityPlan.get_plan().edges:
		out.append(e)
	return out

static func _all_lights() -> Array:
	var out: Array = LIGHTS0.duplicate()
	out.append_array(CityPlan.get_plan().lights)
	return out

## Edge flags (expansion edges carry a Dictionary; the original core is all through traffic).
static func edge_traffic(e: Array) -> bool:
	return e.size() < 5 or bool((e[4] as Dictionary).get("traffic", true))

## Named areas for the HUD location line: [x0, z0, x1, z1, district, street]
const AREAS := [
	[-122, -10, 160, 10, "Little Calabria", "Via Lucella"],
	[54, -74, 72, 74, "Little Calabria", "Via Sant'Anna"],
	[138, -90, 162, 90, "Porto Vero", "Via del Porto"],
	[0, -110, 175, -70, "Garment Mile", "Garment Mile"],
	[0, 70, 175, 100, "Pier Row", "Pier Row"],
	[0, 100, 175, 200, "Pier Row", "the docks"],
]

static func area_at(p: Vector3) -> Array:
	var core := p.x >= -122.0 and p.x <= 176.0 and p.z >= -110.0 and p.z <= 200.0
	if core:
		for a in AREAS:
			if p.x >= a[0] and p.x <= a[2] and p.z >= a[1] and p.z <= a[3]:
				return [a[4], a[5]]
		if absf(p.z) < 70.0 and p.x < 145.0:
			return ["Little Calabria", "Via Lucella"]
	var plan := CityPlan.get_plan()
	var d := plan.district_at(p.x, p.z)
	var dn: String = d.get("name", "Porto Vero")
	# nearest named street of the expansion within 14 m
	var best := ""
	var bd := 14.0
	var q := Vector2(p.x, p.z)
	for e in plan.edges:
		var a: Vector3 = plan.npos(e[0])
		var b: Vector3 = plan.npos(e[1])
		var a2 := Vector2(a.x, a.z)
		var ab := Vector2(b.x, b.z) - a2
		var t := clampf((q - a2).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
		var dd := (a2 + ab * t).distance_to(q) - float(e[2])
		if dd < bd:
			bd = dd
			best = e[3]
	if core and best == "":
		return ["Porto Vero", ""]
	return [dn, best]
