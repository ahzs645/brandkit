"""Run blender -b -t 2 -P scripts/convert-shirts.py -- /path/to/shirts01_cc0.zip
Source and licence records are in public/models/apparel/NOTICES.md.
"""
import hashlib
from pathlib import Path
import sys
import tempfile
from zipfile import ZipFile

import bpy

archive = Path(sys.argv[sys.argv.index('--') + 1])
assert hashlib.sha256(archive.read_bytes()).hexdigest() == 'a5a723b0e84a109bb190fcfeac7f1de4138d875da3e30fe5b3340eac9f38bcd3'
output = Path(__file__).resolve().parents[1] / 'public/models/apparel'


def convert(folder, obj, diffuse, name, author):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with ZipFile(archive) as pack, tempfile.TemporaryDirectory() as tmp:
        prefix = 'clothes/' + folder + '/'
        assert b'license cc0' in pack.read(prefix + folder + '.mhclo').lower().replace(b':', b'')
        path = pack.extract(prefix + obj, tmp)
        bpy.ops.wm.obj_import(filepath=path, forward_axis='NEGATIVE_Z', up_axis='Y')
        garment, = bpy.context.selected_objects
        garment.name = name
        garment['assetId'] = name + '-v1'
        garment['author'] = author
        garment['license'] = 'CC0'
        garment['source'] = 'https://static.makehumancommunity.org/assets/assetpacks/shirts01.html'
        garment['sourceObjSha256'] = hashlib.sha256(Path(path).read_bytes()).hexdigest()
        # MakeHuman uses decimetres. Centre the original mesh at its hem.
        coords = [garment.matrix_world @ v.co for v in garment.data.vertices]
        garment.scale = (0.1, 0.1, 0.1)
        garment.location = (-(min(v.x for v in coords) + max(v.x for v in coords)) * .05,
                            0, -min(v.z for v in coords) * .1)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        for face in garment.data.polygons:
            face.use_smooth = True
        fabric = bpy.data.materials.new('Fabric')
        fabric.use_nodes = True
        nodes = fabric.node_tree.nodes
        image = nodes.new('ShaderNodeTexImage')
        image.image = bpy.data.images.load(pack.extract(prefix + diffuse, tmp))
        if image.image.size[0] > 1024:
            image.image.scale(1024, 1024)
            image.image.pack()
        fabric.node_tree.links.new(image.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])
        garment.data.materials.clear()
        garment.data.materials.append(fabric)
        bpy.ops.export_scene.gltf(filepath=str(output / (name + '.glb')), export_format='GLB',
                                  use_selection=True, export_extras=True, export_yup=True)


convert('namuhekam_male_polo_shirt', 'Polo_t-shirt.obj', 'Polo_Base_Color.png', 'namuhekam-polo', 'Namuhekam')
convert('elvs_crude_t-shirt_male', 'crude_male_shirt.obj', 'crude_male_tex.png', 'elvaerwyn-tee', 'MakeHuman / Elvaerwyn')
