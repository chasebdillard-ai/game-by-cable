shader_type spatial;
// Oath Keeper Pack: whitewall tyres for the Brancati Black Sedan. The Mint wheel meshes share the body texture;
// texels that are dark rubber, on a sidewall (local normal along the axle, X) and between r_in and r_out from the
// axle are painted white. Chrome hubcaps stay chrome (same detection as car_paint.gdshader).
render_mode cull_back;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D mr_tex : hint_default_white, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic;
uniform float r_in = 0.205;
uniform float r_out = 0.292;
uniform vec3 white = vec3(0.9, 0.89, 0.85);

varying vec3 lp;
varying vec3 ln;

void vertex() {
	lp = VERTEX;
	ln = NORMAL;
}

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void fragment() {
	vec3 c = texture(albedo_tex, UV).rgb;
	vec3 mr = texture(mr_tex, UV).rgb;
	float l = lum(c);
	float mx = max(c.r, max(c.g, c.b));
	float sat = (mx - min(c.r, min(c.g, c.b))) / max(mx, 0.01);
	float r = length(lp.yz);
	float side = smoothstep(0.45, 0.7, abs(normalize(ln).x));
	float rubber = 1.0 - smoothstep(0.12, 0.22, l);
	float ww = side * rubber * smoothstep(r_in - 0.006, r_in, r) * (1.0 - smoothstep(r_out, r_out + 0.006, r));
	float chrome = smoothstep(0.55, 0.75, l) * (1.0 - smoothstep(0.08, 0.16, sat)) * smoothstep(0.3, 0.7, mr.b);
	ALBEDO = mix(c, white, ww);
	ROUGHNESS = mix(mix(mr.g, 0.07, chrome), 0.5, ww);
	METALLIC = max(mr.b, chrome) * (1.0 - ww);
	NORMAL_MAP = texture(normal_tex, UV).rgb;
	SPECULAR = 0.5;
}
