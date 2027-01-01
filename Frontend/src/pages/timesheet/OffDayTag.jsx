import React from "react";

// A day is "off" when the backend marks it as a company holiday or the
// employee's week-off. Those days are paid automatically, so no time entry /
// timer is allowed on them - the UI shows this tag instead of "+ Add".
export const isOffDay = (info) =>
  !!info && (info.dayType === "holiday" || info.dayType === "week_off");

// Saturday or Sunday? getUTCDay(): Sunday = 0, Saturday = 6.
const isWeekend = (iso) =>
  [0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());

// Which color a day gets: "holiday", "week_off" or nothing (working day).
// Sat/Sun get the week-off color even if the backend did not mark them.
// This changes only the color, not whether time can be logged.
const colorType = (info, iso) => {
  if (isOffDay(info)) return info.dayType;
  return isWeekend(iso) ? "week_off" : "";
};

// Fills a whole day column. "!" means important: it beats the "today" background.
export const offDayBg = (info, iso) => {
  const type = colorType(info, iso);
  if (type === "holiday") return "!bg-[#713A56]";
  if (type === "week_off")
    return "!bg-slate-300 [&>button]:!text-slate-700 [&>button]:!border-slate-500";
  return "";
};

// Text color for the day name and date, so they stay readable on that fill.
export const offDayHeaderText = (info, iso) => {
  const type = colorType(info, iso);
  if (type === "holiday") return "[&_*]:!text-white";
  if (type === "week_off") return "[&_*]:!text-slate-700";
  return "";
};

// Same, for the mobile layout where the day name is in the first row of the card.
export const offDayMobileText = (info, iso) => {
  const type = colorType(info, iso);
  if (type === "holiday") return "[&>div:first-child_*]:!text-white";
  if (type === "week_off") return "[&>div:first-child_*]:!text-slate-700";
  return "";
};

// ─── Festival drawings ───────────────────────────────────────────────

// Shared frame so every drawing has the same size and soft glow.
const Art = ({ children }) => (
  <svg
    viewBox="0 0 64 72"
    className="h-14 w-14 drop-shadow-lg"
    aria-hidden="true"
  >
    <circle cx="32" cy="34" r="30" fill="#fde68a" opacity="0.12" />
    {children}
  </svg>
);

// Repeats a shape around a centre point (petals, rays, spokes).
const Ring = ({ count, cx = 32, cy = 36, children }) =>
  Array.from({ length: count }, (_, i) => (
    <g key={i} transform={`rotate(${(360 / count) * i} ${cx} ${cy})`}>
      {children}
    </g>
  ));

const Star = ({ x, y, s = 1, fill = "#fbbf24" }) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M0 -8 L2.2 -2.5 L8 -2 L3.6 1.8 L5 7.4 L0 4.5 L-5 7.4 L-3.6 1.8 L-8 -2 L-2.2 -2.5 Z"
    fill={fill}
  />
);

// Hand drawn Christmas tree: gold star, snow edges and twinkling lights.
const ChristmasTree = () => (
  <Art>
    <rect x="28" y="57" width="8" height="9" rx="1.5" fill="#8b5a2b" />
    <path d="M32 31 L56 59 Q44 54 32 59 Q20 54 8 59 Z" fill="#15803d" />
    <path d="M32 21 L50 45 Q41 41 32 45 Q23 41 14 45 Z" fill="#16a34a" />
    <path d="M32 11 L45 31 Q38 28 32 31 Q26 28 19 31 Z" fill="#22c55e" />
    <path
      d="M19 31 Q26 28 32 31 Q38 28 45 31 M14 45 Q23 41 32 45 Q41 41 50 45 M8 59 Q20 54 32 59 Q44 54 56 59"
      fill="none"
      stroke="#fff"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <Star x={32} y={10} />
    <g className="motion-safe:animate-pulse">
      <circle cx="28" cy="26" r="2.2" fill="#fbbf24" />
      <circle cx="38" cy="39" r="2.4" fill="#ef4444" />
      <circle cx="23" cy="40" r="2" fill="#38bdf8" />
      <circle cx="30" cy="52" r="2.4" fill="#ef4444" />
      <circle cx="45" cy="53" r="2.2" fill="#fbbf24" />
      <circle cx="18" cy="53" r="2" fill="#f9a8d4" />
    </g>
    <ellipse cx="32" cy="67" rx="20" ry="3" fill="#fff" opacity="0.85" />
  </Art>
);

