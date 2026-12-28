shader_type spatial;
// Period car body: deep glossy clear-coated paint, mirror chrome, optional repaint / two-tone.
// The Mint car bodies carry one baked (generated) texture whose painted panels are speckled and patchy.
// Paint texels are found by their colour being close to the model's primary colour (src_col) or its
// cream secondary (sec_col); the test runs on a slightly blurred read (mip bias) so dust speckle and
// single stray texels classify with their panel. Painted texels are then re-drawn as one clean colour
// with only the soft baked shading kept, under a glossy clear coat; chrome is bright, grey and metallic
// in the MR map and becomes a near-mirror.
render_mode cull_back;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D mr_tex : hint_default_white, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic;
uniform vec3 src_col = vec3(0.5);
uniform vec3 sec_col = vec3(0.92, 0.9, 0.84);
uniform vec4 body_col = vec4(0.0);   // a = 1: repaint the primary colour
uniform vec4 roof_col = vec4(0.0);   // a = 1: second tone above belt_y (model space)
uniform float belt_y = 1.05;
uniform float tol = 0.34;
uniform float dirt = 0.0;
uniform float blur_bias = 1.6;       // mip bias of the classification read (1.6 ~ 3x3 texels)

varying float vy;

void vertex() {
	vy = VERTEX.y;
}

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float satur(vec3 c) {
	float mx = max(c.r, max(c.g, c.b));
	return (mx - min(c.r, min(c.g, c.b))) / max(mx, 0.01);
}
// 1 = this colour belongs to the panel painted `ref`
float match(vec3 c, vec3 ref, float t) {
	float l = max(lum(c), 0.01);
	float lr = max(lum(ref), 0.02);
	float chroma = length(c / l - ref / lr) * 0.5;
	// greys (black/grey/silver factory paint) have no hue to compare: lean on brightness instead
	float grey = 1.0 - smoothstep(0.08, 0.18, satur(ref));
	chroma = mix(chroma, abs(satur(c) - satur(ref)) * 2.0, grey);
	float d = chroma + abs(log(l / lr)) * mix(0.1, 0.45, grey);
	return 1.0 - smoothstep(t * 0.55, t, d);
}

void fragment() {
	vec3 c = texture(albedo_tex, UV).rgb;
	vec3 cb = texture(albedo_tex, UV, blur_bias).rgb;     // soft read: no speckle
	vec3 mr = texture(mr_tex, UV).rgb;
	float l = lum(c);
	float ls = max(lum(src_col), 0.02);
	float lsec = max(lum(sec_col), 0.02);
	float chrome = smoothstep(0.55, 0.75, l) * (1.0 - smoothstep(0.08, 0.16, satur(c))) * smoothstep(0.3, 0.7, mr.b);
	float prim = max(match(cb, src_col, tol), match(c, src_col, tol * 0.8));
	float sec = match(cb, sec_col, tol * 0.8) * (1.0 - prim) * (1.0 - chrome);
	prim *= (1.0 - chrome);
	float paint = clamp(prim + sec, 0.0, 1.0);
	// target colours
	vec4 tgt = (roof_col.a > 0.5 && vy > belt_y) ? roof_col : body_col;
	vec3 prim_out = tgt.a > 0.5 ? tgt.rgb : src_col;
	vec3 sec_out = (roof_col.a > 0.5 && vy > belt_y) ? roof_col.rgb : sec_col;
	// keep only the soft baked shading (panel AO, creases), not the texture's blotches
	float shade_p = clamp(lum(cb) / ls, 0.72, 1.12);
	float shade_s = clamp(lum(cb) / lsec, 0.72, 1.06);
	vec3 col = c;
	col = mix(col, prim_out * shade_p, prim);
	col = mix(col, sec_out * shade_s, sec);
	col = mix(col, col * vec3(0.78, 0.74, 0.68), dirt);
	ALBEDO = col;
	float rough = mr.g;
	rough = mix(rough, 0.2, paint);
	rough = mix(rough, 0.06, chrome);
	ROUGHNESS = rough + dirt * 0.25;
	METALLIC = mix(max(mr.b * (1.0 - paint), chrome), 0.0, paint * (1.0 - chrome));
	NORMAL_MAP = texture(normal_tex, UV).rgb;
	NORMAL_MAP_DEPTH = mix(1.0, 0.35, paint);           // smooth panels: the baked normal map is lumpy
	CLEARCOAT = paint * (1.0 - dirt);
	CLEARCOAT_ROUGHNESS = 0.03;
	SPECULAR = mix(0.5, 0.65, paint);
}
