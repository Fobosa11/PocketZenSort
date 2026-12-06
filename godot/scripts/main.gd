extends Node3D

const SAVE_PATH := "user://pocket_zen_save.json"
const VERSION := "3.1 Godot"
const MAX_TABLE := 30
const MAX_LEVEL := 50
const COUNT_COLORS := [
	Color("ff5f7e"), Color("ff8a3d"), Color("ffd23f"), Color("b8e63a"),
	Color("43d17a"), Color("3ddad4"), Color("3db7ff"), Color("6b8cff"),
	Color("b06bff"), Color("ffcf3a")
]

var camera: Camera3D
var world_env: WorldEnvironment
var sun: DirectionalLight3D
var fill_light: OmniLight3D
var board: Board3D
var logic := GameLogic.new()
var theme: Dictionary = {}
var accent := Color("e8b86d")
var current_table := 0
var current_level := 1
var selected_slot := -1
var hover_slot := -1
var lift := 0.0
var mode := "menu"
var finished := false
var hammer_mode := false
var busy := false
var zoom := 1.0
var pan := Vector2.ZERO
var quality := "auto"
var sleep_mode := false
var sound_on := true
var music_on := true
var vibrate_on := true
var history: Array = []
var undo_charge := 3
var shuffle_charge := 1
var hammer_charge := 1
var total_points := 0
var total_merges := 0
var progress := {"tables": [], "current_table": 0, "current_level": 1}

var ui_layer: CanvasLayer
var ui_root: Control
var hud: PanelContainer
var bottom: PanelContainer
var overlay: Control
var screen_panel: PanelContainer
var screen_box: VBoxContainer
var screen_scroll: ScrollContainer
var sleep_tint: ColorRect
var flash_rect: ColorRect
var toast_label: Label
var level_label: Label
var table_label: Label
var score_label: Label
var goal_label: Label
var tags_label: Label
var progress_bar: ProgressBar
var deal_button: Button
var undo_button: Button
var shuffle_button: Button
var hammer_button: Button
var pause_button: Button
var sound_button: Button
var menu_demo := false

var pointers: Dictionary = {}
var pointer: Dictionary = {}
var pinching := false
var pinch_start := 0.0
var pinch_zoom := 1.0
var pinch_mid := Vector2.ZERO
var pinch_pan := Vector2.ZERO
var last_tap_ms := 0
var last_tap_pos := Vector2.ZERO
var mouse_panning := false
var mouse_pan_origin := Vector2.ZERO
var mouse_pan_start := Vector2.ZERO
var safe_top := 0
var safe_bottom := 0
var _clock := 0.0

var music_player: AudioStreamPlayer
var room_player: AudioStreamPlayer
var sfx_players: Array = []
var sfx_3d: Array = []
var sfx_index := 0
var last_music_table := -1


func _ready() -> void:
	Engine.max_fps = 120
	if DisplayServer.get_name() != "headless":
		if OS.has_feature("mobile"):
			DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
		DisplayServer.screen_set_keep_on(true)
	_load_progress()
	_setup_world()
	_setup_audio()
	_build_ui()
	_apply_quality()
	_apply_safe_area()
	_prepare_demo()
	_show_menu()
	var args := OS.get_cmdline_args()
	if args.has("--game"):
		_start_level(0, 1)
	elif args.has("--sleep"):
		_on_sleep_toggle(true)
		_start_level(0, 1)
	elif args.has("--settings"):
		_show_settings()
	elif args.has("--tables"):
		_show_tables()
	elif args.has("--autotest"):
		_run_autotest()
	print("Pocket Zen Sort %s ready cam=%s view=%s zoom=%.2f" % [VERSION, str(camera.position), str(get_viewport().get_visible_rect().size), zoom])


func _run_autotest() -> void:
	_start_level(0, 1)
	await get_tree().process_frame
	var moved := false
	for i in 15:
		for j in 15:
			if i != j and logic.can_move(i, j)["ok"]:
				_attempt_move(i, j)
				moved = true
				break
		if moved:
			break
	await get_tree().process_frame
	_on_deal()
	await get_tree().process_frame
	_on_undo()
	await get_tree().process_frame
	_on_shuffle()
	await get_tree().process_frame
	_on_hammer_mode()
	var hammered := false
	for i in 15:
		if not logic.slots[i]["locked"] and not logic.slots[i]["coins"].is_empty():
			_on_slot(i)
			hammered = true
			break
	await get_tree().process_frame
	_set_zoom(1.15)
	pan = Vector2(0.35, 0.20)
	_update_camera()
	var panned := camera.position
	_reset_view()
	var reset_ok := zoom <= 1.001 and pan.length() < 0.001 and camera.position != panned
	_on_sleep_toggle(true)
	_on_sleep_toggle(false)
	await get_tree().process_frame
	print("AUTOTEST moved=%s hammer=%s score=%d slots=%d level=%d pan_reset=%s" % [str(moved), str(hammered), logic.score, logic.slots.size(), current_level, str(reset_ok)])
	get_tree().quit()


func _setup_world() -> void:
	camera = Camera3D.new()
	camera.fov = 38.0
	camera.near = 0.1
	camera.far = 100.0
	camera.current = true
	add_child(camera)

	world_env = WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("1a1010")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_color = Color("8a6a4a")
	env.ambient_light_energy = 0.82
	env.ambient_light_sky_contribution = 0.72
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.12
	env.glow_enabled = true
	env.glow_intensity = 0.65
	env.glow_bloom = 0.14
	env.glow_hdr_threshold = 0.82
	var studio := Sky.new()
	var pano := PanoramaSkyMaterial.new()
	pano.panorama = _make_studio_texture()
	studio.sky_material = pano
	env.sky = studio
	world_env.environment = env
	add_child(world_env)

	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-58, -28, 0)
	sun.light_color = Color("fff1d8")
	sun.light_energy = 1.35
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 35.0
	add_child(sun)

	fill_light = OmniLight3D.new()
	fill_light.position = Vector3(-3.8, 5.0, 2.0)
	fill_light.omni_range = 12.0
	fill_light.light_energy = 1.1
	fill_light.light_color = Color("ffd2a0")
	add_child(fill_light)

	board = Board3D.new()
	add_child(board)
	board.setup(GameData.theme(0), camera)
	_update_camera()


func _make_studio_texture() -> ImageTexture:
	var w := 512
	var h := 256
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	var spots := [
		Vector3(0.18, 0.24, 1.0), Vector3(0.62, 0.18, 0.8),
		Vector3(0.82, 0.55, 0.55), Vector3(0.38, 0.66, 0.45)
	]
	for y in h:
		var fy := float(y) / float(h - 1)
		for x in w:
			var fx := float(x) / float(w - 1)
			var base := 0.10 + 0.22 * pow(1.0 - fy, 1.4)
			var r := base * 1.10
			var g := base * 0.92
			var b := base * 0.78
			for s in spots:
				var sv: Vector3 = s
				var dx: float = absf(fx - sv.x)
				var dxw: float = minf(dx, 1.0 - dx) * 3.2
				var dy: float = (fy - sv.y) * 2.0
				var d: float = sqrt(dxw * dxw + dy * dy)
				var glow: float = exp(-d * d * 9.0) * sv.z
				r += glow * 1.0
				g += glow * 0.86
				b += glow * 0.66
			img.set_pixel(x, y, Color(clampf(r, 0, 1), clampf(g, 0, 1), clampf(b, 0, 1), 1.0))
	return ImageTexture.create_from_image(img)


