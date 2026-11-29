/* ===== CONTENT DATA (from research 01 §B, 05, 02, 03) ===== */
const BLOCKS = [
  {n:0, name:'WAKE & PRIME', mins:5, awMins:3},
  {n:1, name:'OUTDOOR LIGHT + GOATA GAIT', mins:22, shortMins:15, awMins:20, awShortMins:15,
    note:'Windchill ≥−20 °C: normal · −21 to −27: 10–15 min, skin covered, stands indoors · ≤−28: 10 min max or stay in',
    awNote:'Trip under 15 min → add a loop to reach 15–20 min · Windchill ≥−20 °C: normal · −21 to −27: 10–15 min, skin covered, stands indoors · ≤−28: 10 min max or stay in · Bike: winter tires, front + rear lights, reflective layer, brake early, watch snowbanks'},
  {n:2, name:'FEET & FLOOR', mins:10, note:'Barefoot on the mat. GOATA-inspired groundwork.'},
  {n:3, name:'BALANCE', mins:12},
  {n:4, name:'MOBILITY', mins:6},
  {n:5, name:'MIND & INTENT', mins:5}
];

/* show: phase (1|2), sess ('upper'|'lower'), only ('trip' = trip-home days only | 'notrip' = every other day) ; secs = guided timer; shortSecs used in 35-min version
   aw = overrides on every work day (routine after the shift). trip = overrides on trip-home days (tripHome(day): routine starts ≤30 min after the shift):
   Block 0 runs at work, Block 1 IS the trip home (textByMode walk|bike, from the day log), Blocks 2–5 at home. */
