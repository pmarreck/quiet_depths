// Generated from Elm presets and model dimensions by the Nix build.
export const weatherPresets = Object.freeze(/** @type {{"clear":{"name":"Clear","cloud":0.12,"rain":0,"storm":0,"waveScale":0.55,"waveSpeed":0.75,"wind":9,"visibility":1},"cloudy":{"name":"Cloudy","cloud":0.82,"rain":0,"storm":0,"waveScale":1,"waveSpeed":1,"wind":22,"visibility":0.82},"rain":{"name":"Rain","cloud":0.95,"rain":0.6,"storm":0,"waveScale":1.45,"waveSpeed":1.2,"wind":38,"visibility":0.65},"storm":{"name":"Storm","cloud":1,"rain":1,"storm":1,"waveScale":2.6,"waveSpeed":1.55,"wind":65,"visibility":0.46},"fog":{"name":"Dense fog","cloud":0.91,"rain":0,"storm":0,"waveScale":0.45,"waveSpeed":0.76,"wind":7,"visibility":0.15}}} */ (Object.fromEntries([["clear",{"name":"Clear","cloud":0.12,"rain":0,"storm":0,"waveScale":0.55,"waveSpeed":0.75,"wind":9,"visibility":1}],["cloudy",{"name":"Cloudy","cloud":0.82,"rain":0,"storm":0,"waveScale":1,"waveSpeed":1,"wind":22,"visibility":0.82}],["rain",{"name":"Rain","cloud":0.95,"rain":0.6,"storm":0,"waveScale":1.45,"waveSpeed":1.2,"wind":38,"visibility":0.65}],["storm",{"name":"Storm","cloud":1,"rain":1,"storm":1,"waveScale":2.6,"waveSpeed":1.55,"wind":65,"visibility":0.46}],["fog",{"name":"Dense fog","cloud":0.91,"rain":0,"storm":0,"waveScale":0.45,"waveSpeed":0.76,"wind":7,"visibility":0.15}]])));
export const timePresets = Object.freeze(/** @type {{"dawn":{"name":"Dawn","hour":6},"day":{"name":"Day","hour":12},"dusk":{"name":"Dusk","hour":18},"night":{"name":"Night","hour":22}}} */ (Object.fromEntries([["dawn",{"name":"Dawn","hour":6}],["day",{"name":"Day","hour":12}],["dusk",{"name":"Dusk","hour":18}],["night",{"name":"Night","hour":22}]])));
export const daySeconds = 2880;
export const surfaceKnots = 20.5;
export const electricKnots = 16;
export const SUB_DESIGN = Object.freeze({
  "year": 1972,
  "hullColor": 2369579,
  "propellerColor": 2369579,
  "hullRadius": 5,
  "propellerRadius": 1.9,
  "propellerPitch": 2.4,
  "propellerZ": 34.2,
  "propellerBlades": 5,
  "shaftRadius": 0.28,
  "sailRadius": 2.1,
  "sailBarrel": 7,
  "sailStretch": 2.5,
  "bridgeZ": -5,
  "bridgeRoof": 12.6,
  "bridgeEye": 14.2,
  "bridgeRailRadius": 0.55,
  "scopeZ": -3.6,
  "scopeEye": 17,
  "tubeSide": 0.75,
  "tubeDown": 0.65,
  "tubeForward": 31.65,
  "stations": [
    {
      "z": -32.5,
      "radius": 0.05
    },
    {
      "z": -31,
      "radius": 1.8
    },
    {
      "z": -27,
      "radius": 3.8
    },
    {
      "z": -21,
      "radius": 4.8
    },
    {
      "z": -12,
      "radius": 5
    },
    {
      "z": 5,
      "radius": 5
    },
    {
      "z": 15,
      "radius": 4.5
    },
    {
      "z": 22,
      "radius": 3.3
    },
    {
      "z": 28,
      "radius": 1.6
    },
    {
      "z": 31,
      "radius": 0.65
    },
    {
      "z": 32.5,
      "radius": 0.36
    }
  ]
});
export const carrierSize = {"halfLength":108,"halfBeam":16,"deckHeight":17};
/** @type {readonly (readonly [number, number])[]} */
export const carrierDeck = [[-12,-108],[13,-108],[22,-84],[22,74],[15,102],[-16,102],[-28,77],[-33,5],[-34,-42],[-25,-66],[-18,-67]];
export const SYSTEM_NAMES = {"diesel":"DIESEL GENERATOR","fuelTank":"FUEL TANK / FEED","batteryBank":"BATTERY BANK","tubes":"BOW TUBES","engine":"ELECTRIC DRIVE MOTOR","propeller":"PROPELLER","oxygen":"AIR / SCRUBBERS","ballast":"BALLAST","planes":"DIVE PLANES","rudder":"RUDDER","sonar":"SONAR","periscope":"PERISCOPE","deckgun":"DECK GUN","crew":"REPAIR CREW"};
export const SYSTEM_KEYS = /** @type {(keyof typeof SYSTEM_NAMES)[]} */ (Object.keys(SYSTEM_NAMES));
/** @type {readonly ["hull","mobility","buoyancy","camera"]} */
export const DRONE_PARTS = ["hull","mobility","buoyancy","camera"];
/** @type {{"boat":["targetSpeed","targetDepth","targetHeading","silent","engine","dieselMode","route","scopeAngle","scopeSteerBearing","towerAngle","towerPitch","runSetting","imagers","repair","photoCooldown","reconArchivedSequence","newYearWatch","patrolId"],"gun":["angle","elevation"],"drone":["targetSpeed","targetDepth","targetHeading","nosePitch"]}} */
export const ORDER_FIELDS = {"boat":["targetSpeed","targetDepth","targetHeading","silent","engine","dieselMode","route","scopeAngle","scopeSteerBearing","towerAngle","towerPitch","runSetting","imagers","repair","photoCooldown","reconArchivedSequence","newYearWatch","patrolId"],"gun":["angle","elevation"],"drone":["targetSpeed","targetDepth","targetHeading","nosePitch"]};
export const tetherOffset = {"side":4.65,"forward":0,"down":2};
export const dieselModes = {"charge":"Charge","drive":"Drive","assist":"Battery assist"};
export const messClips = ["eggs","morning","coffee","mess-a","mess-b","steak","chicken","ice-cream","mmm","horse","elephant","goodnight","what-noise","hear-that"];
export const messPools = {"breakfast":{"":["eggs","morning","coffee","mess-a","mess-b"],"eggs":["morning","coffee","mess-a","mess-b"],"morning":["eggs","coffee","mess-a","mess-b"],"coffee":["eggs","morning","mess-a","mess-b"],"mess-a":["eggs","morning","coffee","mess-b"],"mess-b":["eggs","morning","coffee","mess-a"]},"coffee":{"":["coffee","mess-a"],"coffee":["mess-a"],"mess-a":["coffee"]},"meal":{"":["steak","chicken","ice-cream","mmm","horse","elephant"],"steak":["chicken","ice-cream","mmm","horse","elephant"],"chicken":["steak","ice-cream","mmm","horse","elephant"],"ice-cream":["steak","chicken","mmm","horse","elephant"],"mmm":["steak","chicken","ice-cream","horse","elephant"],"horse":["steak","chicken","ice-cream","mmm","elephant"],"elephant":["steak","chicken","ice-cream","mmm","horse"]}};
/** @type {readonly ["scribbler","painter"]} */
export const instruments = ["scribbler","painter"];
export const transmitterProfiles = {"survey":{"range":1600,"exposure":0.24},"detail":{"range":650,"exposure":0.56}};
