use crate::config::{self, get_kb_path, AppSettings, Machine, StarFocusState};
use crate::file_sync;
use crate::llm::{self, LLMConfig};
use crate::markdown::{AggregatedTask, Task};
use crate::task_api::{
    CreateTaskRequest, DeleteTaskRequest, ExtractTasksRequest, ExtractTasksResponse,
    TaskMutationResponse, UpdateTaskRequest,
};
use serde_json::Value;
use std::path::PathBuf;
use tauri::AppHandle;

#[derive(serde::Serialize)]
pub struct TasksResult {
    tasks: Vec<AggregatedTask>,
    #[serde(rename = "filePath")]
    file_path: Option<String>,
    #[serde(rename = "weekStart")]
    week_start: Option<String>,
}

#[tauri::command]
pub async fn get_tasks(date_str: String, app: AppHandle) -> Result<TasksResult, String> {
    crate::refresh_watcher(&app)?;
    let kb = get_kb_path(&app);
    let todo_dir = PathBuf::from(&kb).join("content").join("to-do");
    let (tasks, fp, ws) = tauri::async_runtime::spawn_blocking(move || {
        file_sync::get_tasks(&todo_dir.to_string_lossy(), &date_str)
    })
    .await
    .map_err(|error| format!("Task-loading worker failed: {error}"))??;
    Ok(TasksResult {
        tasks,
        file_path: fp,
        week_start: ws,
    })
}

#[tauri::command]
pub async fn task_api_extract(
    request: ExtractTasksRequest,
    app: AppHandle,
) -> Result<ExtractTasksResponse, String> {
    crate::refresh_watcher(&app)?;
    let kb_path = PathBuf::from(get_kb_path(&app));
    tauri::async_runtime::spawn_blocking(move || crate::task_api::extract_tasks(&kb_path, request))
        .await
        .map_err(|error| format!("Task API extraction worker failed: {error}"))?
}

#[tauri::command]
pub async fn task_api_create(
    request: CreateTaskRequest,
    app: AppHandle,
) -> Result<TaskMutationResponse, String> {
    crate::mark_own_write(&app);
    let kb_path = PathBuf::from(get_kb_path(&app));
    let result = tauri::async_runtime::spawn_blocking(move || {
        crate::task_api::create_task(&kb_path, request)
    })
    .await
    .map_err(|error| format!("Task API create worker failed: {error}"))??;
    crate::refresh_watcher(&app)?;
    Ok(result)
}

#[tauri::command]
pub async fn task_api_update(
    request: UpdateTaskRequest,
    app: AppHandle,
) -> Result<TaskMutationResponse, String> {
    crate::mark_own_write(&app);
    let kb_path = PathBuf::from(get_kb_path(&app));
    let result = tauri::async_runtime::spawn_blocking(move || {
        crate::task_api::update_task(&kb_path, request)
    })
    .await
    .map_err(|error| format!("Task API update worker failed: {error}"))??;
    crate::refresh_watcher(&app)?;
    Ok(result)
}

#[tauri::command]
pub async fn task_api_delete(
    request: DeleteTaskRequest,
    app: AppHandle,
) -> Result<TaskMutationResponse, String> {
    crate::mark_own_write(&app);
    let kb_path = PathBuf::from(get_kb_path(&app));
    let result = tauri::async_runtime::spawn_blocking(move || {
        crate::task_api::delete_task(&kb_path, request)
    })
    .await
    .map_err(|error| format!("Task API delete worker failed: {error}"))??;
    crate::refresh_watcher(&app)?;
    Ok(result)
}

#[tauri::command]
pub fn save_tasks(
    file_path: String,
    date_str: String,
    tasks: Vec<Task>,
    app: AppHandle,
) -> Result<Value, String> {
    crate::mark_own_write(&app);
    let section = crate::markdown::serialize_date_section(&date_str, &tasks);
    file_sync::write_back_section(&file_path, &date_str, &section)?;
    Ok(serde_json::json!({"ok": true}))
}

