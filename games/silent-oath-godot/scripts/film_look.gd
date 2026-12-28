class_name FilmLook
extends RefCounted
## V1: a 1950s colour-film grade (generated 3D LUT, original) plus a light vignette and film grain.
## The LUT: slight S-curve, lifted blacks, warm highlights, cool-teal shadows, greens pulled toward olive,
## reds kept rich (two-tone paint, awnings, neon). 2026-12-27 polish: saturation 0.96 (was 0.86) and a lower
## black lift (0.02, was 0.035); together with the old 0.94 scene saturation they washed daylight to grey.

static func lut() -> ImageTexture3D:
	var N := 17
	var imgs: Array[Image] = []
	for b in N:
		var img := Image.create(N, N, false, Image.FORMAT_RGB8)
		for g in N:
			for r in N:
				var c := Color(float(r) / (N - 1), float(g) / (N - 1), float(b) / (N - 1))
				img.set_pixel(r, g, grade(c))
		imgs.append(img)
	var t := ImageTexture3D.new()
	t.create(Image.FORMAT_RGB8, N, N, N, false, imgs)
	return t

static func grade(c: Color) -> Color:
	var l := c.r * 0.299 + c.g * 0.587 + c.b * 0.114
	# S-curve on luminance, lifted toe
	var lc := l * l * (3.0 - 2.0 * l)
	lc = lerpf(l, lc, 0.35) * 0.97 + 0.02
	var k := lc / maxf(l, 0.001)
	var o := Color(c.r * k, c.g * k, c.b * k)
	# split tone: teal shadows, warm highlights
	var sh := clampf(1.0 - l * 2.2, 0.0, 1.0)
	var hi := clampf((l - 0.55) * 2.2, 0.0, 1.0)
	o.r += -0.025 * sh + 0.035 * hi
	o.g += 0.008 * sh + 0.018 * hi
	o.b += 0.03 * sh - 0.03 * hi
	# greens toward olive, saturation down a little, reds kept
	var gdom := clampf(o.g - maxf(o.r, o.b), 0.0, 1.0)
	o.g -= gdom * 0.25
	o.r += gdom * 0.08
	var lo := o.r * 0.299 + o.g * 0.587 + o.b * 0.114
	var red := clampf(o.r - maxf(o.g, o.b), 0.0, 1.0)
	var sat := 0.96 + red * 0.3
	o = Color(lerpf(lo, o.r, sat), lerpf(lo, o.g, sat), lerpf(lo, o.b, sat))
	return Color(clampf(o.r, 0, 1), clampf(o.g, 0, 1), clampf(o.b, 0, 1))

## Vignette + grain over the 3D view (under the HUD).
static func overlay(parent: Node) -> CanvasLayer:
	var cl := CanvasLayer.new()
	cl.layer = -1
	cl.name = "FilmOverlay"
	var cr := ColorRect.new()
	cr.set_anchors_preset(Control.PRESET_FULL_RECT)
	cr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sh := Shader.new()
	sh.code = """
shader_type canvas_item;
uniform float vignette = 0.32;
uniform float grain = 0.035;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void fragment() {
	vec2 uv = SCREEN_UV - 0.5;
	uv.x *= SCREEN_PIXEL_SIZE.y / SCREEN_PIXEL_SIZE.x;
	float v = smoothstep(0.35, 0.95, length(uv) * 1.15) * vignette;
	float n = hash(floor(FRAGCOORD.xy) + fract(TIME * 7.13) * 113.0) - 0.5;
	COLOR = vec4(vec3(n > 0.0 ? 1.0 : 0.0), 0.0);
	COLOR.a = clamp(v + abs(n) * grain, 0.0, 1.0);
	COLOR.rgb = mix(vec3(0.0), COLOR.rgb, abs(n) * grain / max(COLOR.a, 0.0001));
}
"""
	var m := ShaderMaterial.new()
	m.shader = sh
	cr.material = m
	cl.add_child(cr)
	parent.add_child(cl)
	return cl

## Generated wallpapers (original): "atomic" mid-century diamonds/starbursts for lit apartments seen
## through windows, "rundown" faded stripes with water stains and torn patches for the hideout.
static var _papers := {}
static func wallpaper(kind: String) -> ImageTexture:
	if _papers.has(kind):
		return _papers[kind]
	var N := 256
	var img := Image.create(N, N, true, Image.FORMAT_RGB8)
	var noise := FastNoiseLite.new()
	noise.frequency = 0.02
	noise.seed = 7
	for y in N:
		for x in N:
			var c: Color
			if kind == "atomic":
				var base := Color(0.88, 0.84, 0.72)
				var u := fposmod(float(x), 64.0) - 32.0
				var v := fposmod(float(y) + (32.0 if int(x / 64) % 2 == 1 else 0.0), 64.0) - 32.0
				var dia := absf(u) + absf(v)
				c = base
				if dia < 12.0 and dia > 9.0:
					c = Color(0.25, 0.5, 0.48)
				var ang := atan2(v, u)
				var r := sqrt(u * u + v * v)
				if r > 18.0 and r < 26.0 and fposmod(ang * 8.0 / TAU, 1.0) < 0.12:
					c = Color(0.72, 0.42, 0.2)
				if r < 2.5:
					c = Color(0.72, 0.42, 0.2)
			else:
				var stripe := 1.0 if fposmod(float(x), 32.0) < 12.0 else 0.0
				c = Color(0.72, 0.66, 0.5).lerp(Color(0.62, 0.55, 0.42), stripe)
				var fx := fposmod(float(x) + 6.0, 32.0) - 16.0
				var fy := fposmod(float(y), 40.0) - 20.0
				if fx * fx + fy * fy < 9.0 and stripe < 0.5:
					c = Color(0.55, 0.3, 0.25)
				var n := noise.get_noise_2d(x, y)
				var stain := clampf((n - 0.15) * 3.0, 0.0, 1.0) * clampf(1.0 - float(y) / N * 0.6, 0.0, 1.0)
				c = c.lerp(Color(0.45, 0.36, 0.22), stain * 0.6)
				var tear := noise.get_noise_2d(x * 2.0 + 500.0, y * 2.0)
				if tear > 0.42:
					c = Color(0.78, 0.76, 0.7)
				if tear > 0.38 and tear <= 0.42:
					c = c.darkened(0.25)
			img.set_pixel(x, y, c)
	img.generate_mipmaps()
	var t := ImageTexture.create_from_image(img)
	_papers[kind] = t
	return t
