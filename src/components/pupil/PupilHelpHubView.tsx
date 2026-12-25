import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Gamepad2,
  Hand,
  HelpCircle,
  LifeBuoy,
  MessageSquare,
  Printer,
  ShieldCheck,
  Sparkles,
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
    a: 'Super Rare and Legendary birds are extra special! Only a few pupils in your class can hatch them during each unit. Keep finishing your lessons, look out for a Golden Spark from your teacher, or swap birds with classmates in the Class Market.',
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
            <h3 className="font-display text-sm font-extrabold text-[#111827]">Computing Games</h3>
            <p className="text-xs text-[#475467]">
              Unlocks after your lesson steps! Play 4 Computing games to build coding, logic, binary, and e-safety skills.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToRewards}
            className="text-left rounded-2xl border-2 border-[#D98A16]/35 bg-[#F7F6F2] p-4 space-y-1.5 hover:border-[#D98A16] transition-colors"
          >
            <Award className="h-6 w-6 text-[#D98A16]" />
            <h3 className="font-display text-sm font-extrabold text-[#111827]">Achievements</h3>
            <p className="text-xs text-[#475467]">
              View your Computing badges, teacher shout-outs, rank progress, and printable house-style certificates.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToTrophies}
            className="text-left rounded-2xl border-2 border-[#E04E32]/35 bg-[#F7F6F2] p-4 space-y-1.5 hover:border-[#E04E32] transition-colors"
          >
            <Sparkles className="h-6 w-6 text-[#E04E32]" />
            <h3 className="font-display text-sm font-extrabold text-[#111827]">My Profile &amp; Tools</h3>
            <p className="text-xs text-[#475467]">
              Pick your avatar, view your learning progress, check the Word Wall, and customise your reading support (Aa).
            </p>
          </button>
        </div>
      </section>

      {/* 2. Games + Points, Badges & 3D Pathway */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="house-card-yellow bg-white p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-[#D98A16]" />
            <h2 className="font-display text-lg font-extrabold text-[#111827]">
              2. How to Unlock &amp; Play All 6 Computing Arcade Games
            </h2>
          </div>
          <p className="text-xs font-medium text-[#475467]">
            All 6 games are visible in your Computing Arcade. Your first <strong>2 games</strong> are ready right away — practice more in your lessons and quizzes to unlock games <strong>3, 4, 5, and 6 one by one</strong>!
          </p>
          <ul className="space-y-2 text-xs text-[#111827]">
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Bug Buster Defence:</strong> Tap incoming Cyber-Flies to fire lasers, press Space for an EMP Pulse, and answer debugging questions to recharge Energy.
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Algorithm Maze Runner:</strong> Drive the rover live with steering buttons or code a loop sequence through Doha oasis mazes.
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Phish or Safe?:</strong> Intercept moving messages fast with ← / → keys or touch buttons before they reach the school server.
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Binary Blitz:</strong> Flip 1 and 0 switches quickly to match target numbers and master binary place value.
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Packet Dash:</strong> Switch live router ports (Keys 1–3 or tap) to guide Web, Media &amp; Code packets home and trap red Malware.
            </li>
            <li className="rounded-xl bg-[#F7F6F2] p-3">
              <strong>Pixel Forge Racer:</strong> Drive the Logic Bot (Arrows / WASD / D-pad) to collect tiles matching the live IF rule and dodge Glitch Drones.
            </li>
          </ul>
        </section>

        <section className="house-card-red bg-white p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#E04E32]" />
            <h2 className="font-display text-lg font-extrabold text-[#111827]">
              3. Points, Badges, Certificates &amp; 3D Pathway
            </h2>
          </div>
          <div className="space-y-2.5 text-xs text-[#111827]">
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F2] p-3">
              <Sparkles className="h-4 w-4 text-[#0F8B6D] shrink-0 mt-0.5" />
              <p>
                <strong>How to Earn Computing Points:</strong> Progress through your 6-step 3D Lesson Pathway (Goals → Learn → Practice → Self-Check → Quiz → Complete), complete simulations, save reflections, and play unlocked games!
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F2] p-3">
              <Award className="h-4 w-4 text-[#D98A16] shrink-0 mt-0.5" />
              <p>
                <strong>Badges &amp; Shout-Outs:</strong> Open <em>My Rewards → Achievements</em> to see every badge you have earned, positive teacher shout-outs, and your current Computing rank.
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F2] p-3">
              <Printer className="h-4 w-4 text-[#2554D4] shrink-0 mt-0.5" />
              <p>
                <strong>Printable Certificates:</strong> Whenever your teacher enables printing, print your official Newton International School West Bay certificates straight from <em>Achievements</em>.
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F2] p-3">
              <ShieldCheck className="h-4 w-4 text-[#E04E32] shrink-0 mt-0.5" />
              <p>
                <strong>Safe Independent Home Mode:</strong> When practising after school, confirm the 3 Home E-Safety rules first. Timers pause automatically so you can learn calmly at your own speed.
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
