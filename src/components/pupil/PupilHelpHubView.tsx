import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Download,
  Egg,
  Gamepad2,
  Gem,
  Hand,
  HelpCircle,
  LifeBuoy,
  MessageSquare,
  Printer,
  Sparkles,
  Store,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import type { Student } from '../../types/afl';

interface PupilHelpHubViewProps {
  student: Student;
  teacherName: string;
  allowStudentMessages: boolean;
  onGoToLesson: () => void;
  onGoToGames: () => void;
  onGoToRewards: () => void;
  onGoToTrophies: () => void;
  onOpenMessageTeacher: () => void;
}

const COMMON_ISSUES = [
  {
    q: 'Why is the Game Hub locked?',
    a: 'Finish the 3 quick steps in your current lesson first: (1) view your Lesson Slides OR finish your Step-by-Step Guide, (2) rate your "I Can..." goals, and (3) finish your Lesson Check-In. As soon as all 3 are done, all games open!',
  },
  {
    q: 'Why can I only see one lesson right now?',
    a: 'Your teacher can set a Focus Lesson for your class so everyone works on the same Computing activity together. Once your teacher unlocks it, you can browse other weeks again.',
  },
  {
    q: 'What is the difference between Print and Download PDF?',
    a: 'Tap "Print" when you want to send your chosen certificates or badges straight to a real printer. Tap "Download PDF" when you want to save a copy onto your computer or tablet without printing.',
  },
  {
    q: 'How do I get a Super Rare or Legendary bird?',
    a: 'Super Rare and Legendary birds are extra special! Only a few pupils in your class can hatch them during each unit. Keep finishing lessons to build your mastery, watch out for a lucky Golden Spark from your teacher, or swap with classmates in your Class Market.',
  },
  {
    q: 'Why is the Class Market or Shop paused?',
    a: 'Your teacher can pause games, trading, or the shop during class time so everyone can concentrate on Computing. All your Coins, Gems, and birds stay safe until it opens again.',
  },
  {
    q: 'My screen looks stuck or a button did not work. What should I do?',
    a: 'Wait two seconds and tap the button once more. If it still looks stuck, refresh the page and sign back in with your secret class code — all your Coins, Gems, badges, and birds are saved!',
  },
  {
    q: 'I am stuck on a Computing task and feel shy to put my hand up!',
    a: 'Tap the "Silent Hand" button on any "I Can..." goal in your lesson. Your teacher gets a quiet alert on their screen and will come over to help you discreetly.',
  },
];

