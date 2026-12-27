extends Node
## Save system: one JSON slot in user://save_0.json (Windows: %APPDATA%/Godot/app_userdata/Silent Oath,
## Android: app-private storage). Auto-saves every 60 s and on quit. Steam Cloud can later sync user://.

const VERSION := 1
const PATH := "user://save_0.json"
const AUTOSAVE_SEC := 60.0

var data := {}
var _t := 0.0
## Set by the World; returns a Dictionary snapshot of live state.
var snapshot_fn: Callable

func _ready() -> void:
	load_slot()

func _process(dt: float) -> void:
	_t += dt
	if _t >= AUTOSAVE_SEC:
		_t = 0.0
		save_slot()

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_APPLICATION_PAUSED:
		save_slot()

func has_save() -> bool:
	return data.has("player")

func load_slot() -> void:
	if not FileAccess.file_exists(PATH):
		data = {}
		return
	var f := FileAccess.open(PATH, FileAccess.READ)
	var parsed = JSON.parse_string(f.get_as_text())
	data = parsed if parsed is Dictionary and int(parsed.get("version", 0)) == VERSION else {}

func save_slot() -> void:
	if snapshot_fn.is_valid():
		var s: Dictionary = snapshot_fn.call()
		for k in s:
			data[k] = s[k]
	data["version"] = VERSION
	data["saved_at"] = Time.get_datetime_string_from_system(true)
	var tmp := PATH + ".tmp"
	var f := FileAccess.open(tmp, FileAccess.WRITE)
	if f == null:
		return
	f.store_string(JSON.stringify(data, " "))
	f.close()
	DirAccess.rename_absolute(tmp, PATH)

func get_flag(k: String, default = null):
	return data.get("flags", {}).get(k, default)

func set_flag(k: String, v) -> void:
	if not data.has("flags"):
		data["flags"] = {}
	data["flags"][k] = v

func vec3_to(v: Vector3) -> Array:
	return [v.x, v.y, v.z]

func to_vec3(a) -> Vector3:
	return Vector3(a[0], a[1], a[2]) if a is Array and a.size() == 3 else Vector3.ZERO
