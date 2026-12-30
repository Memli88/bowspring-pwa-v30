// English text for everything in content.js and closeup.js. Pose ids must match POSES.
// {R} / {L} in a cue become "right" / "left", and are swapped on the mirrored (left-lead) step.
export const BACK = {
  normal: 'The natural curve of the back, with no extra emphasis',
  hero: 'A long, active spine: pelvis untucked, soft lumbar curve without compressing the vertebrae, ribs full and lifted',
  taco: 'Rounded back and tucked pelvis; a C shape, only done with control',
  halo: 'A circular bow of the ribs: side bend or twist around the axis of the spine',
};
export const TERMS = [
  ['Dig-Drag', 'Weight on the forefoot (toe pads and ball of the foot), heel light, toes slightly bent. Dig: press the forefoot down and forward. Drag: an isometric pull back and up, without sliding. This switches on the hamstrings and glutes.'],
  ['Seed Hand', 'Center of the palm slightly hollow, the bases of the thumb and little finger drawing softly toward each other; the index fingertip meets the thumb, and the middle, ring and little fingers curl progressively more. Soft, never clenched into a fist. Muscle details are in the Palm/Sole tab.'],
  ['Dome Hand', 'Back of the hand softly domed, heel of the hand engaged; weight even across the finger pads, knuckles and heel of the hand.'],
  ['Bright Hand', 'It appears next to Dome Hand in the video summary; no separate official definition was found. Here it is treated as an active Dome Hand.'],
  ['Globe Hands', 'Arms forward, then elbows bent until the fingertips meet; the outer elbows stay high.'],
  ['Ecstasy Arms', 'Elbows parallel and pointing forward (like a headstand base), at least as high as the wrists.'],
  ['Collar Blades', 'Collarbones and shoulder blades wide and lifted together, not rounded forward and down.'],
  ['Radiant Heart', 'The ribcage expands like a balloon from the center, becoming open and light to the front, sides, back and top.'],
  ['Head and neck', 'A gentle curve at the back of the neck; head back and up, chin slightly lifted and throat open. Gaze at the horizon, jaw relaxed.'],
  ['Taco hand / foot', 'A working interpretation: a cupped, gathered shape. No separate definition was found in the official sources checked.'],
  ['Hero Foot', 'A working interpretation: more weight on the ball of the foot, arches active, toes long and alive without gripping. Muscle details are in the Palm/Sole tab.'],
  ['Hero Back', 'A long, supported spine with full ribs, without collapsing into the hollow of the lower back.'],
  ['Shoulders in the middle', 'Neither pinned back nor slumped forward; the front and back of the shoulders equally wide, resting on full ribs. An isometric “hug” instead of squeezing the shoulder blades together.'],
  ['Source Current', 'From the shoulder class: the continuous tone that a soft Seed Hand squeeze sends through the fascia up to the shoulders and center.'],
  ['Armpit hollow', 'The armpit slightly hollow and alive; neither crushed nor stretched flat.'],
];
export const MUSCLES = {
  gmax: 'Gluteus maximus', gmed: 'Gluteus medius', quad: 'Quadriceps', ham: 'Hamstrings', add: 'Adductors', calf: 'Calf (gastroc/soleus)', tib: 'Tibialis anterior',
  foot: 'Sole muscles / plantar fascia', erec: 'Erector spinae', mult: 'Multifidus', obl: 'Obliques', serr: 'Serratus anterior', lat: 'Latissimus',
  trap: 'Trapezius', pec: 'Pectorals', delt: 'Deltoid', tri: 'Triceps', bic: 'Biceps', fore: 'Forearm', cuff: 'Rotator cuff',
  rect: 'Rectus abdominis', tva: 'Transverse abs (TvA)', pelv: 'Pelvic floor', diaph: 'Diaphragm',
};
export const BANDS = ['Mula bandha (root)', 'Uddiyana bandha (diaphragm)', 'Open throat, long neck', 'Maha bandha (all together)'];
export const SECTIONS = {
  stand: 'Standing: wings & shoulders', warm: 'Warm-up & activation', floor: 'On the mat: shoulders & sides', A: 'Cycle A: leg stability', B: 'Cycle B: side balance',
  peak: 'Peak: balance & core', finale: 'Standing: crescents & back bend', cool: 'Opening hips & chest', supine: 'On the floor: integration & close',
};
export const SAFETY = 'Wrist safety: with a straight arm under the shoulder, the wrist bends to nearly 90°, which is the end of its range for many people. Stop if you feel pain, tingling or numbness. Alternatives: forearms on the floor, weight on closed fists, or a folded towel or wedge under the heel of the hand. In Warrior 3 and the balances, use a wall if you need it.';