const Fireworks = () => (
  <Art>
    <g className="motion-safe:animate-pulse">
      <Ring count={12} cx={28} cy={30}>
        <path
          d="M28 20 V10"
          stroke="#fbbf24"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="28" cy="6" r="1.5" fill="#fef3c7" />
      </Ring>
      <Ring count={8} cx={48} cy={52}>
        <path
          d="M48 46 V40"
          stroke="#f472b6"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </Ring>
      <Ring count={8} cx={14} cy={58}>
        <path
          d="M14 54 V49"
          stroke="#38bdf8"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </Ring>
    </g>
  </Art>
);

// Indian tricolour, for Republic Day and Independence Day.
const Flag = () => (
  <Art>
    <rect x="9" y="8" width="3" height="58" rx="1.5" fill="#e5e7eb" />
    <circle cx="10.5" cy="7" r="3" fill="#fbbf24" />
    <path
      d="M12 12 Q24 7 34 12 T56 12 V22 Q46 27 34 22 T12 22 Z"
      fill="#ff9933"
    />
    <path
      d="M12 22 Q24 17 34 22 T56 22 V32 Q46 37 34 32 T12 32 Z"
      fill="#fff"
    />
    <path
      d="M12 32 Q24 27 34 32 T56 32 V42 Q46 47 34 42 T12 42 Z"
      fill="#138808"
    />
    <g stroke="#1e3a8a" strokeWidth="0.6" fill="none">
      <circle cx="34" cy="27" r="4.5" />
      <Ring count={12} cx={34} cy={27}>
        <path d="M34 27 V22.5" />
      </Ring>
    </g>
  </Art>
);

const HoliColours = () => (
  <Art>
    <circle cx="16" cy="20" r="9" fill="#ec4899" />
    <circle cx="48" cy="17" r="8" fill="#38bdf8" />
    <circle cx="33" cy="11" r="5" fill="#facc15" />
    <circle cx="8" cy="34" r="3" fill="#a78bfa" />
    <circle cx="56" cy="32" r="4" fill="#4ade80" />
    <circle cx="29" cy="25" r="3" fill="#fb923c" />
    {/* Bowl of gulal */}
    <path d="M14 46 Q23 30 32 40 Q42 28 50 46 Z" fill="#f472b6" />
    <path d="M12 46 H52 Q49 66 32 66 Q15 66 12 46 Z" fill="#b45309" />
    <path
      d="M12 46 H52"
      stroke="#fde68a"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </Art>
);

const Diya = () => (
  <Art>
    <g className="motion-safe:animate-pulse">
      <path d="M32 8 C44 22 44 38 32 42 C20 38 22 24 32 8 Z" fill="#fb923c" />
      <path d="M32 20 C39 29 38 37 32 39 C26 37 26 29 32 20 Z" fill="#fde047" />
    </g>
    <path d="M5 44 Q32 52 59 44 Q54 66 32 66 Q10 66 5 44 Z" fill="#c2410c" />
    <path
      d="M5 44 Q32 52 59 44"
      fill="none"
      stroke="#fde68a"
      strokeWidth="2.5"
    />
    <circle cx="20" cy="56" r="2" fill="#fde68a" />
    <circle cx="32" cy="58" r="2.4" fill="#fde68a" />
    <circle cx="44" cy="56" r="2" fill="#fde68a" />
  </Art>
);

const BowArrow = () => (
  <Art>
    <path
      d="M20 6 Q58 36 20 66"
      fill="none"
      stroke="#fbbf24"
      strokeWidth="4"
      strokeLinecap="round"
    />
    <path d="M20 6 L12 36 L20 66" fill="none" stroke="#fff" strokeWidth="1.2" />
    <path d="M12 36 H54" stroke="#fde68a" strokeWidth="2.5" />
    <path d="M60 36 L50 30 V42 Z" fill="#ef4444" />
    <path
      d="M12 36 L5 30 M17 36 L10 30 M12 36 L5 42 M17 36 L10 42"
      stroke="#f97316"
      strokeWidth="2"
    />
  </Art>
);

// Peacock feather, for Janmashtami.
const PeacockFeather = () => (
  <Art>
    <path
      d="M30 68 Q36 48 32 30"
      fill="none"
      stroke="#fde68a"
      strokeWidth="2"
    />
    <path d="M32 4 C58 14 54 46 32 54 C10 46 6 14 32 4 Z" fill="#15803d" />
    <ellipse cx="32" cy="28" rx="16" ry="19" fill="#84cc16" />
    <ellipse cx="32" cy="29" rx="11" ry="13" fill="#d97706" />
    <ellipse cx="32" cy="30" rx="8" ry="9" fill="#06b6d4" />
    <ellipse cx="32" cy="32" rx="5" ry="6" fill="#1e3a8a" />
  </Art>
);

