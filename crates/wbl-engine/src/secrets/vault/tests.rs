#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::atomic::{AtomicUsize, Ordering};

use roost_keychain::MemorySecretStore;

use super::*;

/// A keychain that counts its reads: each is a prompt when access is not always allowed.
#[derive(Default)]
struct Counting {
    store: MemorySecretStore,
    reads: AtomicUsize,
}

impl Counting {
    fn reads(&self) -> usize {
        self.reads.load(Ordering::SeqCst)
    }
}

impl SecretStore for Counting {
    fn set(&self, account: &str, value: &SecretString) -> Result<(), KeychainError> {
        self.store.set(account, value)
    }
    fn get(&self, account: &str) -> Result<Option<SecretString>, KeychainError> {
        self.reads.fetch_add(1, Ordering::SeqCst);
        self.store.get(account)
    }
    fn delete(&self, account: &str) -> Result<(), KeychainError> {
        self.store.delete(account)
    }
}

fn secret(value: &str) -> SecretString {
    SecretString::from(value.to_owned())
}

fn text(value: Option<SecretString>) -> Option<String> {
    value.map(|v| v.expose_secret().to_owned())
}

#[test]
fn every_secret_is_kept_in_one_keychain_item() {
    let keychain = Arc::new(Counting::default());
    let vault = Vault::cached(keychain.clone());

    vault.set("c:e:a", &secret("1")).unwrap();
    vault.set("c:e:b", &secret("2")).unwrap();

    assert_eq!(keychain.store.len(), 1);
    assert!(keychain.store.get(ACCOUNT).unwrap().is_some());
}

#[test]
fn a_cached_vault_reads_the_keychain_once() {
    let keychain = Arc::new(Counting::default());
    Vault::cached(keychain.clone())
        .set("c:e:a", &secret("1"))
        .unwrap();
    let vault = Vault::cached(keychain.clone());
    let before = keychain.reads();

    let values: Vec<_> = (0..3).map(|_| text(vault.get("c:e:a").unwrap())).collect();
    let missing = [vault.get("c:e:b").unwrap(), vault.get("c:e:b").unwrap()];

    assert_eq!(values, vec![Some("1".to_owned()); 3]);
    assert!(missing.iter().all(Option::is_none));
    // The vault, and one look for an older separate item named c:e:b.
    assert_eq!(keychain.reads() - before, 2);
}

#[test]
fn an_uncached_vault_sees_what_another_process_wrote() {
    let keychain = Arc::new(Counting::default());
    let app = Vault::cached(keychain.clone());
    let server = Vault::uncached(keychain.clone());
    assert_eq!(text(server.get("c:oauth:k").unwrap()), None);

    app.set("c:oauth:k", &secret("token")).unwrap();

    assert_eq!(text(server.get("c:oauth:k").unwrap()), Some("token".into()));
}

#[test]
fn a_write_keeps_what_another_process_wrote_since_the_cache_was_filled() {
    let keychain = Arc::new(Counting::default());
    let app = Vault::cached(keychain.clone());
    let server = Vault::uncached(keychain.clone());
    app.get("c:e:x").unwrap();

    server.set("c:e:captured", &secret("1")).unwrap();
    app.set("c:e:typed", &secret("2")).unwrap();

    assert_eq!(text(app.get("c:e:captured").unwrap()), Some("1".into()));
    assert_eq!(text(server.get("c:e:typed").unwrap()), Some("2".into()));
}

#[test]
fn a_separate_item_from_an_older_version_moves_into_the_vault_when_read() {
    let keychain = Arc::new(Counting::default());
    keychain.store.set("c:e:old", &secret("kept")).unwrap();
    let vault = Vault::cached(keychain.clone());

    let value = text(vault.get("c:e:old").unwrap());

    assert_eq!(value, Some("kept".into()));
    assert_eq!(keychain.store.get("c:e:old").unwrap().map(|_| ()), None);
    assert_eq!(
        text(Vault::uncached(keychain.clone()).get("c:e:old").unwrap()),
        Some("kept".into())
    );
}

#[test]
fn delete_removes_the_value_and_any_older_separate_item() {
    let keychain = Arc::new(Counting::default());
    keychain.store.set("c:e:old", &secret("1")).unwrap();
    let vault = Vault::cached(keychain.clone());
    vault.set("c:e:new", &secret("2")).unwrap();

    vault.delete("c:e:old").unwrap();
    vault.delete("c:e:new").unwrap();
    vault.delete("c:e:never").unwrap();

    assert_eq!(text(vault.get("c:e:old").unwrap()), None);
    assert_eq!(text(vault.get("c:e:new").unwrap()), None);
    assert_eq!(keychain.store.len(), 1, "only the vault remains");
}

#[test]
fn an_unreadable_vault_is_an_error_and_is_not_overwritten() {
    let keychain = Arc::new(Counting::default());
    keychain.store.set(ACCOUNT, &secret("not json")).unwrap();
    let vault = Vault::cached(keychain.clone());

    let read = vault.get("c:e:a").unwrap_err();
    let write = vault.set("c:e:a", &secret("1")).unwrap_err();

    assert!(read.0.contains("not readable"), "{read}");
    assert!(write.0.contains("not readable"), "{write}");
    assert_eq!(
        text(keychain.store.get(ACCOUNT).unwrap()),
        Some("not json".into())
    );
}
