shader_type spatial;
// Harbour water (original): two scrolling normal layers, fresnel tint, rain rings driven by World.
render_mode cull_disabled, specular_schlick_ggx;

uniform sampler2D normal_a : hint_normal, repeat_enable, filter_linear_mipmap;
uniform sampler2D normal_b : hint_normal, repeat_enable, filter_linear_mipmap;
uniform vec3 deep : source_color = vec3(0.025, 0.055, 0.06);
uniform vec3 shallow : source_color = vec3(0.07, 0.11, 0.1);
uniform float rain = 0.0;
uniform float chop = 1.0;

varying vec3 wpos;
void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	vec2 uv = wpos.xz;
	float t = TIME;
	vec3 na = texture(normal_a, uv * 0.045 + vec2(t * 0.011, t * 0.006)).xyz * 2.0 - 1.0;
	vec3 nb = texture(normal_b, uv * 0.13 - vec2(t * 0.017, -t * 0.009)).xyz * 2.0 - 1.0;
	vec3 n = normalize(vec3(na.xy * 0.6 + nb.xy * 0.4 * chop, 1.0));
	NORMAL_MAP = n * 0.5 + 0.5;
	NORMAL_MAP_DEPTH = 1.0 + rain;
	float fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	ALBEDO = mix(shallow, deep, 0.6 + 0.4 * fres);
	ROUGHNESS = 0.06 + rain * 0.1;
	METALLIC = 0.0;
	SPECULAR = 0.6;
}
