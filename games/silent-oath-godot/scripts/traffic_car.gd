class_name TrafficCar
extends AnimatableBody3D
## One kinematic traffic car (see traffic.gd). Follows a lane, then a cubic curve through the
## intersection onto the next lane. Speeds in m/s; 1954 city traffic cruises around 35-45 km/h.

var traffic: Traffic
var model_name := "1950s-sedan"
var paint := Color.WHITE
var lane := -1
var s := 0.0
var speed := 0.0
var cruise := 11.0
var turning := false
var _curve: Array = []         # [p0, p1, p2, p3]
var _ct := 0.0
var _clen := 1.0
var _next := -1
var _wheels: Array = []
var _honk_cd := 0.0
var _audio: AudioStreamPlayer3D
var _brake_lights: Array = []
var _stall := 0.0

func _ready() -> void:
	sync_to_physics = false
	var inst: Node3D = load("res://assets/cars/%s.glb" % model_name).instantiate()
	add_child(inst)
	var wh := Car.dress_model(inst, paint, model_name)
	for k in wh:
		_wheels.append(wh[k])
	if model_name == "trolleybus":
		_trolley_poles()
	var cs := CollisionShape3D.new()
	var bx := BoxShape3D.new()
	var bb: Array = Car.meta(model_name).get("bounds", [[-0.98, 0, -2.65], [0.98, 1.5, 2.65]])
	bx.size = Vector3(float(bb[1][0]) * 2.0, 1.0, float(bb[1][2]) * 2.0)
	cs.shape = bx
	cs.position = Vector3(0, 0.85, 0.03)
	add_child(cs)
	cruise = traffic.rng.randf_range(9.5, 12.5)
	for sx in [-0.68, 0.68]:
		var tl := OmniLight3D.new()
		tl.position = Vector3(sx * 0.9, 0.8, -2.78)
		tl.light_color = Color(1.0, 0.12, 0.06)
		tl.omni_range = 2.0
		tl.light_energy = 0.0
		add_child(tl)
		_brake_lights.append(tl)

## Trolley poles up to the (implied) overhead wires: two sprung booms on the roof.
func _trolley_poles() -> void:
	var m := Mats.plain(Color(0.08, 0.08, 0.08), 0.5, 0.6, "pole")
	for sx in [-0.28, 0.28]:
		var p := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.025
		cm.bottom_radius = 0.035
		cm.height = 5.4
		p.mesh = cm
		p.material_override = m
		p.position = Vector3(sx, 3.55 + 1.15, -1.0 - 2.2)
		p.rotation.x = deg_to_rad(-65)
		add_child(p)

func place(li: int, ss: float) -> void:
	lane = li
	s = ss
	speed = cruise * 0.6
	_apply(traffic.net.lane_point(lane, s), traffic.net.lanes[lane]["dir"])

func heading() -> Vector3:
	return global_transform.basis.z

func _apply(p: Vector3, dir: Vector3) -> void:
	var yaw := atan2(dir.x, dir.z)
	var b := Basis(Vector3.UP, yaw)
	if absf(dir.y) > 0.01:
		# hill streets (city expansion): pitch with the grade
		var f := dir.normalized()
		var x := Vector3.UP.cross(f).normalized()
		b = Basis(x, f.cross(x), f)
	global_transform = Transform3D(b, Vector3(p.x, p.y + 0.02, p.z))

func _bez(t: float) -> Vector3:
	var u := 1.0 - t
	return _curve[0] * u * u * u + _curve[1] * 3.0 * u * u * t + _curve[2] * 3.0 * u * t * t + _curve[3] * t * t * t

func _start_turn() -> void:
	var net := traffic.net
	_next = net.pick_next(lane, traffic.rng)
	var l0: Dictionary = net.lanes[lane]
	var l1: Dictionary = net.lanes[_next]
	var p0: Vector3 = l0["b"]
	var p3: Vector3 = l1["a"]
	var L := p0.distance_to(p3)
	_curve = [p0, p0 + (l0["dir"] as Vector3) * L * 0.45, p3 - (l1["dir"] as Vector3) * L * 0.45, p3]
	_clen = 0.0
	var prev := p0
	for k in range(1, 9):
		var q := _bez(k / 8.0)
		_clen += prev.distance_to(q)
		prev = q
	_ct = 0.0
	turning = true

