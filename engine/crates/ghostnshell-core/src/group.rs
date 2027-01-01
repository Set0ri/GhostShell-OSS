//! The host reports geometry, available artwork and input ownership. Decisions
//! contain indices into that one observation, never global actor IDs or handles.
use serde_json::{json, Value};
use std::sync::OnceLock;

pub const RELAY_BEAT: f32 = 1.05;
pub const STACK_SECONDS: f32 = 5.2;
pub const MAX_MEMBERS: usize = 4;
pub fn heading(x: f64, screen_width: f64) -> f64 {
    if x < screen_width * 0.5 {
        1.0
    } else {
        -1.0
    }
}

fn catalog() -> &'static Value {
    static DATA: OnceLock<Value> = OnceLock::new();
    DATA.get_or_init(|| {
        serde_json::from_str(include_str!("../../../../shared/behavior/groups.json"))
            .expect("group catalog")
    })
}
fn list(v: &Value) -> &[Value] {
    v.as_array().map_or(&[], Vec::as_slice)
}
fn text(v: &Value) -> &str {
    v.as_str().unwrap_or_default()
}
fn num(v: &Value) -> f64 {
    v.as_f64().unwrap_or_default()
}
fn x(a: &Value) -> f64 {
    num(&a["x"])
}
fn width(a: &Value) -> f64 {
    a["width"].as_f64().unwrap_or(100.0).max(1.0)
}
fn left(a: &Value) -> f64 {
    num(&a["left"])
}
fn right(a: &Value) -> f64 {
    a["right"].as_f64().unwrap_or(1800.0).max(left(a))
}
fn has(a: &Value, role: &str) -> bool {
    list(&a["roles"]).iter().any(|r| r == role)
}
fn gesture(a: &Value) -> Option<&'static str> {
    ["wave", "cheer", "sit"].into_iter().find(|r| has(a, r))
}

fn peers(p: &Value, a: &[Value]) -> Vec<usize> {
    let Some(anchor) = a.first() else {
        return vec![];
    };
    if anchor["busy"] == true || p["off"] == true || num(&p["remaining"]) > 0.0 {
        return vec![];
    }
    // A phone stage may grant a smaller radius than a full desktop.
    let reach = p["reach"].as_f64().unwrap_or(3.5 * width(anchor));
    let tolerance = p["tolerance"].as_f64().unwrap_or(f64::INFINITY);
    let distance = |i: usize| (x(&a[i]) - x(anchor)).abs();
    let mut ids: Vec<_> = (1..a.len())
        .filter(|&i| {
            let other = &a[i];
            other["busy"] != true
                && other["surface"] == anchor["surface"]
                && distance(i) < reach
                && (num(&other["y"]) - num(&anchor["y"])).abs() < tolerance
                && other["energy"].as_f64().unwrap_or(1.0) > 0.25
                && other["drive"].as_f64().unwrap_or(1.0) > 0.15
                && gesture(other).is_some()
        })
        .collect();
    // Prefer a new partner among reachable peers, then the closest one.
    ids.sort_by(|&i, &j| {
        (a[i]["recentPartner"] == true)
            .cmp(&(a[j]["recentPartner"] == true))
            .then_with(|| distance(i).total_cmp(&distance(j)))
    });
    ids
}