const Crescent = () => (
  <Art>
    <path d="M40 12 A26 26 0 1 0 55 53 A21 21 0 1 1 40 12 Z" fill="#fde68a" />
    <Star x={46} y={30} s={0.9} fill="#fff" />
    <g className="motion-safe:animate-pulse">
      <Star x={55} y={16} s={0.4} fill="#fff" />
      <Star x={12} y={12} s={0.35} fill="#fff" />
    </g>
  </Art>
);

// Spinning wheel (charkha), for Gandhi Jayanti.
const Charkha = () => (
  <Art>
    <g stroke="#fde68a" strokeWidth="2" fill="none">
      <circle cx="26" cy="36" r="19" />
      <Ring count={8} cx={26} cy={36}>
        <path d="M26 36 V17" />
      </Ring>
      <path d="M26 36 L16 62 M26 36 L36 62 M26 17 L54 48 M26 55 L54 50" />
    </g>
    <circle cx="26" cy="36" r="3.5" fill="#fbbf24" />
    <circle cx="54" cy="49" r="4" fill="#fff" />
    <rect x="8" y="62" width="50" height="5" rx="2" fill="#b45309" />
  </Art>
);

// Golden dome with a pennant, for Gurpurab.
const Gurudwara = () => (
  <Art>
    <path d="M32 4 V18" stroke="#fde68a" strokeWidth="2" />
    <path d="M32 4 L46 8 L32 12 Z" fill="#f97316" />
    <path d="M16 42 C12 28 28 24 32 16 C36 24 52 28 48 42 Z" fill="#fbbf24" />
    <rect x="12" y="42" width="40" height="24" fill="#fef3c7" />
    <path d="M26 66 V56 Q32 46 38 56 V66 Z" fill="#92400e" />
    <path
      d="M17 58 V52 Q20 47 23 52 V58 Z M41 58 V52 Q44 47 47 52 V58 Z"
      fill="#d97706"
    />
    <rect x="9" y="65" width="46" height="4" rx="1" fill="#fbbf24" />
  </Art>
);

const Rakhi = () => (
  <Art>
    <path
      d="M2 40 Q14 30 22 36 M42 36 Q50 42 62 32"
      fill="none"
      stroke="#f87171"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <Ring count={10}>
      <ellipse cx="32" cy="20" rx="5" ry="9" fill="#fb923c" />
    </Ring>
    <circle cx="32" cy="36" r="12" fill="#fde047" />
    <circle cx="32" cy="36" r="7" fill="#dc2626" />
    <circle cx="32" cy="36" r="3" fill="#fff" />
  </Art>
);

// Modak sweet, for Ganesh Chaturthi.
const Modak = () => (
  <Art>
    <path
      d="M32 10 C36 24 56 32 54 50 C52 64 12 64 10 50 C8 32 28 24 32 10 Z"
      fill="#fef3c7"
    />
    <path
      d="M32 12 Q24 34 20 60 M32 12 Q31 36 32 61 M32 12 Q40 34 44 60"
      fill="none"
      stroke="#d6a756"
      strokeWidth="1.6"
    />
    <ellipse cx="32" cy="64" rx="26" ry="5" fill="#16a34a" />
  </Art>
);

// Decorated pot with leaves, for Navratri / Durga Puja.
const Kalash = () => (
  <Art>
    <path
      d="M32 26 Q16 22 12 10 Q28 10 32 26 Q36 10 52 10 Q48 22 32 26 Z"
      fill="#22c55e"
    />
    <ellipse cx="32" cy="18" rx="8" ry="10" fill="#b45309" />
    <rect x="22" y="26" width="20" height="7" rx="2" fill="#fbbf24" />
    <path d="M22 33 C6 40 8 66 32 66 C56 66 58 40 42 33 Z" fill="#dc2626" />
    <path
      d="M12 48 Q32 56 52 48"
      fill="none"
      stroke="#fde68a"
      strokeWidth="3"
    />
    <circle cx="32" cy="42" r="3" fill="#fde68a" />
  </Art>
);

// Kite, for Makar Sankranti.
const Kite = () => (
  <Art>
    <path d="M32 4 L54 28 L32 50 L10 28 Z" fill="#38bdf8" />
    <path d="M32 4 L54 28 L32 28 Z M32 28 L32 50 L10 28 Z" fill="#f472b6" />
    <path d="M32 4 V50 M10 28 H54" stroke="#fff" strokeWidth="1.2" />
    <path
      d="M32 50 Q44 56 34 62 T38 70"
      fill="none"
      stroke="#fde68a"
      strokeWidth="1.5"
    />
    <path d="M37 55 l6 -3 v7 Z M33 63 l-6 -2 v7 Z" fill="#fbbf24" />
  </Art>
);

