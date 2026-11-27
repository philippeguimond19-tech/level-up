#!/usr/bin/env python3
"""Generates research/08_mind_bank.json (MIND content bank + 40-day schedule) and validates it."""
import json, math, re, sys

import pathlib
OUT = str(pathlib.Path(__file__).resolve().parent.parent / "data" / "08_mind_bank.json")

# ---------------------------------------------------------------- RAT
# (cue1, cue2, cue3, answer, difficulty 1-3, [compounds shown after], extra accepted answers)
RAT_RAW = [
    ("cottage", "swiss", "cake", "cheese", 1, ["cottage cheese", "swiss cheese", "cheesecake"]),
    ("fox", "man", "peep", "hole", 1, ["foxhole", "manhole", "peephole"]),
    ("sleeping", "bean", "trash", "bag", 1, ["sleeping bag", "beanbag", "trash bag"]),
    ("dust", "cereal", "fish", "bowl", 1, ["dust bowl", "cereal bowl", "fishbowl"]),
    ("flake", "mobile", "cone", "snow", 1, ["snowflake", "snowmobile", "snow cone"]),
    ("river", "note", "account", "bank", 1, ["riverbank", "banknote", "bank account"]),
    ("light", "birthday", "stick", "candle", 1, ["candlelight", "birthday candle", "candlestick"]),
    ("fish", "mine", "rush", "gold", 1, ["goldfish", "gold mine", "gold rush"]),
    ("cream", "skate", "water", "ice", 1, ["ice cream", "ice skate", "ice water"]),
    ("worm", "shelf", "end", "book", 1, ["bookworm", "bookshelf", "bookend"]),
    ("dream", "break", "light", "day", 1, ["daydream", "daybreak", "daylight"]),
    ("foot", "basket", "snow", "ball", 1, ["football", "basketball", "snowball"]),
    ("news", "tissue", "wall", "paper", 1, ["newspaper", "tissue paper", "wallpaper"]),
    ("lunch", "mail", "match", "box", 1, ["lunchbox", "mailbox", "matchbox"]),
    ("skate", "snow", "chalk", "board", 1, ["skateboard", "snowboard", "chalkboard"]),
    ("dress", "dial", "flower", "sun", 1, ["sundress", "sundial", "sunflower"]),
    ("cheese", "cup", "pan", "cake", 1, ["cheesecake", "cupcake", "pancake"]),
    ("room", "blood", "salts", "bath", 1, ["bathroom", "bloodbath", "bath salts"]),
    ("bald", "screech", "emblem", "eagle", 2, ["bald eagle", "screech eagle (screeching eagle)", "eagle emblem"]),
    ("widow", "bite", "monkey", "spider", 2, ["widow spider", "spider bite", "spider monkey"]),
    ("bass", "complex", "sleep", "deep", 2, ["deep bass", "deep complex... (complex = deep idea)", "deep sleep"]),
    ("shooting", "rock", "dust", "star", 1, ["shooting star", "rock star", "stardust"]),
    ("pine", "crab", "sauce", "apple", 2, ["pineapple", "crab apple", "applesauce"]),
    ("sense", "courtesy", "place", "common", 2, ["common sense", "common courtesy", "commonplace"]),
    ("tooth", "potato", "heart", "sweet", 1, ["sweet tooth", "sweet potato", "sweetheart"]),
    ("aid", "rubber", "wagon", "band", 2, ["band-aid", "rubber band", "bandwagon"]),
    ("print", "berry", "bird", "blue", 1, ["blueprint", "blueberry", "bluebird"]),
    ("age", "mile", "sand", "stone", 2, ["stone age", "milestone", "sandstone"]),
    ("board", "magic", "death", "black", 2, ["blackboard", "black magic", "black death"]),
    ("cracker", "fly", "fighter", "fire", 1, ["firecracker", "firefly", "firefighter"]),
    ("safety", "cushion", "point", "pin", 2, ["safety pin", "pincushion", "pinpoint"]),
    ("dew", "comb", "bee", "honey", 1, ["honeydew", "honeycomb", "honeybee"]),
    ("cadet", "capsule", "ship", "space", 2, ["space cadet", "space capsule", "spaceship"]),
    ("high", "district", "house", "school", 2, ["high school", "school district", "schoolhouse"]),
    ("measure", "worm", "video", "tape", 2, ["tape measure", "tapeworm", "videotape"]),
    ("political", "surprise", "line", "party", 2, ["political party", "surprise party", "party line"]),
    ("stick", "maker", "point", "match", 2, ["matchstick", "matchmaker", "match point"]),
    ("show", "life", "row", "boat", 2, ["showboat", "lifeboat", "rowboat"]),
    ("duck", "fold", "dollar", "bill", 3, ["duckbill", "billfold", "dollar bill"]),
    ("office", "box", "card", "post", 1, ["post office", "postbox", "postcard"]),
    ("hound", "pressure", "shot", "blood", 2, ["bloodhound", "blood pressure", "bloodshot"]),
    ("house", "thumb", "pepper", "green", 2, ["greenhouse", "green thumb", "green pepper"]),
    ("salt", "deep", "foam", "sea", 2, ["sea salt", "deep sea", "sea foam"]),
    ("french", "car", "shoe", "horn", 2, ["french horn", "car horn", "shoehorn"]),
    ("wheel", "hand", "shopping", "cart", 2, ["cartwheel", "handcart", "shopping cart"]),
    ("ache", "hunter", "band", "head", 2, ["headache", "headhunter", "headband"]),
    ("tank", "hill", "secret", "top", 2, ["tank top", "hilltop", "top secret"]),
    ("type", "ghost", "screen", "writer", 2, ["typewriter", "ghostwriter", "screenwriter"]),
    ("rocking", "wheel", "high", "chair", 2, ["rocking chair", "wheelchair", "high chair"]),
    ("rock", "sea", "shaker", "salt", 2, ["rock salt", "sea salt", "salt shaker"]),
    ("sore", "shoulder", "sweat", "cold", 2, ["cold sore", "cold shoulder", "cold sweat"]),
    ("piano", "chain", "board", "key", 1, ["piano key", "key chain", "keyboard"]),
    ("motion", "poke", "down", "slow", 2, ["slow motion", "slowpoke", "slow down"]),
    ("pie", "luck", "belly", "pot", 3, ["potpie", "potluck", "potbelly"]),
    ("fur", "rack", "tail", "coat", 2, ["fur coat", "coat rack", "coattail"]),
    ("right", "cat", "carbon", "copy", 2, ["copyright", "copycat", "carbon copy"]),
    ("nuclear", "feud", "album", "family", 3, ["nuclear family", "family feud", "family album"]),
    ("dive", "light", "rocket", "sky", 2, ["skydive", "skylight", "skyrocket"]),
    ("mouse", "bear", "sand", "trap", 2, ["mousetrap", "bear trap", "sand trap"]),
    ("water", "tobacco", "stove", "pipe", 3, ["water pipe", "tobacco pipe", "stovepipe"]),
    ("preserve", "ranger", "tropical", "forest", 3, ["forest preserve", "forest ranger", "tropical forest"]),
    ("tail", "flood", "garden", "gate", 2, ["tailgate", "floodgate", "garden gate"]),
    ("lounge", "hour", "napkin", "cocktail", 3, ["cocktail lounge", "cocktail hour", "cocktail napkin"]),
    ("stop", "petty", "sneak", "thief", 3, ["stop thief!", "petty thief", "sneak thief"]),
    ("chamber", "mask", "natural", "gas", 3, ["gas chamber", "gas mask", "natural gas"]),
    ("coin", "quick", "spoon", "silver", 2, ["silver coin", "quicksilver", "silver spoon"]),
    ("horse", "human", "drag", "race", 2, ["horse race", "human race", "drag race"]),
    ("line", "fruit", "drunk", "punch", 3, ["punchline", "fruit punch", "punch-drunk"]),
    ("fountain", "baking", "pop", "soda", 2, ["soda fountain", "baking soda", "soda pop"]),
    ("boot", "summer", "ground", "camp", 2, ["boot camp", "summer camp", "campground"]),
    ("break", "bean", "cake", "coffee", 2, ["coffee break", "coffee bean", "coffee cake"]),
    ("car", "swimming", "cue", "pool", 2, ["carpool", "swimming pool", "pool cue"]),
    ("iron", "shovel", "engine", "steam", 3, ["steam iron", "steam shovel", "steam engine"]),
    ("home", "sea", "bed", "sick", 2, ["homesick", "seasick", "sickbed"]),
    ("arm", "rocking", "wheel", "chair", 2, ["armchair", "rocking chair", "wheelchair"]),
]
# fix weak links: replace two items whose third link is weak with cleaner ones
RAT_FIX = {
    ("bald", "screech", "emblem"): ("bald", "golden", "eye", "eagle", 2, ["bald eagle", "golden eagle", "eagle eye"]),
    ("bass", "complex", "sleep"): ("sea", "freeze", "end", "deep", 2, ["deep sea", "deep freeze", "deep end"]),
    ("arm", "rocking", "wheel"): ("market", "light", "jack", "black", 2, ["black market", "black light", "blackjack"]),
}

