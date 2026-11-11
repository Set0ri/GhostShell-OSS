/**
 * Shimeji-ee Action & Behavior Schema Definition
 * Parsed directly from shimejiee/conf/actions.xml and shimejiee/conf/behaviors.xml
 * Provides a robust transition matrix, kinematic velocity vectors, discrete pose frame indexing
 * (shime1.png .. shime48.png), and fallback GIF mapping for the GhostShell desktop companion.
 */

const BORDER_TYPES = {
  FLOOR: 'Floor',
  WALL: 'Wall',
  CEILING: 'Ceiling',
  AIR: 'Air',
  GLOBAL: 'Global'
};

const ACTION_TYPES = {
  STAY: 'Stay',
  MOVE: 'Move',
  ANIMATE: 'Animate',
  EMBEDDED: 'Embedded',
  SEQUENCE: 'Sequence'
};

/**
 * Atomic Action Definitions mapped from actions.xml
 * Each action contains:
 * - name: String identifier
 * - type: Stay | Move | Animate | Embedded | Sequence
 * - borderType: Floor | Wall | Ceiling | null
 * - poses: Array of { image, anchor: [x, y], velocity: [vx, vy], duration } (duration in ticks/frames)
 * - fallbackGif: Standard GIF fallback filename when shime*.png frames are not available
 * - sequence: (optional) Array of step definitions for sequence actions
 */
