import React from "react";

// [match, emoji, gradient]
const THEMES = [
  [
    /republic|independence/i,
    "🇮🇳",
    "linear-gradient(160deg,#ff9933 20%,#fff 50%,#138808 80%)",
    "#0b2a6f",
  ],
  [
    /holi\b|dhulandi/i,
    "🎨",
    "linear-gradient(135deg,#ff4d8d,#ffb000,#22c1a1,#7a5cff)",
  ],
  [/diwali|deepavali/i, "🪔", "linear-gradient(160deg,#2b0a4d,#a8431a)"],
  [/dussehra|vijaya/i, "🏹", "linear-gradient(135deg,#b3261e,#f08a24)"],
  [/janm?ashtami/i, "🦚", "linear-gradient(135deg,#123a8c,#0f8f8a)"],
  [/eid|id-ul|milad/i, "🌙", "linear-gradient(135deg,#0b5d4b,#1f9d6e)"],
  [/christmas/i, "🎄", "linear-gradient(135deg,#14633a,#b3261e)"],
  [/gandhi/i, "🕊️", "linear-gradient(135deg,#5b7083,#8fa3b3)"],
  [/guru|gurpurab/i, "🙏", "linear-gradient(135deg,#c2620a,#e8a317)"],
  [/new year/i, "🎉", "linear-gradient(135deg,#730042,#cd166e)"],
];
const theme = (name = "") => {
  const t = THEMES.find(([re]) => re.test(name));
  return t
    ? { emoji: t[1], background: t[2], color: t[3] || "#fff" }
    : {
        emoji: "✨",
        background: "linear-gradient(135deg,#730042,#cd166e)",
        color: "#fff",
      };
};

// Same date every year ("month-day", month starts at 1).
const FIXED = {
  "1-1": "New Year's Day",
  "1-26": "Republic Day",
  "8-15": "Independence Day",
  "10-2": "Gandhi Jayanti",
  "12-25": "Christmas",
};
// Dates that move: add a new row each year.
const BY_YEAR = {
  2027: {
    "3-10": "Eid-ul-Fitr",
    "3-23": "Holi",
    "8-25": "Janmashtami",
    "10-9": "Dussehra",
    "10-29": "Diwali",
    "11-14": "Guru Nanak Jayanti",
  },
};

// Company holidays come first; built-in festivals fill the other days.
const festivalsOf = (year, month, holidays = []) => {
  const map = new Map();
  Object.entries({ ...FIXED, ...BY_YEAR[year] }).forEach(([key, name]) => {
    const [m, d] = key.split("-").map(Number);
    if (m === month + 1) map.set(d, { name, holiday: false });
  });
  holidays.forEach((h) => {
    const d = new Date(h.date);
    if (d.getFullYear() === year && d.getMonth() === month)
      map.set(d.getDate(), { name: h.name, holiday: true });
  });
  return map;
};

/** Goes inside a day cell (the cell must be `relative`). */
export function FestivalMark({ day, month, year, holidays }) {
  const f = day && festivalsOf(year, month, holidays).get(day);
  if (!f) return null;
  const t = theme(f.name);
  // Working-day festival: keep the attendance colour, add only the emoji.
  if (!f.holiday)
    return (
      <span
        title={f.name}
        className="absolute -top-1 -right-0.5 text-[9px] leading-none"
      >
        {t.emoji}
      </span>
    );
  return (
    <span
      title={`Holiday: ${f.name}`}
      className="absolute inset-0 flex flex-col items-center justify-center rounded leading-none font-bold shadow-sm"
      style={{ background: t.background, color: t.color }}
    >
      <span className="text-[11px]">{t.emoji}</span>
      <span className="text-[9px]">{day}</span>
    </span>
  );
}

/** Named list under the month grid. */
export function FestivalList({ month, year, holidays }) {
  const list = [...festivalsOf(year, month, holidays)].sort(
    (a, b) => a[0] - b[0],
  );
  if (!list.length) return null;
  return (
    <ul className="mt-2 flex flex-col gap-1">
      {list.map(([day, f]) => {
        const t = theme(f.name);
        return (
          <li key={day} className="flex items-center gap-2 text-[11px]">
            <span
              className="w-6 h-6 shrink-0 rounded-md flex items-center justify-center"
              style={{ background: t.background }}
            >
              {t.emoji}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
              {f.name}
            </span>
            <span className="text-slate-400 whitespace-nowrap">
              {new Date(year, month, day).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
              })}
              {f.holiday ? ", holiday" : ""}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
