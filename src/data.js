/* ===== CONTENT DATA (from research 01 §B, 05, 02, 03) ===== */
const BLOCKS = [
  {n:0, name:'PRIME', mins:4, shortMins:3, note:'Coffee whenever you like.'},
  {n:1, name:'WAKE-UP FLOW (FROM THE REEL)', mins:5, shortMins:5, note:'Fixed order. Barefoot on a mat or carpet.'},
  {n:2, name:'FEET & FLOOR', mins:5, note:'Barefoot on the mat. GOATA-inspired groundwork.'},
  {n:3, name:'BALANCE', mins:12, shortMins:5},
  {n:4, name:'CRAWL + MOBILITY', mins:8, shortMins:2},
  {n:5, name:'MIND', mins:5, shortMins:1},
  {n:6, name:'SHOWER', mins:6, shortMins:4}
];
const DRESS_MIN = 10;

/* v3.4: ONE routine every day, starting at settings.wake (45 min; short version 20 min via settings.shortRoutine).
   show: phase (1|2), sess ('upper'|'lower'); secs = guided timer.
   short: true = kept in the short version as is; {text,dur,secs,cues} = kept with these overrides; absent = full version only.
   untimed: outside the routine minutes (only:'present' = days with a locked PRESENTATION event). */
const MORNING = [
  // Block 0 — Prime
  {id:'b0_lights', b:0, short:true, text:'Lights on full — brightest room', dur:'30 s', secs:0,
    cues:['Every overhead light on','Go to the brightest room in the home'],
    why:'Bright light speeds the shift out of sleep mode while it is still dim outside.'},
  {id:'b0_weigh', b:0, short:true, weigh:true, text:'Bathroom, then weigh in', dur:'1 min', secs:0,
    cues:['Pee (and poop if you need to) first','Before ANY water, coffee or food','Same scale, same spot, hard floor (carpet misreads)','Same minimal clothing every day','Step on once, type the number. No re-weighs.'],
    why:'Waking, after the bathroom and before eating or drinking is the most repeatable moment of the day, so the number reflects tissue, not breakfast or water. The app turns these numbers into a trend that sets your calories and reads your training.'},
  {id:'b0_water', b:0, short:true, text:'Drink 400–500 mL of water (+ a pinch of salt, optional)', dur:'2 min', secs:120,
    cues:['Bottle filled the night before','Finish it before leaving the kitchen'],
    why:'Replaces water lost overnight; mild dehydration raises fatigue.'},
  // Block 1 — Wake-up flow (from the reel), fixed order
  {id:'b1_hops', b:1, short:true, text:'Pogo hops', dur:'1–2 min', secs:90, durBySession:{lower:'60 s'}, secsBySession:{lower:60},
    cues:['1–3 cm bounces on the balls of the feet','Soft knees; on a mat or carpet','Quiet option: heel drops, toes down','Stop if the Achilles or shins are sore'],
    cuesBySession:{lower:['LOWER DAY: 60 s only — save the legs for today\'s session']},
    why:'Low-amplitude hops wake up the ankle spring (Achilles + calf) and raise the heart rate gently.'},
  {id:'b1_golf', b:1, short:true, text:'20–30 golf swings', dur:'~1 min · 20–30 swings', secs:60,
    cues:['Arms loose','Pivot on the back foot','Let the hips turn','Build the range swing by swing'],
    why:'Rotational warm-up for hips and thoracic spine, straight from the reel.'},
  {id:'b1_squat', b:1, short:true, baseSquat:true, text:'Deep squat hold', dur:'30 s', secs:30,
    cues:['Feet about hip-width, toes out only as far as needed','Heels down (a book under the heels is OK at first)','Elbows push the knees out, breathe slowly'],
    why:'Natural resting posture that trains ankle dorsiflexion and hip depth.'},
  {id:'b1_seiza', b:1, short:true, text:'Seiza', dur:'1 min', secs:60,
    cues:['Sit back on your heels, tops of the feet flat','Spine tall','Cushion under the hips if it hurts'],
    why:'GOATA\'s "sit on the floor more" principle; stretches the front of the ankles and knees.'},
  {id:'b1_breath', b:1, short:true, text:'5 cyclic sighs', dur:'~1 min', secs:60,
    cues:['Inhale through the nose → short top-up inhale → long, slow exhale through the mouth','Exhale ~2× longer than the inhale'],
    why:'Closes the flow calm and alert; best-evidenced short breath practice.'},
  // Block 2 — Feet & floor
  {id:'b2_shortfoot', b:2, text:'Short-foot holds', dur:'2 min · 5 × 5 s/foot, standing', secs:120,
    cues:['Pull the ball of the foot toward the heel without curling the toes','Arch rises, toes stay long','Big toe stays down'],
    why:'Strengthens the small foot muscles that hold the arch ("inside ankle bone high").'},
  {id:'b2_toeyoga', b:2, text:'Toe yoga + toe spreads', dur:'1 min', secs:60,
    cues:['Big toe up while the others stay down, then reverse','Spread all toes wide for 5 s'],
    why:'Independent toe control and foot awareness.'},
  {id:'b2_floor', b:2, text:'Floor sitting: cross-legged → 90/90', dur:'2 min · ~1 min each', secs:120,
    cues:['Cross-legged: sit tall, knees relaxed toward the floor','90/90: both knees bent at 90°, chest over the front shin','Switch sides by rotating at the hips, without hands if you can'],
    why:'GOATA\'s "sit on the floor more" principle; mobilises knees and hip rotation.'},
// Block 3 — Phase 1
  {id:'b3_eo', b:3, phase:1, text:'Single-leg stand, eyes open + head turns', dur:'2 × 30 s/leg = 2 min', secs:120,
    cues:['Hips level (do not hang off one hip)','Slow head turns left/right while the body stays still','Arch up'],
    why:'Vestibular + ankle control.'},
  {id:'b3_ec', b:3, phase:1, short:true, baseEC:true, text:'Single-leg stand, eyes closed (next to a wall)', dur:'2 × 20–30 s/leg = 2 min', secs:120,
    cues:['Set the position first, then close the eyes','Fingertip touch to the wall allowed','Reset if you hop'],
    why:'Removes vision so the ankle and inner ear do the work; the biggest balance challenge without equipment.'},
  {id:'b3_clock', b:3, phase:1, short:{dur:'1 × 30 s/leg = 1 min', secs:60}, text:'Single-leg "clock reaches"', dur:'2 × 30 s/leg = 2 min', secs:120,
    cues:['Stand on one leg, tap the free foot to 12, 3 and 6 o\'clock','Standing knee tracks over the toes','Slow, no crash landings'],
    why:'Dynamic balance (effect size 0.92 in the meta-analysis).'},
  {id:'b3_slrdl', b:3, phase:1, short:{text:'Single-leg RDL, bodyweight — 1 × 5/leg', dur:'1 × 5/leg', secs:90}, text:'Single-leg RDL, bodyweight, slow', dur:'2 × 5/leg = 3 min', secs:180,
    textBySession:{lower:'Single-leg RDL, bodyweight — 1 × 5/leg, easy'}, durBySession:{lower:'1 × 5/leg · easy'}, secsBySession:{lower:90},
    cues:['Hips push back, back flat','Arch up, outside-edge pressure','3 s down, pause, stand'],
    cuesBySession:{lower:['LOWER DAY: 1 × 5/leg, slow but easy — do not tire the hamstrings before today\'s RDLs']},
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
  {id:'b3p2_ec', b:3, phase:2, short:true, baseEC:true, text:'Single-leg floor stand, eyes closed', dur:'2 × 20–30 s/leg = 2 min', secs:120,
    cues:['Set the position first, then close the eyes','Fingertip touch to the wall allowed'],
    why:'Keeps a no-gear vestibular challenge in the mix.'},
  {id:'b3p2_slrdl', b:3, phase:2, short:true, text:'Single-leg RDL, bodyweight — 1 × 5/leg', dur:'1 × 5/leg', secs:60,
    textBySession:{lower:'Single-leg RDL, bodyweight — 1 × 5/leg, easy'},
    cues:['Hips push back, back flat','3 s down, pause, stand'],
    why:'Posterior chain + balance; same Lower-day rule — keep it easy before RDLs.'},
  // Block 4 — bear crawl first, then the Upper/Lower mobility split by today's session
  {id:'b4_bearcrawl', b:4, text:'Bear crawl', dur:'2 min · 4 × 20 s fwd/back', secs:120,
    cues:['Knees 2–3 cm off the floor','Move opposite hand and foot together','Head neutral, slow and quiet'],
    why:'The developmental cross-body pattern GOATA is built on; works coordination and the core.'},
  // Block 4 — Upper-day variant (legs free today). Dead hang REMOVED (opted out) → wall slides.
  {id:'b4u_cars', b:4, sess:'upper', short:{secs:40, dur:'40 s · 2 slow circles/arm each way'}, text:'Shoulder CARs (controlled articular rotations)', dur:'1 min · 3 slow circles/arm each way', secs:60,
    cues:['Largest pain-free circle','Rib cage stays down','5 s per circle'],
    why:'Dynamic shoulder prep for today\'s pressing — wakes the joint without fatiguing it.'},
  {id:'b4u_books', b:4, sess:'upper', short:{secs:40, dur:'40 s · 3/side'}, text:'Thoracic open-books', dur:'1 min · 5/side', secs:60,
    cues:['Lie on your side, knees stacked at 90°','Top arm opens like a book, eyes follow the hand','Exhale as you rotate'],
    why:'T-spine rotation — keeps the upper back mobile for bench and rows.'},
  {id:'b4u_wall', b:4, sess:'upper', short:{secs:40, dur:'1 × 8'}, text:'Wall slides', dur:'2 × 8', secs:60,
    cues:['Back, head and forearms against the wall','Slide up slowly without losing contact; ribs down','Exhale at the top'],
    why:'Replaces the dead hang (opted out): scapular upward rotation and control, zero equipment.'},
  {id:'b4u_stretch', b:4, sess:'upper', text:'Static hamstring + hip-flexor stretch', dur:'3 min · 45–60 s/side each', secs:180,
    cues:['Hip flexor: tuck the pelvis under (glute squeezed)','Hamstring: hinge with a flat back, not a rounded one','Breathe out into the stretch','No long pec/lat holds before pressing (≤30 s)'],
    why:'Legs are not loaded today, so longer holds cost nothing; holds under 60 s are safe for upper muscles.',
    cap:{text:'Hamstring + hip-flexor stretch — short holds', dur:'2 min · ≤30 s/side each, then 5 slow leg swings', secs:120, cues:['≤30 s per hold, then dynamic reps — keep the muscles springy for the gym']}},
  // Block 4 — Lower-day variant (heavy RDL today)
  {id:'b4l_hips', b:4, sess:'lower', short:{secs:60, dur:'1 min · 3 circles/side, 8+8 swings/leg'}, text:'Hip CARs + leg swings', dur:'2 min · 5 circles/side, 10+10 swings/leg', secs:120,
    cues:['Hold onto the wall','Swings stay in a comfortable range, gradually bigger','Keep the trunk still'],
    why:'Dynamic hips/hamstrings only — no long static hamstring holds before heavy RDLs.'},
  {id:'b4l_ankle', b:4, sess:'lower', short:{secs:30, dur:'30 s · 5/side'}, text:'Ankle knee-to-wall rocks', dur:'1 min · 10/side', secs:60,
    cues:['Front foot about a hand\'s length from the wall','Knee tracks over the middle toes','Heel stays down'],
    why:'Ankle dorsiflexion for squat depth and balance.'},
  {id:'b4l_books', b:4, sess:'lower', short:{secs:30, dur:'30 s · 3/side'}, text:'T-spine open-books', dur:'1 min · 5/side', secs:60,
    cues:['Knees stacked and pinned','Eyes follow the top hand','Exhale as you rotate'],
    why:'Upper-back rotation; the upper body is free today.'},
  {id:'b4l_pec', b:4, sess:'lower', text:'Static pec doorway + lat stretch', dur:'2 min · 45–60 s/side', secs:120,
    cues:['Elbow at shoulder height in the doorway, step through','Lat: hands on a counter, sit hips back','Exhale and relax'],
    why:'The upper body is free today; no long static hamstring holds before heavy RDLs.',
    cap:{text:'Pec doorway + lat stretch — short holds', dur:'2 min · ≤30 s/side, then 8 slow arm circles', secs:120, cues:['≤30 s per hold, then dynamic reps — keep the muscles springy for the gym']}},
  // Block 5 — Mind
  {id:'b5_sigh', b:5, text:'Cyclic sighing', dur:'3 min · seated or in seiza', secs:180,
    cues:['Inhale through the nose → second short "top-up" inhale → long, slow exhale through the mouth','Exhale ~2× longer than the inhale','Eyes closed, shoulders down'],
    why:'The best-evidenced 5-min breath practice; it beat mindfulness on mood in a Stanford RCT.'},
  {id:'b5_journal', b:5, short:{text:'1-line journal: today\'s #1 task', dur:'1 min', secs:60, cues:['Line 1 only: today\'s #1 task']}, text:'3-line journal in iPhone Notes', dur:'2 min', secs:120,
    cues:['Line 1: today\'s #1 task','Line 2: if-then plan ("If my afternoon study block ends, then I walk straight to the gym")','Line 3: one thing I noticed in my body / am grateful for'],
    why:'Implementation intentions have a medium-to-large effect on actually following through.'},
  // untimed, outside the routine minutes: only on days with a locked PRESENTATION event
  {id:'b5_present', b:5, only:'present', untimed:true, text:'Before the presentation: 3 min cyclic sighing (wherever you are)', dur:'3 min · before it starts', secs:180,
    cues:['3 min, eyes closed, shoulders down','Double inhale through the nose, long exhale through the mouth','Then walk in.'],
    why:'Lowers arousal fast; cyclic sighing beat mindfulness on mood.'},
  // Block 6 — Shower
  {id:'b6_cold', b:6, cold:true, short:{dur:'4 min · last 30 s cold', secs:30}, text:'Shower, cold finish', dur:'6 min · last 30–60 s cold', secs:60,
    cues:['Normal shower, then the last 30–60 s cold','Slow nasal exhales; stay calm','Cold BEFORE lifting is fine — warm up as usual at the gym','Never within 4–6 h AFTER lifting'],
    why:'Cold exposure lowered stress for ~12 h in a meta-analysis; benefits are weak but the risk is low. Cold before lifting is fine; cold in the hours AFTER lifting can blunt hypertrophy, so the 6 h post-lift guard stays.'}
];

/* v3.3 routine (retired in v3.4): ids + filters only, so days logged BEFORE settings.routineV34From keep their old completion.
   only: 'trip' | 'notrip' (trip-home work days); offOnly: not on work days; short35: kept in the old 35-min version. */
const LEGACY_MORNING_V33 = [
  {id:'b0_up', b:0, only:'notrip', s:1}, {id:'b0_weigh', b:0, offOnly:true, s:1}, {id:'b0_water', b:0, s:1}, {id:'b0_caff', b:0, only:'notrip', s:1}, {id:'b0_layers', b:0, only:'notrip', s:1},
  {id:'b1_walk', b:1, only:'notrip', s:1}, {id:'b1_goata', b:1, only:'notrip', s:1}, {id:'b1_sl', b:1, only:'notrip', s:1}, {id:'b1t_trip', b:1, only:'trip', s:1}, {id:'b1t_sl', b:1, only:'trip', s:1},
  {id:'b2_shortfoot', b:2}, {id:'b2_toes', b:2}, {id:'b2_floor', b:2}, {id:'b2_squat', b:2}, {id:'b2_crawl', b:2},
  {id:'b3_eo', b:3, phase:1, s:1}, {id:'b3_ec', b:3, phase:1, s:1}, {id:'b3_clock', b:3, phase:1, s:1}, {id:'b3_slrdl', b:3, phase:1, s:1}, {id:'b3_toss', b:3, phase:1, s:1},
  {id:'b3p2_hold', b:3, phase:2, s:1}, {id:'b3p2_squat', b:3, phase:2, s:1}, {id:'b3p2_throw', b:3, phase:2, s:1}, {id:'b3p2_ec', b:3, phase:2, s:1}, {id:'b3p2_slrdl', b:3, phase:2, s:1},
  {id:'b4u_cars', b:4, sess:'upper'}, {id:'b4u_books', b:4, sess:'upper'}, {id:'b4u_wall', b:4, sess:'upper'}, {id:'b4u_stretch', b:4, sess:'upper'},
  {id:'b4l_hips', b:4, sess:'lower'}, {id:'b4l_ankle', b:4, sess:'lower'}, {id:'b4l_books', b:4, sess:'lower'}, {id:'b4l_pec', b:4, sess:'lower'},
  {id:'b5_sigh', b:5, s:1}, {id:'b5_journal', b:5, s:1}, {id:'b5_done', b:5, s:1}, {id:'b5_cold', b:5, s:1}
];

/* times: t = fixed clock time; rel = minutes relative to settings.bed (wdTime() in core.js). {bed} / {wake} / {read} in text/dur are filled from settings. */
const WINDDOWN = [
  {id:'wd_caff', t:'14:00', text:'Caffeine cutoff', cues:['Last coffee by 14:00, period','After 14:00: water / OJ + dark chocolate pre-gym','≤400 mg/day (~3 cups); big work mugs count double'], why:'400 mg even 6 h before bed cost >1 h of sleep — and subjects didn\'t notice.'},
  {id:'wd_train', rel:-120, text:'Hard training done (ideally 3 h before bed)', cues:['Training in the afternoon = fine','Late session? Make the last hour talk-pace'], why:'Only vigorous exercise <1 h before bed hurt sleep.'},
  {id:'wd_setup', rel:-120, text:'Set up tomorrow', dur:'5 min', cues:['Fill water bottle → fridge/door','Lay out clothes + pack library/gym bag'], why:'Removes morning decisions so the alarm goes straight into the routine.'},
  {id:'wd_dim', rel:-90, text:'Lights dim + warm', cues:['Overhead lights off, lamps only','iPhone Night Shift + Wind Down on'], why:'Ordinary room light delayed melatonin onset by ~1 h 45 min.'},
  {id:'wd_shower', rel:-90, text:'Warm shower (no cold finish)', dur:'5–10 min', cues:['Warm 40–43 °C, relaxing not scalding','No cold blast at night (cold = AM only)'], why:'Warm water ~90 min before bed → ~10 min faster sleep onset.'},
  {id:'wd_room', rel:-60, text:'Room cool', dur:'1 min', cues:['Thermostat ~18 °C (65 °F)','Light blanket; crack the window if stuffy'], why:'A cool room helps core temperature drop.'},
  {id:'wd_phone', rel:-45, text:'Phone across the room, then into bed', dur:'1 min', cues:['Charger on the far side of the room, alarm set','Sleep Focus on; no phone back in bed'], why:'Ends scrolling + forces you out of bed at wake time.'},
  {id:'wd_read', rel:-45, read:true, text:'Read in bed (45 min)', dur:'{read}–{bed}', cues:['Paper book or e-ink, dim warm lamp','Phone already across the room — no screens','Log the book + minutes below; pages optional'], why:'A fixed, low-arousal pre-sleep ritual; paper + dim light keeps melatonin on schedule.'},
  {id:'wd_out', rel:0, text:'Lights out {bed}', cues:['Same time every night','Wake {wake}, no snooze'], why:'Regularity drives the circadian clock.', bed:true}
];
const READ_MIN = 45, WIND_MIN = 120;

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
  {id:'sleep_recovery', name:'Sleep & Recovery', purpose:'Bedtime, reading, recovery'},
  {id:'app_dev', name:'App Dev (Claude Code)', purpose:'LEVEL UP app code + GitHub'}
];
