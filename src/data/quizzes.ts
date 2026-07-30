import type { Position, QuizQuestion } from "@/lib/types";

let qid = 0;
function q(
  question: string,
  answers: string[],
  correctIndex: number,
  explanation: string,
  difficulty: QuizQuestion["difficulty"],
  opts?: { position?: Position | "All"; topic?: string; xp?: number }
): QuizQuestion {
  qid += 1;
  const xpMap = { Easy: 10, Medium: 18, Hard: 28, Elite: 40 };
  return {
    id: `q-${qid}`,
    question,
    answers,
    correctIndex,
    explanation,
    difficulty,
    position: opts?.position ?? "All",
    topic: opts?.topic,
    xp: opts?.xp ?? xpMap[difficulty],
  };
}

const positionQuestions: QuizQuestion[] = [
  // Striker
  q("What should a striker prioritize in the final third?", ["Holding midfield shape", "Creating shooting angles and timing runs", "Taking long throw-ins", "Marking the opposing CB"], 1, "Strikers live on timing, space, and finishing opportunities.", "Easy", { position: "Striker" }),
  q("When should a striker make a blind-side run?", ["When the CB is watching the ball", "Only on goal kicks", "Never — stay central", "Only after scoring"], 0, "Blind-side runs exploit a defender looking at the ball.", "Medium", { position: "Striker" }),
  q("Best finish in a 1v1 vs an advancing keeper?", ["Blast at the crest", "Wait for the dive then roll far post", "Chip from 40 yards", "Pass backwards always"], 1, "Composure and waiting for the keeper beats power alone.", "Medium", { position: "Striker" }),
  q("Where should a striker start before a near-post cross?", ["On the penalty spot standing still", "Slightly deeper then attack near post", "On the corner flag", "In their own box"], 1, "Coming from deeper creates momentum and separation.", "Hard", { position: "Striker" }),
  q("Elite strikers drop deep to…", ["Avoid defending", "Link play and drag CBs out of position", "Argue with the ref", "Take throw-ins"], 1, "Dropping deep creates space for runners behind.", "Elite", { position: "Striker" }),

  // Winger
  q("When should a winger cross early?", ["When the box is empty", "When runners are arriving and fullback is isolated", "Only after 10 dribbles", "Never"], 1, "Early crosses catch defenses shifting.", "Easy", { position: "Winger" }),
  q("Why cut inside onto your strong foot?", ["To waste time", "To create a shooting or through-ball angle", "To confuse teammates", "To avoid crossing forever"], 1, "Cutting inside opens goal and combination options.", "Medium", { position: "Winger" }),
  q("Best response when overlapping fullback arrives?", ["Ignore them", "Hold width or underlap to create 2v1", "Foul the fullback", "Pass back to GK"], 1, "Use the overload — hold or combine.", "Medium", { position: "Winger" }),
  q("In transition, a winger should first…", ["Sprint into space behind the defensive line", "Argue offside", "Walk into midfield", "Take a water break"], 0, "Width and depth stretch a recovering defense.", "Hard", { position: "Winger" }),
  q("Elite wide play vs a low block often needs…", ["Only long shots", "Combinations, cut-backs, and third-man runs", "Constant long throws", "Standing still"], 1, "Low blocks require patience and patterns, not isolation alone.", "Elite", { position: "Winger" }),

  // CAM
  q("An attacking midfielder’s primary job is to…", ["Clear long balls", "Create chances between the lines", "Stay on the touchline", "Take every throw-in"], 1, "CAMs operate in pockets to unlock defenses.", "Easy", { position: "Attacking Midfielder" }),
  q("Best body shape when receiving between lines?", ["Back to goal always", "Half-turned to see forward options", "Facing own goal", "Kneeling"], 1, "Half-turn lets you play forward immediately.", "Medium", { position: "Attacking Midfielder" }),
  q("When is a through ball on?", ["When the runner is level and CB is flat-footed", "Only from kickoff", "Never vs a high line", "Only with weak foot"], 0, "Weight and timing beat a static line.", "Hard", { position: "Attacking Midfielder" }),
  q("Chance creation under a press requires…", ["Panic clearances only", "Quick combinations and third-man options", "Standing on the ball", "Diving for fouls"], 1, "Combinations beat man-oriented presses.", "Elite", { position: "Attacking Midfielder" }),
  q("A CAM should scan…", ["Never", "Before receiving, every time", "Only after scoring", "Only at halftime"], 1, "Scanning is non-negotiable in congested zones.", "Easy", { position: "Attacking Midfielder" }),

  // CM
  q("Central midfielders control the game by…", ["Only shooting", "Dictating tempo with pass selection", "Avoiding the ball", "Staying in the box"], 1, "Tempo and circulation are CM trademarks.", "Easy", { position: "Central Midfielder" }),
  q("When pressed, the safest first option is often…", ["A blind backheel", "A simple pass to a free teammate", "A 40-yard shot", "Dribbling into three players"], 1, "Keep possession first, progress second.", "Medium", { position: "Central Midfielder" }),
  q("Occupying half-spaces helps because…", ["It’s illegal", "You threaten multiple directions and stretch shape", "You hide from the ball", "You avoid fitness work"], 1, "Half-spaces create dilemmas for defenders.", "Hard", { position: "Central Midfielder" }),
  q("Decision making under fatigue should prioritize…", ["Highest risk always", "Percentage football and team shape", "Ignoring teammates", "Arguing"], 1, "Tired players protect structure first.", "Elite", { position: "Central Midfielder" }),
  q("A CM’s first look after winning the ball…", ["Backward only", "Forward options, then sideways/back", "Crowd", "Referee"], 1, "Progress when possible, secure when not.", "Medium", { position: "Central Midfielder" }),

  // CDM
  q("Where should a CDM stand when the ball is wide?", ["On the opposite touchline", "Centrally, screening the box and covering switches", "In the opponent’s box", "Next to the referee"], 1, "CDMs protect the central corridor.", "Easy", { position: "Defensive Midfielder" }),
  q("Shielding the ball means…", ["Fouling", "Using your body between opponent and ball", "Kicking it out always", "Diving"], 1, "Body position retains possession under pressure.", "Easy", { position: "Defensive Midfielder" }),
  q("Switching play is useful when…", ["The weak side is overloaded with space", "Your team is celebrating", "The ball is already there", "Never"], 0, "Switches exploit far-side space.", "Medium", { position: "Defensive Midfielder" }),
  q("Vs a counter, a CDM should…", ["Sprint forward alone", "Delay, foul smartly if needed, and reconnect the line", "Leave the pitch", "Stand still and watch"], 1, "Delay allows recovery runners.", "Hard", { position: "Defensive Midfielder" }),
  q("Elite CDMs scan primarily to…", ["Find cameras", "Anticipate pressing triggers and passing lanes", "Count fans", "Avoid the ball"], 1, "Anticipation defines elite screening.", "Elite", { position: "Defensive Midfielder" }),

  // CB
  q("How does a center back defend a counter attack?", ["Sprint randomly", "Drop, delay, force wide, and wait for cover", "Dive in immediately", "Leave for the GK alone"], 1, "Delay and angle are key on counters.", "Easy", { position: "Center Back" }),
  q("When should a CB step up to intercept?", ["When the pass lane is readable and cover exists", "Always, every pass", "Never", "Only on corners"], 0, "Step when you can win it cleanly with cover.", "Medium", { position: "Center Back" }),
  q("Aerial clearances should generally go…", ["Straight to the striker’s feet centrally", "High and wide away from danger", "To the opponent’s CAM", "Into your own net"], 1, "Height and width remove immediate threat.", "Medium", { position: "Center Back" }),
  q("Holding a defensive line requires…", ["Ignoring the offside trap", "Communication and coordinated steps", "Each CB doing their own thing", "Standing on the goal line always"], 1, "Lines break without communication.", "Hard", { position: "Center Back" }),
  q("Elite CBs build-up by…", ["Always clearing long", "Playing progressive passes under controlled risk", "Dribbling into midfield every time", "Avoiding passes"], 1, "Progressive, calculated distribution is modern CB play.", "Elite", { position: "Center Back" }),

  // Fullback / WB
  q("A fullback’s recovery run priority is…", ["Jogging", "Getting goalside of the attacker quickly", "Celebrating", "Taking a selfie"], 1, "Goalside recovery prevents easy chances.", "Easy", { position: "Fullback" }),
  q("When overlapping, the fullback should…", ["Arrive too early and stand still", "Time arrival as the winger commits the defender", "Ignore the winger", "Stay in their own half"], 1, "Timing creates the 2v1.", "Medium", { position: "Fullback" }),
  q("1v1 defending on the touchline: force the attacker…", ["Inside toward goal", "Down the line / outside", "Onto a free shot", "Into a dive"], 1, "Outside is usually safer than central.", "Medium", { position: "Fullback" }),
  q("Wing backs in possession should…", ["Never cross", "Provide width and late box entries", "Crowd the CDM", "Stand on the CB"], 1, "Width and late arrivals unlock low blocks.", "Hard", { position: "Wing Back" }),
  q("Elite overlapping fullbacks disguise…", ["Their socks", "Whether they’ll underlap, overlap, or recycle", "The score", "Substitutions"], 1, "Unpredictability beats set defending.", "Elite", { position: "Fullback" }),

  // GK
  q("A goalkeeper’s first priority on a cross is…", ["Stay on the line always", "Decide early: claim, punch, or hold position", "Argue with CB", "Dribble out"], 1, "Decisive decisions beat hesitation.", "Easy", { position: "Goalkeeper" }),
  q("In a 1v1, GKs should…", ["Rush blindly", "Advance controlled, stay big, delay the shot", "Lie down early", "Leave the box immediately"], 1, "Controlled advance narrows the angle.", "Medium", { position: "Goalkeeper" }),
  q("Foot distribution under press means…", ["Booting randomly", "Finding the free fullback or pivot with weight", "Always long", "Picking up with hands outside box"], 1, "Accurate first pass starts attacks.", "Hard", { position: "Goalkeeper" }),
  q("Positioning between posts follows…", ["The crowd noise", "The ball — adjust angle constantly", "One fixed spot", "The striker’s brand"], 1, "Angle play is fundamental.", "Easy", { position: "Goalkeeper" }),
  q("Elite GKs organize the line by…", ["Silence", "Constant communication on shape, marks, and triggers", "Only shouting after goals", "Ignoring CBs"], 1, "GKs are the last organizer.", "Elite", { position: "Goalkeeper" }),
];

