const verbs = [
  "Accomplishing", "Actioning", "Actualizing", "Architecting", "Baking",
  "Beaming", "Beboppin'", "Befuddling", "Billowing", "Blanching",
  "Bloviating", "Boogieing", "Boondoggling", "Booping", "Bootstrapping",
  "Brewing", "Burrowing", "Calculating", "Canoodling", "Caramelizing",
  "Cascading", "Catapulting", "Cerebrating", "Channeling", "Channelling",
  "Choreographing", "Churning", "Clauding", "Coalescing", "Cogitating",
  "Combobulating", "Composing", "Computing", "Concocting", "Considering",
  "Contemplating", "Cooking", "Crafting", "Creating", "Crunching",
  "Crystallizing", "Cultivating", "Deciphering", "Deliberating", "Determining",
  "Dilly-dallying", "Discombobulating", "Doing", "Doodling", "Drizzling",
  "Ebbing", "Effecting", "Elucidating", "Embellishing", "Enchanting",
  "Envisioning", "Evaporating", "Fermenting", "Fiddle-faddling", "Finagling",
  "Flambeing", "Flibbertigibbeting", "Flowing", "Flummoxing", "Fluttering",
  "Forging", "Forming", "Frolicking", "Frosting", "Gallivanting",
  "Galloping", "Garnishing", "Generating", "Germinating", "Gitifying",
  "Grooving", "Gusting", "Harmonizing", "Hashing", "Hatching",
  "Herding", "Honking", "Hullaballooing", "Hyperspacing", "Ideating",
  "Imagining", "Improvising", "Incubating", "Inferring", "Infusing",
  "Ionizing", "Jitterbugging", "Julienning", "Kneading", "Leavening",
  "Levitating", "Lollygagging", "Manifesting", "Marinating", "Meandering",
  "Metamorphosing", "Misting", "Moonwalking", "Moseying", "Mulling",
  "Mustering", "Musing", "Nebulizing", "Nesting", "Newspapering",
  "Noodling", "Nucleating", "Orbiting", "Orchestrating", "Osmosing",
  "Perambulating", "Percolating", "Perusing", "Philosophising", "Photosynthesizing",
  "Pollinating", "Pondering", "Pontificating", "Pouncing", "Precipitating",
  "Prestidigitating", "Processing", "Proofing", "Propagating", "Puttering",
  "Puzzling", "Quantumizing", "Razzle-dazzling", "Razzmatazzing", "Recombobulating",
  "Reticulating", "Roosting", "Ruminating", "Sauteing", "Scampering",
  "Schlepping", "Scurrying", "Seasoning", "Shenaniganing", "Shimmying",
  "Simmering", "Skedaddling", "Sketching", "Slithering", "Smooshing",
  "Sock-hopping", "Spelunking", "Spinning", "Sprouting", "Stewing",
  "Sublimating", "Swirling", "Swooping", "Symbioting", "Synthesizing",
  "Tempering", "Thinking", "Thundering", "Tinkering", "Tomfoolering",
  "Topsy-turvying", "Transfiguring", "Transmuting", "Twisting", "Undulating",
  "Unfurling", "Unravelling", "Vibing", "Waddling", "Wandering",
  "Warping", "Whatchamacalliting", "Whirlpooling", "Whirring", "Whisking",
  "Wibbling", "Working", "Wrangling", "Zesting", "Zigzagging",
] as const;

type Verb = typeof verbs[number];
type Message = { role: "user" | "assistant"; content: string };

const intents: [RegExp, readonly Verb[]][] = [
  [/\b(calculate|compute|sum|total|average|count|how much|how many|percentage|profit margin)\b|\d(?:\s*[*+×÷]\s*|\s+[-/]\s+)\d/i,
    ["Calculating", "Computing", "Crunching", "Determining"]],
  [/\b(write|rewrite|draft|compose|rephrase|proofread|edit|polish|reply|translate|email)\b/i,
    ["Composing", "Crafting", "Creating", "Embellishing"]],
  [/\b(summari[sz]e|summary|recap|condense|shorten|key points|highlights|tl;?dr)\b/i,
    ["Synthesizing", "Processing", "Perusing", "Crystallizing"]],
  [/\b(explain|clarify|interpret|break down|what does|why|how does|walk me through)\b/i,
    ["Deciphering", "Elucidating", "Unravelling", "Inferring"]],
  [/\b(brainstorm|ideas?|imagine|creative|inspiration|design|invent|suggestions)\b/i,
    ["Imagining", "Ideating", "Envisioning", "Hatching", "Brewing"]],
  [/\b(compare|contrast|differences?|versus|vs|better|best|choose|recommend|pros and cons)\b/i,
    ["Considering", "Deliberating", "Contemplating", "Mulling"]],
  [/\b(plan|planning|schedule|organi[sz]e|prioriti[sz]e|itinerary|roadmap|timeline)\b/i,
    ["Orchestrating", "Architecting", "Choreographing", "Sketching"]],
  [/\b(solve|debug|fix|troubleshoot|diagnose|problem|error|bug|broken)\b/i,
    ["Puzzling", "Tinkering", "Unravelling", "Wrangling"]],
  [/\b(find|look up|search|show|list|fetch|review|analy[sz]e|check|inspect)\b/i,
    ["Perusing", "Processing", "Spelunking", "Pondering"]],
];

function matchIntent(text: string) {
  // Prefer the first action, e.g. "summarize this email" vs "email a summary".
  let first = Infinity;
  let matches: readonly Verb[] | undefined;
  for (const [pattern, group] of intents) {
    const index = text.search(pattern);
    if (index >= 0 && index < first) {
      first = index;
      matches = group;
    }
  }
  return matches;
}

const followUp = /^(and|also|what about|how about|same|again|continue|more|yes|go on|do (it|that|the same)|try again|now for)\b|\b(it|that|those|these|them|previous one)\b/i;

export function spinnerVerbsFor(prompt: string, messages: readonly Message[]) {
  const direct = matchIntent(prompt);
  if (direct) return direct;
  if (followUp.test(prompt)) {
    // Follow a short chain of related requests, stopping at a new topic.
    for (const message of messages.slice(-6).reverse()) {
      if (message.role !== "user") continue;
      const previous = matchIntent(message.content);
      if (previous) return previous;
      if (!followUp.test(message.content)) break;
    }
  }
  return verbs;
}

export function pickSpinnerVerb(prompt: string, messages: readonly Message[]) {
  const choices = spinnerVerbsFor(prompt, messages);
  // Reject incomplete groups so all eligible verbs have equal odds.
  const limit = 65536 - (65536 % choices.length);
  const sample = new Uint16Array(1);
  do {
    crypto.getRandomValues(sample);
  } while (sample[0] >= limit);
  return choices[sample[0] % choices.length];
}
