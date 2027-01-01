//! One decision at an animation boundary. Returning the proposed memory with the
//! plan lets a host discard an interrupted reply without advancing any cooldown.
use super::{rpc_ok, rpc_typed_err, RpcErrorCode};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::LazyLock;

type Sequence = Vec<String>;
type Map<T> = BTreeMap<String, T>;

#[derive(Deserialize)]
struct Family {
    id: String,
    variants: Vec<Sequence>,
    weight: f64,
    cooldown: f64,
    seconds: [f64; 2],
}

#[derive(Deserialize)]
struct Policy {
    version: u32,
    profiles: Map<Vec<f64>>,
    temperature: f64,
    families: Vec<Family>,
}

const SOURCE: &str = include_str!("../../../../../shared/behavior/policy.json");

pub(super) fn info(id: Value) -> Value {
    // Serve the same policy the selector was compiled against.
    let mut spec: Value = serde_json::from_str(SOURCE).expect("built-in body policy");
    spec["runtime"] = json!("rust");
    spec["protocol"] = json!(1);
    rpc_ok(id, spec)
}

static POLICY: LazyLock<Policy> = LazyLock::new(|| {
    let policy: Policy = serde_json::from_str(SOURCE).expect("built-in body policy");
    assert_eq!(policy.version, 1);
    assert!(policy.temperature > 0.0 && policy.profiles.contains_key("balanced"));
    assert!(policy
        .profiles
        .values()
        .all(|row| row.len() == policy.families.len()));
    policy
});

#[derive(Deserialize, Default, Serialize)]
#[serde(default)]
struct Memory {
    ready: Map<f64>,
    recent: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Input {
    version: u32,
    profile: String,
    clips: BTreeSet<String>,
    now: f64,
    // Family, duration, drive preference and sequence. No hidden RNG or wall clock.
    draws: [f64; 4],
    #[serde(default)]
    memory: Memory,
    #[serde(default)]
    sequences: Map<Vec<Sequence>>,
    #[serde(default)]
    surfaces: bool,
    #[serde(default)]
    peers: bool,
    #[serde(default)]
    cursor: bool,
    #[serde(default)]
    quiet: bool,
    drives: Option<Map<f64>>,
    hint: Option<String>,
    perch_bias: Option<f64>,
    #[serde(default)]
    trace: bool,
}

impl Input {
    fn drive(&self, name: &str, fallback: f64) -> f64 {
        self.drives
            .as_ref()
            .and_then(|d| d.get(name))
            .copied()
            .unwrap_or(fallback)
            .clamp(0.0, 1.0)
    }

    fn bias(&self, id: &str) -> f64 {
        let energy = self.drive("energy", 0.8);
        let curiosity = self.drive("curiosity", 0.5);
        let weight = match id {
            "idle" if self.quiet => 2.6,
            "rest" if self.drives.is_some() => {
                (if self.quiet { 2.0 } else { 1.0 }) * (2.0 - energy * 1.5)
            }
            "explore" if self.quiet => 0.18,
            "explore" if self.drives.is_some() => energy + 0.3,
            "habit" | "curious" => 0.5 + curiosity,
            "perch" => self
                .perch_bias
                .unwrap_or_else(|| {
                    if self.drives.is_some() {
                        (if self.quiet { 0.55 } else { 1.0 }) * (0.65 + curiosity)
                    } else {
                        1.0
                    }
                })
                .clamp(0.0, 2.0),
            "social" => 0.5 + self.drive("socialDrive", 0.5),
            _ => 1.0,
        };
        // A model hint can only bias a legal family. It cannot grant an ability.
        if matches!(id, "habit" | "explore" | "rest" | "social") && self.hint.as_deref() == Some(id)
        {
            weight * 1.7
        } else {
            weight
        }
    }

    fn favored(&self, seq: &[String]) -> bool {
        seq.iter().any(|key| match key.as_str() {
            "drink" | "theme_eat" => self.drive("appetite", 0.5) > 0.65,
            "jump" | "giggle" | "run" => self.drive("playfulness", 0.5) > 0.7,
            "yawn" | "sleep" | "recline" => self.drive("energy", 0.8) < 0.3,
            _ => false,
        })
    }

