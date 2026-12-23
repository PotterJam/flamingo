import { layer, type Lighting } from "./office";
import type { Level, Piece } from "./protocol";
import type { Textures } from "./textures";

const atlas = {
  leftDesk: [0, "heavy"], rightDesk: [1, "heavy"], rail: [2, "heavy"], plank: [3, "heavy"],
  keyboard: [4, "heavy"], paper: [5, "flutter"], mug: [6, "heavy"], leg: [7, "heavy"],
  splinter: [8, "scatter"], sliver: [9, "scatter"], keys: [10, "scatter"], chip: [11, "scatter"],
  pane: [12, "scatter"], glint: [13, "scatter"], wedge: [14, "scatter"], corner: [15, "scatter"],
  shard: [16, "scatter"], needle: [17, "scatter"], flake: [18, "scatter"], fleck: [19, "scatter"],
  monitor: [20, "heavy"], headphones: [21, "heavy"], laptop: [22, "heavy"], desktop: [23, "heavy"],
  tray: [24, "heavy"], roller: [25, "heavy"], panel: [26, "heavy"], printout: [27, "flutter"],
  cushion: [28, "heavy"], pillow: [29, "heavy"], spring: [30, "scatter"], foam: [31, "heavy"],
  base: [33, "heavy"], seat: [34, "heavy"], back: [35, "heavy"], leaves: [36, "flutter"],
  pottery: [37, "heavy"], soil: [38, "heavy"], beans: [39, "heavy"], cup: [40, "heavy"],
  notes: [41, "flutter"], tablet: [42, "heavy"], china: [43, "heavy"], rim: [44, "heavy"],
  tap: [45, "heavy"], book: [46, "heavy"], pawn: [47, "heavy"], paperCup: [48, "heavy"],
  paint: [49, "scatter"], teal: [50, "heavy"], ivory: [51, "heavy"], plaster: [52, "scatter"], board: [53, "heavy"],
  bough: [56, "heavy"], star: [57, "heavy"], bauble: [58, "scatter"], bow: [59, "flutter"],
  wrapping: [60, "flutter"], teddy: [61, "heavy"], quilt: [62, "heavy"], turkey: [63, "heavy"],
  runner: [70, "heavy"], sack: [71, "heavy"],
  car: [84, "heavy"],
  velvet: [88, "heavy"], present: [89, "heavy"], lacquer: [90, "heavy"], lacquerChip: [91, "scatter"],
  bedPillow: [92, "heavy"], bedRail: [93, "heavy"], down: [94, "flutter"], walnutChip: [95, "scatter"],
  conveyorRoller: [96, "heavy"], conveyorRail: [97, "heavy"], vinyl: [98, "heavy"], toneArm: [99, "heavy"],
  grille: [100, "heavy"], cabinet: [101, "heavy"], knob: [102, "scatter"], vinylChip: [103, "scatter"],
  tankGlass: [104, "heavy"], anemone: [105, "heavy"], tang: [106, "heavy"], spill: [107, "heavy"],
  bale: [108, "heavy"], baleEnd: [109, "heavy"], baleSlab: [110, "heavy"], baleWedge: [111, "heavy"],
  twine: [112, "scatter"], tuft: [113, "flutter"], wisp: [114, "flutter"], chaff: [115, "scatter"],
  jumpRail: [116, "heavy"], jumpRailTop: [117, "heavy"], jumpRailEnd: [118, "heavy"], jumpStand: [119, "heavy"],
  jumpFinial: [120, "heavy"], jumpCup: [121, "scatter"], jumpStub: [122, "scatter"], jumpSplinter: [123, "scatter"],
  orchardLimb: [124, "heavy"], orchardFork: [125, "heavy"], orchardStump: [126, "heavy"], orchardCrown: [127, "heavy"],
  apple: [128, "scatter"], goldenApple: [129, "scatter"], twig: [130, "scatter"], snow: [131, "scatter"],
  launchLever: [132, "heavy"], gauge: [133, "heavy"], rocket: [134, "heavy"], cradle: [135, "heavy"],
  ropeDrum: [136, "heavy"], winchHook: [137, "heavy"], lantern: [138, "heavy"], lanternGlass: [139, "scatter"],
  palletSlat: [140, "heavy"], palletBlock: [141, "heavy"], kraftParcel: [142, "heavy"], parcelPresent: [143, "heavy"],
  crushedParcel: [144, "heavy"], stretchWrap: [145, "flutter"], palletTwine: [146, "flutter"], kraftScrap: [147, "scatter"],
  snowball: [148, "heavy"], topHat: [149, "heavy"], carrot: [150, "heavy"], snowClump: [151, "scatter"],
  antler: [152, "heavy"], wicker: [153, "heavy"], fairyLights: [154, "heavy"], willow: [155, "scatter"],
  trainPlan: [156, "flutter"], planScrap: [157, "flutter"], draftingSlab: [158, "heavy"], draftingEnd: [159, "heavy"],
  ruler: [160, "heavy"], pencil: [161, "heavy"], compass: [162, "heavy"], draftingChip: [163, "scatter"],
  toolTray: [164, "heavy"], toolLip: [165, "heavy"], hammer: [166, "heavy"], bluePliers: [167, "heavy"],
  spanner: [168, "heavy"], rag: [169, "heavy"], toolChip: [170, "scatter"], greenPliers: [171, "heavy"],
  benchSlab: [172, "heavy"], benchMid: [173, "heavy"], nutcracker: [174, "heavy"], engine: [175, "heavy"],
  wagon: [176, "heavy"], paintPot: [177, "heavy"], wheel: [178, "scatter"], oakSplinter: [179, "scatter"],
  pressFan: [180, "heavy"], pressHazard: [181, "heavy"], pressButton: [182, "heavy"], pressPipe: [183, "heavy"],
  pressPlate: [184, "heavy"], pressVent: [185, "heavy"], pressMotor: [186, "heavy"], pressChip: [187, "scatter"],
  wrapperRoll: [188, "heavy"], wrapperRoller: [189, "heavy"], wrapperStub: [190, "heavy"], wrapperFrame: [191, "heavy"],
  wrapperPanel: [192, "heavy"], wrapperParcel: [193, "heavy"], wrapperSheet: [194, "flutter"], wrapperChip: [195, "scatter"],
  benchTop: [196, "heavy"], benchChunk: [197, "heavy"], roll: [198, "heavy"], halfWrapped: [199, "heavy"],
  ribbonSpool: [200, "heavy"], wrapSheet: [201, "flutter"], ribbon: [202, "flutter"], wrapSplinter: [203, "scatter"],
  beltRoller: [204, "heavy"], beltRail: [205, "heavy"], beltButton: [206, "heavy"], beltChip: [207, "scatter"],
  carBlank: [208, "heavy"], carShell: [209, "heavy"], racer: [210, "heavy"], tyre: [211, "heavy"],
  tornBear: [212, "heavy"], bearSkin: [213, "heavy"], bearHead: [214, "heavy"], bearBody: [215, "heavy"],
  bearArm: [216, "heavy"], stuffing: [217, "heavy"], stuffingTuft: [218, "scatter"],
  plane: [220, "heavy"], wing: [221, "heavy"], fuselage: [222, "heavy"], propeller: [223, "heavy"],
  airframe: [224, "heavy"],
  rackRail: [228, "heavy"], rackBracket: [229, "heavy"], rackToy: [230, "heavy"], rackRed: [231, "heavy"],
  rackTeal: [232, "heavy"], rackParcel: [233, "heavy"], rackPaper: [234, "flutter"], rackChip: [235, "scatter"],
  reins: [236, "heavy"], bells: [237, "heavy"], tackBoard: [238, "heavy"], horseshoe: [239, "heavy"],
  jingle: [240, "scatter"], pineChip: [241, "scatter"],
  hayBale: [244, "heavy"], hayEnd: [245, "heavy"], hayTear: [246, "heavy"], pitchfork: [247, "heavy"],
  carrotBunch: [248, "heavy"], strawWisp: [249, "flutter"], hayTwine: [250, "flutter"], strawTuft: [251, "scatter"],
  bakingCorner: [252, "heavy"], rollingPin: [253, "heavy"], gingerbread: [254, "heavy"], icedStar: [255, "heavy"],
  bakingBoard: [256, "heavy"], icedTree: [257, "heavy"], bakingChip: [258, "scatter"], bowlShard: [259, "scatter"],
  fuelLid: [260, "heavy"], fuelRim: [261, "heavy"], fuelPanel: [262, "heavy"], fuelCap: [263, "heavy"],
  fuelLip: [264, "heavy"], fuelChip: [265, "scatter"], fuelFlake: [266, "scatter"], fuelShard: [267, "scatter"],
  hiveBee: [268, "heavy"], hiveStripes: [269, "heavy"], hiveComb: [270, "heavy"], hiveRim: [271, "heavy"],
  hiveCorner: [272, "heavy"], hiveWax: [273, "scatter"], hiveChip: [274, "scatter"], hiveSliver: [275, "scatter"],
} as const;

