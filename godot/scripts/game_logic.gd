class_name GameLogic
extends RefCounted

const CAP := 10
const MAX_RANK := 5
const POINTS := [10, 30, 80, 200, 500, 1200]
const COUNT_COLORS := [
	Color("ff5f7e"), Color("ff8a3d"), Color("ffd23f"), Color("b8e63a"),
	Color("43d17a"), Color("3ddad4"), Color("3db7ff"), Color("6b8cff"),
	Color("b06bff"), Color("ffcf3a")
]

var slots: Array = []
var score := 0
var merges := 0
var moves := 0
var deal_index := 0
var level_seed := 0
var goal := 0
var unlock_at := 0
var level_data: Dictionary = {}


func start(data: Dictionary) -> void:
	level_data = data
	level_seed = int(data.get("seed", 0))
	goal = int(data.get("goal", 10))
	unlock_at = int(data.get("unlockAt", 0))
	score = 0
	merges = 0
	moves = 0
	deal_index = 0
	slots.clear()
	for raw in data.get("slots", []):
		var coins := []
		for c in raw.get("coins", []):
			if c is Array:
				coins.append({
					"c": int(c[0]),
					"r": int(c[1]),
					"hidden": int(c[2]) == 1,
					"frozen": int(c[3])
				})
			elif c is Dictionary:
				coins.append(c.duplicate(true))
		slots.append({
			"locked": bool(raw.get("locked", false)),
			"unlockAt": int(raw.get("u", 0)),
			"coins": coins
		})
	unlock_ready()


func snapshot() -> Dictionary:
	return {
		"slots": slots.duplicate(true),
		"score": score,
		"merges": merges,
		"moves": moves,
		"deal_index": deal_index
	}


func restore(snap: Dictionary) -> void:
	slots = snap["slots"].duplicate(true)
	score = int(snap.get("score", 0))
	merges = int(snap.get("merges", 0))
	moves = int(snap.get("moves", 0))
	deal_index = int(snap.get("deal_index", 0))


func top_run(slot_index: int) -> Dictionary:
	var coins: Array = slots[slot_index]["coins"]
	if coins.is_empty():
		return {"count": 0, "c": -1, "r": -1, "frozen": false}
	var top: Dictionary = coins[coins.size() - 1]
	if int(top.get("frozen", 0)) > 0:
		return {"count": 0, "c": int(top["c"]), "r": int(top["r"]), "frozen": true}
	var n := 1
	for i in range(coins.size() - 2, -1, -1):
		var x: Dictionary = coins[i]
		if int(x["c"]) != int(top["c"]) or int(x["r"]) != int(top["r"]) or int(x.get("frozen", 0)) > 0:
			break
		n += 1
	return {"count": n, "c": int(top["c"]), "r": int(top["r"]), "frozen": false}


func can_move(from_i: int, to_i: int) -> Dictionary:
	if from_i == to_i:
		return {"ok": false, "reason": "same"}
	if from_i < 0 or to_i < 0 or from_i >= slots.size() or to_i >= slots.size():
		return {"ok": false, "reason": "bounds"}
	var a: Dictionary = slots[from_i]
	var b: Dictionary = slots[to_i]
	if a["locked"] or b["locked"]:
		return {"ok": false, "reason": "locked"}
	if a["coins"].is_empty():
		return {"ok": false, "reason": "empty"}
	var run := top_run(from_i)
	if run["frozen"]:
		return {"ok": false, "reason": "frozen"}
	if b["coins"].size() + int(run["count"]) > CAP:
		return {"ok": false, "reason": "overflow"}
	if not b["coins"].is_empty():
		var top: Dictionary = b["coins"][b["coins"].size() - 1]
		if int(top["c"]) != int(run["c"]) or int(top["r"]) != int(run["r"]) or int(top.get("frozen", 0)) > 0:
			return {"ok": false, "reason": "mismatch"}
	return {"ok": true, "run": run}