fn social(p: &Value, a: &[Value]) -> Value {
    let mut selected = peers(p, a);
    if selected.is_empty() {
        return Value::Null;
    }
    let cooldown = if p["frequent"] == true { 25.0 } else { 55.0 };
    let first = selected[0];
    if p["kind"] == "greet" {
        return json!({"index":first,"gesture":gesture(&a[first]),"right":x(&a[first])<x(&a[0]),"cooldown":cooldown});
    }
    let draw = |i: usize| p["draws"][i].as_f64().unwrap_or(1.0);
    if draw(0) < 0.5 {
        // A nearer companion may lack the shared drawing. Search before
        // truncating the cast for a group gesture.
        if let Some(&peer) = selected.iter().find(|&&i| {
            (x(&a[i]) - x(&a[0])).abs() < width(&a[0]) && !list(&a[i]["duets"]).is_empty()
        }) {
            let duets = list(&a[peer]["duets"]);
            let i = (draw(1) * duets.len() as f64) as usize;
            return json!({"mode":"duet","id":duets[i.min(duets.len()-1)],"cooldown":cooldown,"members":[0,peer]});
        }
    }
    selected.truncate(MAX_MEMBERS - 1);
    selected.insert(0, 0);
    let all = |role: &str| selected.iter().all(|&i| has(&a[i], role));
    let major = p["major"] == true
        && draw(2) < 0.4
        && ["walk", "sit", "jump", "cheer"].iter().all(|r| all(r))
        && selected
            .iter()
            .all(|&i| (x(&a[i]) - x(&a[0])).abs() < 1.5 * (width(&a[i]) + width(&a[0])));
    let sit = draw(4) < 0.4 && all("sit");
    let mode = if major {
        let mut games = vec!["stack", "leapfrog"];
        if p["races"] == true && all("run") {
            games.push("race");
        }
        games.retain(|&game| p["lastMajor"] != game);
        // Pairs can use the unused sit draw too. Keep the existing group
        // selector (including the inclusive upper endpoint) for larger casts.
        let roll = if selected.len() == 2 {
            (draw(3) + draw(4)).fract()
        } else {
            draw(3)
        };
        games[((roll * games.len() as f64) as usize).min(games.len() - 1)]
    } else if !sit && selected.len() == 2 && all("walk") && all("run") && draw(5) < 0.5 {
        "follow"
    } else {
        "gesture"
    };
    let (l, r) = if x(&a[0]) <= x(&a[first]) {
        (0, first)
    } else {
        (first, 0)
    };
    let forward = right(&a[r]) - x(&a[r]) > x(&a[l]) - left(&a[l]);
    let roles: Vec<_> = selected
        .iter()
        .map(|&i| {
            let role = if sit {
                "sit"
            } else {
                gesture(&a[i]).unwrap_or("idle")
            };
            json!({"role":role,"right":x(&a[i])<x(&a[if i==0{first}else{0}])})
        })
        .collect();
    json!({"mode":mode,"members":selected,"roles":roles,"major":major,"right":forward,"leader":if forward{r}else{l},
        "duration":if major{6.5}else{4.0},"cooldown":cooldown})
}

fn pair_key(a: &[Value]) -> String {
    let mut ids = [text(&a[0]["name"]), text(&a[1]["name"])];
    ids.sort_unstable();
    ids.join("+")
}
fn pair_options(p: &Value, a: &[Value]) -> Vec<Value> {
    if a.len() != 2 || a.iter().any(|v| text(&v["name"]).is_empty()) {
        return vec![];
    }
    let data = catalog();
    let pair = pair_key(a);
    let matched = list(&data["matched"]).iter().any(|m| m == &pair) && p["couples"] != false;
    let mut result = Vec::new();
    for id in list(&data["order"]).iter().map(text) {
        let couple = data["couples"][id].is_string();
        let candidate = if couple {
            id
        } else if p["scenes"] == false {
            ""
        } else {
            text(&data["scenes"][&pair][id])
        };
        let joint = !candidate.is_empty() && a.iter().all(|v| has(v, candidate));
        let individual = pair == "hex_sheriff+impact_brawler"
            && matches!(id, "couple_sit_together" | "couple_dance");
        if couple && !individual && !(matched && joint) {
            continue;
        }
        let label = &data[if couple { "couples" } else { "common" }][id];
        result.push(json!({"id":id,"label":label,"joint":joint.then_some(candidate)}));
    }
    result
}

fn pair(p: &Value, a: &[Value]) -> Value {
    let Some(choice) = pair_options(p, a).into_iter().find(|v| v["id"] == p["id"]) else {
        return Value::Null;
    };
    let data = catalog();
    let id = text(&choice["id"]);
    let w = (width(&a[0]) + width(&a[1])) * 0.5;
    let mid = (x(&a[0]) + x(&a[1])) * 0.5;
    let dir = heading(mid - left(&a[0]), right(&a[0]) - left(&a[0]));
    let joint = choice["joint"].as_str();
    let space = if joint.is_some() {
        0.0
    } else if id == "couple_sit_together" {
        0.27 * w
    } else {
        0.45 * w
    };
    let center = mid.min(right(&a[1]) - space).max(left(&a[0]) + space);
    let origin = [
        (center - space).clamp(left(&a[0]), right(&a[0])),
        (center + space).clamp(left(&a[1]), right(&a[1])),
    ];
    let mut beats = Vec::new();
    if let Some(key) = joint {
        beats.push(json!({"duration":4,"keys":[key,key],"right":[true,false]}));
    } else {
        for (index, beat) in list(&data["beats"][id]).iter().enumerate() {
            let mut keys = Vec::new();
            for (i, actor) in a.iter().enumerate() {
                let Some(key) = list(&data["poses"][text(&beat[i + 1])])
                    .iter()
                    .find(|k| has(actor, text(k)))
                else {
                    return Value::Null;
                };
                keys.push(key);
            }
            let facing = if index == 1 && id == "duo_sortie" {
                [dir > 0.0; 2]
            } else {
                [true, false]
            };
            beats.push(json!({"duration":beat[0],"keys":keys,"right":facing}));
        }
    }
    if beats.is_empty() {
        return Value::Null;
    }
    json!({"joint":joint,"width":w,"heading":dir,"origin":origin,"beats":beats,
      "motion":match id{"duo_sortie"=>1,"couple_dance"=>2,_=>0}})
}

