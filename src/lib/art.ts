// Covers for apps that bring no picture of their own. Each is a scene 1200 by 900, cropped to fit whatever holds it, so what
// matters sits in the middle. A word in the name picks the scene when it can, and the name picks the light, the colours and
// the details, so the same name always gets the same cover. Nothing from the name itself goes into the drawing.
// The server draws these too, for the pictures links turn into.
import { away } from "./art/away.ts";
import { R, kit, moods, type Scene } from "./art/kit.ts";
import { life } from "./art/life.ts";
import { more } from "./art/more.ts";
import { play } from "./art/play.ts";

export const scenes: Record<string, Scene> = { ...play, ...life, ...away, ...more };

/** What a word brings up, and the scenes that go with it. The higher up, the more it says about a name: a jail for dice is a jail.
 * A star means whatever comes after is fine too. */
const words: [string, string][] = [
  ["jail prison escape", "jail"], ["ghost* spooky haunt* halloween scary horror zombie vampire", "ghost"], ["goblin orc troll monster crate warehouse", "goblin"],
  ["present gift* santa wish* surprise registry", "present"], ["quiz* trivia guess* question ask riddle whodis", "quiz"],
  ["mystery murder detective clue sleuth spy werewolf mafia impostor whodunnit", "clue"], ["potion magic* wizard witch* spell alchemy chemistry science lab experiment", "potion"],
  ["race racing racer kart car cars formula f1 speed drift lap garage", "racer"], ["castle dragon knight kingdom medieval king queen throne sword quest*", "castle potion"],
  ["d20 dnd rpg tabletop initiative", "d20 castle potion"], ["dice die roll* yahtz* craps", "dice d20"], ["chess checkers draughts gambit checkmate", "chess"],
  ["card poker rummy uno blackjack solitaire hearts spades bridge tarot deck snap", "cards"], ["board boardgame* ludo monopoly settlers parchis meeple", "board dice chess"],
  ["movie film cinema watch* flick oscar* show tv series episode netfl* binge anime", "popcorn outdoor projector"], ["clip video edit* montage reel stream*", "clips projector"],
  ["pizza pizzeria", "pizza"], ["soup ramen noodle broth stew pho curry", "soup"], ["bake* baking cookie* biscuit", "cake recipe"], ["recipe cook* kitchen nonna grandma pasta tomato", "recipe"],
  ["food dinner lunch meal eat* supper restaurant takeaway takeout snack hungry menu brunch taco burger sushi", "soup pizza recipe"], ["birthday* bday cake anniversary party parties", "cake present"],
  ["coffee espresso latte tea cafe breakfast morning mug", "coffee"], ["drink beer wine bar cocktail whisky whiskey booze toast", "cocktail"], ["vinyl record album dj disco", "vinyl boombox"],
  ["karaoke sing* mic open-mic stage standup podcast", "mic"], ["music song playlist band tune beat radio mixtape jukebox concert gig spotif* jam choir", "vinyl boombox mic"],
  ["cat kitty kitten meow", "cat"], ["dog puppy pup walkies woof bark", "dog"], ["duck goose bath*", "duck"], ["garden* plant* flower* veg* seed bloom grow* tulip herb allotment", "garden"],
  ["robot* bot bots droid automat* machine", "robot"], ["tahoe lake kayak* canoe* row river", "lake"],
  ["calendar week* month* schedule* plan planner* date availab* rota shift agenda booking meetup", "week"], ["split* tab bill owe* iou receipt expense tax", "tab"],
  ["money budget* save savings bank rent cash cost pay* invoice wallet coin stonk* stock debt fund*", "piggy tab"], ["chore* clean* laundry wash* tidy dishes bin bins", "chores washing"],
  ["tier tiers vote votes ballot election", "ballot"], ["todo task list checklist packing errand habit*", "list"], ["grocer* shopping shop market pantry fridge basket", "shopping"],
  ["outfit clothes wardrobe wear sock", "washing"], ["map geo* where places explore* treasure", "map"], ["trip travel* road roadtrip holiday vacation itinerary journey", "van map"],
  ["flight fly* plane airport pilot", "plane paperplanes"], ["train tram metro commute rail* subway", "train"], ["van drive driving", "van"], ["bike* cycl* bicycle", "bike"],
  ["pet pets paw vet", "dog cat"], ["fish* koi aquarium pond", "koi"], ["whale", "whale"], ["fox wolf", "fox"], ["submarine dive* diving underwater octopus shark", "submarine"],
  ["moth bug bugs insect lamp firefly", "moths"], ["space rocket launch* nasa mars alien orbit* galaxy cosmo* astro*", "rocket planet"],
  ["star stars constellation telescope sky stargaz*", "telescope planet"], ["planet saturn world worlds universe", "planet"], ["moon", "telescope rocket sleep"],
  ["puzzle jigsaw sudoku maze connections", "jigsaw"], ["word* letter letters scrabble spell* crossword hangman anagram typing type alphabet boggle", "letters"],
  ["mail email postcard post invite newsletter", "letter"], ["photo* picture pic pics polaroid snapshot camera memor* gallery", "photos"],
  ["chat* message messenger talk* gossip confess* forum debate comment quote", "chat"], ["workout gym fitness lift* exercise pushup* squat* muscle steps training yoga", "gym"],
  ["book* read* library novel story stories literature poem* poetry comic study homework exam", "books"], ["weather rain* storm forecast umbrella", "rain"],
  ["snow* winter ski* christmas xmas advent sled*", "globe"], ["sea ocean sail* boat ship pirate* surf* harbour", "sail lighthouse"], ["beach island tropical summer palm sunny", "island"],
  ["lighthouse beacon", "lighthouse"], ["forest wood woods tree treehouse jungle nature", "treehouse mushrooms camp"], ["mushroom* fungi forage*", "mushrooms"],
  ["camp* hike hiking hikes trail tent bonfire mountain outdoors scout*", "camp lake"], ["desert cactus western cowboy", "desert"], ["balloon", "balloons"],
  ["fair funfair carnival circus rollercoaster", "ferris"], ["cave gem gems crystal* mine* geode diamond", "crystals"], ["waterfall", "waterfall"], ["zen bonsai calm meditat* breath*", "bonsai koi"],
  ["toy toys block blocks kid kids baby", "toys"], ["paper origami", "paperplanes"], ["city town urban skyline street skyscraper", "city"],
  ["house home flat flatmate* roommate* housemate* room rent* landlord", "cosy washing"], ["pixel* retro 8bit invader* gary emoji face", "pixels arcade"],
  ["arcade pinball pacman tetris asteroid* platformer", "arcade pixels"], ["trophy cup champion* tournament league winner* medal bracket* leaderboard* olymp*", "trophy"],
  ["football soccer goal* fifa penalt* fantasy", "football trophy"], ["basketball hoop* dunk nba", "hoop"], ["sport* tennis cricket baseball rugby ball match team", "football hoop trophy"],
  ["clock timer* countdown alarm stopwatch pomodoro minute* hour*", "clock"], ["draw* paint* sketch* art doodle* colour* color* canvas pictionary design*", "paint"],
  ["sleep* dream* bed bedtime nap insomnia pillow snooze", "sleep"], ["lantern* festival", "lanterns"], ["cabin cottage hut lodge", "cosy camp"], ["secret secrets", "clue"],
];
/** Words that say something, but not as much as what comes with them. */
const quiet: [string, string][] = [
  ["poll* decide* choose rank* rate* rating", "ballot"], ["pub", "cocktail"], ["score* points win wins best versus vs", "trophy"], ["game* play* arcade", "arcade dice board cards"], ["night* evening late midnight", "moths lanterns telescope camp"], ["day days today daily", "week coffee"], ["ai agent helper assistant", "robot"], ["note* log* tracker track* diary journal", "list books"], ["club crew friends group", "camp chat outdoor"], ["love heart valentine", "letter pixels"], ["tiny little small mini", "duck mushrooms globe"],
];
/** For every other name. */
const any = ["lighthouse", "balloons", "island", "koi", "arches", "paperplanes", "lanterns", "desert", "mushrooms", "train", "mill", "telescope", "treehouse", "whale", "globe", "sail", "lake", "moths", "planet", "van", "bike", "duck", "camp", "city", "cosy", "vinyl", "cat", "dog", "castle", "rocket", "coffee", "robot", "boombox", "garden", "submarine", "ferris", "fox", "crystals", "waterfall", "bridge", "bonsai", "toys", "potion", "pixels", "books", "jigsaw", "paint", "present"];

