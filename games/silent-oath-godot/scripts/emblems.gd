class_name Emblems
extends RefCounted
## Period-style map emblems (enamel badges, as on a 1950s city map): a cream disc with a dark ring and
## a coloured glyph drawn with primitives, so they stay crisp at any size on the map and minimap.
## Kinds and colours are in Gps.KINDS.

const CREAM := Color(0.95, 0.91, 0.8)
const INK := Color(0.13, 0.11, 0.09)

static func draw(ci: CanvasItem, kind: String, c: Vector2, r: float, label := "", font: Font = null) -> void:
	var col: Color = (Gps.KINDS.get(kind, ["", INK]) as Array)[1]
	if kind == "giver":
		# amber enamel disc with the giver's initials in black
		ci.draw_circle(c, r + 1.5, INK)
		ci.draw_circle(c, r, col)
		ci.draw_arc(c, r - 2.0, 0, TAU, 24, Color(INK, 0.6), 1.0, true)
		if font:
			var fs := int(r * (1.05 if label.length() <= 1 else 0.85))
			var w := font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
			ci.draw_string(font, c + Vector2(-w * 0.5, fs * 0.36), label, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, INK)
		return
	if kind == "objective":
		# red diamond with a cream star point in the middle
		var d := PackedVector2Array([c + Vector2(0, -r - 2), c + Vector2(r + 2, 0), c + Vector2(0, r + 2), c + Vector2(-r - 2, 0)])
		ci.draw_colored_polygon(d, INK)
		var d2 := PackedVector2Array([c + Vector2(0, -r), c + Vector2(r, 0), c + Vector2(0, r), c + Vector2(-r, 0)])
		ci.draw_colored_polygon(d2, col)
		_star(ci, c, r * 0.45, CREAM)
		return
	if kind == "waypoint":
		# pennant on a staff
		ci.draw_line(c + Vector2(-r * 0.35, r), c + Vector2(-r * 0.35, -r * 1.1), INK, 2.0)
		var f := PackedVector2Array([c + Vector2(-r * 0.35, -r * 1.1), c + Vector2(r * 0.95, -r * 0.65), c + Vector2(-r * 0.35, -r * 0.2)])
		ci.draw_colored_polygon(f, col)
		ci.draw_polyline(PackedVector2Array([f[0], f[1], f[2]]), INK, 1.0, true)
		ci.draw_circle(c + Vector2(-r * 0.35, r), 2.2, INK)
		return
	ci.draw_circle(c, r + 1.5, INK)
	ci.draw_circle(c, r, CREAM)
	ci.draw_arc(c, r - 1.8, 0, TAU, 24, col, 1.2, true)
	var s := r * 0.55
	var lw := maxf(1.4, r * 0.16)
	match kind:
		"hideout":   # roll-up garage door
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s, -s * 0.3), c + Vector2(0, -s), c + Vector2(s, -s * 0.3), c + Vector2(s, s), c + Vector2(-s, s)]), col)
			for k in 3:
				var y := -s * 0.1 + k * s * 0.35
				ci.draw_line(c + Vector2(-s * 0.7, y), c + Vector2(s * 0.7, y), CREAM, 1.0)
		"home":      # pitched-roof house
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s, 0), c + Vector2(0, -s), c + Vector2(s, 0)]), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.7, 0), Vector2(s * 1.4, s)), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.18, s * 0.35), Vector2(s * 0.36, s * 0.65)), CREAM)
		"trattoria": # fork and knife
			ci.draw_line(c + Vector2(-s * 0.45, -s), c + Vector2(-s * 0.45, s), col, lw)
			for k in 3:
				ci.draw_line(c + Vector2(-s * 0.75 + k * s * 0.3, -s), c + Vector2(-s * 0.75 + k * s * 0.3, -s * 0.35), col, 1.0)
			ci.draw_line(c + Vector2(-s * 0.75, -s * 0.35), c + Vector2(-s * 0.15, -s * 0.35), col, 1.0)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(s * 0.35, -s), c + Vector2(s * 0.7, -s * 0.2), c + Vector2(s * 0.45, -s * 0.1), c + Vector2(s * 0.45, s), c + Vector2(s * 0.3, s)]), col)
		"gym":       # boxing glove
			ci.draw_circle(c + Vector2(0, -s * 0.2), s * 0.7, col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.5, s * 0.35), Vector2(s, s * 0.6)), col)
			ci.draw_circle(c + Vector2(-s * 0.62, -s * 0.05), s * 0.3, col)
			ci.draw_line(c + Vector2(-s * 0.5, s * 0.45), c + Vector2(s * 0.5, s * 0.45), CREAM, 1.0)
		"club":      # cocktail glass
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s, -s * 0.8), c + Vector2(s, -s * 0.8), c + Vector2(0, s * 0.15)]), col)
			ci.draw_line(c + Vector2(0, s * 0.15), c + Vector2(0, s * 0.85), col, lw * 0.8)
			ci.draw_line(c + Vector2(-s * 0.5, s * 0.9), c + Vector2(s * 0.5, s * 0.9), col, lw * 0.8)
			ci.draw_circle(c + Vector2(s * 0.45, -s * 0.95), s * 0.18, Color(0.75, 0.15, 0.15))
		"diner":     # coffee cup with steam
			ci.draw_rect(Rect2(c + Vector2(-s * 0.7, -s * 0.15), Vector2(s * 1.1, s * 0.9)), col)
			ci.draw_arc(c + Vector2(s * 0.5, s * 0.25), s * 0.3, -PI * 0.5, PI * 0.5, 8, col, lw * 0.7)
			ci.draw_line(c + Vector2(-s * 0.9, s * 0.85), c + Vector2(s * 0.6, s * 0.85), col, lw * 0.7)
			for k in 2:
				var x := -s * 0.35 + k * s * 0.45
				ci.draw_polyline(PackedVector2Array([c + Vector2(x, -s * 0.3), c + Vector2(x + s * 0.12, -s * 0.6), c + Vector2(x, -s * 0.95)]), col, 1.0, true)
		"gas":       # fuel pump with a globe on top
			ci.draw_rect(Rect2(c + Vector2(-s * 0.55, -s * 0.35), Vector2(s * 0.85, s * 1.3)), col)
			ci.draw_circle(c + Vector2(-s * 0.12, -s * 0.65), s * 0.32, col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.4, -s * 0.15), Vector2(s * 0.55, s * 0.35)), CREAM)
			ci.draw_polyline(PackedVector2Array([c + Vector2(s * 0.3, -s * 0.1), c + Vector2(s * 0.75, s * 0.1), c + Vector2(s * 0.75, s * 0.7)]), col, 1.4, true)
		"church":    # latin cross on a step
			ci.draw_line(c + Vector2(0, -s), c + Vector2(0, s * 0.75), col, lw * 1.3)
			ci.draw_line(c + Vector2(-s * 0.55, -s * 0.4), c + Vector2(s * 0.55, -s * 0.4), col, lw * 1.3)
			ci.draw_line(c + Vector2(-s * 0.6, s * 0.9), c + Vector2(s * 0.6, s * 0.9), col, lw)
		"police":    # six-point badge
			_star(ci, c, s * 1.05, col, 6)
			ci.draw_circle(c, s * 0.32, CREAM)
		"shop":      # shopping bag with handle
			ci.draw_rect(Rect2(c + Vector2(-s * 0.7, -s * 0.3), Vector2(s * 1.4, s * 1.2)), col)
			ci.draw_arc(c + Vector2(0, -s * 0.3), s * 0.42, PI, TAU, 10, col, lw * 0.7)
		"landmark":  # tower / obelisk
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.35, s), c + Vector2(-s * 0.22, -s * 0.6), c + Vector2(0, -s * 1.05), c + Vector2(s * 0.22, -s * 0.6), c + Vector2(s * 0.35, s)]), col)
			ci.draw_line(c + Vector2(-s * 0.7, s), c + Vector2(s * 0.7, s), col, lw)
		"theater":   # marquee with bulbs + a little screen
			ci.draw_rect(Rect2(c + Vector2(-s * 0.95, -s * 0.75), Vector2(s * 1.9, s * 1.05)), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.7, -s * 0.52), Vector2(s * 1.4, s * 0.6)), CREAM)
			for k in 5:
				ci.draw_circle(c + Vector2(-s * 0.8 + k * s * 0.4, s * 0.55), s * 0.13, col)
		"market":    # stall with a striped awning
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s, -s * 0.2), c + Vector2(-s * 0.7, -s * 0.85), c + Vector2(s * 0.7, -s * 0.85), c + Vector2(s, -s * 0.2)]), col)
			for k in 3:
				ci.draw_line(c + Vector2(-s * 0.45 + k * s * 0.45, -s * 0.85), c + Vector2(-s * 0.55 + k * s * 0.55, -s * 0.2), CREAM, 1.0)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.8, s * 0.1), Vector2(s * 1.6, s * 0.35)), col)
			ci.draw_line(c + Vector2(-s * 0.75, -s * 0.2), c + Vector2(-s * 0.75, s * 0.95), col, lw * 0.7)
			ci.draw_line(c + Vector2(s * 0.75, -s * 0.2), c + Vector2(s * 0.75, s * 0.95), col, lw * 0.7)
		"stadium":   # oval bowl with the field
			ci.draw_arc(c, s * 0.95, 0, TAU, 20, col, lw * 1.2, true)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.45, -s * 0.3), Vector2(s * 0.9, s * 0.6)), col)
		"beach":     # parasol over a wave
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s, -s * 0.2), c + Vector2(0, -s), c + Vector2(s, -s * 0.2)]), col)
			ci.draw_line(c + Vector2(0, -s * 0.2), c + Vector2(0, s * 0.6), col, lw * 0.7)
			ci.draw_polyline(PackedVector2Array([c + Vector2(-s, s * 0.8), c + Vector2(-s * 0.5, s * 0.6), c + Vector2(0, s * 0.8), c + Vector2(s * 0.5, s * 0.6), c + Vector2(s, s * 0.8)]), col, lw * 0.7, true)
		"motel":     # bed under a star
			ci.draw_rect(Rect2(c + Vector2(-s * 0.9, s * 0.05), Vector2(s * 1.8, s * 0.45)), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.9, -s * 0.35), Vector2(s * 0.3, s * 1.2)), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.5, -s * 0.2), Vector2(s * 0.5, s * 0.25)), col)
			_star(ci, c + Vector2(s * 0.45, -s * 0.55), s * 0.38, col, 4)
		"overlook":  # mountain with a sun
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s, s * 0.8), c + Vector2(-s * 0.2, -s * 0.6), c + Vector2(s * 0.2, 0), c + Vector2(s * 0.45, -s * 0.3), c + Vector2(s, s * 0.8)]), col)
			ci.draw_circle(c + Vector2(s * 0.5, -s * 0.8), s * 0.22, col)
		"rail":      # rails and sleepers
			ci.draw_line(c + Vector2(-s * 0.35, -s), c + Vector2(-s * 0.35, s), col, lw * 0.8)
			ci.draw_line(c + Vector2(s * 0.35, -s), c + Vector2(s * 0.35, s), col, lw * 0.8)
			for k in 4:
				var y := -s * 0.75 + k * s * 0.5
				ci.draw_line(c + Vector2(-s * 0.7, y), c + Vector2(s * 0.7, y), col, lw * 0.6)
		_:
			ci.draw_circle(c, s * 0.5, col)

static func _star(ci: CanvasItem, c: Vector2, r: float, col: Color, n := 5) -> void:
	var pts := PackedVector2Array()
	for i in n * 2:
		var a := -PI * 0.5 + i * PI / n
		var rr := r if i % 2 == 0 else r * 0.45
		pts.append(c + Vector2(cos(a), sin(a)) * rr)
	ci.draw_colored_polygon(pts, col)
