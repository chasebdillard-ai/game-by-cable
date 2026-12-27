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
	# place on a free spot of a random lane, away from the player
	for tries in 30:
		var li := rng.randi() % net.lanes.size()
		var s := rng.randf_range(4.0, maxf(5.0, float(net.lanes[li]["len"]) - 4.0))
		var p := net.lane_point(li, s)
		if _free(p, 9.0) and (world.player == null or p.distance_to(world.player.global_position) > 20.0):
			tc.place(li, s)
			break
	cars.append(tc)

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
