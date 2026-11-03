"""Blender'dan oyun sprite'ı: 3B model (ya da kodla kurulan basit şekil) → toon gölgeli, şeffaf PNG.
Kullanım: /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender-sprite.py -- <çıktı.png> [boyut=512] [renk=#ff4d6d]
Kendi modelini yüklemek için: --model yol.glb. Model yoksa örnek bir kristal/orb kurulur.
Neden: 3B'den render edilen sprite'lar tutarlı ışık/gölge verir, "yapay zekâ pikseli" izi taşımaz, tamamen bize aittir."""
import bpy, sys, math
from mathutils import Vector

arg = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
cikti = arg[0] if arg else "/tmp/sprite.png"
boyut = int(arg[1]) if len(arg) > 1 else 512
hexr = (arg[2] if len(arg) > 2 else "#ff4d6d").lstrip("#")
renk = tuple(int(hexr[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1,)
model = arg[arg.index("--model") + 1] if "--model" in arg else None

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
for ad in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):  # Blender sürümüne göre
    try:
        sc.render.engine = ad; break
    except TypeError:
        pass
sc.render.resolution_x = sc.render.resolution_y = boyut
sc.render.film_transparent = True
try:
    sc.eevee.taa_render_samples = 128  # toon sınırındaki gren azalsın
except Exception:
    pass
sc.view_settings.view_transform = "Standard"  # renkler birebir kalsın (AgX soldurur)
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"

if model:
    bpy.ops.import_scene.gltf(filepath=model)
    nesne = [o for o in bpy.context.scene.objects if o.type == "MESH"]
else:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1)
    o = bpy.context.object
    bpy.ops.object.shade_smooth()
    o.scale = (0.85, 0.85, 1.2)
    nesne = [o]

# Toon (cel) malzeme: ışık eşiğiyle 3 kademeli gölge + koyu kenar çizgisi
mat = bpy.data.materials.new("toon"); mat.use_nodes = True
n = mat.node_tree.nodes; l = mat.node_tree.links
for x in list(n): n.remove(x)
cikis = n.new("ShaderNodeOutputMaterial")
diff = n.new("ShaderNodeBsdfDiffuse"); s2r = n.new("ShaderNodeShaderToRGB")
rmp = n.new("ShaderNodeValToRGB"); rmp.color_ramp.interpolation = "CONSTANT"
rmp.color_ramp.elements[0].position = 0.0; rmp.color_ramp.elements[0].color = tuple(c * 0.35 for c in renk[:3]) + (1,)
e1 = rmp.color_ramp.elements.new(0.22); e1.color = tuple(c * 0.7 for c in renk[:3]) + (1,)
e2 = rmp.color_ramp.elements.new(0.5); e2.color = renk
diff.inputs["Color"].default_value = (1, 1, 1, 1)
l.new(diff.outputs["BSDF"], s2r.inputs["Shader"]); l.new(s2r.outputs["Color"], rmp.inputs["Fac"])
emis = n.new("ShaderNodeEmission"); l.new(rmp.outputs["Color"], emis.inputs["Color"]); l.new(emis.outputs["Emission"], cikis.inputs["Surface"])
for o in nesne:
    o.data.materials.clear(); o.data.materials.append(mat)
    # kenar çizgisi: ters normalli şişirilmiş kabuk
    mod = o.modifiers.new("kabuk", "SOLIDIFY"); mod.thickness = 0.04; mod.offset = 1; mod.use_flip_normals = True; mod.material_offset = 1
    km = bpy.data.materials.new("kenar"); km.use_nodes = True
    km.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.03, 0.03, 0.06, 1)
    km.use_backface_culling = True
    o.data.materials.append(km)

bpy.ops.object.light_add(type="SUN", location=(3, -3, 5)); bpy.context.object.rotation_euler = (math.radians(50), 0, math.radians(35)); bpy.context.object.data.energy = 4
bpy.ops.object.camera_add(location=(0, -6, 2.2)); cam = bpy.context.object
cam.data.type = "ORTHO"; cam.data.ortho_scale = 3.4
cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
sc.camera = cam
sc.render.filepath = cikti
bpy.ops.render.render(write_still=True)
print("SPRITE_TAMAM", cikti)
