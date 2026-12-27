class_name Sfx
extends RefCounted
## Procedural one-shot sounds (original, generated at load): gunshots, punches, cash, mission blips.
## Built once as 16-bit AudioStreamWAV buffers and played through pooled 3D players.

static var _cache := {}

static func _wav(samples: PackedFloat32Array, rate := 22050) -> AudioStreamWAV:
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = rate
	w.stereo = false
	var b := PackedByteArray()
	b.resize(samples.size() * 2)
	for i in samples.size():
		b.encode_s16(i * 2, int(clampf(samples[i], -1.0, 1.0) * 32000.0))
	w.data = b
	return w

static func stream(kind: String) -> AudioStreamWAV:
	if _cache.has(kind):
		return _cache[kind]
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(kind)
	var out := PackedFloat32Array()
	match kind:
		"revolver", "shotgun", "tommy":
			var dur: float = {"revolver": 0.45, "shotgun": 0.7, "tommy": 0.22}[kind]
			var n := int(22050 * dur)
			out.resize(n)
			var lp := 0.0
			var body: float = {"revolver": 0.25, "shotgun": 0.12, "tommy": 0.3}[kind]
			for i in n:
				var t := float(i) / 22050.0
				var env := exp(-t * (14.0 if kind != "shotgun" else 8.0))
				var crack := exp(-t * 90.0)
				var nz := rng.randf_range(-1.0, 1.0)
				lp = lerpf(lp, nz, body)
				out[i] = (lp * env * 1.4 + nz * crack * 0.9) * 0.8
		"punch":
			var n := int(22050 * 0.18)
			out.resize(n)
			var lp := 0.0
			for i in n:
				var t := float(i) / 22050.0
				lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.08)
				out[i] = (lp * 2.5 + sin(t * TAU * 85.0) * 0.6) * exp(-t * 30.0)
		"cash":
			var n := int(22050 * 0.5)
			out.resize(n)
			for i in n:
				var t := float(i) / 22050.0
				var f := 1318.5 if t < 0.12 else 1760.0
				out[i] = sin(t * TAU * f) * exp(-fmod(t, 0.12) * 18.0) * 0.4
		"blip":
			var n := int(22050 * 0.35)
			out.resize(n)
			for i in n:
				var t := float(i) / 22050.0
				out[i] = (sin(t * TAU * 660.0) * 0.5 + sin(t * TAU * 990.0) * 0.25) * exp(-t * 8.0) * 0.5
		"click":
			var n := int(22050 * 0.06)
			out.resize(n)
			for i in n:
				out[i] = rng.randf_range(-1.0, 1.0) * exp(-float(i) / 200.0) * 0.6
	var w := _wav(out)
	_cache[kind] = w
	return w

static func play(parent: Node, kind: String, pos: Vector3, db := 0.0) -> void:
	var p := AudioStreamPlayer3D.new()
	p.stream = stream(kind)
	p.volume_db = db
	p.unit_size = 12.0 if kind in ["revolver", "shotgun", "tommy"] else 4.0
	p.max_distance = 220.0
	parent.add_child(p)
	p.global_position = pos
	p.play()
	p.finished.connect(p.queue_free)

static func play_ui(parent: Node, kind: String, db := -4.0) -> void:
	var p := AudioStreamPlayer.new()
	p.stream = stream(kind)
	p.volume_db = db
	parent.add_child(p)
	p.play()
	p.finished.connect(p.queue_free)
