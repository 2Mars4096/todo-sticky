use regex::Regex;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

static ID_COUNTER: AtomicU64 = AtomicU64::new(0);

pub fn new_task_id() -> String {
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let counter = ID_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("task_{}_{}", timestamp, counter)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Task {
    pub id: String,
    pub text: String,
    pub status: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub finish: Option<serde_json::Value>,
    #[serde(default, rename = "goalId", skip_serializing_if = "Option::is_none")]
    pub goal_id: Option<String>,
    #[serde(default, rename = "goalStepId", skip_serializing_if = "Option::is_none")]
    pub goal_step_id: Option<String>,
    pub subtasks: Vec<Task>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DatedTask {
    pub id: String,
    pub text: String,
    pub status: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub finish: Option<serde_json::Value>,
    #[serde(default, rename = "goalId", skip_serializing_if = "Option::is_none")]
    pub goal_id: Option<String>,
    #[serde(default, rename = "goalStepId", skip_serializing_if = "Option::is_none")]
    pub goal_step_id: Option<String>,
    pub subtasks: Vec<Task>,
    #[serde(rename = "sourceDate")]
    pub source_date: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AggregatedTask {
    pub id: String,
    pub text: String,
    pub status: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub finish: Option<serde_json::Value>,
    #[serde(default, rename = "goalId", skip_serializing_if = "Option::is_none")]
    pub goal_id: Option<String>,
    #[serde(default, rename = "goalStepId", skip_serializing_if = "Option::is_none")]
    pub goal_step_id: Option<String>,
    #[serde(rename = "todaySubtasks")]
    pub today_subtasks: Vec<Task>,
    #[serde(rename = "otherSubtasks")]
    pub other_subtasks: Vec<DatedTask>,
}

pub struct DateSection {
    pub date: String,
    pub tasks: Vec<Task>,
}

pub struct ParsedFile {
    pub date_sections: Vec<DateSection>,
}

fn status_from_char(c: char) -> &'static str {
    match c {
        'x' | 'X' => "done",
        '~' => "partial",
        '?' => "question",
        '-' => "stopped",
        _ => "todo",
    }
}

fn char_from_status(s: &str) -> char {
    match s {
        "done" => 'x',
        "partial" => '~',
        "question" => '?',
        "stopped" => '-',
        _ => ' ',
    }
}

fn parse_task_lines(lines: &[&str], date: &str) -> Vec<Task> {
    let checkbox_re = Regex::new(r"^(\s*)- \[(.)\]\s+(.*)$").unwrap();
    let bare_re = Regex::new(r"^(\s*)- (.*)$").unwrap();
    let id_re = Regex::new(r"\s*<!--\s*sticky-todo:id=([A-Za-z0-9_-]+)\s*-->\s*$").unwrap();

    let finish_re = Regex::new(r"\s*<!-- sticky-todo:finish=(.*?) -->\s*$").unwrap();

    let goal_re = Regex::new(r"\s*<!-- sticky-todo:goal=(.*?) -->\s*$").unwrap();

    let text_re = Regex::new(r"\s*<!-- sticky-todo:text=(.*?) -->\s*$").unwrap();

    let mut root: Vec<Task> = Vec::new();
    let mut stack: Vec<(usize, usize)> = Vec::new(); // (indent, index into parent's subtasks or root)

    for line in lines {
        let (indent, status, raw_text) = if let Some(caps) = checkbox_re.captures(line) {
            let indent = caps.get(1).unwrap().as_str().len();
            let status_char = caps.get(2).unwrap().as_str().chars().next().unwrap_or(' ');
            let text = caps.get(3).unwrap().as_str().trim().to_string();
            (indent, status_from_char(status_char).to_string(), text)
        } else if let Some(caps) = bare_re.captures(line) {
            let indent = caps.get(1).unwrap().as_str().len();
            let text = caps.get(2).unwrap().as_str().trim().to_string();
            (indent, "todo".to_string(), text)
        } else {
            continue;
        };

        while !stack.is_empty() && stack.last().unwrap().0 >= indent {
            stack.pop();
        }

        let explicit_id = id_re
            .captures(&raw_text)
            .and_then(|captures| captures.get(1))
            .map(|value| value.as_str().to_string());
        let without_id = id_re.replace(&raw_text, "").trim().to_string();
        let finish = finish_re.captures(&without_id)
            .and_then(|caps| serde_json::from_str(caps.get(1)?.as_str()).ok());
        let text = if finish.is_some() { finish_re.replace(&without_id, "").trim().to_string() } else { without_id };

        let goal = goal_re.captures(&text)
            .and_then(|caps| serde_json::from_str::<serde_json::Value>(caps.get(1)?.as_str()).ok())
            .filter(|value| {
                let valid_id = |id: &str| !id.is_empty() && id.len() <= 128
                    && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-');
                value.as_object().map_or(false, |fields| {
                    fields.keys().all(|key| key == "goalId" || key == "goalStepId")
                        && fields.get("goalId").and_then(|v| v.as_str()).map_or(false, valid_id)
                        && fields.get("goalStepId").map_or(true, |v| v.as_str().map_or(false, valid_id))
                })
            });
        let goal_id = goal.as_ref().and_then(|value| value["goalId"].as_str()).map(String::from);
        let goal_step_id = goal.as_ref().and_then(|value| value["goalStepId"].as_str()).map(String::from);
        let text = if goal.is_some() { goal_re.replace(&text, "").trim().to_string() } else { text };

        let text = text_re.captures(&text)
            .and_then(|caps| serde_json::from_str::<String>(caps.get(1)?.as_str()).ok())
            .unwrap_or(text);

        let next_index = if stack.is_empty() {
            root.len()
        } else {
            get_task_mut(&mut root, &stack).subtasks.len()
        };
        let mut path: Vec<String> = stack.iter().map(|(_, index)| index.to_string()).collect();
        path.push(next_index.to_string());
        let task = Task {
            id: explicit_id.unwrap_or_else(|| format!("legacy_{}_{}", date, path.join("_"))),
            text,
            status,
            finish,
            goal_id,
            goal_step_id,
            subtasks: Vec::new(),
        };

        if stack.is_empty() {
            root.push(task);
            let idx = root.len() - 1;
            stack.push((indent, idx));
        } else {
            let parent = get_task_mut(&mut root, &stack);
            parent.subtasks.push(task);
            let child_idx = parent.subtasks.len() - 1;
            stack.push((indent, child_idx));
        }
    }

    root
}

fn get_task_mut<'a>(root: &'a mut Vec<Task>, stack: &[(usize, usize)]) -> &'a mut Task {
    let mut current = &mut root[stack[0].1];
    for &(_, idx) in &stack[1..] {
        current = &mut current.subtasks[idx];
    }
    current
}

