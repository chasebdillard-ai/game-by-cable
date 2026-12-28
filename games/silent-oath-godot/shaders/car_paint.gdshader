shader_type spatial;
// Period car body: deep glossy clear-coated paint, mirror chrome, brighter reflective glass, optional
// repaint / two-tone. The Mint car bodies carry one generated texture whose panels are speckled, patchy and
// split into many small UV islands; which texels are paint / chrome / glass is NOT guessed here any more but
// read from a mask baked per model by tools/car_masks.py (classified on the car in 3D, so islands that meet
// across a UV seam agree; R paint, G chrome, B glass, A soft baked shade / 1.25). Paint is redrawn as one
// clean colour (body below belt_y, roof_col above it when set) with only that soft shade.
render_mode cull_back;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D mr_tex : hint_default_white, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D mask_tex : hint_default_black, filter_linear_mipmap;
uniform vec3 src_col = vec3(0.5);
uniform vec4 body_col = vec4(0.0);   // a = 1: repaint the primary colour
uniform vec4 roof_col = vec4(0.0);   // a = 1: second tone above belt_y (model space)
uniform float belt_y = 1.05;
uniform vec2 roof_z = vec2(-99.0, 99.0);  // the roof tone only between these z (keeps it off the bonnet)
uniform float dirt = 0.0;

varying float vy;
varying float vz;

void vertex() {
	vy = VERTEX.y;
	vz = VERTEX.z;
}

void fragment() {
	vec3 c = texture(albedo_tex, UV).rgb;
	vec3 mr = texture(mr_tex, UV).rgb;
	// mask mip capped at 1: at distance the full mip chain averaged small paint islands with their UV
	// neighbours (chrome / tyre / interior islands), R fell to ~0.5 and the bake's cream/white showed through
	// as specks along seams (red sedan rear quarter, tailfin rear)
	vec2 mt = UV * vec2(textureSize(mask_tex, 0));
	float mlod = 0.5 * log2(max(max(dot(dFdx(mt), dFdx(mt)), dot(dFdy(mt), dFdy(mt))), 1e-8));
	vec4 mk = textureLod(mask_tex, UV, clamp(mlod, 0.0, 1.0));
	float paint = smoothstep(0.25, 0.75, mk.r);
	float chrome = smoothstep(0.3, 0.7, mk.g) * (1.0 - paint);
	float glass = smoothstep(0.3, 0.7, mk.b) * (1.0 - paint) * (1.0 - chrome);
	float shade = clamp(mk.a * 1.25, 0.7, 1.12);
	// two-tone line: a soft 1.5 cm blend instead of a texel-ragged edge
	float roof = roof_col.a * smoothstep(belt_y - 0.008, belt_y + 0.008, vy)
		* smoothstep(roof_z.x - 0.01, roof_z.x + 0.01, vz) * (1.0 - smoothstep(roof_z.y - 0.01, roof_z.y + 0.01, vz));
	vec3 body = body_col.a > 0.5 ? body_col.rgb : src_col;
	vec3 paint_col = mix(body, roof_col.rgb, roof) * shade;
	vec3 col = mix(c, paint_col, paint);
	// chrome: bright neutral mirror (the bake's chrome texels carry grime and colour casts)
	col = mix(col, vec3(0.86, 0.87, 0.88) * clamp(dot(c, vec3(0.333)) * 1.3, 0.75, 1.05), chrome);
	// glass: lighter smoked tint so the cabin and the sky reflection read, not a black hole
	col = mix(col, c * 0.9 + vec3(0.07, 0.085, 0.095), glass);
	col = mix(col, col * vec3(0.78, 0.74, 0.68), dirt);
	ALBEDO = col;
	float rough = mr.g;
	rough = mix(rough, 0.18, paint);
	rough = mix(rough, 0.05, chrome);
	rough = mix(rough, 0.03, glass);
	ROUGHNESS = rough + dirt * 0.25;
	float metal = mr.b * (1.0 - paint) * (1.0 - glass);
	METALLIC = mix(metal, 1.0, chrome);
	NORMAL_MAP = mix(texture(normal_tex, UV).rgb, vec3(0.5, 0.5, 1.0), max(glass, chrome * 0.6));
	NORMAL_MAP_DEPTH = mix(1.0, 0.3, paint);            // smooth panels: the baked normal map is lumpy
	// clear coat at 0.7: at 1.0 a red car in a shaded street mirrored the blue sky and read navy
	CLEARCOAT = max(paint * 0.7, glass) * (1.0 - dirt);
	CLEARCOAT_ROUGHNESS = 0.03;
	SPECULAR = mix(0.5, 0.9, glass);
}