func _setup_audio() -> void:
	music_player = AudioStreamPlayer.new()
	music_player.volume_db = -11.0
	add_child(music_player)
	music_player.finished.connect(_on_music_finished)

	room_player = AudioStreamPlayer.new()
	room_player.volume_db = -29.0
	var room = load("res://audio/room.wav")
	if room is AudioStreamWAV:
		room.loop_mode = AudioStreamWAV.LOOP_FORWARD
		room.loop_end = int(room.data.size() / 2)
		room_player.stream = room
		add_child(room_player)
		room_player.play()

	for i in 6:
		var p := AudioStreamPlayer.new()
		p.volume_db = -5.0
		add_child(p)
		sfx_players.append(p)
	for i in 6:
		var p3 := AudioStreamPlayer3D.new()
		p3.volume_db = -4.0
		p3.unit_size = 5.0
		p3.max_distance = 26.0
		p3.max_db = 3.0
		p3.attenuation_model = AudioStreamPlayer3D.ATTENUATION_INVERSE_DISTANCE
		p3.panning_strength = 1.2
		add_child(p3)
		sfx_3d.append(p3)


func _load_progress() -> void:
	progress = {"tables": [], "current_table": 0, "current_level": 1}
	for i in MAX_TABLE:
		progress["tables"].append(0)
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var f := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if f == null:
		return
	var parsed = JSON.parse_string(f.get_as_text())
	if parsed is Dictionary:
		var t = parsed.get("tables", [])
		if t is Array:
			for i in mini(MAX_TABLE, t.size()):
				progress["tables"][i] = clampi(int(t[i]), 0, MAX_LEVEL)
		progress["current_table"] = clampi(int(parsed.get("current_table", 0)), 0, MAX_TABLE - 1)
		progress["current_level"] = clampi(int(parsed.get("current_level", 1)), 1, MAX_LEVEL)
		sound_on = bool(parsed.get("sound", true))
		music_on = bool(parsed.get("music", true))
		vibrate_on = bool(parsed.get("vibrate", true))
		sleep_mode = bool(parsed.get("sleep", false))
		zoom = clampf(float(parsed.get("zoom", 100)) / 100.0, 0.80, 1.30)
		quality = str(parsed.get("quality", "auto"))
		total_points = int(parsed.get("total_points", 0))
		total_merges = int(parsed.get("total_merges", 0))


func _save_progress() -> void:
	var d := {
		"tables": progress["tables"],
		"current_table": current_table,
		"current_level": current_level,
		"sound": sound_on,
		"music": music_on,
		"vibrate": vibrate_on,
		"sleep": sleep_mode,
		"zoom": int(round(zoom * 100.0)),
		"quality": quality,
		"total_points": total_points,
		"total_merges": total_merges,
		"version": VERSION
	}
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(d))


func _apply_quality() -> void:
	var scale := 0.9
	if quality == "high":
		scale = 1.0
	elif quality == "eco":
		scale = 0.68
	get_viewport().scaling_3d_scale = scale


func _update_camera() -> void:
	if camera == null:
		return
	var view := get_viewport().get_visible_rect().size
	var aspect := view.x / maxf(1.0, view.y)
	var tan_v := tan(deg_to_rad(camera.fov * 0.5))
	var base := 8.35 / (2.0 * tan_v * maxf(0.12, aspect))
	var dist := base / clampf(zoom, 0.80, 1.30)
	var elev := deg_to_rad(64.0)
	var focus := Vector3(pan.x, 0.45, pan.y)
	camera.position = focus + Vector3(0, dist * sin(elev), dist * cos(elev))
	camera.look_at(focus)
	var env := world_env.environment
	env.tonemap_exposure = 0.86 if sleep_mode else 1.10
	env.ambient_light_energy = 0.52 if sleep_mode else 0.75
	fill_light.light_energy = 0.78 if sleep_mode else 1.1
	if sleep_tint:
		sleep_tint.visible = sleep_mode


func _pan_limits() -> Vector2:
	var t := clampf((zoom - 1.0) / 0.30, 0.0, 1.0)
	return Vector2(1.25, 1.75) * t


func _clamp_pan(p: Vector2) -> Vector2:
	var lim := _pan_limits()
	return Vector2(clampf(p.x, -lim.x, lim.x), clampf(p.y, -lim.y, lim.y))


func _screen_on_table(pos: Vector2) -> Vector3:
	if camera == null:
		return Vector3.INF
	var origin := camera.project_ray_origin(pos)
	var dir := camera.project_ray_normal(pos)
	if absf(dir.y) < 0.0001:
		return Vector3.INF
	var t := (0.42 - origin.y) / dir.y
	return origin + dir * t


func _apply_safe_area() -> void:
	safe_top = 0
	safe_bottom = 0
	if DisplayServer.get_name() == "headless" or not OS.has_feature("mobile"):
		if hud:
			hud.offset_top = 30
			hud.offset_bottom = 198
		if bottom:
			bottom.offset_bottom = -14
			bottom.offset_top = -344
		return
	var area := DisplayServer.get_display_safe_area()
	var win := get_window().size
	if win.y > 0:
		safe_top = int(float(area.position.y) / float(win.y) * 2400.0)
		safe_bottom = int(float(win.y - area.end.y) / float(win.y) * 2400.0)
	if hud:
		hud.offset_top = safe_top + 30
		hud.offset_bottom = safe_top + 198
	if bottom:
		bottom.offset_bottom = -safe_bottom - 14
		bottom.offset_top = -safe_bottom - 344


# ------------------------------------------------------------------ UI helpers

