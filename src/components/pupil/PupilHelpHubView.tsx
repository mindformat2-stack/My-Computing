import { PrismExpandable } from '../shared/PrismExpandable';
import {
  Award,
  BookOpen,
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
import { HOUSE_COLOR_ORDER, HOUSE_COLORS } from '../../utils/houseStyleColors';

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
    q: 'How do I earn Curriculum Badges and House Points?',
    a: 'Complete your lesson steps carefully, check your code before running it, finish the Lesson Check-In, and try the Exceeding Challenge. Your teacher awards House Points and Curriculum Badges directly into your Skill Passport!',
  },
  {
    q: 'Why is the Practice Arcade paused?',
    a: 'Your teacher can pause arcade practice during direct teaching or tests so everyone can focus on Computing. All your badges, saved projects, and Skill Passport progress stay completely safe.',
  },
  {
    q: 'My screen looks stuck or a button did not work. What should I do?',
    a: 'Wait two seconds and tap the button once more. If it still looks stuck, refresh the page and sign back in with your class code — all your saved work, badges, and Skill Passport progress are safe!',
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
            <div className="inline-flex items-center gap-2 rounded-lg bg-strand-systems/10 px-3 py-1 text-xs font-extrabold text-strand-systems">
              <HelpCircle className="h-4 w-4" />
              <span>Pupil Help Centre · Class {student.className}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink-primary">
              Need a Hand? Everything You Need is Right Here!
            </h1>
            <p className="text-sm font-medium text-ink-secondary max-w-2xl">
              Learn how to find your lessons, unlock games, earn Coins and Gems, hatch Magical Birds, print your certificates, and message {teacherName}.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onGoToLesson}
              className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl bg-strand-systems px-4 py-2.5 text-xs font-extrabold text-white"
            >
              <BookOpen className="h-4 w-4" />
              <span>My Lesson</span>
            </button>
            {allowStudentMessages && (
              <button
                type="button"
                onClick={onOpenMessageTeacher}
                className="tap-bouncy inline-flex items-center gap-1.5 rounded-xl bg-strand-programming px-4 py-2.5 text-xs font-extrabold text-white"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Message {teacherName}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* House-Style Colour Meaning Key */}
      <section className="house-card-blue bg-white p-5 sm:p-6 space-y-3.5">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-strand-systems-deep">
            Our Four House Colours · What Each Colour Means
          </p>
          <h2 className="font-display text-lg font-extrabold text-ink-primary">
            Every colour on MyComputing has a clear job
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {HOUSE_COLOR_ORDER.map((id) => {
            const c = HOUSE_COLORS[id];
            return (
              <div
                key={id}
                className={`rounded-2xl border-2 p-3.5 space-y-1.5 ${c.softBgClass} ${c.borderClass}`}
              >
                <div className="flex items-center gap-2">
                  <span className={`h-3 w-8 rounded-full ${c.solidBgClass}`} />
                  <span className={`text-xs font-extrabold uppercase tracking-wider ${c.deepTextClass}`}>
                    {c.signalName}
                  </span>
                </div>
                <p className="font-display text-sm font-extrabold text-ink-primary">
                  {c.strandLabel}
                </p>
                <p className="text-xs font-medium text-ink-secondary leading-snug">
                  {c.functionalMeaning}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 1. How to Move Around the Website */}
      <section className="house-card-blue bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-strand-systems" />
          <h2 className="font-display text-xl font-extrabold text-ink-primary">
            1. How to Find Your Way Around
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={onGoToLesson}
            className="text-left rounded-2xl border-2 border-strand-systems/35 bg-canvas p-4 space-y-1.5 hover:border-strand-systems transition-colors"
          >
            <BookOpen className="h-6 w-6 text-strand-systems" />
            <h3 className="font-display text-sm font-extrabold text-ink-primary">My Lesson</h3>
            <p className="text-xs text-ink-secondary">
              Read your slides and step-by-step guide, rate your "I Can..." goals, and do today’s Check-In.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToGames}
            className="text-left rounded-2xl border-2 border-strand-programming/35 bg-canvas p-4 space-y-1.5 hover:border-strand-programming transition-colors"
          >
            <Gamepad2 className="h-6 w-6 text-strand-programming" />
            <h3 className="font-display text-sm font-extrabold text-ink-primary">Computing Games</h3>
            <p className="text-xs text-ink-secondary">
              Unlocks after your lesson steps! Play 6 Computing games to build coding, logic, binary, and e-safety skills.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToRewards}
            className="text-left rounded-2xl border-2 border-strand-data/35 bg-canvas p-4 space-y-1.5 hover:border-strand-data transition-colors"
          >
            <Award className="h-6 w-6 text-strand-data-deep" />
            <h3 className="font-display text-sm font-extrabold text-ink-primary">Achievements</h3>
            <p className="text-xs text-ink-secondary">
              View your Computing badges, teacher shout-outs, rank progress, and printable house-style certificates.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToTrophies}
            className="text-left rounded-2xl border-2 border-strand-media/35 bg-canvas p-4 space-y-1.5 hover:border-strand-media transition-colors"
          >
            <Sparkles className="h-6 w-6 text-strand-media" />
            <h3 className="font-display text-sm font-extrabold text-ink-primary">My Profile &amp; Tools</h3>
            <p className="text-xs text-ink-secondary">
              Pick your avatar, view your learning progress, check the Word Wall, and customise your reading support (Aa).
            </p>
          </button>
        </div>
      </section>

      {/* 2. Games + Points, Badges & 3D Pathway */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="house-card-green bg-white p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-strand-programming" />
            <h2 className="font-display text-lg font-extrabold text-ink-primary">
              2. How to Unlock &amp; Play All 6 Computing Arcade Games
            </h2>
          </div>
          <p className="text-xs font-medium text-ink-secondary">
            All 6 games are visible in your Computing Arcade. Your first <strong>2 games</strong> are ready right away — practise more in your lessons and quizzes to unlock games <strong>3, 4, 5, and 6 one by one</strong>!
          </p>
          <ul className="space-y-2 text-xs text-ink-primary">
            <li className="rounded-xl bg-strand-programming-tint border border-strand-programming/25 p-3">
              <strong>Bug Buster Defence (Programming):</strong> Tap incoming Cyber-Flies to fire lasers, press Space for an EMP Pulse, and answer debugging questions to recharge Energy.
            </li>
            <li className="rounded-xl bg-strand-programming-tint border border-strand-programming/25 p-3">
              <strong>Algorithm Maze Runner (Programming):</strong> Drive the rover live with steering buttons or code a loop sequence through Doha oasis mazes.
            </li>
            <li className="rounded-xl bg-strand-media-tint border border-strand-media/25 p-3">
              <strong>Phish or Safe? (Online Safety Alert):</strong> Intercept moving messages fast with ← / → keys or touch buttons before they reach the school server.
            </li>
            <li className="rounded-xl bg-strand-data-tint border border-strand-data/25 p-3">
              <strong>Binary Blitz (Data &amp; Information):</strong> Flip 1 and 0 switches quickly to match target numbers and master binary place value.
            </li>
            <li className="rounded-xl bg-strand-systems-tint border border-strand-systems/25 p-3">
              <strong>Packet Dash (Systems &amp; Networks):</strong> Switch live router ports (Keys 1–3 or tap) to guide Web, Media &amp; Code packets home and trap red Malware.
            </li>
            <li className="rounded-xl bg-strand-programming-tint border border-strand-programming/25 p-3">
              <strong>Pixel Forge Racer (Programming):</strong> Drive the Logic Bot (Arrows / WASD / D-pad) to collect tiles matching the live IF rule and dodge Glitch Drones.
            </li>
          </ul>
        </section>

        <section className="house-card-yellow bg-white p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-strand-data-deep" />
            <h2 className="font-display text-lg font-extrabold text-ink-primary">
              3. Points, Badges, Certificates &amp; 3D Pathway
            </h2>
          </div>
          <div className="space-y-2.5 text-xs text-ink-primary">
            <div className="flex items-start gap-2.5 rounded-xl bg-canvas p-3">
              <Sparkles className="h-4 w-4 text-strand-programming shrink-0 mt-0.5" />
              <p>
                <strong>How to Earn Computing Points:</strong> Progress through your 6-step 3D Lesson Pathway (Goals → Learn → Practice → Self-Check → Quiz → Complete), complete simulations, save reflections, and play unlocked games!
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-canvas p-3">
              <Award className="h-4 w-4 text-strand-data-deep shrink-0 mt-0.5" />
              <p>
                <strong>Badges &amp; Shout-Outs:</strong> Open <em>My Rewards → Achievements</em> to see every badge you have earned, positive teacher shout-outs, and your current Computing rank.
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-canvas p-3">
              <Printer className="h-4 w-4 text-strand-systems shrink-0 mt-0.5" />
              <p>
                <strong>Printable Certificates:</strong> Whenever your teacher enables printing, print your official Newton International School West Bay certificates straight from <em>Achievements</em>.
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-canvas p-3">
              <ShieldCheck className="h-4 w-4 text-strand-media shrink-0 mt-0.5" />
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
          <div className="flex items-center gap-2 text-strand-systems">
            <Wrench className="h-5 w-5" />
            <h2 className="font-display text-base font-extrabold text-ink-primary">
              4. Exploring Resources &amp; Tools
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Inside <strong>My Lesson</strong>, tap <strong>Step-by-Step Guide</strong> to see clear instructions and quick fixes if something goes wrong. Open the <strong>More</strong> menu at the top to explore the <strong>Word Wall</strong> (with definitions for every tricky word), <strong>Computing Tools</strong>, and <strong>Past Learning</strong>.
          </p>
        </section>

        <section className="house-card-yellow bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-strand-data-deep">
            <Printer className="h-5 w-5" />
            <h2 className="font-display text-base font-extrabold text-ink-primary">
              5. Printing &amp; Downloading Certificates
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Go to <strong>Trophy Room</strong> and tap <strong>Choose Certificates &amp; Badges to Print</strong>. Tick only the certificates or unlocked badges you want:
          </p>
          <div className="space-y-1.5 text-xs font-bold text-ink-primary">
            <div className="flex items-center gap-1.5">
              <Printer className="h-3.5 w-3.5 text-strand-systems" />
              <span>Print button = Sends straight to your printer.</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5 text-strand-programming" />
              <span>Download PDF button = Saves a PDF file only.</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToTrophies}
            className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-strand-data px-3 py-1.5 text-xs font-extrabold text-slate-950"
          >
            <Award className="h-3.5 w-3.5" />
            <span>Open Trophy Room</span>
          </button>
        </section>

        <section className="house-card-red bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-strand-media">
            <LifeBuoy className="h-5 w-5" />
            <h2 className="font-display text-base font-extrabold text-ink-primary">
              6. How to Contact {teacherName}
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            There are two easy ways to ask your teacher for help:
          </p>
          <div className="space-y-1.5 text-xs text-ink-primary">
            <p className="flex items-start gap-1.5">
              <Hand className="h-4 w-4 text-strand-media shrink-0 mt-0.5" />
              <span><strong>Silent Hand:</strong> Tap the hand button on any lesson goal to call your teacher quietly.</span>
            </p>
            <p className="flex items-start gap-1.5">
              <MessageSquare className="h-4 w-4 text-strand-programming shrink-0 mt-0.5" />
              <span><strong>Private Message:</strong> Send a polite note straight to {teacherName} and read their reply in your inbox.</span>
            </p>
          </div>
          {allowStudentMessages ? (
            <button
              type="button"
              onClick={onOpenMessageTeacher}
              className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-strand-programming px-3.5 py-1.5 text-xs font-extrabold text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Message {teacherName} Now</span>
            </button>
          ) : (
            <p className="rounded-lg bg-strand-data-tint border border-strand-data/40 px-2.5 py-1.5 text-xs font-bold text-strand-data-deep">
              Messaging is paused by your teacher right now — put up your hand or use Silent Hand in class!
            </p>
          )}
        </section>
      </div>

      {/* 7. Common Issues & Quick Fixes Accordion */}
      <section className="house-card-blue bg-white p-5 sm:p-6 space-y-3">
        <div>
          <h2 className="font-display text-xl font-extrabold text-ink-primary">
            Common Questions &amp; Quick Fixes
          </h2>
          <p className="text-xs font-medium text-ink-secondary">
            Tap any question below to see the quick answer.
          </p>
        </div>

        <div className="space-y-2.5">
          {COMMON_ISSUES.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            const accents = ['cobalt', 'emerald', 'marigold', 'vermilion'] as const;
            return (
              <PrismExpandable
                key={item.q}
                title={item.q}
                accent={accents[idx % accents.length]}
                open={isOpen}
                onOpenChange={(next) => setOpenFaqIdx(next ? idx : null)}
                bodyClassName="text-xs sm:text-sm font-medium leading-relaxed text-slate-700"
              >
                {item.a}
              </PrismExpandable>
            );
          })}
        </div>
      </section>
    </div>
  );
}
