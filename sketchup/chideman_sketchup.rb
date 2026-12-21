# encoding: UTF-8
# پل رفت‌وبرگشت «چیدمان» و اسکچ‌آپ (نسخه ۱)
#
# روش استفاده در اسکچ‌آپ (نسخه‌ی دسکتاپ):
#   1) Extensions → Developer → Ruby Console
#   2) load 'مسیر/chideman_sketchup.rb'
#   3) از منوی Extensions → «چیدمان» یکی از دو دستور را بزنید:
#        - ورود مدل چیدمان (JSON): فایل JSON خروجی برنامه را باز می‌کند و هر یونیت را
#          یک گروه جدا با نام خودش می‌سازد؛ داخل هر یونیت قطعات (کف، سقف، بغل، درب...) گروه جدا هستند.
#        - خروجی تغییرات (JSON): هندسه‌ی ویرایش‌شده‌ی هر یونیت (مثل بالای قوسی) را ذخیره می‌کند
#          تا در برنامه از دکمه‌ی «بارگذاری تغییرات اسکچ‌آپ» استفاده شود.
#
# نکته: هر گروه یونیت یک شناسه‌ی ثابت در AttributeDictionary با نام Chideman دارد؛
# پس حتی اگر نام گروه را عوض کنید یا جابه‌جا/چرخانید، تغییرات به همان یونیت برمی‌گردد.
require 'json'

