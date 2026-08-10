fn main() {
    tauri_build::build();

    // Compile the native macOS cursor-overlay helper. The overlay engine is
    // Objective-C because it drives AppKit/CoreGraphics (a transparent
    // screenSaver-level panel plus cursor hiding) — the only public-API
    // mechanism macOS offers for a system-wide custom cursor.
    #[cfg(target_os = "macos")]
    {
        println!("cargo:rerun-if-changed=native/macos_cursor.m");
        println!("cargo:rerun-if-changed=native/macos_cursor.h");
        cc::Build::new()
            .file("native/macos_cursor.m")
            .flag("-fobjc-arc")
            .flag("-Wno-deprecated-declarations")
            .flag("-Wno-unused-parameter")
            .compile("cursorx_native");
        println!("cargo:rustc-link-lib=framework=AppKit");
        println!("cargo:rustc-link-lib=framework=Foundation");
        println!("cargo:rustc-link-lib=framework=CoreGraphics");
    }
}