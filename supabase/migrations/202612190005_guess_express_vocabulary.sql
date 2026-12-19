begin;

-- Add 400 new prompts in each tier. Keep all 132 original prompts and their definitions.
update safari_private.guess_express_prompts set difficulty = 'medium' where word = 'jellyfish';

insert into safari_private.guess_express_prompts (word, difficulty)
select word, 'easy'
from regexp_split_to_table($easy$
Carrot
Comb
Mug
Backpack
Mitten
Traffic cone
Watering can
table
crayon
paper
ruler
glue stick
chalk
notebook
lunch box
desk
blackboard
stamp
paper clip
sticker
gift
ribbon
sign
bell
pear
lime
plum
grapes
blueberry
raspberry
blackberry
mango
coconut
kiwi
avocado
apricot
cantaloupe
fig
papaya
onion
garlic
potato
corn
broccoli
cauliflower
cabbage
lettuce
peas
spinach
radish
beet
pepper
chili pepper
eggplant
cucumber
pickle
zucchini
celery
sweet potato
pie
bread
toast
butter
cheese
egg
hot dog
burger
sandwich
burrito
pancake
waffle
popcorn
pretzel
lollipop
candy cane
fork
knife
plate
bowl
straw
bottle
jug
teapot
kettle
pot
frying pan
spatula
cutting board
rolling pin
oven mitt
napkin
salt shaker
soap
sponge
roof
fence
gate
chimney
stairs
bed
pillow
blanket
sofa
rug
light switch
mirror
bookshelf
dresser
drawer
closet
alarm clock
picture frame
doormat
bathtub
shower
sink
toilet
hairbrush
shampoo
tissue box
trash can
mop
bucket
dustpan
vacuum
washing machine
dryer
hangers
clothespin
rubber duck
plunger
shoe
boot
sandal
slipper
sneaker
shirt
sweater
jacket
coat
skirt
pants
shorts
scarf
glove
baseball cap
belt
tie
watch
ear
nose
mouth
tongue
tooth
hand
thumb
finger
foot
toe
knee
arm
leg
shoulder
hair
eyebrow
beard
mustache
braid
ponytail
freckles
smile
gorilla
donkey
cow
goat
mouse
rat
hamster
raccoon
fox
wolf
deer
goose
chicken
rooster
turkey
peacock
flamingo
swan
pelican
sparrow
pigeon
toucan
woodpecker
hummingbird
seagull
crow
dove
robin
canary
lobster
shrimp
seahorse
starfish
clam
oyster
coral
seal
walrus
crocodile
alligator
chameleon
goldfish
ant
slug
worm
caterpillar
ladybug
beetle
grasshopper
dragonfly
mosquito
fly
moth
cricket
centipede
bumblebee
wasp
scorpion
termite
stick bug
rain
wind
fog
ice
snowflake
icicle
snowball
puddle
wave
ocean
river
lake
pond
island
hill
rock
sand
cave
meadow
rose
tulip
daisy
sunflower
dandelion
acorn
pinecone
berry
twig
branch
log
stump
vine
moss
grass
bamboo
fern
clover
seed
basketball
football
tennis ball
volleyball
golf ball
tennis racket
hockey stick
jump rope
hula hoop
sled
surfboard
helmet
whistle
trophy
medal
dice
domino
puzzle piece
nail
saw
drill
wrench
pliers
bolt
nut
ladder
toolbox
measuring tape
paint roller
paint can
shovel
rake
garden hose
wheelbarrow
flower pot
campfire
flashlight
truck
van
taxi
police car
fire truck
ambulance
school bus
scooter
motorcycle
canoe
kayak
sailboat
ferry
traffic light
stop sign
road
tunnel
wheel
tire
phone charger
tablet
keyboard
speaker
headphones
radio
television
remote control
battery
light bulb
plug
trumpet
violin
harp
xylophone
tambourine
coin
wallet
purse
necklace
ring
bracelet
magic wand
monster
doll
toy block
yo-yo
spinning top
puppet
paper airplane
turnip
squash
marshmallow
candy
ice cube
juice box
teacup
lunch tray
cherry tomato
chocolate chip
dinner roll
bread slice
whole cucumber
cheese cube
red bean
cracker box
frozen berry
water bottle
salt crystal
cinnamon stick
soap bar
coffee cup
fridge
oven
toaster
bath mat
hand towel
rain boot
swim cap
safety goggles
baseball glove
sand pail
shower curtain
shoe polish
price tag
light pole
chalkboard
toy drum
foam ball
beach towel
wooden spoon
plastic cup
tissue
toilet roll
bread bag
$easy$, E'\n') as word
where word <> '';

insert into safari_private.guess_express_prompts (word, difficulty)
select word, 'medium'
from regexp_split_to_table($medium$
Accordion
Chandelier
Binoculars
Parachute
Windmill
Snow globe
Tightrope walker
Hot-air balloon
Jack-in-the-box
Rotary phone
Sewing machine
Lava lamp
Gumball machine
Cuckoo clock
Unicycle
Telescope
Fire hydrant
Hammock
Fishing rod
Microscope
Vending machine
Paddleboat
Skate ramp
Saxophone
Roller skate
Bird feeder
Cash register
Claw machine
Film projector
marionette
dollhouse
rocking horse
music box
toy train
model airplane
magic set
hourglass
kaleidoscope
pogo stick
typewriter
record player
phonograph
reel of film
slide projector
vinyl record
flip phone
film camera
magnifying glass
garden sprinkler
door knocker
door chain
pocket watch
mantel clock
sundial
carousel
bumper cars
roller coaster
funhouse mirror
carnival tent
prize booth
ice rink
pool table
pinball machine
arcade cabinet
air hockey
dunk tank
trampoline
bouncy castle
ball pit
rope swing
treehouse
zip line
water slide
drawbridge
water tower
clock tower
bell tower
fire station
covered bridge
covered wagon
cable car
funicular
tram
monorail
tugboat
speedboat
lifeboat
rowboat
gondola
catamaran
deep-sea submersible
fire engine ladder
cement mixer
forklift
bulldozer
dump truck
excavator
tow truck
snowplow
street sweeper
garbage truck
ice cream truck
crane truck
flatbed truck
steamroller
moving van
recreational vehicle
caravan trailer
tractor trailer
snowmobile
jet ski
rickshaw
pagoda
igloo
tipi
log cabin
gazebo
wind turbine
greenhouse
barn loft
waterwheel
oil derrick
loading dock
drive-in theater
airport terminal
bus stop shelter
ticket booth
lifeguard tower
beach hut
boardwalk
boat shed
satellite dish
solar panel
observatory dome
thermometer
rain gauge
anemometer
compass
electric meter
star chart
planetarium
spacesuit
space helmet
space probe
satellite
radio tower
railroad crossing
bollard
chain-link fence
revolving door
cymbals
maracas
banjo
ukulele
tuba
trombone
clarinet
bassoon
bagpipes
pan flute
slide whistle
mandolin
cello
double bass
French horn
snare drum
triangle instrument
handbells
conductor
music stand
hockey goalie
ballet dancer
tap dancer
juggler
acrobat
mime
puppeteer
ringmaster
balloon animal
balloon arch
marching band
trombone player
orchestra pit
sound booth
spotlight
theater balcony
dressing room
makeup mirror
mannequin
fitting room
lacrosse stick
badminton racket
table tennis paddle
croquet mallet
hockey puck
curling stone
boxing gloves
balance beam
ski lift
ski goggles
snowboard
ice axe
skipping stone
wetsuit
swim fins
snorkel
diving mask
life jacket
flamingo float
inflatable raft
sleeping bag
camp stove
fire pit
marshmallow skewer
picnic basket
folding chair
folding table
kebab
thermos
canteen
suitcase
rolling suitcase
passport
boarding pass
luggage tag
travel pillow
rain poncho
walking stick
espresso machine
coffee grinder
french press
tea strainer
sugar bowl
egg cup
measuring cup
whisk
colander
grater
pizza cutter
can opener
garlic press
pepper mill
mortar and pestle
salad spinner
blender
food processor
microwave
dishwasher
guacamole bowl
bento box
fortune cookie
gingerbread man
gingerbread house
corn dog
ice cream sundae
banana split
cup of cocoa
bread basket
steamer basket
soup tureen
fondue pot
cake stand
cupcake tower
funnel cake
dumpling basket
macaron
half a baguette
waffle cone
hummingbird feeder
birdbath
birdhouse
beehive
ant hill
spiderweb
cocoon
bird nest
bird cage
cat tree
scratching post
pet carrier
bird perch
rabbit hutch
fish tank
fishbowl
terrarium
reptile tank
horse saddle
horseshoe
alpaca
llama
camel
koala
platypus
wombat
hedgehog
badger
beaver
porcupine
armadillo
anteater
lemur
sloth
tapir
rhinoceros
hippopotamus
yaks
wildebeest
gazelle
moose
manta ray
swordfish
flying fish
pufferfish
anglerfish
whale shark
clownfish
mackerel
salmon
squid
hermit crab
sea urchin
sea cucumber
sand dollar
narwhal
beluga
orca
manatee
eel
hibiscus
lotus flower
water lily
snapdragon
ivy trellis
weeping willow
bonsai tree
apple orchard
cherry blossoms
mossy log
mushroom ring
ladybug on a leaf
butterfly chrysalis
dragonfly wing
wading bird
cattails
vineyard
corn maze
crutches
stethoscope
bandage roll
clipboard
filing cabinet
shopping basket
credit card reader
barber pole
mailbox
mail slot
weighing scale
delivery locker
fire extinguisher
hydrant
sprinkler head
wall safe
ball of yarn
knitting needles
crochet hook
embroidery hoop
pin cushion
safety pin
zipper
thimble
loom
spinning wheel
pottery wheel
clay vase
easel
ink bottle
fountain pen
quill pen
sketchbook
rubber stamp
paint tray
wedding cake
party hat
balloon bouquet
paper lantern
string lights
festive wreath
wishing well
garden arch
beach umbrella
holiday stocking
snow shovel
ski poles
picnic blanket
bathtub caddy
standing fan
ceiling fan
tricycle
water cooler
office chair
$medium$, E'\n') as word
where word <> '';

