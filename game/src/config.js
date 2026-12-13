// LAST LIGHT AT TANJUNG API — campaign data: species, spots, times, gear, regulars.
// Laras keeps the dawn auction stall at Tanjung Api harbour. The festival ferry
// leaves after the seventh tide; she has 7 tides x 6 casts to fill the festival
// order, keep eight regulars fed, and log as many of the bay's 24 species as she can.

export const CAMPAIGN = {
  title: 'LAST LIGHT AT TANJUNG API',
  spec: '7 tides · 24 species · 8 regulars · 30 lures & gear · 1 dawn auction',
  tides: 7,
  castsPerTide: 6,
  festivalQuotaCoins: 1250,
  startCoins: 60,
};

// Six casts a tide, one per light. Species keep hours, so the clock is a choice:
// spend the dawn cast on the reef, or save the deep channel for the night pull.
export const PHASES = [
  { id: 'dawn',      name: 'Dawn',      clock: '05:40', sky: [0x24466e, 0xf6b26b], sun: 0xffd9a0, fog: 0x8fb4c7, water: 0x1d6f7a },
  { id: 'morning',   name: 'Morning',   clock: '08:10', sky: [0x3d7ea6, 0xcfe8dd], sun: 0xfff2cf, fog: 0xa8c8c4, water: 0x1b7f86 },
  { id: 'noon',      name: 'Noon',      clock: '12:00', sky: [0x2f7fc4, 0xbfe6f2], sun: 0xffffff, fog: 0xb9d9de, water: 0x14919b },
  { id: 'afternoon', name: 'Afternoon', clock: '15:30', sky: [0x35648f, 0xf6c177], sun: 0xffe3ae, fog: 0xa9bfc0, water: 0x1a7585 },
  { id: 'dusk',      name: 'Dusk',      clock: '18:20', sky: [0x1f2c52, 0xe86a3c], sun: 0xffb36b, fog: 0x7d93ad, water: 0x125263 },
  { id: 'night',     name: 'Night',     clock: '21:05', sky: [0x0b1633, 0x274069], sun: 0xbfd4ff, fog: 0x33455e, water: 0x0d4258 },
];

export const SPOTS = [
  {
    id: 'mangrove', name: 'Mangrove Mouth', depth: '2–5 m', risk: 'Low snag',
    blurb: 'Roots and shade. Small, steady fish that tap twice before they commit.',
    castRange: [10, 20], snagChance: 0.02, sizeBias: 0.85,
  },
  {
    id: 'reef', name: 'Reef Shelf', depth: '8–14 m', risk: 'Coral snag',
    blurb: 'Colour over coral heads. Dawn and dusk fish, worth real coin.',
    castRange: [16, 28], snagChance: 0.07, sizeBias: 1.0,
  },
  {
    id: 'deep', name: 'Deep Channel', depth: '25–40 m', risk: 'Hard pull',
    blurb: 'The ferry lane. Big night fish that take the lure and run.',
    castRange: [24, 38], snagChance: 0.04, sizeBias: 1.3,
  },
];

