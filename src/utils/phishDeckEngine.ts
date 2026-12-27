/**
 * KS2 E-Safety & Phishing Scenario Deck Engine
 * © 2026–2027 Mohammed Omar. All Rights Reserved.
 *
 * Provides 36 authentic KS2 Cyber-Safety scenarios across 3 difficulty waves
 * with Fisher-Yates shuffling and session-level non-repeating deck cycling.
 */

export interface PhishScenarioCard {
  id: string;
  wave: 1 | 2 | 3;
  sender: string;
  subject: string;
  message: string;
  urlOrTag: string;
  isPhish: boolean;
  tip: string;
  redFlag?: string;
}

export const PHISH_SCENARIO_DECK: PhishScenarioCard[] = [
  // ── WAVE 1: EASY (12 cards: 6 Phish, 6 Safe) ──────────────────────────
  {
    id: 'w1-p1',
    wave: 1,
    sender: 'free-vbux-now@priz3s.ru',
    subject: 'FREE 50,000 Game Tokens — Click Now!',
    message: 'Enter your school password and parent bank PIN in the next 2 minutes to claim!',
    urlOrTag: 'http://free-robux-claim.xyz',
    isPhish: true,
    redFlag: 'Asks for password + impossible free prize + sketchy URL',
    tip: 'Never enter your password or parent details for "free prize" offers — they are classic phishing traps.',
  },
  {
    id: 'w1-s1',
    wave: 1,
    sender: 'office@nis-westbay.edu.qa',
    subject: 'School Reading Week — Friday Dress-Up',
    message: 'Reminder: Bring your favourite storybook this Friday for KS2 World Book Day assembly.',
    urlOrTag: 'https://nis-westbay.edu.qa/news',
    isPhish: false,
    tip: 'Official .edu.qa school domain, no urgent threat, and no request for passwords or personal data.',
  },
  {
    id: 'w1-p2',
    wave: 1,
    sender: 'security-alert@g00gle-verify.biz',
    subject: 'URGENT: Account BANNED in 3 Minutes!',
    message: 'Click the link immediately and type your username and PIN or all your homework is deleted!',
    urlOrTag: 'http://g00gle-verify.biz/login',
    isPhish: true,
    redFlag: 'Fake spelling (g00gle with zeros) + panic countdown',
    tip: 'Scammers use scary countdowns and fake spellings like "g00gle" to rush you into clicking.',
  },
  {
    id: 'w1-s2',
    wave: 1,
    sender: 'Mr. Omar · Computing Teacher',
    subject: 'MyComputing Homework Reminder',
    message: 'Well done Year 4! Practise your Algorithms lesson on MyComputing before Thursday.',
    urlOrTag: 'Internal School Portal',
    isPhish: false,
    tip: 'A clear reminder from your real teacher inside the school portal asking for no secret information.',
  },
  {
    id: 'w1-p3',
    wave: 1,
    sender: 'stranger_gamer99',
    subject: 'Send me a photo in your school uniform',
    message: 'Hey! Tell me which school you go to and your home street so we can meet up!',
    urlOrTag: 'Unknown Game Chat DM',
    isPhish: true,
    redFlag: 'Stranger asking for personal info & photos',
    tip: 'Never share your school name, uniform photo, or home address with strangers online. Tell a trusted adult.',
  },
  {
    id: 'w1-s3',
    wave: 1,
    sender: 'library@nis-westbay.edu.qa',
    subject: 'Library Book Due Back Next Tuesday',
    message: 'Please return "Coding for Beginners" to the KS2 library shelf on Tuesday morning.',
    urlOrTag: 'https://nis-westbay.edu.qa/library',
    isPhish: false,
    tip: 'A genuine school library reminder from the official school email address.',
  },
  {
    id: 'w1-p4',
    wave: 1,
    sender: 'win-a-tablet@lucky-draw99.top',
    subject: 'CONGRATULATIONS! You Won a New iPad!',
    message: 'You are our 1,000,000th visitor! Type your full name, age, and address to deliver it.',
    urlOrTag: 'http://lucky-ipad-claim.top',
    isPhish: true,
    redFlag: 'Random prize you never entered + asks for home address',
    tip: 'If you never entered a competition, you cannot win it! Close pop-up prize messages right away.',
  },
  {
    id: 'w1-s4',
    wave: 1,
    sender: 'BBC Bitesize KS2',
    subject: 'How Do Computer Networks Work?',
    message: 'Watch our 2-minute animation and try the short KS2 quiz on routers and packets.',
    urlOrTag: 'https://www.bbc.co.uk/bitesize/ks2',
    isPhish: false,
    tip: 'Trusted educational website (bbc.co.uk) with HTTPS padlock and zero personal data requested.',
  },
  {
    id: 'w1-p5',
    wave: 1,
    sender: 'virus-cleaner@fix-pc-fast.net',
    subject: 'WARNING: 47 VIRUSES FOUND ON YOUR DEVICE!',
    message: 'Download SuperCleaner.exe right now or your tablet will explode in 60 seconds!',
    urlOrTag: 'http://fix-pc-fast.net/download.exe',
    isPhish: true,
    redFlag: 'Scareware pop-up pushing an unknown .exe download',
    tip: 'Real antivirus tools never shout fake alarms in a web browser. Never download random .exe files.',
  },
  {
    id: 'w1-s5',
    wave: 1,
    sender: 'Scratch Team (MIT)',
    subject: 'Your Coding Project Was Saved',
    message: 'Your Maze Game remix is saved safely in your Scratch My Stuff folder.',
    urlOrTag: 'https://scratch.mit.edu',
    isPhish: false,
    tip: 'Official scratch.mit.edu educational platform notification with no suspicious links.',
  },
  {
    id: 'w1-p6',
    wave: 1,
    sender: 'admin-password@school-helpdesk.cc',
    subject: 'Reply With Your Login Password Today',
    message: 'Hi pupil, we lost our list. Please email back your password and your parent email password.',
    urlOrTag: 'http://school-helpdesk.cc',
    isPhish: true,
    redFlag: 'Asks you to reply with your password',
    tip: 'Real teachers and IT staff will NEVER ask you to email or type out your password.',
  },
  {
    id: 'w1-s6',
    wave: 1,
    sender: 'PE Department · NIS West Bay',
    subject: 'House Sports Day Reminder',
    message: 'Remember to wear your House T-shirt and bring a labelled water bottle tomorrow.',
    urlOrTag: 'https://nis-westbay.edu.qa/sport',
    isPhish: false,
    tip: 'Normal school notice with a verified school link and no request for private information.',
  },

  // ── WAVE 2: MEDIUM (12 cards: 6 Phish, 6 Safe) ────────────────────────
  {
    id: 'w2-p1',
    wave: 2,
    sender: 'support@scratch-mit-free.org',
    subject: 'Unlock Secret Pro Blocks on Scratch!',
    message: 'Sign in with your Scratch username and password on our partner site to get gold blocks.',
    urlOrTag: 'http://scratch-mit-free.org/signin',
    isPhish: true,
    redFlag: 'Lookalike domain (not scratch.mit.edu) asking for login',
    tip: 'Check the real web address carefully! Official Scratch is always scratch.mit.edu, never a hyphenated copy.',
  },
  {
    id: 'w2-s1',
    wave: 2,
    sender: 'School Portal · E-Safety Tip',
    subject: 'Choose a Fun Nickname Instead of Your Real Name',
    message: 'Using a creative screen name like "PixelComet42" keeps your identity private in games.',
    urlOrTag: 'https://nis-westbay.edu.qa/esafety',
    isPhish: false,
    tip: 'Great privacy habit! Nicknames protect your real identity while still letting you enjoy games.',
  },
  {
    id: 'w2-p2',
    wave: 2,
    sender: 'classmate_ali_real (New Account)',
    subject: 'Hey its me Ali, lost my account!',
    message: 'Quick! Send me the 6-digit code that just arrived on your parent phone so I can log back in.',
    urlOrTag: 'Direct Message · Unverified',
    isPhish: true,
    redFlag: 'Asking for a 6-digit one-time security code',
    tip: 'NEVER share a 6-digit verification code with anyone — even if the message claims to be a friend.',
  },
  {
    id: 'w2-s2',
    wave: 2,
    sender: 'Childnet International',
    subject: 'SMART Rules Poster for KS2',
    message: 'Safe, Meet, Accepting, Reliable, Tell — download our classroom poster with your teacher.',
    urlOrTag: 'https://www.childnet.com/resources',
    isPhish: false,
    tip: 'Childnet is a trusted children’s online safety charity using HTTPS.',
  },
  {
    id: 'w2-p3',
    wave: 2,
    sender: 'delivery-qatar-post@track-parcel.info',
    subject: 'Your Parcel Is Stuck — Pay 5 QAR Fee Now',
    message: 'Click this link and enter a credit card number within 1 hour or your package is destroyed.',
    urlOrTag: 'http://track-parcel.info/pay',
    isPhish: true,
    redFlag: 'Fake delivery fee + unverified .info domain + urgency',
    tip: 'Fake parcel texts try to steal payment card details. Always check with a parent or guardian.',
  },
  {
    id: 'w2-s3',
    wave: 2,
    sender: 'Code.org Classroom',
    subject: 'Hour of Code Certificate Ready',
    message: 'Great work finishing Dance Party! Ask your teacher to print your certificate in class.',
    urlOrTag: 'https://code.org/certificates',
    isPhish: false,
    tip: 'Official code.org HTTPS domain celebrating classwork with no personal info requested.',
  },
  {
    id: 'w2-p4',
    wave: 2,
    sender: 'minecraft-skins-hd@modpack.click',
    subject: 'Super Diamond Armor Mod (1-Click Install)',
    message: 'Turn off your device safety shield first, then install diamond_mod_setup.apk!',
    urlOrTag: 'http://modpack.click/setup.apk',
    isPhish: true,
    redFlag: 'Tells you to disable safety shields to install a file',
    tip: 'Any download asking you to turn off antivirus or safety shields is almost certainly malware.',
  },
  {
    id: 'w2-s4',
    wave: 2,
    sender: 'Wikimedia Commons',
    subject: 'Creative Commons Attribution Image',
    message: 'This space telescope photo is free for school slides when you credit NASA in the caption.',
    urlOrTag: 'https://commons.wikimedia.org',
    isPhish: false,
    tip: 'Using Creative Commons images and giving credit is safe, legal, and good digital citizenship.',
  },
  {
    id: 'w2-p5',
    wave: 2,
    sender: 'free-wifi-mall@open-hotspot.net',
    subject: 'Free Fast Wi-Fi — Log In With Your Email Password',
    message: 'To connect to Free Mall Wi-Fi, enter your Google or Apple email and password below.',
    urlOrTag: 'http://open-hotspot.net/auth',
    isPhish: true,
    redFlag: 'Public Wi-Fi portal asking for your personal email password',
    tip: 'Fake Wi-Fi portals steal passwords! Never type your personal account password into a random Wi-Fi page.',
  },
  {
    id: 'w2-s5',
    wave: 2,
    sender: 'Parent & Child Check-In',
    subject: 'Turn On Privacy Settings Together',
    message: 'Set your game profile to "Friends I Know in Real Life" and mute voice chat from strangers.',
    urlOrTag: 'Device Safety Settings',
    isPhish: false,
    tip: 'Setting accounts to private with a parent is one of the smartest ways to stay safe online.',
  },
  {
    id: 'w2-p6',
    wave: 2,
    sender: 'school-photos@nis-westbay-gallery.xyz',
    subject: 'See Funny Embarrassing Photo of You!',
    message: 'OMG look at what someone posted about you! Log in here fast to delete it!',
    urlOrTag: 'http://nis-westbay-gallery.xyz/view',
    isPhish: true,
    redFlag: 'Curiosity bait + fake .xyz domain copying the school name',
    tip: 'Phishers use gossip or shock ("Look at this photo of you!") to trick you into typing your login.',
  },
  {
    id: 'w2-s6',
    wave: 2,
    sender: 'Year 5 Science Club',
    subject: 'Planet Research Links for Class',
    message: 'Use NASA Space Place to gather 3 facts about Mars for next week’s slide deck.',
    urlOrTag: 'https://spaceplace.nasa.gov',
    isPhish: false,
    tip: 'Official .gov educational site (spaceplace.nasa.gov) recommended for classroom research.',
  },

  // ── WAVE 3: HARD (12 cards: 6 Phish, 6 Safe) ──────────────────────────
  {
    id: 'w3-p1',
    wave: 3,
    sender: 'it-desk@n1s-westbay.edu.qa.login.co',
    subject: 'Mandatory Password Reset for KS2 Tablets',
    message: 'Type your current password and date of birth to keep your tablet connected to school Wi-Fi.',
    urlOrTag: 'https://n1s-westbay.edu.qa.login.co',
    isPhish: true,
    redFlag: 'Sneaky subdomain trick (.login.co) + digit "1" instead of "i"',
    tip: 'Always read the END of the domain before the slash! Even with HTTPS, ".login.co" is NOT the school site.',
  },
  {
    id: 'w3-s1',
    wave: 3,
    sender: 'NIS West Bay Safeguarding',
    subject: 'What to Do If Someone Is Unkind Online',
    message: '1. Do not reply. 2. Take a screenshot. 3. Block & report. 4. Tell a trusted adult straight away.',
    urlOrTag: 'https://nis-westbay.edu.qa/safeguarding',
    isPhish: false,
    tip: 'Practical, calm safeguarding steps on the verified official school domain.',
  },
  {
    id: 'w3-p2',
    wave: 3,
    sender: 'Voice Note · "Headteacher" (Unknown Number)',
    subject: 'Urgent Gift Card Request — Keep Secret',
    message: 'This voice sounds like a teacher asking you to buy a game gift card and read the code secretly.',
    urlOrTag: 'Unverified External Chat',
    isPhish: true,
    redFlag: 'AI voice impersonation + secrecy + gift card demand',
    tip: 'AI tools can clone voices! Anyone asking for gift card codes or telling you to keep it secret is a scammer.',
  },
  {
    id: 'w3-s2',
    wave: 3,
    sender: 'MyComputing Classroom App',
    subject: 'Two-Factor Security Check Enabled',
    message: 'Your parent turned on a sign-in approval step so nobody else can use your account on a new device.',
    urlOrTag: 'Account Security Confirmation',
    isPhish: false,
    tip: 'Two-factor authentication (2FA) adds an extra lock to keep accounts safe even if a password is guessed.',
  },
  {
    id: 'w3-p3',
    wave: 3,
    sender: 'QR Flyer Posted on Park Bench',
    subject: 'Scan QR for Instant Free Gaming Headphones!',
    message: 'Scanning opens a tiny shortened link asking for your school email, password, and phone number.',
    urlOrTag: 'https://bit.ly/free-gear-99x',
    isPhish: true,
    redFlag: 'Unknown QR code + hidden shortened link asking for login',
    tip: 'Scammers hide phishing websites behind QR codes and shortened URLs ("quishing"). Never enter logins there.',
  },
  {
    id: 'w3-s3',
    wave: 3,
    sender: 'Computing Safety Checklist',
    subject: 'Build a Strong Passphrase With 3 Random Words',
    message: 'Combine 3 unrelated words plus a number and symbol (e.g. Purple!Otter7Cloud) — never use your birthday.',
    urlOrTag: 'https://www.ncsc.gov.uk/cyberaware',
    isPhish: false,
    tip: 'Three random words make passphrases easy to remember for you and super hard for computers to crack.',
  },
  {
    id: 'w3-p4',
    wave: 3,
    sender: 'sponsor-collab@yt-creator-boost.net',
    subject: 'We Want to Sponsor Your Gaming Channel!',
    message: 'Just install our "sponsor_contract.scr" file on your laptop to view the prize agreement.',
    urlOrTag: 'https://yt-creator-boost.net/contract.scr',
    isPhish: true,
    redFlag: 'Dangerous executable attachment (.scr) disguised as a document',
    tip: 'Files ending in .exe, .scr, .bat, or .apk can run hidden malware. Never open them from strangers.',
  },
  {
    id: 'w3-s4',
    wave: 3,
    sender: 'Fact-Check Challenge · Media Literacy',
    subject: 'Check 3 Trusted Sources Before Sharing News',
    message: 'Before forwarding a shocking headline, check if a reliable news or science site confirms it.',
    urlOrTag: 'https://www.bbc.co.uk/newsround',
    isPhish: false,
    tip: 'Checking multiple trusted sources stops fake news and edited images from spreading.',
  },
  {
    id: 'w3-p5',
    wave: 3,
    sender: 'quiz-personality@fun-tests-24.co',
    subject: 'Which Superhero Are You? Answer 5 Questions!',
    message: 'Enter your full name, date of birth, pet name, mother’s name, and favourite password word!',
    urlOrTag: 'https://fun-tests-24.co/hero',
    isPhish: true,
    redFlag: 'Data-harvesting quiz collecting password recovery answers',
    tip: 'Fake "fun quizzes" often harvest pet names and birthdays used in security questions and passwords.',
  },
  {
    id: 'w3-s5',
    wave: 3,
    sender: 'Digital Footprint Lesson',
    subject: 'Pause Before You Post a Photo',
    message: 'Check the background for house numbers, school badges, or friends who did not say yes first.',
    urlOrTag: 'https://nis-westbay.edu.qa/computing',
    isPhish: false,
    tip: 'Checking photo backgrounds and asking permission protects both your privacy and your friends’ privacy.',
  },
  {
    id: 'w3-p6',
    wave: 3,
    sender: 'helpdesk@mycornputing-portal.com',
    subject: 'Your Score Will Reset Unless You Verify Now',
    message: 'Notice the sneaky "r+n" spelling! Log in with your parent email and password within 10 minutes.',
    urlOrTag: 'https://mycornputing-portal.com/verify',
    isPhish: true,
    redFlag: 'Typosquatting ("cornputing" instead of "computing") + panic',
    tip: 'Look closely at every letter in a URL — "r+n" can look like "m" at a quick glance!',
  },
  {
    id: 'w3-s6',
    wave: 3,
    sender: 'Device Update Notice (System Settings)',
    subject: 'Official OS Security Update Ready',
    message: 'Ask a parent or teacher to install the official tablet update from the built-in Settings menu.',
    urlOrTag: 'Built-in System Settings',
    isPhish: false,
    tip: 'Installing official updates through the device’s built-in Settings menu fixes security bugs safely.',
  },
];

function fisherYatesShuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface PhishRoundResult {
  cards: PhishScenarioCard[];
  nextSeenIds: string[];
  cycledDeck: boolean;
}

/**
 * Builds a balanced, escalating non-repeating round (default 10 cards: 3 Easy, 3 Medium, 4 Hard)
 * using Fisher-Yates shuffling. Unseen cards are always prioritized so pupils never get the same
 * repeated questions until all 36 unique scenarios have been played.
 */
export function buildNonRepeatingPhishRound(
  seenIds: string[] = [],
  roundSize = 10,
  rng: () => number = Math.random
): PhishRoundResult {
  const seenSet = new Set(seenIds);
  const allUnseen = PHISH_SCENARIO_DECK.filter((c) => !seenSet.has(c.id));
  const cycledDeck = allUnseen.length < roundSize;
  const activeSeen = cycledDeck ? new Set<string>() : seenSet;

  const pickForWave = (wave: 1 | 2 | 3, target: number, usedIds: Set<string>): PhishScenarioCard[] => {
    const wavePool = PHISH_SCENARIO_DECK.filter((c) => c.wave === wave && !usedIds.has(c.id));
    const unseen = fisherYatesShuffle(
      wavePool.filter((c) => !activeSeen.has(c.id)),
      rng
    );
    const seen = fisherYatesShuffle(
      wavePool.filter((c) => activeSeen.has(c.id)),
      rng
    );
    const chosen = [...unseen, ...seen].slice(0, target);
    for (const c of chosen) usedIds.add(c.id);
    return chosen;
  };

  const w1Target = Math.max(1, Math.floor(roundSize * 0.3));
  const w2Target = Math.max(1, Math.floor(roundSize * 0.3));
  const w3Target = Math.max(1, roundSize - w1Target - w2Target);

  const usedIds = new Set<string>();
  const picked: PhishScenarioCard[] = [
    ...pickForWave(1, w1Target, usedIds),
    ...pickForWave(2, w2Target, usedIds),
    ...pickForWave(3, w3Target, usedIds),
  ];

  // Fill any shortfall if roundSize exceeds wave counts
  if (picked.length < roundSize) {
    const remaining = fisherYatesShuffle(
      PHISH_SCENARIO_DECK.filter((c) => !usedIds.has(c.id)),
      rng
    );
    for (const card of remaining) {
      if (picked.length >= roundSize) break;
      picked.push(card);
      usedIds.add(card.id);
    }
  }

  // Keep wave progression smooth (Wave 1 -> Wave 2 -> Wave 3)
  picked.sort((a, b) => a.wave - b.wave);

  const nextSeenSet = new Set(cycledDeck ? [] : seenIds);
  for (const card of picked) nextSeenSet.add(card.id);

  return {
    cards: picked,
    nextSeenIds: Array.from(nextSeenSet),
    cycledDeck,
  };
}