const MORNING = [
  // Block 0
  {id:'b0_up', b:0, only:'notrip', text:'Get up at the alarm; lights on full brightness', dur:'1 min', secs:60,
    cues:['Alarm across the room','Feet on the floor within 60 s','Every overhead light on'],
    why:'Bright light speeds the shift out of sleep mode while it is still dim outside.',
    aw:{text:'Home from the shift: lights on full, phone on DND', cues:['Shoes off, bottle refilled','Phone on DND until the end (music/timer app allowed)'], why:'A clean switch from work mode into training mode.'}},
  {id:'b0_weigh', b:0, offOnly:true, weigh:true, text:'Bathroom, then weigh in', dur:'1 min', secs:0,
    cues:['Pee (and poop if you need to) first','Before ANY water, coffee or food','Same scale, same spot, hard floor (carpet misreads)','Same minimal clothing every day','Step on once, type the number. No re-weighs.'],
    why:'Waking, after the bathroom and before eating or drinking is the most repeatable moment of the day, so the number reflects tissue, not breakfast or water. The app turns these numbers into a trend that sets your calories and reads your training.'},
  {id:'b0_water', b:0, text:'Drink 400–500 mL of water (+ a pinch of salt, optional)', dur:'2 min', secs:120,
    cues:['Bottle filled the night before','Finish it before leaving the kitchen'],
    why:'Replaces water lost overnight; mild dehydration raises fatigue.',
    trip:{text:'400–500 mL water + change clothes', dur:'2–3 min', secs:150, cues:['Bottle at your locker / bag, finish it before you leave','Work clothes off, outdoor layers on: toque, gloves, no sunglasses','Phone on DND until the end (music/timer app allowed)'], why:'A clean switch from work mode into training mode, and out the door ready for the light.'}},
  {id:'b0_caff', b:0, only:'notrip', text:'Caffeine decision: now, or after the walk (T+40)', dur:'0 min', secs:0,
    cues:['Your choice — the evidence for waiting is weak','Hard rule: no caffeine after ~14:00'],
    why:'Bed at 23:00 and caffeine half-life ~6 h: the afternoon cutoff matters far more than the morning delay.',
    aw:{text:'Caffeine check: last cup by 14:00', cues:['Already had lots at work? Skip it','Hard rule: no caffeine after ~14:00']}},
  {id:'b0_layers', b:0, only:'notrip', text:'Put on outdoor layers', dur:'2 min', secs:120,
    cues:['Toque, gloves, warm jacket','Minimalist / flat shoes if you own them','No sunglasses'],
    why:'Out the door fast — and nothing between your eyes and the morning light.'},
  // Block 1
  {id:'b1_walk', b:1, only:'notrip', text:'Nasal-breathing walk outside, face toward the brightest part of the sky', dur:'20 min', shortDur:'15 min', secs:900, shortSecs:600,
    cues:['Mouth closed, breathe through the nose (if you need your mouth, slow down)','Eyes up toward the horizon/sky, never at the sun','No sunglasses, no phone screen','20–25 min on overcast days; 10–15 min on clear days if short on time'],
    why:'Outdoor light, even overcast, is several times brighter than indoors and is the main signal that sets the body clock. Regular morning light is linked to earlier melatonin and better grades in students.',
    aw:{text:'Nasal-breathing outside walk — midday light', cues:['Mouth closed, breathe through the nose (if you need your mouth, slow down)','Eyes up toward the horizon/sky, never at the sun','No sunglasses, no phone screen','20–25 min on overcast days; 10–15 min on clear days if short on time'],
      sunsetCue:'Before sunset ~16:20 — walk first, while it is still light',
      why:'Midday outdoor light, even overcast, is several times brighter than the library or the office. Bright daytime light reinforces the body-clock signal from your morning walk and supports sleep at bedtime.'}},
  {id:'b1_goata', b:1, only:'notrip', text:'GOATA gait practice during the walk', dur:'5 of those 20 min', shortDur:'3 min', secs:300, shortSecs:180,
    cues:['Feet pointing straight ahead (not ducked out)','Feel pressure on the outside edges, lift the inside ankle bone ("arch up")','Arms swing forward and slightly across the body; head level, eyes steady'],
    why:'Practises the public GOATA principles at zero extra time cost (anecdotal evidence; harmless).'},
  {id:'b1_sl', b:1, only:'notrip', text:'Single-leg stand at a bench or post', dur:'2 min · 30 s/leg × 2', secs:120,
    cues:['Stand tall, standing knee soft','Grip the ground with your toes, keep the arch up','Eyes on one fixed point','Ice or below −20 °C windchill: walk 10–15 min, then balance indoors next to the brightest window, lights on'],
    why:'An outdoor balance rep; balance work has strong evidence for ankle-sprain prevention.'},
  // Block 1 — trip-home days: the trip home IS the outdoor-light block
  {id:'b1t_trip', b:1, only:'trip', text:'Trip home', dur:'15–20 min', secs:900,
    textByMode:{walk:'Walk home: nasal breathing, face the brightest sky (never the sun), 5 min GOATA gait', bike:'Bike home: eyes on the road, then a 5-min GOATA gait walk around the block at home'},
    cues:['No sunglasses, no phone screen','GOATA gait: feet straight ahead, arch up, arms swing slightly across the body','Trip under 15 min? Add a loop to reach 15–20 min outside','Before sunset ~16:20 the light is still worth it — go straight home'],
    why:'Daytime outdoor light, even overcast, is several times brighter than the office. Making the trip home the light block costs zero extra time and reinforces the body-clock signal for bedtime.'},
  {id:'b1t_sl', b:1, only:'trip', text:'Single-leg stands 2×30 s/leg at a post near home (dry, non-icy, hand near the post)', dur:'2 min', secs:120,
    cues:['Stand tall, standing knee soft','Arch up, eyes on one fixed point','Ice or below −20 °C windchill: do them indoors by a bright window'],
    why:'An outdoor balance rep; balance work has strong evidence for ankle-sprain prevention.'},
  // Block 2
  {id:'b2_shortfoot', b:2, text:'Short-foot holds', dur:'2 min · 5 × 5 s/foot, standing', secs:120,
    cues:['Pull the ball of the foot toward the heel without curling the toes','Arch rises, toes stay long','Big toe stays down'],
    why:'Strengthens the small foot muscles that hold the arch ("inside ankle bone high").'},
  {id:'b2_toes', b:2, text:'Toe yoga + toe spreads', dur:'1 min', secs:60,
    cues:['Big toe up while the others stay down, then reverse','Spread all toes wide for 5 s'],
    why:'Independent toe control and foot awareness.'},
  {id:'b2_floor', b:2, text:'Floor sitting cycle: seiza → cross-legged → 90/90', dur:'3 min · ~1 min each', secs:180,
    cues:['Seiza: sit back on your heels, tops of the feet flat, spine tall (cushion under the hips if it hurts)','90/90: both knees bent at 90°, chest over the front shin','Switch sides by rotating at the hips, without hands if you can'],
    why:'GOATA\'s "sit on the floor more" principle; mobilises ankles, knees and hip rotation.'},
  {id:'b2_squat', b:2, text:'Deep squat hold ("resting squat")', dur:'2 min total', secs:120,
    cues:['Feet about hip-width, toes out only as far as needed','Heels down (a book under the heels is OK at first)','Elbows push the knees out, breathe slowly'],
    why:'Natural resting posture that trains ankle dorsiflexion and hip depth.'},
  {id:'b2_crawl', b:2, text:'Hands-and-knees crawl / bear crawl', dur:'2 min · 4 × 20 s fwd/back', secs:120,
    cues:['Knees 2–3 cm off the floor','Move opposite hand and foot together','Head neutral, slow and quiet'],
    why:'The developmental cross-body pattern GOATA is built on; works coordination and the core.'},
  // Block 3 — Phase 1
  {id:'b3_eo', b:3, phase:1, text:'Single-leg stand, eyes open + head turns', dur:'2 × 30 s/leg = 2 min', secs:120,
    cues:['Hips level (do not hang off one hip)','Slow head turns left/right while the body stays still','Arch up'],
    why:'Vestibular + ankle control.'},
  {id:'b3_ec', b:3, phase:1, text:'Single-leg stand, eyes closed (next to a wall)', dur:'2 × 20–30 s/leg = 2 min', secs:120,
    cues:['Set the position first, then close the eyes','Fingertip touch to the wall allowed','Reset if you hop'],
    why:'Removes vision so the ankle and inner ear do the work; the biggest balance challenge without equipment.'},
  {id:'b3_clock', b:3, phase:1, text:'Single-leg "clock reaches"', dur:'2 × 30 s/leg = 2 min', secs:120,
    cues:['Stand on one leg, tap the free foot to 12, 3 and 6 o\'clock','Standing knee tracks over the toes','Slow, no crash landings'],
    why:'Dynamic balance (effect size 0.92 in the meta-analysis).'},
  {id:'b3_slrdl', b:3, phase:1, text:'Single-leg RDL, bodyweight, slow', dur:'2 × 5/leg = 3 min', secs:180,
    textBySession:{lower:'Single-leg RDL, bodyweight — 1 × 5/leg, easy'}, durBySession:{lower:'1 × 5/leg · easy'}, secsBySession:{lower:90},
    cues:['Hips push back, back flat','Arch up, outside-edge pressure','3 s down, pause, stand'],
    cuesBySession:{lower:['LOWER DAY: 1 × 5/leg, slow but easy — do not tire the hamstrings before tonight\'s RDLs']},
    why:'Balance plus posterior chain ("back chain dominant"); a rehearsal for heavy RDLs.'},
  {id:'b3_toss', b:3, phase:1, text:'Self-toss on one leg (rolled sock until the tennis balls arrive)', dur:'3 min · 30 s/leg, switch', secs:180,
    cues:['Toss from one hand to the other at eye height','Eyes track the object, body stays still','30 s per leg, then switch'],
    why:'Early dual-task / hand-eye work — the foundation for wall throws.'},
  // Block 3 — Phase 2
  {id:'b3p2_hold', b:3, phase:2, text:'Board, two feet, hold', dur:'2 × 30 s = 1.5 min', secs:90,
    cues:['Feet at shoulder width, centred on the board','Knees soft, hips square','Eyes on a fixed point; keep the edges off the floor'],
    why:'Wobble-board work improves static and dynamic balance and ankle position sense.'},
  {id:'b3p2_squat', b:3, phase:2, text:'Board, slow mini-squats', dur:'2 × 8 = 2 min', secs:120,
    cues:['3 s down, edges stay off the floor','Knees track over the toes','Stand tall at the top'],
    why:'Balance under movement, not just holds.'},
  {id:'b3p2_throw', b:3, phase:2, text:'Board + tennis-ball wall throws (the "reel" drill)', dur:'4 × 60 s = 6 min', secs:360,
    cues:['Start 2 m from a wall, underhand toss, catch with the same hand → alternate hands → overhand, faster, closer','Eyes on the ball, hips quiet','Lose the board? Step off, reset, keep going','Progression: 1 ball same hand → alternating → bounce off the floor first → 2 balls → single leg on the floor + throws'],
    why:'Dual-task balance + reaction trains both skills (RCT). The exact drill from the reels.'},
  {id:'b3p2_ec', b:3, phase:2, text:'Single-leg floor stand, eyes closed', dur:'2 × 20–30 s/leg = 2 min', secs:120,
    cues:['Set the position first, then close the eyes','Fingertip touch to the wall allowed'],
    why:'Keeps a no-gear vestibular challenge in the mix.'},
  {id:'b3p2_slrdl', b:3, phase:2, text:'Single-leg RDL, bodyweight — 1 × 5/leg', dur:'1 × 5/leg', secs:60,
    textBySession:{lower:'Single-leg RDL, bodyweight — 1 × 5/leg, easy'},
    cues:['Hips push back, back flat','3 s down, pause, stand'],
    why:'Posterior chain + balance; same Lower-day rule — keep it easy before RDLs.'},
  // Block 4 — Upper-day variant (legs free tonight). Dead hang REMOVED (opted out) → wall slides.
  {id:'b4u_cars', b:4, sess:'upper', text:'Shoulder CARs (controlled articular rotations)', dur:'1 min · 3 slow circles/arm each way', secs:60,
    cues:['Largest pain-free circle','Rib cage stays down','5 s per circle'],
    why:'Dynamic shoulder prep for tonight\'s pressing — wakes the joint without fatiguing it.'},
  {id:'b4u_books', b:4, sess:'upper', text:'Thoracic open-books', dur:'1 min · 5/side', secs:60,
    cues:['Lie on your side, knees stacked at 90°','Top arm opens like a book, eyes follow the hand','Exhale as you rotate'],
    why:'T-spine rotation — keeps the upper back mobile for bench and rows.'},
  {id:'b4u_wall', b:4, sess:'upper', text:'Wall slides', dur:'2 × 8', secs:60,
    cues:['Back, head and forearms against the wall','Slide up slowly without losing contact; ribs down','Exhale at the top'],
    why:'Replaces the dead hang (opted out): scapular upward rotation and control, zero equipment.'},
  {id:'b4u_stretch', b:4, sess:'upper', text:'Static hamstring + hip-flexor stretch', dur:'3 min · 45–60 s/side each', secs:180,
    cues:['Hip flexor: tuck the pelvis under (glute squeezed)','Hamstring: hinge with a flat back, not a rounded one','Breathe out into the stretch','No long pec/lat holds this morning (≤30 s)'],
    why:'Legs are not loaded tonight, so longer holds cost nothing; holds under 60 s are safe for upper muscles.',
    cap:{text:'Hamstring + hip-flexor stretch — short holds', dur:'2 min · ≤30 s/side each, then 5 slow leg swings', secs:120, cues:['≤30 s per hold, then dynamic reps — keep the muscles springy for the gym']}},
  // Block 4 — Lower-day variant (heavy RDL tonight)
  {id:'b4l_hips', b:4, sess:'lower', text:'Hip CARs + leg swings', dur:'2 min · 5 circles/side, 10+10 swings/leg', secs:120,
    cues:['Hold onto the wall','Swings stay in a comfortable range, gradually bigger','Keep the trunk still'],
    why:'Dynamic hips/hamstrings only — no long static hamstring holds before heavy RDLs.'},
  {id:'b4l_ankle', b:4, sess:'lower', text:'Ankle knee-to-wall rocks', dur:'1 min · 10/side', secs:60,
    cues:['Front foot about a hand\'s length from the wall','Knee tracks over the middle toes','Heel stays down'],
    why:'Ankle dorsiflexion for squat depth and balance.'},
  {id:'b4l_books', b:4, sess:'lower', text:'T-spine open-books', dur:'1 min · 5/side', secs:60,
    cues:['Knees stacked and pinned','Eyes follow the top hand','Exhale as you rotate'],
    why:'Upper-back rotation; the upper body is free tonight.'},
  {id:'b4l_pec', b:4, sess:'lower', text:'Static pec doorway + lat stretch', dur:'2 min · 45–60 s/side', secs:120,
    cues:['Elbow at shoulder height in the doorway, step through','Lat: hands on a counter, sit hips back','Exhale and relax'],
    why:'The upper body is free tonight; no long static hamstring holds before heavy RDLs.',
    cap:{text:'Pec doorway + lat stretch — short holds', dur:'2 min · ≤30 s/side, then 8 slow arm circles', secs:120, cues:['≤30 s per hold, then dynamic reps — keep the muscles springy for the gym']}},
  // Block 5
  {id:'b5_sigh', b:5, text:'Cyclic sighing', dur:'3 min · seated or in seiza', secs:180,
    cues:['Inhale through the nose → second short "top-up" inhale → long, slow exhale through the mouth','Exhale ~2× longer than the inhale','Eyes closed, shoulders down'],
    why:'The best-evidenced 5-min breath practice; it beat mindfulness on mood in a Stanford RCT.'},
  {id:'b5_journal', b:5, text:'3-line journal in iPhone Notes', dur:'2 min', secs:120,
    cues:['Line 1: today\'s #1 task','Line 2: if-then plan ("If my afternoon study block ends, then I walk straight to the gym")','Line 3: one thing I noticed in my body / am grateful for'],
    why:'Implementation intentions have a medium-to-large effect on actually following through.'},
  {id:'b5_done', b:5, text:'Done = T+60. Caffeine now if deferred. Phone off DND.', dur:'—', secs:0, cues:['Phone stays on DND until here (music/timer app allowed)'], why:'Close the loop. The day starts on your terms.',
    aw:{text:'Done = T+60. Phone off DND.', cues:['Phone stays on DND until here (music/timer app allowed)','Caffeine only if it is before 14:00'], why:'Close the loop. The rest of the day runs on your terms.'}},
  {id:'b5_cold', b:5, cold:true, text:'Cold shower finish', dur:'30–60 s', secs:60,
    cues:['Normal shower, then the last 30–60 s cold','Slow nasal exhales; stay calm','Cold BEFORE lifting is fine — warm up as usual at the gym','Never within 4–6 h AFTER lifting'],
    why:'Cold exposure lowered stress for ~12 h in a meta-analysis; benefits are weak but the risk is low. Kept far from lifting so it can\'t blunt hypertrophy.',
    trip:{cuesPre:['Skip if chilled or windchill was below −20']},
    aw:{why:'Cold exposure lowered stress for ~12 h in a meta-analysis; benefits are weak but the risk is low. Cold before lifting is fine; cold in the hours AFTER lifting can blunt hypertrophy, so the 6 h post-lift guard stays.'}}
];