const Bonfire = () => (
  <Art>
    <g className="motion-safe:animate-pulse">
      <path
        d="M32 6 C50 26 54 38 46 50 C40 60 24 60 18 50 C10 38 20 30 22 20 C28 28 30 22 32 6 Z"
        fill="#f97316"
      />
      <path d="M32 28 C42 40 42 52 32 55 C22 52 22 40 32 28 Z" fill="#fde047" />
    </g>
    <path
      d="M10 56 L54 68 M54 56 L10 68"
      stroke="#92400e"
      strokeWidth="6"
      strokeLinecap="round"
    />
  </Art>
);

// Overflowing pot, for Pongal.
const PongalPot = () => (
  <Art>
    <path
      d="M14 30 Q14 18 24 22 Q28 10 36 18 Q48 12 50 30 Q46 38 42 30 Q36 36 30 30 Q22 40 14 30 Z"
      fill="#fff"
    />
    <path d="M16 30 C4 44 14 66 32 66 C50 66 60 44 48 30 Z" fill="#c2410c" />
    <path
      d="M11 46 Q32 54 53 46"
      fill="none"
      stroke="#fde68a"
      strokeWidth="3"
    />
    <path
      d="M8 68 Q16 40 4 22 M56 68 Q48 40 60 22"
      fill="none"
      stroke="#22c55e"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </Art>
);

// Pookalam flower carpet, for Onam.
const Pookalam = () => (
  <Art>
    <circle cx="32" cy="36" r="28" fill="#15803d" />
    <Ring count={12}>
      <ellipse cx="32" cy="16" rx="5" ry="8" fill="#facc15" />
    </Ring>
    <circle cx="32" cy="36" r="15" fill="#f97316" />
    <Ring count={8}>
      <ellipse cx="32" cy="28" rx="3.5" ry="7" fill="#fff" />
    </Ring>
    <circle cx="32" cy="36" r="5" fill="#dc2626" />
  </Art>
);

// Trident and damaru, for Maha Shivratri.
const Trishul = () => (
  <Art>
    <g fill="none" stroke="#e5e7eb" strokeWidth="3.5" strokeLinecap="round">
      <path d="M32 6 V68" />
      <path d="M16 10 Q14 32 32 32 Q50 32 48 10" />
    </g>
    <path
      d="M32 2 L28 12 H36 Z M16 4 L12 14 H20 Z M48 4 L44 14 H52 Z"
      fill="#e5e7eb"
    />
    <path
      d="M22 40 L42 50 V40 L22 50 Z"
      fill="#b45309"
      stroke="#fde68a"
      strokeWidth="1.5"
    />
  </Art>
);

const Lotus = () => (
  <Art>
    <path d="M32 12 C42 24 42 42 32 54 C22 42 22 24 32 12 Z" fill="#f9a8d4" />
    <path
      d="M10 24 C26 28 32 40 32 54 C18 52 10 40 10 24 Z M54 24 C38 28 32 40 32 54 C46 52 54 40 54 24 Z"
      fill="#f472b6"
    />
    <path
      d="M3 44 Q22 38 32 54 Q18 62 3 44 Z M61 44 Q42 38 32 54 Q46 62 61 44 Z"
      fill="#ec4899"
    />
    <ellipse cx="32" cy="62" rx="24" ry="4" fill="#22c55e" />
  </Art>
);

const Cross = () => (
  <Art>
    <path
      d="M27 8 H37 V22 H50 V32 H37 V60 H27 V32 H14 V22 H27 Z"
      fill="#fef3c7"
    />
    <path d="M4 66 Q32 50 60 66 Z" fill="#15803d" />
  </Art>
);

const EasterEgg = () => (
  <Art>
    <path
      d="M32 8 C48 8 54 36 52 46 C50 70 14 70 12 46 C10 36 16 8 32 8 Z"
      fill="#f9a8d4"
    />
    <path
      d="M14 32 L22 26 L32 32 L42 26 L50 32"
      fill="none"
      stroke="#fff"
      strokeWidth="3"
    />
    <path
      d="M13 48 Q32 56 51 48"
      fill="none"
      stroke="#38bdf8"
      strokeWidth="4"
    />
  </Art>
);

