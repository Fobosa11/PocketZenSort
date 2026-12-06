class_name Board3D
extends Node3D

const COLS := 5
const ROWS := 3
const CAP := 10
const COIN_R := 0.36
const COIN_H := 0.075
const BASE_Y := 0.16
const COUNT_COLORS := [
	Color("ff5f7e"), Color("ff8a3d"), Color("ffd23f"), Color("b8e63a"),
	Color("43d17a"), Color("3ddad4"), Color("3db7ff"), Color("6b8cff"),
	Color("b06bff"), Color("ffcf3a")
]
const VALUES := ["1", "5", "25", "100", "500", "2.5K"]

var theme_data: Dictionary = {}
var camera: Camera3D
var slot_positions: Array = []
var slot_visuals: Array = []
var slot_counts: Array = []
var coin_mm: MultiMesh
var coin_mmi: MultiMeshInstance3D
var coin_mesh: Mesh
var coin_material: StandardMaterial3D
var ambient: CPUParticles3D
var ambient2: CPUParticles3D
var _sparkle_timer := 2.4
var selected := -1
var hover := -1
var lift := 0.0
var _time := 0.0
var _soft_tex: ImageTexture
var _shadow_tex: ImageTexture
var _shadow_mat: StandardMaterial3D


func setup(new_theme: Dictionary, cam: Camera3D) -> void:
	theme_data = new_theme
	camera = cam
	for child in get_children():
		child.queue_free()
	slot_positions.clear()
	slot_visuals.clear()
	slot_counts.clear()
	for row in ROWS:
		for col in COLS:
			slot_positions.append(Vector3((col - 2) * 1.18, 0.0, (row - 1) * 3.0))
	_build_table()
	_build_slots()
	_build_coins()
	_build_decor()
	_build_ambient()


func _radial_texture(size: int, color: Color, power := 2.0) -> ImageTexture:
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	var c := float(size) * 0.5
	for y in size:
		for x in size:
			var d := Vector2(x - c, y - c).length() / c
			var a := pow(clampf(1.0 - d, 0.0, 1.0), power)
			img.set_pixel(x, y, Color(color.r, color.g, color.b, color.a * a))
	return ImageTexture.create_from_image(img)


func _ensure_textures() -> void:
	if _soft_tex == null:
		_soft_tex = _radial_texture(48, Color(1, 1, 1, 1), 1.7)
	if _shadow_tex == null:
		_shadow_tex = _radial_texture(64, Color(0, 0, 0, 0.65), 2.1)