type Fragment = keyof typeof atlas;
type Placement = [fragment: Fragment, x: number, y: number, size: number, angle: number];

const table: Placement[] = [["plank", -16, -6, 31, 0.16], ["leg", 12, 9, 30, 0.34]];
const desk: Placement[] = [
  ...table, ["desktop", 23, -7, 32, -0.46], ["monitor", -6, -17, 35, -0.2], ["keyboard", -19, 14, 21, -0.72],
];
const bowl: Placement[] = [["rim", -9, 6, 23, 0.4], ["china", 9, 3, 18, -0.7]];

const belt: Placement[] = [
  ["beltRail", -63, -24, 75, 0.12], ["beltButton", -99, 4, 17, -0.5], ["beltRoller", -31, 0, 46, 1.2],
  ["beltRail", 4, 26, 64, 3], ["beltRoller", 53, 19, 46, -0.5], ["beltRoller", 93, -9, 45, 1.3],
];

const wreckage: Partial<Record<Piece["material"], Placement[]>> = {
  basin: [...bowl, ["tap", 4, -12, 15, 0.2]],
  toilet: [...bowl, ["rim", 4, -12, 21, 3.1]],
  desk, workstation: desk,
  "coffee-table": [...table, ["book", 9, -9, 19, 0.3], ["mug", -9, 11, 16, 0.2]],
  "lunch-table": [...table, ...bowl, ["mug", 15, -12, 16, 0.4]],
  "coffee-station": [...table, ["paperCup", 11, -10, 16, 0.3], ["paperCup", -19, 9, 15, -1]],
  "chess-table": [...table, ["board", 3, -9, 29, 0.4], ["pawn", -11, 8, 12, -1]],
  "conference-hub": [...table, ["tablet", 15, -10, 19, 0.5], ["panel", -14, 12, 17, 0.1]],
  "drafting-table": [...table, ["leftDesk", 19, -12, 32, 0.2], ["notes", -12, 10, 18, 0.4]],
  bookcase: [...table, ["book", -24, 11, 21, 0.4], ["book", 15, -9, 18, -0.5]],
  bistro: [["laptop", 14, -12, 28, 0.4], ["plank", -12, 8, 30, -0.2], ["mug", -19, -11, 15, 0.7]],
  beanbag: [["teal", -8, 6, 33, 0.3], ["foam", 15, -8, 24, -0.5]],
  pouf: [["cushion", 8, -6, 33, 0.2], ["foam", -17, 10, 24, -0.4]],
  cars: [
    ...belt, ["carBlank", -70, 8, 46, -0.4], ["carShell", -3, -7, 42, 0.7],
    ["racer", 50, -12, 51, -0.3], ["tyre", 77, 19, 17, 1],
  ],
  bears: [
    ...belt, ["bearSkin", -70, 3, 46, 0.3], ["stuffing", -48, 18, 24, 0.3], ["bearHead", -8, -14, 39, -0.5],
    ["bearBody", 12, 10, 42, 0.4], ["tornBear", 70, -4, 51, 0.6], ["bearArm", 92, 15, 24, -1],
    ["stuffingTuft", 40, -20, 24, 0],
  ],
  planes: [
    ...belt, ["fuselage", -48, 8, 32, 0.4], ["airframe", 4, -6, 50, -0.3], ["plane", 52, -12, 38, -0.8],
    ["wing", 30, 18, 19, 1.9], ["propeller", 70, 10, 18, 1.2],
  ],
  plans: [
    ["draftingSlab", -44, -3, 50, 1.3], ["draftingEnd", 50, 12, 28, 2.2], ["ruler", -20, 21, 40, 0.25],
    ["compass", 34, -15, 31, 0.7], ["pencil", 20, 22, 33, -0.2], ["trainPlan", 2, -4, 39, -0.3],
  ],
  toolbox: [
    ["toolTray", -15, 0, 55, 0.12], ["toolLip", 31, 9, 36, 2.4], ["hammer", 12, -5, 33, -0.2],
    ["spanner", -33, 15, 32, 1.2], ["spanner", -2, -4, 24, 2.9], ["bluePliers", 3, 16, 28, 0.6],
    ["greenPliers", -36, -4, 28, -1.3], ["rag", 36, -3, 38, 0.3],
  ],
  wrapping: [
    ["wrapSheet", 28, -24, 47, -0.45], ["benchTop", -36, -4, 48, 0.08], ["benchChunk", 40, -6, 30, -0.3],
    ["roll", 0, 24, 76, 0.05], ["halfWrapped", 2, -10, 35, 0.25], ["ribbon", 14, 8, 36, 0.3],
    ["ribbonSpool", 64, 12, 29, 0.4],
  ],
  rack: [
    ["rackRail", -26, -17, 49, 0.05], ["rackRail", 22, 18, 44, 3.08], ["rackRed", -48, 6, 40, 0.25],
    ["rackTeal", -16, -4, 46, -0.12], ["rackParcel", 16, -2, 35, 0.15], ["rackToy", 44, 7, 31, -0.4],
    ["rackBracket", 52, -12, 29, 0.6], ["rackPaper", 32, -13, 22, 1.1],
  ],
  tack: [
    ["tackBoard", -4, -13, 34, -0.15], ["reins", -20, -5, 30, 0.4], ["bells", 15, 0, 26, -0.5],
    ["horseshoe", 28, -9, 19, 0.9], ["jingle", 6, -11, 9, 0.3],
  ],
  hay: [
    ["hayBale", -14, -6, 35, 0.12], ["hayEnd", 12, -7, 32, -0.2], ["hayTear", -8, 11, 23, 0.5],
    ["strawTuft", 0, 14, 24, 0.3], ["hayTwine", 2, -14, 24, 0.15], ["pitchfork", -11, 2, 50, -0.65],
    ["carrotBunch", 13, 12, 30, 0.4],
  ],
  press: [
    ["pressFan", -6, -3, 54, 0.35], ["pressHazard", -36, 8, 46, 0.1], ["pressButton", -30, -17, 24, 0.6],
    ["pressPipe", -20, 20, 28, -0.5], ["pressPlate", 24, 13, 32, 2.6], ["pressVent", 22, -14, 34, 1.2],
    ["pressMotor", 2, 21, 22, -0.4],
  ],
  baking: [
    ["bakingCorner", 39, 24, 35, 2.8], ["bakingBoard", 27, 0, 38, 3.3], ["rollingPin", 7, 18, 44, -0.7],
    ["gingerbread", -21, 19, 32, 2.8], ["icedStar", -23, -6, 24, -0.4], ["icedTree", -37, 8, 31, 3.4],
  ],
  fir: [
    ["bough", -28, -20, 50, 0.45], ["bough", 31, 9, 46, 2.5], ["bough", -12, 31, 38, 1.8],
    ["star", 4, -12, 32, 0.45], ["bauble", -29, 6, 18, 0.3],
  ],
  gifts: [["wrapping", -14, -9, 32, 0.3], ["bow", 15, -10, 23, 1], ["teddy", 6, 14, 31, 0.5]],
  bales: [
    ["bale", 2, -3, 50, 1.45], ["baleEnd", -32, 15, 42, 0.15], ["baleSlab", 33, 17, 38, -0.3],
    ["baleWedge", -27, -19, 34, 2.9], ["baleSlab", 30, -21, 30, 0.6], ["tuft", -6, 25, 30, 0.8],
    ["twine", 15, 6, 28, -0.9],
  ],
  orchard: [
    ["orchardStump", 0, 0, 34, 0.4], ["orchardLimb", -24, -14, 58, 0.5], ["orchardLimb", 25, 17, 50, 3.4],
    ["orchardFork", 21, -24, 44, -0.7], ["orchardCrown", -22, 23, 42, 2.2],
    ["apple", 9, 31, 9, 0], ["goldenApple", -33, 5, 9, 1],
  ],
  beehive: [
    ["hiveBee", -7, -10, 36, -0.23], ["hiveStripes", -9, 9, 29, 0.32],
    ["hiveComb", 17, -8, 25, 1.8], ["hiveRim", 15, 13, 25, -0.64], ["hiveCorner", -23, 16, 21, 0.7],
  ],
  console: [
    ["launchLever", -18, 14, 92, 0.2], ["gauge", -42, -20, 34, 0.6], ["gauge", 6, -24, 30, -0.9],
    ["splinter", 30, 26, 22, -0.4],
  ],
  fuel: [
    ["fuelLid", -23, 6, 43, 0.34], ["fuelRim", -30, -15, 30, -0.3], ["fuelPanel", 20, -9, 36, -0.55],
    ["fuelCap", 2, 11, 14, 0.9], ["fuelLip", 32, 13, 32, 0.32],
  ],
  boosters: [
    ["rocket", -40, -18, 110, 0.12], ["rocket", 52, 20, 90, -0.3], ["cradle", -6, 30, 104, 0.05],
    ["cradle", 96, -24, 64, 1.7], ["splinter", -98, 10, 28, 0.9],
  ],
  winch: [
    ["ropeDrum", -6, -10, 58, 0.25], ["winchHook", 26, 22, 56, -0.6], ["splinter", -38, 16, 26, 0.8],
  ],
  beacons: [
    ["lantern", -54, 2, 26, 0.3], ["lantern", 40, -4, 24, -0.5], ["lantern", 0, 6, 22, 1.2],
  ],
  pallet: [
    ["palletSlat", -18, 17, 46, 0.15], ["palletSlat", 22, -14, 40, 2.9], ["palletBlock", 31, 15, 15, 0.5],
    ["kraftParcel", -12, -10, 25, -0.35], ["crushedParcel", 16, 6, 23, 0.8], ["parcelPresent", -30, -4, 18, 1.2],
    ["stretchWrap", 4, -20, 32, 0.4], ["palletTwine", -4, 18, 20, -0.9],
  ],
  snowman: [
    ["snowball", -14, 11, 38, 0.3], ["snowball", 16, 14, 30, 2.2], ["topHat", 9, -13, 30, 0.4],
    ["carrot", -19, -15, 22, -0.6], ["snowClump", 22, -2, 20, 1.1],
  ],
  "wicker-reindeer": [
    ["antler", 38, -12, 40, 0.3], ["antler", 33, 15, 34, 2.9], ["wicker", -23, 4, 40, 0.5],
    ["wicker", 9, -9, 32, -0.8], ["fairyLights", -6, 17, 38, 0.1], ["willow", -40, -10, 24, 1.4],
  ],
  bed: [
    ["quilt", 25, 11, 58, 0.4], ["bedPillow", -39, -20, 42, -0.3], ["bedRail", -23, 24, 51, -0.6],
    ["spring", -6, -8, 26, 1.1], ["bedRail", 31, -27, 44, 2.9],
  ],
  feast: [
    ["plank", -36, 19, 60, -0.25], ["rail", 39, -23, 49, 0.6], ["turkey", -9, -17, 44, 0.3],
    ["cup", 23, 25, 24, -0.7], ["leg", 48, 9, 45, 1.2],
  ],
  conveyor: [
    ["conveyorRoller", -31, -9, 40, 0.2], ["conveyorRoller", 12, 16, 36, -0.7],
    ["conveyorRail", 38, -8, 46, 1.4], ["car", 20, -14, 20, 0.9], ["wrapping", -11, 21, 24, 1.3],
    ["bow", 6, -12, 23, 0.5],
  ],
  toys: [
    ["benchSlab", -22, -3, 46, 0.08], ["benchMid", 18, 4, 41, -0.22], ["nutcracker", -2, 19, 64, 0.1],
    ["engine", -18, -15, 31, -0.2], ["wagon", 8, -18, 18, 0.45], ["paintPot", 31, -10, 38, 0.3],
    ["wheel", 44, 20, 10, 0.6],
  ],
  wrapper: [
    ["wrapperRoll", -19, 1, 44, 1.38], ["wrapperRoller", 3, -5, 40, 1.8], ["wrapperStub", 9, 19, 15, 0.6],
    ["wrapperFrame", -9, 26, 31, 0.12], ["wrapperPanel", -11, -26, 35, -0.1], ["wrapperParcel", 12, -21, 24, 0.3],
    ["wrapperSheet", 6, 9, 24, -0.5],
  ],
  sleigh: [
    ["runner", -30, 20, 62, 0.3], ["sack", 29, -26, 56, 0.4], ["velvet", -41, -18, 40, 0.7],
    ["runner", 39, 19, 46, 2.8], ["present", -5, -6, 22, 1.2], ["lacquer", 50, -4, 44, -0.5],
  ],
  "record-player": [
    ["cabinet", -6, 19, 50, 0.12], ["grille", 19, 6, 27, -0.3], ["vinyl", -15, 3, 30, 0.5],
    ["cabinet", 14, 24, 34, 2.9], ["toneArm", 2, 13, 26, -0.6], ["knob", 29, 18, 8, 0.4],
  ],
  aquarium: [
    ["spill", 14, 10, 50, 0.1], ["spill", -32, 9, 32, 2.7], ["anemone", -24, 0, 30, 0.3],
    ["tankGlass", 26, -2, 44, 0.12], ["tankGlass", 40, 22, 32, 2.95], ["tang", 8, 16, 14, 0.9],
    ["tang", -4, -2, 12, -2.2],
  ],
  "show-jump": [
    ["jumpStand", -82, 1, 33, 0.1], ["jumpStand", 83, -1, 33, 3.1], ["jumpRailTop", -30, -9, 82, 0.12],
    ["jumpRailEnd", 38, 6, 72, -0.2], ["jumpRail", -12, 11, 70, -0.05], ["jumpStub", 62, -14, 26, 1.1],
    ["jumpFinial", -60, 16, 10, 0],
  ],
  plant: [
    ["soil", 0, 0, 33, 0.1], ["pottery", -13, 7, 19, 0.4], ["pottery", 12, -9, 14, 3.2],
    ["leaves", -9, -12, 24, 0.7], ["leaves", 12, 10, 18, -1.4],
  ],
  espresso: [
    ["beans", -10, -11, 22, -0.3], ["cup", 12, 14, 19, 0.6],
    ["roller", -6, 10, 18, 1.2], ["panel", 12, -6, 19, 0.4],
  ],
  studio: [...table, ["laptop", -8, -13, 31, 0.23], ["mug", 19, -12, 16, -0.4]],
  hotdesk: [["desktop", -22, -5, 36, 0.3], ["desktop", 23, 3, 31, 2.9], ["rail", 3, 16, 34, -0.1]],
  copier: [
    ["tray", -13, -12, 33, -0.34], ["roller", 4, 7, 31, 0.4], ["panel", 19, -9, 20, -0.5],
    ["printout", -21, 14, 17, 0.6], ["paper", 15, 27, 19, -0.7], ["paper", -27, -27, 16, 0.3],
  ],
  banquette: [["rail", -16, -6, 38, 0.12], ["cushion", 22, 10, 34, -0.34], ["foam", -9, 5, 22, -0.25]],
  "terrace-seat": [["rail", 15, -7, 40, -0.1], ["ivory", -19, 7, 32, 0.21], ["ivory", 12, 9, 24, -0.38]],
  sofa: [
    ["teal", -31, -8, 32, 0.25], ["teal", 24, 13, 38, -0.48], ["pillow", -34, 19, 25, 0.1],
    ["spring", 1, -16, 22, 1], ["spring", 38, -14, 18, -0.2], ["foam", -9, 6, 20, -0.7],
  ],
  chair: [["base", -7, 7, 25, 0.14], ["seat", 11, -6, 19, 0.52], ["back", -13, -12, 20, -0.46]],
};

