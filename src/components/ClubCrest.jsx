// Les écussons des clubs, dans Predict et au Stade de BarLife.
// Une équipe nationale reçoit son drapeau, en rond.
// Les couleurs des clubs, reconnues par un mot de leur nom. Jamais leurs logos (ils sont protégés) : un écusson à nous, avec leurs initiales. Un club inconnu reçoit une paire fixe, tirée de son nom.
import { NATION_FLAGS } from "../data/nationFlags.js";

const COLORS_OF = [["inter", "#1F4E8C", "#10161F"], ["psg", "#1F2F55", "#D7263D"], ["toulouse", "#5B2F6E", "#FFFFFF"], ["brighton", "#1F4EA8", "#FFFFFF"], ["brentford", "#D7263D", "#FFFFFF"], ["strasbourg", "#1F6FA8", "#FFFFFF"], ["schalke", "#1F4EA8", "#FFFFFF"], ["pauli", "#6B4226", "#FFFFFF"], ["atalanta", "#1F6FA8", "#10161F"], ["brug", "#1F4E8C", "#10161F"], ["milan", "#B3262E", "#10161F"], ["liverpool", "#B3262E", "#B3262E"], ["napoli", "#5FB2E2", "#FFFFFF"], ["naples", "#5FB2E2", "#FFFFFF"], ["arsenal", "#D7263D", "#FFFFFF"], ["sporting", "#1E6B45", "#FFFFFF"], ["dortmund", "#F2C94C", "#10161F"], ["monaco", "#D7263D", "#FFFFFF"], ["porto", "#1F6FA8", "#FFFFFF"], ["lille", "#B3262E", "#1F2F55"], ["barc", "#1F4E8C", "#A3274B"], ["barç", "#1F4E8C", "#A3274B"], ["real madrid", "#F2F2E8", "#F2C94C"], ["atl", "#D7263D", "#FFFFFF"], ["bayern", "#D7263D", "#1F6FA8"], ["juventus", "#F2F2E8", "#10161F"], ["paris", "#1F2F55", "#D7263D"], ["chelsea", "#1F4EA8", "#1F4EA8"], ["city", "#8CC7EA", "#FFFFFF"], ["united", "#B3262E", "#F2C94C"], ["tottenham", "#F2F2E8", "#1F2F55"], ["ajax", "#F2F2E8", "#B3262E"], ["benfica", "#B3262E", "#FFFFFF"], ["marseille", "#F2F2E8", "#5FB2E2"], ["lyon", "#F2F2E8", "#1F4E8C"], ["leverkusen", "#B3262E", "#10161F"], ["psv", "#D7263D", "#FFFFFF"]];
// Les clubs qui ont un emblème rond dans la vraie vie reçoivent un écusson rond, à nous lui aussi.
const ROUND = ["inter", "psg", "paris", "city", "chelsea", "bayern", "dortmund", "leverkusen", "napoli", "naples", "ajax", "real madrid", "brighton", "brentford", "toulouse", "strasbourg", "schalke", "pauli", "atalanta"];
const SPARE = [["#1E6B45", "#F2C94C"], ["#5B2F6E", "#F2F2E8"], ["#C8642B", "#10161F"], ["#1F6FA8", "#F2C94C"], ["#8C5A2B", "#F2F2E8"], ["#2F7F8F", "#10161F"]];
const dark = (hex) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) < 140;
export const initialsOf = (name) => {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, " ").split(" ").filter((w) => w.length > 2 || /^\d+$/.test(w));
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || name).slice(0, 2)).toUpperCase();
};
export function Crest({ name, size = 32 }) {
  if (NATION_FLAGS[name]) return <span data-crest="flag" style={{ width: size, height: size * 1.13, flexShrink: 0, display: "flex", alignItems: "center" }}><img src={NATION_FLAGS[name]} alt="" style={{ width: size, height: size, boxSizing: "border-box", borderRadius: "50%", objectFit: "cover", border: `${Math.max(1.5, size / 20)}px solid #F2F2E8` }} /></span>;
  const key = name.toLowerCase();
  const found = COLORS_OF.find(([w]) => key.includes(w));
  const [a, b] = found ? found.slice(1) : SPARE[[...key].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % SPARE.length];
  const text = (y, fontSize) => <text x="23" y={y} textAnchor="middle" fontFamily="'Urbanist', sans-serif" fontWeight="900" fontSize={fontSize} fill={dark(a) ? "#FFFFFF" : "#10161F"}>{initialsOf(name)}</text>;
  if (ROUND.some((w) => key.includes(w))) return (
    <svg width={size} height={size * 1.13} viewBox="0 0 46 52" aria-hidden="true" data-crest="round" style={{ flexShrink: 0, display: "block" }}>
      <circle cx="23" cy="26" r="21" fill={b} stroke="#F2F2E8" strokeWidth="2.5" />
      <circle cx="23" cy="26" r="14.5" fill={a} stroke={a === b ? "#F2F2E8" : "none"} strokeWidth="1.2" />
      {text(30.5, 13)}
    </svg>
  );
  return (
    <svg width={size} height={size * 1.13} viewBox="0 0 46 52" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <path d="M3 4h40v22c0 13-10 20-20 24C13 46 3 39 3 26z" fill={a} />
      <path d="M3 4h40v9H3z" fill={b} />
      <path d="M3 4h40v22c0 13-10 20-20 24C13 46 3 39 3 26z" fill="none" stroke="#F2F2E8" strokeWidth="2.5" />
      {text(33, 17)}
    </svg>
  );
}