const kneel = 'Toes tucked, kneeling';
const both = (v) => ({ R: v, L: v });
export const POSES = {
  wristPrep: {
    cues: ['Kneel with the elbows in front of the body; circle the wrists slowly in both directions.', 'Curl the fingers softly into Seed Hand, then release again.', 'Do this warm-up before putting any weight on your hands. Sharp pain or numbness means stop.'],
    hand: both('Free: in front of the body, slow wrist circles, soft fingers'), foot: both(kneel) },
  levelOne: {
    cues: ['Reach the arms long and straight forward, shoulder-width apart, palms facing each other, Seed Hand.', 'Do not lock the elbows, but do not bend them or draw them back either.', 'Collarbones and shoulder blades wide and lifted; radiant heart.'],
    hand: both('Free: reaching forward, Seed Hand, palm facing in'), foot: both(kneel) },
  globeHands: {
    cues: ['Reach the arms forward, then bend the elbows until the fingertips meet.', 'Keep the elbows high and wide, as if embracing a ball.', 'Fingers softly curled; even tone through the forearms and upper arms.'],
    hand: both('Free: cupped around a ball, fingertips facing the other hand'), foot: both(kneel) },
  seedKata: {
    cues: ['On all fours, Dome Hands under the shoulders, arms straight without locking the elbows, toes tucked on the floor.', 'Inhale: hips back and up (Bloom), ribcage full. Exhale: lift the knees 2 cm off the floor (Hovering Cat).', '5 gentle pulses while hovering.'],
    hand: both('Support: Dome Hand, heel of the hand active and fingers slightly bent'), foot: both('Toes tucked, heel lifted, knee hovering') },
  crouchingCat: {
    cues: ['Neither a round cat nor a flat-backed Downward Dog: the spine makes one continuous S-shaped wave.', 'Pelvis untucked, glutes blooming, knees deeply bent and springy, heels lifted.', 'Dome Hands, arms almost straight (not locked), pushing the floor forward and up; collarbones and shoulder blades wide and lifted.'],
    hand: both('Support: Dome Hand, long arm pushing forward and up, weight even across finger pads, knuckles and heel of the hand'), foot: both('On the ball of the foot, heel lifted (plantarflexion), knee bent, pointing forward or slightly out') },
  catWave: {
    cues: ['With each exhale, press through the forefeet and wave the body forward into a soft plank (knees bent).', 'Inhale to return; 8 continuous wave-like rounds.'],
    hand: both('Support: Dome Hand, shoulder over wrist'), foot: both('On the ball of the foot, heel lifted, knee bent') },
  sphinxArms: {
    cues: ['On all fours on your forearms: knees under the hips, elbows shoulder-width and slightly ahead of the shoulders, forearms parallel on the mat.', 'Seed Hands with the thumbs up; the little-finger edge rests on the mat.', 'Press the forearms into the mat and draw them toward the knees without sliding.', 'Pelvis untucked and lifted, ribs full and softly moving down and forward, long neck, gaze slightly ahead of the hands.'],
    hand: both('Support: whole forearm and edge of the Seed Hand on the mat, thumb up'), foot: both(kneel) },
  icePicks: {
    cues: ['From Sphinx Arms, lift the elbows a few centimetres off the mat; hands, knees and toes stay down.', 'Dig the Seed fists into the mat like the tips of ice picks and draw them toward the knees.', 'Keep the elbows shoulder-width, not flaring out; shoulder blades wide.', 'Pelvis untucked and lifted, heart forward, gaze forward and slightly down.'],
    hand: both('Support: only the edge of the Seed Hand, elbow slightly above the mat'), foot: both(kneel) },
  serviceArms: {
    cues: ['Kneel with the elbows slightly in front of the ribs, bent about 90°, palms up with soft fingers.', 'Shoulder blades spread wide, upper ribs lifted.'],
    hand: both('Free: palm up, soft fingers, elbow forward'), foot: both('Toes tucked on the floor, kneeling') },
  ecstasyArms: {
    cues: ['Elbows shoulder-width, pointing forward and up (as in a headstand base), at least as high as the wrists.', 'Hands lightly behind the head without pulling the head forward; press the back of the head gently back and up.', 'Collarbones and shoulder blades wide and lifted; do not let the elbows drift back.'],
    hand: both('Free: behind the head, Seed Hand, palm toward the head; elbow forward and up'), foot: both('Toes tucked on the floor') },
  springStep: {
    cues: ['As you exhale, silently step the {R} foot beside the {R} hand (low lunge, back knee bent and active).', 'Pelvis untucked, no tucking.'],
    hand: { R: 'Support: Dome Hand, inside the foot', L: 'Support: Dome Hand' }, foot: { R: 'Sole flat on the floor, toes slightly out, knee bent', L: 'On the ball of the foot, heel lifted, back knee bent and hovering' } },
  lowBowLunge: {
    cues: ['Hands in Seed or Service shape, reaching up and forward.', 'Press the front heel firmly into the floor and draw it back (Dig & Drag) to switch on the back chain.', 'Hold for 3 deep breaths.'],
    hand: both('Free: elbow bent, palm up, dome-shaped'), foot: { R: 'Sole flat; heel digs and drags back, knee over ankle', L: 'On the ball of the foot, heel lifted, knee bent and active' } },
  twistedCatLunge: {
    cues: ['Place the {L} Dome Hand on the floor; reach the {R} hand to the ceiling, then behind the head (Ecstasy Hand).', 'Fill the lower ribs on the inhale and deepen the twist on the exhale; keep the lumbar curve.'],
    hand: { R: 'Free: to the ceiling, Seed Hand (fingers softly curled), palm forward', L: 'Support: Dome Hand under the shoulder' }, foot: { R: 'Sole flat, knee out and bent', L: 'On the ball of the foot, heel lifted, back knee active' } },
  risingBow: {
    cues: ['Lift the torso strongly up off the hips; both knees bent and springy, pelvis untucked.', 'Arms diagonally forward and up. 5 small, powerful pulses.'],
    hand: both('Free: diagonally up and forward, Seed Hand'), foot: { R: 'Sole flat, knee bent', L: 'On the ball of the foot, heel lifted, knee bent' } },
  wideStance: {
    cues: ['From High Lunge, turn the back foot 45°; knees bent.', 'Weight on the outer edges of the feet. Wing arms: elbows about 90°, slightly in front of the body and wide apart, Seed Hand.'],
    hand: both('Free: Wing, elbow 90° and forward, palm forward, Seed Hand'), foot: { R: 'Sole flat, toes forward, knee over ankle', L: 'Sole flat, turned out 45°, knee in line with toes' } },
  sideBow: {
    cues: ['Front hand on the thigh (or in the air), back hand in a long arc overhead.', 'Open the side waist and lift the lower ribs so the weight does not sink into the lower back. Hold for 3 breaths.', 'Keep the top elbow facing forward, not flaring out, so the back of the body does not close.'],
    hand: { R: 'Free: on the thigh or beside the leg', L: 'Free: arc overhead, elbow facing forward, Seed Hand' }, foot: { R: 'Sole flat, knee bent', L: 'Sole flat, turned out 45°' } },
  infinityBalance: {
    cues: ['Weight on the front ({R}) leg; {R} Dome Hand on the floor (or a block), {L} leg lifted with the knee bent and the sole active.', 'Chest fully open and facing sideways. Isometric hold of 5 seconds.'],
    hand: { R: 'Support: Dome Hand on the floor or a block', L: 'Free: to the ceiling, Seed Hand' }, foot: { R: 'Sole flat, soft knee', L: 'In the air: knee bent, sole active (plantar)' } },
  hopWide: {
    cues: ['A small, soft hop with the bent knees turned out (mat width); let the fascia absorb the landing.'],
    hand: both('Support: Dome Hand'), foot: both('On the ball of the foot, knee turned out') },
  hopNarrow: {
    cues: ['Knees and feet in; land silently and springy.'],
    hand: both('Support: Dome Hand'), foot: both('On the ball of the foot, knee in') },
  sidePlankBow: {
    cues: ['Put your weight on the {L} hand and the outer edge of the {L} foot; lift the hips strongly to the ceiling (Side Bow).', 'The {R} arm arcs overhead. Challenge: lower the hips toward the floor and pump 3 times.'],
    hand: { R: 'Free: arc overhead', L: 'Support: Dome Hand, fingers forward' }, foot: { R: 'Sole flat in front of the other foot (kickstand)', L: 'Outer edge of the foot (knife edge), ankle firm' } },
  blueMoonPrep: {
    cues: ['Heels lifted, hips above the shoulders (knees still bent!).', '3 to 5 small, controlled hops (L-hop), keeping the lumbar curve and full ribs.'],
    hand: both('Support: Dome Hand, straight arm under the shoulder'), foot: both('On the ball of the foot, heel lifted, soft knee') },
  humbleCat: {
    cues: ['Knees mat-width, chest sinking between the arms toward the floor; do not let the lower back flatten (hips up and back).', '5 slow, deep breaths into the back ribs.'],
    hand: both('Support: Dome Hand, far from the body'), foot: both('Toes tucked, knee out') },
  gluteBridge: {
    cues: ['Lie on your back; with each inhale, press through the heels to lift the pelvis (without tensing the neck or jaw).', 'Lower slowly on the exhale; 4 very gentle rounds.'],
    hand: both('Support: palm on the floor beside the body'), foot: both('Sole flat, heel close to the hips') },
  twistRest: {
    cues: ['Let the bent knees fall together to one side; shoulders stay on the floor.'],
    hand: both('Free: on the floor, palm up (T)'), foot: { R: 'Knee and shin resting on the floor, ankle relaxed', L: 'Resting on the other leg, ankle relaxed' } },
  savasana: {
    cues: ['Lie down for 2 to 3 minutes; a small pillow or block under the knees keeps the natural curve of the lower back.'],
    hand: both('Palm up, soft fingers'), foot: both('Heel on the floor, toes falling out (gentle dorsiflexion)') },
  seedPower: {
    cues: ['Stand in Earth Pose. Arms forward, shoulder-width apart, palms facing each other.', 'Curl the fingers softly inward (Seed Hand): not a tight fist, not fully open. This shape switches on the forearm, biceps, triceps, deltoid and rotator cuff evenly.', 'Collarbones wide and lifted, radiant heart, hips back and up. Open the chest more with each inhale, and on each exhale send a small pulse out from the center.'],
    hand: both('Free: forward, precise Seed Hand, fingers softly curled, full tone through the whole arm and shoulder'), foot: both('Weight balanced, forefoot active (Dig-Drag)') },
  warrior1: {
    cues: ['Front leg bent (knee over the ankle or slightly behind it), back leg strong and long with the heel on the floor or slightly raised.', 'Pelvis untucked (hips back and up), radiant heart, arms up with Seed Hand. Softly curled fingers switch on the whole chain from arm to shoulder to serratus.', 'Gaze forward or slightly up. Small pulses from the heart out to the fingers and down to the roots.'],
    hand: both('Free: up, Seed Hand, palm facing in or forward'), foot: { R: 'Whole sole down, knee bent, weight on heel and forefoot', L: 'Heel reaching down, toes slightly out, calf active' } },
  warrior2: {
    cues: ['Wide stance, front knee at 90°, back leg straight and active. Open pelvis, hips back and up.', 'Arms horizontal (Horizon) with Seed Hand. Softly curled fingers keep the tone even through the deltoid, rotator cuff, forearm and serratus.', 'Gaze over the front fingers. Radiant heart, chest open to the sides.'],
    hand: both('Free: horizontal, Seed Hand, palm down or slightly forward'), foot: { R: 'Whole sole down, knee over ankle or slightly behind it', L: 'Heel firm, toes slightly out, calf long' } },
  warrior3: {
    cues: ['Stand on one leg, torso roughly parallel to the floor or a little higher, back leg long and active.', 'Arms forward with a precise Seed Hand. This switches on the whole front and back chain of the shoulder and arm, and stretches the arm fascia from fingertips to shoulder blade.', 'Hips square, radiant heart, gaze to the floor or slightly ahead. Balance from the roots and the center.'],
    hand: both('Free: forward, Seed Hand, full tone through arm and shoulder'), foot: { R: 'Strong standing leg, weight over the whole sole with an active forefoot', L: 'Extended back, ankle flexed or pointed with control' } },
  pigeon: {
    cues: ['Front leg bent on the floor (shin roughly parallel or at an angle), back leg long and active, on the toes or the knee.', 'Hips as square as possible, back and up; radiant heart. Dome Hands on the floor on both sides for active support.', 'This pose deeply opens the hip fascia, hip flexors, glutes and back chain. Work with gentle pulses.'],
    hand: both('Support: Dome Hand on the floor, beside the body'), foot: { R: 'Bent, shin on the floor, toes slightly flexed', L: 'Extended back, active, top of the foot on the floor' } },
  spiralLunge: {
    cues: ['A deep lunge with a twist of the spine and arms. One arm up and back, the other forward or down.', 'Seed Hand on both sides to switch on the whole chain. This move stretches the side, spiral and front-to-back fascia at once.', 'Keep the radiant heart, hips back, breathe deeply into the twist.'],
    hand: { R: 'Free: up and back with Seed Hand', L: 'Free: forward or down with Seed Hand' }, foot: { R: 'Whole sole down, knee bent', L: 'Extended, active' } },
  earthArms: {
    cues: ['Stand with soft knees, hips slightly back and ribs full; arms long, beside and a little ahead of the thighs.', 'Turn in from the shoulders until the palms face back. This is the shoulder’s “zero”, and the rotations that follow start from here.', 'Elbows neither locked nor bent. Squeeze the Seed Hand softly and feel the tone travel from forearm to shoulder.'],
    hand: both('Free: beside and slightly ahead of the thigh, Seed Hand, palm facing back'), foot: both('Sole on the floor, weight slightly toward the forefoot, knee soft') },
  horizonArms: {
    cues: ['Arms straight forward, shoulder-width apart at heart level, palms facing the floor.', 'Shoulders “in the middle”: not pinned back and not slumped forward; chest and back equally wide.', 'Let the shoulders float on full ribs without overworking the upper trapezius; keep the armpits hollow and alive.'],
    hand: both('Free: forward, Seed Hand, palm facing down'), foot: both('Sole on the floor, knee soft') },
  seaweedSway: {
    cues: ['Keep the Horizon Arms and, like seaweed under water, slide the ribs slowly from one side to the other.', 'The hands stay almost where they are; the movement comes from the ribs and waist while the shoulder blades glide over them.', 'Knees bent and hips back; move with the breath, without hurry.'],
    hand: both('Free: forward, almost still in space, palm facing down'), foot: both('Sole on the floor, knee bent and soft') },
  crissCross: {
    cues: ['Arms forward at lower-chest height; the forearms cross near the wrists, {R} over {L}.', 'Soft fists with the palms facing the floor; do not lock the elbows.', 'Draw the shoulder blades apart and fill the back ribs; keep the collarbones wide and do not let the chest collapse.'],
    hand: { R: 'Free: forward, forearm over the other one, soft fist, palm down', L: 'Free: forward, forearm under the other one, soft fist, palm down' }, foot: both('Sole on the floor, knee soft') },
  openArms: {
    cues: ['Open the arms out to the sides at shoulder height, then rotate outward from the shoulders until the palms face the ceiling.', 'Elbows neither overstretched nor bent; keep the elbow creases soft.', 'Do not take the hands behind the shoulder line, so the head of the arm bone does not push forward. Ribs full, chest and back both wide.'],
    hand: both('Free: open at shoulder height, Seed Hand, palm up'), foot: both('Sole on the floor, knee soft') },
  vVector: {
    cues: ['Arms forward and a little up in a V, each about 45° out from the midline.', 'Open a little wider on the inhale (to about 60°) without taking the hands back.', 'One live line from fingertips to armpits; keep the shoulders off the ears and the throat open.'],
    hand: both('Free: forward, up and apart, Seed Hand, palm down'), foot: both('Sole on the floor, knee soft') },
  wishbone: {
    cues: ['A Humble Cat with one foot forward: {R} foot in front, {L} knee on the floor. Slide the {L} Dome Hand forward and slightly toward the midline.', 'The {R} hand holds the {L} forearm from the outside, a little above the wrist; keep the {R} elbow wide and let the two arms pull against each other without moving.', 'Tip the head softly and take the {L} shoulder only halfway to the ear so the collarbone stays wide. Ribs full, no turtle back.'],
    hand: { R: 'Free: holding the other forearm above the wrist, elbow out', L: 'Support: Dome Hand, forward and slightly toward the midline' }, foot: { R: 'In front, whole sole down, knee bent and slightly out', L: 'Behind, knee on the floor, toes tucked' } },
  seatedTwist: {
    cues: ['Sit and take both knees to the {R}; weight on the outside of the {L} hip.', 'Hands on the floor under the shoulders, arms straight but not locked; push the floor away instead of sinking into the shoulders.', 'Fill the ribs and twist a little away from the knees. Then tip the head softly to open the side of the neck.'],
    hand: both('Support: on the floor under the shoulder, arm long'), foot: { R: 'Shin on the floor beside the body, ankle relaxed', L: 'Shin on the floor, ankle relaxed' } },
  openLeg: {
    cues: ['Stand on the {L} leg with a soft knee. Lift the {R} knee to hip height and open it outward.', 'From the knee the shin comes back toward the midline, showing the sole; the {R} hand holds the shin near the knee.', 'Hips back and ribs full; {L} arm open for balance, eyes on a steady point. Use a wall if you need it.'],
    hand: { R: 'Holding the shin near the knee', L: 'Free: open to the side for balance' }, foot: { R: 'In the air: knee open, sole active', L: 'Support: whole sole down, knee soft' } },
  infinityLeg: {
    cues: ['Stand on the {L} leg; {R} thigh forward at hip height with the shin hanging down.', 'The {R} foot is pointed, near the standing knee.', 'Keep the lumbar curve and full ribs; do not let the hips sink, and keep the standing leg springy. Elbows by the ribs, palms up.'],
    hand: both('Free: elbow by the ribs, palm up'), foot: { R: 'In the air: toes pointed', L: 'Support: whole sole down, knee soft' } },
  headrestArm: {
    cues: ['A half forward bend: knees soft and hips back; {L} hand above the {L} knee.', '{R} hand behind the head like a headrest; keep the elbow pointing forward.', 'Press the head softly into the hand and let the hand answer; neck long, throat open, ribs full.'],
    hand: { R: 'Free: cupped behind the head, elbow forward', L: 'Resting on the thigh above the knee' }, foot: both('Whole sole down, hip-width, knee bent') },
  crescent: {
    cues: ['Stand with soft knees; slide the {R} hand down the thigh to just above the knee and take the {L} hand behind the head.', 'Bend from the ribs: lengthen and widen the {L} side and do not collapse into the {R} side.', 'Turn a little and, if the neck is comfortable, look up.'],
    hand: { R: 'Resting on the thigh above the knee', L: 'Free: behind the head, elbow high, Seed Hand' }, foot: both('Whole sole down, a little wider than the hips') },
  backBend: {
    cues: ['Arms open; bend the knees and take the hips back.', 'Lift the heart on the inhale and tip the head back about 45°; do not take the hands far back.', 'Spread the curve along the whole spine, not just the lower back. Come up slowly.'],
    hand: both('Free: open at shoulder height, palm up'), foot: both('Sole on the floor, Dig-Drag, knee bent') },
  pantherPrep: {
    cues: ['First rest the forehead on stacked fists with the elbows wide; press the little-finger side gently into the floor.', 'Then set the hands wide at shoulder level (off the mat is fine), fingers slightly apart, elbows up.', 'Lift the head and upper chest until the shoulders are level with the elbows; do not pin the shoulders back, widen them. Bend the knees to a right angle.', 'One side at a time: tip the head and widen the opposite shoulder diagonally, about 60° forward and out.'],
    hand: both('Support: flat hand, wide, at shoulder level, elbow up'), foot: both('Knee bent to 90°, foot in the air') },
  supineReach: {
    cues: ['Lie on your back, knees bent. Reach the {R} arm to the ceiling and let the shoulder blade come off the floor (switched off).', 'Now draw the arm into its socket until the blade settles on the floor; keep its inner edge engaged for 5 to 10 seconds.', 'Imagine pulling a cable from the hand to the bottom tip of the blade, with the outer edge switching on too. Then roll a little from side to side.'],
    hand: { R: 'Free: to the ceiling, soft fist', L: 'Beside the body, palm up' }, foot: both('Sole on the floor, knee bent') },
  chinUpBar: {
    cues: ['From Service Arms (elbows by the ribs, palms up) take the upper arms vertical and bend the elbows, as if holding a chin-up bar.', 'Without any visible movement, draw the hands toward the elbows and widen the back.', 'Then Ecstasy: head cupped in the hands, thumbs above the ears; find the widest back.', 'Then Holiday Arms: open the elbows out to the floor and return to Ecstasy.'],
    hand: both('Free: above the face, soft fist, palm toward the face'), foot: both('Sole on the floor, knee bent') },
  supineCactus: {
    cues: ['Arms on the floor with the elbows at 90° (cactus), palms to the ceiling.', 'Hitchhiker: press the backs of the hands gently into the floor until the elbows lift a little; release and repeat.', 'Back wide and neck long; the trapezius only goes along for the ride.'],
    hand: both('Support: back of the hand on the floor beside the head'), foot: both('Sole on the floor, knee bent') },
  superhero: {
    cues: ['From arms beside the body, open them out to the sides and then overhead on the floor.', 'Keep the belly long; let the shoulder blades slide up with the arms.', 'If comfortable, lift the open arms about 30 cm off the floor and hold; then take one arm overhead and keep the outer edge of that shoulder blade active.'],
    hand: both('Overhead, palm up, Seed Hand'), foot: both('Sole on the floor, knee bent') },
  prayer: {
    cues: ['Come up slowly and sit on your heels. Bring the palms together before the heart: right wing and left wing meet at the heart.', 'Ribs full, shoulders in the middle, jaw relaxed and throat open.', 'Bow the head a little on an exhale, then open your wings again.'],
    hand: both('Before the heart, palm to palm, fingers up'), foot: both('Kneeling, tops of the feet on the floor') },
};

