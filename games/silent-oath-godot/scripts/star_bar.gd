class_name StarBar
extends Control
## Wanted level: five drawn stars (no font glyphs needed), filled amber for each star, flashing while cooling.

var level := 0
var cooling := false

func _process(_dt: float) -> void:
	queue_redraw()

func _draw() -> void:
	if level <= 0:
		return
	var r := size.y * 0.45
	var a := 1.0
	if cooling:
		a = 0.35 + 0.65 * absf(sin(Time.get_ticks_msec() / 250.0))
	for i in 5:
		var c := Vector2(size.x - r - i * r * 2.3, size.y * 0.5)
		var pts := PackedVector2Array()
		for k in 10:
			var ang := -PI * 0.5 + k * PI / 5.0
			var rr := r if k % 2 == 0 else r * 0.45
			pts.append(c + Vector2(cos(ang), sin(ang)) * rr)
		var filled := (4 - i) < level
		if filled:
			draw_colored_polygon(pts, Color(0.93, 0.72, 0.36, a))
		pts.append(pts[0])
		draw_polyline(pts, Color(0, 0, 0, 0.6 * a) if filled else Color(1, 1, 1, 0.45 * a), 1.5, true)