const chipsByMaterial = {
  basin: ["china", "rim"], toilet: ["rim", "china"],
  "coffee-table": ["splinter", "china", "chip"], "lunch-table": ["china", "rim", "chip"],
  "chess-table": ["pawn", "chip", "pawn"], "coffee-station": ["paper", "chip", "sliver"],
  "conference-hub": ["panel", "chip", "sliver"], bookcase: ["paper", "chip", "sliver"],
  "drafting-table": ["notes", "paper", "splinter"],
  "terrace-seat": ["foam", "sliver"],
  bistro: ["keys", "sliver", "splinter"], beanbag: ["foam"], pouf: ["foam"],
  plant: ["leaves", "pottery", "soil", "soil"], espresso: ["roller", "china", "panel"],
  studio: ["splinter", "keys", "sliver", "chip"], hotdesk: ["splinter", "sliver", "chip"],
  workstation: ["splinter", "sliver", "keys", "chip"], copier: ["keys", "printout", "keys"],
  sofa: ["foam", "foam", "sliver"], banquette: ["foam", "sliver"], chair: ["keys"],
  desk: ["keys", "sliver", "chip", "splinter"], wood: ["paint", "plaster", "paint", "sliver"],
  plans: ["draftingChip", "planScrap", "draftingChip"], toolbox: ["toolChip"],
  wrapping: ["wrapSplinter"], rack: ["rackChip", "rackBracket", "rackPaper"],
  "record-player": ["splinter", "vinylChip", "sliver", "chip"],
  cars: ["oakSplinter", "beltChip", "lacquerChip"], bears: ["stuffingTuft", "beltChip"],
  planes: ["oakSplinter", "beltChip", "wing"],
  tack: ["pineChip"], hay: ["strawWisp", "strawTuft", "strawWisp"],
  press: ["pressChip"], baking: ["bakingChip", "bowlShard", "bakingChip"],
  fir: ["bauble", "bough", "splinter"], gifts: ["wrapping", "bow"], bed: ["down", "walnutChip", "quilt"],
  feast: ["china", "sliver", "chip"], conveyor: ["conveyorRail", "bow", "wrapping"],
  toys: ["oakSplinter", "chip"], wrapper: ["wrapperChip", "wrapperSheet", "wrapperChip"],
  sleigh: ["splinter", "lacquerChip", "chip"],
  aquarium: ["shard", "needle", "fleck"],
  "show-jump": ["jumpSplinter", "jumpStub", "jumpSplinter", "jumpCup"],
  bales: ["wisp", "chaff", "tuft", "twine"],
  orchard: ["snow", "twig", "snow", "apple"],
  beehive: ["hiveWax", "hiveChip", "hiveSliver"],
  console: ["chip", "splinter", "sliver"], boosters: ["wrapping", "splinter", "chip"],
  fuel: ["fuelChip", "fuelFlake", "fuelShard"],
  winch: ["splinter", "chip", "sliver"], beacons: ["lanternGlass", "splinter", "lanternGlass"],
  pallet: ["kraftScrap", "splinter", "kraftScrap", "palletTwine"],
  snowman: ["snowClump"], "wicker-reindeer": ["willow", "splinter", "willow"],
} as const satisfies Record<Exclude<Piece["material"], "glass" | "concrete">, readonly Fragment[]>;

