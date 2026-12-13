// Builds a personal training program from the onboarding answers.
// Every exercise name here exists in the app's library (BASE, LIB or public/exercises.json).

const T = {
  gym: {
    fullA: ["סקוואט עם מוט", "לחיצת חזה עם מוט", "חתירה בכבל בישיבה", "לחיצת כתפיים עם משקולות", "דדליפט רומני", "פלאנק"],
    fullB: ["לחיצת רגליים", "לחיצת חזה בשיפוע במשקולות יד", "פולי עליון אחיזה רחבה", "מכרעים עם משקולות", "הרמה צידית במשקולות יד", "גלגלת בטן"],
    fullC: ["דדליפט", "לחיצת חזה עם משקולות", "חתירה עם מוט", "סקוואט בולגרי עם משקולות", "פייס פול", "בייספס עם משקולות לסירוגין"],
    upper1: ["לחיצת חזה עם מוט", "חתירה עם מוט", "לחיצת כתפיים עם משקולות", "פולי עליון אחיזה רחבה", "בייספס עם מוט", "פושדאון בחבל"],
    lower1: ["סקוואט עם מוט", "דדליפט רומני", "לחיצת רגליים", "כפיפת ברכיים בשכיבה", "הרמות עקבים בעמידה", "גלגלת בטן"],
    upper2: ["לחיצת חזה בשיפוע במשקולות יד", "חתירה בכבל בישיבה", "עליות מתח", "הרמה צידית במשקולות יד", "פטיש לסירוגין", "סקאל קראשר עם מוט EZ"],
    lower2: ["דדליפט", "סקוואט בולגרי עם משקולות", "היפ תראסט עם מוט", "פשיטת ברכיים", "הרמות עקבים בישיבה", "פלאנק"],
    push: ["לחיצת חזה עם מוט", "לחיצת כתפיים עם משקולות", "לחיצת חזה בשיפוע במשקולות יד", "הרמה צידית במשקולות יד", "פושדאון בחבל", "טרייספס מעל הראש בחבל"],
    pull: ["עליות מתח", "חתירה עם מוט", "פולי עליון אחיזה צרה", "פייס פול", "בייספס עם מוט", "פטיש לסירוגין"],
    legs: ["סקוואט עם מוט", "דדליפט רומני", "לחיצת רגליים", "כפיפת ברכיים בישיבה", "הרמות עקבים בעמידה", "גלגלת בטן"],
  },
  home: {
    fullA: ["סקוואט במשקל גוף", "שכיבות סמיכה", "חתירה הפוכה במשקל גוף", "גשר ישבן", "פלאנק", "הרמות עקבים על מדרגה"],
    fullB: ["מכרעים בהליכה", "שכיבות סמיכה בשיפוע (ידיים מוגבהות)", "צ׳ין אפ", "מקבילים על ספסל", "דד באג", "סופרמן"],
    fullC: ["סקוואט קפיצה", "שכיבות סמיכה רחבות", "חתירה עם גומייה", "ישיבה על הקיר", "מטפס הרים", "בייספס עם גומייה"],
    upper1: ["שכיבות סמיכה", "חתירה הפוכה במשקל גוף", "לחיצת כתפיים עם גומייה", "צ׳ין אפ", "שכיבות סמיכה יהלום", "בייספס עם גומייה"],
    lower1: ["סקוואט במשקל גוף", "מכרעים בהליכה", "גשר ישבן על רגל אחת", "נורדיק", "הרמות עקבים על מדרגה", "פלאנק"],
    upper2: ["שכיבות סמיכה רחבות", "חתירה עם גומייה", "שכיבות סמיכה פייק", "הרמה צידית עם גומייה", "מקבילים על ספסל", "פול אפרט עם גומייה"],
    lower2: ["סקוואט קפיצה", "גשר ישבן", "ישיבה על הקיר", "נורדיק", "דד באג", "סופרמן"],
    push: ["שכיבות סמיכה", "לחיצת כתפיים עם גומייה", "שכיבות סמיכה עם רגליים מוגבהות", "הרמה צידית עם גומייה", "מקבילים על ספסל", "שכיבות סמיכה יהלום"],
    pull: ["צ׳ין אפ", "חתירה הפוכה במשקל גוף", "חתירה עם גומייה", "פול אפרט עם גומייה", "סופרמן", "בייספס עם גומייה"],
    legs: ["סקוואט במשקל גוף", "מכרעים בהליכה", "גשר ישבן", "נורדיק", "ישיבה על הקיר", "הרמות עקבים על מדרגה"],
  },
};