def rat_items():
    out = []
    seen_ans = {}
    for r in RAT_RAW:
        if r[:3] in RAT_FIX:
            r = RAT_FIX[r[:3]]
        c1, c2, c3, ans, d, comps = r
        out.append({
            "id": f"rat{len(out)+1:03d}",
            "cues": [c1.upper(), c2.upper(), c3.upper()],
            "answer": ans,
            "accept": [ans, ans + "s"],
            "difficulty": d,
            "links": comps,
        })
        seen_ans.setdefault(ans, []).append(out[-1]["id"])
    return out

# ---------------------------------------------------------------- CASE FILES
# (title, difficulty, prompt, hint1, hint2, solution)
CASES = [
 ("The Tenth Floor", 1,
  "A man lives on the 10th floor. Every morning he takes the elevator down to the lobby. Coming home, he rides only to the 7th floor and climbs the stairs the rest of the way, unless it is raining or other people are in the elevator. Why?",
  "The reason is about his body, not the building.",
  "What does an umbrella let you do that you otherwise can't?",
  "He is too short to reach the button for 10. He can reach 7. On rainy days he presses 10 with his umbrella, and when others ride with him he asks them to press it."),
 ("The Glass of Water", 1,
  "A man walks into a bar and asks for a glass of water. The bartender pulls a gun from under the counter and points it at him. The man says 'thank you' and walks out happy. What happened?",
  "The man had a minor physical problem when he walked in.",
  "Fright is a traditional cure for it.",
  "He had hiccups. The bartender saw that and cured them with a scare, so the man no longer needed the water."),
 ("The Bankrupt Driver", 2,
  "A man pushes his car up to a hotel and immediately tells the owner he is bankrupt. Why?",
  "No real car, hotel or money is involved.",
  "Think of a board game.",
  "He is playing Monopoly. His token (the car) landed on a property with a hotel he can't afford."),
 ("Shot, Drowned, Hanged", 2,
  "A woman shoots her husband, holds him under water for five minutes, then hangs him. An hour later they go out to dinner together. How?",
  "'Shoot' has more than one meaning.",
  "Think darkroom.",
  "She is a photographer. She took his picture, developed it in a bath of chemicals and hung the print to dry."),
 ("The Unopened Pack", 2,
  "A man lies dead in an open field. Next to him is an unopened package. There are no tracks and nobody else around. How did he die?",
  "He arrived from above.",
  "The package was supposed to open.",
  "He jumped from a plane and his parachute (the package) failed to open."),
 ("Romeo and Juliet", 2,
  "Romeo and Juliet are found dead on the floor of a room. There is broken glass and a puddle of water nearby. The window is open and the curtains are moving. Nobody else was in the room. What happened?",
  "Romeo and Juliet aren't people.",
  "The wind knocked something off a table.",
  "They are goldfish. The wind blew the curtain, which knocked their bowl to the floor. It broke and they suffocated."),
 ("The Puddle Under the Rope", 2,
  "A man is found hanged in a locked, empty room. His feet are a metre off the ground. There is no furniture, only a puddle of water under him. How did he reach the rope?",
  "Whatever he stood on is still in the room, in a different form.",
  "It was cold when he started.",
  "He stood on a block of ice, which melted and left the puddle."),
 ("The Surgeon", 1,
  "A father and son are in a car accident. The father dies and the son is rushed to hospital. The surgeon looks at him and says, 'I can't operate on this boy. He's my son.' How?",
  "The surgeon is telling the truth.",
  "Check the assumption you made about the surgeon.",
  "The surgeon is the boy's mother."),
 ("The Lawn Evidence", 1,
  "Two pieces of coal, a carrot and a scarf are lying on a lawn. Nobody put them there. Why are they there?",
  "Someone did put them there, but not on the grass.",
  "The weather changed.",
  "They were part of a snowman that melted."),
 ("Not Twins", 1,
  "Two boys were born to the same mother on the same day of the same year, but they aren't twins. How?",
  "The mother had more than two babies that day.",
  "Twins means exactly two.",
  "They are two of a set of triplets (or more)."),
 ("Arrived Friday, Left Friday", 1,
  "A cowboy rode into town on Friday, stayed three days, and left on Friday. How?",
  "'Friday' isn't a day here.",
  "What did he ride?",
  "His horse is named Friday."),
 ("The Portrait", 2,
  "A man looks at a portrait and says: 'Brothers and sisters I have none, but that man's father is my father's son.' Who is in the portrait?",
  "'My father's son', when he has no brothers, is him.",
  "So 'that man's father is me'.",
  "His son."),
 ("The Low Bridge", 2,
  "A truck is stuck under a low bridge. It is only a few centimetres too tall. Tow trucks can't pull it free without wrecking the bridge. A kid walking by solves it in two minutes. How?",
  "Don't change the bridge. Change the truck's height.",
  "What part of the truck can get lower without damage?",
  "Let some air out of the tires, which lowers the truck enough to drive out."),
 ("The Cabin", 2,
  "Two men are found dead in a cabin in the mountains. The cabin is damaged, but there was no fire and no attack. How did they die?",
  "It's not a log cabin.",
  "It was flying.",
  "The cabin is an aircraft cabin. Their plane crashed into the mountain."),
 ("Five Wins Each", 2,
  "Two men play five games of checkers. Each man wins the same number of games, and there are no draws. How?",
  "Who says they played each other?",
  "Each had a different opponent.",
  "They weren't playing each other."),
 ("The South-Facing House", 2,
  "A man builds a house with all four walls facing south. A bear walks past. What colour is the bear?",
  "Where on Earth does every direction point south?",
  "What bears live there?",
  "White. The house is at the North Pole, so the bear is a polar bear."),
 ("Eight Days Awake", 1,
  "A man went eight days without sleep and wasn't tired. How?",
  "The wording is the trick.",
  "When do people normally sleep?",
  "He slept at night."),
 ("The 50 BC Coin", 2,
  "A dealer offers you a bronze coin stamped '50 BC'. You call him a fraud immediately. Why?",
  "Look at the date.",
  "How would someone in 50 BC know what 'BC' means?",
  "'BC' means before Christ, a label applied centuries later. No one in 50 BC could stamp it."),
 ("The 30-Storey Leap", 1,
  "A man jumps out of a window of a 30-storey office tower and lands unhurt, with no net or parachute. How?",
  "Which window?",
  "Not every window in a tower is high up.",
  "He jumped from a ground-floor window."),
 ("The Border Crash", 1,
  "A plane crashes exactly on the border between Canada and the USA. Where do they bury the survivors?",
  "Read the question again.",
  "Survivors are alive.",
  "You don't bury survivors."),
 ("The Rooftop Egg", 1,
  "A rooster lays an egg on the peak of a barn roof. Which side does it roll down?",
  "Check the facts before the physics.",
  "Who lays eggs?",
  "Neither. Roosters don't lay eggs."),
 ("Black on Black", 2,
  "A man dressed all in black walks down an unlit country road. A car with no headlights on comes toward him and swerves in time. How did the driver see him?",
  "No light source was mentioned, but it wasn't needed.",
  "When was this?",
  "It was daytime."),
 ("Mother of Three", 1,
  "Mike's mother has three children. Two are called April and May. What is the third child's name?",
  "Don't continue the pattern.",
  "Re-read the first two words.",
  "Mike."),
 ("The Poisoned Punch", 3,
  "At a party, a guest drinks a glass of punch and leaves early. Later everyone else who drank the punch is poisoned. She is fine. Why?",
  "The poison wasn't in the punch at first.",
  "Something in the bowl changed over time.",
  "The poison was frozen in the ice cubes. She drank early, before the ice had melted and released it."),
 ("The Dry Dog", 2,
  "A man stands on one bank of a river and his dog on the other. He calls the dog, which crosses without a bridge or boat and without getting wet. How?",
  "No trick with the dog.",
  "Think about the season.",
  "The river was frozen."),
 ("The Butcher's Clerk", 1,
  "A butcher's clerk is 1.88 m tall and wears size-12 shoes. What does he weigh?",
  "Ignore the body stats.",
  "It's his job.",
  "Meat."),
 ("Three Fish", 2,
  "Two fathers and two sons go fishing. They catch three fish and each takes one home. Nobody shares. How?",
  "One person plays two roles.",
  "Three generations.",
  "They are a grandfather, a father and a son. The father is both a father and a son."),
 ("The Bearded Shaver", 1,
  "A man shaves many times a day but still has a full beard. How?",
  "He isn't shaving himself.",
  "Think of his job.",
  "He's a barber."),
 ("The Ladder Fall", 1,
  "A woman falls off a 6-metre ladder onto concrete and isn't hurt. How?",
  "How far did she actually fall?",
  "Which rung?",
  "She fell off the bottom rung."),
 ("The Dry Ring", 2,
  "Your ring falls into a full cup of coffee, but when you pull it out it is completely dry. How?",
  "Coffee doesn't have to be a liquid.",
  "Before you brew it...",
  "The cup was full of coffee beans or dry grounds."),
 ("The Rewound Tape", 3,
  "A detective finds a man dead at his desk with a gun in his hand and a tape recorder in front of him. He presses play: 'I can't go on.' Then a gunshot. The detective says it's murder. Why?",
  "Look at the state of the evidence.",
  "Who pressed rewind?",
  "The tape had been rewound to the start. A dead man can't rewind a tape, so someone else was there."),
 ("The Sunday Mail", 2,
  "A man is found dead on a Sunday morning. The housekeeper says she was out collecting the morning post. The gardener says he was planting bulbs. The detective arrests the housekeeper. Why?",
  "One alibi is impossible.",
  "What doesn't happen on Sundays?",
  "There is no mail delivery on Sunday, so her alibi is a lie."),
 ("Wrong Room", 2,
  "You're in a hotel room. There's a knock. A man opens the door, says 'Sorry, I thought this was my room,' and walks off. You call security. Why?",
  "What would you do at your own hotel room?",
  "Would you knock?",
  "Nobody knocks on their own room door. He was checking whether anyone was inside."),
 ("1, 12, 144", 3,
  "In a hardware store, one costs $1, twelve cost $2 and one hundred forty-four cost $3. What are you buying?",
  "The price depends on the number of characters.",
  "Think of what goes on a front door.",
  "House numbers: $1 per digit."),
 ("Three Switches", 3,
  "Three switches outside a closed room control one bulb inside. You may flip them as you like, but you may open the door only once. How do you find the right switch?",
  "A bulb gives off more than light.",
  "Use time.",
  "Turn switch 1 on for a few minutes, then off. Turn switch 2 on and go in. Lit = 2. Off but warm = 1. Off and cold = 3."),
 ("Two Fuses", 3,
  "You have two ropes. Each burns for exactly one hour, but unevenly. How do you measure exactly 45 minutes?",
  "A rope lit at both ends burns out in half the time.",
  "Start both ropes at the same time, but not the same way.",
  "Light rope A at both ends and rope B at one end. A burns out at 30 min. Then light B's other end, and it burns out 15 min later. That makes 45."),
 ("Fox, Hen, Grain", 2,
  "You must carry a fox, a hen and a sack of grain across a river. Your boat holds you and one item. Left alone, the fox eats the hen and the hen eats the grain. How?",
  "You're allowed to bring something back.",
  "The hen is the problem item.",
  "Take the hen over. Come back and take the fox, then bring the hen back. Take the grain over (the fox is with the grain, which is safe). Come back and take the hen."),
 ("The Ball in the Pipe", 2,
  "A ping-pong ball is at the bottom of a narrow, 30 cm steel pipe set in concrete. Your fingers don't fit. You have a water bottle, a pencil and a shoelace. How do you get it out?",
  "Don't reach for it. Make it rise.",
  "What floats?",
  "Pour water into the pipe. The ball floats up to the top."),
 ("The Candle on the Wall", 3,
  "Fix a candle to a cork wall so that it burns without dripping wax on the table. You have the candle, matches and a box of thumbtacks.",
  "One item is more than a container.",
  "Empty the box.",
  "Empty the tack box, pin it to the wall as a shelf and stand the candle in it. (This is Duncker's candle problem, about functional fixedness.)"),
 ("Two Strings", 3,
  "Two strings hang from a ceiling, too far apart to hold one and reach the other. You must tie them together. You have only a pair of pliers.",
  "Bring the string to you.",
  "Think pendulum.",
  "Tie the pliers to one string and swing it. Hold the other string and catch the swinging one. (Maier's two-string problem.)"),
 ("Two Guards", 3,
  "Two doors: one leads to freedom, one to a cell. One guard always lies and one always tells the truth, but you don't know which is which. You get one question to one guard.",
  "Make both guards give the same answer.",
  "Ask about the other guard.",
  "Ask either guard: 'Which door would the other guard say leads to freedom?' Then take the other door. Both guards point to the cell."),
 ("Overtake", 1,
  "In a race, you overtake the runner in second place. What position are you in now?",
  "You didn't pass the leader.",
  "You took their spot.",
  "Second, not first."),
 ("Lily Pads", 2,
  "A patch of lily pads doubles in size every day. It covers the whole lake on day 48. On what day did it cover half the lake?",
  "Work backward one day.",
  "Doubling, not adding.",
  "Day 47."),
 ("Bat and Ball", 2,
  "A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How much is the ball?",
  "10 cents is the intuitive answer. Check it.",
  "Ball = x, bat = x + 1.00, 2x + 1.00 = 1.10.",
  "5 cents. The bat is $1.05."),
 ("Widget Machines", 2,
  "If 5 machines take 5 minutes to make 5 widgets, how long would 100 machines take to make 100 widgets?",
  "What does one machine do in 5 minutes?",
  "Each machine makes one widget in 5 minutes.",
  "5 minutes."),
 ("Half a Match", 3,
  "A man is found dead in the desert, holding half a matchstick. There are no tracks around him. What happened?",
  "He wasn't alone when the trip began.",
  "Drawing lots. Something was losing altitude.",
  "He was in a hot-air balloon that was sinking. The passengers drew matches to decide who would jump to lighten it, and he drew the short (half) match."),
 ("Lights Out", 3,
  "A lighthouse keeper turns the lamp off one night to save power and goes to bed. The next morning he hears the news and is horrified. Why?",
  "His job is about what happens at sea.",
  "Without the light, ships can't see the rocks.",
  "A ship ran aground on the rocks in the dark."),
 ("Nine Dots", 3,
  "Picture nine dots in a 3×3 grid. Connect all nine with four straight lines, without lifting the pen or retracing.",
  "Nothing says the lines must stay inside the square.",
  "Start at a corner and extend past the grid.",
  "Number columns 1-3 left to right, rows 1-3 top to bottom. (1) From top-left, go straight down through the left column and one step past the grid. (2) From there, go diagonally up-right through bottom-middle and middle-right, out past the top-right corner. (3) Go straight left along the top row back to top-left. (4) Go diagonally down through the centre to bottom-right. The key is leaving the grid, the literal origin of 'think outside the box'."),
]

