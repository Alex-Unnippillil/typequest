import {baseKeys} from './key-motion.js';

// Same order as the two banks in key-motion. Each bank runs through
// letters, digits and marks. Only the first bank ends with Space.
const names={
  vanguard:[
    'Rising Sun','Backswing','Counter Cut','Dawn Shield','Eagle Strike',
    'Dagger Fan','Golden Guard','Forge Hammer','Incision','Closing Jaws',
    'Kingfisher','Lightning Bolt','Meteor Hammer','Helix','Wheel of Fire',
    'Plumed Lance','Quickstep','Red Tide','Serpent','Trident',
    'Undercut','Flying Wedge','Windmill','Crosscut','Rising Fork','Thunderclap',

    'Solar Eclipse','Blade Thrust','Dagger Sweep','Three Swords','Fourfold Cut',
    'Iron Compass','Sawtooth','Hammer Fall','Twin Saws','Blazing Wheel',

    'Low Feint','Level Thrust','Parallel Blades','Rear Guard','Shield Charge',
    'Falling Edge','Low Riposte','Feather Blade','Ember Knife','Shield Spin',
    'Rising Slash','Winged Greatsword',

    'Twin Suns','Return Stroke','Double Counter','Shield Escort','Soaring Eagle',
    'Fan of Steel','Royal Guard','Hammer and Steel','Twin Incisions','Iron Jaws',
    'Kingfisher Rush','Forked Lightning','Meteor Shower','Triple Helix','Solar Wheel',
    'Lance Charge','Flash Step','Crimson Flood','Serpent Fangs','Royal Trident',
    'Rising Riposte','Spearhead','Steel Cyclone','Crimson Cross','Sky Splitter','Rolling Thunder',

    'Buckler Bash','Flash Thrust','Dagger Spiral','Portcullis','Flaming Brand',
    'Grinding Edge','Twin Peaks','Thunder Cleave','Star of Steel','Buckler Parry',

    'Twin Flames','Scorched Earth','Anvil Cross','Winged Hammer','Wing Sweep',
    'Vertical Cleave','Dancing Knives','Knife Volley','Reverse Blades','Pincer Strike','Raptor Hook'
  ],
  arcanist:[
    'Astrolabe','Butterfly','Chasing Moons','Dragon Breath','Eclipse',
    'Frost Crystal','Gravity Well','Hourglass','Ice Shards','Jeweled Ribbon',
    'Ward Key','Lightning Flash','Comet Swarm','Night Bloom','Orrery',
    'Prism','Quill Stroke','Open Grimoire','Astral Serpent','Tempest',
    'Ice Lance','Veil Pierce','Starlit Wings','Crossed Rays','Star Branch','Storm Spiral',

    'Celestial Ring','Shooting Star','Twin Jewels','Prism Trio','Polar Star',
    'Pentacle','Sixfold Seal','Seven Sisters','Infinity Loop','Nine Tails',

    'Scribe’s Quill','Ray Barrage','Parallel Rays','Waxing Moon','Waning Moon',
    'Falling Light','Comet Trail','Amethyst','Lunar Hook','Nova','Frost Spike','Archmage’s Crown',

    'Golden Compass','Monarch Flight','Lunar Pursuit','Dragon Roar','Total Eclipse',
    'Winter Seal','Singularity','Sands of Time','Glacial Volley','Gilded Jewel',
    'Key of Heaven','Chain Lightning','Comet Storm','Midnight Flower','Grand Orrery',
    'Solar Prism','Quill of Fate','Forbidden Tome','Cosmic Coil','Heaven’s Tempest',
    'Glacial Drill','Rift Walker','Seraph Wings','Stellar Cross','World Tree','Storm Crown',

    'Moon Cradle','Twin Bolts','Eye of the Void','Crystal Cage','Arcane Vortex',
    'Binary Stars','Ice Fan','Orbital Knot','Supernova','Crescent Jewel',

    'Silken Petal','Frost Line','Crystal Cross','Blooming Tome','Butterfly Crown',
    'Gatekeeper','Gemini','Twin Prisms','Frost Wing','Thunder Wing','Veiled Oracle'
  ],
  ranger:[
    'Alder Fork','Bramble','Crescent Wind','Dragonfly','Eagle Wings',
    'Foxfire','Gale Rings','Harpoon','Ice Reed','Jay Feather',
    'Kingfisher Dive','Laurel','Mantis','Needle Rain','Owl’s Eye',
    'Peregrine','Quiver Burst','Reed Storm','Sidewinder','Barbed Trident',
    'Updraft','Viper','Leaf Wheel','Crosswind','Yew Bow','Lightning Root',

    'Guiding Star','Silver Lance','Braided Flight','Three Thorns','Hawk Circle',
    'Wild Bloom','Thorn Wreath','Firefly Trail','Linked Rings','Arrow Rain',

    'Wind Pennant','River Skim','Twin Rails','Opening Leaves','Closing Leaves',
    'Reaper’s Scythe','Seed Spiral','Comet Plume','Hook Shot','Setting Sun','Rising Wind','Gust Volley',

    'Alder Split','Golden Bramble','Crescent Volley','Dragonfly Swarm','Eagle Talons',
    'Foxfire Trail','Howling Gale','Whaler’s Barb','Glass Reeds','Jay’s Crest',
    'River Ambush','Laurel Crown','Mantis Claws','Needle Hail','Night Watch',
    'Falcon Dive','Full Quiver','Reed Barrage','Coiling Vines','Thorn Trident',
    'Thermal Lift','Viper Strike','Forest Cyclone','Shearing Wind','Twin Bowstrings','Thunder Roots',

    'Star Escort','Lance Formation','Woven Volley','Thorn Rush','Circling Hawks',
    'Petal Escort','Briar Halo','Firefly Swarm','Ring Flight','Arrow Deluge',

    'Twin Pennants','Flanking Shot','Leaf Burst','Forest Gate','Bramble Gate',
    'Harvest Sweep','Twin Seeds','Double Plume','Returning Barb','Solar Arrow','Wind Eddy'
  ]
};

export function moveName(m) {
  return names[m.id][m.index+(m.shift ? baseKeys.length : 0)];
}