const MICRO = [
  {id:'w_weigh', b:'W', weigh:true, text:'Bathroom, then weigh in', dur:'1 min', secs:0, cues:['Pee first, then the scale','Before any water or coffee','Same scale, hard floor, minimal clothing'], why:'Same moment as off days (waking, empty bladder, nothing eaten), so work-day numbers line up with the rest of the week.'},
  {id:'w_water', b:'W', text:'Drink 400 mL of water', dur:'1 min', secs:60, cues:['Bottle filled the night before'], why:'Replaces water lost overnight.'},
  {id:'w_lights', b:'W', text:'Lights on, full brightness', dur:'—', secs:0, cues:['Every overhead light on'], why:'Bright light speeds the shift out of sleep mode.'},
  {id:'w_walk', b:'W', text:'Walk outside to work — no sunglasses', dur:'commute', secs:0, cues:['Daylight from ~7:20','Eyes up toward the sky, never at the sun','Nose breathing'], why:'Even a grey winter morning outside beats indoor light several times over.'},
  {id:'w_sigh', b:'W', text:'3 rounds of cyclic sighing on arrival', dur:'1 min', secs:60, cues:['Double inhale through the nose, long exhale through the mouth'], why:'Best-evidenced short breath practice for mood.'},
  {id:'w_present', b:'W', present:true, text:'Cyclic sighing before presenting', dur:'3 min', secs:180, cues:['3 min, eyes closed, shoulders down','Then walk in.'], why:'Lowers arousal fast; cyclic sighing beat mindfulness on mood.'}
];