# ---------------------------------------------------------------- SEQUENCES
# (prompt, answer, [accepted], explanation, difficulty, kind, choices or None)
SEQ_RAW = [
 ("2, 4, 8, 16, ?", "32", [], "Each term doubles.", 1, "number", None),
 ("1, 1, 2, 3, 5, 8, ?", "13", [], "Fibonacci: each term is the sum of the previous two.", 1, "number", None),
 ("1, 4, 9, 16, 25, ?", "36", [], "Squares: 1², 2², 3²... 6² = 36.", 1, "number", None),
 ("3, 6, 11, 18, 27, ?", "38", [], "Differences +3, +5, +7, +9, then +11.", 1, "number", None),
 ("2, 3, 5, 7, 11, 13, ?", "17", [], "Prime numbers.", 1, "number", None),
 ("1, 8, 27, 64, ?", "125", [], "Cubes: 5³ = 125.", 1, "number", None),
 ("100, 50, 25, 12.5, ?", "6.25", ["6,25"], "Each term halves.", 1, "number", None),
 ("1, 3, 6, 10, 15, ?", "21", [], "Triangular numbers: add 2, 3, 4, 5, 6.", 1, "number", None),
 ("81, 27, 9, 3, ?", "1", [], "Divide by 3 each time.", 1, "number", None),
 ("10, 9, 7, 4, ?", "0", [], "Subtract 1, 2, 3, then 4.", 1, "number", None),
 ("A, C, E, G, ?", "I", [], "Every second letter.", 1, "letter", None),
 ("Z, X, V, T, ?", "R", [], "Backward, skipping one letter each time.", 1, "letter", None),
 ("B, E, H, K, ?", "N", [], "+3 letters each step.", 1, "letter", None),
 ("AB, DE, GH, ?", "JK", [], "Pairs of letters, skipping one letter between pairs.", 1, "letter", None),
 ("triangle, square, pentagon, ?", "hexagon", [], "Add one side each time: 3, 4, 5, 6.", 1, "shape", ["hexagon", "circle", "octagon", "square"]),
 ("2, 6, 12, 20, 30, ?", "42", [], "n × (n+1): 6 × 7 = 42. (Differences 4, 6, 8, 10, 12.)", 2, "number", None),
 ("1, 2, 6, 24, 120, ?", "720", [], "Factorials: multiply by 2, 3, 4, 5, then 6.", 2, "number", None),
 ("5, 10, 9, 18, 17, 34, ?", "33", [], "Alternate ×2 and −1.", 2, "number", None),
 ("2, 5, 10, 17, 26, ?", "37", [], "n² + 1: 6² + 1 = 37.", 2, "number", None),
 ("7, 10, 8, 11, 9, 12, ?", "10", [], "Alternate +3 and −2.", 2, "number", None),
 ("1, 4, 13, 40, ?", "121", [], "×3 then +1.", 2, "number", None),
 ("1, 3, 7, 15, 31, ?", "63", [], "2ⁿ − 1 (or ×2 + 1).", 2, "number", None),
 ("6, 11, 21, 36, 56, ?", "81", [], "Differences +5, +10, +15, +20, then +25.", 2, "number", None),
 ("1, 2, 4, 7, 11, 16, ?", "22", [], "Differences +1, +2, +3, +4, +5, then +6.", 2, "number", None),
 ("4, 6, 9, 13.5, ?", "20.25", ["20,25"], "Multiply by 1.5 each time.", 2, "number", None),
 ("0, 3, 8, 15, 24, ?", "35", [], "n² − 1: 36 − 1 = 35.", 2, "number", None),
 ("3, 4, 6, 10, 18, ?", "34", [], "Differences double: +1, +2, +4, +8, then +16.", 2, "number", None),
 ("1, 10, 11, 100, 101, ?", "110", [], "1, 2, 3, 4, 5, 6 written in binary.", 2, "number", None),
 ("31, 28, 31, 30, 31, ?", "30", [], "Days in each month: Jan, Feb, Mar, Apr, May, Jun.", 2, "number", None),
 ("A, B, D, G, K, ?", "P", [], "Gaps of +1, +2, +3, +4, then +5 letters (K is the 11th letter, P the 16th).", 2, "letter", None),
 ("J, F, M, A, M, J, J, ?", "A", [], "First letters of the months: August.", 2, "letter", None),
 ("M, T, W, T, F, S, ?", "S", [], "First letters of the days of the week: Sunday.", 2, "letter", None),
 ("A, Z, B, Y, C, ?", "X", [], "Two interleaved series: A B C forward, Z Y X backward.", 2, "letter", None),
 ("C, F, I, L, ?", "O", [], "+3 letters each step (3, 6, 9, 12, then 15).", 2, "letter", None),
 ("R, O, Y, G, B, I, ?", "V", [], "Rainbow colours: Red, Orange, Yellow, Green, Blue, Indigo, Violet.", 2, "letter", None),
 ("A1, C3, E5, ?", "G7", [], "Odd letters paired with their position in the alphabet.", 2, "letter", None),
 ("up, right, down, left, up, right, ?", "down", [], "The arrow turns 90° clockwise each step.", 1, "shape", ["down", "left", "up", "right"]),
 ("■□□  □■□  □□■  ?", "■□□", [], "The filled square moves one step right and wraps around.", 1, "shape", ["■□□", "□■□", "□□■", "■■□"]),
 ("● ○ ● ○○ ● ○○○ ● ?", "○○○○", [], "The run of empty circles between filled ones grows by one each time: 1, 2, 3, then 4.", 2, "shape", ["○○○○", "●", "○○○", "●●"]),
 ("1, 11, 21, 1211, 111221, ?", "312211", [], "Look-and-say: read the last term aloud. 111221 is 'three 1s, two 2s, one 1', which gives 312211.", 3, "number", None),
 ("0, 1, 1, 2, 4, 7, 13, ?", "24", [], "Tribonacci: each term is the sum of the previous three (4 + 7 + 13).", 3, "number", None),
 ("1, 5, 14, 30, 55, ?", "91", [], "Running sum of squares: 55 + 6² = 91.", 3, "number", None),
 ("2, 12, 36, 80, 150, ?", "252", [], "n³ + n²: 216 + 36 = 252.", 3, "number", None),
 ("1, 2, 2, 4, 8, 32, ?", "256", [], "Each term is the product of the previous two (8 × 32).", 3, "number", None),
 ("O, T, T, F, F, S, S, E, ?", "N", [], "First letters of One, Two, Three... Nine.", 3, "letter", None),
 ("M, V, E, M, J, S, U, ?", "N", [], "Planets in order from the Sun: Neptune.", 3, "letter", None),
 ("1A, 2B, 4D, 8H, ?", "16P", [], "Numbers double, and each letter is the one at that position in the alphabet (P = 16).", 3, "letter", None),
 ("8, 5, 4, 9, 1, 7, 6, ?", "3", [], "The digits sorted alphabetically by English name: eight, five, four, nine, one, seven, six, three, two, zero.", 3, "number", None),
 ("AZ, BY, CX, ?", "DW", [], "First letter goes forward, second goes backward.", 2, "letter", None),
 ("3, 3, 5, 4, 4, 3, 5, 5, 4, ?", "3", [], "Number of letters in one, two, three... nine, ten (TEN = 3).", 3, "number", None),
]

