#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::sync::Arc;

use wbl_format::{Environment, SecretName};

use super::*;
use crate::environments::{create, set_secret};
use crate::ipc::{CollectionCreateArgs, EnvironmentCreateArgs, SecretSetArgs};

struct Fixture {
    _dir: tempfile::TempDir,
    root: String,
    collections: Collections,
    secrets: Secrets,
    environment: String,
}

fn fixture() -> Fixture {
    let dir = tempfile::tempdir().unwrap();
    let root = dir
        .path()
        .canonicalize()
        .unwrap()
        .to_string_lossy()
        .into_owned();
    let collections = Collections::default();
    collections
        .create(&CollectionCreateArgs {
            root: root.clone(),
            name: "API".into(),
        })
        .unwrap();
    let environment = create(
        &collections,
        &EnvironmentCreateArgs {
            root: root.clone(),
            environment: Environment {
                name: "Prod".into(),
                protected: false,
                color: None,
                variables: Default::default(),
                secrets: vec![SecretName {
                    name: "apiKey".into(),
                    description: String::new(),
                }],
            },
        },
    )
    .unwrap();
    Fixture {
        _dir: dir,
        root,
        collections,
        secrets: Secrets::new(Arc::new(roost_keychain::MemorySecretStore::default())),
        environment,
    }
}

fn args(f: &Fixture) -> SecretArgs {
    SecretArgs {
        root: f.root.clone(),
        environment: f.environment.clone(),
        name: "apiKey".into(),
    }
}

#[test]
fn a_secret_value_is_read_for_the_clipboard_once_set() {
    let f = fixture();
    let unset = secret_value(&f.collections, &f.secrets, &args(&f)).unwrap_err();
    set_secret(
        &f.collections,
        &f.secrets,
        &SecretSetArgs {
            root: f.root.clone(),
            environment: f.environment.clone(),
            name: "apiKey".into(),
            value: "s3cret".into(),
        },
    )
    .unwrap();

    let value = secret_value(&f.collections, &f.secrets, &args(&f)).unwrap();

    assert_eq!(unset.code, "not_found");
    assert_eq!(value, "s3cret");
}