const WINDDOWN = [
  {id:'wd_caff', t:'14:00', text:'Caffeine cutoff', cues:['Last coffee by 14:00, period','After 14:00: water / OJ + dark chocolate pre-gym','≤400 mg/day (~3 cups); big work mugs count double'], why:'400 mg even 6 h before bed cost >1 h of sleep — and subjects didn\'t notice.'},
  {id:'wd_train', t:'21:00', text:'Hard training done (ideally by 20:00)', cues:['Training ~17:30 = fine','Late session? Make the last hour talk-pace'], why:'Only vigorous exercise <1 h before bed hurt sleep.'},
  {id:'wd_setup', t:'21:00', text:'Set up tomorrow', dur:'5 min', cues:['Fill water bottle → fridge/door','Lay out clothes + pack library/gym bag'], why:'Removes morning decisions so 07:15 goes straight into the routine.'},
  {id:'wd_dim', t:'21:30', text:'Lights dim + warm', cues:['Overhead lights off, lamps only','iPhone Night Shift + Wind Down on'], why:'Ordinary room light delayed melatonin onset by ~1 h 45 min.'},
  {id:'wd_shower', t:'21:30', text:'Warm shower (no cold finish)', dur:'5–10 min', cues:['Warm 40–43 °C, relaxing not scalding','No cold blast at night (cold = AM only)'], why:'Warm water ~90 min before bed → ~10 min faster sleep onset.'},
  {id:'wd_room', t:'22:00', text:'Room cool', dur:'1 min', cues:['Thermostat ~18 °C (65 °F)','Light blanket; crack the window if stuffy'], why:'A cool room helps core temperature drop.'},
  {id:'wd_phone', t:'22:15', text:'Phone across the room, then into bed', dur:'1 min', cues:['Charger on the far side of the room, alarm set','Sleep Focus on; no phone back in bed'], why:'Ends scrolling + forces you out of bed at wake time.'},
  {id:'wd_read', t:'22:15', read:true, text:'Read in bed (45 min)', dur:'22:15–23:00', cues:['Paper book or e-ink, dim warm lamp','Phone already across the room — no screens','Log the book + minutes below; pages optional'], why:'A fixed, low-arousal pre-sleep ritual; paper + dim light keeps melatonin on schedule.'},
  {id:'wd_out', t:'23:00', text:'Lights out 23:00', cues:['Same time every night','Wake 07:15, no snooze'], why:'Regularity drives the circadian clock.', bed:true}
];