func _mk_label(text: String, size: int, color: Color, align := HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.horizontal_alignment = align
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l


func _style(bg: Color, border := Color(1, 1, 1, 0.0), radius := 20, margin := 16) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(1 if border.a > 0.0 else 0)
	s.set_corner_radius_all(radius)
	s.content_margin_left = margin
	s.content_margin_right = margin
	s.content_margin_top = margin
	s.content_margin_bottom = margin
	s.anti_aliasing = true
	return s


func _style_button(btn: Button, primary := false, compact := false) -> void:
	var bg := accent.darkened(0.20) if primary else accent.darkened(0.72)
	var border := accent.lightened(0.12) if primary else accent.darkened(0.05)
	var radius := 24 if primary else 16
	var margin := 18 if not compact else 10
	btn.add_theme_stylebox_override("normal", _style(bg, border, radius, margin))
	btn.add_theme_stylebox_override("hover", _style(bg.lightened(0.16), accent.lightened(0.2), radius, margin))
	btn.add_theme_stylebox_override("pressed", _style(bg.darkened(0.16), accent, radius, margin))
	btn.add_theme_stylebox_override("disabled", _style(Color(0.09, 0.075, 0.06, 0.78), Color(1, 1, 1, 0.06), radius, margin))
	btn.add_theme_color_override("font_color", Color("fff8e8") if not primary else Color("1b1108"))
	btn.add_theme_color_override("font_hover_color", Color("fffdf4"))
	btn.add_theme_color_override("font_pressed_color", Color("fffdf4"))
	btn.add_theme_color_override("font_disabled_color", Color(0.55, 0.5, 0.45))
	btn.add_theme_font_size_override("font_size", 26 if not compact else 20)


func _mk_button(text: String, primary := false, compact := false, height := 62) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(0, height)
	_style_button(b, primary, compact)
	return b


func _panel_style(color: Color, border := Color(1, 1, 1, 0.08), radius := 28, margin := 22) -> StyleBoxFlat:
	return _style(color, border, radius, margin)


func _build_ui() -> void:
	ui_layer = CanvasLayer.new()
	add_child(ui_layer)
	ui_root = Control.new()
	ui_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui_layer.add_child(ui_root)

	sleep_tint = ColorRect.new()
	sleep_tint.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	sleep_tint.color = Color(0.22, 0.12, 0.05, 0.26)
	sleep_tint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	sleep_tint.visible = sleep_mode
	ui_root.add_child(sleep_tint)

	flash_rect = ColorRect.new()
	flash_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	flash_rect.color = Color(1, 1, 1, 0)
	flash_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui_root.add_child(flash_rect)

	hud = PanelContainer.new()
	hud.set_anchors_preset(Control.PRESET_TOP_WIDE)
	hud.offset_left = 8
	hud.offset_right = -8
	hud.offset_top = 34
	hud.offset_bottom = 200
	hud.add_theme_stylebox_override("panel", _panel_style(accent.darkened(0.78), accent, 20, 14))
	hud.visible = false
	ui_root.add_child(hud)
	var hcol := VBoxContainer.new()
	hcol.add_theme_constant_override("separation", 4)
	hud.add_child(hcol)
	var hrow := HBoxContainer.new()
	hrow.add_theme_constant_override("separation", 8)
	hcol.add_child(hrow)

	pause_button = _mk_button("Ⅱ", false, false, 52)
	pause_button.custom_minimum_size.x = 52
	pause_button.pressed.connect(_toggle_pause)
	hrow.add_child(pause_button)

	var lvbox := VBoxContainer.new()
	lvbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lvbox.add_theme_constant_override("separation", 0)
	hrow.add_child(lvbox)
	level_label = _mk_label("СТОЛ 01 · 01", 25, Color("fff2d8"))
	table_label = _mk_label("", 14, Color(0.86, 0.76, 0.62))
	tags_label = _mk_label("", 12, Color(0.92, 0.83, 0.69))
	lvbox.add_child(level_label)
	lvbox.add_child(table_label)
	lvbox.add_child(tags_label)

	var prow := HBoxContainer.new()
	prow.add_theme_constant_override("separation", 10)
	hcol.add_child(prow)
	goal_label = _mk_label("ЦЕЛЬ", 14, Color(0.88, 0.79, 0.65))
	goal_label.custom_minimum_size.x = 110
	prow.add_child(goal_label)
	progress_bar = ProgressBar.new()
	progress_bar.custom_minimum_size = Vector2(0, 18)
	progress_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	progress_bar.show_percentage = false
	progress_bar.max_value = 10
	progress_bar.value = 0
	progress_bar.add_theme_stylebox_override("background", _style(Color(0, 0, 0, 0.30), Color(1, 1, 1, 0.05), 9, 0))
	progress_bar.add_theme_stylebox_override("fill", _style(accent, Color(0, 0, 0, 0), 9, 0))
	prow.add_child(progress_bar)
	score_label = _mk_label("0", 22, Color("fff2d8"), HORIZONTAL_ALIGNMENT_RIGHT)
	score_label.custom_minimum_size.x = 64
	prow.add_child(score_label)

	bottom = PanelContainer.new()
	bottom.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bottom.offset_left = 8
	bottom.offset_right = -8
	bottom.offset_bottom = -14
	bottom.offset_top = -344
	bottom.add_theme_stylebox_override("panel", _panel_style(accent.darkened(0.78), accent, 28, 16))
	bottom.visible = false
	ui_root.add_child(bottom)
	var bcol := VBoxContainer.new()
	bcol.add_theme_constant_override("separation", 9)
	bottom.add_child(bcol)
	var caption := _mk_label("10 МОНЕТ  →  3 БОЛЬШЕ", 16, Color(0.78, 0.68, 0.55), HORIZONTAL_ALIGNMENT_CENTER)
	bcol.add_child(caption)

	deal_button = _mk_button("РАЗДАТЬ", true, false, 82)
	deal_button.add_theme_font_size_override("font_size", 38)
	deal_button.pressed.connect(_on_deal)
	bcol.add_child(deal_button)

	var dock := HBoxContainer.new()
	dock.add_theme_constant_override("separation", 8)
	bcol.add_child(dock)
	undo_button = _mk_button("↶ ОТМЕНА", false, true, 62)
	undo_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	undo_button.pressed.connect(_on_undo)
	dock.add_child(undo_button)
	shuffle_button = _mk_button("ТАСОВКА", false, true, 62)
	shuffle_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	shuffle_button.pressed.connect(_on_shuffle)
	dock.add_child(shuffle_button)
	hammer_button = _mk_button("⚒ МОЛОТ", false, true, 62)
	hammer_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hammer_button.pressed.connect(_on_hammer_mode)
	dock.add_child(hammer_button)

	overlay = Control.new()
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.visible = false
	ui_root.add_child(overlay)
	var dim := ColorRect.new()
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.02, 0.013, 0.01, 0.42)
	overlay.add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(center)
	screen_panel = PanelContainer.new()
	screen_panel.custom_minimum_size = Vector2(930, 0)
	screen_panel.add_theme_stylebox_override("panel", _panel_style(accent.darkened(0.80), accent, 32, 28))
	center.add_child(screen_panel)
	screen_box = VBoxContainer.new()
	screen_box.add_theme_constant_override("separation", 13)
	screen_panel.add_child(screen_box)

	screen_scroll = ScrollContainer.new()
	screen_scroll.custom_minimum_size = Vector2(860, 0)
	screen_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	screen_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	screen_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL

	toast_label = _mk_label("", 24, Color("fff3d6"), HORIZONTAL_ALIGNMENT_CENTER)
	toast_label.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	toast_label.offset_left = -420
	toast_label.offset_right = 420
	toast_label.offset_bottom = -360
	toast_label.offset_top = -410
	toast_label.add_theme_constant_override("outline_size", 7)
	toast_label.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	toast_label.modulate.a = 0.0
	ui_root.add_child(toast_label)
	_set_sleep_visuals()