// bite: how the fish announces itself — the read the player must make.
//   nibble = small fish, hook on the first dip
//   tap    = two taps, hook on the second
//   pull   = wait for the full pull, hooking early tears the lure free
export const SPECIES = [
  // Mangrove Mouth
  { id: 'mudskipper', name: 'Mudskipper',      spot: 'mangrove', hours: ['dawn', 'morning', 'afternoon'], bite: 'nibble', kg: [0.2, 0.6],  price: 6,   fight: 0.25, body: 0x8a7a4e, belly: 0xd8c98f, pattern: 'spots',   fin: 0x5d5133 },
  { id: 'archer',     name: 'Archerfish',      spot: 'mangrove', hours: ['morning', 'noon', 'afternoon'], bite: 'tap',    kg: [0.4, 1.1],  price: 11,  fight: 0.4,  body: 0xc9d4d6, belly: 0xf4f1e4, pattern: 'bands',   fin: 0x3c4a4e },
  { id: 'catfish',    name: 'Whisker Catfish', spot: 'mangrove', hours: ['dusk', 'night'],                bite: 'pull',   kg: [1.2, 3.4],  price: 18,  fight: 0.65, body: 0x4e5a63, belly: 0xaebfc4, pattern: 'plain',   fin: 0x2e383e, whiskers: true },
  { id: 'goby',       name: 'Lantern Goby',    spot: 'mangrove', hours: ['night'],                        bite: 'nibble', kg: [0.1, 0.4],  price: 14,  fight: 0.2,  body: 0x3f6f8f, belly: 0xbfe3ff, pattern: 'glow',    fin: 0x9fd8ff },
  { id: 'snapper-juv',name: 'Mangrove Snapper',spot: 'mangrove', hours: ['dawn', 'dusk'],                 bite: 'tap',    kg: [0.8, 2.2],  price: 16,  fight: 0.55, body: 0xb85c48, belly: 0xf2c9a4, pattern: 'plain',   fin: 0x7e3a2c },
  { id: 'mudcrab',    name: 'Mangrove Mud Crab', spot: 'mangrove', hours: ['dawn', 'afternoon', 'dusk'], bite: 'tap', kg: [0.5, 1.4], price: 17, fight: 0.5, body: 0x8c4a2f, belly: 0xe0b48c, pattern: 'spots', fin: 0x5d2f1c },
  { id: 'halfbeak',   name: 'Silver Halfbeak', spot: 'mangrove', hours: ['morning', 'afternoon'], bite: 'nibble', kg: [0.2, 0.7], price: 10, fight: 0.3, body: 0xb8ccd4, belly: 0xf6f2e2, pattern: 'plain', fin: 0x4e6e7a, bill: true },
  { id: 'eel',        name: 'Ribbon Eel',      spot: 'mangrove', hours: ['night', 'dawn'],                bite: 'pull',   kg: [0.9, 2.6],  price: 22,  fight: 0.8,  body: 0x2e7d6b, belly: 0xa8e6cf, pattern: 'bands',   fin: 0xf2d16b, eel: true },
  // Reef Shelf
  { id: 'clown',      name: 'Ember Clownfish', spot: 'reef', hours: ['morning', 'noon'],                  bite: 'nibble', kg: [0.1, 0.3],  price: 9,   fight: 0.2,  body: 0xf2762e, belly: 0xffffff, pattern: 'bands',   fin: 0xd35400 },
  { id: 'parrot',     name: 'Parrotfish',      spot: 'reef', hours: ['noon', 'afternoon'],                bite: 'tap',    kg: [1.0, 3.0],  price: 24,  fight: 0.6,  body: 0x2ea8a0, belly: 0x9fe8d8, pattern: 'spots',   fin: 0xf26d9d },
  { id: 'grouper',    name: 'Coral Grouper',   spot: 'reef', hours: ['dawn', 'dusk', 'night'],            bite: 'pull',   kg: [2.5, 6.5],  price: 38,  fight: 0.9,  body: 0x9c5a3c, belly: 0xe8c39a, pattern: 'spots',   fin: 0x6e3d26 },
  { id: 'surgeon',    name: 'Blue Surgeonfish',spot: 'reef', hours: ['morning', 'afternoon'],             bite: 'tap',    kg: [0.5, 1.4],  price: 19,  fight: 0.5,  body: 0x2456c8, belly: 0x7fb2ff, pattern: 'plain',   fin: 0xf2d16b },
  { id: 'lionfish',   name: 'Lionfish',        spot: 'reef', hours: ['dusk', 'night'],                    bite: 'nibble', kg: [0.6, 1.8],  price: 30,  fight: 0.45, body: 0xe8e0d0, belly: 0xffffff, pattern: 'bands',   fin: 0x8e2f2f, spines: true },
  { id: 'wrasse',     name: 'Harlequin Wrasse', spot: 'reef', hours: ['morning', 'noon', 'afternoon'], bite: 'tap', kg: [0.4, 1.2], price: 21, fight: 0.45, body: 0x7a3fae, belly: 0xf2d16b, pattern: 'bands', fin: 0x2ea8a0 },
  { id: 'angelfish',  name: 'Emperor Angelfish', spot: 'reef', hours: ['dawn', 'morning', 'dusk'], bite: 'nibble', kg: [0.3, 0.9], price: 26, fight: 0.35, body: 0x1f3a8c, belly: 0xf6f2e2, pattern: 'bands', fin: 0xf2d16b },
  { id: 'trevally',   name: 'Golden Trevally', spot: 'reef', hours: ['dawn', 'morning', 'dusk'],          bite: 'pull',   kg: [2.0, 5.5],  price: 42,  fight: 1.0,  body: 0xd9a441, belly: 0xf7e3ae, pattern: 'plain',   fin: 0x9c721f },
  // Deep Channel
  { id: 'mackerel',   name: 'Spanish Mackerel',spot: 'deep', hours: ['dawn', 'morning', 'afternoon'],     bite: 'tap',    kg: [1.5, 4.5],  price: 34,  fight: 0.85, body: 0x7fa3b8, belly: 0xeaf4f8, pattern: 'spots',   fin: 0x33566b },
  { id: 'tuna',       name: 'Emberfin Tuna',   spot: 'deep', hours: ['dusk', 'night'],                    bite: 'pull',   kg: [6, 16],     price: 85,  fight: 1.5,  body: 0x2a6ea8, belly: 0xd7e8f2, pattern: 'plain',   fin: 0xf2762e },
  { id: 'mahi',       name: 'Mahi-Mahi',       spot: 'deep', hours: ['noon', 'afternoon'],                bite: 'tap',    kg: [3, 9],      price: 58,  fight: 1.15, body: 0x3fae6a, belly: 0xf2d16b, pattern: 'spots',   fin: 0x1f7a8c },
  { id: 'sword',      name: 'Moon Swordfish',  spot: 'deep', hours: ['night'],                            bite: 'pull',   kg: [9, 24],     price: 140, fight: 1.9,  body: 0x3a3f6e, belly: 0xc9d2f2, pattern: 'plain',   fin: 0x23264a, bill: true },
  { id: 'barracuda',  name: 'Barracuda',       spot: 'deep', hours: ['dawn', 'noon', 'dusk'],             bite: 'tap',    kg: [2.5, 7],    price: 52,  fight: 1.2,  body: 0x9fb4ba, belly: 0xeef4f4, pattern: 'bands',   fin: 0x4a5d63 },
  { id: 'sailfish',   name: 'Sailfish',        spot: 'deep', hours: ['dawn', 'afternoon', 'dusk'], bite: 'pull', kg: [8, 22], price: 125, fight: 1.8, body: 0x2b4a8c, belly: 0xd7e8f2, pattern: 'bands', fin: 0x7a3fae, bill: true },
  { id: 'wahoo',      name: 'Wahoo',           spot: 'deep', hours: ['morning', 'noon', 'dusk'], bite: 'tap', kg: [4, 12], price: 72, fight: 1.3, body: 0x3f6f8f, belly: 0xeaf4f8, pattern: 'bands', fin: 0x1f3d4d },
  { id: 'oarfish',    name: 'Oarfish',         spot: 'deep', hours: ['night', 'dawn'],                    bite: 'pull',   kg: [5, 14],     price: 120, fight: 1.35, body: 0xc7d3dd, belly: 0xf4f8fa, pattern: 'bands',   fin: 0xd94f4f, eel: true },
];