export function PupilHelpHubView({
  student,
  teacherName,
  allowStudentMessages,
  onGoToLesson,
  onGoToGames,
  onGoToRewards,
  onGoToTrophies,
  onOpenMessageTeacher,
}: PupilHelpHubViewProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <div className="space-y-6">
      {/* Friendly Hero Welcome */}
      <section className="house-card-blue bg-white p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#2554D4]/10 px-3 py-1 text-xs font-extrabold text-[#2554D4]">
              <HelpCircle className="h-4 w-4" />
              <span>Pupil Help Centre · Class {student.className}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827]">
              Need a Hand? Everything You Need is Right Here!
            </h1>
            <p className="text-sm font-medium text-[#475467] max-w-2xl">
              Learn how to find your lessons, unlock games, earn Coins and Gems, hatch Magical Birds, print your certificates, and message {teacherName}.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onGoToLesson}
              className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl bg-[#2554D4] px-4 py-2.5 text-xs font-extrabold text-white"
            >
              <BookOpen className="h-4 w-4" />
              <span>My Lesson</span>
            </button>
            {allowStudentMessages && (
              <button
                type="button"
                onClick={onOpenMessageTeacher}
                className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl bg-[#0F8B6D] px-4 py-2.5 text-xs font-extrabold text-white"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Message {teacherName}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 1. How to Move Around the Website */}
      <section className="house-card-green bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-[#0F8B6D]" />
          <h2 className="font-display text-xl font-extrabold text-[#111827]">
            1. How to Find Your Way Around
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={onGoToLesson}
            className="text-left rounded-2xl border-2 border-[#2554D4]/35 bg-[#F7F6F2] p-4 space-y-1.5 hover:border-[#2554D4] transition-colors"
          >
            <BookOpen className="h-6 w-6 text-[#2554D4]" />
            <h3 className="font-display text-sm font-extrabold text-[#111827]">My Lesson</h3>
            <p className="text-xs text-[#475467]">
              Read your slides and step-by-step guide, rate your "I Can..." goals, and do today’s Check-In.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToGames}
            className="text-left rounded-2xl border-2 border-[#0F8B6D]/35 bg-[#F7F6F2] p-4 space-y-1.5 hover:border-[#0F8B6D] transition-colors"
          >
            <Gamepad2 className="h-6 w-6 text-[#0F8B6D]" />
            <h3 className="font-display text-sm font-extrabold text-[#111827]">Game Hub</h3>
            <p className="text-xs text-[#475467]">
              Unlocks after your 3 lesson steps! Play 7 Computing adventure games to earn Coins, Gems, and egg cracks.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToRewards}
            className="text-left rounded-2xl border-2 border-[#D98A16]/35 bg-[#F7F6F2] p-4 space-y-1.5 hover:border-[#D98A16] transition-colors"
          >
            <Store className="h-6 w-6 text-[#D98A16]" />
            <h3 className="font-display text-sm font-extrabold text-[#111827]">Rewards &amp; Market</h3>
            <p className="text-xs text-[#475467]">
              Follow your Reward Pathway, hatch Magical Eggs, swap birds with Class {student.className}, and visit the Shop.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToTrophies}
            className="text-left rounded-2xl border-2 border-[#E04E32]/35 bg-[#F7F6F2] p-4 space-y-1.5 hover:border-[#E04E32] transition-colors"
          >
            <Award className="h-6 w-6 text-[#E04E32]" />
            <h3 className="font-display text-sm font-extrabold text-[#111827]">Trophy Room &amp; More</h3>
            <p className="text-xs text-[#475467]">
              View your 16 Computing badges, pick certificates to print or download, and check the Word Wall and Tools.
            </p>
          </button>
        </div>
      </section>

      {/* 2. Games + Coins, Gems & Magical Birds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="house-card-yellow bg-white p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-[#D98A16]" />
            <h2 className="font-display text-lg font-extrabold text-[#111827]">
              2. How to Unlock &amp; Play the 7 Games
            </h2>
          </div>
          <p className="text-xs font-medium text-[#475467]">
            Complete your lesson guide, goals, and Check-In first to unlock the Game Hub. You can pick Starter, Standard, or Challenge questions anytime!
          </p>
          <ul className="space-y-2 text-xs text-[#111827]">
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Treasure Hunt Island:</strong> Tap spots on the island map and answer Computing questions to find hidden Coins, Gems, and Egg Pieces.
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Sky Dash Cloud Track:</strong> Tap the 3 colourful Sky Rails (or press Up/Down arrows) to dodge Storm Crystals, grab Coins, and answer questions for an Energy Shield.
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Bug Buster Defence:</strong> Answer questions to charge Energy, then tap empty glowing pads to place Crystal Towers that stop Cyber-Bugs.
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Royal Vault Heist:</strong> Answer 3 questions to crack the secret Vault PIN, then choose treasure doors carefully to bank huge Coins or Gems!
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Algorithm Maze Runner, Phish or Safe? &amp; Binary Blitz:</strong> Program a desert rover through oasis mazes, spot safe vs phishing messages, and decode 8-bit binary numbers!
            </li>
          </ul>
        </section>

        <section className="house-card-red bg-white p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-[#E04E32]" />
            <h2 className="font-display text-lg font-extrabold text-[#111827]">
              3. Coins, Gems, Eggs &amp; Class Market
            </h2>
          </div>
          <div className="space-y-2.5 text-xs text-[#111827]">
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F2] p-3">
              <Gem className="h-4 w-4 text-[#0F8B6D] shrink-0 mt-0.5" />
              <p>
                <strong>How to Earn Coins &amp; Gems:</strong> Read lesson guides (+12 Coins), rate your goals (+10 to +22 Coins), save reflections (+15 Coins &amp; +1 Gem), finish Check-Ins, and play unlocked games!
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F2] p-3">
              <Egg className="h-4 w-4 text-[#D98A16] shrink-0 mt-0.5" />
              <p>
                <strong>Hatching Magical Birds:</strong> Every right answer cracks your egg. At Stage 4, tap your egg in <em>Rewards &amp; Market → Egg &amp; Aviary</em> to hatch a new companion bird!
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F2] p-3">
              <Sparkles className="h-4 w-4 text-[#2554D4] shrink-0 mt-0.5" />
              <p>
                <strong>Super Rare &amp; Legendary Birds:</strong> These are extra rare across the whole unit — only a few pupils in Class {student.className} can hatch them each unit! Finish lessons or watch for a special Golden Spark.
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F2] p-3">
              <Store className="h-4 w-4 text-[#E04E32] shrink-0 mt-0.5" />
              <p>
                <strong>Class {student.className} Bird Market:</strong> Swap birds safely with classmates in your own class to complete House Colour Sets and earn a +15 Coin &amp; +1 Gem Fair Trade Bonus!
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* 4. Resources, Printing Certificates & Contacting Your Teacher */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="house-card-blue bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#2554D4]">
            <Wrench className="h-5 w-5" />
            <h2 className="font-display text-base font-extrabold text-[#111827]">
              4. Exploring Resources &amp; Tools
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-[#475467]">
            Inside <strong>My Lesson</strong>, tap <strong>Step-by-Step Guide</strong> to see clear instructions and quick fixes if something goes wrong. Open the <strong>More</strong> menu at the top to explore the <strong>Word Wall</strong> (with definitions for every tricky word), <strong>Computing Tools</strong>, and <strong>Past Learning</strong>.
          </p>
        </section>

        <section className="house-card-green bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#0F8B6D]">
            <Printer className="h-5 w-5" />
            <h2 className="font-display text-base font-extrabold text-[#111827]">
              5. Printing &amp; Downloading Certificates
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-[#475467]">
            Go to <strong>Trophy Room</strong> and tap <strong>Choose Certificates &amp; Badges to Print</strong>. Tick only the certificates or unlocked badges you want:
          </p>
          <div className="space-y-1.5 text-xs font-bold text-[#111827]">
            <div className="flex items-center gap-1.5">
              <Printer className="h-3.5 w-3.5 text-[#2554D4]" />
              <span>Print button = Sends straight to your printer.</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5 text-[#0F8B6D]" />
              <span>Download PDF button = Saves a PDF file only.</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToTrophies}
            className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-[#0F8B6D] px-3 py-1.5 text-xs font-extrabold text-white"
          >
            <Award className="h-3.5 w-3.5" />
            <span>Open Trophy Room</span>
          </button>
        </section>

        <section className="house-card-yellow bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#D98A16]">
            <LifeBuoy className="h-5 w-5" />
            <h2 className="font-display text-base font-extrabold text-[#111827]">
              6. How to Contact {teacherName}
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-[#475467]">
            There are two easy ways to ask your teacher for help:
          </p>
          <div className="space-y-1.5 text-xs text-[#111827]">
            <p className="flex items-start gap-1.5">
              <Hand className="h-4 w-4 text-[#E04E32] shrink-0 mt-0.5" />
              <span><strong>Silent Hand:</strong> Tap the hand button on any lesson goal to call your teacher quietly.</span>
            </p>
            <p className="flex items-start gap-1.5">
              <MessageSquare className="h-4 w-4 text-[#2554D4] shrink-0 mt-0.5" />
              <span><strong>Private Message:</strong> Send a polite note straight to {teacherName} and read their reply in your inbox.</span>
            </p>
          </div>
          {allowStudentMessages ? (
            <button
              type="button"
              onClick={onOpenMessageTeacher}
              className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-[#2554D4] px-3.5 py-1.5 text-xs font-extrabold text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Message {teacherName} Now</span>
            </button>
          ) : (
            <p className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] font-bold text-amber-900">
              Messaging is paused by your teacher right now — put up your hand or use Silent Hand in class!
            </p>
          )}
        </section>
      </div>

      {/* 7. Common Issues & Quick Fixes Accordion */}
      <section className="house-card-blue bg-white p-5 sm:p-6 space-y-3">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#111827]">
            Common Questions &amp; Quick Fixes
          </h2>
          <p className="text-xs font-medium text-[#475467]">
            Tap any question below to see the quick answer.
          </p>
        </div>

        <div className="space-y-2">
          {COMMON_ISSUES.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border-2 border-[#111827]/10 bg-[#F7F6F2] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <span className="font-display text-sm font-extrabold text-[#111827]">
                    {item.q}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[#2554D4]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#475467]" />
                  )}
                </button>
                {isOpen && (
                  <div className="border-t border-[#111827]/10 bg-white px-4 py-3 text-xs sm:text-sm font-medium leading-relaxed text-[#374151]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