#[tauri::command]
pub fn create_date_section(
    date_str: String,
    tasks: Vec<Task>,
    app: AppHandle,
) -> Result<Value, String> {
    crate::mark_own_write(&app);
    let kb = get_kb_path(&app);
    let todo_dir = PathBuf::from(&kb).join("content").join("to-do");
    let info = file_sync::ensure_date_section(&todo_dir.to_string_lossy(), &date_str, &tasks)?;
    crate::refresh_watcher(&app)?;
    Ok(serde_json::json!({"filePath": info.file_path, "weekStart": info.week_start}))
}

#[tauri::command]
pub fn append_tasks_to_date(
    date_str: String,
    tasks: Vec<Task>,
    app: AppHandle,
) -> Result<Value, String> {
    crate::mark_own_write(&app);
    let kb = get_kb_path(&app);
    let todo_dir = PathBuf::from(&kb).join("content").join("to-do");
    let info = file_sync::append_tasks_to_date(&todo_dir.to_string_lossy(), &date_str, &tasks)?;
    crate::refresh_watcher(&app)?;
    Ok(serde_json::json!({"filePath": info.file_path, "weekStart": info.week_start}))
}

#[tauri::command]
pub fn push_task(
    to_date: String,
    task_text: String,
    subtask_texts: Vec<String>,
    parent_task_text: Option<String>,
    task_snapshot: Option<Task>,
    parent_snapshot: Option<Task>,
    app: AppHandle,
) -> Result<Value, String> {
    crate::mark_own_write(&app);
    let kb = get_kb_path(&app);
    let todo_dir = PathBuf::from(&kb).join("content").join("to-do");
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let info = if let Some(snapshot) = task_snapshot {
        if let Some(mut parent) = parent_snapshot {
            parent.subtasks.clear();
            file_sync::append_subtask_to_parent(&todo_dir.to_string_lossy(), &to_date, parent, snapshot)?
        } else {
            file_sync::append_tasks_to_date(&todo_dir.to_string_lossy(), &to_date, &[snapshot])?
        }
    } else if let Some(parent_text) = parent_task_text {
        let parent = Task {
            finish: None,
            goal_id: None,
            goal_step_id: None,
            id: format!("push_parent_{}", now),
            text: parent_text,
            status: "todo".into(),
            subtasks: Vec::new(),
        };
        let subtask = Task {
            finish: None,
            goal_id: None,
            goal_step_id: None,
            id: format!("push_sub_{}", now),
            text: task_text,
            status: "todo".into(),
            subtasks: Vec::new(),
        };
        file_sync::append_subtask_to_parent(&todo_dir.to_string_lossy(), &to_date, parent, subtask)?
    } else {
        let task = Task {
            finish: None,
            goal_id: None,
            goal_step_id: None,
            id: format!("push_{}", now),
            text: task_text,
            status: "todo".into(),
            subtasks: subtask_texts
                .iter()
                .enumerate()
                .map(|(i, t)| Task {
                    finish: None,
                    goal_id: None,
                    goal_step_id: None,
                    id: format!("push_sub_{}_{}", now, i),
                    text: t.clone(),
                    status: "todo".into(),
                    subtasks: Vec::new(),
                })
                .collect(),
        };
        file_sync::append_tasks_to_date(&todo_dir.to_string_lossy(), &to_date, &[task])?
    };
    crate::refresh_watcher(&app)?;
    Ok(serde_json::json!({"ok": true, "filePath": info.file_path}))
}

#[tauri::command]
pub fn list_weekly_files(app: AppHandle) -> Result<Vec<String>, String> {
    crate::refresh_watcher(&app)?;
    let kb = get_kb_path(&app);
    let todo_dir = PathBuf::from(&kb).join("content").join("to-do");
    file_sync::list_weekly_files(&todo_dir.to_string_lossy())
}

