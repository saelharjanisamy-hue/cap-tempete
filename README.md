Cap Tempete : jeu statique, aucun build. Ouvrir index.html via un serveur web.
Modeles 3D CC0 : Quaternius, Kenney.

## Sons
Le dossier `audio/` contient les bruitages, ambiances, voix et musiques du jeu. Les originaux (`audio/src/`) ont été générés une seule fois avec ElevenLabs, puis allégés par `outils/audio.py`. Le jeu ne contacte aucun service : il lit ces fichiers, et aucune clé n'est présente dans le code.

## Armes

23 armes à feu en six familles (4 pistolets, 5 fusils d'assaut, 4 fusils à pompe, 4 fusils de précision, 3 mitraillettes, 3 armes lourdes), la pioche, et trois objets à lancer (grenade, fumigène, charge collante).

- `armes.js` : caractéristiques de jeu (dégâts, cadence, portée, dispersion, recul, chargeur, munitions, famille, son). Aucun affichage : utilisable dans Node.
- `armesvue.js` : modèles 3D fabriqués par le code (profils chanfreinés, tubes, pièces séparées corps / chargeur / pièce mobile), version simplifiée pour les armes au sol et tenues de loin, animations de tir, de rechargement et d'inspection.
- Noms et dessins originaux ; aucun fichier de modèle extérieur. Recherche faite de modèles libres (CC0) : les seuls joignables depuis l'environnement de travail étaient des packs très peu détaillés (Quaternius « Animated Guns », Kenney « Blaster Kit »), moins fins que les modèles du jeu, donc non retenus.
- Touches : `T` inspecter l'arme, `X` changer d'objet à lancer (grenade, fumigène, charge), `G` lancer. À la manette et au doigt, l'objet suivant est pris tout seul quand le précédent est épuisé ; l'inspection se lance seule après une dizaine de secondes sans bouger.

## Véhicules

Neuf véhicules originaux (aucune marque réelle) : Vipère GT, Aurore S, Lagune, Cormoran, Bélier, Chamois, Frelon, Pélican, Mastodonte. Aucun modèle importé : faute de modèle CC0 utilisable, les carrosseries sont construites par le code (`vehiculesvue.js`, surfaces galbées par sections, trois niveaux de détail) ; la conduite, les dégâts, l'essence et les robots au volant sont dans `vehicules.js`. Commandes à bord : gâchettes ou Z/S pour accélérer et freiner, saut pour le frein à main, K ou L3 klaxon, L ou bas phares, A/Q ou Y siège, V ou R3 vue, E ou X sortir. Les pompes des stations font le plein à l'arrêt, les garages réparent. Les sons de moteur, klaxon, portière et pneu sont synthétisés ; tôle et vitres réutilisent `impact_metal` et `casse`.

## Crédits

- Textures de matières (`tex-couleur.jpg`, `tex-relief.jpg`) : Poly Haven (polyhaven.com), licence CC0. Jeux utilisés : painted_plaster_wall, brick_wall_001, brown_planks_09, clay_roof_tiles_02, concrete_wall_008, metal_plate_02, rusty_painted_metal, bark_brown_02, leafy_grass, rock_face, coast_sand_01, asphalt_02, denim_fabric. Réduites à 512 px et regroupées en deux planches.

### Végétation, rochers et sols (dossier `zone/v/` et `zone/`)

Tout vient de [Poly Haven](https://polyhaven.com), licence CC0 (vérifiée sur la fiche de chaque modèle), allégé pour le téléphone par `outils/vegetal.mjs` (arbres : feuillage regroupé en grappes peintes depuis la vraie texture de feuille, bois simplifié, deux niveaux de détail) :

- Arbres : island_tree_01, island_tree_02, island_tree_03, tree_small_02, jacaranda_tree, fir_tree_01, fir_sapling_medium, pine_sapling_small, fir_sapling.
- Buissons et plantes : shrub_02, shrub_04, grass_medium_02, weed_plant_02, dandelion_01, flower_ursinia, periwinkle_plant, calathea_orbifolia_01, nettle_plant (en plus de fern_02, flower_gazania, shrub_03, grass_medium_01 déjà présents).
- Rochers, souches, bois mort : rock_07, rock_09, namaqualand_boulder_03, rock_moss_set_01, tree_stump_01, dead_tree_trunk.
- Caisses : wooden_crate_01, wooden_crate_02, old_military_crate.
- Sols ajoutés à `tex-couleur.jpg` / `tex-relief.jpg` par `outils/textures_sol.py` : forest_leaves_04 (litière), dirt_floor (terre), cobblestone_floor_08 (pavés), ganges_river_pebbles (galets).

Pas de palmier, de champignon ni de voiture utilisable en CC0 sur Poly Haven : les palmiers et les voitures restent fabriqués par le code.

### Personnages et animations (dossier `modeles/`)

Corps, visages, coiffures, squelette et animations de [Quaternius](https://quaternius.com), licence CC0 1.0 (domaine public ; le fichier `License_Standard.txt` du paquet le confirme : « CC0 1.0 Universal … Models by @Quaternius ») :
- *Universal Base Characters [Standard]* : corps homme et femme, yeux, sourcils, coiffures (Long, Buns, Buzzed, SimpleParted, Beard), textures de couleur et de relief ;
- *Universal Animation Library 1 et 2* : 59 animations reprises (attente, marche, course, sprint, pas de côté, accroupi, saut, réception, glissade, escalade, ramassage, victoire, mort, zombies…).

Les paquets ont été pris sur des copies publiques (version GitHub `WaviestSun/atelier-packs` pour les corps, dépôt `tilakpatell/tilakverse-assets` pour les animations), puis convertis par `outils/humains.py` en un seul fichier `modeles/humains.bin` (maillages, squelette de 65 os, animations échantillonnées à 30 images par seconde) et quatre images (`homme.jpg`, `femme.jpg` et leurs reliefs `_n.jpg`). Vêtements, gilets, sacs, casques et accessoires sont fabriqués par le jeu (`humains.js`, `equipement.js`, `heros.js`).

### Zone de référence de Fort-Corail (dossier `zone/`)

Modèles 3D et textures de [Poly Haven](https://polyhaven.com) (licence CC0 1.0, domaine public), téléchargés en 1k par `api.polyhaven.com`, puis allégés (maillages simplifiés, textures réduites, fichiers GLB) :
`modular_urban_apartments_facade` (modules de façade : `kit-murs.glb`, `kit-baies.glb`), `street_lamp_01`, `island_tree_02`, `tree_small_02`, `shrub_03`, `fern_02`, `flower_gazania`, `grass_medium_01`, `CoffeeCart_01`, `outdoor_table_chair_set_01`, `planter_box_01`, `metal_trash_can`, `fire_hydrant`, `utility_box_01`, `water_manhole_cover`, `concrete_road_barrier`, `Barrel_01`, `cardboard_box_01`, `covered_car`, `metal_tool_chest`, `potted_plant_02`, `CashRegister_01`, `Shelf_01`, `Sofa_01`, `WoodenTable_01`, `metal_office_desk`, `rollershutter_door`, `painted_wooden_bench`, `street_lamp_02`.
Chargeur : `lib/GLTFLoader.js`, `lib/BufferGeometryUtils.js`, `lib/SkeletonUtils.js`, copiés du paquet npm `three` 0.188.0 (licence MIT).