pub fn parse_weekly_file(content: &str) -> ParsedFile {
    let date_heading_re = Regex::new(r"^##\s+(\d{4}-\d{2}-\d{2})\s*$").unwrap();
    let lines: Vec<&str> = content.lines().collect();
    let mut sections = Vec::new();

    let mut i = 0;
    while i < lines.len() {
        if let Some(caps) = date_heading_re.captures(lines[i]) {
            let date = caps.get(1).unwrap().as_str().to_string();
            i += 1;
            let mut task_lines = Vec::new();
            while i < lines.len() {
                if lines[i].starts_with("## ") {
                    break;
                }
                task_lines.push(lines[i]);
                i += 1;
            }
            let tasks = parse_task_lines(&task_lines, &date);
            sections.push(DateSection { date, tasks });
        } else {
            i += 1;
        }
    }

    ParsedFile {
        date_sections: sections,
    }
}

pub fn serialize_tasks(tasks: &[Task], indent: usize) -> String {
    let pad = "  ".repeat(indent);
    let mut result = String::new();
    for task in tasks {
        let c = char_from_status(&task.status);
        let metadata = task.finish.as_ref().map(|value| {
            let json = value.to_string().replace('<', "\\u003c").replace('>', "\\u003e");
            format!(" <!-- sticky-todo:finish={} -->", json)
        }).unwrap_or_default();
        let goal_metadata = task.goal_id.as_ref().map(|goal_id| {
            let mut value = serde_json::json!({ "goalId": goal_id });
            if let Some(step_id) = &task.goal_step_id { value["goalStepId"] = step_id.clone().into(); }
            let json = value.to_string().replace('<', "\\u003c").replace('>', "\\u003e");
            format!(" <!-- sticky-todo:goal={} -->", json)
        }).unwrap_or_default();
        // Keep paragraph text in escaped JSON so headings/checklists inside prose
        // cannot become date sections or subtasks on the next read.
        let text = if task.text.contains(['\n', '\r']) || task.text.contains("<!--") {
            let json = serde_json::to_string(&task.text).unwrap()
                .replace('<', "\\u003c").replace('>', "\\u003e");
            let preview = task.text.lines().next().unwrap_or("").replace("<!--", "&lt;!--");
            format!("{} <!-- sticky-todo:text={} -->", preview, json)
        } else { task.text.clone() };
        result.push_str(&format!(
            "{}- [{}] {}{}{} <!-- sticky-todo:id={} -->\n",
            pad, c, text, goal_metadata, metadata, task.id
        ));
        if !task.subtasks.is_empty() {
            result.push_str(&serialize_tasks(&task.subtasks, indent + 1));
        }
    }
    result
}

