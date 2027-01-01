import React from "react";

const QUOTES = [
  "Great things are done by a series of small things brought together.",
  "Success is the sum of small efforts repeated day in and day out.",
  "Believe you can and you're halfway there.",
  "The secret of getting ahead is getting started.",
  "Your limitation—it's only your imagination.",
  "Push yourself, because no one else is going to do it for you.",
  "Great things never come from comfort zones.",
  "Dream it. Wish it. Do it.",
  "Success doesn't just find you. You have to go out and get it.",
  "The harder you work, the greater you'll feel when you achieve it.",
  "Don't stop when you're tired. Stop when you're done.",
  "Wake up with determination. Go to bed with satisfaction.",
  "Do something today that your future self will thank you for.",
  "Little by little, a little becomes a lot.",
  "Focus on progress, not perfection.",
  "Your attitude determines your direction.",
  "Opportunities don't happen. You create them.",
  "Make each day your masterpiece.",
  "Discipline is choosing what you want most over what you want now.",
  "A positive mindset brings positive things.",
  "Stay patient and trust your journey.",
  "Every accomplishment starts with the decision to try.",
  "Action is the foundational key to all success.",
  "Be stronger than your excuses.",
  "Small steps every day add up to big results.",
  "Work hard in silence; let your success make the noise.",
  "You are capable of more than you know.",
  "The future depends on what you do today.",
  "Keep going. Everything you need will come to you at the perfect time.",
  "Excellence is not a skill, it's an attitude.",
];

function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export default function DailyQuote({ userId, className = "", style = {} }) {
  const dateKey = new Date().toLocaleDateString("en-CA");
  const identity = userId ? String(userId) : "anonymous-user";
  const index = hashString(`${identity}-${dateKey}`) % QUOTES.length;

  return (
    <div className={className} style={style}>
      “{QUOTES[index]}”
    </div>
  );
}