// Stage selection is independent of view opacity, sprite decoding and dialogue UI.
fn stage(p: &Value, a: &[Value]) -> Value {
    let key = text(&p["scene"]);
    let entries = list(&catalog()["stages"][key]);
    if entries.is_empty() || a.len() != if key == "trio" { 3 } else { 2 } {
        return Value::Null;
    }
    let i = p["index"].as_u64().unwrap_or_default() as usize;
    let i = p["override"]
        .as_u64()
        .map(|v| v as usize)
        .filter(|&n| n < entries.len())
        .unwrap_or(i);
    let requested = text(&p["action"]).trim().to_lowercase();
    let selected = entries.iter().find(|e| e["action"] == requested);
    let item = selected.unwrap_or(&entries[i % entries.len()]);
    let next = if selected.is_some() {
        i
    } else {
        (i % entries.len() + 1) % entries.len()
    };
    let mid = (a.iter().map(x).sum::<f64>() / a.len() as f64).round();
    let mut flip = p["flip"] == true;
    let mut cues = vec![];
    for (n, actor) in a.iter().enumerate() {
        let sign = if n == 0 { -1.0 } else { 1.0 };
        let action = text(&item["action"]);
        let (gap, face, ground, options) = match action {
            "orbi_binary_orbit" => (42.0, n == 0, false, json!({"vx":-sign*3.2,"vy":-9})),
            "orbi_sync_dash" => {
                let d = heading(mid, num(&p["screen"]));
                (27.0, d > 0.0, false, json!({"vx":d*7.4}))
            }
            "orbi_raincloud_comfort" => (
                29.0,
                n == 0,
                true,
                json!({"orbiGif":if (n==1)==flip{"cry.gif"}else{"hello.gif"}}),
            ),
            "orbi_snow_day_play" => (34.0, n == 0, true, json!({})),
            _ if key == "orbi" => (29.0, n == 0, true, json!({})),
            _ => (0.0, false, true, json!({})),
        };
        cues.push(json!({"x":(mid+gap*sign).clamp(left(actor),right(actor)),"right":face,"ground":ground,"options":options}));
    }
    if item["action"] == "orbi_raincloud_comfort" {
        flip = !flip
    }
    json!({"stage":item,"hold":if key=="couple"{8000}else{0},"bounce":if item["action"]=="orbi_confetti_cheer"{-5.5}else{0.0},"next":next,"x":mid,"flip":flip,"cues":cues})
}

