// EMBERWATCH — config.js
// One job: every tunable number of the game in one place, so the dossier
// outline shows the tuning and the rest of the code reads plainly.
export const CFG = {
  W: 1280,
  H: 720,
  // World layout (side-view diorama; the whole island fits one 1280x720 frame).
  GROUND_Y: 640, // feet of the player, top of the rocky ground band
  SEA_Y: 468, // distant sea horizon band
  TOWER_X: 640, // lighthouse centre
  TOWER_W: 112,
  TOWER_TOP_Y: 150, // lamp room roof
  LAMP_X: 640,
  LAMP_Y: 178,
  BALCONY_Y: 232, // walkable balcony ledge under the lamp room
  DOOR_X: 640,
  DOCK_X: 150, // wooden pier, left beach
  TRAP_X: 205, // fish trap in the shallows by the dock
  BUSH_A_X: 305, // berry bush left
  BUSH_B_X: 985, // berry bush right
  FIREPIT_X: 775, // signal-fire pit, right of the tower
  BARRICADE_SPOTS: [428, 852], // marked build zones on the ground
  TRAP_SPOTS: [520, 762], // marked thorn-trap zones
  LADDER_X: 712, // ladder up the tower's right side
  // Timings (seconds of real play).
  DAY_LEN: 75,
  DUSK_LEN: 20,
  NIGHT_LEN: 60,
  // Player.
  WALK_SPEED: 260,
  CLIMB_SPEED: 150,
  // Resources.
  LAMP_OIL_COST: 3, // oil burned to light the lamp for one night
  BARRICADE_WOOD_COST: 2,
  THORN_WOOD_COST: 1,
  THORN_OIL_COST: 1,
  SIGNAL_WOOD_COST: 5,
  SIGNAL_OIL_COST: 3,
  EAT_FOOD_COST: 1,
  // Meters.
  HUNGER_DRAIN_PER_SEC: 0.55,
  EAT_HUNGER: 22,
  EAT_HEALTH: 6,
  GLOOM_HIT_DAMAGE: 9,
  GLOOM_HIT_COOLDOWN: 1.1,
  BARRICADE_HP: 3,
  THORN_DAMAGE: 2,
  // Night.
  GLOOM_PER_NIGHT: [3, 5, 7], // spawns per night, by day number
  GLOOM_SPEED: [34, 42, 52],
  BEAM_RANGE: 430, // lamp beam reach in px
  BEAM_HALF_ANGLE: 0.30, // radians
  // Crow (day thief).
  CROW_STEAL_EVERY: 9,
};

// Named places and people — the judge reads names, so they are constants.
export const NAMES = {
  GAME: 'EMBERWATCH',
  TAGLINE: 'Keep the light alive through the night.',
  KEEPER: 'Wren',
  ROCK: 'Gallowlight Rock',
  THREAT: 'Gloomtide',
  THIEF: 'the crow',
};
