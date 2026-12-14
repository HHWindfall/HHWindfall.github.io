// MADE BY server/build.mjs. Do not edit by hand.
// The prompts and which day they run. The answers and their values are kept on the
// game's server, so they cannot be read here.
export const LAUNCH_DATE = "2026-12-12";

export const PROMPTS = [
  { id: "sports", prompt: "Name a sport Holland Hall plays" },
  { id: "buildings", prompt: "Name a building on campus" },
  { id: "clubs", prompt: "Name an Upper School club" },
  { id: "not-regular-day", prompt: "Name something you can't wear on a regular dress code day" },
  { id: "ap-courses", prompt: "Name an AP course offered this year" },
  { id: "wac", prompt: "Name a place inside the Walter Arts Center" },
  { id: "cycle-days", prompt: "Name a day of the six-day cycle" },
  { id: "fall-sports", prompt: "Name a fall sport" },
  { id: "science", prompt: "Name a science class" },
  { id: "events", prompt: "Name a Holland Hall event or tradition" },
  { id: "tandy", prompt: "Name something inside the Tandy" },
  { id: "grad-subjects", prompt: "Name a subject you need credits in to graduate" },
  { id: "music-groups", prompt: "Name a music group you can join" },
  { id: "apps", prompt: "Name an app or website the school has you use" },
  { id: "outdoors", prompt: "Name an outdoor spot on campus" },
  { id: "math", prompt: "Name a math class" },
  { id: "study-spots", prompt: "Name a place to get work done at school" },
  { id: "visual-art", prompt: "Name a visual art class" },
  { id: "breaks", prompt: "Name a break or day off on the school calendar" },
  { id: "help", prompt: "Name who or where you go for help with school work" },
  { id: "sweatshirt-colors", prompt: "Name an allowed color for a Holland Hall sweatshirt" },
  { id: "spring-sports", prompt: "Name a spring sport" },
  { id: "social-studies", prompt: "Name a history or social studies class" },
  { id: "unscheduled", prompt: "Name something students do in an unscheduled mod" },
  { id: "freshman-classes", prompt: "Name a class freshmen take" },
  { id: "uniform-shops", prompt: "Name a place to buy dress code clothes" },
  { id: "stage", prompt: "Name a theatre or dance class" },
  { id: "team-names", prompt: "Name something Holland Hall's teams or mascot have been called" },
  { id: "english", prompt: "Name an English class" },
  { id: "no-team-credit", prompt: "Name a way to earn athletics credit without playing on a team" },
  { id: "gathering", prompt: "Name a place where a big crowd from school gathers" },
  { id: "tmd", prompt: "Name a Technology, Media & Design class" },
  { id: "common-grounds", prompt: "Name something you can get at Common Grounds" },
  { id: "dress-outfit", prompt: "Name part of a regular dress code outfit" },
  { id: "weather-news", prompt: "Name a way the school tells you about a snow day" },
  { id: "slang", prompt: "Name a Holland Hall nickname or slang word an outsider would not get" },
  { id: "hangouts", prompt: "Name a spot where people hang out during the day" },
  { id: "service-clubs", prompt: "Name a club that is about helping other people" },
  { id: "maker-clubs", prompt: "Name a club where you make or build something" },
  { id: "ai-tools", prompt: "Name an AI tool students use" },
  { id: "research-sites", prompt: "Name a site you use when writing a paper" },
  { id: "student-traditions", prompt: "Name a tradition students look forward to" },
];

export const ROUNDS = [
  ["sports","buildings","clubs","not-regular-day","ap-courses","wac","cycle-days"],
  ["fall-sports","science","events","tandy","grad-subjects","music-groups","apps"],
  ["outdoors","math","study-spots","visual-art","breaks","help","sweatshirt-colors"],
  ["spring-sports","social-studies","unscheduled","freshman-classes","uniform-shops","stage","team-names"],
  ["english","no-team-credit","gathering","tmd","common-grounds","dress-outfit","weather-news"],
  ["slang","hangouts","service-clubs","maker-clubs","ai-tools","research-sites","student-traditions"],
];

// Hand-picked sets for single dates (YYYY-MM-DD). A date listed here ignores the rotation above.
export const SPECIAL_DAYS = {
  "2026-12-14": [
    "science",
    "events",
    "apps",
    "help",
    "not-regular-day",
    "clubs",
    "freshman-classes"
  ]
};