const tacticalQuestions: QuizQuestion[] = [
  q("In a 4-3-3, the single pivot usually…", ["Plays as a second striker", "Screens the CBs and connects build-up", "Stays on the wing", "Takes all corners"], 1, "The pivot protects and progresses.", "Easy", { topic: "Formations" }),
  q("A 3-5-2 gains width primarily from…", ["Center backs", "Wing backs", "The referee", "Substitutes only"], 1, "Wing backs provide the width in a back three.", "Easy", { topic: "Formations" }),
  q("4-2-3-1 is strong because it…", ["Removes midfield entirely", "Balances a double pivot with a creative 10", "Has no wingers", "Cannot defend"], 1, "Structure + creativity is the appeal.", "Medium", { topic: "Formations" }),
  q("When is a player offside?", ["Level with the second-last opponent at the pass", "In their own half always", "Touching the ball second", "Standing still"], 0, "Offside is judged at the moment of the pass.", "Easy", { topic: "Offside" }),
  q("An attacker level with the second-last defender is…", ["Offside", "Onside", "Always fouled", "Sent off"], 1, "Level is onside under IFAB.", "Medium", { topic: "Offside" }),
  q("Offside trap works when…", ["The line steps up together as the pass is played", "One CB drops randomly", "GK rushes alone", "Forwards stop running"], 0, "Coordination is everything.", "Hard", { topic: "Offside" }),
  q("A high press aims to…", ["Waste time in your box", "Win the ball high and create chances quickly", "Let the opponent build freely", "Avoid fitness"], 1, "High recoveries create high-value chances.", "Easy", { topic: "Pressing" }),
  q("A pressing trigger example is…", ["A back pass to a pressured CB/GK", "A celebration", "A throw-in for the other team only", "Halftime"], 0, "Weak or backward passes often trigger presses.", "Medium", { topic: "Pressing" }),
  q("Counter-press (gegenpress) means…", ["Dropping into a low block immediately", "Pressing instantly after losing the ball", "Substituting everyone", "Playing for offside only"], 1, "Win it back within seconds of the loss.", "Medium", { topic: "Pressing" }),
  q("On a counter attack you want…", ["Slow lateral passes only", "Verticality, fewer touches, and runners beyond", "A meeting in midfield", "A back pass to GK always"], 1, "Speed and directness beat recovering shape.", "Easy", { topic: "Counter attack" }),
  q("The first action after winning the ball high…", ["Celebrate", "Look forward for a quick chance", "Pass to the crowd", "Take a knee"], 1, "Immediate forward threat maximizes the turnover.", "Medium", { topic: "Counter attack" }),
  q("Defensive shape in a mid block typically…", ["Leaves huge central gaps", "Stays compact vertically and horizontally", "Everyone presses alone", "All players in the six-yard box"], 1, "Compactness denies central progression.", "Easy", { topic: "Defensive shape" }),
  q("When the ball is on the right flank, the weak-side fullback…", ["Pushes up for a selfie", "Tucks in to stay connected", "Leaves the pitch", "Marks the referee"], 1, "Weak-side tuck keeps the back line intact.", "Hard", { topic: "Defensive shape" }),
  q("A passing lane is…", ["A running track", "The open path between passer and receiver", "The tunnel", "The VAR room"], 1, "Defenders block or jump into lanes.", "Easy", { topic: "Passing lanes" }),
  q("To open a passing lane you can…", ["Stand still behind a marker", "Move to create an angle away from the presser", "Ask the opponent politely", "Close your eyes"], 1, "Movement creates the lane.", "Medium", { topic: "Passing lanes" }),
  q("Creating space often means…", ["Standing on the ball", "Moving a defender then exploiting the gap left", "Avoiding teammates", "Fouling"], 1, "Manipulate markers to open zones.", "Easy", { topic: "Creating space" }),
  q("A decoy run is useful because…", ["It always scores", "It drags a defender and frees a teammate", "It wastes substitutions", "It’s illegal"], 1, "Decoys create free men.", "Medium", { topic: "Creating space" }),
  q("Build-up play from the back prioritizes…", ["Long punts only", "Progression with controlled risk and numerical superiority", "Dribbling into midfield every time alone", "Time-wasting from minute 1"], 1, "Modern build-up is patient but purposeful.", "Medium", { topic: "Build-up play" }),
  q("A third-man combination is…", ["Three keepers", "A passes to B, B sets C who is free", "Three yellow cards", "A set-piece only"], 1, "Third-man patterns beat man-marking.", "Hard", { topic: "Build-up play" }),
  q("Switching play helps against…", ["Empty stadiums", "Overloaded strong sides / compact blocks", "Your own GK", "Kickoff only"], 1, "Far-side switches stretch compact teams.", "Easy", { topic: "Switching play" }),
  q("Possession with a purpose means…", ["Keeping the ball forever without threat", "Using circulation to create openings and rest defense", "Never shooting", "Passing only backwards"], 1, "Possession should create or control.", "Medium", { topic: "Possession" }),
  q("Rest defense is…", ["Sleeping on the pitch", "Players positioned to prevent counters while attacking", "Only the GK", "Halftime naps"], 1, "Structure behind the ball while you attack.", "Hard", { topic: "Possession" }),
  q("Good decision making balances…", ["Ego and arguments", "Risk, reward, and game state", "Only shooting", "Only clearing"], 1, "Context decides the right action.", "Easy", { topic: "Decision making" }),
  q("When leading late, teams often…", ["Open up completely", "Manage tempo, foul smartly, and stay compact", "Sub off the GK", "Stop defending"], 1, "Game management protects leads.", "Medium", { topic: "Decision making" }),
  q("A near-post corner routine often aims to…", ["Waste the kick", "Flick-on or create chaos at the front post", "Find the opposite corner flag", "Pass to the referee"], 1, "Near-post flicks are classic.", "Easy", { topic: "Set pieces" }),
  q("Defending corners requires…", ["Everyone ball-watching", "Clear roles: zonal/mixed marks and first contact", "GK punching every ball blindly", "No communication"], 1, "Roles + first contact win set pieces.", "Medium", { topic: "Corner routines" }),
  q("A free kick over the wall is best when…", ["You’re 5 yards out with no angle", "Distance and angle allow dip over the wall to far post", "You’re facing your own goal", "Always — regardless of wall"], 1, "Geometry and technique decide the technique.", "Hard", { topic: "Free kicks" }),
  q("Quick throw-ins are useful to…", ["Waste time", "Exploit an unprepared defense", "Argue offside", "Change boots"], 1, "Tempo from restarts creates chances.", "Easy", { topic: "Throw-ins" }),
  q("Long throw specialists aim for…", ["The corner flag", "Flick zones and second balls near the box", "Their own GK always", "The dugout"], 1, "Target zones and second-ball wins.", "Medium", { topic: "Throw-ins" }),
  q("On penalties, keepers should…", ["Move before the whistle always", "Stay still until the strike, then react or commit with a read", "Leave the goal", "Turn around"], 1, "Timing and reading beat early dives.", "Medium", { topic: "Penalty decisions" }),
  q("Penalty takers succeed more when they…", ["Change mind mid-run every time", "Pick a spot early and commit with composure", "Always chip", "Always blast center without looking"], 1, "Commitment and composure beat indecision.", "Easy", { topic: "Penalty decisions" }),
  q("A flat back four vs wide overloads should…", ["Ignore the weak side", "Slide across as a unit", "All chase the ball", "Push the CB to striker"], 1, "Unit sliding maintains cover.", "Hard", { topic: "Defensive shape" }),
  q("Inverted fullbacks move inside to…", ["Avoid fitness", "Create midfield overloads and free a pivot", "Take penalties only", "Mark the crowd"], 1, "Inversion adds central numbers.", "Elite", { topic: "Formations" }),
  q("A false nine drops deep to…", ["Hide", "Draw CBs out and free runners beyond", "Become a GK", "Take throw-ins only"], 1, "The drop creates chaos in the line.", "Elite", { topic: "Creating space" }),
  q("Cover shadow in pressing means…", ["Standing in the shade", "Positioning so your body blocks a passing option while pressing another", "Turning off stadium lights", "A set-piece routine"], 1, "Body orientation denies options.", "Elite", { topic: "Pressing" }),
  q("Half-space occupation threatens…", ["Only throw-ins", "Shots, through balls, and switches simultaneously", "Nothing", "Only clearances"], 1, "That’s why half-spaces are prized.", "Hard", { topic: "Creating space" }),
  q("When playing out from the back vs a 1-2 press…", ["Panic long always", "Use the spare man / third man to break the first line", "Dribble into both pressers", "Pick up with hands outside the box"], 1, "Find the free man to break the press.", "Elite", { topic: "Build-up play" }),
  q("A diamond midfield (4-4-2 diamond) lacks natural…", ["Strikers", "Width — needs fullbacks to provide it", "Central players", "A GK"], 1, "Width must come from fullbacks.", "Hard", { topic: "Formations" }),
  q("Second balls after clearances should be…", ["Ignored", "Attacked by midfielders anticipating the drop", "Left for the opponent", "Caught by hand"], 1, "Second-ball wins sustain attacks/defense.", "Medium", { topic: "Set pieces" }),
  q("A low block invites…", ["High risk in your half", "Patience from the opponent and space behind their midfield", "Automatic wins", "No shots ever"], 1, "Low blocks concede territory for solidity.", "Medium", { topic: "Defensive shape" }),
  q("Transition defense starts…", ["After the opponent scores", "The instant possession is lost", "At full time", "Only on corners"], 1, "Immediate reaction prevents counters.", "Easy", { topic: "Counter attack" }),
];