const NAMES = {
  fullA: "כל הגוף א", fullB: "כל הגוף ב", fullC: "כל הגוף ג",
  upper1: "פלג גוף עליון", lower1: "פלג גוף תחתון", upper2: "פלג גוף עליון ב", lower2: "פלג גוף תחתון ב",
  push: "דחיפה: חזה, כתפיים, יד אחורית", pull: "משיכה: גב, יד קדמית", legs: "רגליים ובטן",
};
const LETTERS = ["א", "ב", "ג", "ד"];

export function splitFor(p) {
  if (p.type === "run") return ["fullA", "fullB"];
  const d = +p.days || 3;
  if (d <= 2) return ["fullA", "fullB"];
  if (d === 3) return ["fullA", "fullB", "fullC"];
  if (d === 4) return ["upper1", "lower1", "upper2", "lower2"];
  return ["push", "pull", "legs"];
}

export function splitLabel(p) {
  if (p.type === "run") return "2 אימוני כוח לכל הגוף, לצד הריצות";
  const d = +p.days || 3;
  if (d <= 3) return "כל הגוף בכל אימון";
  if (d === 4) return "עליון / תחתון";
  return "דחיפה / משיכה / רגליים";
}

// Sets, reps and rest by goal. Big lifts get the heavier scheme when the goal is strength.
const BIG = /סקוואט עם מוט|דדליפט|לחיצת חזה עם מוט|לחיצת רגליים|חתירה עם מוט|לחיצת כתפיים עם משקולות|עליות מתח|היפ תראסט/;
export function scheme(goal, name) {
  if (goal === "strength") return BIG.test(name) && !/רומני/.test(name)
    ? { sets: 4, reps: 5, repsLabel: "4-6", rest: 150, restLabel: "2-3 דק׳" }
    : { sets: 3, reps: 8, repsLabel: "8-10", rest: 90, restLabel: "90 שנ׳" };
  if (goal === "fat") return { sets: 3, reps: 15, repsLabel: "12-15", rest: 60, restLabel: "60 שנ׳" };
  return { sets: 3, reps: 10, repsLabel: "8-12", rest: 90, restLabel: "90 שנ׳" };
}

export function buildPlan(p, byName) {
  const home = p.place === "home" || p.type === "bodyweight";
  const lib = home ? T.home : T.gym;
  const keys = splitFor(p);
  const workouts = {};
  const cycle = keys.map((k, i) => {
    const key = "g" + (i + 1);
    const exercises = lib[k].map((n) => {
      const e = byName(n) || { name: n, muscles: "כל הגוף", weight: home ? "bw" : 0 };
      const timed = /שנ׳/.test(e.repsLabel || "");
      const s = timed ? { sets: e.sets || 3, reps: e.reps || 30, repsLabel: e.repsLabel, rest: e.rest || 60, restLabel: e.restLabel || "60 שנ׳" } : scheme(p.goal, n);
      const bw = e.weight === "bw" || e.home || home;
      return {
        name: e.name, muscles: e.muscles || "כל הגוף", guide: e.guide || e.video || "",
        weight: bw ? "bw" : (typeof e.weight === "number" ? e.weight : 0), ...s,
      };
    });
    workouts[key] = { key, letter: LETTERS[i], name: NAMES[k], exercises };
    return key;
  });
  return { cycle, workouts, created: new Date().toISOString(), label: splitLabel(p) };
}
