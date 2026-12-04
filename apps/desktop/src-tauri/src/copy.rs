//! Copying a secret or an OAuth 2 token: the backend reads the value and writes it to the system
//! clipboard itself, so the value still never reaches the frontend (D-H12, D-H30).

use tauri::{AppHandle, State};
use tauri_plugin_clipboard_manager::ClipboardExt;
use wbl_format::collection;

use crate::collections::Collections;
use crate::error::AppError;
use crate::ipc::{RequestSendArgs, SecretArgs};
use crate::logging::logged;
use crate::secrets::Secrets;

/// The value of an environment's secret; `not_found` when the keychain holds none.
pub fn secret_value(
    collections: &Collections,
    secrets: &Secrets,
    args: &SecretArgs,
) -> Result<String, AppError> {
    let root = collections.opened(&args.root)?;
    secrets
        .get(&collection::id(&root)?, &args.environment, &args.name)?
        .ok_or_else(|| AppError::new("not_found", format!("{} has no value set", args.name)))
}

/// The access token of one kept token of the request's effective OAuth 2 configuration.
pub fn token_value(
    collections: &Collections,
    secrets: &Secrets,
    args: &RequestSendArgs,
    id: &str,
) -> Result<String, AppError> {
    let context = crate::commands::parts(collections, secrets, args)?.auth;
    Ok(wbl_engine::oauth::access_token(secrets, &context, id)?)
}

fn write(app: &AppHandle, value: &str) -> Result<(), AppError> {
    app.clipboard()
        .write_text(value)
        .map_err(|e| AppError::new("clipboard", format!("Could not copy: {e}")))
}

#[tauri::command]
pub async fn secret_copy(
    app: AppHandle,
    collections: State<'_, Collections>,
    secrets: State<'_, Secrets>,
    args: SecretArgs,
) -> Result<(), AppError> {
    logged("secret_copy", async {
        write(&app, &secret_value(&collections, &secrets, &args)?)
    })
    .await
}

#[tauri::command]
pub async fn oauth_token_copy(
    app: AppHandle,
    collections: State<'_, Collections>,
    secrets: State<'_, Secrets>,
    args: RequestSendArgs,
    id: String,
) -> Result<(), AppError> {
    logged("oauth_token_copy", async {
        write(&app, &token_value(&collections, &secrets, &args, &id)?)
    })
    .await
}

#[cfg(test)]
mod tests;