type Book = { whole: Map<string, number>; start: [string, number][]; to: string[][] };
const index = (l: [string, string][]): Book => { const b: Book = { whole: new Map(), start: [], to: l.map(([, to]) => to.split(" ")) }; l.forEach(([ws], i) => { for (const w of ws.split(" ")) { const s = w.replace("*", ""); if (!b.whole.has(s)) b.whole.set(s, i); if (w !== s) b.start.push([s, i]); } }); return b; };
const loud = index(words), soft = index(quiet);
/** What a name is about, as far as its words tell. */
function about(name: string): string[] | undefined {
  const said = name.replace(/([a-z])([A-Z0-9])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const ends = [/$^/, /s$/, /es$/, /ing$/, /ers?$/];
  const plain = (b: Book, w: string) => b.whole.get(ends.map((e) => w.replace(e, "")).find((x) => b.whole.has(x)) ?? "-") ?? b.start.find(([s]) => s.length > 2 && w.startsWith(s))?.[1];
  // Words run together, like "chessnight".
  const within = (b: Book, w: string) => [...b.whole].find(([s]) => s.length > 4 && w.length > s.length && (w.startsWith(s) || w.endsWith(s)))?.[1];
  for (const find of [plain, within]) for (const b of [loud, soft]) { const hits = said.map((w) => find(b, w)).filter((i) => i !== undefined); if (hits.length) return b.to[Math.min(...hits)]; }
}

/** A cover for something that didn't bring its own. `u` starts every id in it, so two on one page don't share light. */
function made(name: string, u: string) {
  let h = 0x811c9dc5;
  for (const ch of name.trim().toLowerCase()) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
  // Stirred, so names that are nearly the same don't look it.
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; h = (h ^ (h >>> 16)) >>> 0;
  let seed = (h % 2147483646) + 1;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  r(); r();
  const of = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const scene = scenes[of(about(name) ?? any)], k = kit(u, moods[of(scene.in)], r), over = !scene.still && r() < 0.5, body = scene.draw(k);
  // A little darker along the bottom, where a name may go.
  const foot = R(0, 380, 1200, 520, k.fade(k.m.deep, 0, 0.6));
  return `${k.defs()}${over ? `<g transform="translate(1200 0) scale(-1 1)">${body}</g>` : body}${foot}`;
}
export const art = (id: string, u: string) => made(id, u);