// finer shoulder cues from the class note, added to poses that were already in the app
export const MORE = {
  seedPower: ['Squeeze the Seed Hand softly so tone travels through the fascia from the hand up to the shoulders (Source Current).'],
  seedKata: ['Melt the heart between the arms, squeeze each shoulder blade in once, then fill the ribs again.'],
  crouchingCat: ['Back ribs full, not rounded like a turtle shell. You can tip the head and slide that shoulder toward the ear, collarbone wide.'],
  serviceArms: ['Start the rotation at the shoulder itself, not just at the forearm and wrist.'],
  levelOne: ['Shoulders in the middle, not pinned back; elbow creases facing each other.'],
  ecstasyArms: ['Head cupped in the hands, thumbs above the ears; find the width of your back.'],
  sidePlankBow: ['Let the supporting shoulder come only halfway to the ear so the collarbone stays wide.'],
  humbleCat: ['Slide the Dome Hands a little further forward and take the shoulders only halfway to the ears.'],
  savasana: ['Fingers relaxed, jaw loose, lips touching with the teeth apart; width in the shoulders and lightness to the top of the head.'],
};

// Palm / sole atlas: id -> [name, action, correction]. Text before ':' in a name is used on the chip.
export const CLOSE = {
  hand: {
    ten: ['Superficial thenar: short abductor and flexor of the thumb', 'They form the mound at the base of the thumb and move the thumb forward and out.', 'Rest the thumb softly against the side of the index finger, without pressing hard.'],
    hyp: ['Hypothenar: short abductor and flexor of the little finger', 'They bring the outer edge of the palm to life.', 'Draw the base of the little finger gently toward the base of the thumb.'],
    lum: ['Lumbricals', 'They bend the knuckle joint and straighten the two joints beyond it: the finger bridge.', 'Feel the lift from the base of the fingers and keep the fingertips long.'],
    ten_t: ['Finger flexor tendons (from the forearm)', 'They curl the fingers; only the FDP bends the fingertip.', 'Keep the fingertips awake, but do not make a fist.'],
    opp: ['Thumb opposer', 'Turns the thumb metacarpal toward the center and hollows the palm.', 'Wrap the base of the thumb around the center of the hand.'],
    opm: ['Little-finger opposer', 'Brings the little-finger edge forward to form the other side of the hollow.', 'Let both edges of the palm come together like a bowl.'],
    add: ['Thumb adductor', 'Pulls the thumb into the palm.', 'Gently; gripping closes the hollow.'],
    int: ['Interossei', 'They keep the spacing and alignment of the fingers.', 'Leave a small, even space between the fingers.'],
  },
  foot: {
    abh: ['Big-toe abductor', 'Supports the inner edge and the long arch.', 'Big toe long and straight, inner arch lifted.'],
    fdb: ['Short toe flexor', 'Firms the center of the arch and bends toes 2 to 5.', 'Toe pads active; toes do not grip.'],
    adm: ['Little-toe abductor', 'The column of the outer edge of the foot.', 'Feel the little-toe mound on the floor.'],
    qp: ['Quadratus plantae', 'Corrects the line of pull of the long flexor tendon.', 'One straight pull from heel to toes.'],
    lum: ['Foot lumbricals', 'Base of the toe bent, tip extended.', 'Keep the toes long.'],
    fhb: ['Short big-toe flexor', 'Presses the mound under the big toe into the floor.', 'Press from the big-toe mound without curling its tip.'],
    adh: ['Big-toe adductor (two heads)', 'Supports the transverse arch under the ball of the foot.', 'Ball of the foot wide, the center behind it slightly lifted.'],
    fdm: ['Short little-toe flexor', 'Switches on the outer mound.', 'Soft, continuous contact.'],
    int: ['Foot interossei', 'They hold the bones of the foot together.', 'Toes calmly spaced.'],
    sling: ['Arch sling (calf tendons)', 'Two crossing tendons that lift the arch from the calf.', 'Balance the ankle from both sides.'],
  },
};
export const CLOSE_LEVELS = ['Light', 'Medium', 'High'];
export const CLOSE_INFO = {
  hand: ['Seed Hand', ['Center of the palm slightly hollow; the bases of the thumb and little finger drawing softly together.', 'The index fingertip meets the thumb; the other three fingers curl progressively more, soft and never clenched.', 'Fingertips awake; tone from all sides, from the hand to the forearm and shoulder blade.']],
  foot: ['Hero Foot', ['More weight on the ball of the foot (mounds and toe pads), not sinking into the heel.', 'Long and transverse arches active; toes long, not gripping.', 'If the sole cramps, release and rebuild more lightly.']],
};