const ACTION_DEFINITIONS = {
  // --- Standing & Idle ---
  Stand: {
    name: 'Stand',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'idle.gif',
    poses: [
      { image: 'shime1.png', anchor: [64, 128], velocity: [0, 0], duration: 250 }
    ]
  },

  // --- Locomotion (Floor) ---
  Walk: {
    name: 'Walk',
    type: ACTION_TYPES.MOVE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    poses: [
      { image: 'shime1.png', anchor: [64, 128], velocity: [-2, 0], duration: 6 },
      { image: 'shime2.png', anchor: [64, 128], velocity: [-2, 0], duration: 6 },
      { image: 'shime1.png', anchor: [64, 128], velocity: [-2, 0], duration: 6 },
      { image: 'shime3.png', anchor: [64, 128], velocity: [-2, 0], duration: 6 }
    ]
  },

  Run: {
    name: 'Run',
    type: ACTION_TYPES.MOVE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'run.gif',
    poses: [
      { image: 'shime1.png', anchor: [64, 128], velocity: [-4, 0], duration: 2 },
      { image: 'shime2.png', anchor: [64, 128], velocity: [-4, 0], duration: 2 },
      { image: 'shime1.png', anchor: [64, 128], velocity: [-4, 0], duration: 2 },
      { image: 'shime3.png', anchor: [64, 128], velocity: [-4, 0], duration: 2 }
    ]
  },

  Dash: {
    name: 'Dash',
    type: ACTION_TYPES.MOVE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'run.gif',
    poses: [
      { image: 'shime1.png', anchor: [64, 128], velocity: [-8, 0], duration: 2 },
      { image: 'shime2.png', anchor: [64, 128], velocity: [-8, 0], duration: 2 },
      { image: 'shime1.png', anchor: [64, 128], velocity: [-8, 0], duration: 2 },
      { image: 'shime3.png', anchor: [64, 128], velocity: [-8, 0], duration: 2 }
    ]
  },

  Creep: {
    name: 'Creep',
    type: ACTION_TYPES.MOVE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    poses: [
      { image: 'shime20.png', anchor: [64, 128], velocity: [0, 0], duration: 28 },
      { image: 'shime20.png', anchor: [64, 128], velocity: [-2, 0], duration: 4 },
      { image: 'shime21.png', anchor: [64, 128], velocity: [-2, 0], duration: 4 },
      { image: 'shime21.png', anchor: [64, 128], velocity: [-1, 0], duration: 4 },
      { image: 'shime21.png', anchor: [64, 128], velocity: [0, 0], duration: 24 }
    ]
  },

  // --- Sitting & Resting ---
  Sit: {
    name: 'Sit',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    poses: [
      { image: 'shime11.png', anchor: [64, 128], velocity: [0, 0], duration: 250 }
    ]
  },

  SitAndLookUp: {
    name: 'SitAndLookUp',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    poses: [
      { image: 'shime48.png', anchor: [64, 128], velocity: [0, 0], duration: 250 }
    ]
  },

  SitAndLookAtMouse: {
    name: 'SitAndLookAtMouse',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    poses: [
      { image: 'shime48.png', anchor: [64, 128], velocity: [0, 0], duration: 125 },
      { image: 'shime11.png', anchor: [64, 128], velocity: [0, 0], duration: 125 }
    ]
  },

  SitAndSpinHeadAction: {
    name: 'SitAndSpinHeadAction',
    type: ACTION_TYPES.ANIMATE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    poses: [
      { image: 'shime16.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime28.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime17.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime29.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime29.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime17.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime28.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime16.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime27.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime15.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime26.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime26.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime15.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime27.png', anchor: [64, 128], velocity: [0, 0], duration: 5 }
    ]
  },

  SitWithLegsUp: {
    name: 'SitWithLegsUp',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    poses: [
      { image: 'shime30.png', anchor: [64, 112], velocity: [0, 0], duration: 250 }
    ]
  },

  SitWithLegsDown: {
    name: 'SitWithLegsDown',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    poses: [
      { image: 'shime31.png', anchor: [64, 112], velocity: [0, 0], duration: 250 }
    ]
  },

  SitAndDangleLegs: {
    name: 'SitAndDangleLegs',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    poses: [
      { image: 'shime31.png', anchor: [64, 112], velocity: [0, 0], duration: 5 },
      { image: 'shime32.png', anchor: [64, 112], velocity: [0, 0], duration: 15 },
      { image: 'shime31.png', anchor: [64, 112], velocity: [0, 0], duration: 5 },
      { image: 'shime33.png', anchor: [64, 112], velocity: [0, 0], duration: 15 }
    ]
  },

  Sprawl: {
    name: 'Sprawl',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sleep.gif',
    poses: [
      { image: 'shime21.png', anchor: [64, 128], velocity: [0, 0], duration: 250 }
    ]
  },

  // --- Ceiling Actions ---
  GrabCeiling: {
    name: 'GrabCeiling',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'crawl.gif',
    poses: [
      { image: 'shime23.png', anchor: [64, 48], velocity: [0, 0], duration: 250 }
    ]
  },

  ClimbCeiling: {
    name: 'ClimbCeiling',
    type: ACTION_TYPES.MOVE,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'crawl.gif',
    poses: [
      { image: 'shime25.png', anchor: [64, 48], velocity: [0, 0], duration: 16 },
      { image: 'shime25.png', anchor: [64, 48], velocity: [-1, 0], duration: 4 },
      { image: 'shime23.png', anchor: [64, 48], velocity: [-1, 0], duration: 4 },
      { image: 'shime24.png', anchor: [64, 48], velocity: [-1, 0], duration: 4 },
      { image: 'shime24.png', anchor: [64, 48], velocity: [0, 0], duration: 16 },
      { image: 'shime24.png', anchor: [64, 48], velocity: [-2, 0], duration: 4 },
      { image: 'shime23.png', anchor: [64, 48], velocity: [-2, 0], duration: 4 },
      { image: 'shime25.png', anchor: [64, 48], velocity: [-2, 0], duration: 4 }
    ]
  },

  // --- Wall Actions ---
  GrabWall: {
    name: 'GrabWall',
    type: ACTION_TYPES.STAY,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    poses: [
      { image: 'shime13.png', anchor: [64, 128], velocity: [0, 0], duration: 250 }
    ]
  },

  ClimbWall: {
    name: 'ClimbWall',
    type: ACTION_TYPES.MOVE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    poses: [
      { image: 'shime14.png', anchor: [64, 128], velocity: [0, 0], duration: 16 },
      { image: 'shime14.png', anchor: [64, 128], velocity: [0, -1], duration: 4 },
      { image: 'shime12.png', anchor: [64, 128], velocity: [0, -1], duration: 4 },
      { image: 'shime13.png', anchor: [64, 128], velocity: [0, -1], duration: 4 },
      { image: 'shime13.png', anchor: [64, 128], velocity: [0, 0], duration: 16 },
      { image: 'shime13.png', anchor: [64, 128], velocity: [0, -2], duration: 4 },
      { image: 'shime12.png', anchor: [64, 128], velocity: [0, -2], duration: 4 },
      { image: 'shime14.png', anchor: [64, 128], velocity: [0, -2], duration: 4 }
    ]
  },

  ClimbWallFast: {
    name: 'ClimbWallFast',
    type: ACTION_TYPES.MOVE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    poses: [
      { image: 'shime14.png', anchor: [64, 128], velocity: [0, -4], duration: 4 },
      { image: 'shime12.png', anchor: [64, 128], velocity: [0, -4], duration: 4 },
      { image: 'shime13.png', anchor: [64, 128], velocity: [0, -4], duration: 4 }
    ]
  },

  // --- Airborne & Falling Dynamics ---
  Jumping: {
    name: 'Jumping',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'fall.gif',
    poses: [
      { image: 'shime22.png', anchor: [64, 128], velocity: [0, -12], duration: 250 }
    ]
  },

  Falling: {
    name: 'Falling',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'fall.gif',
    poses: [
      { image: 'shime4.png', anchor: [64, 128], velocity: [0, 6], duration: 250 }
    ]
  },

  Bouncing: {
    name: 'Bouncing',
    type: ACTION_TYPES.ANIMATE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'idle.gif',
    poses: [
      { image: 'shime18.png', anchor: [64, 128], velocity: [0, 0], duration: 4 },
      { image: 'shime19.png', anchor: [64, 128], velocity: [0, 0], duration: 4 }
    ]
  },

  Tripping: {
    name: 'Tripping',
    type: ACTION_TYPES.ANIMATE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'fall.gif',
    poses: [
      { image: 'shime19.png', anchor: [64, 128], velocity: [-8, 0], duration: 8 },
      { image: 'shime18.png', anchor: [64, 128], velocity: [-4, 0], duration: 4 },
      { image: 'shime20.png', anchor: [64, 128], velocity: [-2, 0], duration: 4 },
      { image: 'shime20.png', anchor: [64, 128], velocity: [0, 0], duration: 10 },
      { image: 'shime19.png', anchor: [64, 104], velocity: [-4, 0], duration: 4 }
    ]
  },

  // --- Interactive / Drag / Toss ---
  Pinched: {
    name: 'Pinched',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'fall.gif',
    poses: [
      { image: 'shime5.png', anchor: [64, 128], velocity: [0, 0], duration: 10 },
      { image: 'shime6.png', anchor: [64, 128], velocity: [0, 0], duration: 10 },
      { image: 'shime7.png', anchor: [64, 128], velocity: [0, 0], duration: 10 }
    ]
  },

  Resisting: {
    name: 'Resisting',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'cheer.gif',
    poses: [
      { image: 'shime5.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime6.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime8.png', anchor: [64, 128], velocity: [0, 0], duration: 8 },
      { image: 'shime9.png', anchor: [64, 128], velocity: [0, 0], duration: 8 }
    ]
  },

  // --- Window / IE Interactions ---
  FallWithIe: {
    name: 'FallWithIe',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'fall.gif',
    poses: [
      { image: 'shime36.png', anchor: [64, 128], velocity: [0, 4], duration: 250 }
    ]
  },

  WalkWithIe: {
    name: 'WalkWithIe',
    type: ACTION_TYPES.EMBEDDED,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    poses: [
      { image: 'shime34.png', anchor: [64, 128], velocity: [-2, 0], duration: 6 },
      { image: 'shime35.png', anchor: [64, 128], velocity: [-2, 0], duration: 6 },
      { image: 'shime34.png', anchor: [64, 128], velocity: [-2, 0], duration: 6 },
      { image: 'shime36.png', anchor: [64, 128], velocity: [-2, 0], duration: 6 }
    ]
  },

  RunWithIe: {
    name: 'RunWithIe',
    type: ACTION_TYPES.EMBEDDED,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'run.gif',
    poses: [
      { image: 'shime34.png', anchor: [64, 128], velocity: [-8, 0], duration: 2 },
      { image: 'shime35.png', anchor: [64, 128], velocity: [-8, 0], duration: 2 },
      { image: 'shime34.png', anchor: [64, 128], velocity: [-8, 0], duration: 2 },
      { image: 'shime36.png', anchor: [64, 128], velocity: [-8, 0], duration: 2 }
    ]
  },

  ThrowIe: {
    name: 'ThrowIe',
    type: ACTION_TYPES.EMBEDDED,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'cheer.gif',
    poses: [
      { image: 'shime37.png', anchor: [64, 128], velocity: [0, 0], duration: 40 }
    ]
  },

  // --- Cloning & Breeding ---
  PullUpShimeji1: {
    name: 'PullUpShimeji1',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'cheer.gif',
    poses: [
      { image: 'shime1.png', anchor: [64, 128], velocity: [0, 0], duration: 16 },
      { image: 'shime38.png', anchor: [96, 128], velocity: [0, 0], duration: 16 },
      { image: 'shime39.png', anchor: [96, 128], velocity: [0, 0], duration: 30 },
      { image: 'shime40.png', anchor: [96, 128], velocity: [0, 0], duration: 30 },
      { image: 'shime41.png', anchor: [96, 128], velocity: [0, 0], duration: 20 }
    ]
  },

  PullUpShimeji2: {
    name: 'PullUpShimeji2',
    type: ACTION_TYPES.ANIMATE,
    borderType: null,
    fallbackGif: 'fall.gif',
    poses: [
      { image: 'shime9.png', anchor: [32, 128], velocity: [20, -20], duration: 1 },
      { image: 'shime9.png', anchor: [32, 128], velocity: [20, -10], duration: 1 },
      { image: 'shime9.png', anchor: [32, 128], velocity: [20, -5], duration: 1 }
    ]
  },

  Divide1: {
    name: 'Divide1',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'cheer.gif',
    poses: [
      { image: 'shime42.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime43.png', anchor: [64, 128], velocity: [0, 0], duration: 2 },
      { image: 'shime44.png', anchor: [64, 128], velocity: [0, 0], duration: 2 },
      { image: 'shime45.png', anchor: [64, 128], velocity: [0, 0], duration: 5 },
      { image: 'shime46.png', anchor: [64, 128], velocity: [0, 0], duration: 20 }
    ]
  },

  // --- Sequences (Composed Actions) ---
  StandUp: {
    name: 'StandUp',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'idle.gif',
    sequence: ['Stand']
  },

  SitDown: {
    name: 'SitDown',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    sequence: ['Sit']
  },

  LieDown: {
    name: 'LieDown',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sleep.gif',
    sequence: ['Sprawl']
  },

  SitWhileDanglingLegs: {
    name: 'SitWhileDanglingLegs',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    sequence: ['SitWithLegsUp', 'SitWithLegsDown', 'SitAndDangleLegs', 'SitWithLegsDown', 'SitWithLegsUp']
  },

  HoldOntoWall: {
    name: 'HoldOntoWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['GrabWall']
  },

  FallFromWall: {
    name: 'FallFromWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'fall.gif',
    sequence: ['Stand', 'Falling']
  },

  HoldOntoCeiling: {
    name: 'HoldOntoCeiling',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'crawl.gif',
    sequence: ['GrabCeiling']
  },

  FallFromCeiling: {
    name: 'FallFromCeiling',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'fall.gif',
    sequence: ['Stand', 'Falling']
  },

  WalkAlongWorkAreaFloor: {
    name: 'WalkAlongWorkAreaFloor',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    sequence: ['Walk']
  },

  RunAlongWorkAreaFloor: {
    name: 'RunAlongWorkAreaFloor',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'run.gif',
    sequence: ['Run']
  },

  CrawlAlongWorkAreaFloor: {
    name: 'CrawlAlongWorkAreaFloor',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    sequence: ['Creep']
  },

  WalkLeftAlongFloorAndSit: {
    name: 'WalkLeftAlongFloorAndSit',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    sequence: ['Walk', 'Stand', 'Sit']
  },

  WalkRightAlongFloorAndSit: {
    name: 'WalkRightAlongFloorAndSit',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    sequence: ['Walk', 'Stand', 'Sit']
  },

  GrabWorkAreaBottomLeftWall: {
    name: 'GrabWorkAreaBottomLeftWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'climb.gif',
    sequence: ['Walk', 'ClimbWall']
  },

  GrabWorkAreaBottomRightWall: {
    name: 'GrabWorkAreaBottomRightWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'climb.gif',
    sequence: ['Walk', 'ClimbWall']
  },

  WalkLeftAndSit: {
    name: 'WalkLeftAndSit',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'run.gif',
    sequence: ['Run', 'Stand', 'Sit']
  },

  WalkRightAndSit: {
    name: 'WalkRightAndSit',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'run.gif',
    sequence: ['Run', 'Stand', 'Sit']
  },

  WalkAndGrabBottomLeftWall: {
    name: 'WalkAndGrabBottomLeftWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'climb.gif',
    sequence: ['Run', 'ClimbWall']
  },

  WalkAndGrabBottomRightWall: {
    name: 'WalkAndGrabBottomRightWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'climb.gif',
    sequence: ['Run', 'ClimbWall']
  },

  ClimbHalfwayAlongWall: {
    name: 'ClimbHalfwayAlongWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['ClimbWall']
  },

  ClimbAlongWall: {
    name: 'ClimbAlongWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['ClimbWall', 'ClimbCeiling']
  },

  ClimbAlongCeiling: {
    name: 'ClimbAlongCeiling',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'crawl.gif',
    sequence: ['ClimbCeiling']
  },

  ChaseMouse: {
    name: 'ChaseMouse',
    type: ACTION_TYPES.SEQUENCE,
    borderType: null,
    fallbackGif: 'run.gif',
    sequence: ['Dash', 'SitAndFaceMouse']
  },

  SitAndFaceMouse: {
    name: 'SitAndFaceMouse',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    sequence: ['SitAndLookAtMouse']
  },

  SitAndSpinHead: {
    name: 'SitAndSpinHead',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    sequence: ['SitAndSpinHeadAction']
  },

  PullUpShimeji: {
    name: 'PullUpShimeji',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'cheer.gif',
    sequence: ['PullUpShimeji1', 'PullUpShimeji2', 'Falling', 'Bouncing', 'Sprawl']
  },

  PullUp: {
    name: 'PullUp',
    type: ACTION_TYPES.SEQUENCE,
    borderType: null,
    fallbackGif: 'fall.gif',
    sequence: ['Falling', 'Bouncing']
  },

  SplitIntoTwo: {
    name: 'SplitIntoTwo',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'cheer.gif',
    sequence: ['Divide1', 'Divided']
  },

  Divided: {
    name: 'Divided',
    type: ACTION_TYPES.SEQUENCE,
    borderType: null,
    fallbackGif: 'fall.gif',
    sequence: ['Falling', 'Bouncing']
  },

  Fall: {
    name: 'Fall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: null,
    fallbackGif: 'fall.gif',
    sequence: ['Falling', 'Bouncing', 'Stand']
  },

  Dragged: {
    name: 'Dragged',
    type: ACTION_TYPES.SEQUENCE,
    borderType: null,
    fallbackGif: 'fall.gif',
    sequence: ['Pinched', 'Resisting']
  },

  Thrown: {
    name: 'Thrown',
    type: ACTION_TYPES.SEQUENCE,
    borderType: null,
    fallbackGif: 'fall.gif',
    sequence: ['Falling', 'Bouncing', 'Stand']
  },

  // --- Embedded Control Primitives ---
  Look: {
    name: 'Look',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'idle.gif',
    poses: [
      { image: 'shime1.png', anchor: [64, 128], velocity: [0, 0], duration: 10 }
    ]
  },

  Offset: {
    name: 'Offset',
    type: ACTION_TYPES.EMBEDDED,
    borderType: null,
    fallbackGif: 'idle.gif',
    poses: [
      { image: 'shime1.png', anchor: [64, 128], velocity: [0, 0], duration: 2 }
    ]
  },

  // --- Additional Shimeji-ee IE & Surface Sequences ---
  JumpFromBottomOfIE: {
    name: 'JumpFromBottomOfIE',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'crawl.gif',
    sequence: ['Jumping', 'GrabCeiling']
  },

  WalkAlongIECeiling: {
    name: 'WalkAlongIECeiling',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    sequence: ['Walk']
  },

  RunAlongIECeiling: {
    name: 'RunAlongIECeiling',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'run.gif',
    sequence: ['Run']
  },

  CrawlAlongIECeiling: {
    name: 'CrawlAlongIECeiling',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'walk.gif',
    sequence: ['Creep']
  },

  SitOnTheLeftEdgeOfIE: {
    name: 'SitOnTheLeftEdgeOfIE',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    sequence: ['Walk', 'Stand', 'Sit']
  },

  SitOnTheRightEdgeOfIE: {
    name: 'SitOnTheRightEdgeOfIE',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    sequence: ['Walk', 'Stand', 'Sit']
  },

  JumpFromLeftEdgeOfIE: {
    name: 'JumpFromLeftEdgeOfIE',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'fall.gif',
    sequence: ['Walk', 'Stand', 'Falling', 'Bouncing']
  },

  JumpFromRightEdgeOfIE: {
    name: 'JumpFromRightEdgeOfIE',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'fall.gif',
    sequence: ['Walk', 'Stand', 'Falling', 'Bouncing']
  },

  WalkLeftAlongIEAndSit: {
    name: 'WalkLeftAlongIEAndSit',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    sequence: ['Run', 'Stand', 'Sit']
  },

  WalkRightAlongIEAndSit: {
    name: 'WalkRightAlongIEAndSit',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'sit.gif',
    sequence: ['Run', 'Stand', 'Sit']
  },

  WalkLeftAlongIEAndJump: {
    name: 'WalkLeftAlongIEAndJump',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'fall.gif',
    sequence: ['Run', 'Falling', 'Bouncing']
  },

  WalkRightAlongIEAndJump: {
    name: 'WalkRightAlongIEAndJump',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'fall.gif',
    sequence: ['Run', 'Falling', 'Bouncing']
  },

  DashIeCeilingLeftEdgeFromJump: {
    name: 'DashIeCeilingLeftEdgeFromJump',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'fall.gif',
    sequence: ['Dash', 'Falling', 'Bouncing']
  },

  DashIeCeilingRightEdgeFromJump: {
    name: 'DashIeCeilingRightEdgeFromJump',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'fall.gif',
    sequence: ['Dash', 'Falling', 'Bouncing']
  },

  HoldOntoIEWall: {
    name: 'HoldOntoIEWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['ClimbWall']
  },

  ClimbIEWall: {
    name: 'ClimbIEWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['ClimbWall', 'Offset', 'Sit', 'Stand', 'Walk']
  },

  ClimbIEBottom: {
    name: 'ClimbIEBottom',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'crawl.gif',
    sequence: ['ClimbCeiling']
  },

  GrabIEBottomLeftWall: {
    name: 'GrabIEBottomLeftWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'climb.gif',
    sequence: ['ClimbCeiling', 'Look', 'ClimbWall']
  },

  GrabIEBottomRightWall: {
    name: 'GrabIEBottomRightWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.CEILING,
    fallbackGif: 'climb.gif',
    sequence: ['ClimbCeiling', 'Look', 'ClimbWall']
  },

  JumpFromLeftWall: {
    name: 'JumpFromLeftWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['Jumping', 'GrabWall']
  },

  JumpFromRightWall: {
    name: 'JumpFromRightWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['Jumping', 'GrabWall']
  },

  JumpOnIELeftWall: {
    name: 'JumpOnIELeftWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['Jumping', 'GrabWall']
  },

  JumpOnIERightWall: {
    name: 'JumpOnIERightWall',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.WALL,
    fallbackGif: 'climb.gif',
    sequence: ['Jumping', 'GrabWall']
  },

  ThrowIEFromLeft: {
    name: 'ThrowIEFromLeft',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'cheer.gif',
    sequence: ['Jumping', 'FallWithIe', 'WalkWithIe', 'ThrowIe', 'Stand', 'Look', 'Stand']
  },

  ThrowIEFromRight: {
    name: 'ThrowIEFromRight',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'cheer.gif',
    sequence: ['Jumping', 'FallWithIe', 'WalkWithIe', 'ThrowIe', 'Stand', 'Look', 'Stand']
  },

  WalkAndThrowIEFromRight: {
    name: 'WalkAndThrowIEFromRight',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'cheer.gif',
    sequence: ['Jumping', 'FallWithIe', 'RunWithIe', 'ThrowIe', 'Stand', 'Look', 'Stand']
  },

  WalkAndThrowIEFromLeft: {
    name: 'WalkAndThrowIEFromLeft',
    type: ACTION_TYPES.SEQUENCE,
    borderType: BORDER_TYPES.FLOOR,
    fallbackGif: 'cheer.gif',
    sequence: ['Jumping', 'FallWithIe', 'RunWithIe', 'ThrowIe', 'Stand', 'Look', 'Stand']
  }
};

