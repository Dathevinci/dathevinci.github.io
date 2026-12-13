/// Fast pure-Rust URL shield for WebView2 navigation & popup control.
/// Blocks rogue third-party ad redirects & pop-unders from embedded video players while
/// allowing Da Vinci, OAuth login flows (Google / Discord), and trusted stream CDNs.

pub fn extract_host(url: &str) -> Option<String> {
    let trimmed = url.trim();
    let rest = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))?;
    let authority = rest.split(['/', '?', '#']).next()?;
    let host_port = authority.rsplit('@').next()?;
    let host = host_port.split(':').next()?.to_ascii_lowercase();
    if host.is_empty() {
        None
    } else {
        Some(host)
    }
}

fn host_matches(host: &str, domain: &str) -> bool {
    host == domain || host.ends_with(&format!(".{domain}"))
}

pub fn is_davinci_url(url: &str) -> bool {
    let Some(h) = extract_host(url) else {
        return false;
    };
    host_matches(&h, "dathevinci.xyz")
        || h.ends_with(".run.app") && h.contains("da-vinci")
}

pub fn is_oauth_or_auth_url(url: &str) -> bool {
    let Some(h) = extract_host(url) else {
        return false;
    };
    const AUTH_DOMAINS: &[&str] = &[
        "accounts.google.com",
        "accounts.youtube.com",
        "googleusercontent.com",
        "gstatic.com",
        "googleapis.com",
        "discord.com",
        "discordapp.com",
        "hcaptcha.com",
        "challenges.cloudflare.com",
    ];
    AUTH_DOMAINS.iter().any(|d| host_matches(&h, d))
}

pub fn is_trusted_external_open(url: &str) -> bool {
    let Some(h) = extract_host(url) else {
        return false;
    };
    const EXTERNAL_DOMAINS: &[&str] = &[
        "ko-fi.com",
        "discord.gg",
        "discord.com",
        "github.com",
        "instagram.com",
        "x.com",
        "twitter.com",
        "youtube.com",
        "amazon.com",
        "amazon.co.uk",
        "bookwalker.jp",
    ];
    EXTERNAL_DOMAINS.iter().any(|d| host_matches(&h, d))
}

pub fn is_known_ad_or_redirect_spam(url: &str) -> bool {
    let Some(h) = extract_host(url) else {
        return false;
    };
    const BLOCKED: &[&str] = &[
        "doubleclick.net",
        "googlesyndication.com",
        "popads.net",
        "popcash.net",
        "propellerads.com",
        "exoclick.com",
        "juicyads.com",
        "adsterra.com",
        "highrevenuegate.com",
        "topcreativeformat.com",
        "profitablegatecpm.com",
        "onclickalgo.com",
        "alwingulla.com",
        "acscdn.com",
        "dtscout.com",
        "bet365.com",
        "1xbet.com",
        "stake.com",
        "stripchat.com",
        "chaturbate.com",
        "livejasmin.com",
    ];
    BLOCKED.iter().any(|d| host_matches(&h, d))
}

/// Decides if a top-level navigation in the main viewport is allowed.
pub fn allow_main_navigation(url: &str) -> bool {
    let lower = url.trim().to_ascii_lowercase();
    if lower.starts_with("about:") || lower.starts_with("blob:") || lower.starts_with("data:") {
        return true;
    }
    if is_known_ad_or_redirect_spam(url) {
        return false;
    }
    if is_davinci_url(url) || is_oauth_or_auth_url(url) {
        return true;
    }
    // Block arbitrary third-party top-level hijacks from stream embeds; open trusted external links in browser instead.
    false
}
