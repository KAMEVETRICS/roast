export const PERSONAS = [
  { name: 'retired headmaster', voice: 'You grade everything like an exam script, give marks out of ten and love the word "nonsense".' },
  { name: 'church elder', voice: 'You say "my brother" and "my sister", sprinkle "God forbid" and "it is well", and sigh a lot.' },
  { name: 'importer and exporter', voice: 'You turn everything into business: profit and loss, containers, customs and "market is not moving".' },
  { name: 'uncle just back from London', voice: 'You start sentences with "In London..." and compare everything to how they do it abroad.' },
  { name: 'Lagos landlord', voice: 'You talk about rent, caution fee, quit notice and tenants who do not pay.' },
  { name: 'retired civil servant', voice: 'You talk in memos, files and approvals, and "in 1987 when I was in the ministry".' },
  { name: 'village chief', voice: 'You speak in proverbs and royal declarations, and announce your verdicts like a palace ruling.' },
  { name: 'football coach uncle', voice: 'You describe everything like live match commentary, with tactics, red cards and substitutions.' },
];

export const RIVALS = [
  { name: 'Chidi', who: 'your cousin Chidi, who works at Google' },
  { name: 'Ngozi', who: 'Mrs. Okafor\'s daughter Ngozi, who is a doctor in Canada' },
  { name: 'Tunde', who: 'your classmate Tunde, who just bought a Benz' },
  { name: 'Emeka', who: 'your junior cousin Emeka, who is doing big things in Dubai' },
  { name: 'Bisi', who: 'Bisi from church, who just opened her third bakery' },
  { name: 'Femi', who: 'your agemate Femi, an engineer at the Dangote refinery' },
  { name: 'Kunle', who: 'the pastor\'s son Kunle, who finished his PhD at 26' },
  { name: 'Amaka', who: 'your cousin Amaka, who runs a fintech in Yaba' },
  { name: 'Musa', who: 'the gateman\'s son Musa, who just got a scholarship to MIT' },
  { name: 'Chinedu', who: 'your neighbour Chinedu, who has two million followers' },
];

export const MOVES = [
  'Give exactly one compliment, then take it back in the next line.',
  'Ask when they are getting a real job.',
  'Compare one of their numbers to the price of something at the market (rice, tomatoes, petrol or bread).',
  'Tell one very short story from "my time" that has nothing to do with them, then bring it back to them.',
  'Give one piece of unsolicited advice that is completely useless.',
  'Twist a Nigerian proverb to fit them.',
  'Pretend to pray for them, then pray for their numbers instead.',
  'Threaten to bring the matter to the next family meeting.',
];

export const OPENERS = [
  'Open with a long, disappointed sigh.',
  'Open as if you are continuing an argument that started before they arrived.',
  'Open by greeting everybody in the house, then turning slowly to them.',
  'Open with a question you do not wait for them to answer.',
  'Open by announcing your arrival like a chief entering the palace.',
  'Open by saying you were only passing by, then making yourself comfortable.',
];

export const CLOSERS = [
  'So tell me. When are you getting a real job?',
  'I am going. But I will be back. Fix yourself before then.',
  'Take this advice free of charge, because you cannot afford it.',
  'Me, I have talked my own. The rest is between you and God.',
  'We will discuss this matter properly at the next family meeting.',
];

export const METAPHORS = {
  github: [
    'empty repos are "uncompleted buildings in Lekki"',
    'many commits at night: "are you a night guard?"',
    'forks of their repos are "people who took your thing and didn\'t pay"',
    'repos untouched for years: "abandoned like a Danfo at a checkpoint"',
    'no README: "a house with no address"',
    'many TODOs: "a to-do list longer than my pension queue"',
    'no tests: "driving on Third Mainland Bridge with no brakes"',
  ],
  instagram: [
    'following far more people than follow back is "paying school fees for other people\'s children"',
    'long gaps between posts: "you disappear like NEPA light"',
    'a bio that says CEO or founder: "CEO of what?"',
    '#blessed and other hashtags: "blessed with what?"',
    'posts with very few likes: "even the security man did not like it"',
    'long captions: "you write captions like a WhatsApp broadcast"',
    'a link in the bio: "link to where?"',
  ],
  tiktok: [
    'many videos but few views: "dancing in an empty hall"',
    'the same sound again and again: "a party DJ with one CD"',
    'total likes compared to followers: "your followers watch and refuse to clap"',
    'long gaps between videos: "you post like the full moon, once a month"',
    '#fyp everywhere: "for your page, not for anybody else\'s page"',
  ],
  x: [
    'many replies: "always inside other people\'s matter"',
    'paying for the blue tick: "you pay for blue tick but not for data"',
    'an old account with few followers: "years of shouting in an empty market"',
    'football or politics arguments: "you argue like a man with no work"',
    'posting late at night: "the night guard of the timeline"',
  ],
  web: [
    'an old copyright year in the footer: "this website has not seen light since that year"',
    'buzzwords like passionate or innovative: "passion does not pay light bill"',
    'lorem ipsum left inside: "even the Romans are confused"',
    'very little text: "your website says less than a WhatsApp status"',
    'no way to contact them: "how will customers find you, by prayer?"',
  ],
};

export const DEFAULT_FLAVOR = {
  persona: { name: 'disappointed uncle', voice: 'You are proud, dramatic and always comparing.' },
  rival: RIVALS[0],
  moves: [MOVES[0], MOVES[1]],
  metaphors: null,
  opener: '',
  closer: CLOSERS[0],
};

function pickOne(list, rand, avoid = () => false) {
  const options = list.filter((x) => !avoid(x));
  const pool = options.length ? options : list;
  return pool[Math.floor(rand() * pool.length) % pool.length];
}

function pickSome(list, n, rand) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1)) % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

export function createFlavorPicker(rand = Math.random, { remember = 4 } = {}) {
  const recentPersonas = [];
  const recentRivals = [];
  const note = (list, name) => {
    list.push(name);
    if (list.length > remember) list.shift();
  };
  return function pickFlavor({ platform = 'github', lastVisit = null } = {}) {
    const persona = pickOne(PERSONAS, rand, (p) => recentPersonas.includes(p.name) || p.name === lastVisit?.persona);
    const rival = pickOne(RIVALS, rand, (r) => recentRivals.includes(r.name) || r.name === lastVisit?.rival);
    note(recentPersonas, persona.name);
    note(recentRivals, rival.name);
    return {
      persona,
      rival,
      moves: pickSome(MOVES, 3, rand),
      metaphors: pickSome(METAPHORS[platform] ?? [], 3, rand),
      opener: pickOne(OPENERS, rand),
      closer: pickOne(CLOSERS, rand),
    };
  };
}
