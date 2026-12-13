fn main() {
    println!("cargo:rerun-if-changed=assets/davinci.ico");
    println!("cargo:rerun-if-changed=app.manifest");
    if std::env::var("CARGO_CFG_TARGET_OS").unwrap_or_default() == "windows" {
        let mut res = winres::WindowsResource::new();
        res.set_icon("assets/davinci.ico");
        res.set_manifest_file("app.manifest");
        res.set("ProductName", "Da Vinci");
        res.set("FileDescription", "Da Vinci Desktop — Anime, Manhwa & Light Novels");
        res.set("CompanyName", "Da Vinci");
        res.set("OriginalFilename", "DaVinci.exe");
        res.set("InternalName", "DaVinci");
        res.set("LegalCopyright", "Copyright (c) 2026 Da Vinci");
        res.set_version_info(winres::VersionInfo::PRODUCTVERSION, 0x0001_0003_0000_0000);
        res.set_version_info(winres::VersionInfo::FILEVERSION, 0x0001_0003_0000_0000);
        res.compile().expect("Failed compiling Windows PE resources (icon, manifest, VS_VERSION_INFO)");
    }
}