module ChidemanSketchup
  FORMAT = 'chideman-sketchup'.freeze
  EDITS_FORMAT = 'chideman-sketchup-edits'.freeze
  UNIT_ID_KEY = 'Chideman'.freeze
  MM_PER_INCH = 25.4

  def self.inch(mm)
    mm.to_f / MM_PER_INCH
  end

  def self.mm(inches)
    inches.to_f * MM_PER_INCH
  end

  # سه‌بعدی برنامه: X راست، Y بالا، Z عمق (میلی‌متر)
  # اسکچ‌آپ: X راست، Y عمق، Z بالا (اینچ) → نگاشت (x, -z, y)
  def self.world_point(x, y, z)
    Geom::Point3d.new(inch(x), inch(-z), inch(y))
  end

  def self.world_vector(x, y, z)
    Geom::Vector3d.new(x.to_f, -z.to_f, y.to_f)
  end

  def self.material_for(model, color_hex)
    hex = color_hex.to_s.strip
    hex = '#cccccc' unless hex =~ /\A#[0-9a-fA-F]{6}\z/
    hex = hex.downcase
    name = "Chideman #{hex}"
    mat = model.materials[name]
    return mat if mat
    mat = model.materials.add(name)
    mat.color = Sketchup::Color.new(hex[1, 2].to_i(16), hex[3, 2].to_i(16), hex[5, 2].to_i(16))
    mat
  end

  # ---------- ورود مدل (JSON برنامه → گروه‌های اسکچ‌آپ) ----------
  def self.import_model(path = nil)
    if path.nil?
      path = UI.openpanel('انتخاب فایل مدل چیدمان (JSON)', '', 'JSON|*.json||')
      return unless path
    end
    data = JSON.parse(File.read(path, encoding: 'UTF-8'))
    unless data.is_a?(Hash) && [FORMAT, EDITS_FORMAT].include?(data['format'])
      UI.messagebox('این فایل، خروجی مدل چیدمان برای اسکچ‌آپ نیست.')
      return
    end
    units = data['units'].is_a?(Array) ? data['units'] : []
    if units.empty?
      UI.messagebox('هیچ یونیتی در این فایل نیست.')
      return
    end
    model = Sketchup.active_model
    model.start_operation('ورود مدل چیدمان', true)
    begin
      units.each { |u| build_unit(model, u) if u.is_a?(Hash) && u['pieces'].is_a?(Array) }
      model.commit_operation
      puts "Chideman: #{units.size} یونیت وارد شد."
      UI.messagebox("مدل وارد شد (#{units.size} یونیت).\nهر یونیت یک گروه است؛ با دوبار کلیک واردش شوید.")
    rescue StandardError => e
      model.abort_operation
      UI.messagebox("خطا در ورود مدل: #{e.message}")
      raise
    end
  end

  def self.build_unit(model, u)
    origin = Array(u['origin'])
    axes = Array(u['axes'])
    origin_pt = world_point(origin[0].to_f, origin[1].to_f, origin[2].to_f)
    xa = world_vector(axes[0][0].to_f, axes[0][1].to_f, axes[0][2].to_f)
    ya = world_vector(axes[1][0].to_f, axes[1][1].to_f, axes[1][2].to_f)
    za = world_vector(axes[2][0].to_f, axes[2][1].to_f, axes[2][2].to_f)
    grp = model.entities.add_group
    grp.name = (u['name'] || u['id']).to_s
    grp.transformation = Geom::Transformation.axes(origin_pt, xa, ya, za)
    grp.set_attribute(UNIT_ID_KEY, 'unit_id', u['id'].to_s)
    grp.set_attribute(UNIT_ID_KEY, 'format', 1)
    u['pieces'].each do |pc|
      next unless pc.is_a?(Hash) && pc['meshes'].is_a?(Array)
      pg = grp.entities.add_group
      pg.name = (pc['name'] || 'قطعه').to_s
      pc['meshes'].each do |m|
        next unless m.is_a?(Hash)
        fill_mesh(model, pg, m)
      end
    end
  end

  # ساخت وجه‌های اسکچ‌آپ از مش: اگر faces (چندضلعی مثل مستطیل ۴ضلعی) باشد همان‌ها ساخته
  # می‌شود تا هر ورق یک وجه باشد نه دو مثلث؛ قدیمی‌ها که فقط triangles دارند هم پشتیبانی می‌شوند.
  def self.fill_mesh(model, group, m)
    verts = Array(m['vertices']).map(&:to_f)
    tris = Array(m['triangles']).map(&:to_i)
    return if verts.size < 9
    count = verts.size / 3
    polygons = []
    if m['faces'].is_a?(Array)
      m['faces'].each do |pl|
        next unless pl.is_a?(Array) && pl.size >= 3
        ids = pl.map(&:to_i)
        next unless ids.all? { |k| k >= 0 && k < count } && ids.uniq.size == ids.size
        polygons << ids
      end
    end
    if polygons.empty?
      i = 0
      while i + 2 < tris.size
        a = tris[i]
        b = tris[i + 1]
        c = tris[i + 2]
        if [a, b, c].all? { |k| k >= 0 && k < count } && a != b && b != c && a != c
          polygons << [a, b, c]
        end
        i += 3
      end
    end
    return if polygons.empty?

    mesh = Geom::PolygonMesh.new
    indices = Array.new(count)
    count.times do |i|
      pt = Geom::Point3d.new(inch(verts[i * 3]), inch(verts[i * 3 + 1]), inch(verts[i * 3 + 2]))
      indices[i] = mesh.add_point(pt)
    end
    polygons.each { |ids| mesh.add_polygon(*ids.map { |k| indices[k] }) }
    mat = material_for(model, m['color'])
    before = {}
    group.entities.grep(Sketchup::Face).each { |f| before[f.entityID] = true }
    begin
      group.entities.fill_from_mesh(mesh, true, 0)
    rescue StandardError
      polygons.each do |ids|
        pts = ids.map do |k|
          Geom::Point3d.new(inch(verts[k * 3]), inch(verts[k * 3 + 1]), inch(verts[k * 3 + 2]))
        end
        group.entities.add_face(pts)
      end
    end
    group.entities.grep(Sketchup::Face).each do |f|
      next if before[f.entityID]
      next unless f.material.nil?
      f.material = mat
      f.back_material = mat
    end
  end

  # ---------- خروجی تغییرات (گروه‌های اسکچ‌آپ → JSON برنامه) ----------
  def self.export_edits(path = nil)
    model = Sketchup.active_model
    units = []
    model.entities.grep(Sketchup::Group).each do |g|
      id = g.get_attribute(UNIT_ID_KEY, 'unit_id')
      next if id.nil? || id.to_s.empty?
      pieces = {}
      collect_entities(g.entities, Geom::Transformation.new, nil, nil, pieces, g.name.to_s)
      piece_list = []
      pieces.each_value do |piece|
        meshes = []
        piece[:colors].each do |hex, data|
          next if data[:triangles].empty?
          meshes << {
            'color' => hex,
            'vertices' => data[:vertices],
            'faces' => data[:faces],
            'triangles' => data[:triangles],
          }
        end
        piece_list << { 'name' => piece[:name], 'meshes' => meshes } unless meshes.empty?
      end
      next if piece_list.empty?
      units << { 'id' => id.to_s, 'name' => g.name.to_s, 'pieces' => piece_list }
    end

    if units.empty?
      UI.messagebox("هیچ گروه یونیتی با شناسه‌ی چیدمان پیدا نشد.\nاول با «ورود مدل چیدمان» فایل JSON برنامه را باز کنید.")
      return
    end
    if path.nil?
      path = UI.savepanel('ذخیره تغییرات اسکچ‌آپ', '', 'chideman-edits.json')
      return unless path
    end
    payload = { 'format' => EDITS_FORMAT, 'version' => 1, 'units' => units }
    File.write(path, JSON.generate(payload), encoding: 'UTF-8')
    puts "Chideman: تغییرات #{units.size} یونیت ذخیره شد: #{path}"
    UI.messagebox("فایل تغییرات ساخته شد (#{units.size} یونیت):\n#{path}\nدر برنامه: نمای سه‌بعدی → «بارگذاری تغییرات اسکچ‌آپ (JSON)».")
    path
  end

  # پیمایش داخل گروه یونیت؛ هر گروه/کامپوننتِ سطح اول داخل یونیت یک قطعه‌ی جداست
  # (حتی اگر چند قطعه نام یکسان داشته باشند، مثل بغل‌های کشوها) — کلید قطعه = شناسه‌ی خود شیء
  def self.collect_entities(entities, tr, piece_key, piece_name, pieces, unit_name)
    entities.each do |e|
      case e
      when Sketchup::Face
        key = piece_key || '__unit__'
        name = piece_name || unit_name
        add_face(e, tr, key, name, pieces)
      when Sketchup::Group
        n = e.name.to_s.strip
        n = piece_name if n.empty?
        n = unit_name if n.nil? || n.empty?
        if piece_key.nil?
          collect_entities(e.entities, tr * e.transformation, "g#{e.entityID}", n, pieces, unit_name)
        else
          collect_entities(e.entities, tr * e.transformation, piece_key, piece_name, pieces, unit_name)
        end
      when Sketchup::ComponentInstance
        n = e.name.to_s.strip
        n = e.definition.name.to_s.strip if n.empty?
        n = piece_name if n.empty?
        n = unit_name if n.nil? || n.empty?
        if piece_key.nil?
          collect_entities(e.definition.entities, tr * e.transformation, "c#{e.entityID}", n, pieces, unit_name)
        else
          collect_entities(e.definition.entities, tr * e.transformation, piece_key, piece_name, pieces, unit_name)
        end
      end
    end
  end

  def self.add_face(face, tr, piece_key, piece_name, pieces)
    color = face.material ? face.material.color : (face.back_material ? face.back_material.color : nil)
    hex = color ? format('#%02x%02x%02x', color.red, color.green, color.blue) : '#cccccc'
    loop_pts = face.outer_loop.vertices.map { |v| tr * v.position }
    return if loop_pts.size < 3
    nrm = tr * face.normal
    nrm = Geom::Vector3d.new(0, 0, 1) if nrm.length < 1e-9
    tri_idx = triangulate(loop_pts, nrm)
    return if tri_idx.empty?
    piece = (pieces[piece_key] ||= { name: piece_name, colors: {} })
    data = (piece[:colors][hex] ||= { vertices: [], triangles: [], faces: [], count: 0 })
    base = data[:count]
    loop_pts.each do |pt|
      data[:vertices] << mm(pt.x).round(2) << mm(pt.y).round(2) << mm(pt.z).round(2)
    end
    data[:count] += loop_pts.size
    data[:faces] << (0...loop_pts.size).map { |k| base + k }
    tri_idx.each { |a, b, c| data[:triangles] << (base + a) << (base + b) << (base + c) }
  end

  # مثلث‌بندی چندضلعی مقعر با «برش گوش» (ear clipping) روی صفحه‌ی خود وجه
  def self.triangulate(points, normal)
    pts = points.map { |p| Geom::Point3d.new(p.x, p.y, p.z) }
    dedup = []
    pts.each { |p| dedup << p if dedup.empty? || dedup.last.distance(p) > 1e-4 }
    dedup.pop if dedup.size > 1 && dedup.first.distance(dedup.last) < 1e-4
    pts = dedup
    n = pts.size
    return [] if n < 3
    return [[0, 1, 2]] if n == 3

    nv = Geom::Vector3d.new(normal.x, normal.y, normal.z)
    nv.normalize!
    ref = nv.z.abs < 0.9 ? Geom::Vector3d.new(0, 0, 1) : Geom::Vector3d.new(1, 0, 0)
    ux = ref.cross(nv)
    ux.normalize!
    uy = nv.cross(ux)
    uy.normalize!
    p0 = pts[0]
    flat = pts.map do |p|
      d = Geom::Vector3d.new(p.x - p0.x, p.y - p0.y, p.z - p0.z)
      [d.dot(ux), d.dot(uy)]
    end
    area = 0.0
    n.times do |i|
      j = (i + 1) % n
      area += flat[i][0] * flat[j][1] - flat[j][0] * flat[i][1]
    end
    idx = (0...n).to_a
    idx.reverse! if area < 0
    tris = []
    guard = 0
    limit = n * n * 2 + 10
    while idx.size > 3 && guard < limit
      guard += 1
      found = false
      idx.size.times do |k|
        i0 = idx[(k - 1) % idx.size]
        i1 = idx[k]
        i2 = idx[(k + 1) % idx.size]
        a = flat[i0]
        b = flat[i1]
        c = flat[i2]
        cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        next if cross <= 1e-9
        inside = false
        idx.each do |q|
          next if q == i0 || q == i1 || q == i2
          inside = true if point_in_triangle?(flat[q], a, b, c)
        end
        next if inside
        tris << [i0, i1, i2]
        idx.delete_at(k)
        found = true
        break
      end
      break unless found
    end
    if idx.size == 3
      tris << [idx[0], idx[1], idx[2]]
    elsif idx.size > 3
      (1...(idx.size - 1)).each { |k| tris << [idx[0], idx[k], idx[k + 1]] }
    end
    tris
  end

  def self.point_in_triangle?(p, a, b, c)
    d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1])
    d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1])
    d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1])
    neg = d1 < 0 || d2 < 0 || d3 < 0
    pos = d1 > 0 || d2 > 0 || d3 > 0
    !(neg && pos)
  end

  unless @menu_loaded
    @menu_loaded = true
    begin
      menu = UI.menu('Extensions').add_submenu('چیدمان')
      menu.add_item('ورود مدل چیدمان (JSON)') { ChidemanSketchup.import_model }
      menu.add_item('خروجی تغییرات (JSON)') { ChidemanSketchup.export_edits }
    rescue StandardError => e
      puts "Chideman: منو ساخته نشد (#{e.message})؛ از کنسول Ruby استفاده کنید: ChidemanSketchup.import_model / export_edits"
    end
  end
end