-- Hard definitions are available privately to the drawer during the turn.
insert into safari_private.guess_express_prompts (word, difficulty, definition)
select split_part(line, '|', 1), 'hard', split_part(line, '|', 2)
from regexp_split_to_table($hard$
silhouette|The dark shape made by a person or object against a bright background.
pendulum|A weight that swings back and forth from a fixed point, like the one in an old clock.
mirage|A trick of the light that can look like water on a hot road.
canopy|An overhead cover, such as the leafy roof formed by the tops of trees.
camouflage|Colors or patterns that help something blend into its surroundings.
scaffolding|A temporary frame that lets workers reach the outside of a building.
periscope|A tube that lets you see over an obstacle, like the water above a submarine.
labyrinth|A maze or winding path with many turns.
avalanche|A large mass of snow that rushes down a mountain slope.
erosion|The gradual wearing away of soil or rock by water, wind, or ice.
ant colony cutaway|A view that shows the chambers and tunnels hidden inside an ant nest.
suspension bridge|A bridge whose deck hangs from long cables stretched between towers.
mechanical watch gears|The small toothed wheels inside a watch that move its hands.
reflection in an astronaut's helmet|An image of the surroundings mirrored in the curved visor of a space helmet.
canal lock|A gated chamber that changes water level to move a boat between different heights.
hot spring terraces|Steplike pools formed as minerals build up where hot spring water flows.
hummingbird feeding in midair|A small bird hovering by a flower while drinking its nectar.
Mars rover|A wheeled explorer sent to drive across the surface of Mars.
iceberg above and below water|A floating mass of ice shown with a small tip above the surface and a larger part below it.
deep-sea hydrothermal vent|An opening in the ocean floor where hot, mineral-rich water flows out.
glassblower shaping a vase|A craftsperson using a long tube to inflate and shape soft, heated glass.
aerial view of a river delta|A view from above of a river branching as it spreads toward a sea or lake.
antique printing press|An older machine that presses inked type or a plate against paper.
pottery kiln|A special oven that heats clay until it becomes hard pottery.
butterfly emerging from a chrysalis|A butterfly coming out of the protective case where it changed from a caterpillar.
cave full of stalactites and stalagmites|A cave with mineral shapes hanging from the ceiling and rising from the floor.
deep-sea anglerfish|A fish that attracts prey using a lure projecting near its mouth.
mosaic floor pattern|A design made by setting many small colored pieces into a floor.
solar eclipse|The Moon passes between Earth and the Sun, blocking all or part of the Sun from view.
ornate carousel horse|A decorated model horse mounted on a pole on a merry-go-round.
ship in a bottle|A miniature sailing ship displayed inside a narrow-necked glass bottle.
grandfather clock|A tall standing clock with a moving weight or pendulum visible inside its case.
steam locomotive|A railway engine that uses steam to drive its wheels.
Venus flytrap|A plant with hinged leaves that can snap shut when triggered by an insect.
fossil excavation|Carefully digging rock or soil away to uncover remains of ancient life.
stained-glass window|A window made of colored pieces of glass arranged into a pattern or picture.
beaver dam|A barrier built across a stream from branches, mud, and other material.
roller coaster loop|A circular stretch of roller coaster track that sends the cars upside down.
lighthouse in a storm|A tower sending out a guiding beam while wind and waves batter the coast.
coral reef|An underwater formation built by coral animals that shelters many kinds of sea life.
afterimage|A shape or color you can still see briefly after looking away from a bright image.
archipelago|A group or chain of islands.
aurora|Colorful bands of light that sometimes appear in the night sky near the poles.
backdrop|The material or scenery behind performers on a stage or behind someone in a photo.
barrier island|A long, narrow island that lies off the coast and helps shelter the mainland.
basalt columns|Tall, roughly polygon-shaped rock pillars formed when some cooling lava cracks.
beacon|A light or signal used to guide people or mark a location.
bottleneck|A narrow point where movement slows because too many things must pass through.
causeway|A raised road or path across low ground or shallow water.
cenote|A natural sinkhole that contains water.
chiaroscuro|The use of strong light and dark shading to make shapes stand out in art.
chrysalis|The protective outer case around a butterfly while it changes from a caterpillar.
cobblestone street|A road paved with small rounded or rough-cut stones.
confluence|The place where two streams or rivers meet.
contrail|A thin cloudlike line that an airplane can leave behind high in the sky.
contour lines|Lines on a map connecting points that are at the same height.
corona|The glowing outer atmosphere of the Sun that can be seen during a total eclipse.
courtyard|An open area surrounded by buildings or walls.
crescent|A narrow curved shape, like the Moon when only a sliver is lit.
cul-de-sac|A street that ends without going through, often with a place to turn around.
dappled shade|A patchwork of light and shadow, like sunlight shining through leaves.
displacement|The movement of water out of the way when an object is placed in it.
driftwood|Wood carried by water and often washed onto a shore.
drought|A long period with much less rain than usual.
eddy|A small swirl that moves differently from the main flow of water or air.
estuary|The coastal area where fresh river water mixes with salt water.
evaporation|The change that happens when liquid turns into vapor.
flotsam|Things floating in the water after falling from a boat or coming from a wreck.
foothills|Low hills at the base of a mountain range.
fossil imprint|A mark in rock that preserves the shape of a long-ago plant or animal.
frost heave|Ground lifting as water in the soil freezes and expands.
funnel cloud|A cone-shaped cloud hanging from a storm that has not reached the ground.
geyser|A hot spring that sometimes shoots water and steam into the air.
glacier|A large body of ice that moves slowly over land.
gorge|A deep, narrow valley with steep sides.
grove|A small group of trees growing together.
habitat|The place and conditions where a plant or animal naturally lives.
haze|Tiny particles in the air that make distant shapes look less clear.
headland|A high stretch of land that juts out into the sea.
headwaters|The streams or springs where a river begins.
horizon|The apparent line where the sky meets the land or water.
inlet|A narrow opening where water reaches into the land.
jetty|A structure that extends into water to guide a channel or protect the shore.
kelp forest|An underwater area filled with tall, tree-like seaweed.
lagoon|A stretch of shallow water separated from a larger body by a barrier.
landslide|A mass of rock or soil suddenly moving down a slope.
levee|A raised bank built to hold back river water.
lichen|A crust or leafy growth on rocks or trees formed by a fungus living with a photosynthetic partner.
low tide|The time when the sea reaches one of its lowest levels along the shore.
mangrove roots|The branching roots of coastal trees, some of which rise above mud and water.
marshland|Wet ground with shallow water and plenty of grasses or reeds.
migration route|A path animals regularly follow when moving between seasonal homes.
monsoon|A seasonal change in winds that can bring a period of heavy rain.
morning dew|Drops of water that form on cool surfaces overnight.
oasis|A fertile place in a desert where water supports plants.
peninsula|A piece of land surrounded by water on most sides and attached to a larger area.
permafrost|Ground that remains frozen for at least two years in a row.
plume|A tall, spreading trail of smoke, steam, or other material.
precipitation|Water that falls out of the sky, such as rain, snow, sleet, or hail.
rapids|A stretch of river where water runs quickly over a rough, steep bed.
ravine|A small, deep valley with steep sides, often carved by water.
reservoir|A natural or artificial place where water is stored.
ridge line|The long, high edge running along the top of a hill or mountain.
ripples|Small waves spreading across a surface, like the rings around a dropped stone.
river meander|A broad curve or bend in the path of a river.
salt flat|A broad, flat stretch of land covered in salt crystals.
sandbar|A ridge of sand that builds up in water or along a shore.
scree slope|A mountainside covered in loose pieces of broken rock.
sediment|Loose material such as sand or mud that is carried and then settles.
shelf cloud|A long, low wedge of cloud along the front edge of a storm.
shoreline retreat|The movement inland of a shoreline as land is worn away or water rises.
snowdrift|A mound of snow piled up by the wind.
stalactite|A mineral formation that hangs down from a cave ceiling.
stalagmite|A mineral formation that grows upward from a cave floor.
strait|A narrow stretch of water connecting two larger bodies of water.
subduction|The movement of one tectonic plate down beneath another.
sundial shadow|The shadow cast by a fixed pointer that changes position as the Sun moves across the sky.
sun dogs|Bright spots that can appear on either side of the Sun when light passes through ice crystals.
tide pool|A small pocket of seawater left among rocks when the tide moves out.
tidal bore|A wave that moves up some rivers when a rising tide pushes into the river mouth.
topography|The arrangement of hills, valleys, and other shapes on the surface of the land.
tributary|A smaller river or stream that flows into a larger one.
tundra|A cold region with low-growing plants and few or no trees.
undertow|A current that carries water back toward the sea beneath incoming waves.
uplift|A rise in a part of Earth's surface, often from forces below ground.
valley fog|A low cloud that collects in a valley and hides the ground.
waterspout|A tall rotating column of air and mist over water.
wetlands|Places where water covers the ground or keeps the soil very wet for much of the time.
whitewater|Fast, rough water that looks white because it is full of bubbles.
windbreak|A row of trees or a barrier that cuts the force of the wind.
wind erosion|The wearing away and movement of soil or rock by wind.
woodland understory|The layer of shrubs and young trees growing beneath the tallest tree crowns.
acoustics|The way sound moves and is heard in a place, like an echo in a hall.
backlight|Light coming from behind the subject, making its edges stand out.
balance scale|A device with two sides that compares weights by which side tips down.
ball bearing|A small metal ball in a moving part that helps pieces roll smoothly past one another.
band saw|A power saw with a thin continuous blade that moves around wheels.
belay rope|A climbing rope held or managed to catch and protect a climber.
bellows|A device that blows air when squeezed, often used to fan a fire.
biplane|An airplane with two sets of wings, one above the other.
blueprint|A detailed technical drawing showing how something is to be built.
bowline knot|A knot that makes a fixed loop at the end of a rope.
caliper|A measuring tool with jaws that slide or open around an object.
cantilever|A beam or platform supported at only one end.
carabiner|A metal loop with a gate that opens and snaps shut.
card catalog|A set of labeled drawers filled with cards for finding books or records.
cargo crane|A large machine with a raised arm that lifts and lowers shipping loads.
chamfer|A small angled cut that replaces a sharp corner or edge.
chisel marks|Grooves left by a sharp tool used to cut or shape wood or stone.
clock spring|A coiled spring that stores energy to run a clock or watch.
column capital|The decorated top of a column where it supports a beam or arch.
compass rose|A design on a map that shows the main directions.
counterweight|A weight added to balance something on the other side of a pivot or cable.
crankshaft|A shaft with offset arms that changes back-and-forth movement into rotation.
cutaway model|A model with part of the outside removed so the inside can be seen.
detour sign|A road sign that directs people along a temporary route.
diving bell|A chamber lowered underwater that traps a pocket of air inside it.
dovetail joint|A wood joint made by fitting flared pieces into matching slots.
drill press|A mounted drill that moves straight down into the material being cut.
drive shaft|A rotating rod that carries power from one machine part to another.
dry dock|A basin that can be drained so people can work on the bottom of a boat.
embossing plate|A plate pressed into material to make a raised design.
ferris wheel hub|The central part of a Ferris wheel where its spokes meet.
flywheel|A heavy wheel that keeps a machine turning smoothly.
forge anvil|A heavy block with a flat top and often a pointed horn, used for shaping metal.
freight container|A large metal box made to be carried by truck, train, or ship.
fulcrum|The point where a lever rests and turns.
gondola lift|An enclosed cabin that hangs from a moving cable.
gristmill|A mill that grinds grain into flour or meal.
gyroscope|A device with a spinning part that can help measure or keep track of direction.
hand-cranked generator|A device that produces electricity when someone turns a handle.
hatchback|A car with a rear door that swings upward to open the storage area.
hayloft pulley|A wheel-and-rope system used to lift hay into an upper barn space.
inclined plane|A sloping surface that makes it easier to move something up or down.
insulator|Material that slows the movement of heat or electricity.
joist|A horizontal support beam used under a floor or ceiling.
keel|A long structural part along the bottom of a boat.
keystone|The center stone at the top of an arch that helps hold the other stones together.
lathe|A machine that turns material while a tool cuts or shapes it.
lens aperture|The opening in a lens that controls how much light passes through.
lifeline|A rope used to help protect someone from falling or drifting away.
locksmith bench|A worktable for repairing locks and cutting keys.
louver|A slanted slat in a vent or screen that lets air through.
manual turntable|A rotating platform turned by hand, such as the platter that holds a record.
mast rigging|The ropes and fittings that hold a ship's mast and help control its sails.
metal casting mold|A hollow form that gives a shape to liquid metal as it cools.
millstone|A heavy round stone that turns against another surface to grind grain.
mine cart|A small rail cart used to move material out of a mine.
monorail switch|A moving track piece that changes which route a single-rail train takes.
mortar joint|The layer of material between bricks or stones that holds them together.
Newton's cradle|A row of hanging steel balls that swing and pass motion to one another.
nozzle|A shaped opening that directs or narrows the flow of a liquid or gas.
overpass|A bridge that carries one road or railway over another.
parapet|A low protective wall along the edge of a roof, bridge, or balcony.
pipe organ|A large musical instrument that sends air through sets of pipes when keys are pressed.
piston|A moving piece that slides back and forth inside a cylinder.
plumb line|A cord with a hanging weight used to check whether something is straight up and down.
portcullis|A heavy sliding gate with a grid of bars, often found at a castle entrance.
pressure gauge|An instrument that shows how much force a gas or liquid exerts on a surface.
propeller|A set of rotating blades that pushes air or water to move a vehicle.
quadrant|One of four parts of a circle or another area divided into quarters.
ratchet|A mechanism that allows movement in one direction and stops it in the other.
retaining wall|A wall built to hold soil in place on a slope or raised area.
rotary engine|An engine that produces motion through parts that rotate around a center.
safety harness|A set of straps worn around the body to help protect against a fall.
scissor lift|A platform that rises as crossed supports unfold underneath it.
semaphore signal|A message sent by moving flags or arms into agreed positions.
sewing bobbin|A small spool that holds the thread under the needle in a sewing machine.
ship bollard|A strong post on a dock or vessel used to tie a line.
soldering iron|A heated hand tool used to melt a small amount of metal to join parts.
spiral staircase|A stairway that winds around a central pole or open space.
stage trapdoor|A hidden door in a stage floor used to move people or props.
steam valve|A part that controls the flow of steam through a pipe or engine.
stovetop kettle whistle|A piece that makes a high sound as steam passes through it.
stone aqueduct|A stone passage, often built on arches, that carries water from one place to another.
suspension cable|A strong, flexible cable that supports a hanging load.
swing bridge|A bridge that swivels out of the way to let boats pass.
telescope tripod|A three-legged stand that supports and steadies a telescope.
thumbscrew|A screw with a wide head that can be turned by hand.
ticket turnstile|A rotating barrier that lets people pass one at a time.
timetable board|A display listing when buses, trains, or other services arrive and depart.
track switch|Movable rails that direct a train onto one route or another.
truss bridge|A bridge supported by a frame of connected triangle shapes.
tugboat winch|A device with a turning drum that pulls in a rope or cable on a towing boat.
tuning fork|A two-pronged metal tool that vibrates at a steady pitch when struck.
turntable stylus|The tiny needle that follows a record's groove as it plays.
viaduct|A long bridge with repeated spans carrying a road or railway over a lower area.
wall anchor|A fitting that grips a wall to hold a screw or other fastener in place.
water tower pipes|Tubes that fill or drain the elevated tank used to supply water.
waterwheel mill|A mill that uses a wheel turned by flowing water to power its machinery.
weathervane rooftop|A rooftop with a turning pointer that shows the direction the wind comes from.
wheel axle|A rod that supports a wheel or connects wheels so they can turn.
wind turbine blades|The long parts that catch the wind and spin a turbine.
winding key|A small tool turned to tighten the spring inside a clock or toy.
wooden peg joint|A connection where a short wooden pin helps hold two pieces together.
zip line harness|The straps that hold a rider under a cable while they slide along it.
alleyway mural|A large picture painted on a wall along a narrow passage between buildings.
alluvial fan|A fan-shaped deposit of sand and gravel left as a stream spreads out from a valley.
amber fossil|The remains of a small plant or animal trapped in hard, ancient tree resin.
aquifer|An underground layer of soil or rock that holds water and lets it move through.
arboretum|A place where many kinds of trees are grown for study or display.
artificial reef|A structure placed underwater to provide shelter for fish and other sea life.
bird hide|A hidden shelter where people can watch birds without disturbing them.
bird silhouette in flight|The outline of a bird with its wings spread against the sky.
bottle garden|Small plants grown together inside a clear glass container.
bramble patch|A cluster of prickly shrubs, often including wild berry bushes.
canopy walk|A bridge or path raised high enough to walk among the tops of trees.
caterpillar camouflage|The way a caterpillar's colors or shape help hide it against plants.
cedar bark|The rough outer layer of a cedar tree, often peeling in long strips.
city skyline|The shapes of buildings where they meet the sky.
clifftop overlook|A place at the top of a cliff where people can look out over the land or water.
coral bleaching|Coral losing its color after stress, such as water that is too warm.
cowrie shell|A small, smooth shell with a rounded top and a narrow opening underneath.
desert bloom|A flush of flowers in a dry region, often after rain.
dew-covered web|A spider's web outlined by tiny drops of water.
drainage ditch|A narrow channel dug to carry water away.
dragonfly nymph|The young stage of a dragonfly, which lives in water before it becomes an adult.
ecosystem|Plants, animals, and other living things interacting with one another and their surroundings.
fern frond|A large fern leaf, often divided into many smaller leaflets.
flock formation|The pattern made by a group of birds flying together.
flying squirrel|A squirrel with a flap of skin that lets it glide between trees.
fungal network|Threads of a fungus spreading through soil, wood, or another surface.
gecko toe pads|The pads on a gecko's toes that help it cling to surfaces.
glowing plankton|Tiny floating organisms that can produce visible light in the water.
hatching eggs|Young animals breaking out of their eggs.
hermit crab changing shells|A crab moving its soft body from an old protective shell into a new one.
insect compound eye|An eye made of many small vision units, common in insects.
leaf imprint|The outline and veins of a leaf pressed into a surface.
leaf litter|Fallen leaves and small twigs scattered on the ground.
leaf vein network|The branching lines inside a leaf that carry water and nutrients.
lichen-covered stone|A rock with flat or leafy patches of lichen growing on its surface.
lily pad roots|The stems and roots that anchor a floating water lily to the bottom.
mangrove seedling|A young coastal tree that takes root in salty, wet ground.
marsh boardwalk|A raised wooden path over wet ground or shallow water.
metamorphosis|A major change in body form as an animal grows, like a caterpillar becoming a butterfly.
moonlit reflection|A reflection of moonlight on water or another shiny surface.
moss garden|A planted space where low, soft moss covers soil or stones.
mudflat tracks|Footprints left on flat muddy ground after the water moves out.
mushroom gills|The thin folds beneath many mushroom caps where spores form.
nesting cliff|A steep rock face with ledges where birds build nests.
night-blooming flower|A flower that opens after dark.
orchard rows|Long lines of fruit trees grown in an orderly pattern.
overlapping fish scales|Thin plates on a fish that slide over one another like roof shingles.
pelican scoop|A pelican lowering its large bill pouch into water to catch fish.
petrified wood|Ancient wood preserved as rock as minerals fill or replace its tissues.
pollination|The movement of pollen between flowers or flower parts, which helps plants make seeds.
puffin with a fish|A short seabird with a bright bill holding a fish crosswise.
reed bed|A dense patch of tall grasses growing in or next to water.
riverbank burrow|A hole or tunnel dug by an animal in the side of a riverbank.
rock strata|Layers of rock that can look like stripes in a cliff or road cut.
sapling|A young tree with a slender trunk.
sea turtle tracks|Marks in sand left by a turtle moving between the sea and a beach.
seed pod opening|A dry case on a plant splitting apart to release seeds.
shell cross-section|A view of the inside layers or chambers of a shell after cutting it open.
shifting sand dune|A hill of sand changing shape or location as wind moves the grains.
shorebird footprints|The tracks left by birds that walk along mud, sand, or shallow water.
silt deposit|A layer of very fine particles left after water slows down.
spider web repair|A spider adding fresh silk to replace a broken part of its web.
squirrel cache|A hiding place where a squirrel stores nuts or other food.
storm runoff|Water flowing over the ground after rain or melting snow.
stream crossing stones|Large rocks arranged so someone can step across shallow water.
sunflower seed spiral|The curved rows formed by the seeds in a sunflower head.
tadpole with legs|A young frog growing legs while it still has a tail.
tide line|A line of shells, seaweed, or debris left by water along a shore.
tree rings|The circles visible in a cut trunk, formed as the tree grows.
turtle shell pattern|A set of plate-like shapes fitted together on a turtle's back.
twilight silhouette|The dark outline of a subject against the last light in the sky.
underwater kelp shadow|A moving patch of shade cast by tall seaweed beneath the surface.
vertical garden|Plants grown in a frame or on a wall instead of in a flat bed.
walkway over a ravine|A narrow crossing spanning a steep-sided gap.
water strider|A long-legged insect that can move across the surface of water.
waterfall spray|A drifting cloud of tiny drops created where falling water hits below.
wildflower meadow|An open grassy area where many kinds of wildflowers grow.
wind-shaped tree|A tree with branches that lean or curve after growing in strong prevailing winds.
woven bird nest|A bird's nest built by threading and twisting pieces of grass or other fibers.
zen garden rake marks|Parallel or curved lines left by drawing a rake through a bed of gravel or sand.
architectural elevation|A flat drawing showing one side of a building, as seen straight on.
asymmetry|A design or shape whose two sides are different.
bas-relief|A raised sculpture that projects only a little from a flat surface.
bookbinding|The process of fastening pages together and attaching a cover.
brushstroke texture|The marks or ridges left by the way a brush moves through paint.
calligraphy|The art of forming letters by hand with deliberate, decorative strokes.
carousel canopy|The decorated roof over a merry-go-round.
charcoal sketch|A drawing made with a soft stick that leaves dark, smudgeable marks.
clay slip|Clay mixed with water until thin enough to pour or brush.
collage|A picture made by sticking pieces of paper or other materials onto a surface.
color gradient|A gradual shift from one color or shade to another.
concert hall balcony|A raised seating area overlooking the floor or stage of a performance hall.
contrasting shadows|Light and dark shapes that stand out against one another.
costume rack|A stand for hanging clothing used in a performance.
ceramic glaze|A coating that forms a glassy surface after it is heated on pottery.
crosshatching|Shading made from sets of lines crossing one another.
dip pen|A pen with a pointed tip that is dipped into ink before writing or drawing.
diorama|A small three-dimensional scene arranged inside a case or on a base.
double exposure|Two images combined in one photograph so both can be seen.
easel angle|The slant of a stand that holds a board or canvas.
etching plate|A flat plate with lines cut or eaten into it so it can print an image.
floor plan|A drawing seen from above that shows the arrangement of rooms and walls.
folding screen|A set of hinged panels that stands on its own to divide a room.
foreground|The part of a picture or scene that appears closest to the viewer.
fountain pen nib|The split metal tip that guides ink from a pen onto paper.
frieze|A long decorated band along the upper part of a wall or building.
glaze drip|A streak left where a coating runs down the side of a piece of pottery.
greyscale study|A drawing or painting made using shades between black and white.
hand puppet stage|A small theater opening above which someone moves puppets worn on the hands.
high contrast|A strong difference between the light and dark areas of a picture.
illusion of depth|A way of drawing that makes a flat surface seem to have space behind it.
illustrated manuscript|A handmade book or document decorated with drawings or painted designs.
ink wash|A light or dark layer made by spreading ink diluted with water.
inlay|A decorative piece fitted into a shallow cutout in a surface.
ivory-colored paper|Paper with a warm, pale shade just off white.
landscape thumbnail|A small quick sketch used to plan the shapes in a landscape painting.
letterpress type|Individual raised letters or characters used to print by pressing ink onto paper.
lightbox tracing|Tracing a drawing over a lit panel that shines through the paper.
line weight|How thick, thin, dark, or light a drawn line appears.
lithograph|A print traditionally made from a flat surface that uses how oil and water behave differently.
loom shuttle|A tool that carries thread back and forth across the threads stretched on a loom.
marbling tray|A shallow container in which colors float in patterns before being transferred to paper.
matte finish|A surface that looks flat and soft rather than glossy.
miniature set|A small model scene used for a movie, display, or artwork.
mural scaffolding|A temporary structure that lets artists reach a tall wall while they paint it.
negative space|The empty area around or between the subjects in an image.
one-point perspective|A drawing method in which lines that recede into the scene meet at one point.
opaque paint|Paint that covers what is underneath so it cannot be seen through.
open-air studio|An outdoor place set up for drawing or painting.
origami crease pattern|The lines and folds that show how a flat sheet becomes a paper shape.
overhead lighting|Light that shines down from above a subject.
palette knife|A flat blade used to mix or spread paint.
paper deckle edge|A soft, rough edge that can form when paper is made by hand.
paper quilling|A craft that rolls thin strips of paper into shapes.
papier-mache mask|A face covering made from layers of paper and paste shaped around a form.
patchwork quilt|A blanket pieced together from many sections of fabric and stitched in layers.
patina|A change in the surface of an object that develops as it ages or weathers.
penumbra|The lighter edge of a shadow where only part of the light is blocked.
plinth|A low base or platform that supports a sculpture or column.
pointillism|A way of making a picture out of many small dots of color.
portrait profile|A portrait that shows a person's face from the side.
puppet strings|Thin lines used to move a hanging puppet from above.
relief print|A picture printed from ink on raised parts of a carved surface.
resist painting|Painting over a material that repels color so part of the paper stays unchanged.
ribbon embroidery|Decoration stitched into fabric using narrow ribbon.
salon wall|A wall with many pieces of art hung close together.
scene storyboard|A row of quick pictures that plans how a sequence will look.
shadow puppetry|A performance using silhouettes cast onto a lit screen.
silkscreen frame|A frame holding mesh used to transfer ink in screen printing.
sketchbook spread|Two facing pages of a sketchbook seen together.
still-life arrangement|A group of ordinary objects set out as the subject of an artwork.
stone rubbing|Making an image of a stone's texture by rubbing over paper laid on it.
sun print|An image made on a light-sensitive surface by placing objects on it in sunlight.
tapestry border|A decorative edge on a woven wall hanging.
theater backdrop|Large scenery behind performers that shows the setting of a scene.
thumbnail sketch|A small quick drawing used to try out the layout of a larger picture.
trompe-l'oeil|Art that makes a flat image look like an object or opening in real space.
vanishing point|The point in a drawing where parallel lines seem to meet in the distance.
veneer pattern|A visible design made from thin pieces of wood applied to a surface.
watercolor bloom|A soft-edged shape created when water flows back into drying watercolor.
wheel-thrown bowl|A bowl shaped from clay as it spins on a potter's wheel.
woodgrain texture|The natural pattern of lines and swirls visible in wood.
woven basket rim|The reinforced top edge of a basket made by interlacing strands.
woven wall hanging|A textile decoration made by crossing threads on a loom.
$hard$, E'\n') as line
where line <> '';