func _flash(color: Color, strength := 0.11) -> void:
	if flash_rect == null:
		return
	flash_rect.color = Color(color.r, color.g, color.b, 0.0)
	var tw := create_tween()
	tw.tween_property(flash_rect, "color:a", strength, 0.045)
	tw.tween_property(flash_rect, "color:a", 0.0, 0.28)


func _set_sleep_visuals() -> void:
	if sleep_tint:
		sleep_tint.visible = sleep_mode
	if music_player:
		music_player.pitch_scale = 0.72 if sleep_mode else 1.0
		music_player.volume_db = -16.0 if sleep_mode else -11.0
	if room_player:
		room_player.volume_db = (-80.0 if not sound_on else (-35.0 if sleep_mode else -29.0))
	if world_env:
		_update_camera()


func _apply_safe_area2() -> void:
	_apply_safe_area()


func _show_overlay(name: String) -> void:
	mode = name
	overlay.visible = true
	hud.visible = false
	bottom.visible = false
	screen_panel.visible = true
	_clear_screen()
	screen_box.custom_minimum_size = Vector2(860, 0)


func _clear_screen() -> void:
	for c in screen_box.get_children():
		screen_box.remove_child(c)
		c.queue_free()


func _add_title(text: String, subtitle := "") -> void:
	var t := _mk_label(text, 54, Color("fff2d8"), HORIZONTAL_ALIGNMENT_CENTER)
	screen_box.add_child(t)
	if subtitle != "":
		var s := _mk_label(subtitle, 20, Color(0.82, 0.72, 0.58), HORIZONTAL_ALIGNMENT_CENTER)
		screen_box.add_child(s)


func _add_back_button(callback: Callable) -> void:
	var b := _mk_button("НАЗАД", false, false, 62)
	b.pressed.connect(callback)
	screen_box.add_child(b)


# ------------------------------------------------------------------ screens

func _show_menu() -> void:
	_show_overlay("menu")
	menu_demo = true
	screen_box.custom_minimum_size = Vector2(860, 0)
	_add_title("POCKET ZEN SORT", "МОНЕТЫ · ТИШИНА · РИТМ")
	var best := _best_level(progress["current_table"])
	var sub := "Стол %02d · уровень %02d" % [progress["current_table"] + 1, progress["current_level"]]
	var s := _mk_label(sub, 22, Color(0.85, 0.75, 0.60), HORIZONTAL_ALIGNMENT_CENTER)
	screen_box.add_child(s)
	var space := Control.new()
	space.custom_minimum_size.y = 18
	screen_box.add_child(space)
	var cont := _mk_button("ПРОДОЛЖИТЬ", true, false, 78)
	cont.pressed.connect(_continue_game)
	screen_box.add_child(cont)
	var tables := _mk_button("30 СТОЛОВ", false, false, 68)
	tables.pressed.connect(_show_tables)
	screen_box.add_child(tables)
	var help := _mk_button("КАК ИГРАТЬ", false, false, 68)
	help.pressed.connect(_show_help)
	screen_box.add_child(help)
	var settings := _mk_button("НАСТРОЙКИ", false, false, 68)
	settings.pressed.connect(_show_settings)
	screen_box.add_child(settings)
	var v := _mk_label("%s · без рекламы и интернета" % VERSION, 16, Color(0.65, 0.58, 0.5), HORIZONTAL_ALIGNMENT_CENTER)
	screen_box.add_child(v)
	_prepare_demo()


func _show_tables() -> void:
	_show_overlay("tables")
	screen_box.add_child(_mk_label("30 СТОЛОВ", 48, Color("fff2d8"), HORIZONTAL_ALIGNMENT_CENTER))
	screen_box.add_child(_mk_label("30 атмосфер · 50 уровней в каждой", 18, Color(0.8, 0.7, 0.55), HORIZONTAL_ALIGNMENT_CENTER))
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(860, 1450)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	screen_box.add_child(scroll)
	var grid := GridContainer.new()
	grid.columns = 2
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation", 10)
	grid.add_theme_constant_override("v_separation", 10)
	scroll.add_child(grid)
	for i in MAX_TABLE:
		var th: Dictionary = GameData.theme(i)
		var done := int(progress["tables"][i])
		var b := Button.new()
		b.custom_minimum_size = Vector2(405, 120)
		b.text = "%02d  %s\n%s · %d/50" % [i + 1, str(th.get("name", "")), str(th.get("short", "")), done]
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.add_theme_font_size_override("font_size", 20)
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		var keep := accent
		accent = Color(th.get("accent", "#e8b86d"))
		_style_button(b, done >= 50, false)
		accent = keep
		b.pressed.connect(_open_table.bind(i))
		grid.add_child(b)
	_add_back_button(_show_menu)


func _open_table(i: int) -> void:
	current_table = i
	_show_levels()


func _show_levels() -> void:
	current_table = clampi(current_table, 0, 29)
	var th: Dictionary = GameData.theme(current_table)
	_show_overlay("levels")
	screen_box.add_child(_mk_label("СТОЛ %02d" % (current_table + 1), 46, Color("fff2d8"), HORIZONTAL_ALIGNMENT_CENTER))
	screen_box.add_child(_mk_label(str(th.get("name", "")), 22, accent, HORIZONTAL_ALIGNMENT_CENTER))
	var done := int(progress["tables"][current_table])
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(860, 1450)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	screen_box.add_child(scroll)
	var grid := GridContainer.new()
	grid.columns = 5
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	scroll.add_child(grid)
	for lv in range(1, 51):
		var b := Button.new()
		b.custom_minimum_size = Vector2(155, 102)
		b.text = str(lv) if lv <= done + 1 else "🔒"
		b.add_theme_font_size_override("font_size", 28)
		var unlocked := lv <= done + 1
		if lv <= done:
			b.text = "✓\n%d" % lv
		_style_button(b, lv == done + 1, false)
		b.disabled = not unlocked
		if unlocked:
			b.pressed.connect(_start_level.bind(current_table, lv))
		grid.add_child(b)
	_add_back_button(_show_tables)


