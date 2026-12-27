extends Node
## Oath Keeper Pack (pre-order bonus) and the post-launch add-ons: offline redeem codes + unlocked items.
## Autoload "Extras". Codes are checked against data/redeem_hashes.json (truncated salted SHA-256 of every valid
## code, made by tools/redeem_codes.py from a seed that never ships). An "OATH-" code unlocks all seven in-game
## items; a per-item code (FAVR / SEDN / SUIT / NOIR / ENGR / HIDE / STAK) unlocks one. Unlocks live in
## user://extras.cfg, so they survive New Game. Honest limit: an offline code can be shared (honor system).
## The in-world content (sedan, locker, wardrobe, jukebox, pool table, bar cart, Noir Mode, the bonus mission
## marker, the starting stake) is built by scripts/oath_pack.gd once the World is up.

signal changed

const PATH := "user://extras.cfg"
## id, name, one line for the Extras screen
const ITEMS := [
	["first_favor", "The First Favor", "Bonus mission, December 1953: Renzo's first favor for Gino. Look for the gold star marker at Valli Motors."],
	["sedan", "Brancati Black Sedan", "Gloss-black '54 sedan with gold trim and whitewalls, parked in the Marine Storage hideout."],
	["sunday_best", "Sunday Best outfit", "Charcoal pinstripe suit, silver tie bar, pearl-gray fedora, gold pocket watch. At the hideout apartment wardrobe."],
	["noir", "Noir Mode", "Black-and-white film look with grain. Settings > Noir Mode."],
	["engraved38", "Engraved .38 revolver", "Nickel finish, ivory grips, family crest. In the hideout weapon locker."],
	["hideout", "Hideout extras", "Working jukebox, pool table and bar cart in the hideout apartment."],
	["stake", "Starting stake", "+$5,000 cash, once per save (new saves get it at the start)."],
]
const PACK_NAME := "Oath Keeper Pack"

var unlocked := {}            # item id -> true
var noir_on := true           # the player's Noir Mode switch (only matters once "noir" is unlocked)
var pack: Node                # OathPack, built by the World
var _pools := {}              # item id -> {hash: true}
var _prefix := {}             # "OATH" -> "oath"
var _salt := "silent-oath-code-v1|"
var _test := false            # mtest: unlocks in memory only

func _ready() -> void:
	var c := ConfigFile.new()
	if c.load(PATH) == OK:
		for id in c.get_value("extras", "unlocked", []):
			unlocked[String(id)] = true
		noir_on = bool(c.get_value("extras", "noir_on", noir_on))
	# screenshots of the pack content: --extras all (memory only)
	var a := OS.get_cmdline_user_args()
	var i := a.find("--extras")
	if i >= 0 and i + 1 < a.size() and a[i + 1] == "all":
		unlock_all_for_test()
		noir_on = a.has("--noir")

func _save() -> void:
	if _test:
		return
	var c := ConfigFile.new()
	c.set_value("extras", "unlocked", unlocked.keys())
	c.set_value("extras", "noir_on", noir_on)
	c.save(PATH)

## Builds the in-world content (scripts/oath_pack.gd) for a freshly loaded World.
func attach(world: Node) -> void:
	pack = load("res://scripts/oath_pack.gd").new()
	pack.name = "OathPack"
	world.add_child(pack)
	pack.call("setup", world)

func has(id: String) -> bool:
	return unlocked.has(id)

func item_name(id: String) -> String:
	for it in ITEMS:
		if it[0] == id:
			return it[1]
	return id

func set_noir(on: bool) -> void:
	noir_on = on
	_save()
	changed.emit()

## Headless tests: everything unlocked, nothing written to user://.
func unlock_all_for_test() -> void:
	_test = true
	for it in ITEMS:
		unlocked[it[0]] = true
	changed.emit()

static func normalize(code: String) -> String:
	var out := ""
	for ch in code.to_upper():
		if (ch >= "A" and ch <= "Z") or (ch >= "0" and ch <= "9"):
			out += ch
	return out

func _load_hashes() -> void:
	if not _pools.is_empty():
		return
	var f := FileAccess.open("res://data/redeem_hashes.json", FileAccess.READ)
	if f == null:
		return
	var d = JSON.parse_string(f.get_as_text())
	if not (d is Dictionary):
		return
	_salt = String(d.get("salt", _salt))
	for id in d.get("prefix", {}):
		_prefix[String(d["prefix"][id])] = String(id)
	for id in d.get("pools", {}):
		var s := {}
		for h in d["pools"][id]:
			s[String(h)] = true
		_pools[String(id)] = s

## Checks a code offline. Returns {ok, msg, items}.
func redeem(code: String) -> Dictionary:
	_load_hashes()
	var n := normalize(code)
	if n.length() < 8:
		return {"ok": false, "msg": "That code looks too short. Codes look like OATH-XXXX-XXXX-XXXX.", "items": []}
	var id: String = _prefix.get(n.substr(0, 4), "")
	var h := (_salt + n).sha256_text().substr(0, 16)
	if id == "" or not (_pools.get(id, {}) as Dictionary).has(h):
		return {"ok": false, "msg": "That code isn't valid. Check it against your purchase page and try again.", "items": []}
	var got: Array = []
	if id == "oath":
		for it in ITEMS:
			got.append(it[0])
	else:
		got.append(id)
	var fresh: Array = []
	for g in got:
		if not unlocked.has(g):
			fresh.append(g)
		unlocked[g] = true
	_save()
	changed.emit()
	var label := PACK_NAME if id == "oath" else item_name(id)
	var msg := "%s unlocked. Thank you!" % label if not fresh.is_empty() else "%s was already unlocked on this device." % label
	return {"ok": true, "msg": msg, "items": fresh}