func _physics_process(dt: float) -> void:
	if lane < 0:
		return
	var net := traffic.net
	var l: Dictionary = net.lanes[lane]
	var want := cruise
	# signals: stop at the line on red (and on yellow if we can still stop)
	if not turning:
		var to_line: float = float(l["len"]) - s
		var sig := net.signal_for(lane)
		if sig == "red" or (sig == "yellow" and to_line > speed * 0.9):
			want = minf(want, maxf(0.0, (to_line - 1.0) * 0.9))
		elif to_line < 12.0:
			want = minf(want, 7.5)     # slow for the corner
	else:
		want = minf(want, 7.0)
	# yield to whatever is in front
	var gap := traffic.blocking(self, 8.0 + speed * 1.6)
	if gap < INF:
		want = minf(want, maxf(0.0, (gap - 6.0) * 0.8))
		if gap < 9.0 and _honk_cd <= 0.0 and traffic.world.player and traffic.world.player.global_position.distance_to(global_position) < 12.0:
			_honk()
	_honk_cd -= dt
	# a car blocked by something that never moves (an abandoned car) gives up and reappears elsewhere
	if speed < 0.2 and gap < INF and not turning and net.signal_for(lane) == "green":
		_stall += dt
		if _stall > 10.0 and traffic.world.player and traffic.world.player.global_position.distance_to(global_position) > 35.0:
			_stall = 0.0
			var spot: Array = traffic.pick_spot(40.0, 220.0)
			if not spot.is_empty():
				place(spot[0], spot[1])
			return
	else:
		_stall = 0.0
	var acc := 2.6 if want > speed else 6.5
	speed = move_toward(speed, want, acc * dt)
	for b in _brake_lights:
		(b as OmniLight3D).light_energy = 0.9 if want < speed - 0.5 or speed < 0.3 else 0.15
	var step := speed * dt
	if not turning:
		s += step
		if s >= float(l["len"]):
			_start_turn()
		else:
			_apply(net.lane_point(lane, s), l["dir"])
	if turning:
		_ct += step / maxf(_clen, 0.1)
		if _ct >= 1.0:
			turning = false
			lane = _next
			s = 0.0
			_apply(net.lane_point(lane, 0.0), net.lanes[lane]["dir"])
		else:
			var p := _bez(_ct)
			var q := _bez(minf(1.0, _ct + 0.04))
			var d := q - p
			if d.length() > 0.001:
				_apply(p, d.normalized())
	for w in _wheels:
		(w as Node3D).rotate_object_local(Vector3.RIGHT, speed * dt / 0.36)

func _honk() -> void:
	_honk_cd = 4.0
	if _audio == null:
		_audio = AudioStreamPlayer3D.new()
		var gen := AudioStreamGenerator.new()
		gen.mix_rate = 22050
		gen.buffer_length = 0.6
		_audio.stream = gen
		_audio.unit_size = 10.0
		add_child(_audio)
	_audio.play()
	var pb: AudioStreamGeneratorPlayback = _audio.get_stream_playback()
	var n := mini(pb.get_frames_available(), int(22050 * 0.45))
	var ph1 := 0.0
	var ph2 := 0.0
	for i in n:
		ph1 = fmod(ph1 + 330.0 / 22050.0, 1.0)
		ph2 = fmod(ph2 + 415.0 / 22050.0, 1.0)
		var env := minf(1.0, i / 400.0) * minf(1.0, (n - i) / 800.0)
		var v := ((1.0 if ph1 < 0.5 else -1.0) + (1.0 if ph2 < 0.5 else -1.0)) * 0.12 * env
		pb.push_frame(Vector2(v, v))