// 30 lures & gear. Drafted pick-1-of-3 between tides, or bought in the shop.
// Sets of two switch a bonus on — the build decision between tides.
export const GEAR = [
  { id: 'shrimp',    name: 'Live Shrimp',      kind: 'bait',  set: 'Lantern', price: 12, desc: '+mangrove bite rate',        mods: { spotBoost: 'mangrove' } },
  { id: 'lantern',   name: 'Green Lantern',    kind: 'gear',  set: 'Lantern', price: 30, desc: 'night fish bite sooner',     mods: { nightBite: 0.6 } },
  { id: 'glowjig',   name: 'Glow Jig',         kind: 'lure',  set: 'Lantern', price: 26, desc: '+goby, eel, oarfish',        mods: { speciesBoost: ['goby', 'eel', 'oarfish'] } },
  { id: 'squid',     name: 'Squid Strip',      kind: 'bait',  set: 'Deep',    price: 16, desc: '+deep channel bite rate',    mods: { spotBoost: 'deep' } },
  { id: 'wire',      name: 'Wire Leader',      kind: 'gear',  set: 'Deep',    price: 34, desc: 'line snaps 40% slower',      mods: { snapResist: 0.6 } },
  { id: 'deepjig',   name: 'Coffin Jig 200g',  kind: 'lure',  set: 'Deep',    price: 40, desc: '+tuna & swordfish',          mods: { speciesBoost: ['tuna', 'sword'] } },
  { id: 'crab',      name: 'Reef Crab',        kind: 'bait',  set: 'Reef',    price: 14, desc: '+reef bite rate',            mods: { spotBoost: 'reef' } },
  { id: 'polar',     name: 'Polarised Glasses',kind: 'gear',  set: 'Reef',    price: 28, desc: 'see the fish under the bobber', mods: { seeFish: true } },
  { id: 'spoon',     name: 'Brass Spoon',      kind: 'lure',  set: 'Reef',    price: 24, desc: '+trevally & parrotfish',     mods: { speciesBoost: ['trevally', 'parrot'] } },
  { id: 'bamboo',    name: 'Bamboo Rod',       kind: 'rod',   set: 'Harbour', price: 45, desc: 'reel 20% faster',            mods: { reel: 1.2 } },
  { id: 'carbon',    name: 'Carbon Rod',       kind: 'rod',   set: 'Harbour', price: 90, desc: 'reel 45% faster',            mods: { reel: 1.45 } },
  { id: 'drag',      name: 'Smooth Drag Reel', kind: 'gear',  set: 'Harbour', price: 55, desc: 'surges build tension slower',mods: { drag: 0.7 } },
  { id: 'fly',       name: 'Mangrove Fly',     kind: 'lure',  set: 'Lantern', price: 18, desc: '+archerfish & snapper',      mods: { speciesBoost: ['archer', 'snapper-juv'] } },
  { id: 'popper',    name: 'Dawn Popper',      kind: 'lure',  set: 'Reef',    price: 32, desc: 'dawn/dusk fish strike harder',mods: { edgeHours: true } },
  { id: 'minnow',    name: 'Silver Minnow',    kind: 'lure',  set: 'Deep',    price: 36, desc: '+mackerel & barracuda',      mods: { speciesBoost: ['mackerel', 'barracuda'] } },
  { id: 'chum',      name: 'Chum Bucket',      kind: 'gear',  set: 'Harbour', price: 22, desc: 'fish arrive 35% sooner',     mods: { biteSpeed: 0.65 } },
  { id: 'net',       name: 'Landing Net',      kind: 'gear',  set: 'Harbour', price: 38, desc: 'land fish 3 m sooner',       mods: { landRange: 3 } },
  { id: 'gloves',    name: 'Deck Gloves',      kind: 'gear',  set: 'Deep',    price: 20, desc: 'hold tension 15% longer',    mods: { snapResist: 0.85 } },
  { id: 'float',     name: 'Cork Float XL',    kind: 'gear',  set: 'Lantern', price: 15, desc: 'bite window 40% wider',      mods: { hookWindow: 1.4 } },
  { id: 'hook',      name: 'Circle Hooks',     kind: 'gear',  set: 'Reef',    price: 21, desc: 'tap fish hook themselves',   mods: { autoTap: true } },
  { id: 'line',      name: 'Braided Line',     kind: 'gear',  set: 'Harbour', price: 48, desc: 'tension cap +25',            mods: { tensionCap: 25 } },
  { id: 'knife',     name: 'Fillet Knife',     kind: 'gear',  set: 'Harbour', price: 26, desc: 'every fish sells +15%',      mods: { priceMult: 1.15 } },
  { id: 'ice',       name: 'Ice Box',          kind: 'gear',  set: 'Lantern', price: 33, desc: 'night catch sells +30%',     mods: { nightPrice: 1.3 } },
  { id: 'sardine',   name: 'Sardine Strips',   kind: 'bait',  set: 'Deep',    price: 15, desc: '+wahoo & sailfish',          mods: { speciesBoost: ['wahoo', 'sailfish'] } },
  { id: 'crabpot',   name: 'Crab Pot',         kind: 'gear',  set: 'Lantern', price: 24, desc: '+mud crab & catfish',        mods: { speciesBoost: ['mudcrab', 'catfish'] } },
  { id: 'mirror',    name: 'Mirror Lure',      kind: 'lure',  set: 'Reef',    price: 29, desc: '+wrasse & angelfish',        mods: { speciesBoost: ['wrasse', 'angelfish'] } },
  { id: 'kite',      name: 'Kite Rig',         kind: 'gear',  set: 'Deep',    price: 44, desc: 'big fish tire 20% faster',   mods: { drag: 0.8 } },
  { id: 'scale',     name: 'Brass Scale',      kind: 'gear',  set: 'Harbour', price: 19, desc: 'every fish sells +8%',       mods: { priceMult: 1.08 } },
  { id: 'headlamp',  name: 'Headlamp',         kind: 'gear',  set: 'Lantern', price: 27, desc: 'bite window 25% wider',      mods: { hookWindow: 1.25 } },
  { id: 'bell',      name: 'Rod Bell',         kind: 'gear',  set: 'Reef',    price: 13, desc: 'the bite rings before it pulls', mods: { bell: true } },
];