# ---------------------------------------------------------------- FERMI
# (question, ref value, unit, how to decompose, source note, difficulty)
FERMI = [
 ("How many seconds are in one year?", 31_536_000, "seconds", "365 days × 24 h × 3,600 s.", "Exact arithmetic (365-day year).", 1),
 ("How many days will you have lived on your 20th birthday?", 7_305, "days", "20 × 365 + about 5 leap days.", "Arithmetic: 7,304 or 7,305 depending on leap years. Approximate.", 1),
 ("How many times does a human heart beat in an 80-year life?", 2.9e9, "beats", "~70 bpm × 60 × 24 × 365 × 80.", "Calculation from ~70 bpm average. Approximate.", 2),
 ("How many hours will you sleep in an 80-year life?", 233_600, "hours", "8 h × 365 × 80.", "Calculation at 8 h/night. Approximate.", 1),
 ("What is the population of Canada?", 41e6, "people", "Big provinces: ON ~16M, QC ~9M, BC ~5.5M, AB ~5M, plus the rest.", "Statistics Canada estimate, ~41 million (2024–25). Approximate.", 1),
 ("What is the world population?", 8.2e9, "people", "China and India ~1.4B each, about 35% together.", "UN estimate, ~8.2 billion (2025). Approximate.", 1),
 ("What is the population of the United States?", 340e6, "people", "About 8–9× Canada.", "US Census Bureau estimate, ~340 million (2024–25). Approximate.", 1),
 ("What is the population of the City of Ottawa?", 1.0e6, "people", "Compare with Toronto (~2.8M) and Montréal (~1.8M).", "2021 Census: 1.017 million (city). Approximate, growing.", 2),
 ("How far is the Moon from Earth, on average?", 384_400, "km", "About 30 Earth diameters (Earth ≈ 12,700 km across).", "Standard astronomical value.", 2),
 ("How far is the Sun from Earth, on average?", 150e6, "km", "Light takes ~8.3 min: 300,000 km/s × 500 s.", "1 astronomical unit ≈ 149.6 million km.", 2),
 ("What is the circumference of Earth at the equator?", 40_075, "km", "The metre was originally defined so that pole-to-equator = 10,000 km.", "Standard value.", 1),
 ("How tall is Mount Everest?", 8_849, "m", "Jets cruise at ~10–11 km.", "2020 China–Nepal survey: 8,848.86 m.", 1),
 ("How many litres of water are in an Olympic swimming pool?", 2.5e6, "litres", "50 m × 25 m × 2 m deep. 1 m³ = 1,000 L.", "Nominal value for the minimum 2 m depth. Approximate.", 2),
 ("How many steps does an adult take to walk 1 km?", 1_300, "steps", "Stride ~0.75 m.", "Typical adult stride, 0.7–0.8 m. Approximate (range 1,200–1,450).", 1),
 ("How many words are in a typical 300-page novel?", 90_000, "words", "~300 words per page × 300 pages.", "Publishing rule of thumb, 250–350 words/page. Approximate.", 2),
 ("How many sheets of standard 80 g/m² A4 paper weigh 1 kg?", 200, "sheets", "An A4 sheet is 1/16 m², so 80/16 = 5 g per sheet.", "Exact from paper spec (A4 = 1/16 m²).", 3),
 ("How many grains of long-grain rice are in 1 kg?", 50_000, "grains", "A grain weighs ~0.02 g.", "Typical grain mass ~0.02–0.025 g. Approximate (40k–50k).", 3),
 ("How many litres of blood are in an adult's body?", 5, "litres", "About 7–8% of body mass.", "Standard physiology, ~4.5–5.5 L. Approximate.", 1),
 ("How many bones are in an adult human skeleton?", 206, "bones", "Hands and feet alone have over 100.", "Standard anatomy.", 1),
 ("How many hairs are on a typical human scalp?", 100_000, "hairs", "Scalp ~600 cm² × ~170 hairs/cm².", "Commonly cited ~100,000 (varies 80k–150k). Approximate.", 2),
 ("How many member states does the United Nations have?", 193, "countries", "Count by continent: Africa has ~54.", "UN official count.", 1),
 ("How old is the universe?", 13.8e9, "years", "Earth is ~4.5 billion years old, about 1/3 of that.", "Planck mission estimate, 13.8 ± 0.02 billion years. Approximate.", 2),
 ("What is the speed of sound in air at about 20 °C?", 343, "m/s", "Count seconds between lightning and thunder: ~3 s per km.", "Standard physics value.", 1),
 ("How long does sunlight take to reach Earth?", 499, "seconds", "150 million km ÷ 300,000 km/s.", "≈ 8 min 19 s.", 2),
 ("How long is Canada's coastline?", 243_000, "km", "Arctic archipelago islands add a lot of coast.", "Government of Canada / CIA Factbook: ~243,000 km, the world's longest. Approximate.", 3),
 ("How far is it by road from Ottawa to Toronto?", 450, "km", "~4.5 h at ~100 km/h.", "Typical Hwy 401/416 route, ~450 km. Approximate.", 1),
 ("How many McDonald's restaurants are there worldwide?", 43_000, "restaurants", "The US has ~13,500, roughly a third of the total.", "McDonald's annual reports: ~41,800 (2023) to ~43,500 (2024). Approximate.", 2),
 ("How many smartphones are shipped worldwide each year?", 1.2e9, "phones", "~8B people, ~4.5–5B smartphone users, replaced every ~3–4 years.", "IDC and Counterpoint: ~1.2 billion (2023–24). Approximate.", 2),
 ("How much does a typical mid-size car weigh?", 1_500, "kg", "About 20 adults.", "Typical sedan curb weight, 1,300–1,600 kg. Approximate.", 1),
 ("How many litres of air does an adult breathe in a day at rest?", 11_000, "litres", "~0.5 L per breath × ~15 breaths/min × 1,440 min.", "Commonly cited 7–11k L/day at rest. Approximate.", 3),
 ("How much is Canada's annual GDP, in Canadian dollars?", 3.0e12, "CAD", "~41M people × ~C$73k per person.", "Statistics Canada: nominal GDP ~C$3 trillion (2023–24). Approximate.", 3),
 ("How many students are enrolled at the University of Ottawa?", 49_000, "students", "Ottawa metro ~1.5M. Large Canadian universities run 30–70k.", "uOttawa reports ~49,000 students (recent years). Approximate.", 2),
 ("How fast does light travel?", 300_000, "km/s", "It goes around Earth ~7.5 times in a second.", "299,792 km/s (exact by definition of the metre).", 1),
 ("How many minutes will you spend brushing your teeth in a lifetime (twice a day, 2 min, 80 years)?", 116_800, "minutes", "4 min × 365 × 80.", "Exact arithmetic on the stated assumptions.", 1),
 ("How many piano keys are on a standard piano?", 88, "keys", "7 full octaves plus a few extra keys.", "Standard modern piano.", 1),
]

