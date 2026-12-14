//! Opens web links in the computer's own browser instead of inside the app window.
//! std only, so the address check is unit-tested with plain rustc off Windows.

/// Only plain web addresses are handed to the system: no spaces, quotes or control
/// characters, so nothing in the address can be read as an extra argument.
pub fn safe_url(url: &str) -> bool {
    (url.starts_with("https://") || url.starts_with("http://"))
        && url.len() <= 2048
        && url.bytes().all(|b| b.is_ascii_graphic() && b != b'"')
}

pub fn open(url: &str) -> Result<(), String> {
    if !safe_url(url) {
        return Err("not a web address".into());
    }
    #[cfg(windows)]
    let (program, args): (&str, Vec<&str>) = ("rundll32", vec!["url.dll,FileProtocolHandler", url]);
    #[cfg(target_os = "macos")]
    let (program, args): (&str, Vec<&str>) = ("open", vec![url]);
    #[cfg(all(not(windows), not(target_os = "macos")))]
    let (program, args): (&str, Vec<&str>) = ("xdg-open", vec![url]);
    std::process::Command::new(program).args(args).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::safe_url;

    #[test]
    fn accepts_web_addresses() {
        assert!(safe_url("https://stagecueshow.com/support#ticket"));
        assert!(safe_url("http://192.168.1.45:4850/?monitor=a%20b&x=1"));
    }

    #[test]
    fn rejects_everything_else() {
        assert!(!safe_url("file:///C:/Windows/System32/calc.exe"));
        assert!(!safe_url("C:\\Windows\\System32\\calc.exe"));
        assert!(!safe_url("mailto:a@b.dk"));
        assert!(!safe_url("https://a.dk/ --flag"));
        assert!(!safe_url("https://a.dk/\"x"));
        assert!(!safe_url("https://a.dk/\n"));
        assert!(!safe_url("https://a.dk/æ"));
        assert!(!safe_url(&format!("https://a.dk/{}", "a".repeat(3000))));
    }
}