// Used for any holiday whose name is not in the list below.
const Celebration = () => (
  <Art>
    <Star x={32} y={32} s={2.6} />
    <g className="motion-safe:animate-pulse">
      <Star x={10} y={14} s={0.7} fill="#f9a8d4" />
      <Star x={54} y={16} s={0.6} fill="#38bdf8" />
      <Star x={50} y={58} s={0.8} fill="#4ade80" />
      <Star x={13} y={56} s={0.6} fill="#fff" />
    </g>
  </Art>
);

// Holiday name -> drawing. The first match wins. Several spellings are listed
// because the name is typed by whoever creates the holiday.
const FESTIVALS = [
  [/christmas|x-?mas/i, ChristmasTree],
  [/new ?year/i, Fireworks],
  [/republic|independence/i, Flag],
  [/\bholi\b|holika|dhul[ae]ndi|dhulivandan/i, HoliColours],
  [/diwali|deepawali|deepavali|govardhan|bhai ?do+j|dhanteras/i, Diya],
  [/dus+eh?ra|vijaya ?dashami|ram ?navami/i, BowArrow],
  [/janm?ashtami|krishna/i, PeacockFeather],
  [/\beid\b|\bid[- ]ul|milad|muharram|bakrid|ramzan/i, Crescent],
  [/gandhi/i, Charkha],
  [
    /guru ?nanak|gurpurab|gur?u ?purab|guru (gobind|tegh)|baisakhi|vaisakhi/i,
    Gurudwara,
  ],
  [/raksha|rakhi/i, Rakhi],
  [/ganesh|vinayaka/i, Modak],
  [/navratri|durga|dashain|ashtami/i, Kalash],
  [/sankranti|uttarayan/i, Kite],
  [/lohri/i, Bonfire],
  [/pongal/i, PongalPot],
  [/onam/i, Pookalam],
  [/shivratri|shivaratri/i, Trishul],
  [/buddha|mahavir|ambedkar/i, Lotus],
  [/good friday/i, Cross],
  [/easter/i, EasterEgg],
];

const festivalArt = (name = "") =>
  FESTIVALS.find(([pattern]) => pattern.test(name))?.[1] ?? Celebration;

export function OffDayTag({ info, className = "" }) {
  if (!isOffDay(info)) return null;
  const isHoliday = info.dayType === "holiday";
  const label = isHoliday ? "Holiday" : "Week Off";
  const title =
    isHoliday && info.holidayName
      ? `${info.holidayName} - paid automatically`
      : `${label} - paid automatically`;
  if (isHoliday) {
    const FestivalArt = festivalArt(info.holidayName);
    return (
      <div
        title={title}
        className={`relative w-full min-h-[104px] flex flex-col items-center justify-center overflow-hidden rounded-xl border border-amber-200/50 bg-gradient-to-b from-white/15 to-white/5 px-2 py-2.5 text-center text-white shadow-md transition duration-200 hover:-translate-y-0.5 hover:shadow-xl min-w-0 ${className}`}
      >
        {/* Thin gold line on top and two small sparkles */}
        <span className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-amber-200 to-transparent" />
        <span
          aria-hidden="true"
          className="absolute left-2 top-2 text-[9px] text-amber-200/80"
        >
          ✦
        </span>
        <span
          aria-hidden="true"
          className="absolute right-2 top-5 text-[7px] text-amber-200/60"
        >
          ✦
        </span>

        <div className="mb-1">
          <FestivalArt />
        </div>
        <div className="text-[11px] sm:text-[12px] font-extrabold">{label}</div>
        {info.holidayName && (
          <div className="w-full truncate text-[10px] font-semibold capitalize text-amber-100">
            {info.holidayName}
          </div>
        )}
        <div className="mt-1 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-semibold">
          Paid
        </div>
      </div>
    );
  }
  return (
    <div
      title={title}
      className={`w-full min-h-[76px] flex flex-col justify-center rounded-lg px-2 py-1.5 text-center text-[10px] sm:text-[11px] font-bold border min-w-0 bg-slate-50 text-slate-600 border-slate-200 ${className}`}
    >
      <div className="truncate">{label}</div>
      <div className="text-[9px] font-semibold opacity-70">Paid</div>
    </div>
  );
}

// Shown inside the "Log Time" modal when the chosen date is a holiday / week off.
export function OffDayNotice({ status }) {
  if (!isOffDay(status)) return null;
  const isHoliday = status.dayType === "holiday";
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800">
      {isHoliday
        ? `This date is a holiday${status.holidayName ? ` (${status.holidayName})` : ""}.`
        : "This date is a week off."}{" "}
      It is paid automatically - time can't be logged on it.
    </div>
  );
}