const FLEX = [
  {id:'fx1', text:'Legs-up-the-wall breathing', dur:'60 s', secs:60, cues:['Long exhale through the mouth (cyclic sigh)','Let the low back sink']},
  {id:'fx2', text:'Supine strap hamstring (gentle, post-RDL)', dur:'90 s/side', secs:180, cues:['Knee slightly soft, toes to face','4/10 only — you just did heavy RDLs']},
  {id:'fx3', text:'Supine figure-4 (glute/piriformis)', dur:'90 s/side', secs:180, cues:['Pull the shin toward the chest','Push the knee away gently']},
  {id:'fx4', text:'Half-kneeling hip flexor (cushion under knee)', dur:'90 s/side', secs:180, cues:['Squeeze the back glute, tuck the pelvis','Reach the same-side arm overhead']},
  {id:'fx5', text:'Frog (adductors)', dur:'90 s', secs:90, cues:['Knees wide, ankles in line with knees','Rock back slowly, then hold']},
  {id:'fx6', text:'Wall calf stretch, straight knee', dur:'60 s/side', secs:120, cues:['Heel down, toes forward','Hips toward the wall']},
  {id:'fx7', text:'Deep squat hold (hold a door frame/table)', dur:'60 s', secs:60, cues:['Heels down, chest tall','Elbows push the knees out']},
  {id:'fx8', text:'Side-lying open book (T-spine)', dur:'60 s/side', secs:120, cues:['Knees stacked and pinned','Eyes follow the top hand']},
  {id:'fx9', text:'Doorway pec stretch (elbow at shoulder height)', dur:'60 s/side', secs:120, cues:['Step through, ribs down','Mild only — Upper day tomorrow']},
  {id:'fx10', text:'Child\'s pose side reach (lats)', dur:'60 s/side', secs:120, cues:['Walk the hands to one side','Breathe into the stretched ribs']},
  {id:'fx11', text:'Seated upper-trap/neck stretch', dur:'60 s/side', secs:120, cues:['Sit on the hand on the stretched side','Ear to shoulder, no shrug']},
  {id:'fx12', text:'Supine twist → finish', dur:'60 s/side', secs:120, cues:['Both shoulders stay on the mat','Exhale and let the knee sink']}
];
const FLEX_WHY = 'Weekly static holds add ROM (meta-analysis, 77 studies); low intensity works as well as high. 4–6/10, slow exhales. Hamstrings gentle post-RDL; pec/lat mild before Monday Upper.';

