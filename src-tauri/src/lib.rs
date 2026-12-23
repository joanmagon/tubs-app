use tauri::Manager;
use std::fs;
use std::path::PathBuf;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_persisted_scope::init())
        .setup(|app| {
            // Llegim el config.json per obtenir la carpeta d'imatges
            if let Ok(app_config_dir) = app.path().app_config_dir() {
                let config_path = app_config_dir.join("config.json");
                if let Ok(contingut) = fs::read_to_string(&config_path) {
                    if let Ok(config) = serde_json::from_str::<serde_json::Value>(&contingut) {
                        if let Some(carpeta) = config.get("carpeta_imatges").and_then(|v| v.as_str()) {
                            let path = PathBuf::from(carpeta);
                            // Afegim la carpeta a l'scope de l'assetProtocol
                            if let Ok(_) = app.asset_protocol_scope().allow_directory(&path, true) {
                                println!("✅ Scope d'assetProtocol afegit per: {:?}", path);
                            }
                        }
                    }
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
