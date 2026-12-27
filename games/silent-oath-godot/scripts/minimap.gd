class_name Minimap
extends Control
## Bottom-left radar: streets from CityLayout, the player arrow (map turns with the camera), the current
## objective (amber dot, clamped to the rim when far) and mission start letters.

var world: Node
const SCALE := 0.75          # pixels per metre
const ROAD := Color(0.55, 0.52, 0.46, 0.9)
const BG := Color(0.05, 0.06, 0.07, 0.6)

func _process(_dt: float) -> void:
	queue_redraw()

func _w2m(p: Vector3, c: Vector3, yaw: float) -> Vector2:
	var d := Vector2(p.x - c.x, p.z - c.z).rotated(yaw)
	return size * 0.5 + d * SCALE

func _draw() -> void:
	if world == null or world.player == null:
		return
	var pl: Node3D = world.player.vehicle if world.player.vehicle else world.player
	var c: Vector3 = pl.global_position
	var cf: Vector3 = -(world.player.cam as Camera3D).global_basis.z
	var yaw: float = -PI * 0.5 - Vector2(cf.x, cf.z).angle()
	draw_rect(Rect2(Vector2.ZERO, size), BG)
	for e in CityLayout.EDGES:
		var a: Vector3 = CityLayout.NODES[e[0]]
		var b: Vector3 = CityLayout.NODES[e[1]]
		var ext := (b - a).normalized() * 8.0
		draw_line(_w2m(a - ext, c, yaw), _w2m(b + ext, c, yaw), ROAD, float(e[2]) * 2.0 * SCALE)
	# Via Lucella runs on west of Sant'Anna, Garment Mile / Pier Row stubs, the quay
	draw_line(_w2m(Vector3(-200, 0, 0), c, yaw), _w2m(Vector3(63, 0, 0), c, yaw), ROAD, 10.0 * SCALE)
	draw_line(_w2m(Vector3(CityLayout.STUB_X, 0, -80), c, yaw), _w2m(Vector3(63, 0, -80), c, yaw), ROAD, 12.0 * SCALE)
	draw_line(_w2m(Vector3(CityLayout.STUB_X, 0, 80), c, yaw), _w2m(Vector3(63, 0, 80), c, yaw), ROAD, 12.0 * SCALE)
	var wq := Color(0.12, 0.22, 0.3, 0.8)
	var q0 := _w2m(Vector3(-200, 0, CityLayout.QUAY_Z), c, yaw)
	var q1 := _w2m(Vector3(260, 0, CityLayout.QUAY_Z), c, yaw)
	draw_line(q0, q1, wq, 3.0)
	var r := minf(size.x, size.y) * 0.5 - 8.0
	var ctr := size * 0.5
	if world.missions:
		for m in world.missions.markers():
			var mp := _w2m(m[0], c, yaw)
			if mp.distance_to(ctr) > r:
				mp = ctr + (mp - ctr).normalized() * r
			draw_circle(mp, 9.0, Color(0.1, 0.1, 0.1, 0.9))
			draw_string(get_theme_default_font(), mp + Vector2(-5, 6), String(m[1]), HORIZONTAL_ALIGNMENT_CENTER, 10, 15, Color(0.95, 0.75, 0.35))
		var t = world.missions.target_pos()
		if t != null:
			var tp := _w2m(t, c, yaw)
			if tp.distance_to(ctr) > r:
				tp = ctr + (tp - ctr).normalized() * r
			draw_circle(tp, 6.0, Color(0.95, 0.76, 0.3))
		for n in world.npcs:
			if is_instance_valid(n) and (n as StoryNPC).hostile and (n as StoryNPC).alive() and (n as StoryNPC).visible:
				var np := _w2m((n as Node3D).global_position, c, yaw)
				if np.distance_to(ctr) <= r:
					draw_circle(np, 3.5, Color(0.85, 0.2, 0.15))
	# player arrow (always points up: the map turns with the camera)
	var fy: float = pl.global_rotation.y if world.player.vehicle else world.player.facing()
	var dir := Vector2(sin(fy), cos(fy)).rotated(yaw)
	var pts := PackedVector2Array([ctr + dir * 9.0, ctr + dir.rotated(2.5) * 6.0, ctr + dir.rotated(-2.5) * 6.0])
	draw_colored_polygon(pts, Color.WHITE)
	draw_rect(Rect2(Vector2.ZERO, size), Color(1, 1, 1, 0.25), false, 1.0)