    fn variants<'a>(&'a self, family: &'a Family) -> Vec<&'a Sequence> {
        let extra = self
            .sequences
            .get(&family.id)
            .into_iter()
            .flatten()
            .take(32)
            .filter(|seq| {
                matches!(family.id.as_str(), "rest" | "habit" | "explore")
                    && (1..=6).contains(&seq.len())
                    && !seq.iter().any(|role| {
                        matches!(
                            role.as_str(),
                            "climb"
                                | "pull_up"
                                | "ledge_dangle"
                                | "push_window"
                                | "pull_window"
                                | "peek"
                                | "peek_over"
                        )
                    })
            });
        family
            .variants
            .iter()
            .chain(extra)
            .filter(|seq| seq.iter().all(|role| self.clips.contains(role)))
            .collect()
    }
}

fn plan(mut input: Input) -> Value {
    let policy = &*POLICY;
    let profile = policy
        .profiles
        .get(&input.profile)
        .unwrap_or(&policy.profiles["balanced"]);
    let mut total = 0.0;
    let mut pool = Vec::with_capacity(policy.families.len());
    let mut trace = Vec::new();
    for (f, multiplier) in policy.families.iter().zip(profile) {
        let id = f.id.as_str();
        let remaining =
            (input.memory.ready.get(id).copied().unwrap_or_default() - input.now).max(0.0);
        let variants = input.variants(f);
        let reason = match id {
            _ if *multiplier == 0.0 => "still",
            _ if remaining > 0.0 => "cooldown",
            _ if variants.is_empty() => "missing artwork",
            "perch" if !input.surfaces => "no safe ledge",
            "social" if !input.peers || input.quiet => "no free partner",
            "curious" if !input.cursor || input.quiet => "cursor unavailable",
            _ => "",
        };
        let weight = if reason.is_empty() {
            (f.weight * multiplier * input.bias(id)).powf(1.0 / policy.temperature)
        } else {
            0.0
        };
        if weight > 0.0 {
            total += weight;
            pool.push((total, f, variants));
        }
        if input.trace {
            trace.push((id, weight, reason, remaining));
        }
    }
    let [draw, duration, favor, variant] = input.draws;
    let Some((_, f, mut candidates)) = pool.into_iter().find(|row| draw * total < row.0) else {
        return Value::Null;
    };
    let fresh = |seq: &&Sequence| !input.memory.recent.contains(&seq.join("/"));
    if candidates.iter().any(fresh) {
        candidates.retain(fresh);
    } else if let Some(last) = input.memory.recent.first() {
        // A small repertoire may fit entirely in recent memory. In that
        // case keep the alternatives to the immediately preceding routine.
        let different = |seq: &&Sequence| &seq.join("/") != last;
        if candidates.iter().any(different) {
            candidates.retain(different);
        }
    }
    if favor < 0.66 && candidates.iter().any(|seq| input.favored(seq)) {
        candidates.retain(|seq| input.favored(seq));
    }
    let seq = candidates[(variant * candidates.len() as f64) as usize].clone();
    let seconds = f.seconds[0] + duration * (f.seconds[1] - f.seconds[0]);
    input.memory.ready.retain(|_, until| *until > input.now);
    input
        .memory
        .ready
        .insert(f.id.clone(), input.now + f.cooldown);
    input.memory.recent.insert(0, seq.join("/"));
    input.memory.recent.truncate(3);
    let mut result =
        json!({"family": f.id, "sequence": seq, "duration": seconds, "memory": input.memory});
    if input.trace {
        result["trace"] = Value::Array(trace.into_iter().map(|(id, weight, reason, remaining)| json!({
            "id": id, "chance": (weight / total * 100.0).round() as u32, "reason": reason, "wait": remaining.ceil() as u64
        })).collect());
    }
    result
}

pub(super) fn decide(id: Value, params: &Value) -> Value {
    match Input::deserialize(params) {
        Ok(input)
            if input.version == POLICY.version
                && input.now >= 0.0
                && input.draws.iter().all(|v| (0.0..1.0).contains(v))
                && input.memory.recent.len() <= 3
                && input.clips.len() <= 1024 =>
        {
            rpc_ok(id, plan(input))
        }
        _ => rpc_typed_err(
            id,
            RpcErrorCode::InvalidParams,
            "Invalid runtime.plan v1 input",
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::host_runtime::{handle_method_mut, HostRuntime};

    fn request(clips: &[&str]) -> Value {
        json!({"version":1,"profile":"balanced","clips":clips,"now":0.0,
            "draws":[0.999,0.5,0.5,0.0],"trace":true})
    }

    #[test]
    fn replay_shared_fixtures() {
        let cases: Vec<Value> =
            serde_json::from_str(include_str!("../../../../../shared/behavior/fixtures.json"))
                .unwrap();
        for row in cases {
            let mut input = request(&[]);
            for key in ["profile", "clips", "surfaces", "peers"] {
                if !row[key].is_null() {
                    input[key] = row[key].clone();
                }
            }
            if let Some(key) = row["cooldown"].as_str() {
                input["memory"] = json!({"ready":{(key):1.0}});
            }
            input["draws"][0] = row["draw"].clone();
            let response = decide(json!(1), &input);
            assert_eq!(response["result"]["family"], row["expect"], "{row}");
            assert_eq!(response, decide(json!(1), &input));
        }
    }

    #[test]
    fn pack_steps_respect_freshness_capabilities_and_cooldowns() {
        let mut input = request(&["drink", "wave", "push_window"]);
        input["sequences"] =
            json!({"habit":[["drink","wave"],["drink","jump"],["push_window"],[]]});
        let first = decide(json!(1), &input);
        assert_eq!(first["result"]["sequence"], json!(["drink"]));
        input["memory"] = first["result"]["memory"].clone();
        assert_eq!(decide(json!(1), &input)["result"], Value::Null);
        input["now"] = json!(25);
        let fresh = decide(json!(1), &input);
        assert_eq!(fresh["result"]["sequence"], json!(["drink", "wave"]));
        assert_eq!(
            fresh["result"]["memory"]["recent"],
            json!(["drink/wave", "drink"])
        );
        input["clips"] = json!(["wave", "push_window"]);
        assert_eq!(decide(json!(1), &input)["result"], Value::Null);
    }

    #[test]
    fn a_small_repertoire_alternates_when_all_choices_are_recent() {
        let mut input = request(&["drink", "giggle"]);
        input["memory"] = json!({"recent":["drink","giggle"]});
        for _ in 0..10 {
            let result = decide(json!(1), &input);
            let last = &input["memory"]["recent"][0];
            assert_ne!(&result["result"]["sequence"][0], last);
            input["memory"]["recent"] = result["result"]["memory"]["recent"].clone();
        }
    }

    #[test]
    fn denied_targets_and_bad_inputs_fail_closed() {
        let mut input = request(&["idle", "wave", "jump", "sit", "walk"]);
        input["hint"] = json!("social");
        let result = decide(json!(1), &input);
        assert_eq!(result["result"]["family"], "explore");
        input["peers"] = json!(true);
        assert_eq!(decide(json!(1), &input)["result"]["family"], "social");
        input["quiet"] = json!(true);
        assert_eq!(decide(json!(1), &input)["result"]["family"], "explore");
        input["profile"] = json!("still");
        assert_eq!(decide(json!(1), &input)["result"]["family"], "idle");
        for (key, value) in [
            ("version", json!(0)),
            ("draws", json!([1, 0, 0, 0])),
            ("now", json!(-1)),
        ] {
            let mut invalid = input.clone();
            invalid[key] = value;
            assert_eq!(decide(json!(1), &invalid)["error"]["code"], -32602);
        }
    }

    #[test]
    fn snapshots_do_not_reschedule_notifications() {
        let mut host = HostRuntime::with_data_dir(800, 600, false, None, None);
        let actor = host.spawn_shell("aria", None, None);
        let bubble = &mut host.ensure_ui_state_machine(actor).bubble;
        bubble.unread_message_count = 1;
        bubble.ambient_needs_anchor = true;
        let before = bubble.clone();
        for method in ["engine.get_world_state", "engine.get_snapshots"] {
            handle_method_mut(json!(1), method, &json!({}), &mut host);
            assert_eq!(host.ensure_ui_state_machine(actor).bubble, before);
        }
        host.advance(1.0 / 60.0, 42.0);
        assert_eq!(
            host.ensure_ui_state_machine(actor)
                .bubble
                .ambient_peek_start,
            42.0
        );
    }
}