# ---------------------------------------------------------------- AUT
AUT = [
 ("brick", ["Doorstop for a dramatic entrance", "Paperweight for an outdoor study session", "Grind it into red pigment for paint", "Heat it and wrap it in a towel as a bed warmer", "Hollow out a hole as a secret stash"]),
 ("paperclip", ["SIM-card ejector", "Zipper pull replacement", "Tiny sculpture or chain-mail link", "Bookmark that clips to a single line", "Reset-button presser"]),
 ("newspaper", ["Fire starter log (rolled and soaked)", "Shoe dryer (stuffed inside wet boots)", "Papier-mâché mask", "Glass-cleaning cloth (no streaks)", "Seed-starting pots"]),
 ("shoe", ["Planter for herbs", "Phone amplifier (put the phone in the toe)", "Hammer for a nail", "Measuring unit for a room", "Wine-bottle cork pusher (tap the bottle in a shoe on a wall)"]),
 ("car tire", ["Swing", "Sled-pull training weight", "Raised garden bed", "Sledgehammer training target", "Ottoman with a cushion on top"]),
 ("spoon", ["Catapult arm", "Mirror for checking your teeth", "Cooling a bag under the eyes (cold spoon)", "Plant marker", "Garlic peeler (scrape)"]),
 ("bucket", ["Drum", "Stool", "Phone speaker amplifier", "Mini ice bath for hands and feet", "Rain gauge"]),
 ("umbrella", ["Reaching tool for things under the bed", "Photography light diffuser", "Tent frame", "Drying rack (opened, upside down)", "Pretend sword for drills"]),
 ("sock", ["Dust mitt", "Phone sleeve", "Draft stopper (filled with rice)", "Heat pack (rice, microwaved)", "Puppet for a presentation icebreaker"]),
 ("coffee mug", ["Pencil holder", "Mini herb pot", "Mould for a mug cake", "Wax mould for a candle", "Dice cup for board games"]),
 ("tennis ball", ["Back massage roller", "Chair-leg floor protector", "Door-knob bumper", "Dryer ball to fluff clothes", "Car-parking guide hanging from the garage ceiling"]),
 ("plastic bottle", ["Bird feeder", "Funnel (cut the top off)", "Drip irrigation for a plant", "Bottle-rocket body", "Rolling pin in a pinch"]),
 ("rubber band", ["Jar-opening grip", "Keep a cutting board from sliding", "Mark the liquid level in a paint can", "Hold a phone to a bike handlebar", "Stop a hanger from slipping clothes"]),
 ("old CD", ["Bird deterrent (reflective)", "Coaster", "Rainbow prism on a wall", "Sundial face", "Emergency signal mirror"]),
 ("belt", ["Yoga strap for hamstring stretches", "Luggage strap", "Tourniquet-style tie (non-medical)", "Cable organiser", "Pet leash in an emergency"]),
 ("pencil", ["Zipper lubricant (graphite)", "Hair stick", "Roll paint tubes with it to squeeze out the rest", "Plant stake", "Rubbing tool for copying textures"]),
 ("ladder", ["Bookshelf (leaned on a wall)", "Pot rack hung from the ceiling", "Towel rack", "Agility drill on the ground", "Trellis for climbing plants"]),
 ("expired credit card", ["Ice scraper", "Guitar pick", "Spreading putty or glue", "Pull out a splinter or a bee stinger", "Cable winder"]),
 ("towel", ["Resistance band for rows", "Sliders on a smooth floor (core work)", "Draft blocker", "Emergency sling", "Knee pad for floor work"]),
 ("shoelace", ["Measuring tool (mark lengths)", "Bracelet", "Hang a key around the neck", "Bow drill string for making fire", "Tie a tent fly or tarp"]),
 ("ice cube tray", ["Jewellery or screw organiser", "Paint palette", "Freeze herbs in olive oil", "Seed-starting tray", "Portion pesto or coffee cubes"]),
 ("mirror", ["Bounce sunlight into a dark room", "Signalling at a distance", "Check your posture during drills", "Periscope part", "Tray for candles"]),
 ("toothbrush", ["Grout cleaner", "Clean a keyboard", "Brush eyebrows", "Clean shoe soles", "Paint splatter effect"]),
 ("cardboard box", ["Standing-desk riser", "Cat house", "Solar cooker (lined with foil)", "Sledding board", "Prototype of a product idea"]),
 ("chair", ["Step platform for step-ups", "Dip station", "Easel", "Drying rack", "Balance aid for single-leg work"]),
 ("key", ["Box cutter for tape", "Pendulum (on a string)", "Fishing weight", "Scratch tool for marking metal", "Bottle opener"]),
 ("balloon", ["Mould for a papier-mâché bowl", "Static electricity demo", "Protective cover for a phone in rain", "Party ice pack (filled with water and frozen)", "Air-pressure sensor (watch it shrink in the cold)"]),
 ("deck of cards", ["Workout dice (suit = exercise, number = reps)", "Shim for a wobbly table", "Bookmarks", "Random decision maker", "Memory palace training"]),
 ("egg carton", ["Fire starters (with lint and wax)", "Paint palette", "Seed starter", "Sound damping on a wall", "Small-parts sorter"]),
 ("rope", ["Battle-rope conditioning", "Clothesline", "Lasso for a game", "Measuring distance outdoors", "Hammock (knotted)"]),
 ("frying pan", ["Gong or alarm", "Mirror (polished stainless)", "Panini press (weight on top)", "Weight for wrist curls", "Clean the bottom to see your reflection"]),
 ("hardcover book", ["Laptop riser", "Press flowers", "Hollow it out as a secret safe", "Door wedge", "Platform for calf raises"]),
 ("binder clip", ["Cable holder at the desk edge", "Phone stand", "Chip-bag clip", "Razor guard", "Keep toothpaste rolled up"]),
]