#[tauri::command]
pub async fn llm_breakdown(
    task_text: String,
    existing_subtasks: Vec<String>,
    suggest_finish: Option<bool>,
    draft_brief: Option<bool>,
    stream_id: Option<String>,
    app: AppHandle,
) -> Result<Value, String> {
    if suggest_finish.unwrap_or(false) { return llm::suggest_finish(&app, &task_text).await; }
    if draft_brief.unwrap_or(false) { return llm::draft_brief(&app, &task_text).await; }
    llm::breakdown(&app, &task_text, &existing_subtasks, stream_id).await
}

#[tauri::command]
pub async fn llm_schedule(
    tasks: Value,
    machines: Option<Vec<Machine>>,
    date_str: Option<String>,
    available_start: Option<String>,
    available_end: Option<String>,
    stream_id: Option<String>,
    app: AppHandle,
) -> Result<Value, String> {
    llm::schedule(
        &app,
        &tasks,
        machines.as_deref(),
        date_str.as_deref(),
        available_start.as_deref(),
        available_end.as_deref(),
        stream_id,
    ).await
}

#[tauri::command]
pub async fn llm_project_plan(request: Value, app: AppHandle) -> Result<Value, String> {
    llm::project_plan(&app, &request).await
}

#[tauri::command]
pub async fn llm_recommend_albums(tasks: Value, exclude_albums: Option<Value>, app: AppHandle) -> Result<Value, String> {
    llm::recommend_albums(&app, &tasks, exclude_albums.as_ref()).await
}

#[tauri::command]
pub fn get_settings(app: AppHandle) -> Result<Value, String> {
    let settings = config::load_settings(&app);
    let available: Vec<&str> = ["openrouter", "openai", "moonshot"].into_iter().filter(|provider| {
        let endpoint = if *provider == settings.provider { settings.api_base.as_str() }
            else { settings.provider_profiles.get(*provider).map(|p| p.api_base.as_str()).unwrap_or(match *provider {
                "openrouter" => "https://openrouter.ai/api/v1", "openai" => "https://api.openai.com/v1", _ => "https://api.moonshot.ai/v1",
            }) };
        crate::diane_credentials::resolve(provider, endpoint).is_some()
    }).collect();
    let mut result = serde_json::to_value(settings).map_err(|_| "Could not read settings")?;
    result["defaultKbPath"] = serde_json::json!(config::default_task_folder());
    if let Some(scope) = config::default_notebook_scope()? {
        result["defaultNotebookScope"] = serde_json::json!(scope);
    }
    result["dianeProviders"] = serde_json::json!(available);
    Ok(result)
}

#[tauri::command]
pub fn save_settings(settings: AppSettings, app: AppHandle) -> Result<Value, String> {
    config::save_settings(&app, &settings)?;
    crate::refresh_watcher(&app)?;
    Ok(serde_json::json!({"ok": true}))
}

#[tauri::command]
pub fn get_star_focus_state(app: AppHandle) -> Result<Option<StarFocusState>, String> {
    Ok(config::load_star_focus_state(&app))
}

#[tauri::command]
pub fn save_star_focus_state(state: StarFocusState, app: AppHandle) -> Result<Value, String> {
    config::save_star_focus_state(&app, &state)?;
    Ok(serde_json::json!({"ok": true}))
}

#[tauri::command]
pub async fn test_connection(settings: LLMConfig) -> Result<Value, String> {
    llm::test_connection(&settings).await
}

#[tauri::command]
pub fn check_first_run(app: AppHandle) -> Result<bool, String> {
    Ok(!config::has_saved_config(&app))
}

#[tauri::command]
pub async fn select_folder(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let (tx, rx) = std::sync::mpsc::channel();
    app.dialog().file().pick_folder(move |path| {
        tx.send(path.map(|p| p.to_string())).ok();
    });
    rx.recv().map_err(|e| e.to_string())
}
