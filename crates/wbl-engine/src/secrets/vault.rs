//! Every Whimbrel secret in one keychain item (D-H28), so macOS asks for access once instead of
//! once per secret. Items from older versions, one per secret, move in when first read.
//!
//! The item is a JSON object from account to value. The app caches it for its whole run; the MCP
//! server, which runs beside the app, reads it every time so it sees what the app just saved.
//! Writes always start from the item as stored, so neither process drops the other's changes.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Arc, Mutex, MutexGuard};

use roost_keychain::{KeychainError, SecretStore};
use secrecy::{ExposeSecret, SecretString};

/// The vault's own account; per-secret accounts always contain `:`.
const ACCOUNT: &str = "vault";

type Entries = BTreeMap<String, String>;

#[derive(Default)]
struct State {
    /// The vault as last read or written (cached mode only).
    entries: Option<Entries>,
    /// Accounts already looked up as older separate items (cached mode only).
    looked_up: BTreeSet<String>,
}

pub struct Vault {
    keychain: Arc<dyn SecretStore>,
    cached: bool,
    state: Mutex<State>,
}

fn unreadable() -> KeychainError {
    KeychainError(
        "Whimbrel's secrets in the keychain are not readable: delete the item \"vault\" of \
         \"whimbrel\" in Keychain Access and enter them again"
            .into(),
    )
}

impl Vault {
    /// Reads the keychain once, then answers from memory.
    pub fn cached(keychain: Arc<dyn SecretStore>) -> Self {
        Self::new(keychain, true)
    }

    /// Reads the keychain on every use.
    pub fn uncached(keychain: Arc<dyn SecretStore>) -> Self {
        Self::new(keychain, false)
    }

    fn new(keychain: Arc<dyn SecretStore>, cached: bool) -> Self {
        Self {
            keychain,
            cached,
            state: Mutex::new(State::default()),
        }
    }

    fn lock(&self) -> Result<MutexGuard<'_, State>, KeychainError> {
        self.state
            .lock()
            .map_err(|_| KeychainError("The secrets lock was poisoned".into()))
    }

    fn read(&self) -> Result<Entries, KeychainError> {
        match self.keychain.get(ACCOUNT)? {
            None => Ok(Entries::new()),
            Some(text) => serde_json::from_str(text.expose_secret()).map_err(|_| unreadable()),
        }
    }

    fn entries(&self, state: &mut State) -> Result<Entries, KeychainError> {
        if let Some(entries) = state.entries.as_ref().filter(|_| self.cached) {
            return Ok(entries.clone());
        }
        let entries = self.read()?;
        if self.cached {
            state.entries = Some(entries.clone());
        }
        Ok(entries)
    }

    /// Applies `change` to the vault as stored and saves it.
    fn update(
        &self,
        state: &mut State,
        change: impl FnOnce(Entries) -> Entries,
    ) -> Result<(), KeychainError> {
        let next = change(self.read()?);
        let text = serde_json::to_string(&next)
            .map_err(|e| KeychainError(format!("The secrets cannot be saved: {e}")))?;
        self.keychain.set(ACCOUNT, &SecretString::from(text))?;
        if self.cached {
            state.entries = Some(next);
        }
        Ok(())
    }

    /// The value of an older separate item, moved into the vault.
    fn migrate(&self, state: &mut State, account: &str) -> Result<Option<String>, KeychainError> {
        if self.cached && !state.looked_up.insert(account.to_owned()) {
            return Ok(None);
        }
        let Some(value) = self.keychain.get(account)? else {
            return Ok(None);
        };
        let value = value.expose_secret().to_owned();
        let moved = value.clone();
        self.update(state, |entries| with(entries, account, moved))?;
        self.keychain.delete(account)?;
        Ok(Some(value))
    }
}

fn with(entries: Entries, account: &str, value: String) -> Entries {
    let mut next = entries;
    next.insert(account.to_owned(), value);
    next
}

fn without(entries: Entries, account: &str) -> Entries {
    let mut next = entries;
    next.remove(account);
    next
}

impl SecretStore for Vault {
    fn set(&self, account: &str, value: &SecretString) -> Result<(), KeychainError> {
        let mut state = self.lock()?;
        let value = value.expose_secret().to_owned();
        self.update(&mut state, |entries| with(entries, account, value))
    }

    fn get(&self, account: &str) -> Result<Option<SecretString>, KeychainError> {
        let mut state = self.lock()?;
        let value = match self.entries(&mut state)?.remove(account) {
            Some(value) => Some(value),
            None => self.migrate(&mut state, account)?,
        };
        Ok(value.map(SecretString::from))
    }

    fn delete(&self, account: &str) -> Result<(), KeychainError> {
        let mut state = self.lock()?;
        self.update(&mut state, |entries| without(entries, account))?;
        // An older separate item would come back on the next read.
        self.keychain.delete(account)
    }
}

#[cfg(test)]
mod tests;