pub fn serialize_date_section(date: &str, tasks: &[Task]) -> String {
    format!("## {}\n{}", date, serialize_tasks(tasks, 0))
}

fn normalize_task_text(text: &str) -> String {
    text.to_lowercase()
        .trim()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn task_history_key(task: &Task) -> String {
    match (&task.goal_id, &task.goal_step_id) {
        (Some(goal), Some(step)) => format!("\0goal-step:{}:{}", goal, step),
        (Some(goal), None) => format!("\0goal-text:{}:{}", goal, normalize_task_text(&task.text)),
        _ => normalize_task_text(&task.text),
    }
}

pub fn get_tasks_for_date(parsed: &ParsedFile, target_date: &str) -> Vec<AggregatedTask> {
    use std::collections::HashMap;

    struct Entry {
        dates: HashMap<String, Vec<Task>>,
        status: String,
    }

    let mut index: HashMap<String, Entry> = HashMap::new();

    for section in &parsed.date_sections {
        for task in &section.tasks {
            let key = task_history_key(task);
            let entry = index.entry(key.clone()).or_insert_with(|| Entry {
                dates: HashMap::new(),
                status: task.status.clone(),
            });
            if section.date == target_date {
                entry.status = task.status.clone();
            }
            entry
                .dates
                .insert(section.date.clone(), task.subtasks.clone());
        }
    }

    let today_section = parsed.date_sections.iter().find(|s| s.date == target_date);
    let mut result = Vec::new();

    if let Some(section) = today_section {
        for task in &section.tasks {
            let key = task_history_key(task);
            let mut other_subtasks = Vec::new();

            if let Some(entry) = index.get(&key) {
                for (date, subs) in &entry.dates {
                    if date == target_date {
                        continue;
                    }
                    for sub in subs {
                        other_subtasks.push(DatedTask {
                            id: sub.id.clone(),
                            text: sub.text.clone(),
                            status: sub.status.clone(),
                            finish: sub.finish.clone(),
                            goal_id: sub.goal_id.clone(),
                            goal_step_id: sub.goal_step_id.clone(),
                            subtasks: sub.subtasks.clone(),
                            source_date: date.clone(),
                        });
                    }
                }
            }

            result.push(AggregatedTask {
                id: task.id.clone(),
                text: task.text.clone(),
                status: task.status.clone(),
                finish: task.finish.clone(),
                goal_id: task.goal_id.clone(),
                goal_step_id: task.goal_step_id.clone(),
                today_subtasks: task.subtasks.clone(),
                other_subtasks,
            });
        }
    }

    result
}

#[cfg(test)]
mod tests {
    use super::{get_tasks_for_date, parse_weekly_file, serialize_date_section};

    #[test]
    fn loads_current_tasks_from_a_multi_date_markdown_file() {
        let content = r#"---
title: Weekly Report
---

## 2026-08-09
- [x] Earlier task

## 2026-08-10
- [ ] Current task
  - [ ] Current step
- [~] Partial task
"#;

        let parsed = parse_weekly_file(content);
        let tasks = get_tasks_for_date(&parsed, "2026-08-10");

        assert_eq!(tasks.len(), 2);
        assert_eq!(tasks[0].today_subtasks.len(), 1);
        assert_eq!(tasks[1].status, "partial");
    }

    #[test]
    fn gives_legacy_tasks_deterministic_ids() {
        let content = "## 2026-08-16\n- [ ] Parent\n  - [ ] Child\n";
        let first = parse_weekly_file(content);
        let second = parse_weekly_file(content);

        assert_eq!(first.date_sections[0].tasks[0].id, "legacy_2026-08-16_0");
        assert_eq!(
            first.date_sections[0].tasks[0].subtasks[0].id,
            "legacy_2026-08-16_0_0"
        );
        assert_eq!(
            first.date_sections[0].tasks[0].id,
            second.date_sections[0].tasks[0].id
        );
    }

    #[test]
    fn persists_ids_as_invisible_markdown_metadata() {
        let parsed = parse_weekly_file("## 2026-08-16\n- [ ] Keep me\n");
        let serialized = serialize_date_section("2026-08-16", &parsed.date_sections[0].tasks);
        let reparsed = parse_weekly_file(&serialized);

        assert!(serialized.contains("<!-- sticky-todo:id=legacy_2026-08-16_0 -->"));
        assert_eq!(reparsed.date_sections[0].tasks[0].text, "Keep me");
        assert_eq!(reparsed.date_sections[0].tasks[0].id, "legacy_2026-08-16_0");
    }
    #[test]
    fn round_trips_finish_metadata_and_stopped_state() {
        let mut parsed = parse_weekly_file("## 2026-10-21\n- [ ] Ship it\n");
        let task = &mut parsed.date_sections[0].tasks[0];
        task.status = "stopped".into();
        task.finish = Some(serde_json::json!({"doneWhen":"用户 can use it --> safely", "by":"2026-10-23", "originalBy":"2026-10-22", "deadlineChanges":[{"from":"2026-10-22", "to":"2026-10-23", "at":"2026-10-21T00:00:00Z"}]}));
        let saved = serialize_date_section("2026-10-21", &parsed.date_sections[0].tasks);
        let loaded = parse_weekly_file(&saved);
        assert_eq!(loaded.date_sections[0].tasks[0].finish, parsed.date_sections[0].tasks[0].finish);
        assert_eq!(loaded.date_sections[0].tasks[0].status, "stopped");
        assert_eq!(loaded.date_sections[0].tasks[0].text, "Ship it");
        assert_eq!(get_tasks_for_date(&loaded, "2026-10-21")[0].finish, parsed.date_sections[0].tasks[0].finish);
    }

    #[test]
    fn round_trips_a_brief_and_unknown_finish_keys_byte_for_byte() {
        let mut parsed = parse_weekly_file("## 2026-12-20\n- [ ] Send the review --> today\n");
        parsed.date_sections[0].tasks[0].finish = Some(serde_json::json!({
            "doneWhen": "Two reviewers replied",
            "by": "2026-12-22",
            "brief": {
                "outcome": "评审 <b>notes</b> --> \"quoted\"",
                "deliverable": "One PDF\nwith comments",
                "inputs": [{"id": "in_1", "text": "Draft link", "done": true}, {"id": "in_2", "text": "Reviewer names", "done": false}],
                "dependsOn": ["task_a", "task_b"],
                "laterField": {"kept": [1, 2]}
            },
            "futureKey": "kept"
        }));
        let saved = serialize_date_section("2026-12-20", &parsed.date_sections[0].tasks);
        let loaded = parse_weekly_file(&saved);
        assert_eq!(loaded.date_sections[0].tasks[0].finish, parsed.date_sections[0].tasks[0].finish);
        assert_eq!(loaded.date_sections[0].tasks[0].text, "Send the review --> today");
        assert_eq!(serialize_date_section("2026-12-20", &loaded.date_sections[0].tasks), saved);
    }

}

#[cfg(test)]
mod paragraph_tests {
    use super::*;
    #[test]
    fn paragraph_roundtrip_preserves_tree_and_metadata() {
        let text = "Long thought\n\n## 2026-11-01\n- [ ] This is prose, not a child\n中文 <!-- sticky-todo:id=fake -->";
        let child = Task { id: "child".into(), text: "Step\nMore detail".into(), status: "todo".into(), finish: None, goal_id: None, goal_step_id: None, subtasks: vec![] };
        let task = Task { id: "parent".into(), text: text.into(), status: "partial".into(), finish: Some(serde_json::json!({"doneWhen":"Enough"})), goal_id: Some("goal_a".into()), goal_step_id: Some("step_a".into()), subtasks: vec![child] };
        let serialized = serialize_date_section("2026-10-31", &[task.clone()]);
        let parsed = parse_weekly_file(&serialized);
        assert_eq!(parsed.date_sections.len(), 1);
        assert_eq!(serde_json::to_value(&parsed.date_sections[0].tasks[0]).unwrap(), serde_json::to_value(task).unwrap());
        assert_eq!(parsed.date_sections[0].tasks.len(), 1);
    }

    #[test]
    fn history_does_not_mix_same_named_tasks_from_different_goals() {
        let mut parsed = parse_weekly_file("## 2026-10-30\n- [ ] Prepare draft\n  - [x] Prior evidence\n\n## 2026-10-31\n- [ ] Prepare draft\n");
        parsed.date_sections[0].tasks[0].goal_id = Some("goal_a".into());
        parsed.date_sections[0].tasks[0].goal_step_id = Some("step_a".into());
        parsed.date_sections[0].tasks[0].subtasks[0].goal_id = Some("goal_a".into());
        parsed.date_sections[1].tasks[0].goal_id = Some("goal_b".into());
        parsed.date_sections[1].tasks[0].goal_step_id = Some("step_b".into());
        let tasks = get_tasks_for_date(&parsed, "2026-10-31");
        assert!(tasks[0].other_subtasks.is_empty());
        assert_eq!(tasks[0].goal_id.as_deref(), Some("goal_b"));
        parsed.date_sections[1].tasks[0].goal_id = Some("goal_a".into());
        parsed.date_sections[1].tasks[0].goal_step_id = Some("step_a".into());
        let tasks = get_tasks_for_date(&parsed, "2026-10-31");
        assert_eq!(tasks[0].other_subtasks.len(), 1);
        assert_eq!(tasks[0].other_subtasks[0].goal_id.as_deref(), Some("goal_a"));
    }
}