insert into safari_private.guess_express_prompts (word, difficulty)
select word, 'advanced'
from regexp_split_to_table($advanced$
An octopus playing the drums
A giraffe squeezing into a tiny car
A penguin delivering pizza on a skateboard
An astronaut roasting marshmallows on the Moon
A T. rex trying to tie its shoes
A shark wearing a snorkel
A skeleton juggling on a unicycle
A mermaid fishing from a bathtub
A pirate ship sailing through the clouds
A crab opening a sunken treasure chest
A llama posing for a passport photo
A bee running a honey stand
A robot learning ballet
A raccoon digging through a recycling bin
A turtle driving a race car
A dragon blowing out birthday candles
A ghost trying on sunglasses
A cowboy riding a giant seahorse
A dolphin balancing a beach ball on its nose
A squirrel using a leaf as a parachute
A wizard fixing a bicycle
A rabbit pulling a magician out of a hat
A frog opening an umbrella indoors
An elephant using a tiny watering can
A chef flipping pancakes on a roller coaster
A camel pulling an ice cream cart across the desert
A scuba diver walking a fish on a leash
A knight trying to fold a fitted sheet
A snail delivering mail in a rainstorm
A bear knitting a scarf on a ski lift
A fox hosting a radio show from a treehouse
A seal conducting an orchestra with a flipper
A zebra painting its stripes a different color
A koala playing a flute in a eucalyptus tree
A panda serving noodles from a food truck
A crocodile brushing its teeth in a mirror
A moose carrying birds in its antlers
A sheep getting a haircut at a barbershop
A beaver building a chair from driftwood
A cat sewing a costume for a mouse
A dog skating past its own reflection
An owl delivering books across snowy roofs
A crab ironing a shirt with its claw
A whale blowing bubbles shaped like flowers
A parrot selling postage stamps to pigeons
A rooster turning off an alarm clock at sunrise
A chameleon changing colors on a checkerboard
A sloth waving from a speeding train
A mouse rowing across a bowl of soup
A hippopotamus squeezing onto a tandem bicycle
A flamingo practicing karate on one leg
A monkey catching raindrops in a teacup
A sheep wearing a sweater it knitted itself
A puffin carrying a sandwich in its beak
A kangaroo bouncing a basketball into its pouch
A hedgehog balancing apples on its back
A horse learning to ride a scooter
A pelican carrying groceries in its pouch
A hermit crab moving into a teapot
A frog using a lily pad as a surfboard
A seahorse getting a parking ticket
A moth reading by the light of a lamp
A cat sliding down a bannister into a laundry basket
A duck hanging up its raincoat after a shower
A lion trying to comb its mane in a windstorm
A dragon flying a kite indoors
A ghost stuck inside a revolving door
A robot changing a flat tire on its own foot
A mermaid playing a saxophone on an iceberg
A wizard walking a tiny cloud on a leash
A unicorn selling cotton candy at a fair
A witch trying to vacuum a cobweb from her hat
A fairy using a flower petal as a hang glider
A skeleton putting on a pair of mittens
A knight riding a carousel horse to work
A wizard shrinking a pumpkin into a teacup
A dragon toasting bread with a tiny puff of fire
A leprechaun taking a nap inside a shoe
A giant watering flowers with a fire hose
A unicorn ice-skating on a frozen puddle
A genie washing a magic lamp in the sink
A cloud carrying its own umbrella
A ghost trying to wrap a present
An astronaut teaching a robot to plant seeds
An alien repairing a satellite with a wrench
A tiny spaceship hiding inside a cereal box
An astronaut riding a bicycle past a crater
An alien playing checkers against a robot
A moon rover delivering a birthday cake
A telescope pointed at a ring of falling stars
An astronaut chasing a sandwich in zero gravity
A robot planting a flag on a floating ice cube
A spaceship stuck in an asteroid shaped like a donut
An alien using its spaceship as a snowplow
A hot-air balloon floating past a space station
A robot building a sandcastle on the Moon
A spaceship pulling a kite through a star field
A comet reflected in a camper's water bottle
An astronaut collecting pebbles in a picnic basket
An alien taking a photo of a traffic light
An astronaut playing hide-and-seek behind a rock
A chef making soup in a giant flowerpot
A robot decorating cookies with a paint roller
A baker balancing cupcakes on a tightrope
A penguin serving hot cocoa in an igloo
A raccoon making pancakes on a camp stove
A bear sleeping beside a picnic basket
A crab baking a cake in a sand oven
A cow delivering a glass of milk on roller skates
A rabbit weighing carrots at a market stall
A monkey trying to peel a banana wearing mittens
A chef catching spaghetti in a butterfly net
A kitten fishing for a cracker in a soup bowl
A squirrel hiding popcorn in a bird feeder
A camel roasting marshmallows under a desert moon
A hippo trying to eat an ice cream cone neatly
A lobster flipping burgers on a beach grill
A mouse taking a nap inside a loaf of bread
A teddy bear fishing through a hole in the ice
A penguin making a snow angel
A moose wearing earmuffs in a snowstorm
A cat racing a sled downhill
A fox using a scarf to pull a wagon through snow
A polar bear sweeping snow off a roof
A snowman sipping lemonade in the sun
A rabbit wrapping a scarf around a lamppost
A squirrel sledding down a roof on a cookie tray
A seal sliding down a snowbank on its belly
A pine tree wearing boots in deep snow
A kid teaching a snowman to juggle
A farmer using a tractor to build a giant snow fort
A skier carried uphill by a giant balloon
A polar bear hanging clothes out to freeze
A snowplow uncovering a tiny lost mitten
A fox using icicles as drumsticks
A snowboarder jumping over a pile of gift boxes
A submarine passing under a city of jellyfish
A crab watering flowers with a seashell
A giant clam holding a tiny night-light
A diver mailing a postcard from a coral reef
A fish looking out the window of a submarine
A mermaid lifting a sunken bicycle out of the sand
A turtle serving tea in a seashell
A ship captain washing dishes in a lifeboat
A whale lifting a rowboat on a geyser of water
A sea otter wrapping itself in a kelp blanket
A manta ray flying under a dock like a kite
A lighthouse shining into a sea of fog
A fishing boat following a trail of glowing plankton
A swimmer chasing a floating hat in a wave
A lifeguard helping a crab out of a tangled kite
A boat carrying a huge birthday candle
A sandcastle surviving a wave with a tiny drawbridge
A dog balancing dishes at a fancy restaurant
A cat painting a portrait with its tail
A ferret using a shoe as a hammock
A rabbit hiding in an open backpack
A hamster delivering letters in a hamster wheel
A goldfish watching television through its bowl
A dog wearing slippers to take out the trash
A parrot dusting shelves with its feathers
A turtle playing fetch with a tennis ball
A rabbit winding a wall clock backward
A dog reading a map upside down
A cat trying to open a can with a ladle
A goldfish swimming around a miniature circus
A hamster pulling a tiny laundry cart
A cat arranging flowers in a fishbowl
A rabbit using a carrot to flip a light switch
A frog hiding in a watering can at a garden party
A budgie using a clothesline like a balance beam
A painter sketching a cow on a moving tractor
A potter making a teacup for a giraffe
A dancer rehearsing in a flooded theater
A violinist playing for a line of ducks
A street artist painting a shadow onto a wall
A puppeteer tangled in their own puppet strings
A painter trying to catch a rainbow in a jar
A photographer balancing on an overturned bucket
A singer performing on a floating dock
A drummer playing a set made from overturned pots
A sculptor carving a bird from a block of snow
A quilter sewing a blanket shaped like a map
A clay mug trying to climb off a pottery wheel
A violin resting in a canoe full of paper boats
A subway busker playing guitar for a pigeon
A photographer trying to fit a giraffe in the frame
A painter washing brushes in a tiny fountain
A dancer spinning with a ribbon in a wind tunnel
A bus driver waiting for ducks to cross the road
A scooter carrying a potted tree through traffic
A train turning a corner between tall buildings
A bicycle delivering flowers to a floating dock
A ferry carrying a school bus across a river
A taxi with a balloon tied to its roof
A firefighter rescuing a kitten from a traffic sign
A camper trailer decorated like a slice of pizza
A road roller pressing leaves into a wet road
A bus passenger catching a hat through the window
A hot-air balloon caught on a windmill
A skateboarder carrying a stack of books uphill
A train pulling a railcar full of pumpkins
A trolley carrying a wedding cake over a bridge
A car with a canoe strapped to its roof in a tunnel
A bike courier steering around a big puddle
A ferry passenger feeding a bird from a paper bag
A gardener pulling a giant carrot with a rope
A ladybug riding a lawn mower through tall grass
A cactus receiving an umbrella as a present
A gardener planting flowers in a broken teapot
A sunflower following a moving flashlight
A gardener carrying a potted tree up a ladder
A snail hiding under a leaf during a shower
A worm wearing boots to cross a puddle
A bee waiting in line at a flower
A cactus wrapped in colorful string lights
A caterpillar measuring a leaf with a ruler
A squirrel using a sunflower as a parasol
A tiny gardener watering a bonsai with an eyedropper
A grasshopper jumping over a tiny hurdle
A plant reaching through a window toward the Sun
A gardener pushing a wheelbarrow full of petals
A dragonfly balancing on a tall stalk of grass
A frog peering out from inside a paper lantern
A baker rushing down a sidewalk with a tall cake
A librarian steering a cart through a maze of books
A teacher drawing a picture on a fogged window
A shopper returning a huge ladder by bicycle
A painter hanging laundry beside a wet mural
A barber trying to trim a mop like hair
A janitor sweeping confetti into a huge dustpan
An ice cream seller trying to keep a cone upright
A taxi driver holding a door open for a llama
A locksmith finding a key inside a jar of buttons
A nurse putting a tiny bandage on a teddy bear
A stagehand lifting a backdrop made of stars
A tailor measuring a cape on a miniature knight
A mechanic repairing a tiny race car on a desk
A chef trying to catch a falling tray of muffins
A grocer stacking fruit into a model tower
A postal clerk stamping a package that won't fit
A beekeeper handing out tiny umbrellas at a hive
A gardener opening a gate for a line of ducklings
A scientist studying a snowflake on a hot day
A musician tuning a piano in the back of a truck
A lifeguard carrying a surfboard to a swimming pool
A dressmaker pinning sequins onto a diving helmet
A carpenter making a table for a treehouse
A hat maker fitting a crown on a chicken
A florist carrying tulips across a slippery bridge
A zookeeper reading a picture book to an elephant
A farmer waking a dozing rooster with a flute
A bus driver trying to fit a bicycle into a tiny bus
A cyclist stopping for a line of ants
A reporter interviewing a snowman in a snowstorm
A waiter balancing plates on a moving train
A lighthouse keeper polishing the lamp at dawn
A shopkeeper chasing stickers blown out the door
A conductor directing an orchestra of frogs
A mouse trying a hat on inside a shoebox
A train running around a giant apple
A toy rabbit building a fort under a pillow
A kitten hiding in a box of art supplies
A rocking horse watching a horse race on television
A doll wearing a napkin as a parachute
A dinosaur toy crossing a bridge made of pencils
A tiny pirate ship sailing across a kitchen sink
A stuffed bear flying through the air on a bedsheet
A paper doll dancing on a stack of records
A snow globe turned into a tiny skating rink
A bird stealing a ribbon from a wrapped present
A paper boat launching from the end of a picnic table
A teddy bear sunk to its ears in a jar of buttons
A dollhouse wrapped in the lights from a huge tree
A robot toy hiding inside a stack of cups
A wooden horse pulling a cart full of gumdrops
A wind-up toy walking off the edge of a desk
A band playing from the roof of a bus
A DJ trying to carry records on roller skates
A player dribbling a basketball with an umbrella open
A skateboarder jumping over a puddle full of ducks
A goalie catching a snowball with oven mitts
A golfer trying to play on a miniature rooftop
A swimmer racing a rubber duck in a bathtub
A skier carrying skis to a sunny beach
A drummer using a helmet as a drum
A cyclist riding up the side of a steep sand dune
A swimmer stopping to rescue a floating kite
A juggler throwing fruit over the top of a tent
A referee blowing a whistle at a game of leapfrog
A soccer ball rolling through a busy paint studio
A marathon runner stopping to tie a balloon
A basketball hoop hanging off a treehouse railing
A fencer practicing with a giant paintbrush
An elephant carrying a tent with its trunk
A horse nudging a snowman's hat off
A squirrel riding a Ferris wheel in a walnut shell
A mouse painting a cheese-shaped front door
A wolf hanging a welcome sign in a forest
A goat climbing a tower made of teacups
A rooster singing to a crowd at a train station
A panther carrying a lamp through a rainforest
A raccoon washing its paws in a tiny fountain
A pelican folding a paper fish with its bill
A dog delivering a newspaper to a treehouse
A swan decorating a nest with flower petals
A llama trying to look over a short fence
A hippo fitting curtains on a little boat
A beaver waking up in a house made of books
A squid painting a mural with its own ink
A herd of elephants crossing a bridge in single file
A moose balancing a tent on its antlers
An owl reading a book to a sleeping cat
A parrot handing out tickets to a tiny theater
A penguin using a popsicle as a microphone
A gopher looking up at a shovel from its tunnel
A butterfly riding in the basket of a bicycle
A crab building a sunshade from driftwood
A seal carrying a piece of ice like a dinner plate
A panda practicing a trumpet on a picnic blanket
A bear taking a nap in a camper van
A hedgehog carrying a tiny umbrella through leaves
A koala trying to untangle a kite in a tree
A seagull using a floating can as a perch
A swan steering a paper boat with its beak
A fox carrying a tiny child-sized suitcase
A sheep jumping over a fence made of crayons
A sloth using a hammock as a sail
A sparrow bathing in an overturned umbrella
A library floating on a raft
A streetlamp lighting a single flower at dawn
A rainbow reflected in a bowl of soup
A bubble carrying a tiny sailboat
A paper lantern floating past a tall cliff
A beach umbrella stuck on a rooftop
A blue whale reflected in a tiny puddle
A sand dune shaped like a sleeping dog
A cloud passing through a tunnel made of ice
A hand reaching out of a book to hand over a flower
A desk lamp bending to smell a flower
A chair curled up to sleep beside a heater
A suitcase walking across a station on little legs
A raincoat hanging itself out to dry
A pair of boots growing roots in a puddle
A street sign turning its head to watch a parade
A mirror showing a room underwater
A window looking out onto Earth from the Moon
A market stall built on the back of a turtle
A carousel parked in the middle of a forest
A library book carried across a river in a bread basket
A mountain hut lit by a giant jar of fireflies
A rowboat sheltered under a giant leaf
A subway station covered in hanging plants
A bicycle propped against a door in a cloud
A music box hidden inside a huge seashell
A canoe paddle turned into a garden sign
A bridge made of connected paper clips
A doghouse lifted off the ground by balloons
A town square flooded with bouncing beach balls
A sandcastle with a working waterwheel
A playground swing hanging beneath a bridge
An ice cream stand floating down a river
A lookout tower built into an enormous mushroom
A station clock hanging from a tall tree branch
A greenhouse full of floating umbrellas
A baker frosting a cake in a hammock
A singer catching snowflakes between songs
A sailor painting a postcard in a rocking boat
A pilot drawing shapes with clouds behind a plane
A painter working with a brush tied to a kite
A violinist fending off a flock of curious birds
A puppeteer chasing a puppet on roller skates
A fisherman pulling a piano out of a pond
A cyclist trying to transport a big round mirror
A climber eating lunch on a narrow ledge
A diver carrying a bunch of balloons underwater
A baker opening a portable oven at the beach
A mechanic riding a scooter with a sail
A gardener trying to move a pot bigger than a car
A plumber fixing a faucet on a fountain sculpture
A librarian wearing mittens to turn a page
A dancer performing while wearing snowshoes
A parrot using a ruler to measure a rainbow
A frog stealing a mug from a picnic table
A seal blowing bubbles while wearing a scarf
A goose trying to play a piano with its feet
A snail using a paintbrush as a walking stick
A penguin climbing a ladder up an iceberg
A sheep pushing a lawn mower up a steep hill
A kitten taking a bow on a toy stage
A dolphin jumping through a hoop of bubbles
A kangaroo giving a flower to a tiny baby
A dog hanging a wreath on a low branch
A bear packing books into a suitcase
A wolf trying to sew a hole in its sock
A sloth driving a scooter in very slow traffic
An elephant splashing a boat with its trunk
A bee knitting with strands of spider silk
A fish slipping through a ring of floating flowers
A fox holding a lantern for guests at a campsite
$advanced$, E'\n') as word
where word <> '';

