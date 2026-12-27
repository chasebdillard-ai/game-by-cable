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
## Each edge: [node a, node b, half width, street name]
const NODES := {
	"N1": Vector3(63, 0, -80), "N2": Vector3(150, 0, -80),
	"C1": Vector3(63, 0, 0), "C2": Vector3(150, 0, 0),
	"S1": Vector3(63, 0, 80), "S2": Vector3(150, 0, 80),
}
const EDGES := [
	["N1", "C1", 5.0, "Via Sant'Anna"], ["C1", "S1", 5.0, "Via Sant'Anna"],
	["N2", "C2", 5.0, "Via del Porto"], ["C2", "S2", 5.0, "Via del Porto"],
	["C1", "C2", 5.0, "Via Lucella"],
	["N1", "N2", 6.0, "Garment Mile"], ["S1", "S2", 6.0, "Pier Row"],
]
## Intersections with traffic lights (phase 0 = traffic along Z has green, phase 1 = along X)
const LIGHTS := ["C1", "C2", "N1", "S1"]

## Named areas for the HUD location line: [x0, z0, x1, z1, district, street]
const AREAS := [
	[-200, -10, 160, 10, "Little Calabria", "Via Lucella"],
	[54, -74, 72, 74, "Little Calabria", "Via Sant'Anna"],
	[138, -90, 162, 90, "Porto Vero", "Via del Porto"],
	[0, -110, 175, -70, "Garment Mile", "Garment Mile"],
	[0, 70, 175, 100, "Pier Row", "Pier Row"],
	[0, 100, 175, 200, "Pier Row", "the docks"],
]

static func area_at(p: Vector3) -> Array:
	for a in AREAS:
		if p.x >= a[0] and p.x <= a[2] and p.z >= a[1] and p.z <= a[3]:
			return [a[4], a[5]]
	if absf(p.z) < 70.0:
		return ["Little Calabria", "Via Lucella"]
	return ["Porto Vero", ""]
