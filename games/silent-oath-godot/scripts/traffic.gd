class_name Traffic
extends Node3D
## Period traffic on the street graph. Traffic cars are kinematic (cheap on phones): they follow their
## lane, turn through intersections on smooth curves, stop at red lights and behind other cars, brake
## and honk for the player and pedestrians. When the player carjacks one, or rams it hard, it is swapped
## for a full physics Car on the spot.

const MODELS := ["1950s-sedan", "two-tone-hardtop", "1950s-pickup-truck", "1950s-station-wagon", "classic-car", "delivery-truck", "tailfin-convertible", "luxury-coupe", "1950s-sedan", "lead-sled", "1950s-roadster", "forties-convertible", "trolleybus", "cinquina", "scooter", "motocarro"]

var world: Node
var net: RoadNet
var cars: Array = []
var rng := RandomNumberGenerator.new()
var count := 10

func setup(p_world: Node, p_net: RoadNet, n: int) -> void:
	world = p_world
	net = p_net
	count = n
	rng.seed = 54
	for i in count:
		_spawn(i)

func _spawn(i: int) -> void:
	var tc := TrafficCar.new()
	tc.traffic = self
	tc.model_name = MODELS[i % MODELS.size()]
	tc.paint = Car.PAINTS[rng.randi() % Car.PAINTS.size()]
	add_child(tc)
	# place on a free spot of a lane near the player (the city is big: traffic lives in a bubble around Renzo)
	var spot := pick_spot(20.0, 200.0)
	if spot.is_empty():
		spot = pick_spot(20.0, 100000.0)
	if not spot.is_empty():
		tc.place(spot[0], spot[1])
	cars.append(tc)

var _tlanes: Array = []
## A free point on a traffic lane between `dmin` and `dmax` metres from the player: [lane, s] or [].
func pick_spot(dmin: float, dmax: float) -> Array:
	if _tlanes.is_empty():
		_tlanes = net.traffic_lanes()
	var pp: Vector3 = world.player.global_position if world.player else Vector3.ZERO
	for tries in 60:
		var li: int = _tlanes[rng.randi() % _tlanes.size()]
		var s := rng.randf_range(4.0, maxf(5.0, float(net.lanes[li]["len"]) - 4.0))
		var p := net.lane_point(li, s)
		var d := p.distance_to(pp)
		if d >= dmin and d <= dmax and _free(p, 9.0):
			return [li, s]
	return []

## Keep the traffic around the player: cars that drift far away reappear on a street nearer to Renzo,
## out of his sight line (behind him or around a corner), so every district has traffic when he is there.
var _bubble_t := 0.0
const BUBBLE := 260.0
func _process(dt: float) -> void:
	_bubble_t -= dt
	if _bubble_t > 0.0 or world.player == null:
		return
	_bubble_t = 0.7
	var pp: Vector3 = world.player.vehicle.global_position if world.player.vehicle else world.player.global_position
	var cam: Camera3D = get_viewport().get_camera_3d()
	var moved := 0
	for c in cars:
		var tc := c as TrafficCar
		if tc.global_position.distance_to(pp) < BUBBLE:
			continue
		for tries in 4:
			var spot := pick_spot(90.0, 210.0)
			if spot.is_empty():
				break
			var p := net.lane_point(spot[0], spot[1])
			if cam and cam.is_position_in_frustum(p + Vector3(0, 1, 0)) and p.distance_to(pp) < 160.0:
				continue
			tc.place(spot[0], spot[1])
			moved += 1
			break
		if moved >= 2:
			break

func _free(p: Vector3, r: float) -> bool:
	for c in cars:
		if (c as Node3D).global_position.distance_to(p) < r:
			return false
	return true

## Hand a traffic car over to physics (carjack / crash). Returns the new Car.
func convert(tc: TrafficCar) -> Car:
	var c := Car.new()
	c.model_name = tc.model_name
	c.paint = tc.paint
	c.repaint = true
	var xf := tc.global_transform
	cars.erase(tc)
	tc.queue_free()
	world.add_child(c)
	c.global_transform = xf.translated(Vector3(0, 0.05, 0))
	c.linear_velocity = tc.heading() * tc.speed
	world.cars.append(c)
	# keep the street busy: a replacement appears somewhere out of sight
	get_tree().create_timer(8.0).timeout.connect(func(): _spawn(rng.randi()))
	return c

## Obstacles a traffic car must yield to: other traffic, any physics car, the player on foot, pedestrians.
func blocking(tc: TrafficCar, look: float) -> float:
	var p := tc.global_position
	var f := tc.heading()
	var best := [INF]      # array: lambdas capture locals by value
	var check := func(q: Vector3, half_w: float) -> void:
		var d := q - p
		d.y = 0
		var ahead := d.dot(f)
		if ahead <= 0.5 or ahead > look:
			return
		var lat := absf(d.dot(Vector3(-f.z, 0, f.x)))
		if lat < half_w:
			best[0] = minf(best[0], ahead)
	for c in cars:
		if c != tc:
			check.call((c as Node3D).global_position, 2.0)
	for c in world.cars:
		check.call((c as Node3D).global_position, 1.4)
	for c in world.police_cars():
		check.call((c as Node3D).global_position, 1.4)
	if world.player and world.player.vehicle == null:
		check.call(world.player.global_position, 1.8)
	for pd in world.peds:
		if is_instance_valid(pd):
			check.call((pd as Node3D).global_position, 1.6)
	return best[0]

func nearest(p: Vector3, r: float) -> TrafficCar:
	var best: TrafficCar = null
	var bd := r
	for c in cars:
		var d := (c as Node3D).global_position.distance_to(p)
		if d < bd:
			bd = d
			best = c
	return best
