# Imported garment attribution

**elvs_hooded_sweat_jacket1** by **Elvaerwyn**, created 17 April 2018.

- Creator/source record: http://www.makehumancommunity.org/node/1450
- Official MakeHuman distribution and credit: https://static.makehumancommunity.org/assets/assetpacks/shirts02.html
- Official download: https://files.makehumancommunity.org/asset_packs/shirts02/shirts02_ccby.zip
- License supplied by the creator and official pack: **CC-BY**. The original `.mhclo` says `# license CC_by`; the original pack metadata says `CC-BY`. We retain that designation rather than inventing a version.
- Included asset: `clothes/elvs_hooded_sweat_jacket1/ladieshoodiedown1.obj`, its original diffuse and normal maps, material definition, and author metadata.

The garment is a fitted women's zip hoodie with the zip closed and hood down. It is not a supplier product, a unisex pullover, or a crewneck.

Brandkit's `elvaerwyn-zip-hoodie.glb` converts the original OBJ to metres and centres it at the hem. glTF export triangulates the original quads and splits vertices at existing UV seams. Original mesh positions and UVs are retained; no garment geometry is added. Smooth normals and a PBR material replace the MakeHuman material. Original diffuse and normal maps are embedded. Runtime colour previews desaturate and expose the original dark-blue diffuse pixels before applying the selected tint. Brand artwork is projected onto the original surface.

The original PNG thumbnail is preserved. The catalogue uses WebP renders of the three converted garments from `scripts/garment-previews.mjs`. Original source files and their SHA-256 hashes are retained in `assets/apparel/elvaerwyn-zip-hoodie/SOURCE.json`. The reproducible conversion script is `scripts/convert-apparel-asset.py` (Blender 4.3.2).

## Polo and crew-neck T-shirt

Both source garment records (`.mhclo`) specify **CC0** in MakeHuman Community's
[Shirts 01](https://static.makehumancommunity.org/assets/assetpacks/shirts01.html)
[CC0 archive](https://files.makehumancommunity.org/asset_packs/shirts01/shirts01_cc0.zip).
The archive SHA-256 is `a5a723b0e84a109bb190fcfeac7f1de4138d875da3e30fe5b3340eac9f38bcd3`.

| Author | Source folder under clothes/ | Converted GLB | SHA-256 |
| --- | --- | --- | --- |
| Namuhekam | namuhekam_male_polo_shirt | namuhekam-polo.glb | c4c5c49e36f6cc79bb0866b63de8a4f403a0b50fde911c84d204588378b2aa3f |
| MakeHuman, edited by Elvaerwyn | elvs_crude_t-shirt_male | elvaerwyn-tee.glb | 4eb1670890a97b2af36bbb5b72a66c6615d251fbad572516f410ac579719b7a4 |

Run `blender -b -P scripts/convert-shirts.py -- /path/to/shirts01_cc0.zip` with Blender 4.3.2.
The script preserves the source geometry and UVs, converts decimetres to metres, centres
at the hem, smooths normals and embeds the diffuse map (polo reduced to 1024 px).
The GLBs carry source OBJ hashes. Brandkit tints the maps at runtime.