export const SET_BONUS = {
  Lantern: 'Lantern set: night prices +20%, bites read earlier',
  Reef: 'Reef set: reef fish +25% coin',
  Deep: 'Deep set: big fish tire 25% faster',
  Harbour: 'Harbour set: casts cost no time on a miss',
};

// Eight regulars of the dawn auction. Each order is a named person, a species,
// a count and a deadline tide — fill it and their story moves.
export const REGULARS = [
  { id: 'bu-sari',   name: 'Bu Sari',   role: 'warung cook',        wants: 'snapper-juv', count: 2, byTide: 3, reward: 70,
    ask: '“Two mangrove snapper for the festival sambal, Laras. Before tide three.”',
    thanks: '“The sambal will sing. Your stall keeps its corner, sayang.”' },
  { id: 'pak-darto', name: 'Pak Darto', role: 'ferry captain',      wants: 'mackerel',    count: 3, byTide: 4, reward: 120,
    ask: '“Three mackerel for the crew, and I hold the ferry ten minutes for you.”',
    thanks: '“Crew fed. The ferry waits for Laras now — that is new.”' },
  { id: 'mei',       name: 'Mei-Lin',   role: 'aquarium keeper',    wants: 'clown',       count: 2, byTide: 2, reward: 55,
    ask: '“Two ember clownfish, alive and calm. The children named them already.”',
    thanks: '“Nemo and Bara. The tank glows like your lanterns.”' },
  { id: 'joko',      name: 'Joko',      role: 'rival stall boy',    wants: 'trevally',    count: 1, byTide: 5, reward: 95,
    ask: '“One golden trevally. Beat that and I sweep your stall all festival.”',
    thanks: '“Fine. FINE. Where is your broom, champion?”' },
  { id: 'nenek',     name: 'Nenek Ruk', role: 'net mender, 81',     wants: 'catfish',     count: 2, byTide: 6, reward: 80,
    ask: '“Whisker catfish, like your grandfather caught. Two, before the last tide.”',
    thanks: '“He would have pretended not to cry. So will I.”' },
  { id: 'sinta',     name: 'Sinta',     role: 'schoolteacher',      wants: 'angelfish',   count: 2, byTide: 4, reward: 85,
    ask: '“Two emperor angelfish for the classroom tank. The children drew them from memory.”',
    thanks: '“Better than the drawings. Thirty children just gasped at once.”' },
  { id: 'bimo',      name: 'Bimo',      role: 'ice seller',         wants: 'wahoo',       count: 1, byTide: 6, reward: 110,
    ask: '“One wahoo, Laras. My ice melts, my pride does not. Before tide six.”',
    thanks: '“Packed in my best ice. We split the festival stall fee, yes?”' },
  { id: 'aris',      name: 'Aris',      role: 'festival chef',      wants: 'tuna',        count: 1, byTide: 7, reward: 220,
    ask: '“One emberfin tuna for the festival table. The whole harbour will taste it.”',
    thanks: '“The harbour tasted it. Your name was on every plate.”' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);
export const spotById = (id) => SPOTS.find((s) => s.id === id);
export const gearById = (id) => GEAR.find((g) => g.id === id);