# ---------------------------------------------------------------- SCAMPER / CONSTRAINT
SCAMPER = [
 ("Campus coffee cart", "scamper", ["S", "C", "E"], "Use the lenses to redesign a coffee cart outside the business school.", ["Substitute cups with a deposit-mug scheme", "Combine coffee with a 10-minute flashcard quiz", "Eliminate the line: pre-order by text, pick up in 60 s"]),
 ("Library study-room booking", "scamper", ["M", "P", "R"], "Improve how students book group study rooms.", ["Magnify: 15-min micro-bookings during exams", "Put to other use: empty rooms become nap pods", "Reverse: rooms book you, matched by course schedule"]),
 ("Gym membership", "scamper", ["A", "E", "R"], "Rethink a student gym membership.", ["Adapt a ClassPass model to the campus gym", "Eliminate contracts: pay per visit, capped monthly", "Reverse: get paid (credits) for consistent attendance"]),
 ("Textbook", "scamper", ["S", "C", "P"], "Rethink the university textbook.", ["Substitute chapters with 5-min problem videos", "Combine with a peer marketplace for notes", "Put to other use: used books become exam cheat-sheet kits"]),
 ("Alarm clock", "scamper", ["C", "M", "E"], "Design an alarm clock for a disciplined student.", ["Combine with a sunrise lamp and a cold-water reminder", "Magnify the consequence: it donates $1 to a rival's charity if you snooze", "Eliminate the screen entirely"]),
 ("Food truck", "scamper", ["A", "P", "R"], "A food truck with low sales at lunch.", ["Adapt the airline 'dynamic pricing' model", "Put to other use: becomes a late-night study café", "Reverse: customers cook, the truck supplies the grill"]),
 ("Backpack", "scamper", ["S", "C", "M"], "Improve the student backpack.", ["Substitute zips with magnetic closures", "Combine with a portable desk surface", "Magnify the hip belt to carry weight for training walks"]),
 ("Exam season", "constraint", [], "You have $0 and 7 days. Create a product or service that helps 50 classmates during exams. List 6 ideas, then pick one and write a 1-line pitch.", ["Group mock-exam nights with past papers", "Accountability buddy matching via a group chat", "Summary-sheet swap market"]),
 ("Lemonade stand in Ottawa winter", "constraint", [], "Sell a cold-weather drink business in January in Ottawa. Six ideas: product, location, pricing, marketing.", ["Hot cider at the Rideau Canal skateway entrance", "Pay-what-you-want with a charity tie-in", "Hand-warmer + drink combo"]),
 ("No-ads launch", "constraint", [], "Launch a new energy bar with zero advertising budget. Six channels or tactics.", ["Sample at campus intramurals", "Partner with the gym front desk", "Recruit 10 student ambassadors paid in product"]),
 ("Half the price", "constraint", [], "A bike-share costs $4/ride. Cut the price in half without losing money. Six ideas.", ["Sponsor-branded bikes", "Off-peak pricing", "Subscription bundles with transit passes"]),
 ("One-button app", "constraint", [], "Design a productivity app with exactly ONE button. What does it do? Six versions.", ["Starts a 50-min deep-work block and silences everything", "Logs 'distracted' so you can see patterns", "Sends your study partner a check-in"]),
 ("Kill the meeting", "constraint", [], "A group project team meets 3 h a week and gets little done. Redesign the process with no meetings allowed.", ["Async 3-line daily updates", "Shared kanban with owners and deadlines", "One 'decision doc' per issue"]),
 ("Reverse brainstorm: lose customers", "reverse", [], "How could a café lose ALL its student customers in a month? List 6 ways, then flip each into an improvement.", ["Slow Wi-Fi → guaranteed fast Wi-Fi", "No outlets → outlet at every seat", "Rude staff → staff who learn names"]),
 ("Reverse brainstorm: fail the presentation", "reverse", [], "How could you guarantee your final presentation fails? List 6 ways, then flip each into a tactic.", ["Read slides word for word → speak to 3 keywords per slide", "No rehearsal → 2 timed run-throughs", "No hook → open with a striking number"]),
 ("Analogy transfer: Formula 1 pit stop", "analogy", [], "Formula 1 crews change four tires in ~2 seconds. Transfer 6 principles to a restaurant, hospital or study routine.", ["Pre-staged tools → mise en place", "One person, one job → role clarity", "Rehearse the routine → drills"]),
 ("Analogy transfer: Batman's utility belt", "analogy", [], "Batman carries exactly what each mission needs. Apply this idea to 6 business products or habits.", ["Modular product bundles", "Exam-day kit checklist", "Context-specific phone home screens"]),
 ("Subscription-ify", "scamper", ["A", "M", "R"], "Turn a one-time product (a haircut, a textbook or a running shoe) into a subscription.", ["Haircut pass: unlimited trims every 3 weeks", "Shoe miles plan: new pair every 600 km", "Textbook rental that upgrades to new editions"]),
 ("Waste to product", "scamper", ["P", "E", "C"], "A university cafeteria throws out 200 kg of food daily. Create value from it.", ["Discount 'rescue boxes' at closing via an app", "Compost sold to local gardeners", "Combine with a culinary-class ingredient supply"]),
 ("10× the customers", "constraint", [], "A campus tutoring service has 20 clients. Get to 200 by next semester with the same 3 tutors.", ["Group sessions of 10", "Recorded exam-prep packs", "Peer-tutor certification program"]),
 ("Remove the core feature", "scamper", ["E", "S", "R"], "A smartphone with no screen. What could it be, and who would buy it?", ["Voice-only focus phone for deep work", "Kids' safety tracker", "Running companion with audio coaching"]),
 ("Elevator wait complaint", "constraint", [], "Tenants complain the elevator is slow. Replacing it costs $500k. Six cheap fixes. (Classic: the problem may be perceived wait, not speed.)", ["Mirrors in the lobby so waiting feels shorter", "Display the arrival countdown", "Stagger tenant start times"]),
 ("Merge two industries", "scamper", ["C", "A", "M"], "Combine a gym and a library into one business. Six concepts.", ["Treadmill desks with audiobook streaming", "'Earn' study-room time with workouts", "Silent strength sessions between study blocks"]),
]