/**
 * Autonomous Behavior Transition Matrix mapped directly from behaviors.xml (174 lines)
 * Grouped by contact border condition (Floor, Wall, Ceiling, Air, Global).
 */
const BEHAVIOR_MATRIX = {
  [BORDER_TYPES.GLOBAL]: [
    {
      name: 'ChaseMouse',
      frequency: 0,
      action: 'ChaseMouse',
      nextBehaviors: [{ name: 'SitAndFaceMouse', frequency: 1 }]
    },
    {
      name: 'SitAndFaceMouse',
      frequency: 0,
      action: 'SitAndFaceMouse',
      nextBehaviors: [
        { name: 'SitAndFaceMouse', frequency: 100 },
        { name: 'SitAndSpinHead', frequency: 1 },
        { name: 'SitWhileDanglingLegs', frequency: 1 }
      ]
    },
    {
      name: 'SitAndSpinHead',
      frequency: 0,
      action: 'SitAndSpinHead',
      nextBehaviors: [{ name: 'SitAndFaceMouse', frequency: 1 }]
    },
    { name: 'Fall', frequency: 0, action: 'Fall' },
    { name: 'Dragged', frequency: 0, action: 'Dragged' },
    { name: 'Thrown', frequency: 0, action: 'Thrown' },
    { name: 'PullUp', frequency: 0, action: 'PullUp' },
    { name: 'Divided', frequency: 0, action: 'Divided' }
  ],

  [BORDER_TYPES.FLOOR]: [
    { name: 'StandUp', frequency: 200, action: 'StandUp' },
    {
      name: 'SitDown',
      frequency: 200,
      action: 'SitDown',
      nextBehaviors: [
        { name: 'SitWhileDanglingLegs', frequency: 100 },
        { name: 'LieDown', frequency: 100 }
      ]
    },
    {
      name: 'LieDown',
      frequency: 30,
      action: 'LieDown',
      nextBehaviors: [
        { name: 'SitDown', frequency: 100 },
        { name: 'CrawlAlongWorkAreaFloor', frequency: 100 },
        { name: 'CrawlAlongIECeiling', frequency: 100 }
      ]
    },
    { name: 'SitWhileDanglingLegs', frequency: 30, action: 'SitWhileDanglingLegs' },
    { name: 'WalkAlongWorkAreaFloor', frequency: 100, action: 'WalkAlongWorkAreaFloor' },
    { name: 'RunAlongWorkAreaFloor', frequency: 100, action: 'RunAlongWorkAreaFloor' },
    {
      name: 'CrawlAlongWorkAreaFloor',
      frequency: 10,
      action: 'CrawlAlongWorkAreaFloor',
      nextBehaviors: [
        { name: 'LieDown', frequency: 1 }
      ]
    },
    { name: 'WalkLeftAlongFloorAndSit', frequency: 100, action: 'WalkLeftAlongFloorAndSit' },
    { name: 'WalkRightAlongFloorAndSit', frequency: 100, action: 'WalkRightAlongFloorAndSit' },
    { name: 'GrabWorkAreaBottomLeftWall', frequency: 100, action: 'GrabWorkAreaBottomLeftWall' },
    { name: 'GrabWorkAreaBottomRightWall', frequency: 100, action: 'GrabWorkAreaBottomRightWall' },
    { name: 'WalkLeftAndSit', frequency: 100, action: 'WalkLeftAndSit' },
    { name: 'WalkRightAndSit', frequency: 100, action: 'WalkRightAndSit' },
    { name: 'WalkAndGrabBottomLeftWall', frequency: 100, action: 'WalkAndGrabBottomLeftWall' },
    { name: 'WalkAndGrabBottomRightWall', frequency: 100, action: 'WalkAndGrabBottomRightWall' },
    { name: 'JumpFromBottomOfIE', frequency: 50, action: 'JumpFromBottomOfIE' },
    { name: 'PullUpShimeji', frequency: 50, action: 'PullUpShimeji' },
    { name: 'SplitIntoTwo', frequency: 50, action: 'SplitIntoTwo' },
    { name: 'WalkAlongIECeiling', frequency: 100, action: 'WalkAlongIECeiling' },
    { name: 'RunAlongIECeiling', frequency: 100, action: 'RunAlongIECeiling' },
    {
      name: 'CrawlAlongIECeiling',
      frequency: 10,
      action: 'CrawlAlongIECeiling',
      nextBehaviors: [{ name: 'LieDown', frequency: 1 }]
    },
    { name: 'SitOnTheLeftEdgeOfIE', frequency: 100, action: 'SitOnTheLeftEdgeOfIE' },
    { name: 'SitOnTheRightEdgeOfIE', frequency: 100, action: 'SitOnTheRightEdgeOfIE' },
    { name: 'JumpFromLeftEdgeOfIE', frequency: 100, action: 'JumpFromLeftEdgeOfIE' },
    { name: 'JumpFromRightEdgeOfIE', frequency: 100, action: 'JumpFromRightEdgeOfIE' },
    { name: 'WalkLeftAlongIEAndSit', frequency: 100, action: 'WalkLeftAlongIEAndSit' },
    { name: 'WalkRightAlongIEAndSit', frequency: 100, action: 'WalkRightAlongIEAndSit' },
    { name: 'WalkLeftAlongIEAndJump', frequency: 100, action: 'WalkLeftAlongIEAndJump' },
    { name: 'WalkRightAlongIEAndJump', frequency: 100, action: 'WalkRightAlongIEAndJump' },
    { name: 'ThrowIEFromLeft', frequency: 20, action: 'ThrowIEFromLeft' },
    { name: 'ThrowIEFromRight', frequency: 20, action: 'ThrowIEFromRight' },
    { name: 'WalkAndThrowIEFromRight', frequency: 20, action: 'WalkAndThrowIEFromRight' },
    { name: 'WalkAndThrowIEFromLeft', frequency: 20, action: 'WalkAndThrowIEFromLeft' }
  ],

  [BORDER_TYPES.WALL]: [
    { name: 'HoldOntoWall', frequency: 100, action: 'HoldOntoWall' },
    { name: 'ClimbHalfwayAlongWall', frequency: 100, action: 'ClimbHalfwayAlongWall' },
    { name: 'ClimbAlongWall', frequency: 100, action: 'ClimbAlongWall' },
    { name: 'FallFromWall', frequency: 50, action: 'FallFromWall' },
    { name: 'HoldOntoIEWall', frequency: 100, action: 'HoldOntoIEWall' },
    { name: 'ClimbIEWall', frequency: 100, action: 'ClimbIEWall' },
    { name: 'JumpFromLeftWall', frequency: 50, action: 'JumpFromLeftWall' },
    { name: 'JumpFromRightWall', frequency: 50, action: 'JumpFromRightWall' },
    { name: 'JumpOnIELeftWall', frequency: 50, action: 'JumpOnIELeftWall' },
    { name: 'JumpOnIERightWall', frequency: 50, action: 'JumpOnIERightWall' }
  ],

  [BORDER_TYPES.CEILING]: [
    { name: 'HoldOntoCeiling', frequency: 100, action: 'HoldOntoCeiling' },
    { name: 'ClimbAlongCeiling', frequency: 100, action: 'ClimbAlongCeiling' },
    { name: 'FallFromCeiling', frequency: 50, action: 'FallFromCeiling' },
    { name: 'ClimbIEBottom', frequency: 100, action: 'ClimbIEBottom' },
    { name: 'GrabIEBottomLeftWall', frequency: 100, action: 'GrabIEBottomLeftWall' },
    { name: 'GrabIEBottomRightWall', frequency: 100, action: 'GrabIEBottomRightWall' }
  ],

  [BORDER_TYPES.AIR]: [
    { name: 'Fall', frequency: 100, action: 'Fall' },
    { name: 'Jumping', frequency: 50, action: 'Jumping' },
    { name: 'Dragged', frequency: 0, action: 'Dragged' },
    { name: 'Thrown', frequency: 0, action: 'Thrown' },
    { name: 'PullUp', frequency: 0, action: 'PullUp' },
    { name: 'Divided', frequency: 0, action: 'Divided' }
  ]
};