func _show_settings() -> void:
	_show_overlay("settings")
	_add_title("НАСТРОЙКИ", "всё сохраняется на телефоне")
	_add_toggle_row("Звуки", sound_on, _on_sound_toggle)
	_add_toggle_row("Музыка", music_on, _on_music_toggle)
	_add_toggle_row("Вибрация", vibrate_on, _on_vibrate_toggle)
	_add_toggle_row("Режим перед сном", sleep_mode, _on_sleep_toggle)
	var zrow := HBoxContainer.new()
	zrow.add_theme_constant_override("separation", 12)
	screen_box.add_child(zrow)
	var zl := _mk_label("Масштаб стола", 20, Color("fff0d0"))
	zl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	zrow.add_child(zl)
	var zval := _mk_label("%d%%" % int(round(zoom * 100.0)), 18, accent)
	zval.custom_minimum_size.x = 80
	zrow.add_child(zval)
	var slider := HSlider.new()
	slider.min_value = 80
	slider.max_value = 130
	slider.step = 5
	slider.value = zoom * 100.0
	slider.custom_minimum_size = Vector2(0, 42)
	slider.value_changed.connect(func(v):
		_set_zoom(v / 100.0, false)
		zval.text = "%d%%" % int(round(zoom * 100.0))
		_save_progress()
	)
	screen_box.add_child(slider)
	screen_box.add_child(_mk_label("Два пальца — сдвиг · двойной тап — сброс вида", 15, Color(0.78, 0.69, 0.56)))

	var qrow := HBoxContainer.new()
	qrow.add_theme_constant_override("separation", 12)
	screen_box.add_child(qrow)
	var ql := _mk_label("Графика", 20, Color("fff0d0"))
	ql.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	qrow.add_child(ql)
	var q := OptionButton.new()
	q.add_item("Авто")
	q.add_item("HD")
	q.add_item("Эконом")
	var qi := 0
	if quality == "high": qi = 1
	elif quality == "eco": qi = 2
	q.select(qi)
	q.item_selected.connect(func(i):
		quality = ["auto", "high", "eco"][i]
		_apply_quality()
		_save_progress()
	)
	qrow.add_child(q)
	_add_back_button(_show_menu)


func _add_toggle_row(text: String, value: bool, cb: Callable) -> void:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	screen_box.add_child(row)
	var l := _mk_label(text, 20, Color("fff0d0"))
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(l)
	var c := CheckButton.new()
	c.button_pressed = value
	c.toggled.connect(cb)
	row.add_child(c)


func _show_help() -> void:
	_show_overlay("help")
	_add_title("КАК ИГРАТЬ", "спокойно, без таймера и жизней")
	var lines := [
		"Коснитесь стопки — поднимется верхняя группа одного цвета и номинала.",
		"Коснитесь другой лунки, чтобы перенести. В слот входит 10 монет.",
		"10 одинаковых монет превращаются в 3 монеты следующего номинала.",
		"RENT-лунки открываются за очки. Лёд тает после слияний.",
		"«?» открывается, когда монета становится верхней.",
		"«Раздать» заполняет свободные слоты, оставляя буфер.",
		"Масштаб: щипок двумя пальцами, колесо или ползунок в настройках.",
		"Два пальца двигают поле при увеличении; двойной тап возвращает вид.",
		"Отмена, тасовка и молот бесплатны — по несколько зарядов на уровень."
	]
	for line in lines:
		screen_box.add_child(_mk_label("•  " + line, 19, Color(0.9, 0.83, 0.70)))
	_add_back_button(_show_menu)


func _show_complete() -> void:
	_show_overlay("complete")
	_add_title("СТОЛ ПРОЙДЕН", "тишина и монеты")
	var stat := "Уровень %d · %d очков · %d слияний" % [current_level, logic.score, logic.merges]
	screen_box.add_child(_mk_label(stat, 21, Color(0.9, 0.8, 0.62), HORIZONTAL_ALIGNMENT_CENTER))
	var next := _mk_button("СЛЕДУЮЩИЙ УРОВЕНЬ", true, false, 76)
	next.pressed.connect(_next_level)
	screen_box.add_child(next)
	var tbl := _mk_button("К СТОЛАМ", false, false, 64)
	tbl.pressed.connect(_show_tables)
	screen_box.add_child(tbl)
	var menu := _mk_button("В МЕНЮ", false, false, 64)
	menu.pressed.connect(_show_menu)
	screen_box.add_child(menu)


func _show_fail() -> void:
	_show_overlay("fail")
	_add_title("НЕТ ХОДОВ", "стол переполнился — это не конец")
	screen_box.add_child(_mk_label("Начните уровень заново или используйте тасовку.", 20, Color(0.9, 0.8, 0.65), HORIZONTAL_ALIGNMENT_CENTER))
	var restart := _mk_button("ЗАНОВО", true, false, 74)
	restart.pressed.connect(_restart_level)
	screen_box.add_child(restart)
	var menu := _mk_button("В МЕНЮ", false, false, 62)
	menu.pressed.connect(_show_menu)
	screen_box.add_child(menu)


func _show_pause() -> void:
	_show_overlay("pause")
	_add_title("ПАУЗА", "можно просто подышать")
	var resume := _mk_button("ПРОДОЛЖИТЬ", true, false, 74)
	resume.pressed.connect(_resume_game)
	screen_box.add_child(resume)
	var settings := _mk_button("НАСТРОЙКИ", false, false, 62)
	settings.pressed.connect(_show_settings)
	screen_box.add_child(settings)
	var menu := _mk_button("В МЕНЮ", false, false, 62)
	menu.pressed.connect(_show_menu)
	screen_box.add_child(menu)


func _show_game() -> void:
	overlay.visible = false
	hud.visible = true
	bottom.visible = true
	mode = "game"
	_clear_screen()


# ------------------------------------------------------------------ game flow

func _prepare_demo() -> void:
	var table := clampi(int(progress["current_table"]), 0, 29)
	var done := int(progress["tables"][table])
	var lv := clampi(int(progress["current_level"]), 1, mini(50, done + 1))
	pan = Vector2.ZERO
	_apply_theme(table, true)
	var d: Dictionary = GameData.level(table, lv)
	logic.start(d)
	selected_slot = -1
	finished = false
	history.clear()
	_update_hud()
	board.update_visuals(logic, -1, -1, 0.0)
	board.appear()
	_play_music(table)


func _continue_game() -> void:
	var table := clampi(int(progress["current_table"]), 0, 29)
	var done := int(progress["tables"][table])
	var lv := clampi(int(progress["current_level"]), 1, mini(50, done + 1))
	_start_level(table, lv)


func _start_level(table: int, level: int) -> void:
	current_table = clampi(table, 0, 29)
	current_level = clampi(level, 1, 50)
	pan = Vector2.ZERO
	_apply_theme(current_table, true)
	var d: Dictionary = GameData.level(current_table, current_level)
	logic.start(d)
	selected_slot = -1
	hover_slot = -1
	lift = 0.0
	finished = false
	hammer_mode = false
	history.clear()
	undo_charge = 3
	shuffle_charge = 1
	hammer_charge = 1
	busy = false
	_show_game()
	_update_hud()
	board.update_visuals(logic, -1, -1, 0.0)
	board.appear()
	_play_music(current_table)
	_save_progress()
	show_toast("Стол %02d · уровень %02d" % [current_table + 1, current_level])