SCAMPER_LENSES = {
    "S": "Substitute: what can you swap (material, person, channel, price)?",
    "C": "Combine: what can you merge it with?",
    "A": "Adapt: what idea from another industry can you borrow?",
    "M": "Modify / Magnify / Minify: change size, frequency or intensity?",
    "P": "Put to other use: new users, new contexts?",
    "E": "Eliminate: what can you remove or simplify?",
    "R": "Reverse / Rearrange: flip the order, roles or model?",
}

# ---------------------------------------------------------------- SCHEDULE
CYCLE = [
    ["rat", "case", "aut"],
    ["seq", "fermi", "scamper"],
    ["rat", "seq", "aut"],
    ["case", "fermi", "scamper"],
    ["rat", "seq", "scamper"],
    ["case", "fermi", "aut"],
]
PER_APPEAR = {"rat": 3, "case": 2, "seq": 2, "fermi": 1, "aut": 1, "scamper": 1}
MINUTES = {"rat": 3, "case": 5, "seq": 3, "fermi": 3, "aut": 4, "scamper": 4}
DAYS = 40


def norm(s):
    return re.sub(r"[^a-z0-9.,■□●○]", "", s.lower())


def build():
    rat = rat_items()
    cases = [{"id": f"case{i+1:03d}", "title": t, "difficulty": d, "prompt": p, "hints": [h1, h2], "solution": s}
             for i, (t, d, p, h1, h2, s) in enumerate(CASES)]
    seqs = []
    for i, (p, a, acc, ex, d, kind, ch) in enumerate(SEQ_RAW):
        it = {"id": f"seq{i+1:03d}", "prompt": p, "answer": a, "accept": sorted(set([a] + acc)),
              "explanation": ex, "difficulty": d, "kind": kind}
        if ch:
            it["choices"] = ch
        seqs.append(it)
    fermi = [{"id": f"fermi{i+1:03d}", "question": q, "answer": v, "unit": u, "decompose_hint": h,
              "source": s, "approximate": ("Approximate" in s or "Commonly" in s), "difficulty": d}
             for i, (q, v, u, h, s, d) in enumerate(FERMI)]
    aut = [{"id": f"aut{i+1:03d}", "object": o, "rare_examples": ex} for i, (o, ex) in enumerate(AUT)]
    scamper = [{"id": f"scamper{i+1:03d}", "title": t, "mode": m, "lenses": l, "prompt": p, "example_ideas": ex}
               for i, (t, m, l, p, ex) in enumerate(SCAMPER)]

    pools = {"rat": rat, "case": cases, "seq": seqs, "fermi": fermi, "aut": aut, "scamper": scamper}
    # order pools easy -> hard (stable), for difficulty progression over the 40 days
    ordered = {}
    for k, v in pools.items():
        ordered[k] = sorted(v, key=lambda x: x.get("difficulty", 2)) if k not in ("aut", "scamper") else list(v)
    # light interleave so RAT/seq days aren't all-easy then all-hard: keep sort but that's the progression intent
    cursor = {k: 0 for k in pools}
    schedule = []
    for day in range(1, DAYS + 1):
        games = CYCLE[(day - 1) % len(CYCLE)]
        entry = {"day": day, "games": []}
        for g in games:
            n = PER_APPEAR[g]
            ids = [x["id"] for x in ordered[g][cursor[g]:cursor[g] + n]]
            if len(ids) < n:
                raise SystemExit(f"Not enough {g} content for day {day}")
            cursor[g] += n
            entry["games"].append({"game": g, "items": ids, "est_min": MINUTES[g]})
        entry["est_min"] = sum(x["est_min"] for x in entry["games"])
        schedule.append(entry)

    bank = {
        "version": 1,
        "generated": "2026-11-26",
        "notes": "MIND content bank for LEVEL UP. Offline, no AI. Schedule = 40 non-repeating days; day 41+ uses the 'after_day_40' rule.",
        "games": {
            "rat": {"name": "LINK", "subtitle": "Remote Associates: 3 words, 1 link", "per_session": 3, "sec_per_item": 45},
            "case": {"name": "CASE FILE", "subtitle": "Lateral-thinking case", "per_session": 2, "sec_per_item": 150},
            "seq": {"name": "PATTERN", "subtitle": "Extrapolate the sequence", "per_session": 2, "sec_per_item": 75},
            "fermi": {"name": "ESTIMATE", "subtitle": "Fermi estimation", "per_session": 1, "sec_per_item": 150},
            "aut": {"name": "ARSENAL", "subtitle": "Alternate Uses sprint", "per_session": 1, "sec_per_item": 120},
            "scamper": {"name": "BOARDROOM", "subtitle": "SCAMPER / constraint challenge", "per_session": 1, "sec_per_item": 240},
        },
        "scamper_lenses": SCAMPER_LENSES,
        "rotation_cycle": CYCLE,
        "schedule": schedule,
        "after_day_40": "Cycle continues. Each game draws first from its missed/low-score queue (items scored < 50, re-shown no sooner than 14 days later), then from the pool in seeded shuffle order, skipping items seen in the last 30 days.",
        "rat": rat, "case": cases, "seq": seqs, "fermi": fermi, "aut": aut, "scamper": scamper,
    }
    return bank, cursor


