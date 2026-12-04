//! A redirect URI the user registered with the authorization server, when it is one Whimbrel
//! can listen on: plain http with a fixed port, on a loopback address (RFC 8252 §7.3) or on a
//! host name that the caller resolves and accepts only when it points at this computer.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};

/// The host of a redirect: a loopback address, or a name still to be resolved.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RedirectHost {
    Loopback(IpAddr),
    /// Such as `myapp.test`, mapped to 127.0.0.1 in `/etc/hosts`. Resolving is I/O, so it is
    /// left to the listener.
    Name(String),
}

/// Where to listen for the authorization code.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LoopbackRedirect {
    pub host: RedirectHost,
    pub port: u16,
    /// Starts with `/`; the redirect's query, if any, is not part of it.
    pub path: String,
}

#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum RedirectError {
    #[error("The redirect URI is not valid: {0}")]
    NotUrl(String),
    #[error("The redirect URI needs http:// (Whimbrel listens on this computer without TLS)")]
    NotHttp,
    #[error("The redirect URI's address is not this computer: use 127.0.0.1, [::1] or a host name")]
    NotLoopback,
    #[error("The redirect URI needs a port other than 0")]
    NoPort,
    #[error("The redirect URI cannot have a #fragment")]
    Fragment,
}

impl RedirectError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::NotUrl(_) => "redirect_not_url",
            Self::NotHttp => "redirect_not_http",
            Self::NotLoopback => "redirect_not_loopback",
            Self::NoPort => "redirect_no_port",
            Self::Fragment => "redirect_fragment",
        }
    }
}

fn redirect_host(host: url::Host<&str>) -> Option<RedirectHost> {
    match host {
        // A browser tries both addresses for "localhost" and falls back to IPv4 when IPv6 is
        // refused, so one listener on 127.0.0.1 is enough.
        url::Host::Domain(name) if name.eq_ignore_ascii_case("localhost") => {
            Some(RedirectHost::Loopback(IpAddr::V4(Ipv4Addr::LOCALHOST)))
        }
        url::Host::Domain(name) => Some(RedirectHost::Name(name.to_owned())),
        url::Host::Ipv4(ip) if ip == Ipv4Addr::LOCALHOST => {
            Some(RedirectHost::Loopback(IpAddr::V4(ip)))
        }
        url::Host::Ipv6(ip) if ip == Ipv6Addr::LOCALHOST => {
            Some(RedirectHost::Loopback(IpAddr::V6(ip)))
        }
        _ => None,
    }
}

/// `uri` as an address and path to listen on, or why Whimbrel cannot receive the code there.
pub fn loopback_redirect(uri: &str) -> Result<LoopbackRedirect, RedirectError> {
    let url = url::Url::parse(uri.trim()).map_err(|e| RedirectError::NotUrl(e.to_string()))?;
    if url.scheme() != "http" {
        return Err(RedirectError::NotHttp);
    }
    if url.fragment().is_some() {
        return Err(RedirectError::Fragment);
    }
    let host = url
        .host()
        .and_then(redirect_host)
        .ok_or(RedirectError::NotLoopback)?;
    let port = url
        .port_or_known_default()
        .filter(|p| *p != 0)
        .ok_or(RedirectError::NoPort)?;
    Ok(LoopbackRedirect {
        host,
        port,
        path: url.path().to_owned(),
    })
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used)]

    use super::*;

    #[test]
    fn localhost_listens_on_ipv4_with_the_registered_port_and_path() {
        let target = loopback_redirect("http://localhost:8080/oauth/cb?app=1").unwrap();

        assert_eq!(
            target,
            LoopbackRedirect {
                host: RedirectHost::Loopback(IpAddr::V4(Ipv4Addr::LOCALHOST)),
                port: 8080,
                path: "/oauth/cb".into(),
            }
        );
    }

    #[test]
    fn loopback_addresses_keep_their_family_and_a_missing_port_is_80() {
        let v6 = loopback_redirect("http://[::1]:9000").unwrap();
        let v4 = loopback_redirect(" http://127.0.0.1/callback ").unwrap();

        assert_eq!(
            (v6.host, v6.port, v6.path.as_str()),
            (
                RedirectHost::Loopback(IpAddr::V6(Ipv6Addr::LOCALHOST)),
                9000,
                "/"
            )
        );
        assert_eq!((v4.port, v4.path.as_str()), (80, "/callback"));
    }

    #[test]
    fn a_custom_host_name_is_kept_for_the_listener_to_resolve() {
        let target = loopback_redirect("http://MyApp.test:3000/auth/callback").unwrap();

        assert_eq!(
            target,
            LoopbackRedirect {
                host: RedirectHost::Name("myapp.test".into()),
                port: 3000,
                path: "/auth/callback".into(),
            }
        );
    }

    #[test]
    fn what_cannot_be_listened_on_is_refused_with_a_reason() {
        let cases = [
            ("not a url", "redirect_not_url"),
            ("https://localhost:8443/cb", "redirect_not_http"),
            ("https://oauth.pstmn.io/v1/callback", "redirect_not_http"),
            ("http://10.0.0.5:8080/cb", "redirect_not_loopback"),
            ("http://127.0.0.2:8080/cb", "redirect_not_loopback"),
            ("http://localhost:0/cb", "redirect_no_port"),
            ("http://localhost:8080/cb#x", "redirect_fragment"),
        ];

        for (uri, code) in cases {
            assert_eq!(loopback_redirect(uri).unwrap_err().code(), code, "{uri}");
        }
    }
}
