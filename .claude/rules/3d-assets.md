# 3D assets

Apply these to every new 3D asset or scene (three.js or rendered), unless the
brief asks for a flat, cartoon or low-poly look. A vague ask such as "make it
epic" or "make it look good" means this list.

1. **Displacement**: real relief in terrain and large surfaces (flat hills become mountains).
2. **Normal mapping**: fine edges such as scales, cracks and grain.
3. **Roughness**: vary it per material (wet rock shines, dry rock does not).
4. **Ambient occlusion**: darken cracks and contact points.
5. **Soft shadows**: ground every object.
6. **Subsurface scattering**: light glows through thin parts (wings, leaves, ears).
7. **Volumetric fog**: depth and light shafts.
8. **Depth of field**: blur what the viewer should not look at.
9. **Motion blur**: only on fast movement.
10. **Bloom**: fire, sun and other bright emitters.

## How to apply

- The words are not enough on their own. Model the shapes too: silhouette,
  horns, spikes, rock layers, not primitives stuck together.
- Add them one at a time and screenshot after each, so a broken or invisible
  effect gets noticed.
- 8, 9 and 10 are camera effects. For a single exported model (GLB or a cutout
  image), skip them and keep 2 to 6.
- On the web, check frame rate on a phone-sized viewport. Drop volumetric fog,
  depth of field and motion blur first if it stutters.
- Honour `prefers-reduced-motion`.

Source: Instagram reel by kaivo_edits, https://www.instagram.com/reel/Dhbl78iB7Tn/