def validate(bank):
    errs = []
    counts = {k: len(bank[k]) for k in ("rat", "case", "seq", "fermi", "aut", "scamper")}
    mins = {"rat": 60, "case": 40, "seq": 40, "fermi": 30, "aut": 30, "scamper": 20}
    for k, m in mins.items():
        if counts[k] < m:
            errs.append(f"{k}: {counts[k]} < {m}")
    for k in counts:
        ids = [x["id"] for x in bank[k]]
        if len(ids) != len(set(ids)):
            errs.append(f"dup ids in {k}")
    # RAT: answer must appear in every link string, and no duplicate cue triples
    triples = set()
    for r in bank["rat"]:
        if not r["answer"]:
            errs.append(r["id"] + " no answer")
        t = tuple(sorted(r["cues"]))
        if t in triples:
            errs.append(r["id"] + " dup cues")
        triples.add(t)
        for cue, link in zip(r["cues"], r["links"]):
            l = link.lower().replace("-", "").replace(" ", "")
            if cue.lower() not in l or r["answer"].lower() not in l:
                errs.append(f"{r['id']} link '{link}' missing cue '{cue}' or answer '{r['answer']}'")
    for c in bank["case"]:
        if len(c["hints"]) != 2 or not c["solution"] or not c["prompt"]:
            errs.append(c["id"] + " incomplete")
    for s in bank["seq"]:
        if not s["answer"] or not s["explanation"]:
            errs.append(s["id"] + " incomplete")
        if "choices" in s and s["answer"] not in s["choices"]:
            errs.append(s["id"] + " answer not in choices")
    for f in bank["fermi"]:
        if not (isinstance(f["answer"], (int, float)) and f["answer"] > 0 and f["source"]):
            errs.append(f["id"] + " bad")
    for a in bank["aut"]:
        if len(a["rare_examples"]) != 5:
            errs.append(a["id"] + " needs 5 examples")
    for s in bank["scamper"]:
        if not s["prompt"] or len(s["example_ideas"]) < 3:
            errs.append(s["id"] + " incomplete")
        for l in s["lenses"]:
            if l not in SCAMPER_LENSES:
                errs.append(s["id"] + " bad lens")
    # schedule: no repeats, all ids exist
    allids = {x["id"] for k in counts for x in bank[k]}
    used = []
    for d in bank["schedule"]:
        for g in d["games"]:
            used += g["items"]
    if len(used) != len(set(used)):
        errs.append("schedule repeats items")
    if not set(used) <= allids:
        errs.append("schedule refers to unknown ids")
    # arithmetic self-checks on a few sequence items
    checks = {"0, 1, 1, 2, 4, 7, 13, ?": 24, "1, 5, 14, 30, 55, ?": 91, "2, 12, 36, 80, 150, ?": 252, "1, 2, 2, 4, 8, 32, ?": 256}
    for pr, val in checks.items():
        it = next(x for x in bank["seq"] if x["prompt"] == pr)
        if it["answer"] != str(val):
            errs.append(f"{pr} expected {val}")
    return counts, errs, len(used)


if __name__ == "__main__":
    bank, cursor = build()
    counts, errs, used = validate(bank)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, indent=1)
    json.load(open(OUT, encoding="utf-8"))  # parse check
    print("counts", counts)
    print("used in 40-day schedule", used, "cursor", cursor)
    print("day minutes", sorted({d["est_min"] for d in bank["schedule"]}))
    print("ERRORS" if errs else "OK", errs)
    sys.exit(1 if errs else 0)