func _apply_theme(table_index: int, rebuild: bool) -> void:
	theme = GameData.theme(table_index)
	accent = Color(theme.get("accent", "#e8b86d"))
	var env := world_env.environment
	var bg := Color(theme.get("bgTop", "#2a1810")).lightened(0.24)
	var bg2 := Color(theme.get("bgBottom", "#1a1010")).lightened(0.16)
	env.background_color = bg2.lerp(bg, 0.55).lerp(Color("#f0c690"), 0.16)
	env.ambient_light_color = bg.lerp(accent, 0.34)
	env.ambient_light_energy = 0.60 if sleep_mode else 0.88
	sun.light_color = bg.lerp(Color.WHITE, 0.62)
	sun.light_energy = 1.05 if sleep_mode else 1.55
	fill_light.light_color = accent
	fill_light.light_energy = 0.86 if sleep_mode else 1.25
	if rebuild or board == null:
		board.setup(theme, camera)
	if progress_bar:
		progress_bar.add_theme_stylebox_override("fill", _style(accent, Color(0, 0, 0, 0), 9, 0))
	if hud:
		hud.add_theme_stylebox_override("panel", _panel_style(accent.darkened(0.78), accent, 20, 16))
	if bottom:
		bottom.add_theme_stylebox_override("panel", _panel_style(accent.darkened(0.78), accent, 28, 16))
	if screen_panel:
		screen_panel.add_theme_stylebox_override("panel", _panel_style(accent.darkened(0.80), accent, 32, 28))
	if deal_button:
		_style_button(deal_button, true, false)
		deal_button.add_theme_font_size_override("font_size", 38)
	if undo_button:
		_style_button(undo_button, false, true)
	if shuffle_button:
		_style_button(shuffle_button, false, true)
	if hammer_button:
		_style_button(hammer_button, false, true)
	_update_camera()


func _play_music(table_index: int) -> void:
	if not music_on or table_index < 0 or table_index >= GameData.music.size():
		return
	var stream = GameData.music[table_index]
	if stream == null:
		return
	if last_music_table == table_index and music_player.playing:
		return
	last_music_table = table_index
	if stream is AudioStreamWAV:
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_end = int(stream.data.size() / 2)
	music_player.stream = stream
	music_player.pitch_scale = 0.72 if sleep_mode else 1.0
	music_player.volume_db = -16.0 if sleep_mode else -11.0
	music_player.play()


func _on_music_finished() -> void:
	if music_player.stream and music_on:
		music_player.play()


func _play_sfx(name: String, pitch := 1.0, world_pos = null) -> void:
	if not sound_on or not GameData.sfx.has(name):
		return
	sfx_index += 1
	if world_pos != null and not sfx_3d.is_empty():
		var p3: AudioStreamPlayer3D = sfx_3d[sfx_index % sfx_3d.size()]
		p3.stream = GameData.sfx[name]
		p3.pitch_scale = pitch
		p3.position = world_pos
		p3.play()
		return
	var p: AudioStreamPlayer = sfx_players[sfx_index % sfx_players.size()]
	p.stream = GameData.sfx[name]
	p.pitch_scale = pitch
	p.play()


func _haptic(ms: int, repeat := 1) -> void:
	if not vibrate_on:
		return
	for i in repeat:
		Input.vibrate_handheld(ms)
		if i < repeat - 1:
			await get_tree().create_timer(0.055).timeout


func _push_history() -> void:
	history.append(logic.snapshot())
	if history.size() > 30:
		history.pop_front()


func _update_hud() -> void:
	if logic == null:
		return
	level_label.text = "СТОЛ %02d · %02d" % [current_table + 1, current_level]
	table_label.text = str(theme.get("name", ""))
	goal_label.text = "ЦЕЛЬ %d" % logic.goal
	score_label.text = str(logic.score)
	progress_bar.max_value = maxi(1, logic.goal)
	progress_bar.value = logic.score
	var rents := 0
	var frost := 0
	var hidden := 0
	for s in logic.slots:
		if s["locked"]:
			rents += 1
		for c in s["coins"]:
			if int(c.get("frozen", 0)) > 0:
				frost += 1
			if bool(c.get("hidden", false)):
				hidden += 1
	var tags := []
	if rents: tags.append("RENT %d" % rents)
	if frost: tags.append("ЛЁД %d" % frost)
	if hidden: tags.append("ТАЙНА %d" % hidden)
	tags_label.text = "   ".join(tags)
	undo_button.text = "↶ ОТМЕНА %d" % undo_charge
	shuffle_button.text = "ТАСОВКА %d" % shuffle_charge
	hammer_button.text = "⚒ МОЛОТ %d" % hammer_charge
	undo_button.disabled = undo_charge <= 0 or history.is_empty()
	shuffle_button.disabled = shuffle_charge <= 0
	hammer_button.disabled = hammer_charge <= 0
	hammer_button.modulate = accent if hammer_mode else Color.WHITE
	if sound_button:
		sound_button.text = "♪" if sound_on else "×"


func show_toast(text: String) -> void:
	if toast_label == null:
		return
	toast_label.text = text
	toast_label.modulate.a = 0.0
	var tw := create_tween()
	tw.tween_property(toast_label, "modulate:a", 1.0, 0.18)
	tw.tween_interval(1.1)
	tw.tween_property(toast_label, "modulate:a", 0.0, 0.4)


func _score_pop(points: int) -> void:
	if score_label == null:
		return
	score_label.pivot_offset = score_label.size * 0.5
	var tw := create_tween()
	tw.tween_property(score_label, "scale", Vector2(1.25, 1.25), 0.10)
	tw.tween_property(score_label, "scale", Vector2.ONE, 0.25)
	var tw2 := create_tween()
	tw2.tween_property(progress_bar, "modulate", Color(1.7, 1.7, 1.5), 0.12)
	tw2.tween_property(progress_bar, "modulate", Color.WHITE, 0.3)
	show_toast("+%d" % points)


func _select_slot(i: int) -> bool:
	if logic.slots[i]["locked"]:
		show_toast("RENT: откроется за %d очков" % int(logic.slots[i].get("unlockAt", 0)))
		_play_sfx("invalid")
		return false
	if logic.slots[i]["coins"].is_empty():
		return false
	var run := logic.top_run(i)
	if int(run["count"]) <= 0:
		show_toast("Монета скована льдом")
		_play_sfx("invalid")
		return false
	selected_slot = i
	if sound_on: _play_sfx("select", 1.0, board.slot_world(i))
	_haptic(6)
	_update_hud()
	return true


func _on_slot(i: int) -> void:
	if mode != "game" or finished:
		return
	if hammer_mode:
		if hammer_charge <= 0:
			hammer_mode = false
			show_toast("Молот закончился")
			_update_hud()
			return
		_push_history()
		var r := logic.remove_top(i)
		if r["ok"]:
			hammer_charge -= 1
			hammer_mode = false
			selected_slot = -1
			_play_sfx("place", 0.9, board.slot_world(i))
			_haptic(10, 2)
			board.burst(board.slot_world(i) + Vector3(0, 0.5, 0), accent)
			_after_action()
			show_toast("Молот: убрано %d" % int(r["removed"]))
		return
	if selected_slot < 0:
		_select_slot(i)
		return
	if i == selected_slot:
		selected_slot = -1
		_update_hud()
		return
	_attempt_move(selected_slot, i)


