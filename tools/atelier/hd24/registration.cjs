'use strict'
const from = (start, end) => Array.from({length: end - start + 1}, (_, i) => start + i)
// Read alternating cels on the way out. The intervening drawings trace
// the return. Each slot in [start, end) appears exactly once.
function arc(start, end, middle = []) {
  const outward = Array.from({length: (end - start) / 2}, (_, i) => start + 2*i)
  return [...outward, ...middle, ...outward.toReversed().map(i => i + 1)]
}
// Each exception applies to one approved design and one performance.
// The two pages of Mote's idle show opposite looks at the page break.
// Pair the *different* alternating drawings of each page to play a single
// upward stretch, settle, then nod. All 96 drawings appear exactly once.
const stretch = Array.from({length: 24}, (_, i) => i * 2)
const nod = Array.from({length: 24}, (_, i) => 95 - i * 2)
// Reserve alternate approach drawings for the return out of a seated pose
// or the arm lowering after the idea light turns on.
function settle(end, count = 48) {
  return {sequence: arc(0, end, from(end, count - 1))}
}
// Match the two inhalations where the body turns to the same angle on
// adjacent pages. Use the intervening drawings for each exhale.
function breath(first, second) {
  function page(start, middle) {
    const cycle = arc(start, start + 48)
    const pivot = cycle.indexOf(middle)
    return [...cycle.slice(pivot), ...cycle.slice(0,pivot)]
  }
  return {sequence: [...page(0,first), ...page(48,second)]}
}
// In profile one foot overtakes the other. Anchor horizontal motion to the
// silhouette, keeping the drawn boot/wheel contact plane for height.
const ground = {anchor: 'ground'}
const travel = {
  run: ground, walk: ground, crawl: ground, pull_window: ground,
  push_window: ground, dash: ground, pull_up: ground,
  resist: ground, stop: ground, trip: ground, hard_landing: ground, sprint: ground,
  tiptoe: ground, strut: ground, two_step: ground,
  heel_tap: ground, toe_tap: ground, jazz_dance: ground,
  theme_move: ground, theme_combo: ground, dance: ground,
  // Keep the hop's drawn takeoff, clearance and landing within each row.
  hop_turn: {anchor:'float'}
}
// Two equal takes. The first ends at full extension while the second
// begins partway back. Spend alternating poses to reach and ease back to
// that match. Keep the remaining entrance drawings for standing back up.
function reach(match, stand = 0, half = 30) {
  return {sequence: arc(0, stand, [
    ...from(stand, match - 1), ...arc(match, half), ...from(half, 2*half - 1)
  ])}
}
function downAndUp(start, middle = []) {
  return arc(start, start + 36, middle)
}
// When a take ends on the outer edge of the last swing, use the
// alternate drawings of that smaller arc to return to the centre.
function lastSwing(start, count=48) {
  return {sequence: [...from(0,start-1), ...arc(start,count)]}
}
module.exports = {
  // Makima. The frontal mantle starts at full reach in the source.
  // Let it gather and fall in a second pulse after the profile sweep.
  '54d438494882a3db77594ad2c6fe2af2e2626098910b0e2d48fff1bbb9305539': {
    // The original pages change drawing scale in the last printed row.
    // Split at clear gutters and register whole figures to one shoe line.
    typing_3: {
      sheets: {'typing_3-01': {rows:4,count:24,region:[0,1267],scale:1,
        sourceHash:'c98060df4187d44f1c402943faf3feaaee59e7334399f0db882ac9a606d08b87'}},
      insert:{sheet:'typing_3-return',sourceFile:'typing_3-01',firstIndex:24,
        rows:1,cols:6,count:6,start:0,region:[1267,1536],scale:289/248,
        sourceHash:'c98060df4187d44f1c402943faf3feaaee59e7334399f0db882ac9a606d08b87'}
    },
    idle: {
      sheets:{
        'idle-01':{scale:1},
        'idle-02':{rows:1,count:6,firstIndex:42,scale:183/197,region:[1287,1536],
          sourceHash:'f272125de22b555b2266bf3d9048cbd1dd433107f2ae8b70a52d45c18fa8b330'}
      },
      insert:{sheet:'idle-breathe',sourceFile:'idle-02',rows:7,cols:6,count:42,
        scale:183/173,start:0,region:[0,1287],
        sourceHash:'f272125de22b555b2266bf3d9048cbd1dd433107f2ae8b70a52d45c18fa8b330'}
    },
    theme_transform: {sequence: [...from(0,95), ...arc(96,120).map(i => 215-i), ...from(120,143)]},
    // Save the intervening drawings for the return into the next loop.
    theme_combo: {sequence: [...from(0,35), ...arc(36,48)]},
    ceiling: {sequence: [...from(0,29), ...arc(30,36)]}
  },
  'dc73f17920484ba3ae1764fc8fc9ab251b248b0e3d55c3f0d92e4e74e70a258b': {
    ...travel,
    rejected: {
      'a79db3d6301a4962aaea6bfe6f62a2f33c4b29ed37cc15a6dd4ad1160d58f1e2':
        'Recline switches sides at frame 37. Keep the head to screen right and the boots to screen left.',
      '1366ce47da0bddbc7e3b9d77856349f5b93d13fc8514f191dd22a05a069f6f5e':
        'Brio snaps upright after the stretch at pose 30. Stay seated with the soles forward.'
    },
    star_eyes: {sheets: {'star_eyes-01': {alphaFloor:220,matte:'ivory'}}},
    // A pale paper edge on the travel sheets is visible on a dark desktop.
    walk: {...ground,sheets: {'walk-01': {matte:'ivory'}}},
    run: {...ground,sheets: {'run-01': {matte:'ivory'}}},
    turn_around: {sheets: {'turn_around-01': {matte:'ivory'}}},
    surprised: {sheets: {'surprised-01': {matte:'ivory'}}},
    star_trail: {...reach(14),sheets: {'star_trail-01': {matte:'ivory'}}},
    crawl: {...ground,...settle(8,24)},
    // Recover from the last low reach before the next downward step.
    climb_down: settle(4,24),
    // Keep the takeoff, extend the boots, then draw them in for landing.
    descend: {anchor:'float',...reach(10,0,36)},
    peek_over: lastSwing(28,36),
    wake_stretch: reach(16),
    toast: {sheets: {'toast-01': {alphaFloor:231,matte:'ivory'}}},
    daydream: {sheets: {'daydream-02': {alphaFloor:216,matte:'ivory'}}},
    meditate: settle(18,72),
    alternate_idle: reach(8,0,48),
    // Unwrap the scarf at the end of the loop using the alternate poses.
    tie_scarf: settle(36,96),
    toe_tap: {...ground,sheets:{
      'toe_tap-01': {alphaFloor:205,matte:'ivory'},'toe_tap-02': {scale:0.99}
    }},
    // Brio tracks the light with a different hand raised on each side.
    // Come back through neutral before shading his eyes on the other side.
    look_up: {sequence:[...arc(0,30),...arc(0,30).map(i=>59-i)]},
    // Draw the sprout, show it to each side, then lower the sketchbook.
    sketch: {sequence:arc(0,30,arc(30,60)),
      sheets: {'sketch-02': {scale:1.10,matte:'ivory',alphaFloor:232}}},
    // The map's last row was drawn at 184 px against 214 px elsewhere.
    // Split at the clear gutter and register all six to the same boot line.
    check_map: {
      sequence:arc(0,30,arc(30,60)),
      sheets: {
        'check_map-01': {scale:1.05},
        'check_map-02': {rows:1,count:6,firstIndex:24,scale:1.163,region:[947,1145],
          sourceHash:'2f850ac2146ade9414ceff7a04342d8e3f76729bbbccb8c95db284b2ef0742a7'}
      },
      insert: {
        sheet:'check_map-trace', cols:6,rows:4,start:0,count:24,scale:1,
        sourceFile:'check_map-02', region:[0,947],
        sourceHash:'2f850ac2146ade9414ceff7a04342d8e3f76729bbbccb8c95db284b2ef0742a7'
      }
    },
    // Use a 32-cel window whose last step flows into the first.
    strut: {...ground,sheets: {'strut-01': {start:4}}},
    // Brio lands one row higher on the paper than he starts. Use the
    // opening boot line for his planted feet after the airborne turn.
    hop_turn: {anchor:'float',contacts:{
      23:[71,74.5],24:[72,73.5],25:[71,67.5],26:[70,67.5],27:[66,74.5],
      28:[66,78.5],29:[63,87.5],30:[64,88.5],31:[62,89.5],32:[62,90.5],
      33:[61,90.5],34:[61,88.5],35:[62,89.5]
    }},
    recline: {sequence:downAndUp(0,from(36,71))},
    lie_back: {sheets:{'lie_back-02':{scale:1.015}}},
    pout: {...ground,...settle(24,36)},
    secret_signal: ground, wave_both: ground,
    // Interleave the two head turns so the backpack remains behind him
    // as he looks right, nods off, opens his eyes and pushes back up.
    sprawl: {sequence:[
      0,2,4,6,8,10,...from(30,38),...from(24,29),...from(39,59),
      ...from(11,23).toReversed(),9,7,5,3,1
    ],sheets:{'sprawl-01': {alphaFloor:232,matte:'ivory'}}},
    fall_front: {sheets: {'fall_front-01': {alphaFloor:223, matte:'ivory'}}},
    // Keep space for flying leaves and the dangling stem inside the matte.
    theme_power: {...reach(20),sheets: {'theme_power-01': {dy:-28}, 'theme_power-02': {dx:10,dy:-41,alphaFloor:226, matte:'ivory'}}},
    theme_interact: {...reach(12), sheets:{'theme_interact-01': {alphaFloor:184,matte:'ivory'}}},
    theme_attack: {sheets: {'theme_attack-01': {alphaFloor:170,matte:'ivory'}}},
    sit_crossed: reach(14,12),
    ledge_dangle: {...lastSwing(38),sheets: {'ledge_dangle-01': {dy:21,alphaFloor:212,matte:'ivory'}}},
    climb_ceiling: {sheets: {'climb_ceiling-01': {dy:20}}},
    typing: {sheets: {'typing-01': {alphaFloor:230, matte:'ivory'}}},
    // Brio's biscuit crumbs land beside his boot. Keep his torso centred.
    theme_eat: {anchor: 'ground'},
    sleep: breath(28,78),
    yawn: {sequence:[...from(0,20),22,24,26,25,23,21,...from(27,53)]},
    think: settle(30), sit: settle(24)
  },
  '5aa9aa3b542271c34c331f34aff0c3e3544cd09836594dd1de283804825e2765': {
    ...travel,
    rejected: {
      '1c1e1705c97731e1dd84868034560cd4d8abf71da70e5f588bd0bc9d8a6c1c58':
        'Ignis has a sixth partial row in check_phone-01. Keep all five rows and leave room for the wheels.',
      '46dca6de5306ddc3b4eb9913002704c5362c2e08003f94f4102363509157cc99':
        'Ignis loses the wheels at the bottom of star_trail-01. Keep the feet within all five rows.',
      'b7f392c2674d4b75f9c682c6010ac0317b879e39eedb6958efd440ce30b5cff3':
        'Ignis toe_tap-01 has only 30 whole poses. Draw all six rows of six.'
    },
    sleep: breath(2,68),
    sit: settle(18),
    // The redraw has seven complete rows and generous lower whitespace.
    // Row 6 of the earlier take supplies the six recovery poses as Ignis
    // rises out of the glide. That take's clipped bottom row is excluded.
    theme_ultimate: {
      anchor:'ground',
      sheets: {
        'theme_ultimate-01': {rows:7,count:42,region:[0,1386],sourceHash:'50d6b4e66cd73b42d8b60dd887706f695bd7246478c1eae601f2e342e702af39'},
        'theme_ultimate-04': {alphaFloor:218}
      },
      insert: {
        sheet:'theme_ultimate-recovery', cols:6,rows:1,start:0,count:6,
        sourceFile:'Previous-theme_ultimate-01-repairB/theme_ultimate-01',
        sourceHash:'813e40ce8e8cfe0fb3834ee97ea06830fd05caacc4da1eb6b979bb3d33ca4791',
        region:[937,1110], firstIndex:30
      }
    },
    climb: {sheets: {'climb-01': {alphaFloor:233,matte:'ivory'}}},
    stop: {...ground,sheets: {'stop-01': {alphaFloor:220,matte:'ivory'}}},
    ledge_dangle: lastSwing(40),
    pout: {...ground,...settle(10,36)},
    sprawl: settle(24,60),
    adjust_pin: {sheets: {'adjust_pin-01': {alphaFloor:224,matte:'ivory'}}},
    // Rise from the heels and reach, track the star down and up again,
    // then return to the heel-supported pose for the end of the loop.
    lie_back: {sequence:downAndUp(0,downAndUp(36)),sheets:{'lie_back-02': {dx:-30,dy:9}}},
    toast: {sheets: {'toast-01': {alphaFloor:218,matte:'ivory'}}},
    surprised: {sheets: {'surprised-01': {alphaFloor:225,matte:'ivory'}}},
    fall_front: {sheets: {'fall_front-01': {alphaFloor:223,matte:'ivory'}}},
    landing: {sheets: {'landing-01': {alphaFloor:223,matte:'ivory'}}},
    wall_jump: {sheets: {'wall_jump-01': {alphaFloor:223,matte:'ivory'}}},
    giggle: {sheets: {'giggle-01': {alphaFloor:223,matte:'ivory'}}},
    laugh: {sheets: {'laugh-01': {alphaFloor:230,matte:'ivory'}}},
    cling: {sheets: {'cling-01': {matte:'ivory'}}},
    climb_ceiling: {sheets: {'climb_ceiling-01': {alphaFloor:150,matte:'ivory'}}},
    // The orange wheel glow on the paper extends below the sole in row 5.
    sit_crossed: {...reach(16,16), sheets: {'sit_crossed-01': {alphaFloor:179,matte:'ivory'}}},
    // Follow the tilt of the head. Take two supplies the wink and the
    // drowsy nod before Ignis lowers onto his palm in the first take.
    recline: {sequence:[
      0,2,4,6,8,10,...from(36,71),
      ...arc(18,36),
      ...from(11,17).toReversed(),9,7,5,3,1
    ]},
    grab_wall: {sheets: {'grab_wall-01': {dy:-16}}},
    landing_front: {sheets: {'landing_front-01': {alphaFloor:230, matte:'ivory'}}},
    // The flame trails leave the wheels and cross the old foot band.
    // Centre his torso, allowing room for the longest trail in each take.
    dash: {...ground,sheets: {'dash-01': {alphaFloor:229, matte:'ivory',dy:-10}}},
    pull_up: {...ground,sheets: {'pull_up-01': {dy:-22}}},
    theme_move: {...ground,sheets: {'theme_move-01': {dy:-8}}},
    theme_combo: {...ground,sheets: {'theme_combo-01': {dy:-18}}},
    dance: {...ground,sheets: {'dance-01': {dy:-12},'dance-02': {dy:-12},'dance-03': {dy:-12}}},
    theme_interact: {sheets: {'theme_interact-02': {dy:-19,alphaFloor:232, matte:'ivory'}}},
    theme_attack: {sheets: {'theme_attack-01': {alphaFloor:223, matte:'ivory'}}},
    theme_power: {sheets: {'theme_power-01': {alphaFloor:226, matte:'ivory'}}},
    theme_feast: {sheets: {'theme_feast-01': {alphaFloor:225, matte:'ivory'}}},
    check_phone: {sheets: {'check_phone-01': {alphaFloor:220,matte:'ivory'}}},
    // Keep the gold flame edges on transparent paper and clear the
    // neutral fringe where these sheets were matted onto white.
    check_badge: {sheets: {'check_badge-01': {alphaFloor:235,matte:'ivory'}}},
    look_up: {sheets: {'look_up-01': {alphaFloor:228,matte:'ivory'}}},
    sketch: reach(20),
    // Match the raised hands above the wheels and keep the drawn wheel
    // contact through compression. Turn back toward the front at rest.
    descend: {anchor:'float',...reach(12,6,36),sheets:{
      'descend-01': {alphaFloor:235,matte:'ivory'},'descend-02': {dx:-10,dy:-10}
    }},
    check_map: {sequence:arc(0,14,[...arc(14,30),...arc(30,60)])},
    tie_scarf: {...settle(28,96),sheets: {
      'tie_scarf-01': {scale:1}, 'tie_scarf-02': {scale:1.012,alphaFloor:236,matte:'ivory'}
    }},
    tiptoe: {...ground,sheets: {'tiptoe-01': {alphaFloor:235,matte:'ivory'}}},
    hop_turn: {anchor:'float',sheets: {'hop_turn-01': {alphaFloor:235,matte:'ivory'}}},
    turn_around: {sheets: {'turn_around-01': {matte:'ivory'}}},
    star_trail: {sheets: {'star_trail-02': {alphaFloor:235,matte:'ivory'}}},
    // The second take settles onto the wheels. Use the alternating
    // drawings to lift off and return to the standing breath.
    meditate: {sequence:downAndUp(0,downAndUp(36)),
      sheets: {'meditate-01': {alphaFloor:220,matte:'ivory'}}},
    strut: {...ground,sheets: {'strut-01': {start:2}}},
    walk: {anchor: 'ground', sheets: {'walk-01': {matte: 'ivory'}}}
  },
  '32ad2e959d21f0b67e5fc472498191b314b9fad15a9f83faf1528a8aa290e33e': {
    ...travel,
    rejected: {
      '0083e6645757e5b984cfdf11acb363cfd1b2992128ad82f6b81d2c822ce812b2':
        'Recline stays planted on both feet until frame 36. Ease onto the supporting hand on screen left.',
      '35ee84e56ab34e2b846cba67b1bc8291dc917e33b19d0461a020d4ff965d2355':
        'Mote shrinks by a third on the last row. Keep the body and leaf at full height throughout the turn.',
      '667dbd2c027c3523174023844974d633a4f2b8cd62653fbe1b0bc03dba0cf95b':
        'The boot sole of drawing 43 touches the bottom edge. Leave a clear margin under every foot.',
      '58aad67535c0b2e626e3462fdfa62f36bcbe81135fef508ba35b217cf0b0e8f5':
        'The bottom row of check_phone-01 cuts off the green feet. Leave a clear lower margin.'
    },
    // The replacement starts upright, leans to the elbow, then sleeps.
    // Place the second page's cheek gesture at the matching lean.
    recline: {sequence:[
      0,2,4,6,...from(36,71),
      ...arc(10,36),
      9,8,7,5,3,1
    ], sheets:{'recline-02':{dx:10,dy:5}}},
    giggle: ground, cheer: ground, toast: ground, secret_signal: ground,
    // The last stride ends with both feet in the air. Let the leading
    // foot touch the ground before starting the next stride.
    run: {...ground,...lastSwing(18,24)},
    climb_down: settle(4,24),
    descend: {anchor:'float',...reach(6,0,36),sheets:{'descend-02':{dy:10}}},
    strut: {...ground,sheets: {'strut-01': {alphaFloor:218,matte:'ivory'}}},
    shoulder_bounce: lastSwing(38),
    overhead_clap: ground,
    heel_tap: {...ground,...reach(14,4)},
    jazz_dance: {...ground,sheets: {'jazz_dance-02': {scale:1.035}}},
    alternate_idle: {...ground,...reach(30,6,48)},
    check_badge: reach(24,0,48),
    tie_scarf: {...ground,...settle(14,96),sheets: {'tie_scarf-02': {scale:1.036}}},
    toe_tap: {...ground,...reach(18,0,36),sheets: {'toe_tap-02': {scale:0.98}}},
    look_up: reach(10),
    sketch: {sequence:arc(0,30,arc(30,60))},
    check_map: {sequence:arc(0,14,[...arc(14,30),...arc(30,60)]),
      sheets:{'check_map-02':{dx:10,dy:6}}},
    // Lower one mitten before the other takes over. The star drifts away
    // while the other hand settles back against the shell.
    daydream: {...ground,...reach(4,0,36)},
    // The last row's floating mote crosses the nominal grid boundary.
    // Split at the empty gutter above it so it stays with its own drawing.
    meditate: {
      sheets: {'meditate-01': {rows:5,count:30,scale:1,region:[0,1033],
        sourceHash:'368d4b59532e0ebc0c1ea67a5a4e374bcf201223bf003c18dd178de2c131baec'}},
      insert: {
        sheet:'meditate-star', cols:6,rows:1,start:0,count:6,firstIndex:30,scale:1,
        sourceFile:'meditate-01',region:[1033,1254],
        sourceHash:'368d4b59532e0ebc0c1ea67a5a4e374bcf201223bf003c18dd178de2c131baec'
      }
    },
    sprawl: reach(10,10),
    ceiling: lastSwing(28,36),
    peek_over: lastSwing(26,36),
    ledge_dangle: lastSwing(40),
    pout: {...ground,...settle(14,36)},
    hands_on_hips: settle(12),
    // The dust passes below the boots at the end of each brush stroke.
    // Register those cels to the drawn sole on the same row.
    dust_sleeve: {...ground, sheets: {'dust_sleeve-01': {dy:-26}},
      contacts: {11:[63,151],19:[46,151],20:[47,151],21:[61,151],22:[65,151]}},
    // A falling screw and an open lunch tin skew the foot contact band.
    theme_interact: {anchor:'ground',sheets:{'theme_interact-01':{dy:-16}}},
    sit_crossed: reach(8,6),
    theme_feast: {sheets: {'theme_feast-02': {dx:44,scale:1.031,dy:-7}}},
    // Orbiting leaves drift below the magnetic feet during the pirouette.
    theme_ultimate: {anchor: 'ground'},
    // Rise with the sundial, rock back onto it, then turn in the light.
    theme_transform: {sequence: [
      0,48,...from(1,25),...from(26,46).filter(i=>i%2===0),
      ...from(27,47).filter(i=>i%2===1).toReversed(),...from(49,143)
    ]},
    // The screw drops past the horizontal boot soles before snapping back.
    // Register to the drawn sole, keeping vertical room for the screw.
    theme_habit: {anchor: 'ground', sheets: {'theme_habit-01': {dy: -32}},
      contacts: {16:[66,150],17:[66,149],18:[67,147],19:[67,147],
        20:[65,146],21:[64,146],22:[63,146],23:[63,146],24:[63,146],25:[63,146]}},
    sleep: breath(4,58),
    think: settle(26), sit: settle(20),
    idle: {anchor: 'ground', sequence: [
      ...stretch, ...stretch.toReversed().map(i => i + 1),
      ...nod, ...nod.toReversed().map(i => i - 1)
    ]}
  },
  '246eb5e6fa0d945814f8e950c83193fb6539242ee6750114856dc4e833ede3b8': {
    sit: {
      sequence:[...settle(18).sequence.filter(i=>i<42), ...from(42,47).toReversed()],
      sheets: {'sit-01': {rows:7,count:42,region:[0,1360],sourceHash:'1f15354c33a4fdcc8a287bac28d59288e20862f32eea9bb1ded77d22c066db80'}},
      insert: {
        sheet:'sit-rest', cols:6,rows:1,start:0,count:6,firstIndex:0,scale:0.95,dx:3,
        sourceFile:'Previous-sit-01-repairB/sit-01',region:[0,203],
        sourceHash:'3e7c020d84916c8ae2a122846f0b58a39c104933b44529776a4b8d17198996f1'
      }
    },
    sleep: {
      anchor:'center',
      // Both takes have a leftward roll. Join on that turn as the hands
      // tuck in. Reserve the alternating drawings to roll back out.
      sequence: [
        ...stretch.slice(0,20),48,50,52,
        ...from(60,94).filter(i=>i%2===0), ...from(55,95).filter(i=>i%2===1).toReversed(),
        54,56,58,53,51,49, ...stretch.slice(20), ...stretch.toReversed().map(i=>i+1)
      ],
      sheets: {'sleep-02': {rows:7,count:42,dy:-32,region:[0,1360],sourceHash:'93a2b44f1ab50aeafdd5eaf495d92850aa034c6f470777e8b5bfae57fa36b3a7'}},
      insert: {
        sheet:'sleep-turn', cols:6,rows:1,start:0,count:6,firstIndex:0,
        sourceFile:'Previous-sleep-02-repairC/sleep-02',region:[0,190],
        sourceHash:'11321c9c48bd934b3ccf2b2dab444cdea21db250294afa468304eb114294db82'
      }
    },
    rejected: {
      '413ed363bb006775941379611727d0ade474d0905a0ac32f50dc93971cb6113a':
        'Olo is compressed vertically in the final six cells. Redraw sleep-02 with a clear lower margin.',
      '1430782fbf3bde41adeaaca68e0e083113f98fa38b9ad7060735d07b1a3c3965':
        'The lower edge of look_up-02 cuts through all six hover glows. Leave a clear lower gutter.'
    },
    walk: {sheets: {'walk-01': {matte: 'ivory'}}},
    run: {sheets: {'run-01': {matte: 'ivory'}}},
    pull_up: {sheets: {'pull_up-01': {alphaFloor:174}}},
    peek_over: {...lastSwing(22,36),sheets: {'peek_over-01': {alphaFloor:154}}},
    crawl: lastSwing(14,24),
    // The opening drawing's mitten is tucked in. Register to the wall
    // line just beyond it, keeping the shell under the suspended leaf.
    climb_down: {...settle(8,24),contacts:{0:[185,223]}},
    // Tilt down for the dive, let the leaf trail up and over, and tip
    // upright again before the drawn squash and rebound.
    descend: {anchor:'float',...reach(4,4,36),sheets:{'descend-01':{matte:'ivory',alphaFloor:196}}},
    wake_stretch: {...reach(16),sheets: {'wake_stretch-02': {dx:-6,dy:-16}}},
    star_trail: reach(14),
    sketch: {sheets:{'sketch-02':{dy:8}}},
    // Keep the gold flash on the leaf clear of its rectangular white matte.
    look_up: {...reach(10),sheets:{'look_up-01':{matte:'ivory',alphaFloor:121}}},
    // Unfold the map, tip it up to the light, then turn and trace the route.
    check_map: {sequence:arc(0,12,[...arc(12,30),...arc(30,60)]),
      sheets:{'check_map-02':{dx:9}}},
    toe_tap: {...reach(6,4,36),sheets: {'toe_tap-02': {dy:-18}}},
    // Complete the side stretch, return through upright, then reach
    // overhead. The second sheet sits lower on the canvas.
    stretch_arms: {sequence:[...arc(0,36),...arc(0,36).map(i=>71-i)],
      sheets: {'stretch_arms-02': {dy:-34}}},
    ledge_dangle: lastSwing(38),
    pout: settle(12,36),
    hands_on_hips: settle(12),
    read: settle(6,72),
    // Separate the mittens as Olo floats back down for the second clap.
    overhead_clap: reach(12,0,36),
    alternate_idle: {...reach(6,6,48),sheets: {'alternate_idle-02': {dx:-6,dy:12}}},
    // Turn far enough to show the badge, then rotate back to meet the
    // three-quarter view where Olo polishes it.
    check_badge: {...reach(4,0,48),sheets: {'check_badge-02': {dy:16}}},
    tie_scarf: {...settle(14,96),sheets: {'tie_scarf-02': {dy:8}}},
    strut: {sheets: {'strut-01': {start:1}}},
    // Follow the light, then tip upright as the star bursts.
    daydream: {...reach(6,0,36),sheets:{'daydream-02':{dx:6}}},
    // Keep the bubble at matching size as Olo starts to swallow it.
    theme_feast: reach(20,4,36),
    check_phone: {...reach(10),sheets: {'check_phone-02': {dy:6}}},
    wink: {sheets: {'wink-01': {alphaFloor:215,matte:'ivory'}}},
    surprised: {sheets: {'surprised-01': {alphaFloor:218,matte:'ivory'}}},
    // Olo rocks onto each hand in turn. Match the poses where the
    // mittens just reach the floor, then end in the upright hover.
    recline: {sequence:arc(0,4,[...arc(4,36),...downAndUp(36)])},
    // Two front-to-back arcs were drawn on the spin page. Pair their
    // corresponding views before the single return through the profile.
    spin: {sequence:[
      0,24,1,25,35,2,26,3,27,4,28,5,29,6,30,8,31,7,32,9,33,10,34,
      ...from(11,23)
    ]},
    lie_back: {...reach(6,4,36),sheets:{'lie_back-01': {alphaFloor:116}}},
    sprawl: {sequence:[...arc(0,30),...from(30,59)],
      sheets:{'sprawl-02': {dy:-43}}},
    sit_crossed: reach(10,2),
    theme_power: {sheets: {'theme_power-02': {alphaFloor:95}}},
    // The floating shell bobs, but the keys stay on the desk.
    typing: {anchor:'ground'},
    typing_4: {sheets: {'typing_4-01': {alphaFloor:150}}},
    // The opening row clips the tip of Olo's leaf on the far right. Use
    // six clean rows here and all seven rows in the next two takes.
    dance: {sheets:{
      'dance-01': {rows:6,count:36,region:[195,1354],firstIndex:6,
        sourceHash:'d178a8e29f6ac3bcc553c00f27c1fc1c8c8cf2a74f18c979612b1a935eaf117c'},
      'dance-02': {count:42}, 'dance-03': {count:42}
    }},
    yawn: {sequence:[...from(0,16),17,19,21,23,25,26,24,22,20,18,...from(27,53)]},
    // The third take includes its own anticipation and settling drawings.
    // Move them around the planet cue to preserve its appearance and orbit.
    theme_ultimate: {sequence: [
      ...from(0,59), ...from(96,100), ...from(60,95), ...from(101,135),
      ...from(146,191), ...from(136,145)
    ]},
    // The second page of Olo's bob has a higher printed baseline.
    idle: {sheets: {'idle-01': {alphaFloor: 192}, 'idle-02': {dx: -4, dy: 26, scale: 1.0647}}}
  }
}
