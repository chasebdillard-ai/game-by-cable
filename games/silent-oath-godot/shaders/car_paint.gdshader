shader_type spatial;
// Period car body: deep glossy clear-coated paint, mirror chrome, optional repaint / two-tone.
// The Mint car bodies carry one baked texture; paint texels are found by their colour being close to
// the model's primary colour (src_col), chrome by being bright, grey and metallic in the MR map.
render_mode cull_back;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D mr_tex : hint_default_white, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic;
uniform vec3 src_col = vec3(0.5);
uniform vec4 body_col = vec4(0.0);   // a = 1: repaint the primary colour
uniform vec4 roof_col = vec4(0.0);   // a = 1: second tone above belt_y (model space)
uniform float belt_y = 1.05;
uniform float tol = 0.22;
uniform float dirt = 0.0;

varying float vy;

void vertex() {
	vy = VERTEX.y;
}

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void fragment() {
	vec3 c = texture(albedo_tex, UV).rgb;
	vec3 mr = texture(mr_tex, UV).rgb;
	float l = lum(c);
	float ls = max(lum(src_col), 0.02);
	// chroma distance to the primary colour
	vec3 cn = c / max(l, 0.02);
	vec3 sn = src_col / ls;
	float d = length(cn - sn) * 0.5 + abs(log(max(l, 0.01) / ls)) * 0.12;
	float mx = max(c.r, max(c.g, c.b));
	float sat = (mx - min(c.r, min(c.g, c.b))) / max(mx, 0.01);
	float paint = (1.0 - smoothstep(tol * 0.55, tol, d)) * step(0.12, sat);
	float chrome = smoothstep(0.55, 0.75, l) * (1.0 - smoothstep(0.08, 0.16, sat)) * smoothstep(0.3, 0.7, mr.b);
	vec3 col = c;
	vec4 tgt = (roof_col.a > 0.5 && vy > belt_y) ? roof_col : body_col;
	if (tgt.a > 0.5) {
		vec3 rec = tgt.rgb * clamp(l / ls, 0.35, 1.6);
		col = mix(c, rec, paint);
	}
	col = mix(col, col * vec3(0.78, 0.74, 0.68), dirt);
	ALBEDO = col;
	float rough = mr.g;
	rough = mix(rough, min(rough, 0.16), paint);
	rough = mix(rough, 0.07, chrome);
	ROUGHNESS = rough + dirt * 0.25;
	METALLIC = max(mr.b * (1.0 - paint), chrome);
	NORMAL_MAP = texture(normal_tex, UV).rgb;
	CLEARCOAT = paint * (1.0 - dirt);
	CLEARCOAT_ROUGHNESS = 0.04;
	SPECULAR = 0.5;
}