func _attempt_move(from_i: int, to_i: int) -> void:
	var check := logic.can_move(from_i, to_i)
	if not check["ok"]:
		_play_sfx("invalid")
		_haptic(20)
		var reason := str(check.get("reason", ""))
		if reason == "overflow": show_toast("В стопке уже 10 монет")
		elif reason == "mismatch": show_toast("Нужны одинаковые цвет и номинал")
		elif reason == "frozen": show_toast("Монета скована льдом")
		return
	var run: Dictionary = check["run"]
	var moving_colors := []
	var src: Array = logic.slots[from_i]["coins"]
	for k in int(run["count"]):
		var coin: Dictionary = src[src.size() - int(run["count"]) + k]
		moving_colors.append(str(theme.get("coins", ["#ffffff"])[int(coin["c"])]))
	_push_history()
	board.fly_move(from_i, to_i, int(run["count"]), moving_colors)
	var res := logic.apply_move(from_i, to_i)
	selected_slot = -1
	if res.get("merged", false):
		var mcol: Color = COUNT_COLORS[clampi(int(res["rank"]), 0, 5)]
		_play_sfx("merge", 1.0, board.slot_world(to_i))
		_haptic(13, 2)
		_flash(mcol, 0.10 if not sleep_mode else 0.05)
		board.ring_wave(board.slot_world(to_i) + Vector3(0, 0.2, 0), mcol)
		board.burst(board.slot_world(to_i) + Vector3(0, 0.55, 0), mcol, 34)
		board.celebrate_merge(board.slot_world(to_i), mcol)
		total_merges += 1
		total_points += int(res["points"])
		_score_pop(int(res["points"]))
		if not res["unlocked"].is_empty():
			_play_sfx("unlock", 1.0, board.slot_world(to_i))
			for u in res["unlocked"]:
				board.ring_wave(board.slot_world(int(u)) + Vector3(0, 0.2, 0), Color("ffe08a"))
	else:
		_play_sfx("place", 1.0, board.slot_world(to_i))
	_after_action()


func _after_action() -> void:
	_update_hud()
	board.update_visuals(logic, selected_slot, hover_slot, 0.0)
	_save_progress()
	if logic.is_goal():
		_complete_level()
	elif logic.is_deadlock():
		_finish_fail()


func _complete_level() -> void:
	if finished:
		return
	finished = true
	var done := int(progress["tables"][current_table])
	progress["tables"][current_table] = maxi(done, current_level)
	progress["current_table"] = current_table
	progress["current_level"] = mini(50, current_level + 1)
	_play_sfx("win")
	_haptic(32, 2)
	_flash(accent, 0.15 if not sleep_mode else 0.07)
	board.burst(Vector3(0, 1.2, 0), accent, 80)
	_save_progress()
	_show_complete()


func _finish_fail() -> void:
	finished = true
	_play_sfx("invalid")
	_show_fail()


func _next_level() -> void:
	if current_level >= 50:
		current_table = mini(29, current_table + 1)
		_start_level(current_table, 1)
	else:
		_start_level(current_table, current_level + 1)


func _restart_level() -> void:
	_start_level(current_table, current_level)


func _resume_game() -> void:
	_show_game()
	_update_hud()
	board.update_visuals(logic, selected_slot, hover_slot, 0.0)


func _toggle_pause() -> void:
	if mode == "game":
		_show_pause()
	elif mode == "pause":
		_resume_game()


func _on_deal() -> void:
	if mode != "game" or finished:
		return
	var empties := logic.empty_slots()
	if empties.size() <= 1:
		show_toast("Нужен свободный буфер")
		_play_sfx("invalid")
		return
	_push_history()
	var r := logic.deal()
	if not r["ok"]:
		show_toast("Раздать некуда")
		return
	var first_slot: int = int(r["filled"][0]) if not r["filled"].is_empty() else 7
	_play_sfx("deal", 1.0, board.slot_world(first_slot))
	_haptic(7, 2)
	_flash(accent, 0.045)
	for s in r["filled"]:
		board.burst(board.slot_world(int(s)) + Vector3(0, 0.5, 0), accent, 16)
	deal_drop_after(r)
	_after_action()
	show_toast("+%d монет" % int(r["added"]))


func deal_drop_after(r: Dictionary) -> void:
	board.deal_drop(r["filled"], logic)


func _on_undo() -> void:
	if mode != "game" or history.is_empty() or undo_charge <= 0:
		return
	var snap: Dictionary = history.pop_back()
	logic.restore(snap)
	undo_charge -= 1
	selected_slot = -1
	finished = false
	_play_sfx("select", 0.8)
	_haptic(7, 2)
	_update_hud()
	board.update_visuals(logic, -1, -1, 0.0)
	_save_progress()


func _on_shuffle() -> void:
	if mode != "game" or shuffle_charge <= 0 or finished:
		return
	_push_history()
	logic.shuffle_stacks()
	shuffle_charge -= 1
	selected_slot = -1
	_play_sfx("deal", 0.9)
	_haptic(9, 2)
	_flash(accent, 0.055)
	_update_hud()
	board.update_visuals(logic, -1, -1, 0.0)
	board.burst(Vector3(0, 1.5, 0), accent, 40)
	_save_progress()
	show_toast("Столы перемешаны")


func _on_hammer_mode() -> void:
	if mode != "game" or hammer_charge <= 0:
		return
	hammer_mode = not hammer_mode
	selected_slot = -1 if hammer_mode else selected_slot
	_haptic(8, 2)
	_update_hud()
	show_toast("Молот: коснитесь стопки" if hammer_mode else "Молот убран")


func _on_sound_toggle(on: bool) -> void:
	sound_on = on
	if sound_button: sound_button.text = "♪" if on else "×"
	if room_player:
		room_player.volume_db = -80.0 if not on else (-35.0 if sleep_mode else -29.0)
	_save_progress()


func _on_music_toggle(on: bool) -> void:
	music_on = on
	if on:
		_play_music(current_table)
	else:
		music_player.stop()
	_save_progress()


func _on_vibrate_toggle(on: bool) -> void:
	vibrate_on = on
	if on: _haptic(12)
	_save_progress()


func _on_sleep_toggle(on: bool) -> void:
	sleep_mode = on
	_set_sleep_visuals()
	if music_player:
		music_player.pitch_scale = 0.72 if on else 1.0
		music_player.volume_db = -16.0 if on else -11.0
	if room_player:
		room_player.volume_db = -80.0 if not sound_on else (-35.0 if on else -29.0)
	_save_progress()
	show_toast("Режим сна включён" if on else "Режим сна выключен")


func _toggle_sound() -> void:
	_on_sound_toggle(not sound_on)


# ------------------------------------------------------------------ input