const STUDY_MENU = [
  {k:'A', t:'Daylight walk', d:'10 min outdoors, nasal breathing, eyes on horizon/trees. Best before 15:30.'},
  {k:'B', t:'Balance micro-break', d:'3–5 min: single-leg 30 s/side ×2 (fixed point → head turns), toe yoga, 10 slow heel raises.'},
  {k:'C', t:'Mobility snack', d:'3–5 min: deep squat 45 s, hip-flexor 30 s/side, wall slides ×8, T-spine ×5/side, chin tucks ×8.'},
  {k:'D', t:'Stairs + water', d:'5 min: 2–3 easy flights, refill bottle. Nothing sweaty.'}
];
const STUDY_RULES = ['Test yourself, don\'t reread — write errors → flashcards','Phone in the bag, Focus "Study" on','Stand up at every break; one break in every 2 h is a walk','Caffeine ≤400 mg/day, nothing after 14:00'];

const GEAR = [
  {id:'g_board', text:'Round wobble board', when:'Now — unlocks Phase 2', cost:'~$40–73', cues:['~40 cm, 12–16° tilt (adjustable best)','Non-slip top, rated ≥250 lb, wood or rigid plastic'], why:'360° ankle/foot proprioception — the core of the balance goal.',
    links:[['VEVOR 360° adjustable (~$40, Best Buy CA)','https://www.bestbuy.ca/en-ca/category/balance-boards-disks/34708'],['EMRN Circular Wobble Board 0–16° ($72.67)','https://emrn.ca/shop-all/circular-wobble-board-0-16o-005-1004979']]},
  {id:'g_balls', text:'Tennis balls (3-pack)', when:'Now', cost:'~$9', cues:['Pressurized, extra duty','Any brand fine'], why:'Predictable bounce for wall throws on the board.',
    links:[['Penn Championship 3-pack ($8.99, Scheels CA)','https://www.scheels.com/ca/p/07248901001']]},
  {id:'g_react', text:'Reaction ball (3")', when:'After steady tennis-ball catches', cost:'$5–14', cues:['Floor first, then board','6-sided rubber'], why:'Reaction/agility progression.',
    links:[['Fitness Avenue ($4.98)','https://www.fitnessavenue.ca/products/reaction-ball'],['SKLZ via Sports Excellence ($13.99)','https://sportsexcellence.com/products/reaction-ball-2021']]},
  {id:'g_strap', text:'Strap / towel', when:'Before the first deep-flex Sunday', cost:'$0–15', cues:['Belt or towel works','For the hamstring holds'], why:'Long holds without straining.'},
  {id:'g_light', text:'10k-lux light box (optional)', when:'Mid-Dec, only if energy dips', cost:'price unverified', cues:['10,000 lux at ~30 cm stated','UV-filtered, large face','30 min soon after waking, never near bedtime','Eye disease or bipolar disorder? Ask a doctor first. Stop if you feel wired/irritable'], why:'Northern-winter light deficit Dec–Jan. Does not replace the walk.',
    links:[['Carex Day-Light Classic Plus (Best Buy CA)','https://bestbuy.ca/en-ca/product/carex-day-light-classic-plus-bright-light-therapy-lamp-10-000-lux-sun-lamp-mood-light/14659222']]},
  {id:'g_shoes', text:'Zero-drop shoes (optional)', when:'Sale only — or never', cost:'~$190', cues:['Wide toe box, flexible thin sole','Ease in gradually'], why:'Foot strength. Barefoot at home is free.',
    links:[['Xero HFS II (Spry Active)','https://spryactive.ca/products/xero-shoes-hfs-ii-mens']]}
];