func apply_move(from_i: int, to_i: int) -> Dictionary:
	var check := can_move(from_i, to_i)
	if not check["ok"]:
		return check
	var a: Dictionary = slots[from_i]
	var b: Dictionary = slots[to_i]
	var run: Dictionary = check["run"]
	var count := int(run["count"])
	var moving: Array = a["coins"].slice(a["coins"].size() - count)
	a["coins"].resize(a["coins"].size() - count)
	for coin in moving:
		b["coins"].append(coin)
	moves += 1
	if b["coins"].size() == CAP and _uniform(b["coins"]):
		var first: Dictionary = b["coins"][0]
		var r := int(first["r"])
		var c := int(first["c"])
		b["coins"].clear()
		var pts := int(POINTS[mini(r, MAX_RANK)])
		score += pts
		merges += 1
		thaw_all()
		var unlocked := unlock_ready()
		_reveal_tops()
		return {
			"ok": true, "merged": true, "points": pts, "color": c, "rank": r,
			"unlocked": unlocked, "from": from_i, "to": to_i
		}
	_reveal_tops()
	return {"ok": true, "merged": false, "from": from_i, "to": to_i}


func _uniform(coins: Array) -> bool:
	if coins.is_empty():
		return false
	for coin in coins:
		if int(coin["c"]) != int(coins[0]["c"]) or int(coin["r"]) != int(coins[0]["r"]):
			return false
	return true


func thaw_all() -> void:
	for slot in slots:
		for coin in slot["coins"]:
			if int(coin.get("frozen", 0)) > 0:
				coin["frozen"] = int(coin["frozen"]) - 1


func unlock_ready() -> Array:
	var out := []
	for i in slots.size():
		var s: Dictionary = slots[i]
		if s["locked"] and score >= int(s.get("unlockAt", 0)):
			s["locked"] = false
			out.append(i)
	return out


func _reveal_tops() -> Array:
	var out := []
	for i in slots.size():
		var coins: Array = slots[i]["coins"]
		if coins.is_empty():
			continue
		var top: Dictionary = coins[coins.size() - 1]
		if top["hidden"]:
			top["hidden"] = false
			out.append(i)
	return out


func reveal_tops() -> Array:
	return _reveal_tops()


func empty_slots() -> Array:
	var out := []
	for i in slots.size():
		var s: Dictionary = slots[i]
		if not s["locked"] and s["coins"].is_empty():
			out.append(i)
	return out


func deal() -> Dictionary:
	var empties := empty_slots()
	if empties.size() <= 1:
		return {"ok": false, "reason": "need-empty"}
	deal_index += 1
	var rng := RandomNumberGenerator.new()
	rng.seed = int(level_seed) * 131 + deal_index * 917 + 5
	empties.shuffle()
	var reserve: int = empties[empties.size() - 1]
	var fill := empties.slice(0, empties.size() - 1)
	var top_colors := []
	for s in slots:
		if not s["coins"].is_empty():
			top_colors.append(int(s["coins"][s["coins"].size() - 1]["c"]))
	var added := 0
	for si in fill:
		var c := rng.randi_range(0, max(0, int(level_data.get("colorCount", 4)) - 1))
		if not top_colors.is_empty() and rng.randf() < 0.6:
			c = int(top_colors[rng.randi_range(0, top_colors.size() - 1)])
		var n := rng.randi_range(3, 5)
		for k in n:
			slots[si]["coins"].append({"c": c, "r": 0, "hidden": false, "frozen": 0})
			added += 1
	return {"ok": true, "added": added, "filled": fill, "reserve": reserve}


func remove_top(slot_index: int) -> Dictionary:
	var s: Dictionary = slots[slot_index]
	if s["locked"] or s["coins"].is_empty():
		return {"ok": false, "removed": 0}
	var run := top_run(slot_index)
	var n := maxi(1, int(run["count"]))
	s["coins"].resize(s["coins"].size() - n)
	return {"ok": true, "removed": n}


func shuffle_stacks() -> void:
	var idx := []
	for i in slots.size():
		if not slots[i]["locked"]:
			idx.append(i)
	var vals := []
	for i in idx:
		vals.append(slots[i])
	vals.shuffle()
	for k in idx.size():
		slots[idx[k]] = vals[k]


func has_moves() -> bool:
	for i in slots.size():
		for j in slots.size():
			if i != j and can_move(i, j)["ok"]:
				return true
	return false


func is_deadlock() -> bool:
	return empty_slots().is_empty() and not has_moves()


func is_goal() -> bool:
	return score >= goal