fn game(p: &Value, actors: &[Value]) -> Value {
    let kind = text(&p["kind"]);
    let mut ids: Vec<_> = (0..actors.len())
        .filter(|&i| actors[i]["busy"] != true)
        .take(MAX_MEMBERS)
        .collect();
    if ids.len() < 2 {
        return Value::Null;
    }
    let screen = p["screen"].as_f64().unwrap_or(1800.0);
    let center = ids.iter().map(|&i| x(&actors[i])).sum::<f64>() / ids.len() as f64;
    let mut dir = heading(
        if kind == "stack" {
            x(&actors[ids[0]])
        } else {
            center
        },
        screen,
    );
    let mut cues = vec![];
    let mut timers = vec![];
    match kind {
        "toss" | "chill" => {
            let right = x(&actors[ids[0]]) <= x(&actors[ids[1]]);
            return if kind == "toss" {
                json!({"right":right,"vx":if right{12}else{-12},"vy":-14,"action":"cheer"})
            } else {
                json!({"right":right,"hold":35000,"actions":["SitAndDangleLegs","SitWithLegsDown"]})
            };
        }
        "stack" => {
            for (tier, &i) in ids.iter().enumerate() {
                cues.push(
                    json!({"index":i,"tier":tier,"top":tier+1==ids.len(),"layer":100+tier,
                    "ms":(STACK_SECONDS*1000.0).round() as u32,"hold":6200}),
                );
            }
        }
        "race" => {
            for (lane, &i) in ids.iter().enumerate() {
                let speed = 6.4
                    + if lane == 0 { 0.9 } else { lane as f64 * 0.25 }
                    + num(&p["draws"][lane]).clamp(0.0, 1.0) * 0.6;
                cues.push(json!({"index":i,"speed":speed,"vx":speed*dir}));
            }
            timers.push(2500);
        }
        "finish" => {
            let d = num(&p["dir"]).signum();
            let mut best = ids[0];
            for &i in &ids[1..] {
                let progress = (x(&actors[i]) - x(&actors[best])) * d;
                if progress > 4.0
                    || (progress.abs() <= 4.0
                        && num(&actors[i]["vx"]).abs() > num(&actors[best]["vx"]).abs())
                {
                    best = i
                }
            }
            return json!({"winner":best,"members":ids});
        }
        "leapfrog" => {
            ids.sort_by(|&l, &r| (dir * x(&actors[l])).total_cmp(&(dir * x(&actors[r]))));
            let start = (center - dir * (ids.len() - 1) as f64 * 39.0)
                .round()
                .min(screen - 260.0)
                .max(40.0);
            for (lane, &i) in ids.iter().enumerate() {
                let at = if p["auto"] == true {
                    x(&actors[i])
                } else {
                    start + dir * lane as f64 * 78.0
                };
                cues.push(
                    json!({"index":i,"x":at.clamp(left(&actors[i]),right(&actors[i])),"hold":4600}),
                );
            }
            timers.extend((1..=3).map(|beat| (RELAY_BEAT * 1000.0 * beat as f32).round() as u32));
        }
        "hop" => {
            dir = num(&p["dir"]).signum();
            let front = &actors[*ids
                .iter()
                .max_by(|&&i, &&j| (x(&actors[i]) * dir).total_cmp(&(x(&actors[j]) * dir)))
                .unwrap()];
            if (dir > 0.0 && x(front) >= right(front) - 170.0)
                || (dir < 0.0 && x(front) <= left(front) + 170.0)
            {
                dir = -dir
            }
            ids.sort_by(|&l, &r| (dir * x(&actors[l])).total_cmp(&(dir * x(&actors[r]))));
            for &i in &ids {
                let vault = i == ids[0];
                cues.push(json!({"index":i,"action":if vault{"jump"}else{"Sit"},"vx":if vault{dir*6.8}else{0.0},"vy":if vault{-12.5}else{0.0},"hold":2600}));
            }
        }
        _ => return Value::Null,
    }
    json!({"dir":dir,"center":center,"cues":cues,"timers":timers})
}

fn members(p: &Value, a: &[Value]) -> Vec<usize> {
    let seeds = if p["near"] == true { 2.min(a.len()) } else { 0 };
    let center = a.iter().take(seeds).map(x).sum::<f64>() / seeds.max(1) as f64;
    let radius = p["radius"].as_f64().unwrap_or(280.0);
    let distance = |i: usize| (x(&a[i]) - center).abs();
    let mut ids: Vec<_> = (0..a.len())
        .filter(|&i| a[i]["busy"] != true && (seeds == 0 || i < seeds || distance(i) <= radius))
        .collect();
    if seeds > 0 {
        ids.sort_by(|&i, &j| match (i < seeds, j < seeds) {
            (true, _) | (_, true) => i.cmp(&j),
            _ => distance(i).total_cmp(&distance(j)),
        });
    }
    ids.truncate(MAX_MEMBERS);
    ids
}

fn interaction(p: &Value) -> &'static str {
    let roll = num(&p["draw"]);
    match () {
        _ if p["couple"] == true && roll < 0.65 => "couple",
        _ if p["duo"] == true && roll < 0.7 => "duo",
        _ if p["twins"] == true && roll < 0.72 => "twins",
        _ if roll < 0.18 => "stack",
        _ if roll < 0.36 => "leapfrog",
        _ if roll < 0.54 => "race",
        _ if roll < 0.7 => "toss",
        _ if roll < 0.85 => "chill",
        _ => "chat",
    }
}

