extends SceneTree

var failures := 0


func check(cond: bool, text: String) -> void:
	if not cond:
		failures += 1
		print("FAIL: ", text)
	else:
		print("ok: ", text)


func _init() -> void:
	var data = JSON.parse_string(FileAccess.get_file_as_string("res://data/levels.json"))
	check(data is Dictionary and data.get("levels", []).size() == 1500, "1500 levels")
	var levels: Array = data.get("levels", [])
	var bad := 0
	var coins_total := 0
	for lv in levels:
		if lv["slots"].size() != 15:
			bad += 1
			continue
		for s in lv["slots"]:
			coins_total += s["coins"].size()
			if s["coins"].size() > 10:
				bad += 1
	check(bad == 0, "all levels have 15 slots and <=10 coins")
	print("coins total: ", coins_total)

	var Logic := load("res://scripts/game_logic.gd")
	var g = Logic.new()
	var slots := []
	for i in 15:
		slots.append({"locked": false, "u": 0, "coins": []})
	# 9 + 1 = merge
	for i in 9:
		slots[0]["coins"].append({"c": 0, "r": 0, "hidden": false, "frozen": 0})
	slots[1]["coins"].append({"c": 0, "r": 0, "hidden": false, "frozen": 0})
	# frozen stack that needs a thaw
	for i in 2:
		slots[2]["coins"].append({"c": 1, "r": 0, "hidden": false, "frozen": 1})
	# rent slot
	slots[3]["locked"] = true
	slots[3]["u"] = 10
	var sample := {"seed": 1, "goal": 10, "unlockAt": 10, "colorCount": 4, "slots": slots}
	g.start(sample)
	check(g.slots.size() == 15, "logic slots")
	check(g.can_move(1, 0)["ok"], "can move onto matching stack")
	var r = g.apply_move(1, 0)
	check(r["merged"] == true, "10 coins merge")
	check(g.score == 10, "merge gives points")
	check(g.slots[0]["coins"].is_empty(), "merged slot clears")
	check(g.slots[3]["locked"] == false, "rent unlocks at score")
	check(g.slots[2]["coins"][0]["frozen"] == 0, "ice thaws after merge")
	check(g.is_goal(), "goal reached")
	check(g.can_move(14, 13)["ok"] == false, "empty source rejected")
	check(g.deal()["ok"] == true, "deal works")
	check(g.empty_slots().size() >= 1, "deal leaves a buffer")
	var snap = g.snapshot()
	var before = g.score
	g.score = 999
	g.restore(snap)
	check(g.score == before, "undo snapshot restores score")

	# frozen upper coin cannot move
	var g2 = Logic.new()
	var s2 := []
	for i in 15:
		s2.append({"locked": false, "u": 0, "coins": []})
	s2[0]["coins"].append({"c": 0, "r": 0, "hidden": false, "frozen": 1})
	s2[1]["coins"].append({"c": 0, "r": 0, "hidden": false, "frozen": 0})
	g2.start({"seed": 2, "goal": 10, "colorCount": 4, "slots": s2})
	check(g2.can_move(0, 1)["ok"] == false, "frozen top rejected")

	# deal cannot fill the only empty slot
	var g3 = Logic.new()
	var s3 := []
	for i in 15:
		s3.append({"locked": false, "u": 0, "coins": []})
	for i in 14:
		s3[i]["coins"].append({"c": 0, "r": 0, "hidden": false, "frozen": 0})
	g3.start({"seed": 3, "goal": 10, "colorCount": 4, "slots": s3})
	check(g3.deal()["ok"] == false, "deal needs >1 empty")

	print("LOGIC ", "OK" if failures == 0 else "FAILED", " failures=", failures)
	quit(0 if failures == 0 else 1)