const generalQuestions: QuizQuestion[] = [
  q("What does XP stand for in Soccer XP Academy?", ["Extra Practice", "Experience Points", "Xtreme Player", "Exit Protocol"], 1, "XP fuels your RPG progression.", "Easy"),
  q("Which attribute most helps a winger beat a fullback?", ["Leadership", "Pace / Acceleration & Dribbling", "Jumping only", "Long throwing"], 1, "Explosiveness and dribbling win 1v1s.", "Easy"),
  q("Stamina matters most for…", ["One sprint", "Sustaining actions across 90 minutes", "Penalties only", "Kickoff"], 1, "High stamina keeps intensity late.", "Easy"),
  q("Composure helps players…", ["Panic more", "Execute under pressure", "Ignore tactics", "Avoid training"], 1, "Composure keeps technique when it matters.", "Easy"),
  q("Vision primarily improves…", ["Heading power", "Ability to see and execute advanced passes", "Slide tackles", "Throw-ins"], 1, "Vision unlocks creative passing.", "Medium"),
  q("A clean sheet means…", ["Winning 5-4", "Not conceding any goals", "Scoring an own goal", "Drawing 3-3"], 1, "No goals conceded.", "Easy"),
  q("An assist is awarded for…", ["Any pass", "The final pass leading directly to a goal", "A tackle", "A save"], 1, "Last meaningful pass before the goal.", "Easy"),
  q("Man of the Match usually goes to…", ["The loudest fan", "The most impactful performer", "Only the GK", "The referee"], 1, "Impact defines MOTM.", "Easy"),
  q("Sliding tackles are riskiest when…", ["Timed and side-on", "Late or from behind", "Winning the ball cleanly", "On wet grass with good timing"], 1, "Late/from behind = fouls and cards.", "Medium"),
  q("Crossing accuracy improves when you…", ["Never look up", "Look up early and pick a target zone", "Always smash as hard as possible", "Close your eyes"], 1, "Vision before delivery.", "Medium"),
  q("Ball control is the foundation for…", ["Only defending", "Receiving, turning, and linking next actions", "Only goalkeeping", "Only set pieces"], 1, "Everything starts with the first touch.", "Easy"),
  q("Leadership on the pitch shows as…", ["Silence", "Communication, organization, and standards", "Arguing only", "Ignoring teammates"], 1, "Leaders organize and lift standards.", "Medium"),
  q("Positioning for a striker often means…", ["Standing on the CB’s toes always", "Finding soft spots between defenders", "Staying in your own half", "Marking the GK"], 1, "Space between defenders is gold.", "Medium"),
  q("Long shots are most valuable when…", ["The box is packed and a rebound/edge chance appears", "You have a clear 1v1", "You’re in your own box", "Always instead of passing"], 0, "Context makes long shots smart.", "Hard"),
  q("Curve on a shot or cross helps…", ["The ball travel slower always", "Bend around walls/defenders into dangerous zones", "Reduce accuracy always", "Stop the ball"], 1, "Curve manipulates defensive geometry.", "Medium"),
  q("Interceptions beat tackles when…", ["You can read and cut the lane without contact", "You are behind the play", "You dive in late", "You are off the pitch"], 0, "Reading > lunging.", "Hard"),
  q("Balance helps when…", ["Standing still only", "Riding challenges and changing direction", "Taking throw-ins", "Watching TV"], 1, "Balance keeps you on the ball.", "Easy"),
  q("Agility is crucial for…", ["Sleeping", "Quick changes of direction", "Only long kicking", "Only celebrating"], 1, "Directional change wins duels.", "Easy"),
  q("Shot power without accuracy…", ["Always scores", "Often wastes chances", "Guarantees MOTM", "Beats composure always"], 1, "Placement often > pure power.", "Medium"),
  q("Short passing under pressure should be…", ["Blind and hopeful", "Simple, weighted, and to the correct foot", "As hard as possible always", "Avoided forever"], 1, "Quality under pressure keeps possession.", "Medium"),
  q("A hat trick is…", ["2 goals", "3 goals by one player", "3 assists", "3 saves"], 1, "Three goals in one match.", "Easy"),
  q("Why train position-specific drills?", ["They don’t matter", "They target the skills your role demands most", "Only for GKs", "To avoid matches"], 1, "Role-specific work accelerates growth.", "Easy"),
  q("Daily challenges exist to…", ["Punish players", "Create consistent habits and XP loops", "Replace matches forever", "Remove achievements"], 1, "Habits drive progression.", "Easy"),
  q("In Soccer XP Academy, coins are used for…", ["Bribing refs", "Shop cosmetics and boosters", "Buying wins", "Changing physics"], 1, "Spend coins in the Academy Shop.", "Easy"),
  q("Overall rating is influenced by…", ["Only height", "Position-weighted attributes", "Only favorite club", "Only age"], 1, "OVR reflects role-relevant attributes.", "Medium"),
  q("Reduced motion accessibility helps…", ["Everyone must use max particles", "Players sensitive to animation intensity", "Disable the game", "Remove football"], 1, "Accessibility keeps the academy open to all.", "Easy"),
  q("A through ball differs from a short pass by…", ["Being weaker", "Playing into space behind a line for a runner", "Always being a cross", "Only being used by GKs"], 1, "Space + runner = through ball.", "Medium"),
  q("Defensive midfielders often sacrifice…", ["All passing ability", "Flashy stats for stability and progressive security", "Stamina", "Tackling"], 1, "CDM value is control and protection.", "Hard"),
  q("Why do teams switch the point of attack?", ["For style points only", "To move the defense and find freer space", "To confuse their own players only", "Because it’s required by law"], 1, "Movement of the block creates gaps.", "Medium"),
  q("First touch into space allows…", ["Slower play always", "Immediate next action under less pressure", "More fouls", "Worse vision"], 1, "Directional first touch = time.", "Medium"),
  q("When should you shield the ball?", ["When you can turn freely", "When a challenger is on your back and you need time", "In open space alone", "On goal line celebrations"], 1, "Shielding buys time under contact.", "Easy"),
  q("Calling for a pass works best when…", ["You are marked tightly with no angle", "You offer a clear, useful option", "You are offside and stationary", "You shout randomly"], 1, "Useful movement + call = connection.", "Medium"),
  q("Teammate runs stretch defenses by…", ["Standing still", "Occupying defenders and opening lanes", "Leaving the pitch", "Fouling"], 1, "Movement without the ball creates space.", "Easy"),
  q("Chip shots are effective when…", ["The keeper is rushing out", "The keeper is on their line and wall is set", "You are 60 yards out always", "Never"], 0, "Chips punish advancing keepers.", "Medium"),
  q("Low driven shots are useful because…", ["They always hit the crossbar", "They’re harder for keepers to get down to and travel fast", "They stop mid-air", "They’re illegal"], 1, "Low and hard is clinical.", "Hard"),
  q("Pressure (standing tackle pressure) aims to…", ["Dive in immediately", "Close space and force a bad touch/pass", "Ignore the ball", "Leave your zone always"], 1, "Controlled pressure creates turnovers.", "Medium"),
  q("Player switching on defense should…", ["Always switch to the furthest player", "Switch to the most relevant defender vs the ball carrier/threat", "Never switch", "Only switch GKs"], 1, "Relevance > distance.", "Hard"),
  q("GK rush (coming off the line) is best when…", ["A through ball is played and you can claim first", "The ball is in the opposite half", "Always on every pass", "Never"], 0, "Claim or smother when you can win it.", "Elite"),
  q("Match difficulty in training helps you…", ["Cheat XP", "Scale AI challenge to your growth", "Skip leveling", "Disable physics"], 1, "Difficulty should match your level.", "Easy"),
  q("Weather effects in matches can…", ["Change nothing", "Affect ball travel and visibility feel", "Delete your save", "Remove offside"], 1, "Atmosphere and physics flavor.", "Easy"),
];

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  ...positionQuestions,
  ...tacticalQuestions,
  ...generalQuestions,
];

export function getPositionQuizzes(position: Position): QuizQuestion[] {
  return QUIZ_QUESTIONS.filter(
    (q) => q.position === position || q.position === "All" || !q.position
  );
}

export function getTacticalQuizzes(): QuizQuestion[] {
  return QUIZ_QUESTIONS.filter((q) => !!q.topic);
}

export function pickRandomQuestions(
  pool: QuizQuestion[],
  count: number,
  difficulty?: QuizQuestion["difficulty"]
): QuizQuestion[] {
  const filtered = difficulty ? pool.filter((q) => q.difficulty === difficulty) : [...pool];
  const shuffled = filtered.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