fn cast(p: &Value, actors: &[Value]) -> Value {
    let mut indices = vec![];
    let origin = actors.iter().find(|a| a["origin"] == true);
    for role in text(&p["requested"]).chars() {
        let matches = |a: &&Value| {
            text(&a["role"]) == role.to_string()
                && !(p["auto"] == true && a["unavailable"] == true)
                && origin.is_none_or(|o| o["role"] != a["role"] || a["origin"] == true)
        };
        let score = |a: &Value| {
            let Some(o) = origin else { return 0.0 };
            if a["sameFloor"] == false {
                return f64::INFINITY;
            }
            (x(o) - x(a)).abs() + if a["busy"] == true { 1e6 } else { 0.0 }
        };
        let Some((index, _)) = actors
            .iter()
            .enumerate()
            .filter(|(_, a)| matches(a))
            .min_by(|(_, a), (_, b)| score(a).total_cmp(&score(b)))
        else {
            return json!([]);
        };
        indices.push(index);
    }
    json!(indices)
}

fn story(p: &Value) -> Value {
    let data = &catalog()["story"];
    let pair = list(&data["pair"]);
    let trio = list(&data["trio"]);
    let mut i = (p["pair"].as_u64().unwrap_or_default() as usize).min(pair.len());
    let mut j = (p["trio"].as_u64().unwrap_or_default() as usize).min(trio.len());
    if p["complete"].is_string() {
        if pair.get(i) == p.get("complete") {
            i += 1
        } else if i == pair.len() && trio.get(j) == p.get("complete") {
            j += 1
        }
    }
    json!({"pair":i,"trio":j,"next":pair.get(i).or_else(||trio.get(j)),
        "wait":if p["complete"].is_string(){24000}else{10000}})
}

// A tap and an autonomous encounter use the same catalog of partner actions.
fn sync_action(p: &Value) -> Value {
    let action = text(&p["id"]);
    let data = catalog();
    let index = list(&data["stages"]["couple"])
        .iter()
        .position(|e| e["action"] == action);
    let mut partner = None;
    for (prefix, roles) in [
        ("duo_kallen_zero_", ["kallen", "zero"]),
        ("duo_kallen_cc_", ["kallen", "cc"]),
        ("duo_cc_zero_", ["cc", "zero"]),
    ] {
        if action.starts_with(prefix) {
            if let Some(index) = roles.iter().position(|r| *r == text(&p["role"])) {
                partner = Some(roles[1 - index]);
            }
        }
    }
    json!({"couple":index,"partner":partner,"duel":data["duels"][action]})
}

fn proximity(p: &Value, a: &[Value]) -> Value {
    let now = num(&p["now"]);
    let ready = |actor: &Value| num(&actor["last"]) <= 0.0 || now - num(&actor["last"]) > 10_000.0;
    if a.iter().any(|c| c["busy"] == true) {
        return Value::Null;
    }
    if let [first, second, third] = a {
        let last = num(&p["last"]);
        let span = |key: &str| {
            let (a, b, c) = (num(&first[key]), num(&second[key]), num(&third[key]));
            a.max(b).max(c) - a.min(b).min(c)
        };
        return json!(
            span("x") < 220.0
                && span("y") < 90.0
                && (last == 0.0 || (now - last > 12_000.0 && a.iter().all(ready)))
        );
    }
    let [first, second] = a else {
        return Value::Null;
    };
    let dx = x(second) - x(first) + (width(second) - width(first)) * 0.5;
    let size = (width(first) + width(second)) * 0.5;
    if dx.abs() >= (size * 1.83).max(70.0)
        || !(a.iter().any(|c| num(&c["last"]) <= 0.0) || a.iter().all(ready))
    {
        return Value::Null;
    }
    let bump = dx.abs() < size * 0.84
        && p["zen"] != true
        && first["facing"] == (dx > 0.0)
        && second["facing"] != (dx > 0.0);
    json!({"bump":bump,"a":dx<0.0,"b":dx>0.0})
}

fn partners(actors: &[Value]) -> Value {
    let Some(first) = actors.first() else {
        return json!([]);
    };
    if first["busy"] == true || text(&first["name"]).is_empty() {
        return json!([]);
    }
    let mut ids: Vec<_> = (1..actors.len())
        .filter(|&i| {
            let c = &actors[i];
            c["busy"] != true && !text(&c["name"]).is_empty()
        })
        .collect();
    let distance = |i: usize| (x(&actors[i]) - x(first)).abs();
    ids.sort_by(|&a, &b| distance(a).total_cmp(&distance(b)));
    json!(ids)
}

