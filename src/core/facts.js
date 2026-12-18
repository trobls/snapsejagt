// Dagens fact: roterer gennem listen med lokal dag i året (1. jan = 0).
const DAG_MS = 24 * 60 * 60 * 1000;

export function factOfTheDay(facts, date) {
  const dag = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const nytår = new Date(date.getFullYear(), 0, 1);
  const dagIAaret = Math.round((dag - nytår) / DAG_MS);
  return facts[dagIAaret % facts.length];
}