/**
 * Helper to locate any behavior definition in the matrix across all borders and global rules
 * @param {string} name
 * @returns {Object|null}
 */
function findBehaviorInMatrix(name) {
  if (!name) return null;
  for (const borderKey of Object.keys(BEHAVIOR_MATRIX)) {
    const found = BEHAVIOR_MATRIX[borderKey].find(b => b.name === name);
    if (found) return found;
  }
  return null;
}

/**
 * Get definition for an action
 * @param {string} actionName
 * @returns {Object|null}
 */
function getActionDefinition(actionName) {
  if (!actionName) return null;
  return ACTION_DEFINITIONS[actionName] || null;
}

/**
 * Returns available behaviors for a given contact border
 * @param {string} border
 * @returns {Array}
 */
function getBehaviorsForBorder(border) {
  return BEHAVIOR_MATRIX[border] || BEHAVIOR_MATRIX[BORDER_TYPES.FLOOR];
}

/**
 * Choose next behavior based on current border condition and optional active behavior
 * @param {string} border
 * @param {string} [currentBehavior]
 * @returns {Object}
 */
function selectNextBehavior(border, currentBehavior) {
  // Check if current behavior has specified NextBehavior transition
  if (currentBehavior) {
    const cur = findBehaviorInMatrix(currentBehavior);
    if (cur && cur.nextBehaviors && cur.nextBehaviors.length > 0) {
      const totalNextFreq = cur.nextBehaviors.reduce((acc, b) => acc + (b.frequency || 1), 0);
      let rand = Math.random() * totalNextFreq;
      for (const next of cur.nextBehaviors) {
        rand -= (next.frequency || 1);
        if (rand <= 0) {
          const resolved = findBehaviorInMatrix(next.name) ||
            (ACTION_DEFINITIONS[next.name] ? { name: next.name, action: next.name, frequency: 0 } : null);
          if (resolved) return resolved;
        }
      }
      const last = cur.nextBehaviors[cur.nextBehaviors.length - 1];
      const fallback = findBehaviorInMatrix(last.name) ||
        (ACTION_DEFINITIONS[last.name] ? { name: last.name, action: last.name, frequency: 0 } : null);
      if (fallback) return fallback;
    }
  }

  // Otherwise perform weighted random choice across border candidate behaviors
  const candidates = getBehaviorsForBorder(border);
  const totalWeight = candidates.reduce((acc, b) => acc + b.frequency, 0);
  if (totalWeight <= 0) return candidates[0];

  let roll = Math.random() * totalWeight;
  for (const b of candidates) {
    roll -= b.frequency;
    if (roll <= 0) return b;
  }
  return candidates[candidates.length - 1] || candidates[0];
}

