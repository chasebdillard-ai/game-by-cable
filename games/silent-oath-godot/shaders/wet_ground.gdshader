// Wet street surface: scanned PBR set mapped in world XZ, darkened and glossed by `wetness`,
// with noise-masked standing puddles that pool in the scan's crevices (ARM.r = AO).
// Puddles go mirror-smooth and flat so screen-space reflections pick up lamps, signs and sky.
shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D arm_tex : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D puddle_noise : hint_default_black, filter_linear_mipmap, repeat_enable;
uniform float uv_scale = 0.5;
uniform vec3 tint : source_color = vec3(1.0);
uniform float wetness : hint_range(0.0, 1.0) = 0.7;
uniform float puddle_amount : hint_range(0.0, 1.0) = 0.45;
uniform float normal_strength = 1.0;
uniform float rain = 0.0;

varying vec3 wpos;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 uv = wpos.xz * uv_scale;
	vec3 alb = texture(albedo_tex, uv).rgb * tint;
	vec3 arm = texture(arm_tex, uv).rgb;
	vec3 nm = texture(normal_tex, uv).rgb;
	float n = texture(puddle_noise, wpos.xz * 0.035).r;
	float n2 = texture(puddle_noise, wpos.xz * 0.21 + 0.37).r;
	float cav = 1.0 - arm.r;
	// V1: in rain the puddles spread and join (night-rain look: long streaks of lamp and neon light)
	float pa = 1.0 - clamp(puddle_amount + rain * 0.28, 0.0, 0.95);
	float p = smoothstep(pa, pa + 0.06, n * 0.85 + n2 * 0.15 + cav * 0.35 * wetness) * wetness;
	// thin film of water in crevices even outside puddles
	float film = clamp(cav * 1.6, 0.0, 1.0) * wetness;
	float wet = clamp(wetness * 0.75 + film * 0.25, 0.0, 1.0);
	alb *= mix(1.0, 0.58, wet);
	alb = mix(alb, alb * 0.42, p);
	float rough = arm.g;
	rough = mix(rough, rough * 0.38, wet);
	rough = mix(rough, 0.025, max(p, film * 0.5));
	rough = mix(rough, min(rough, 0.06), rain * wetness * 0.6);
	// rain ripples: small animated rings flatten/perturb the puddle normal
	vec3 flat_n = vec3(0.5, 0.5, 1.0);
	if (rain > 0.01) {
		vec2 cell = floor(wpos.xz * 3.0);
		vec2 f = fract(wpos.xz * 3.0) - 0.5;
		float t = fract(TIME * 0.9 + hash(cell));
		float d = length(f);
		float ring = sin((d - t * 0.5) * 40.0) * smoothstep(0.5, 0.0, d) * (1.0 - t) * rain;
		flat_n.xy += normalize(f + 0.0001) * ring * 0.25;
	}
	ALBEDO = alb;
	ROUGHNESS = rough;
	METALLIC = 0.0;
	SPECULAR = mix(0.5, 0.6, p);
	AO = arm.r;
	AO_LIGHT_AFFECT = 0.5;
	NORMAL_MAP = mix(nm, flat_n, clamp(p * 1.2, 0.0, 1.0));
	NORMAL_MAP_DEPTH = normal_strength;
}