const shards: Fragment[] = ["pane", "glint", "wedge", "corner", "shard", "needle"];
const flecks: Fragment[] = ["shard", "needle", "flake", "fleck"];

const fragments = (p: Piece, id: number, direction: number, level: string) => {
  const { material } = p;
  if (material === "concrete") return [];
  let seed = (id + 1) * 7919;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const glass = material === "glass";
  const relative = direction * Math.PI / 180 - Math.atan2(p.s, p.c);
  const dx = Math.cos(relative), dy = Math.sin(relative);
  const porcelain = material === "basin" || material === "toilet";
  const count = glass ? 52 : material === "chair" ? 5 : porcelain ? 7 : 18;
  const chips: Placement[] = Array.from({ length: count }, (_, i) => {
    const angle = random() * Math.PI * 2;
    const reach = 4 + random() ** 2 * (glass ? 39 : porcelain ? 17 : 43);
    const x = (random() - 0.5) * p.w + Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach;
    if (glass) {
      const sprite = shards[i] ?? flecks[i % flecks.length];
      const size = i < 6 ? 12 + random() * 7 : 2 + random() ** 2 * 7;
      const offset = i < 6 ? (i % 2 ? 1 : -1) * (7 + i * 3) : y;
      return [sprite, x, offset, size, random() * Math.PI];
    }
    const sprites = material === "wood" && level === "santas_grotto"
      ? ["splinter", "sliver"] as const
      : chipsByMaterial[material];
    return [sprites[i % sprites.length], x, y, 4 + random() * 7, angle];
  });
  const parts = wreckage[material];
  if (parts) chips.push(...parts);
  return chips.map(([name, x, y, size, angle]) => {
    const [sprite, motion] = atlas[name];
    const paper = motion === "flutter";
    const large = porcelain || (motion !== "scatter" && size > 12);
    const start = Math.min(p.w / 2, Math.max(-p.w / 2, x * 0.68));
    const drift = (large ? 10 : glass ? 43 : 32) * (0.25 + random());
    return {
      sprite,
      paper,
      size,
      start,
      x: x + random() * 5 - 2.5 + dx * drift,
      y: y + random() * 5 - 2.5 + dy * drift,
      angle: angle + random() * 0.5 - 0.25,
      spin: (random() - 0.5) * (large ? 2 : 10),
      lift: paper ? 34 : large ? 9 : 10 + random() * 20,
      duration: paper ? 740 : large ? 260 : 240 + random() * 260,
    };
  });
};