pub fn plan(p: &Value) -> Value {
    let a = list(&p["actors"]);
    if a.len() > 128 {
        return Value::Null;
    }
    match text(&p["kind"]) {
        "sync" => sync_action(p),
        "proximity" => proximity(p, a),
        "partners" => partners(a),
        "paths" => catalog()["story"].clone(),
        "peers" => json!(peers(p, a)),
        "social" | "greet" => social(p, a),
        "options" => json!(pair_options(p, a)),
        "pair" => pair(p, a),
        "pairAction" => json!(list(&catalog()["order"]).contains(&p["id"])),
        "interact" => json!(interaction(p)),
        "members" => json!(members(p, a)),
        "cast" => cast(p, a),
        "story" => story(p),
        "stage" => stage(p, a),
        _ => game(p, a),
    }
}

#[cfg(target_arch = "wasm32")]
mod bridge {
    use std::cell::RefCell;
    const CAP: usize = 128 * 1024;
    thread_local! { static BUFFER: RefCell<[u8;CAP]>=const {RefCell::new([0;CAP])}; }
    #[no_mangle]
    pub extern "C" fn group_buffer() -> *mut u8 {
        BUFFER.with(|b| b.borrow_mut().as_mut_ptr())
    }
    #[no_mangle]
    pub extern "C" fn group_capacity() -> usize {
        CAP
    }
    #[no_mangle]
    pub extern "C" fn group_plan(len: usize) -> usize {
        if len > CAP {
            return 0;
        }
        BUFFER.with(|b| {
            let mut bytes = b.borrow_mut();
            let Ok(request) = serde_json::from_slice(&bytes[..len]) else {
                return 0;
            };
            let mut out = &mut bytes[..];
            if serde_json::to_writer(&mut out, &super::plan(&request)).is_err() {
                return 0;
            }
            CAP - out.len()
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn social_requires_a_free_partner_on_the_same_surface() {
        let mut p = json!({"kind":"greet","reach":100,"actors":[{"x":30},{"x":32,"roles":["wave"],"busy":true},{"x":55,"roles":["sit"]},{"x":27,"surface":1,"roles":["cheer"]}]});
        let r = plan(&p);
        assert_eq!(r["index"], 2);
        assert_eq!(r["gesture"], "sit");
        assert_eq!(r["cooldown"], 55.0);
        p["remaining"] = json!(1);
        assert!(plan(&p).is_null());
        p["remaining"] = json!(0);
        p["off"] = json!(true);
        assert!(plan(&p).is_null());
    }
    #[test]
    fn social_checks_all_duets_and_rotates_major_encounters() {
        let a = json!({"x":100, "width":60,"roles":["wave","walk","run","cheer","sit","jump"]});
        let mut p = json!({"kind":"social","actors":[a,a,a],"major":true,"draws":[0.1,0.2,0.1,0.5,0.2,0.3]});
        p["actors"][1]["x"] = json!(125);
        p["actors"][2]["x"] = json!(145);
        p["actors"][2]["duets"] = json!(["duo_pizza"]);
        assert_eq!(plan(&p)["members"], json!([0, 2]));
        p["actors"][2]["busy"] = json!(true);
        let first = plan(&p);
        assert_eq!(first["major"], true);
        p["lastMajor"] = first["mode"].clone();
        let next = plan(&p);
        assert_eq!(next["major"], true);
        assert_ne!(first["mode"], next["mode"]);
        p["actors"][1]["roles"] = json!(["wave"]);
        assert_eq!(plan(&p)["mode"], "gesture");
        p["actors"][1]["surface"] = json!("other");
        assert!(plan(&p).is_null());
    }

    #[test]
    fn games_honor_ownership_and_direction() {
        let mut p =
            json!({"kind":"race","screen":900,"actors":[{"busy":true},{"x":800},{"x":770}]});
        let r = plan(&p);
        assert_eq!(r["dir"], -1.0);
        assert_eq!(r["cues"][0]["index"], 1);
        p["kind"] = json!("finish");
        p["dir"] = r["dir"].clone();
        assert_eq!(plan(&p)["winner"], 2);
        p["actors"][2]["busy"] = json!(true);
        assert!(plan(&p).is_null());
    }
}
