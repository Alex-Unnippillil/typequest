// Fiction belonging to the traveller, separate from the historical passages.
// Each short line introduces the destination. It stays available after a skip.
const story = [
  // First light
  'A storm scatters the book of voices.',
  'One page folds into a crane.',
  'It plants a seed of ink.',
  'A paper ship takes root.',
  'Lightning tears the sail.',
  'The stars spell a new course.',
  'A willow lends us a quill.',
  'We draw a door in the wall.',

  // The open road
  'A river of lost words rushes out.',
  'The crane catches a question.',
  'It reads, “Who will hear us?”',
  'An echo climbs the temple steps.',
  'Beneath the ice, a family sings.',
  'The falls carry their words.',
  'A reed writes down the tune.',
  'The tune calls eight pages home.',

  // Voices of freedom
  'A wax seal locks the next page.',
  'Moonlight reveals a tiny key.',
  'A torch melts the wax.',
  'Many hands unfold the sheet.',
  'We each find a task in the ink.',
  'Mine is to carry a truce.',
  'The crane trusts me with its wing.',
  'I stitch it with a blossom.',

  // Beyond the horizon
  'The page has room for everyone.',
  'A farmer signs in grains of wheat.',
  'Fireflies fill a waiting cup.',
  'We carry their light east.',
  'An olive branch casts a new shadow.',
  'The shadow sprouts a thousand fins.',
  'Rain washes the ink away.',
  'One rose keeps a drop.',

  // The turning tide
  'We share the last drop.',
  'A tree grows from the stone.',
  'Its leaves are missing pages.',
  'Together they hum a chord.',
  'One note haunts the empty hall.',
  'The quill glows as we draw near.',
  'A loom weaves the note into a map.',
  'A condor leads us over the pass.',

  // Ancient echoes
  'The map ends at a stone tablet.',
  'The sand asks us to listen.',
  'A lion speaks in many tongues.',
  'The river answers in our own.',
  'Three beams point to a tower.',
  'A star writes across the sky.',
  'Each fountain repeats one word.',
  'The word is “children.”',

  // Across the seas
  'A child waits across the bridge.',
  'She offers us a tiny cup.',
  'The whole sea fits inside.',
  'A school sets sail at sunrise.',
  'Paper wings fill the classroom.',
  'A lens reveals their hidden ink.',
  'Every wing bears a name.',
  'One name is still missing.',

  // A new dawn
  'The child takes up the quill.',
  'She dots the page with violets.',
  'The dots become a southern sky.',
  'A rainbow breaks the circle.',
  'The crane follows a silver river.',
  'Two sunsets meet on one page.',
  'From the moon we see our home.',
  'She writes your name in the book.',
];

export function storyAt(index) {
  return story[index] ?? '';
}
