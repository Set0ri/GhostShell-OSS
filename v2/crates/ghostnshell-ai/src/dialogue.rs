//! Offline replies and scene reactions. The host supplies observations and random
//! draws so replaying an event never requires a clock, a model or a screen capture.
use serde_json::{json, Value};
use std::sync::OnceLock;

fn catalog() -> &'static Value {
    static DATA: OnceLock<Value> = OnceLock::new();
    DATA.get_or_init(|| {
        serde_json::from_str(include_str!("dialogue.json")).expect("bundled dialogue")
    })
}

fn text(v: &Value) -> &str {
    v.as_str().unwrap_or_default()
}
fn list(v: &Value) -> &[Value] {
    v.as_array().map_or(&[], Vec::as_slice)
}

fn sample<'a>(pool: &'a Value, draw: &Value) -> &'a Value {
    let items = list(pool);
    let i = (draw.as_f64().unwrap_or_default() * items.len() as f64) as usize;
    items
        .get(i.min(items.len().saturating_sub(1)))
        .unwrap_or(&Value::Null)
}

fn chat(p: &Value, name: &str, paired: bool) -> Value {
    let model = text(&p["model"]);
    let mut reply = json!({"success":true, "modelUsed":model, "isLocalFallback":true});
    let message = if p["captured"] == true {
        reply["visionCaptured"] = json!(true);
        match text(&p["title"]) {
            "" => "Screen frame captured cleanly! Add a Gemini API key in Settings -> AI for full visual analysis of your desktop.".to_owned(),
            title => format!("Screen frame captured! I see \"{title}\" open right now. Add a Gemini API key in Settings -> AI for full visual analysis of what is on screen."),
        }
    } else {
        let data = catalog();
        let key = if let Some(id) = data["aliases"][name].as_str() {
            id.to_owned()
        } else if data["chat"][name].is_array() {
            name.to_owned()
        } else {
            format!("{name}_shimeji")
        };
        let pool = if paired && data["pairedChat"][&key].is_array() {
            &data["pairedChat"][&key]
        } else if data["chat"][&key].is_array() {
            &data["chat"][&key]
        } else {
            &data["defaultChat"]
        };
        text(sample(pool, &p["draw"]))
            .replace("{model}", model)
            .replace("{text}", text(&p["text"]))
    };
    reply["text"] = Value::String(message);
    reply
}

fn activity(p: &Value) -> &str {
    match text(&p["activity"]) {
        "" | "idle" if p["zen"] == true => "reading",
        "" if p["saliency"].as_f64().is_some_and(|s| s < 0.15) => "idle",
        "" => "coding",
        other => other,
    }
}

fn scene(p: &Value, name: &str, paired: bool) -> Value {
    let data = catalog();
    let activity = activity(p);
    let night = !(5..23).contains(&p["hour"].as_u64().unwrap_or(12));
    let persona = list(&data["personas"]).iter().find(|entry| {
        list(&entry["contains"])
            .iter()
            .any(|s| name.contains(text(s)))
            || list(&entry["exact"]).iter().any(|s| name == text(s))
    });
    let mut decision = match persona {
        None => sample(&data["generic"], &p["draw"]).clone(),
        Some(entry) => {
            let mut result = entry["base"].clone();
            for rule in list(&entry["rules"]) {
                if list(&rule["when"])
                    .iter()
                    .all(|condition| match text(condition) {
                        "night" => night,
                        "duo" => paired,
                        other => other == activity,
                    })
                {
                    if let (Some(dst), Some(fields)) =
                        (result.as_object_mut(), rule["set"].as_object())
                    {
                        dst.extend(fields.clone());
                    }
                }
            }
            result
        }
    };
    decision["activity_class"] = json!(activity);
    if p["userInitiated"] == true {
        let title = text(&p["title"]);
        if !title.is_empty() {
            let draw = p["ledgeDraw"].as_f64().unwrap_or_default();
            let (action, speech) = if draw < 1.0 / 3.0 {
                (
                    "jump_to_window_ledge",
                    format!("Spotted \"{title}\" -- leaping right up onto that window ledge!"),
                )
            } else if draw < 2.0 / 3.0 {
                (
                    "climb_window_left",
                    format!("Scaling the side of \"{title}\" right onto its top bezel!"),
                )
            } else {
                ("jump_to_top_ledge", format!("Spotted \"{title}\" on screen -- hopping up to the top screen ledge to dangle my legs!"))
            };
            decision["companion_action"] = json!(action);
            decision["speech"] = json!(speech);
            decision["target_window"] = json!(title);
            decision["activity_detected"] = json!(format!("Active window: {title}"));
        } else if p["window"] != true {
            decision["companion_action"] = json!("jump_to_top_ledge");
            decision["speech"] =
                json!("Desktop clear -- hopping up to the top screen ledge to dangle my legs!");
        }
    }
    let mut speech = text(&decision["speech"]).to_owned();
    speech.retain(|c| !matches!(c as u32, 0x1f300..=0x1faff | 0x2600..=0x27bf));
    decision["speech"] = json!(speech.split_whitespace().collect::<Vec<_>>().join(" "));
    json!({"success":true, "decision":decision, "tokensUsed":{"prompt":180,"completion":45,"total":225}, "isLocalFallback":true})
}

pub fn reply(p: &Value) -> Value {
    let name = text(&p["shellId"]).trim().to_ascii_lowercase();
    let has = |id: &str| list(&p["deployed"]).iter().any(|s| s == id);
    let paired = p["paired"] == true
        || (has("harry_shimeji") && (has("draco_shimeji") || has("draco_24fps_shimeji")));
    if p["kind"] == "chat" {
        chat(p, &name, paired)
    } else {
        scene(p, &name, paired)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn catalog_preserves_activity_and_never_targets_a_window_automatically() {
        let data = catalog();
        for entry in list(&data["personas"]) {
            let name = &entry["contains"][0];
            for hour in [4, 12] {
                for activity in ["coding", "reading", "gaming", "idle", "browsing", "media"] {
                    let result = reply(
                        &json!({"shellId":name,"activity":activity,"hour":hour,"title":"Editor"}),
                    );
                    let decision = &result["decision"];
                    assert_eq!(decision["activity_class"], activity);
                    assert!(decision["target_window"].is_null());
                    assert!(
                        list(&data["actions"]).contains(&decision["companion_action"]),
                        "{decision}"
                    );
                }
            }
        }
        let result = reply(
            &json!({"shellId":"other","userInitiated":true,"zen":true,"title":"Editor","ledgeDraw":0.5}),
        );
        assert_eq!(result["decision"]["companion_action"], "climb_window_left");
        assert_eq!(result["decision"]["activity_class"], "reading");
    }

    #[test]
    fn paired_chat_preserves_literal_user_text() {
        let result = reply(
            &json!({"kind":"chat","shellId":"draco","text":"{model}","deployed":["draco_shimeji","harry_shimeji"]}),
        );
        assert!(text(&result["text"]).contains("{model}"));
        assert!(text(&result["text"]).contains("Potter"));
    }
}