func _mat(color: Color, metal := 0.0, rough := 0.75, emit := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.metallic = metal
	m.roughness = rough
	if emit > 0.0:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = emit
	return m


func _make_wood_texture(base: Color, dark: Color) -> ImageTexture:
	var size := 512
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	var noise := FastNoiseLite.new()
	noise.seed = 7721
	noise.frequency = 0.016
	noise.fractal_octaves = 3
	for y in size:
		for x in size:
			var n: float = noise.get_noise_2d(float(x), float(y))
			var grain: float = 0.5 + 0.5 * sin(float(x) * 0.085 + n * 8.0)
			var c: Color = base.lerp(dark, 0.10 + grain * 0.20)
			c = c.lightened(0.035 * (0.5 + 0.5 * sin(float(y) * 0.11 + n * 3.0)))
			if y % 72 < 2:
				c = c.darkened(0.30)
			var kx: float = float(x % 170) - 85.0
			var ky: float = float(y % 230) - 115.0
			var kr: float = sqrt(kx * kx + ky * ky)
			if kr < 16.0:
				c = c.darkened(0.18 * (1.0 - kr / 16.0))
			img.set_pixel(x, y, c)
	return ImageTexture.create_from_image(img)


func _make_runner_texture(accent: Color, rim: Color) -> ImageTexture:
	var size := 512
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	var cream := Color("f3e7cd")
	var warm := Color("dfd0ae")
	var green := Color("4d7343")
	var red := accent.darkened(0.18)
	var gold := rim.lightened(0.08)
	var noise := FastNoiseLite.new()
	noise.seed = 991
	noise.frequency = 0.08
	for y in size:
		for x in size:
			var n: float = noise.get_noise_2d(float(x), float(y))
			var c: Color = cream.lerp(warm, 0.10 + 0.08 * n)
			var edge: int = mini(mini(x, size - 1 - x), mini(y, size - 1 - y))
			if edge < 58:
				if edge < 8:
					c = cream.darkened(0.08)
				elif edge < 17:
					c = red
				elif edge < 22:
					c = cream
				elif edge < 26:
					c = green
				elif edge < 31:
					c = cream
				elif edge < 48:
					c = red
					var u: int = (x + y) % 28
					if u < 3:
						c = gold
					if (x - y + 1024) % 34 < 3:
						c = cream.darkened(0.05)
				else:
					c = cream
			else:
				# subtle woven cross stitches in the centre
				if ((x + y) % 37 < 2) and ((x - y + 1024) % 41 < 2):
					c = warm.darkened(0.06)
			img.set_pixel(x, y, c)
	return ImageTexture.create_from_image(img)


func _build_table() -> void:
	var table_col := Color(theme_data.get("table", "#5a3a22"))
	var table2_col := Color(theme_data.get("table2", "#7a5433"))
	var accent_col := Color(theme_data.get("accent", "#e8b86d"))
	var rim_col := Color(theme_data.get("rim", "#b98a4e"))

	var wood_tex := _make_wood_texture(table_col, table2_col)
	var table_tex := load("res://assets/table_%02d.png" % int(theme_data.get("index", 0))) as Texture2D
	if table_tex == null:
		table_tex = wood_tex
	var runner_tex := load("res://assets/runner_pattern.png") as Texture2D
	if runner_tex == null:
		runner_tex = _make_runner_texture(accent_col, rim_col)

	var table := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(10.9, 0.52, 9.3)
	table.mesh = box
	table.material_override = _mat(table_col.darkened(0.12), 0.02, 0.62)
	table.position.y = -0.38
	add_child(table)

	var top := MeshInstance3D.new()
	var top_plane := PlaneMesh.new()
	top_plane.size = Vector2(10.8, 9.2)
	top.mesh = top_plane
	var top_mat := StandardMaterial3D.new()
	top_mat.albedo_texture = table_tex
	top_mat.uv1_scale = Vector3(2.0, 1.65, 1.0)
	top_mat.texture_repeat = true
	top_mat.roughness = 0.58
	top_mat.metallic = 0.0
	top_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	top.material_override = top_mat
	top.position.y = -0.105
	add_child(top)

	# carved edge and warm inlays
	var edge_mat := _mat(table_col.darkened(0.34), 0.0, 0.55)
	var inlay_mat := _mat(accent_col.darkened(0.12), 0.45, 0.28, 0.22)
	for i in 4:
		var trim := MeshInstance3D.new()
		var tb := BoxMesh.new()
		tb.size = Vector3(10.9, 0.11, 0.22) if i < 2 else Vector3(0.22, 0.11, 9.3)
		trim.mesh = tb
		trim.material_override = edge_mat
		trim.position = Vector3(0, -0.02, -4.55 if i == 0 else 4.55) if i < 2 else Vector3(-5.35 if i == 2 else 5.35, -0.02, 0)
		add_child(trim)
		var inlay := MeshInstance3D.new()
		var ib := BoxMesh.new()
		ib.size = Vector3(10.2, 0.025, 0.035) if i < 2 else Vector3(0.035, 0.025, 8.6)
		inlay.mesh = ib
		inlay.material_override = inlay_mat
		inlay.position = Vector3(0, 0.045, -4.46 if i == 0 else 4.46) if i < 2 else Vector3(-5.26 if i == 2 else 5.26, 0.045, 0)
		add_child(inlay)

	# embroidered runner under the wells
	var runner := MeshInstance3D.new()
	var rp := PlaneMesh.new()
	rp.size = Vector2(7.18, 8.34)
	runner.mesh = rp
	var rmat := StandardMaterial3D.new()
	rmat.albedo_texture = runner_tex
	rmat.roughness = 0.94
	rmat.metallic = 0.0
	rmat.cull_mode = BaseMaterial3D.CULL_DISABLED
	runner.material_override = rmat
	runner.position.y = 0.015
	add_child(runner)
	var runner_under := MeshInstance3D.new()
	var rp2 := PlaneMesh.new()
	rp2.size = Vector2(7.24, 8.40)
	runner_under.mesh = rp2
	runner_under.material_override = _mat(Color("7d2418").darkened(0.2), 0.0, 0.95)
	runner_under.position.y = 0.008
	add_child(runner_under)

	# cloth fringe on the short sides
	var fringe_mat := _mat(Color("efe2c6"), 0.0, 0.9)
	for z in [-4.19, 4.19]:
		for k in 18:
			var fr := MeshInstance3D.new()
			var fc := CylinderMesh.new()
			fc.top_radius = 0.012
			fc.bottom_radius = 0.012
			fc.height = 0.18
			fc.radial_segments = 6
			fr.mesh = fc
			fr.material_override = fringe_mat
			fr.position = Vector3(-3.35 + k * 0.395, 0.03, z)
			add_child(fr)

	# warm sunlight shaft glint: small golden dots on the cloth
	var glint_mat := _mat(accent_col.lightened(0.25), 0.2, 0.3, 0.35)
	for i in 10:
		var g := MeshInstance3D.new()
		var gc := CylinderMesh.new()
		gc.top_radius = 0.018
		gc.bottom_radius = 0.018
		gc.height = 0.008
		gc.radial_segments = 8
		g.mesh = gc
		g.material_override = glint_mat
		g.position = Vector3(-2.9 + fmod(float(i) * 0.63, 5.8), 0.04, -3.9 + fmod(float(i) * 1.17, 7.6))
		add_child(g)

	# warm wooden wall behind the table
	var wall := MeshInstance3D.new()
	var wp := PlaneMesh.new()
	wp.size = Vector2(19.0, 12.0)
	wall.mesh = wp
	var wall_mat := StandardMaterial3D.new()
	wall_mat.albedo_texture = wood_tex
	wall_mat.uv1_scale = Vector3(2.2, 1.5, 1.0)
	wall_mat.albedo_color = Color.WHITE
	wall_mat.roughness = 0.8
	wall_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	wall_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	wall.material_override = wall_mat
	wall.rotation_degrees.x = 90
	wall.position = Vector3(0, 3.4, -5.4)
	add_child(wall)


func _build_slots() -> void:
	_ensure_textures()
	_shadow_mat = StandardMaterial3D.new()
	_shadow_mat.albedo_texture = _shadow_tex
	_shadow_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_shadow_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_shadow_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var well_mat := _mat(Color(theme_data.get("well", "#2b1a10")), 0.05, 0.9)
	var rim_col := Color(theme_data.get("rim", "#b98a4e"))
	var accent_col := Color(theme_data.get("accent", "#e8b86d"))
	for i in 15:
		var p: Vector3 = slot_positions[i]
		var group := Node3D.new()
		group.position = p
		add_child(group)

		var well := MeshInstance3D.new()
		var wc := CylinderMesh.new()
		wc.top_radius = 0.55
		wc.bottom_radius = 0.53
		wc.height = 0.07
		wc.radial_segments = 36
		well.mesh = wc
		well.material_override = well_mat
		well.position.y = 0.07
		group.add_child(well)

		var shadow := MeshInstance3D.new()
		var sm := PlaneMesh.new()
		sm.size = Vector2(1.25, 1.25)
		shadow.mesh = sm
		shadow.material_override = _shadow_mat
		shadow.position.y = 0.146
		group.add_child(shadow)

		var ring := MeshInstance3D.new()
		var tor := TorusMesh.new()
		tor.inner_radius = 0.535
		tor.outer_radius = 0.585
		tor.rings = 32
		tor.ring_segments = 8
		ring.mesh = tor
		ring.material_override = _mat(rim_col, 0.65, 0.3, 0.08)
		ring.position.y = 0.13
		ring.rotation_degrees.x = 90
		group.add_child(ring)

		var empty := MeshInstance3D.new()
		var em := CylinderMesh.new()
		em.top_radius = 0.12
		em.bottom_radius = 0.12
		em.height = 0.012
		em.radial_segments = 24
		empty.mesh = em
		empty.material_override = _mat(accent_col, 0.2, 0.35, 0.35)
		empty.position.y = 0.145
		group.add_child(empty)

		var crown := MeshInstance3D.new()
		var ct := TorusMesh.new()
		ct.inner_radius = 0.345
		ct.outer_radius = 0.385
		ct.rings = 28
		ct.ring_segments = 8
		crown.mesh = ct
		crown.material_override = _mat(Color.WHITE, 0.7, 0.25, 0.25)
		crown.position.y = 0.2
		crown.rotation_degrees.x = 90
		crown.visible = false
		group.add_child(crown)

		var lock := Label3D.new()
		lock.text = "RENT"
		lock.font_size = 64
		lock.pixel_size = 0.0028
		lock.outline_size = 10
		lock.outline_modulate = Color(0, 0, 0, 0.8)
		lock.modulate = Color("ffd28a")
		lock.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		lock.position.y = 0.72
		lock.visible = false
		group.add_child(lock)

		var frost := Label3D.new()
		frost.text = "ЛЁД"
		frost.font_size = 44
		frost.pixel_size = 0.0026
		frost.outline_size = 8
		frost.outline_modulate = Color(0, 0, 0, 0.8)
		frost.modulate = Color("bfeaff")
		frost.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		frost.position.y = 0.66
		frost.visible = false
		group.add_child(frost)

		var count_label := Label3D.new()
		count_label.font_size = 210
		count_label.pixel_size = 0.00115
		count_label.outline_size = 11
		count_label.outline_modulate = Color(0, 0, 0, 0.78)
		count_label.billboard = BaseMaterial3D.BILLBOARD_DISABLED
		count_label.rotation_degrees.x = -90
		count_label.text = ""
		count_label.visible = false
		group.add_child(count_label)

		var denom_label := Label3D.new()
		denom_label.font_size = 52
		denom_label.pixel_size = 0.00105
		denom_label.outline_size = 7
		denom_label.outline_modulate = Color(0, 0, 0, 0.72)
		denom_label.billboard = BaseMaterial3D.BILLBOARD_DISABLED
		denom_label.rotation_degrees.x = -90
		denom_label.text = ""
		denom_label.visible = false
		group.add_child(denom_label)

		slot_visuals.append({
			"group": group, "shadow": shadow, "ring": ring, "empty": empty, "crown": crown,
			"lock": lock, "frost": frost, "count": count_label, "denom": denom_label
		})


func _build_coins() -> void:
	# CC0 detailed gold coin model by Marcel Plagmann; tinted per coin type.
	coin_mesh = load("res://assets/coin.obj") as Mesh
	if coin_mesh == null:
		coin_mesh = _make_coin_mesh()
	coin_material = StandardMaterial3D.new()
	coin_material.albedo_color = Color.WHITE
	coin_material.vertex_color_use_as_albedo = true
	coin_material.metallic = 0.82
	coin_material.roughness = 0.24
	coin_material.cull_mode = BaseMaterial3D.CULL_DISABLED
	coin_material.clearcoat_enabled = true
	coin_material.clearcoat = 0.38
	coin_material.clearcoat_roughness = 0.18
	coin_material.rim_enabled = true
	coin_material.rim = 0.35
	coin_material.rim_tint = 0.55
	coin_material.emission_enabled = false
	var normal_tex := load("res://assets/coin_normal.png") as Texture2D
	if normal_tex:
		coin_material.normal_enabled = true
		coin_material.normal_texture = normal_tex
		coin_material.normal_scale = 0.72
	var rough_tex := load("res://assets/coin_rough.png") as Texture2D
	if rough_tex:
		coin_material.roughness_texture = rough_tex
		coin_material.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GRAYSCALE
	var metal_tex := load("res://assets/coin_metal.png") as Texture2D
	if metal_tex:
		coin_material.metallic_texture = metal_tex
		coin_material.metallic_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GRAYSCALE

	coin_mm = MultiMesh.new()
	coin_mm.transform_format = MultiMesh.TRANSFORM_3D
	coin_mm.use_colors = true
	coin_mm.mesh = coin_mesh
	coin_mm.instance_count = 150
	coin_mmi = MultiMeshInstance3D.new()
	coin_mmi.multimesh = coin_mm
	coin_mmi.material_override = coin_material
	coin_mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(coin_mmi)
	for i in 150:
		coin_mm.set_instance_transform(i, Transform3D(Basis().scaled(Vector3.ZERO), Vector3.ZERO))
		coin_mm.set_instance_color(i, Color.WHITE)


func _make_coin_mesh() -> Mesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segs := 48
	var profile := [
		Vector2(0.30, 0.0), Vector2(0.345, 0.006), Vector2(0.36, 0.025),
		Vector2(0.36, 0.085), Vector2(0.345, 0.104), Vector2(0.30, 0.11)
	]
	var rings := []
	for ri in profile.size():
		var r: float = profile[ri].x
		var y: float = profile[ri].y
		var ring := []
		for i in segs:
			var a := TAU * float(i) / float(segs)
			var rr := r
			if ri >= 2 and ri <= 3:
				rr += 0.006 * sin(a * 32.0)
			ring.append(Vector3(cos(a) * rr, y, sin(a) * rr))
		rings.append(ring)

	for j in profile.size() - 1:
		var a: Array = rings[j]
		var b: Array = rings[j + 1]
		for i in segs:
			var i2 := (i + 1) % segs
			var p0: Vector3 = a[i]
			var p1: Vector3 = a[i2]
			var p2: Vector3 = b[i2]
			var p3: Vector3 = b[i]
			st.add_vertex(p0); st.add_vertex(p1); st.add_vertex(p2)
			st.add_vertex(p0); st.add_vertex(p2); st.add_vertex(p3)

	var top_center := Vector3(0, 0.11, 0)
	var last: Array = rings[rings.size() - 1]
	for i in segs:
		st.add_vertex(top_center)
		st.add_vertex(last[i])
		st.add_vertex(last[(i + 1) % segs])
	var bottom_center := Vector3(0, 0, 0)
	var first: Array = rings[0]
	for i in segs:
		st.add_vertex(bottom_center)
		st.add_vertex(first[(i + 1) % segs])
		st.add_vertex(first[i])
	st.generate_normals()
	return st.commit()


func _build_decor() -> void:
	if coin_mesh == null:
		return
	var gold := _mat(Color(theme_data.get("coins", ["#d9a441"])[0]).lightened(0.12), 0.88, 0.22)
	var spots := [
		Vector3(3.08, 0.0, 3.76), Vector3(2.82, 0.0, 4.00), Vector3(-2.92, 0.0, 3.78),
		Vector3(3.12, 0.0, -3.84), Vector3(1.10, 0.0, -4.02), Vector3(-1.16, 0.0, 4.02),
		Vector3(-3.04, 0.0, -3.80), Vector3(2.92, 0.0, -3.78)
	]
	for i in spots.size():
		var d := MeshInstance3D.new()
		d.mesh = coin_mesh
		d.material_override = gold
		d.position = spots[i] + Vector3(0, 0.06, 0)
		d.scale = Vector3(0.92, 0.92, 0.92)
		d.rotation_degrees.y = (i * 37) % 360
		add_child(d)

	# No bowl/halo decorations: the cloth and coins carry the composition.


func _build_ambient() -> void:
	ambient = CPUParticles3D.new()
	ambient.amount = 70
	ambient.lifetime = 10.0
	ambient.preprocess = 4.0
	ambient.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	ambient.emission_box_extents = Vector3(6.0, 2.4, 4.4)
	ambient.direction = Vector3(0, 1, 0)
	ambient.spread = 180.0
	ambient.initial_velocity_min = 0.02
	ambient.initial_velocity_max = 0.12
	ambient.gravity = Vector3(0, -0.035, 0)
	ambient.scale_amount_min = 0.25
	ambient.scale_amount_max = 0.7
	ambient.color = Color(theme_data.get("accent", "#e8b86d"))
	ambient.color_ramp = null
	var qm := QuadMesh.new()
	qm.size = Vector2(0.04, 0.04)
	var pm := StandardMaterial3D.new()
	pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	pm.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	pm.vertex_color_use_as_albedo = true
	pm.albedo_texture = _soft_tex
	pm.albedo_color = Color(1, 1, 1, 0.60)
	qm.material = pm
	ambient.mesh = qm
	ambient.position = Vector3(0, 2.2, 0)
	add_child(ambient)

	ambient2 = CPUParticles3D.new()
	ambient2.amount = 26
	ambient2.lifetime = 14.0
	ambient2.preprocess = 7.0
	ambient2.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	ambient2.emission_box_extents = Vector3(6.2, 2.0, 4.6)
	ambient2.direction = Vector3(0, 1, 0)
	ambient2.spread = 180.0
	ambient2.initial_velocity_min = 0.01
	ambient2.initial_velocity_max = 0.05
	ambient2.gravity = Vector3(0.006, 0.004, 0)
	ambient2.scale_amount_min = 0.8
	ambient2.scale_amount_max = 1.8
	ambient2.color = Color(theme_data.get("accent", "#e8b86d")).lightened(0.25)
	var qm2 := QuadMesh.new()
	qm2.size = Vector2(0.075, 0.075)
	var pm2 := StandardMaterial3D.new()
	pm2.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm2.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pm2.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	pm2.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	pm2.vertex_color_use_as_albedo = true
	pm2.albedo_texture = _soft_tex
	pm2.albedo_color = Color(1, 1, 1, 0.28)
	qm2.material = pm2
	ambient2.mesh = qm2
	ambient2.position = Vector3(0, 2.0, 0)
	add_child(ambient2)


func appear() -> void:
	scale = Vector3(0.955, 0.955, 0.955)
	var tw := create_tween()
	tw.tween_property(self, "scale", Vector3.ONE, 0.48).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func update_visuals(logic: GameLogic, sel: int, hover_i: int, lift_value: float) -> void:
	if coin_mm == null or logic == null:
		return
	selected = sel
	hover = hover_i
	lift = lift_value
	var idx := 0
	for s in 15:
		var slot: Dictionary = logic.slots[s]
		var visual: Dictionary = slot_visuals[s]
		var count: int = slot["coins"].size()
		slot_counts.resize(15)
		slot_counts[s] = count
		var locked: bool = slot["locked"]
		visual["lock"].visible = locked
		visual["empty"].visible = not locked and count == 0
		visual["crown"].visible = false
		visual["shadow"].visible = not locked and count > 0
		visual["shadow"].scale = Vector3.ONE * (0.72 + count * 0.045)
		visual["frost"].visible = false
		visual["count"].visible = false
		visual["denom"].visible = false
		if locked:
			visual["ring"].material_override.albedo_color = Color("6f6254")
			continue
		var frozen := false
		for coin in slot["coins"]:
			if int(coin.get("frozen", 0)) > 0:
				frozen = true
				break
		if frozen:
			visual["frost"].visible = count > 0
		visual["ring"].material_override.albedo_color = Color(theme_data.get("rim", "#b98a4e"))
		visual["frost"].position.y = BASE_Y + count * COIN_H + 0.32
		if count > 0:
			var top: Dictionary = slot["coins"][count - 1]
			var color := Color(theme_data.get("coins", [])[int(top["c"])]).darkened(0.18)
			if bool(top.get("hidden", false)):
				color = Color("a99f91")
			visual["count"].text = "?" if bool(top.get("hidden", false)) else str(count)
			visual["count"].modulate = Color("eaf7ff") if bool(top.get("hidden", false)) else Color("fff0c8")
			visual["count"].position = Vector3(0, BASE_Y + count * COIN_H + 0.010, -0.012)
			visual["count"].visible = true
			visual["denom"].text = VALUES[clampi(int(top["r"]), 0, 5)]
			visual["denom"].modulate = Color(0.98, 0.93, 0.82, 0.78)
			visual["denom"].position = Vector3(0, BASE_Y + count * COIN_H + 0.011, 0.145)
			visual["denom"].visible = true
		var run := logic.top_run(s)
		var sel_start: int = count - int(run["count"]) if s == selected else count
		for j in count:
			var coin: Dictionary = slot["coins"][j]
			var p: Vector3 = slot_positions[s]
			p.y = BASE_Y + j * COIN_H
			if s == selected and j >= sel_start:
				p.y += lift * 0.20
			var basis := Basis(Vector3.UP, float(s * 10 + j) * 0.73).scaled(Vector3(1.10, 1.10, 1.10))
			coin_mm.set_instance_transform(idx, Transform3D(basis, p))
			var col := Color(theme_data.get("coins", [])[int(coin["c"])]).darkened(0.20)
			if bool(coin.get("hidden", false)):
				col = Color("a99f91")
			coin_mm.set_instance_color(idx, col)
			idx += 1
	for i in range(idx, 150):
		coin_mm.set_instance_transform(i, Transform3D(Basis().scaled(Vector3.ZERO), Vector3.ZERO))
	_time += get_process_delta_time()
	if ambient:
		ambient.position.y = 2.2 + sin(_time * 0.12) * 0.12
	if ambient2:
		ambient2.position.y = 2.0 + cos(_time * 0.08) * 0.10
	_sparkle_timer -= get_process_delta_time()
	if _sparkle_timer <= 0.0:
		_sparkle_timer = randf_range(2.4, 4.6)
		_sparkle()


func slot_world(index: int) -> Vector3:
	return slot_positions[index]


func slot_at_screen(screen_pos: Vector2, cam: Camera3D) -> int:
	if cam == null:
		return -1
	var origin := cam.project_ray_origin(screen_pos)
	var dir := cam.project_ray_normal(screen_pos)
	if absf(dir.y) < 0.0001:
		return -1
	var t := (0.18 - origin.y) / dir.y
	var hit := origin + dir * t
	var best := -1
	var best_d := 999.0
	for i in 15:
		var p: Vector3 = slot_positions[i]
		var d := Vector2(hit.x - p.x, hit.z - p.z).length()
		if d < best_d:
			best_d = d
			best = i
	return best if best_d <= 0.72 else -1


func fly_move(from_i: int, to_i: int, count: int, colors: Array) -> void:
	var from_len: int = slot_counts[from_i] if from_i < slot_counts.size() else count
	var to_len: int = slot_counts[to_i] if to_i < slot_counts.size() else 0
	for k in count:
		var ghost := MeshInstance3D.new()
		ghost.mesh = coin_mesh
		ghost.scale = Vector3(1.10, 1.10, 1.10)
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(colors[k]) if k < colors.size() else Color.WHITE
		mat.metallic = 0.62
		mat.roughness = 0.3
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		ghost.material_override = mat
		var start: Vector3 = slot_positions[from_i]
		start.y = BASE_Y + (from_len - count + k) * COIN_H
		var end: Vector3 = slot_positions[to_i]
		end.y = BASE_Y + (to_len + k) * COIN_H
		ghost.position = start
		add_child(ghost)
		var delay := 0.02 * (count - 1 - k)
		var tw := create_tween()
		tw.tween_method(func(t): _fly_step(ghost, start, end, 0.55 + k * 0.03, t), 0.0, 1.0, 0.28).set_delay(delay)
		tw.tween_callback(ghost.queue_free)


func _fly_step(node: MeshInstance3D, start: Vector3, end: Vector3, arc: float, t: float) -> void:
	if not is_instance_valid(node):
		return
	var p := start.lerp(end, t)
	p.y += sin(PI * t) * arc
	node.position = p
	node.rotation.y = t * PI * 1.4
	var sq := sin(PI * t)
	node.scale = Vector3(1.10 + 0.10 * sq, 1.10 - 0.08 * sq, 1.10 + 0.10 * sq)


func _sparkle() -> void:
	var slots := []
	for i in 15:
		if i < slot_counts.size() and int(slot_counts[i]) > 0:
			slots.append(i)
	if slots.is_empty():
		return
	var si: int = slots[randi() % slots.size()]
	var count: int = int(slot_counts[si])
	var pos: Vector3 = slot_positions[si]
	pos.y = BASE_Y + count * COIN_H + 0.05
	var particles := CPUParticles3D.new()
	particles.amount = 6
	particles.lifetime = 0.9
	particles.one_shot = true
	particles.explosiveness = 1.0
	particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	particles.emission_sphere_radius = 0.28
	particles.direction = Vector3(0, 1, 0)
	particles.spread = 75.0
	particles.initial_velocity_min = 0.15
	particles.initial_velocity_max = 0.55
	particles.gravity = Vector3(0, 0.35, 0)
	particles.scale_amount_min = 0.35
	particles.scale_amount_max = 0.9
	var qm := QuadMesh.new()
	qm.size = Vector2(0.045, 0.045)
	var pm := StandardMaterial3D.new()
	pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	pm.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	pm.albedo_texture = _soft_tex
	pm.albedo_color = Color(1.0, 0.93, 0.72, 0.9)
	qm.material = pm
	particles.mesh = qm
	particles.position = pos
	add_child(particles)
	particles.emitting = true
	await get_tree().create_timer(1.1).timeout
	if is_instance_valid(particles):
		particles.queue_free()


func burst(pos: Vector3, color: Color, amount := 28) -> void:
	var particles := CPUParticles3D.new()
	particles.amount = amount
	particles.lifetime = 0.9
	particles.one_shot = true
	particles.explosiveness = 0.95
	particles.direction = Vector3(0, 1, 0)
	particles.spread = 70.0
	particles.initial_velocity_min = 1.0
	particles.initial_velocity_max = 3.0
	particles.gravity = Vector3(0, -6.0, 0)
	particles.scale_amount_min = 0.5
	particles.scale_amount_max = 1.2
	particles.color = color
	var qm := QuadMesh.new()
	qm.size = Vector2(0.06, 0.06)
	var pm := StandardMaterial3D.new()
	pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	pm.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	pm.albedo_texture = _soft_tex
	pm.albedo_color = color
	qm.material = pm
	particles.mesh = qm
	particles.position = pos
	add_child(particles)
	particles.emitting = true
	await get_tree().create_timer(1.2).timeout
	if is_instance_valid(particles):
		particles.queue_free()


func celebrate_merge(pos: Vector3, color: Color) -> void:
	for i in 3:
		var ghost := MeshInstance3D.new()
		ghost.mesh = coin_mesh
		ghost.scale = Vector3(1.10, 1.10, 1.10)
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(color, 0.95)
		mat.metallic = 0.92
		mat.roughness = 0.18
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		ghost.material_override = mat
		ghost.position = pos + Vector3((i - 1) * 0.24, 0.2, 0)
		add_child(ghost)
		var tw := create_tween().set_parallel(true)
		tw.tween_property(ghost, "position", ghost.position + Vector3((i - 1) * 0.28, 1.35 + i * 0.18, 0.15), 0.8).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		tw.tween_property(ghost, "scale", Vector3(0.18, 0.18, 0.18), 0.8)
		tw.tween_property(ghost, "rotation", Vector3(0.0, 3.0 + i, 0.3), 0.8)
		tw.tween_property(mat, "albedo_color:a", 0.0, 0.8)
		tw.chain().tween_callback(ghost.queue_free)


func deal_drop(filled: Array, logic: GameLogic) -> void:
	for si in filled:
		var slot: Dictionary = logic.slots[int(si)]
		if slot["coins"].is_empty():
			continue
		var top: Dictionary = slot["coins"][slot["coins"].size() - 1]
		var ghost := MeshInstance3D.new()
		ghost.mesh = coin_mesh
		ghost.scale = Vector3(1.10, 1.10, 1.10)
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(theme_data.get("coins", ["#ffffff"])[int(top["c"])]).darkened(0.15)
		mat.metallic = 0.82
		mat.roughness = 0.25
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		ghost.material_override = mat
		var end: Vector3 = slot_positions[int(si)]
		end.y = BASE_Y + (slot["coins"].size() - 1) * COIN_H
		ghost.position = end + Vector3(0, 1.5, 0)
		add_child(ghost)
		var tw := create_tween()
		tw.tween_property(ghost, "position", end, 0.34).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
		tw.tween_callback(ghost.queue_free)


func ring_wave(pos: Vector3, color: Color) -> void:
	var ring := MeshInstance3D.new()
	var tor := TorusMesh.new()
	tor.inner_radius = 0.54
	tor.outer_radius = 0.6
	tor.rings = 32
	tor.ring_segments = 6
	ring.mesh = tor
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.albedo_color = Color(color, 0.8)
	ring.material_override = m
	ring.position = pos + Vector3(0, 0.15, 0)
	ring.rotation_degrees.x = 90
	ring.scale = Vector3.ONE
	add_child(ring)
	var tw := create_tween().set_parallel(true)
	tw.tween_property(ring, "scale", Vector3(7, 7, 7), 0.65)
	tw.tween_property(m, "albedo_color:a", 0.0, 0.65)
	tw.chain().tween_callback(ring.queue_free)
