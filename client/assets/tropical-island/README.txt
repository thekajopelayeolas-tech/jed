Tropical island
===============

Made with the 3D Builder in Reactify Asset Studio.

Your world is 32 x 32 tiles. Every tile is 1 unit wide and
every height level is 0.5 units tall, so 1 unit = 1 metre in most 3D tools.

WHAT'S INSIDE
-------------
world.glb           Your whole world as a 3D model (glTF binary).
world.json          Your world's map data, so code can read it.
heightmap.png       One pixel per tile. White = tall, black = low.
photo.png           A picture of your world.
threejs/index.html  A web page that shows world.glb in 3D.

OPEN IT IN A 3D TOOL
--------------------
Blender:   File > Import > glTF 2.0 (.glb/.gltf) and pick world.glb.
Godot 4:   Drag world.glb into your project's FileSystem, then into a scene.
Unity:     Install the glTFast package, then drag world.glb into Assets.
Windows:   Double-click world.glb to open it in 3D Viewer.
Online:    Drop world.glb on https://gltf-viewer.donmccurdy.com

SEE IT IN A WEB PAGE (Three.js)
-------------------------------
Browsers won't load files straight from your disk, so run a tiny web
server in this folder first:
    python -m http.server 8000
then open http://localhost:8000/threejs/ in your browser.

USE THE MAP DATA IN CODE
------------------------
world.json has:
  cols, rows      size of the grid
  heights[i]      height in levels of tile i (i = z * cols + x)
  tiles[i]        tile kind of tile i (see the list below)
  props           things: kind, x, z (in tiles), turn (x 45 degrees), scale
  waterLevel      water fills tiles lower than this

Tile kinds:
  0: Grass
  1: Dirt
  2: Sand
  3: Stone
  4: Snow
  5: Lava
  6: Path
  7: Planks
  8: Brick
  9: Ice
  10: Forest floor
  11: Red rock
  12: Gold
  13: Crystal
  14: Road
  15: Candy
  16: Dry grass
  17: Sea floor
  18: Coral reef
  19: Sea grass
  20: Space rock

Things in this world:
  Palm tree: 23
  Rock: 7
  Bush: 9
  Flowers: 13
  Round tree: 5
  Alex: 1
  Sam: 1
  Jamie: 1
  Riley: 1
  Casey: 1
  Jordan: 1
  Taylor: 1
  Morgan: 1
  Robin: 1
  Charlie: 1
  Quinn: 1
  Avery: 1
  Rowan: 1
  Sky: 1
  Kai: 1
  Remy: 1
  Max: 1
  Leo: 1
  Zara: 1
  Emma: 1
  Nia: 1
  Omar: 1
  Priya: 1
  Theo: 1
  Mei: 1
  Diego: 1
  Ava: 1
  Kofi: 1
  Shield rectangle: 1
  Cat: 1
  Dog: 1
  Bunny: 1
  Bear: 1
  Panda: 1
  Pig: 1
  Cow: 1
  Sheep: 1
  Fox: 1
  Elephant: 1
  Mouse: 1
  Lion: 1
  Turtle: 1
  Frog: 1
  Duck: 1
  Chick: 1
  Goldfish: 1
  Tiger: 1
  Zebra: 1
  Giraffe: 1
  Horse: 1
  Parrot: 1
  Blue tang: 1
  Clownfish: 1
  Dolphin: 1
  Hoe: 1
  Shovel: 1
  Anvil: 1
  Workbench: 1
  Axe: 1
  Pickaxe: 1
  Car sedan: 1
  Speedboat (b): 1
  Rowing boat: 1
  Sword: 1
  Spear: 1
  Chair (C): 1
  Bed single (B): 1
  Bed double (B): 1