export const createDebris = ({ pieces, level }: Level, lighting: Lighting, { load }: Textures) => {
  const scale = 3;
  let sheet: ImageBitmap | undefined;
  load("fragments").then((image) => {
    sheet = image;
  });

  const burst = (id: number, direction: number, animate: boolean) => {
    const piece = pieces[id];
    const parts = fragments(piece, id, direction, level);
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const part of parts) {
      const x = piece.x + part.x * piece.c - part.y * piece.s;
      const y = piece.y + part.x * piece.s + part.y * piece.c;
      const radius = part.size * 0.625 + 6;
      left = Math.min(left, x - radius);
      top = Math.min(top, y - radius);
      right = Math.max(right, x + radius);
      bottom = Math.max(bottom, y + radius);
    }

    const born = animate ? performance.now() : -Infinity;
    return { piece, born, parts, left, top, width: right - left, height: bottom - top };
  };

  const bursts: (ReturnType<typeof burst> & { floor?: CanvasRenderingContext2D })[] = [];
  const scatter = (id: number, direction: number, animate: boolean) => {
    bursts.push(burst(id, direction, animate));
  };

  const prepareFloor = ({ left, top, width, height }: ReturnType<typeof burst>) => {
    const floor = layer(Math.ceil(width * scale), Math.ceil(height * scale));
    floor.scale(scale, scale);
    floor.translate(-left, -top);
    floor.imageSmoothingQuality = "high";
    return floor;
  };

  const draw = (ctx: CanvasRenderingContext2D | {
    fragment: (image: ImageBitmap, sprite: number, x: number, y: number, size: number, angle: number, tilt: number, bright: boolean, glint: boolean) => void;
    settled: (canvas: HTMLCanvasElement, left: number, top: number, scale: number, remaining: number) => void;
  }) => {
    const image = sheet;
    if (!image) return;
    const now = performance.now();
    for (const burst of bursts) {
      if (!burst.parts.length) continue;
      const { piece: p, born } = burst;
      const floor = burst.floor ??= prepareFloor(burst);
      const glass = p.material === "glass";
      burst.parts = burst.parts.filter((part) => {
        const { sprite, size, start, duration } = part;
        const t = Math.min(1, (now - born) / duration);
        const travel = 1 - (1 - t) ** 3;
        const x = start + (part.x - start) * travel;
        const y = part.y * travel;
        const bounce = t >= 0.72 && !part.paper;
        const arc = part.paper ? t : bounce ? (t - 0.72) / 0.28 : t / 0.72;
        const z = 4 * arc * (1 - arc) * part.lift * (bounce ? 0.14 : 1);
        const worldX = p.x + x * p.c - y * p.s;
        const worldY = p.y + x * p.s + y * p.c;
        const angle = Math.atan2(p.s, p.c) + part.angle + part.spin * (1 - travel);
        const tilt = glass ? 0.2 + 0.8 * Math.abs(Math.cos(t * Math.PI * 3)) : 1;
        const bright = glass && Math.abs(t - 0.33) < 0.06;
        const glint = glass && sprite === atlas.glint[0];
        if (t < 1 && "fragment" in ctx) {
          ctx.fragment(image, sprite, worldX, worldY - z, size, angle, tilt, bright, glint);
          return true;
        }
        const target = t === 1 || "fragment" in ctx ? floor : ctx;
        target.save();
        target.translate(worldX, worldY - z);
        target.rotate(angle);
        if (t === 1) {
          const light = lighting.at(worldX, worldY).level;
          target.globalAlpha = (glass ? 0.64 : 0.73) + light * 0.26;
          target.shadowColor = "#110e29dc";
          target.shadowOffsetY = (size > 12 ? 2 : 1) * scale;
          target.shadowBlur = size > 12 ? 2 * scale : 0;
        } else if (glass) {
          target.scale(1, tilt);
          if (bright) target.globalCompositeOperation = "lighter";
        }
        const w = image.width / 4, h = w * 0.75;
        const high = (size * h) / w;
        target.drawImage(image, (sprite % 4) * w, Math.floor(sprite / 4) * h, w, h, -size / 2, -high / 2, size, high);
        if (glint) {
          target.globalCompositeOperation = "lighter";
          target.fillStyle = "#b7f5ff";
          target.fillRect(-size * 0.21, -0.5, size * 0.38, 1);
        }
        target.restore();
        return t < 1;
      });
    }
    for (const { floor, left, top, parts } of bursts) {
      if (!floor) continue;
      const { canvas } = floor;
      if ("settled" in ctx) ctx.settled(canvas, left, top, scale, parts.length);
      else ctx.drawImage(canvas, left, top, canvas.width / scale, canvas.height / scale);
    }
  };

  const clear = () => {
    bursts.length = 0;
  };
  return {
    scatter, draw, clear,
    get sheet() { return sheet; },
  };
};