const INSPO = {
  tracks:[
    ['Something in the Way — Nirvana','The Batman (2022) · the big brooding "lone grind" sound','verified popular'],
    ['The Batman — main theme','Michael Giacchino · dark montages','verified'],
    ['Molossus','Zimmer & Howard · Batman Begins · driving, percussive','unverified per clip'],
    ['Rise / Why Do We Fall? / Imagine the Fire','Zimmer · The Dark Knight Rises · pit-climb chant','unverified per clip'],
    ['Why So Serious? / A Watchful Guardian / Like a Dog Chasing Cars','Zimmer · The Dark Knight · tension build','unverified'],
    ['"Dear Bruce" audio','Alfred letter monologue · spoken-word cut','seen in a title']
  ],
  terms:['bruce wayne training','batman working out edit','bruce wayne working out','dark knight workout','batman routine','balance board ball wall','balance board reaction drill','wobble board juggling','tennis ball wall drill','reaction ball drills','bosu ball juggling wall','monk mode routine','lock in schedule routine','discipline edit','sounds for batman edits','batman audios'],
  tags:['#batmanedit','#brucewayneedit','#thebatman','#darkknight','#discipline','#monkmode','#lockin','#reactiontraining','#balanceboard','#tennisballdrill','#handeyecoordination','#gymtok'],
  links:[
    ['@discipnation — Bruce Wayne pit-climb edit','https://www.tiktok.com/@discipnation/video/7377356003962129696'],
    ['@disciplinementality — Batman 2022 physique','https://www.tiktok.com/@disciplinementality/video/7261327568710782251?lang=en'],
    ['@disciplinementality — Batman physique (newer)','https://www.tiktok.com/@disciplinementality/video/7601549624351919391'],
    ['@disciplinementality — Arkham Batman physique','https://www.tiktok.com/@disciplinementality/video/7333735944933133611?lang=en'],
    ['@yami.3xe — "a man rises from the darkness"','https://www.tiktok.com/@yami.3xe/video/7225026811267435822'],
    ['@y10.778 — Dear Bruce audio cut','https://www.tiktok.com/@y10.778/video/7675527030619786528'],
    ['@tennis.legend — Alcaraz tennis-ball reaction drill','https://www.tiktok.com/@tennis.legend/video/7381961640578764064?lang=en'],
    ['@the_readystate — tennis-ball balance games','https://www.tiktok.com/@the_readystate/video/7529147811619802382'],
    ['@the_readystate — tennis ball trick, single-leg','https://www.tiktok.com/@the_readystate/video/7560682543477984525'],
    ['@d_r_performance — reaction drill','https://www.tiktok.com/@d_r_performance/video/7236914063140474158'],
    ['YT Short — 3 tennis balls vs wall on bosu (closest drill)','https://www.youtube.com/shorts/a0cG8w4ekHk'],
    ['YT Short — balance board ball rolls','https://www.youtube.com/shorts/op2H3ukox2I'],
    ['@ashtonhallofficial — the morning routine','https://www.tiktok.com/@ashtonhallofficial/video/7485504739707309342?lang=en'],
    ['@crusader.films — training with Tibetan monks','https://www.tiktok.com/@crusader.films/video/7421207672214637854']
  ],
  discover:[
    ['Batman Working Out Edit','https://www.tiktok.com/discover/batman-working-out-edit'],
    ['Bruce Wayne Working Out','https://www.tiktok.com/discover/bruce-wayne-working-out'],
    ['Batman Routine','https://www.tiktok.com/discover/batman-routine'],
    ['Dark Knight Workout','https://www.tiktok.com/discover/dark-knight-workout'],
    ['Sounds for Batman Edits','https://www.tiktok.com/discover/sounds-for-batman-edits'],
    ['Batman Audios','https://www.tiktok.com/discover/batman-audios'],
    ['#batmanedit','https://www.tiktok.com/tag/batmanedit'],
    ['#brucewayneedit','https://www.tiktok.com/tag/brucewayneedit'],
    ['Reaction Ball Drills','https://www.tiktok.com/discover/reaction-ball-drills'],
    ['Monk Mode Routine','https://www.tiktok.com/discover/monk-mode-routine?lang=en']
  ]
};

