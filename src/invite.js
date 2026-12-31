/* The coach's first name travels in the invite link as a short code (no server, nothing to store): Hebrew letters become
   a-z and 0, Latin letters become A-Z. Anything else is dropped. */
const HE = "אבגדהוזחטיךכלםמןנסעףפץצקרשת", AZ = "abcdefghijklmnopqrstuvwxyz0";
export const encName = (n) => [...String(n || "").trim().replace(/\s+/g, " ").slice(0, 20)].map((c) => {
  const i = HE.indexOf(c); if (i >= 0) return AZ[i];
  if (/[a-z]/i.test(c)) return c.toUpperCase();
  return c === " " || c === "-" ? "-" : /['׳’]/.test(c) ? "1" : "";
}).join("");
export const decName = (s) => /^[a-z01A-Z-]{1,20}$/.test(s || "") ? [...s].map((c, i) => {
  if (c === "-") return " "; if (c === "1") return "׳";
  if (/[A-Z]/.test(c)) return i && /[A-Z1]/.test(s[i - 1]) ? c.toLowerCase() : c;
  return HE[AZ.indexOf(c)];
}).join("").trim() : "";
export const inviteText = (name) => `היי${name ? " " + name : ""}, תודה שבחרת ב־ProTrack.\nלפתיחת חשבון והתקנה לחצו על הקישור:`;
