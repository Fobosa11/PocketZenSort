extends Node

var themes: Array = []
var levels: Array = []
var music: Array = []
var sfx: Dictionary = {}
var ready_ok := false


func _ready() -> void:
	var themes_text := FileAccess.get_file_as_string("res://data/themes.json")
	var themes_json = JSON.parse_string(themes_text)
	if themes_json is Dictionary:
		themes = themes_json.get("themes", [])
	var levels_text := FileAccess.get_file_as_string("res://data/levels.json")
	var levels_json = JSON.parse_string(levels_text)
	if levels_json is Dictionary:
		levels = levels_json.get("levels", [])
	for i in 30:
		var p := "res://audio/music_%02d.wav" % i
		if ResourceLoader.exists(p):
			music.append(load(p))
		else:
			music.append(null)
	for n in ["select", "place", "click", "invalid", "merge", "deal", "unlock", "win"]:
		var p := "res://audio/sfx_%s.wav" % n
		if ResourceLoader.exists(p):
			sfx[n] = load(p)
	ready_ok = themes.size() == 30 and levels.size() == 1500
	print("Pocket Zen data: themes=%d levels=%d music=%d ok=%s" % [themes.size(), levels.size(), music.size(), str(ready_ok)])


func level(table_index: int, level_number: int) -> Dictionary:
	var idx := table_index * 50 + (level_number - 1)
	if idx < 0 or idx >= levels.size():
		return {}
	return levels[idx].duplicate(true)


func theme(table_index: int) -> Dictionary:
	if table_index < 0 or table_index >= themes.size():
		return themes[0] if not themes.is_empty() else {}
	return themes[table_index]