/**
 * Resolve an action (atomic or sequence) into an array of atomic action definitions
 * @param {string} actionName
 * @returns {Array<Object>}
 */
function resolveActionChain(actionName) {
  const def = getActionDefinition(actionName);
  if (!def) {
    return [ACTION_DEFINITIONS.Stand];
  }
  if (def.type === ACTION_TYPES.SEQUENCE && def.sequence) {
    const chain = [];
    for (const stepName of def.sequence) {
      const stepDef = getActionDefinition(stepName);
      if (stepDef) {
        if (stepDef.type === ACTION_TYPES.SEQUENCE && stepDef.sequence) {
          chain.push(...resolveActionChain(stepName));
        } else {
          chain.push(stepDef);
        }
      }
    }
    return chain.length > 0 ? chain : [def];
  }
  return [def];
}

/**
 * Map an action name to a fallback transparent GIF file
 * @param {string} actionName
 * @returns {string}
 */
function mapActionToFallbackGif(actionName) {
  const def = getActionDefinition(actionName);
  if (def && def.fallbackGif) {
    return def.fallbackGif;
  }
  // Generic fallback mapping
  const lower = (actionName || '').toLowerCase();
  if (lower.includes('walk') || lower.includes('creep')) return 'walk.gif';
  if (lower.includes('run') || lower.includes('dash')) return 'run.gif';
  if (lower.includes('climb')) return 'climb.gif';
  if (lower.includes('crawl') || lower.includes('ceiling')) return 'crawl.gif';
  if (lower.includes('sit') || lower.includes('sprawl') || lower.includes('lie')) return 'sit.gif';
  if (lower.includes('fall') || lower.includes('jump') || lower.includes('trip')) return 'fall.gif';
  if (lower.includes('cheer') || lower.includes('throw') || lower.includes('pull') || lower.includes('divide')) return 'cheer.gif';
  return 'idle.gif';
}

if (typeof module !== 'undefined') {
  module.exports = {
    BORDER_TYPES,
    ACTION_TYPES,
    ACTION_DEFINITIONS,
    BEHAVIOR_MATRIX,
    getActionDefinition,
    getBehaviorsForBorder,
    selectNextBehavior,
    resolveActionChain,
    mapActionToFallbackGif
  };
}

if (typeof window !== 'undefined') {
  window.ShimejiActionSchema = {
    BORDER_TYPES,
    ACTION_TYPES,
    ACTION_DEFINITIONS,
    BEHAVIOR_MATRIX,
    getActionDefinition,
    getBehaviorsForBorder,
    selectNextBehavior,
    resolveActionChain,
    mapActionToFallbackGif
  };
}