insert into safari_private.guess_express_prompts (word, difficulty)
select word, 'ultimate'
from regexp_split_to_table($ultimate$
Déjà vu
The butterfly effect
A missed opportunity
Barking up the wrong tree
Time flies
A watched pot never boils
Parallel universe
Don't judge a book by its cover
The calm before the storm
A blessing in disguise
Serendipity
A leap of faith
Selective memory
The illusion of choice
The point of no return
Lost in translation
Bittersweet
Out of sight, out of mind
Seeing the world through rose-colored glasses
A drop in the bucket
The last straw
The road less traveled
Putting all your eggs in one basket
Finding a needle in a haystack
A chain is only as strong as its weakest link
The grass is always greener
A square peg in a round hole
Carrying the weight of the world
Too many cooks spoil the broth
You can't unring a bell
Creative block
Curiosity
Delaying gratification
Disappearing time
Distraction
Doubt
Echo chamber
Emotional baggage
Emotional roller coaster
Empathy
Endless loop
Expectation and reality
Finding your voice
Finishing touches
First impressions
Flexible thinking
Following your intuition
Forgiveness
Friction between friends
From a new angle
Friendship across differences
Gratitude
Growth mindset
Healing over time
Hope on the horizon
Idea taking shape
Imagination
Impostor syndrome
Inner critic
Inner peace
Invisible progress
Learning from mistakes
Letting go
Life in balance
Loneliness in a crowd
Looking back
Making a memory
Making room for change
Memory fading
Momentum
Mutual respect
Old habits
One thing at a time
Overthinking
Patience paying off
Peace of mind
Peer pressure
Perseverance
Perspective shift
Planning ahead
Practice and progress
Pressure to fit in
Priceless memory
Quiet confidence
Random chance
Recognizing a pattern
Rebuilding trust
Reconnecting with a friend
Regret
Resilience
Roundabout thinking
Routine
Safety in numbers
Seeing both sides
Sense of wonder
Shared responsibility
Small step forward
Solving the wrong problem
Something missing
Starting over
Surprise ending
Taking responsibility
Team spirit
The cost of indecision
The first step
The finish line keeps moving
The power of habit
The pressure to hurry
The ripple effect
The value of time
Thinking ahead
Trying to do everything at once
Uncertainty
Unequal choices
Unexpected kindness
Unfinished puzzle
Unspoken understanding
Waiting your turn
Welcoming change
Wishing on a star
Worry about the future
Wrestling with a decision
Yesterday's news
Your own pace
Zooming out
A penny for your thoughts
A storm in a teacup
A taste of your own medicine
Actions speak louder than words
Add fuel to the fire
All in the same boat
All roads lead to Rome
An elephant in the room
At the drop of a hat
At the end of your rope
Back to the drawing board
Beat around the bush
Bend over backward
Between a rock and a hard place
Birds of a feather flock together
Bless your lucky stars
Break the ice
Brush something under the rug
Burst your bubble
Bury your head in the sand
Call it a day
Can of worms
Carrot and stick
Cast a long shadow
Caught between two stools
Caught with your hand in the cookie jar
Cheap as chips
Chip off the old block
Cold shoulder
Come out of your shell
Come rain or shine
Cost an arm and a leg
Count your blessings
Cry over spilled milk
Cut from the same cloth
Dancing to someone else's tune
Dig your heels in
Dip a toe in the water
Dog days of summer
Don't count chickens before they hatch
Don't throw the baby out with the bathwater
Draw a blank
Draw the line
Drive a wedge between
Drop the ball
Eat your words
Eye of the storm
Face the music
Fall through the cracks
Feather in your cap
Fifth wheel
Fill in the blanks
Finish line in sight
Fit like a glove
Fly by the seat of your pants
For a rainy day
Fortune favors the bold
Fresh as a daisy
From the ground up
Get a second wind
Get the ball rolling
Get the bigger picture
Get your ducks in a row
Get your feet wet
Go against the grain
Go back to your roots
Go out on a limb
Go through the motions
Go with the flow
Golden opportunity
Good things come in small packages
Grain of truth
Groundhog Day
Growing pains
Hang by a thread
Hang in the balance
Have a lot on your plate
Have an ace up your sleeve
Head in the clouds
Hear a pin drop
Heart of gold
Hidden in plain sight
Hit the books
Hit the nail on the head
Hold your horses
Hook, line, and sinker
In a nutshell
In deep water
In over your head
In someone's shoes
In the long run
In the loop
In the spotlight
It's a small world
It's all water under the bridge
Jack of all trades
Jump on the bandwagon
Keep a lid on it
Keep both feet on the ground
Keep the home fires burning
Keep your chin up
Keep your eyes on the prize
Keep your head above water
Keep your nose to the grindstone
Keep your shirt on
Know the ropes
Lap of luxury
Laughter is the best medicine
Lead by example
Leave no stone unturned
Leave out in the cold
Let the cat out of the bag
Let the dust settle
Light at the end of the tunnel
Like a broken record
Like a deer in headlights
Like looking in a mirror
Like water off a duck's back
Little by little
Live out of a suitcase
Look before you leap
Loose ends
Lose your train of thought
Make a beeline
Make a long story short
Make a mountain out of a molehill
Make hay while the sun shines
Make time stand still
Memory lane
Mend your fences
Miss the boat
More than meets the eye
Move the goalposts
Neither here nor there
Never in a million years
Night and day
No news is good news
Not all that glitters is gold
Not out of the woods yet
Nothing up my sleeve
Off the hook
Off the top of your head
On a roll
On borrowed time
On pins and needles
On the ball
On the edge of your seat
On the other side of the coin
On the right track
On the tip of your tongue
Once in a blue moon
Open a window of opportunity
Out of the blue
Out of the frying pan into the fire
Over the moon
Paint yourself into a corner
Pass with flying colors
Pay it forward
Peas in a pod
Pick up the pieces
Piece of cake
Pin your hopes on something
Play by ear
Practice makes perfect
Pull the wool over someone's eyes
Pull yourself together
Put on a brave face
Put the cart before the horse
Put your feet up
Put your finger on it
Quick as a flash
Raise the bar
Read between the lines
Red herring
Reinvent the wheel
Ring a bell
Ripe for the picking
Roll out the red carpet
Room to grow
Rub salt into a wound
Run out of steam
Run the show
Saved by the bell
Scratch the surface
Second nature
See the writing on the wall
Sell like hotcakes
Shake a leg
Shake off the rust
Show your true colors
Sleep on it
Slip through your fingers
Small fish in a big pond
Smooth sailing
Somewhere over the rainbow
Speak of the devil
Spin your wheels
Spread your wings
Spring into action
Stand your ground
Start with a clean slate
Stepping stone
Stick out like a sore thumb
Stop and smell the roses
Stretch your legs
Strike while the iron is hot
Take a back seat
Take a bow
Take a load off
Take it with a grain of salt
Take someone under your wing
Take the scenic route
Take two steps back
Tear a page out of someone's book
Tell a different story
The best is yet to come
The domino effect
The early bird catches the worm
The glass is half full
The glass is half empty
The map is not the territory
The more the merrier
The puppet master
The tide is turning
The tipping point
Think outside the box
Third time's the charm
Throw in the towel
Tickled pink
Tip of the iceberg
Too much of a good thing
Tread lightly
Turn a corner
Turn over a new leaf
Turn the tide
Two heads are better than one
Under a spell
Under the weather
Until the cows come home
Up to your ears
Use your head
Walk a mile in someone else's shoes
Walking on air
Warm up to someone
Watch the world go by
Weather the storm
What goes around comes around
When it rains, it pours
When pigs fly
Wild goose chase
With bells on
Without a paddle
Wolf in sheep's clothing
Worth its weight in gold
Wrap your head around it
You've got this
A growing gap
A moment of clarity
A quiet victory
A shared secret
A world of possibilities
Against all odds
Anticipation
Awkward silence
Beauty in imperfection
Big ideas in small spaces
Borrowed confidence
Building trust
Changing perspective
Childhood nostalgia
Collective effort
Comfort zone
Compromise
Conflicting feelings
Connection across distance
$ultimate$, E'\n') as word
where word <> '';

commit;