func _unhandled_input(event: InputEvent) -> void:
	if mode != "game":
		if event.is_action_pressed("ui_cancel"):
			_on_back()
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			_touch_down(event.index, event.position)
		else:
			_touch_up(event.index, event.position)
	elif event is InputEventScreenDrag:
		_touch_move(event.index, event.position)
	elif event is InputEventMouseButton:
		if event.pressed and (event.button_index == MOUSE_BUTTON_WHEEL_UP):
			_set_zoom(zoom + 0.05)
			return
		if event.pressed and (event.button_index == MOUSE_BUTTON_WHEEL_DOWN):
			_set_zoom(zoom - 0.05)
			return
		var pan_button: bool = event.button_index == MOUSE_BUTTON_RIGHT or event.button_index == MOUSE_BUTTON_MIDDLE or (event.button_index == MOUSE_BUTTON_LEFT and event.shift_pressed)
		if pan_button or (mouse_panning and not event.pressed):
			if event.pressed:
				_begin_mouse_pan(event.position)
			else:
				_end_mouse_pan()
			return
		if event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed: _touch_down(0, event.position)
			else: _touch_up(0, event.position)
	elif event is InputEventMouseMotion:
		if mouse_panning:
			_move_mouse_pan(event.position)
			return
		if pointers.has(0):
			_touch_move(0, event.position)
	elif event is InputEventMagnifyGesture:
		_set_zoom(zoom * event.factor)
	elif event.is_action_pressed("ui_cancel"):
		_show_pause()


func _touch_down(idx: int, pos: Vector2) -> void:
	pointers[idx] = pos
	if pointers.size() >= 2:
		pinching = true
		var pts := pointers.values()
		pinch_start = maxf(1.0, (pts[0] as Vector2).distance_to(pts[1] as Vector2))
		pinch_zoom = zoom
		pinch_mid = ((pts[0] as Vector2) + (pts[1] as Vector2)) * 0.5
		pinch_pan = pan
		selected_slot = -1
		pointer = {}
		return
	pointer = {"id": idx, "start": pos, "pos": pos, "moved": false}


func _touch_move(idx: int, pos: Vector2) -> void:
	if pointers.has(idx):
		pointers[idx] = pos
	if pinching and pointers.size() >= 2:
		var pts := pointers.values()
		var d := maxf(1.0, (pts[0] as Vector2).distance_to(pts[1] as Vector2))
		_set_zoom(pinch_zoom * d / pinch_start, false)
		var mid := ((pts[0] as Vector2) + (pts[1] as Vector2)) * 0.5
		if zoom > 1.005:
			var a := _screen_on_table(pinch_mid)
			var b := _screen_on_table(mid)
			if a != Vector3.INF and b != Vector3.INF:
				pan = _clamp_pan(pinch_pan - Vector2(b.x - a.x, b.z - a.z))
		else:
			pan = Vector2.ZERO
		_update_camera()
		return
	if not pointer.is_empty() and int(pointer.get("id", -1)) == idx:
		pointer["pos"] = pos
		if (pos as Vector2).distance_to(pointer["start"]) > 12.0:
			pointer["moved"] = true
		hover_slot = board.slot_at_screen(pos, camera)
		board.update_visuals(logic, selected_slot, hover_slot, lift)


func _touch_up(idx: int, pos: Vector2) -> void:
	pointers.erase(idx)
	if pinching:
		if pointers.size() < 2:
			pinching = false
		_save_progress()
		return
	if pointer.is_empty() or int(pointer.get("id", -1)) != idx:
		return
	var moved := bool(pointer.get("moved", false))
	pointer = {}
	var now := Time.get_ticks_msec()
	if not moved and (zoom > 1.005 or pan.length() > 0.01):
		if now - last_tap_ms < 340 and pos.distance_to(last_tap_pos) < 64:
			last_tap_ms = 0
			_reset_view()
			return
		last_tap_ms = now
		last_tap_pos = pos
	else:
		last_tap_ms = 0
	var hit := board.slot_at_screen(pos, camera)
	if hit >= 0:
		_on_slot(hit)
	else:
		selected_slot = -1
		_update_hud()


func _begin_mouse_pan(pos: Vector2) -> void:
	if zoom <= 1.005:
		return
	mouse_panning = true
	mouse_pan_origin = pos
	mouse_pan_start = pan
	selected_slot = -1
	_update_hud()


func _move_mouse_pan(pos: Vector2) -> void:
	if not mouse_panning:
		return
	var a := _screen_on_table(mouse_pan_origin)
	var b := _screen_on_table(pos)
	if a != Vector3.INF and b != Vector3.INF:
		pan = _clamp_pan(mouse_pan_start - Vector2(b.x - a.x, b.z - a.z))
		_update_camera()


func _end_mouse_pan() -> void:
	if mouse_panning:
		mouse_panning = false
		_save_progress()


func _reset_view() -> void:
	zoom = 1.0
	pan = Vector2.ZERO
	selected_slot = -1
	_update_camera()
	_update_hud()
	_save_progress()
	_haptic(9, 2)
	show_toast("Вид сброшен · двойной тап — сброс")


func _set_zoom(z: float, persist := true) -> void:
	zoom = clampf(z, 0.80, 1.30)
	if zoom <= 1.005:
		pan = Vector2.ZERO
	else:
		pan = _clamp_pan(pan)
	_update_camera()
	if persist and mode == "game":
		_save_progress()


func _on_back() -> void:
	if mode == "game":
		_show_pause()
	elif mode in ["settings", "help", "tables", "levels", "pause", "complete", "fail"]:
		if mode == "pause":
			_resume_game()
		elif mode in ["complete", "fail"]:
			_show_menu()
		elif mode == "levels":
			_show_tables()
		else:
			_show_menu()
	elif mode == "menu":
		_save_progress()
		get_tree().quit()


func _process(delta: float) -> void:
	_clock += delta
	if mode == "menu" and not sleep_mode:
		camera.h_offset = sin(_clock * 0.32) * 0.022
	else:
		camera.h_offset = move_toward(camera.h_offset, 0.0, delta * 0.18)
	if mode != "game":
		lift = move_toward(lift, 0.0, delta * 5.0)
	else:
		lift = move_toward(lift, 1.0 if selected_slot >= 0 else 0.0, delta * 8.0)
	if board and logic:
		board.update_visuals(logic, selected_slot, hover_slot, lift)
	_update_camera()
	_apply_quality_if_needed()


var _quality_timer := 0.0
func _apply_quality_if_needed() -> void:
	_quality_timer += get_process_delta_time()
	if _quality_timer > 0.5:
		_quality_timer = 0.0
		if quality == "auto":
			get_viewport().scaling_3d_scale = 0.9


func _notification(what: int) -> void:
	if what == 1007:  # Android back request
		_on_back()
	elif what == NOTIFICATION_WM_CLOSE_REQUEST:
		_save_progress()


func _best_level(table: int) -> int:
	return int(progress["tables"][clampi(table, 0, 29)])
