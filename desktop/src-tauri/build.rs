fn main() {
    // Whose swif it opens is part of the build.
    println!("cargo:rerun-if-env-changed=SWIF_HOME");
    println!("cargo:rerun-if-env-changed=SWIF_LINKS");
    tauri_build::build()
}