/* Optional Lower add-ons (03 §E1) — NOT in the default plan */
const OPTIONAL_ADDS = [
  {id:'hack_squat', name:'Hack Squat / Leg Press', day:'lower', order:2, sets:'1-2', repMin:6, repMax:10, restSec:180, warmupSets:2, loadJumpKg:5, cues:['Feet mid-platform, shoulder width','Full depth you own, knees track toes','Controlled 2–3 s descent'], muscle:'Quads, glutes, adductors', region:'Squat pattern — fills the Lower-day quad-compound gap', equipment:'machine', targetRIR:'0-1', kind:'compound', isPrimary:false, optional:true, alternatives:[]},
  {id:'bulgarian_split_squat', name:'Bulgarian Split Squat', day:'lower', order:2, sets:'1-2', repMin:6, repMax:10, restSec:120, warmupSets:1, loadJumpKg:2, cues:['Rear foot on bench, front foot far enough for a vertical shin at the bottom','Slight forward lean for glute bias','Deep stretch, drive through the whole front foot'], muscle:'Glutes, quads, adductors', region:'Glute + adductor stretch, unilateral', equipment:'dumbbell', targetRIR:'0-1', kind:'compound', isPrimary:false, optional:true, alternatives:[]},
  {id:'hip_adduction', name:'Hip Adduction Machine', day:'lower', order:5, sets:'1', repMin:8, repMax:12, restSec:90, warmupSets:0, loadJumpKg:5, cues:['Start from the widest comfortable stretch','Squeeze, slow return'], muscle:'Adductors', region:'Adductors — no direct work otherwise', equipment:'machine', targetRIR:'0', kind:'isolation', isPrimary:false, optional:true, alternatives:[]},
  {id:'smith_squat', name:'Smith Squat', day:'lower', order:2, sets:'1-2', repMin:6, repMax:10, restSec:180, warmupSets:2, loadJumpKg:2.5, cues:['Set the safeties just below your bottom position','Feet slightly forward, full depth you own','Knees track over toes, brace before each rep'], muscle:'Quads, glutes, adductors', region:'Squat pattern — Smith-guided quad compound after the RDL', equipment:'smith', targetRIR:'1', kind:'compound', isPrimary:false, optional:true, alternatives:[{id:'hack_squat', name:'Hack Squat', why:'same quad pattern, machine-guided'},{id:'bulgarian_split_squat', name:'Bulgarian Split Squat', why:'single-leg quad option, no machine needed'}]},
  {id:'seated_calf_raise', name:'Seated Calf Raise', day:'lower', order:5, sets:'1', repMin:8, repMax:12, restSec:90, warmupSets:0, loadJumpKg:5, cues:['Pause 1–2 s in the stretch','Full range, no bouncing'], muscle:'Calves (soleus)', region:'Bent-knee calf = soleus emphasis', equipment:'machine', targetRIR:'0', kind:'isolation', isPrimary:false, optional:true, alternatives:[]}
];

/* CHATS hub seed — placeholders, no URLs (each chat can register its own URL via hub/chats) */
const CHAT_SEED = [
  {id:'hq', name:'HQ', purpose:'This overview — plan, decisions, progress log'},
  {id:'morning_body', name:'Morning & Body', purpose:'Routine, GOATA, balance, mobility'},
  {id:'training', name:'Training', purpose:'Upper/Lower split, progression, swaps'},
  {id:'nutrition', name:'Nutrition', purpose:'Goals, ingredients, fasting → writes hub/nutrition'},
  {id:'study_mind', name:'Study & Mind', purpose:'Exam blocks, MIND games, focus'},
  {id:'sleep_recovery', name:'Sleep & Recovery', purpose:'Bed 23:00, reading, recovery'},
  {id:'app_dev', name:'App Dev (Claude Code)', purpose:'LEVEL UP app code + GitHub'}
];
