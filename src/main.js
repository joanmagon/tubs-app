// ==========================================
// 1. FUNCIONS BÀSIQUES I DE BASE DE DADES
// ==========================================

let paletaSeleccionadaId = null;
let rutaCarpetaImatges = null;

async function inicialitzarBaseDades() {
  try {
    const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
    await db.execute(`CREATE TABLE IF NOT EXISTS marques (id INTEGER PRIMARY KEY AUTOINCREMENT, codi TEXT NOT NULL UNIQUE, nom TEXT NOT NULL)`);
    await db.execute(`CREATE TABLE IF NOT EXISTS tubs (id INTEGER PRIMARY KEY AUTOINCREMENT, marca_id INTEGER NOT NULL, nom_color TEXT NOT NULL, pigments TEXT, codi_comercial TEXT, capacitat_ml INTEGER DEFAULT 15, quantitat_tubs INTEGER DEFAULT 1, prioritat TEXT, descatalogat INTEGER DEFAULT 0, granula TEXT, transparencia TEXT, estat TEXT, ruta_foto TEXT, ruta_mostra TEXT, tonalitat TEXT, FOREIGN KEY (marca_id) REFERENCES marques(id))`);
    await db.execute(`CREATE TABLE IF NOT EXISTS paletes (id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT NOT NULL, es_activa INTEGER DEFAULT 0)`);
    await db.execute(`CREATE TABLE IF NOT EXISTS tub_paleta (tub_id INTEGER NOT NULL, paleta_id INTEGER NOT NULL, posicio INTEGER DEFAULT 0, PRIMARY KEY (tub_id, paleta_id), FOREIGN KEY (tub_id) REFERENCES tubs(id) ON DELETE CASCADE, FOREIGN KEY (paleta_id) REFERENCES paletes(id) ON DELETE CASCADE)`);
    await db.execute(`CREATE TABLE IF NOT EXISTS configuracio (clau TEXT PRIMARY KEY, valor TEXT)`);
    await db.execute(`CREATE TABLE IF NOT EXISTS mescles (id INTEGER PRIMARY KEY AUTOINCREMENT, paleta_id INTEGER NOT NULL, nom_fitxer TEXT NOT NULL, FOREIGN KEY (paleta_id) REFERENCES paletes(id) ON DELETE CASCADE)`);
    // Afegir columna 'comentaris' a la taula tubs si no existeix
    try {
        const columnes = await db.select("PRAGMA table_info(tubs)");
        const teComentaris = columnes.some(c => c.name === 'comentaris');
        if (!teComentaris) {
            await db.execute("ALTER TABLE tubs ADD COLUMN comentaris TEXT");
            console.log("✅ Columna 'comentaris' afegida a la taula tubs.");
        }
    } catch (error) {
        console.error("Error comprovant la columna comentaris:", error);
    }    
    console.log('✅ Base de dades connectada');
  } catch (error) {
    console.error('Error inicialitzant BD:', error);
  }
}

async function mostrarBenvinguda() {
    // Comprovem si l'usuari ha marcat "No tornar a mostrar"
    const noMostrar = localStorage.getItem('no_mostrar_benvinguda');
    if (noMostrar === 'true') return;

    const idiomaActual = localStorage.getItem('idioma') || 'ca';
    const titol = traduccions[idiomaActual]['benvinguda_titol'] || "Benvingut";
    const contingut = traduccions[idiomaActual]['html_benvinguda'] || "";

    const dialog = document.getElementById('dialog-benvinguda');
    document.getElementById('benvinguda-titol').textContent = titol;
    document.getElementById('benvinguda-contingut').innerHTML = contingut;
    document.getElementById('check-no-mostrar').checked = false;

    // Esdeveniment per al botó OK
    document.getElementById('btn-benvinguda-ok').onclick = () => {
        if (document.getElementById('check-no-mostrar').checked) {
            localStorage.setItem('no_mostrar_benvinguda', 'true');
        }
        dialog.close();
    };

    dialog.showModal();
}

// Funció per mostrar un missatge informatiu (només botó "D'acord")

function mostrarMissatgePersonalitzat(text, titol = null) {
    return new Promise((resolve) => {
        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        const titolFinal = titol || traduccions[idiomaActual]['missatge_titol'] || "Informació";
        
        const dialog = document.getElementById('dialog-missatge');
        const titolEl = document.getElementById('dialog-missatge-titol');
        const textEl = document.getElementById('dialog-missatge-text');
        const btnCancelar = document.getElementById('btn-missatge-cancelar');
        const btnOk = document.getElementById('btn-missatge-ok');

        titolEl.textContent = titolFinal;
        textEl.textContent = text;
        btnCancelar.style.display = 'none';
        btnOk.textContent = traduccions[idiomaActual]['btn_dacord'] || "D'acord";

        btnOk.onclick = () => {
            dialog.close();
            resolve(true);
        };

        dialog.showModal();
    });
}


// Funció per mostrar una confirmació (botons "No" i "Sí")
function confirmarAccioPersonalitzada(text, titol = null) {
    return new Promise((resolve) => {
        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        const titolFinal = titol || traduccions[idiomaActual]['missatge_confirmacio'] || "Confirmació";
        
        const dialog = document.getElementById('dialog-missatge');
        const titolEl = document.getElementById('dialog-missatge-titol');
        const textEl = document.getElementById('dialog-missatge-text');
        const btnCancelar = document.getElementById('btn-missatge-cancelar');
        const btnOk = document.getElementById('btn-missatge-ok');

        titolEl.textContent = titolFinal;
        textEl.textContent = text;
        btnCancelar.style.display = 'inline-block';
        btnCancelar.textContent = traduccions[idiomaActual]['btn_no'] || "No";
        btnOk.textContent = traduccions[idiomaActual]['btn_si'] || "Sí";

        btnCancelar.onclick = () => {
            dialog.close();
            resolve(false);
        };

        btnOk.onclick = () => {
            dialog.close();
            resolve(true);
        };

        dialog.showModal();
    });
}

async function obtenirCarpetaImatges() {
    try {
        const path = window.__TAURI__.path;
        const fs = window.__TAURI__.fs;
        const appConfigDir = await path.appConfigDir();
        const rutaConfig = await path.join(appConfigDir, 'config.json');

        if (await fs.exists(rutaConfig)) {
            const contingut = await fs.readTextFile(rutaConfig);
            const config = JSON.parse(contingut);
            if (config.carpeta_imatges) {
                return config.carpeta_imatges;
            }
        }
    } catch (error) {
        console.error("Error llegint la configuració:", error);
    }
    const path = window.__TAURI__.path;
    const appConfigDir = await path.appConfigDir();
    return await path.join(appConfigDir, 'imatges');
}

async function guardarCarpetaImatges(novaRuta) {
    try {
        const path = window.__TAURI__.path;
        const fs = window.__TAURI__.fs;
        const appConfigDir = await path.appConfigDir();
        const rutaConfig = await path.join(appConfigDir, 'config.json');
        const config = { carpeta_imatges: novaRuta };
        await fs.writeTextFile(rutaConfig, JSON.stringify(config, null, 2));
        console.log("✅ Ruta d'imatges guardada a config.json:", novaRuta);
    } catch (error) {
        console.error("Error guardant la configuració:", error);
    }
}

async function refrescarScopeImatges() {
    try {
        const path = window.__TAURI__.path;
        const fs = window.__TAURI__.fs;
        const appConfigDir = await path.appConfigDir();
        const rutaConfig = await path.join(appConfigDir, 'config.json');

        if (await fs.exists(rutaConfig)) {
            const contingut = await fs.readTextFile(rutaConfig);
            const config = JSON.parse(contingut);
            if (config.carpeta_imatges) {
                await fs.exists(config.carpeta_imatges);
                console.log("✅ Scope d'imatges refrescat.");
            }
        }
    } catch (error) {
        console.log("No s'ha pogut refrescar l'scope.");
    }
}

function traduirValorBd(valor, tipus) {
    if (!valor || valor === 'NULL') {
        const idioma = localStorage.getItem('idioma') || 'ca';
        return traduccions[idioma]['opt_no_indicat'] || '-';
    }
    const idioma = localStorage.getItem('idioma') || 'ca';
    if (tipus === 'granula') {
        const clau = valor === 'S' ? 'opt_granulant' : (valor === 'N' ? 'opt_no_granulant' : 'opt_no_indicat');
        return traduccions[idioma][clau] || valor;
    }
    const clau = `opt_${tipus}_${valor}`; 
    return traduccions[idioma][clau] || valor; 
}

async function carregarTubs() {
  try {
    const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
    const filtreMarca = document.getElementById('filtre-marca').value;
    const filtreTransp = document.getElementById('filtre-transparencia').value;
    const filtreGranula = document.getElementById('filtre-granula').value;
    const filtreEstat = document.getElementById('filtre-estat').value;
    const filtreCerca = document.getElementById('filtre-cerca').value.trim();
    const filtrePaleta = document.getElementById('filtre-paleta').value;

    let query = `SELECT DISTINCT t.*, m.nom as nom_marca FROM tubs t JOIN marques m ON t.marca_id = m.id`;
    if (filtrePaleta) query += ` JOIN tub_paleta tp ON t.id = tp.tub_id`;
    query += ` WHERE 1=1`;
    let params = [];

    if (filtreMarca) { query += ` AND m.id = $${params.length + 1}`; params.push(filtreMarca); }
    if (filtreTransp) { query += ` AND t.transparencia = $${params.length + 1}`; params.push(filtreTransp); }
    if (filtreGranula) { query += ` AND t.granula = $${params.length + 1}`; params.push(filtreGranula); }
    if (filtreEstat) { query += ` AND t.estat = $${params.length + 1}`; params.push(filtreEstat); }
    if (filtrePaleta) { query += ` AND tp.paleta_id = $${params.length + 1}`; params.push(filtrePaleta); }
    if (filtreCerca) {
        query += ` AND (t.nom_color LIKE $${params.length + 1} OR t.pigments LIKE $${params.length + 1} OR t.codi_comercial LIKE $${params.length + 1})`;
        params.push(`%${filtreCerca}%`);
    }
    query += ` ORDER BY m.nom, t.nom_color`;
    const tubs = await db.select(query, params);

    const tbody = document.getElementById('taula-tubs-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const { convertFileSrc } = window.__TAURI__.core;
    const netejar = (valor) => (!valor || valor === 'NULL' || valor === 'null') ? '-' : valor;

    for (const tub of tubs) {
      let htmlImatge = '';
      let htmlMostra = '';
      let urlTub = '';
      let urlMostra = '';
      
      if (tub.ruta_foto && tub.ruta_foto !== 'NULL') {
          const rutaValida = await obtenirRutaImatgeValida(tub.ruta_foto);
          if (rutaValida) urlTub = convertFileSrc(rutaValida);
      }
      if (tub.ruta_mostra && tub.ruta_mostra !== 'NULL') {
          const rutaValida = await obtenirRutaImatgeValida(tub.ruta_mostra);
          if (rutaValida) urlMostra = convertFileSrc(rutaValida);
      }

      if (urlTub) {
        htmlImatge = `<img src="${urlTub}" class="miniatura-tub" data-tub="${urlTub}" data-mostra="${urlMostra}" style="width: 30px; height: 30px; object-fit: cover; border-radius: 4px; vertical-align: middle; margin-right: 8px; cursor: pointer;">`;
      }
      if (urlMostra) {
        htmlMostra = `<img src="${urlMostra}" class="miniatura-mostra" data-tub="${urlTub}" data-mostra="${urlMostra}" style="width: 30px; height: 30px; object-fit: cover; border-radius: 4px; vertical-align: middle; cursor: pointer;">`;
      }

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${htmlImatge} ${tub.nom_color}</td>
        <td>${htmlMostra}</td>
        <td>${tub.nom_marca}</td>
        <td>${netejar(tub.codi_comercial)}</td>
        <td>${tub.capacitat_ml || 15} ml</td>
        <td>${netejar(tub.pigments)}</td>
        <td>${tub.quantitat_tubs || 1}</td>
        <td>${traduirValorBd(tub.transparencia, 'transp')}</td>
        <td>${traduirValorBd(tub.granula, 'granula')}</td>
        <td>${traduirValorBd(tub.estat, 'estat')}</td>
        <td>${traduirValorBd(tub.tonalitat, 'calid')}</td>
        <td>${netejar(tub.comentaris)}</td>        
      `;
      tbody.appendChild(tr);
    }

    document.querySelectorAll('.miniatura-tub, .miniatura-mostra').forEach(img => {
        img.addEventListener('click', (e) => {
            const urlTub = e.target.getAttribute('data-tub');
            const urlMostra = e.target.getAttribute('data-mostra');
            const visorTub = document.getElementById('imatge-visor-tub');
            const visorMostra = document.getElementById('imatge-visor-mostra');
            const contenidorTub = document.getElementById('contenidor-tub');
            const contenidorMostra = document.getElementById('contenidor-mostra');

            if (urlTub && urlTub !== 'null') { visorTub.src = urlTub; contenidorTub.style.display = 'block'; } else { contenidorTub.style.display = 'none'; }
            if (urlMostra && urlMostra !== 'null') { visorMostra.src = urlMostra; contenidorMostra.style.display = 'block'; } else { contenidorMostra.style.display = 'none'; }
            document.getElementById('dialog-visor').showModal();
        });
    });

    document.getElementById('comptador-tubs').textContent = `${tubs.length} Tubs`;
  } catch (error) {
    console.error('Error carregant tubs:', error);
  }
}

async function carregarDesplegablesMarques() {
  try {
    const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
    const marques = await db.select('SELECT id, nom FROM marques ORDER BY nom');
    const idiomaActual = localStorage.getItem('idioma') || 'ca';

    const selectFiltre = document.getElementById('filtre-marca');
    selectFiltre.innerHTML = ''; 
    const optionTots = document.createElement('option');
    optionTots.value = "";
    optionTots.textContent = traduccions[idiomaActual]["tubs_filtre_marca"];
    selectFiltre.appendChild(optionTots);

    const selectForm = document.getElementById('marca');
    selectForm.innerHTML = ''; 
    const optionFormDefault = document.createElement('option');
    optionFormDefault.value = "";
    optionFormDefault.textContent = traduccions[idiomaActual]["form_selecciona_marca"];
    selectForm.appendChild(optionFormDefault);

    marques.forEach(m => {
      const optionFiltre = document.createElement('option');
      optionFiltre.value = m.id;
      optionFiltre.textContent = m.nom;
      selectFiltre.appendChild(optionFiltre);

      const optionForm = document.createElement('option');
      optionForm.value = m.nom;
      optionForm.textContent = m.nom;
      selectForm.appendChild(optionForm);
    });
  } catch (error) {
    console.error('Error carregant marques:', error);
  }
}

async function obtenirRutaImatgeValida(nomFitxer) {
    if (!nomFitxer || nomFitxer === 'NULL') return null;
    const path = window.__TAURI__.path;
    const fs = window.__TAURI__.fs;
    const carpetaConfigurada = await obtenirCarpetaImatges();
    
    let rutaCandidata = await path.join(carpetaConfigurada, nomFitxer);
    if (await fs.exists(rutaCandidata)) return rutaCandidata;

    const appConfigDir = await path.appConfigDir();
    let rutaPerDefecte = await path.join(appConfigDir, 'imatges', nomFitxer);
    if (await fs.exists(rutaPerDefecte)) return rutaPerDefecte;

    return null;
}

async function obtenirImatgesMescles() {
    try {
        const path = window.__TAURI__.path;
        const fs = window.__TAURI__.fs;
        const carpetaImatges = await obtenirCarpetaImatges();
        const carpetaMescles = await path.join(carpetaImatges, 'mescles');
        if (!(await fs.exists(carpetaMescles))) return [];
        const fitxers = await fs.readDir(carpetaMescles);
        const extensionsValides = ['png', 'jpg', 'jpeg', 'webp'];
        const imatges = fitxers.filter(f => extensionsValides.includes(f.name.split('.').pop().toLowerCase()));
        return imatges.map(f => f.name);
    } catch (error) {
        console.error("Error llegint carpeta de mescles:", error);
        return [];
    }
}

// ==========================================
// 2. LÒGICA DE LA INTERFÍCIE (DOMContentLoaded)
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
    const previewImatge = document.getElementById('preview-imatge');
    const previewMostra = document.getElementById('preview-mostra');
    
    await inicialitzarBaseDades();
    await mostrarBenvinguda();

    const carpetaActual = await obtenirCarpetaImatges();
    const fs = window.__TAURI__.fs;
    const path = window.__TAURI__.path;
    
    // 1. Assegurar que existeix la carpeta d'imatges (amb recursive: true)
    if (!(await fs.exists(carpetaActual))) {
        await fs.mkdir(carpetaActual, { recursive: true });
        console.log("✅ Carpeta d'imatges creada.");
    }
    
    await refrescarScopeImatges();

    // 2. Assegurar que existeix la subcarpeta 'mescles' (amb recursive: true)
    const carpetaMescles = await path.join(carpetaActual, 'mescles');
    if (!(await fs.exists(carpetaMescles))) {
        await fs.mkdir(carpetaMescles, { recursive: true });
        console.log("✅ Subcarpeta 'mescles' creada.");
    }

    const selectorIdioma = document.getElementById('selector-idioma');
    const idiomaGuardat = localStorage.getItem('idioma') || 'ca';
    selectorIdioma.value = idiomaGuardat;
    aplicarIdioma(idiomaGuardat); 

    const rutaActual = await obtenirCarpetaImatges();
    const idiomaAct = localStorage.getItem('idioma') || 'ca';
    const textRuta = traduccions[idiomaAct]['info_ruta_actual'] || "Ubicació actual:";
    document.getElementById('info-ruta-imatges').innerHTML = `
        <strong>${textRuta}</strong><br>
        <span title="${rutaActual}">${rutaActual.length > 30 ? '...' + rutaActual.slice(-27) : rutaActual}</span>
    `;

    await carregarDesplegablesMarques(); 

    setTimeout(async () => {
        await carregarTubs();
    }, 1000);

    await carregarPaletesPerMescles();

    document.getElementById('selector-paleta-mescles').addEventListener('change', async (e) => {
        const paletaId = e.target.value;

                if (!paletaId) {
            // Netegem tota la pantalla de mescles
            document.getElementById('tira-mostres-paleta').innerHTML = '';
            document.getElementById('selector-mescla').innerHTML = '';
            document.getElementById('imatge-mescla-gran').style.display = 'none';
            return;
        }
        await carregarMostresPaleta(paletaId);
        await carregarMescles(paletaId);
    });

    document.getElementById('selector-mescla').addEventListener('change', async (e) => {
        const mesclaId = e.target.value;
        if (!mesclaId) return;
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const resultat = await db.select('SELECT nom_fitxer FROM mescles WHERE id = $1', [mesclaId]);
        if (resultat.length > 0) await mostrarMescla(resultat[0].nom_fitxer);
    });

    document.getElementById('btn-afegir-mescla').addEventListener('click', afegirMescla);
    document.getElementById('btn-eliminar-mescla').addEventListener('click', eliminarMescla);
    document.getElementById('btn-exportar-mescles-pdf').addEventListener('click', exportarMesclesPDF);

    selectorIdioma.addEventListener('change', async (e) => {
        const nouIdioma = e.target.value;
        aplicarIdioma(nouIdioma);
        await carregarDesplegablesMarques(); 
        await carregarPaletesPerMescles();
        
        if (dialog.open) {
            if (inputIdEdicio.value) {
                dialogTitol.textContent = traduccions[nouIdioma]['form_titol_editar'];
            } else {
                dialogTitol.textContent = traduccions[nouIdioma]['form_titol_afegir'];
            }
        }
        
        const rutaActual = await obtenirCarpetaImatges();
        const textRuta = traduccions[e.target.value]['info_ruta_actual'] || "Ubicació actual:";
        document.getElementById('info-ruta-imatges').innerHTML = `
            <strong>${textRuta}</strong><br>
            <span title="${rutaActual}">${rutaActual.length > 30 ? '...' + rutaActual.slice(-27) : rutaActual}</span>
        `;   
    });

    document.getElementById('filtre-marca').addEventListener('change', carregarTubs);
    document.getElementById('filtre-transparencia').addEventListener('change', carregarTubs);
    document.getElementById('filtre-granula').addEventListener('change', carregarTubs);
    document.getElementById('filtre-estat').addEventListener('change', carregarTubs);
    document.getElementById('filtre-cerca').addEventListener('input', carregarTubs);
    document.getElementById('filtre-paleta').addEventListener('change', carregarTubs);

    const navButtons = document.querySelectorAll('.nav-btn');
    const views = document.querySelectorAll('.view');
    navButtons.forEach(btn => {
        btn.addEventListener('click', async () => {
            navButtons.forEach(b => b.classList.remove('active'));
            views.forEach(v => v.classList.remove('active'));
            btn.classList.add('active');
            const target = btn.getAttribute('data-target');
            document.getElementById(`view-${target}`).classList.add('active');
            if (target === 'estadistiques') await carregarEstadistiques();
        });
    });

    document.getElementById('btn-config-imatges').addEventListener('click', async () => {
        try {
            const { open } = window.__TAURI__.dialog;
            const path = window.__TAURI__.path;
            const carpetaTriada = await open({ directory: true, multiple: false, defaultPath: await path.homeDir() });
            if (carpetaTriada) {
                await guardarCarpetaImatges(carpetaTriada);
                await mostrarMissatgePersonalitzat("Carpeta d'imatges actualitzada. L'aplicació es recarregarà per aplicar els canvis.");
                window.location.reload(); 
            }
        } catch (error) {
            console.error("Error configurant la carpeta:", error);
        }
    });

    const dialog = document.getElementById('dialog-afegir-tub');
    const dialogTitol = document.getElementById('dialog-titol');
    const form = document.getElementById('form-afegir-tub');
    const inputIdEdicio = document.getElementById('tub-id-edicio');
    
    let rutaImatgeTriada = null;
    let rutaMostraTriada = null;

    const netejarFormulari = () => {
        document.getElementById('llista-paletes-tub').innerHTML = '';
        form.reset();
        inputIdEdicio.value = "";
        rutaImatgeTriada = null;
        rutaMostraTriada = null;
        document.getElementById('nom-imatge-triada').textContent = "Cap imatge";
        document.getElementById('nom-mostra-triada').textContent = "Cap mostra";
        document.getElementById('preview-imatge').style.display = 'none';
        document.getElementById('preview-mostra').style.display = 'none';
        dialogTitol.textContent = traduccions[localStorage.getItem('idioma') || 'ca']['form_titol_afegir'];
        document.getElementById('btn-eliminar-tub').style.display = "none";
        document.getElementById('comentaris').value = '';
    };

    document.getElementById('btn-afegir-tub').addEventListener('click', async () => {
        netejarFormulari();
        await carregarCasellesPaletes();
        dialog.showModal();
    });

    document.getElementById('btn-cancelar').addEventListener('click', () => {
        dialog.close();
        netejarFormulari();
    });

    document.getElementById('btn-triar-imatge').addEventListener('click', async () => {
        const { open } = window.__TAURI__.dialog;
        const carpetaImatges = await obtenirCarpetaImatges();
        const fitxer = await open({
            multiple: false, directory: false, defaultPath: carpetaImatges,
            filters: [{ name: 'Imatges', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
        });
        if (fitxer) {
            rutaImatgeTriada = fitxer;
            document.getElementById('nom-imatge-triada').textContent = fitxer.split('/').pop().split('\\').pop();
            const { convertFileSrc } = window.__TAURI__.core;
            previewImatge.src = convertFileSrc(fitxer);
            previewImatge.style.display = 'block';
        }
    });

    document.getElementById('btn-triar-mostra').addEventListener('click', async () => {
        const { open } = window.__TAURI__.dialog;
        const carpetaImatges = await obtenirCarpetaImatges();
        const fitxer = await open({
            multiple: false, directory: false, defaultPath: carpetaImatges,
            filters: [{ name: 'Imatges', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
        });
        if (fitxer) {
            rutaMostraTriada = fitxer;
            document.getElementById('nom-mostra-triada').textContent = fitxer.split('/').pop().split('\\').pop();
            const { convertFileSrc } = window.__TAURI__.core;
            previewMostra.src = convertFileSrc(fitxer);
            previewMostra.style.display = 'block';
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const idEdicio = inputIdEdicio.value;
        const nomMarca = document.getElementById('marca').value.trim();
        const nomColor = document.getElementById('nom_color').value.trim();
        const pigments = document.getElementById('pigments').value.trim();
        const transparencia = document.getElementById('transparencia').value;
        const quantitat = parseInt(document.getElementById('quantitat').value);
        const granula = document.getElementById('granula').value;
        const tonalitat = document.getElementById('tonalitat').value;
        const estat = document.getElementById('estat').value;
        const prioritat = document.getElementById('prioritat').value;
        const codiComercial = document.getElementById('codi_comercial').value.trim();
        const capacitat = parseInt(document.getElementById('capacitat').value);
        const comentaris = document.getElementById('comentaris').value.trim();        

        try {
            const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
            const fs = window.__TAURI__.fs;
            const path = window.__TAURI__.path;
            const carpetaImatges = await obtenirCarpetaImatges();

            if (!(await fs.exists(carpetaImatges))) await fs.mkdir(carpetaImatges);

            let marcaResult = await db.select('SELECT id FROM marques WHERE nom = $1', [nomMarca]);
            let marcaId = marcaResult.length === 0 
                ? (await db.execute('INSERT INTO marques (codi, nom) VALUES ($1, $2)', [nomMarca.substring(0, 3).toUpperCase(), nomMarca])).lastInsertId
                : marcaResult[0].id;

            let nomFitxerImatge = null;
            if (rutaImatgeTriada) {
                nomFitxerImatge = `${Date.now()}_tub.${rutaImatgeTriada.split('.').pop()}`;
                await fs.copyFile(rutaImatgeTriada, await path.join(carpetaImatges, nomFitxerImatge));
            }

            let nomFitxerMostra = null;
            if (rutaMostraTriada) {
                nomFitxerMostra = `${Date.now()}_mostra.${rutaMostraTriada.split('.').pop()}`;
                await fs.copyFile(rutaMostraTriada, await path.join(carpetaImatges, nomFitxerMostra));
            }

            let idTubFinal = null;

            if (idEdicio) {
                let query = `UPDATE tubs SET marca_id=$1, nom_color=$2, pigments=$3, transparencia=$4, quantitat_tubs=$5, granula=$6, tonalitat=$7, estat=$8, prioritat=$9, codi_comercial=$10, capacitat_ml=$11, comentaris=$12`;
                let params = [marcaId, nomColor, pigments, transparencia, quantitat, granula, tonalitat, estat, prioritat, codiComercial, capacitat, comentaris];
                if (nomFitxerImatge) { query += `, ruta_foto=$${params.length + 1}`; params.push(nomFitxerImatge); }
                if (nomFitxerMostra) { query += `, ruta_mostra=$${params.length + 1}`; params.push(nomFitxerMostra); }
                query += ` WHERE id=$${params.length + 1}`;
                params.push(idEdicio);
                await db.execute(query, params);
                idTubFinal = idEdicio;
            } else {
                const resultat = await db.execute(
            `INSERT INTO tubs (marca_id, nom_color, pigments, transparencia, quantitat_tubs, granula, tonalitat, estat, prioritat, codi_comercial, capacitat_ml, ruta_foto, ruta_mostra, comentaris) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
            [marcaId, nomColor, pigments, transparencia, quantitat, granula, tonalitat, estat, prioritat, codiComercial, capacitat, nomFitxerImatge, nomFitxerMostra, comentaris]
                );
                idTubFinal = resultat.lastInsertId;
            }

            const paletesSeleccionades = Array.from(document.querySelectorAll('#llista-paletes-tub input[type="checkbox"]:checked')).map(cb => cb.value);
            await db.execute('DELETE FROM tub_paleta WHERE tub_id = $1', [idTubFinal]);
            for (let i = 0; i < paletesSeleccionades.length; i++) {
                const paletaId = paletesSeleccionades[i];
                const maxPos = await db.select('SELECT MAX(posicio) as max_pos FROM tub_paleta WHERE paleta_id = $1', [paletaId]);
                const novaPosicio = (maxPos[0].max_pos || 0) + 1;
                await db.execute('INSERT INTO tub_paleta (tub_id, paleta_id, posicio) VALUES ($1, $2, $3)', [idTubFinal, paletaId, novaPosicio]);
            }

            dialog.close();
            netejarFormulari();
            await carregarTubs();
            await carregarPaletes();
        } catch (error) {
            console.error('Error desant el tub:', error);
            await mostrarMissatgePersonalitzat('Hi ha hagut un error al desar el tub.');
        }
    });

    document.getElementById('btn-eliminar-tub').addEventListener('click', async () => {
        const idEdicio = inputIdEdicio.value;
        if (!idEdicio) return;

        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        const confirmacio = await confirmarAccioPersonalitzada(
            traduccions[idiomaActual]['confirm_eliminar_tub'] || "Segur que vols eliminar aquest tub?",
            traduccions[idiomaActual]['form_btn_eliminar'] || 'Eliminar Tub'
        );
        if (!confirmacio) return;

        try {
            const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
            await db.execute('DELETE FROM tubs WHERE id = $1', [idEdicio]);
            dialog.close();
            netejarFormulari();
            await carregarTubs();
        } catch (error) {
            console.error("Error eliminant el tub:", error);
        }
    });

    document.getElementById('taula-tubs').addEventListener('dblclick', async (e) => {
        if (e.target.tagName === 'IMG') return;
        const fila = e.target.closest('tr');
        if (!fila) return;
        const nomColorFila = fila.querySelector('td').textContent.trim();
        try {
            const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
            const resultat = await db.select(`SELECT t.*, m.nom as nom_marca FROM tubs t JOIN marques m ON t.marca_id = m.id WHERE t.nom_color = $1`, [nomColorFila]);
            if (resultat.length > 0) {
                const tub = resultat[0];
                netejarFormulari();
                inputIdEdicio.value = tub.id;
                document.getElementById('marca').value = tub.nom_marca;
                document.getElementById('nom_color').value = tub.nom_color;
                document.getElementById('pigments').value = tub.pigments || '';
                document.getElementById('transparencia').value = tub.transparencia || 'Transparent';
                document.getElementById('quantitat').value = tub.quantitat_tubs || 1;
                document.getElementById('granula').value = tub.granula || 'No indicat';
                document.getElementById('tonalitat').value = tub.tonalitat || 'No indicat';
                document.getElementById('estat').value = tub.estat || 'Nou';
                document.getElementById('prioritat').value = tub.prioritat || 'Normal';
                document.getElementById('codi_comercial').value = tub.codi_comercial === 'NULL' ? '' : (tub.codi_comercial || '');
                document.getElementById('capacitat').value = tub.capacitat_ml || 15;
                document.getElementById('comentaris').value = tub.comentaris || '';                

                const { convertFileSrc } = window.__TAURI__.core;
                const path = window.__TAURI__.path;
                const carpetaImatges = await obtenirCarpetaImatges();
                if (tub.ruta_foto) {
                    document.getElementById('nom-imatge-triada').textContent = "Imatge actual";
                    const url = convertFileSrc(await path.join(carpetaImatges, tub.ruta_foto));
                    previewImatge.src = url;
                    previewImatge.style.display = 'block';
                }
                if (tub.ruta_mostra) {
                    document.getElementById('nom-mostra-triada').textContent = "Mostra actual";
                    const url = convertFileSrc(await path.join(carpetaImatges, tub.ruta_mostra));
                    previewMostra.src = url;
                    previewMostra.style.display = 'block';
                }

                dialogTitol.textContent = traduccions[localStorage.getItem('idioma') || 'ca']['form_titol_editar'];
                document.getElementById('btn-eliminar-tub').style.display = "block";
                await carregarCasellesPaletes(tub.id);
                dialog.showModal();
            }
        } catch (error) {
            console.error("Error carregant el tub per editar:", error);
        }
    });

    await carregarPaletes();

    document.getElementById('selector-paleta').addEventListener('change', (e) => {
        paletaSeleccionadaId = e.target.value;
        carregarTubsDePaleta(paletaSeleccionadaId);
    });

    document.getElementById('btn-nova-paleta').addEventListener('click', () => {
        document.getElementById('form-nova-paleta').reset();
        document.getElementById('dialog-nova-paleta').showModal();
    });

    document.getElementById('btn-eliminar-paleta').addEventListener('click', async () => {
        if (!paletaSeleccionadaId) return;
        try {
            const idiomaActual = localStorage.getItem('idioma') || 'ca';
            const resposta = await confirmarAccioPersonalitzada(
                traduccions[idiomaActual]['confirm_esborrar_paleta'] || "Segur que vols esborrar aquesta paleta?",
                traduccions[idiomaActual]['titol_esborrar_paleta'] || "Eliminar paleta");
            if (resposta) {
                const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
                await db.execute('DELETE FROM paletes WHERE id = $1', [paletaSeleccionadaId]);
                paletaSeleccionadaId = null;
                document.getElementById('filtre-paleta').value = '';
                await carregarTubs();
                await carregarPaletes();
            }
        } catch (error) {
            console.error("Error esborrant la paleta:", error);
        }
    });

    document.getElementById('btn-cancelar-nova-paleta').addEventListener('click', () => {
        document.getElementById('dialog-nova-paleta').close();
    });

    document.getElementById('form-nova-paleta').addEventListener('submit', async (e) => {
        e.preventDefault();
        const nom = document.getElementById('nom-nova-paleta').value.trim();
        if (nom !== "") {
            try {
                const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
                const res = await db.execute('INSERT INTO paletes (nom) VALUES ($1)', [nom]);
                paletaSeleccionadaId = res.lastInsertId;
                document.getElementById('dialog-nova-paleta').close();
                await carregarPaletes();
            } catch (error) {
                console.error("Error creant paleta:", error);
            }
        }
    });

    document.getElementById('btn-afegir-tub-paleta').addEventListener('click', async () => {
        if (!paletaSeleccionadaId) {
            await mostrarMissatgePersonalitzat("Primer crea una paleta.");
            return;
        }
        try {
            const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
            const totsTubs = await db.select('SELECT t.id, t.nom_color, t.ruta_mostra, t.ruta_foto, m.nom as nom_marca FROM tubs t JOIN marques m ON t.marca_id = m.id ORDER BY m.nom, t.nom_color');
            const tubsALaPaleta = await db.select('SELECT tub_id FROM tub_paleta WHERE paleta_id = $1', [paletaSeleccionadaId]);
            const idsALaPaleta = tubsALaPaleta.map(t => t.tub_id);

            const llista = document.getElementById('llista-tubs-disponibles');
            llista.innerHTML = '';

            const path = window.__TAURI__.path;
            const { convertFileSrc } = window.__TAURI__.core;
            const carpetaImatges = await obtenirCarpetaImatges();
            const idiomaActual = localStorage.getItem('idioma') || 'ca';

            for (const tub of totsTubs) {
                if (!idsALaPaleta.includes(tub.id)) {
                    let urlImatge = '';
                    if (tub.ruta_mostra && tub.ruta_mostra !== 'NULL') {
                        const rutaValida = await obtenirRutaImatgeValida(tub.ruta_mostra);
                        if (rutaValida) urlImatge = convertFileSrc(rutaValida);
                    } else if (tub.ruta_foto && tub.ruta_foto !== 'NULL') {
                        const rutaValida = await obtenirRutaImatgeValida(tub.ruta_foto);
                        if (rutaValida) urlImatge = convertFileSrc(rutaValida);
                    }

                    const div = document.createElement('div');
                    div.className = 'tub-seleccio-item';
                    div.innerHTML = `
                        <input type="checkbox" id="check-tub-${tub.id}" value="${tub.id}">
                        ${urlImatge ? `<img src="${urlImatge}" style="width: 30px; height: 30px; object-fit: cover; border-radius: 4px; margin-right: 10px;">` : `<div style="width: 30px; height: 30px; background: #eee; border-radius: 4px; margin-right: 10px;"></div>`}
                        <label for="check-tub-${tub.id}">${tub.nom_color} <small>(${tub.nom_marca})</small></label>
                    `;
                    llista.appendChild(div);
                }
            }

            if (llista.innerHTML === '') {
                llista.innerHTML = `<p>${traduccions[idiomaActual]['dialog_paleta_buit']}</p>`;
            }

            document.getElementById('dialog-afegir-tub-paleta').showModal();
        } catch (error) {
            console.error("Error preparant el diàleg de tubs:", error);
        }
    });

    document.getElementById('btn-cancelar-tubs-paleta').addEventListener('click', () => {
        document.getElementById('dialog-afegir-tub-paleta').close();
    });

    document.getElementById('form-afegir-tub-paleta').addEventListener('submit', async (e) => {
        e.preventDefault();
        const checkboxes = document.querySelectorAll('#llista-tubs-disponibles input[type="checkbox"]:checked');
        if (checkboxes.length === 0) return;
        try {
            const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
            const maxPos = await db.select('SELECT MAX(posicio) as max_pos FROM tub_paleta WHERE paleta_id = $1', [paletaSeleccionadaId]);
            let properaPosicio = (maxPos[0].max_pos || 0) + 1;
            for (const check of checkboxes) {
                const tubId = check.value;
                await db.execute('INSERT INTO tub_paleta (tub_id, paleta_id, posicio) VALUES ($1, $2, $3)', [tubId, paletaSeleccionadaId, properaPosicio]);
                properaPosicio++;
            }
            document.getElementById('dialog-afegir-tub-paleta').close();
            await carregarTubsDePaleta(paletaSeleccionadaId);
        } catch (error) {
            console.error("Error afegint tubs a la paleta:", error);
        }
    });

    document.getElementById('btn-exportar-pdf').addEventListener('click', exportarPaletaPDF);
    document.getElementById('btn-exportar-tubs-pdf').addEventListener('click', exportarTubsPDF);
    document.getElementById('btn-exportar-tubs-txt').addEventListener('click', exportarTubsTXT);

    document.getElementById('btn-sortir').addEventListener('click', async () => {
        try {
            const idiomaActual = localStorage.getItem('idioma') || 'ca';
            const resposta = await confirmarAccioPersonalitzada(
                traduccions[idiomaActual]['sortir_confirm'] || "Segur que vols tancar l'aplicació?",
                traduccions[idiomaActual]['sortir_titol'] || 'Tancar Aplicació'
            );
            if (resposta) {
                const { getCurrentWindow } = window.__TAURI__.window;
                await getCurrentWindow().close();
            }
        } catch (error) {
            console.error("Error tancant l'aplicació:", error);
        }
    }); 

    const dialogNovaMarca = document.getElementById('dialog-nova-marca');
    const formNovaMarca = document.getElementById('form-nova-marca');

    document.getElementById('btn-nova-marca').addEventListener('click', () => {
        formNovaMarca.reset();
        dialogNovaMarca.showModal();
    });

    document.getElementById('btn-cancelar-nova-marca').addEventListener('click', () => {
        dialogNovaMarca.close();
    });

    formNovaMarca.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nomMarca = document.getElementById('nom-nova-marca').value.trim();
        if (nomMarca) {
            try {
                const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
                const codiMarca = nomMarca.substring(0, 3).toUpperCase();
                const existeix = await db.select('SELECT id FROM marques WHERE nom = $1', [nomMarca]);
                if (existeix.length > 0) {
                    await mostrarMissatgePersonalitzat("Aquesta marca ja existeix.");
                    return;
                }
                await db.execute('INSERT INTO marques (codi, nom) VALUES ($1, $2)', [codiMarca, nomMarca]);
                dialogNovaMarca.close();
                await carregarDesplegablesMarques();
                document.getElementById('marca').value = nomMarca;
                const idiomaActual = localStorage.getItem('idioma') || 'ca';
                await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['marca_creada_ok']);
            } catch (error) {
                console.error("Error creant la marca:", error);
                await mostrarMissatgePersonalitzat("Error creant la marca.");
            }
        }
    });

    document.getElementById('btn-eliminar-marca').addEventListener('click', async () => {
        const selectMarca = document.getElementById('filtre-marca');
        const marcaId = selectMarca.value;
        if (!marcaId) {
            await mostrarMissatgePersonalitzat("Selecciona una marca al filtre per poder-la esborrar.");
            return;
        }
        try {
            const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
            const tubsAssociats = await db.select('SELECT id FROM tubs WHERE marca_id = $1', [marcaId]);
            if (tubsAssociats.length > 0) {
                const idiomaActual = localStorage.getItem('idioma') || 'ca';
                await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['marca_no_esborrar']);
                return;
            }
            const idiomaActual = localStorage.getItem('idioma') || 'ca';
            const confirmacio = await confirmarAccioPersonalitzada(
                traduccions[idiomaActual]['confirm_esborrar_marca'],
                'Esborrar Marca'
            );
            if (confirmacio) {
                await db.execute('DELETE FROM marques WHERE id = $1', [marcaId]);
                await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['marca_esborrada_ok']);
                await carregarDesplegablesMarques();
                await carregarTubs();
            }
        } catch (error) {
            console.error("Error esborrant la marca:", error);
        }
    });

    document.getElementById('btn-backup').addEventListener('click', exportarBackup);
    document.getElementById('btn-reset-bd').addEventListener('click', resetBaseDades);
    document.getElementById('btn-restaurar').addEventListener('click', restaurarBackup);
        // Botó per tornar a veure la benvinguda
    document.getElementById('btn-mostrar-benvinguda').addEventListener('click', () => {
        localStorage.removeItem('no_mostrar_benvinguda');
        mostrarBenvinguda();
    });

});//final DOMContentLoaded

// ==========================================
// 3. MÒDUL DE PALETES
// ==========================================

async function carregarPaletes() {
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const paletes = await db.select('SELECT * FROM paletes ORDER BY nom');
        const selector = document.getElementById('selector-paleta');
        selector.innerHTML = '';
        if (paletes.length === 0) {
            selector.innerHTML = '<option value="">No hi ha paletes</option>';
            document.getElementById('graella-paleta').innerHTML = '<p>No tens cap paleta creada. Clica "+ Nova Paleta" per començar.</p>';
            return;
        }
        paletes.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            option.textContent = p.nom;
            selector.appendChild(option);
        });
        if (!paletaSeleccionadaId || !paletes.find(p => p.id == paletaSeleccionadaId)) {
            paletaSeleccionadaId = paletes[0].id;
        }
        selector.value = paletaSeleccionadaId;
        await carregarTubsDePaleta(paletaSeleccionadaId);
        const selectFiltrePaleta = document.getElementById('filtre-paleta');
        selectFiltrePaleta.innerHTML = '<option value="">Totes les paletes</option>';
        paletes.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            option.textContent = p.nom;
            selectFiltrePaleta.appendChild(option);
        });
    } catch (error) {
        console.error("Error carregant paletes:", error);
    }
}

async function carregarTubsDePaleta(paletaId) {
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const tubs = await db.select(`
            SELECT t.*, m.nom as nom_marca, tp.posicio 
            FROM tub_paleta tp
            JOIN tubs t ON tp.tub_id = t.id
            JOIN marques m ON t.marca_id = m.id
            WHERE tp.paleta_id = $1
            ORDER BY tp.posicio ASC
        `, [paletaId]);

        const graella = document.getElementById('graella-paleta');
        graella.innerHTML = '';

        if (tubs.length === 0) {
            graella.innerHTML = '<p style="grid-column: 1 / -1; color: #6b7280;">Aquesta paleta està buida. Afegeix-hi tubs!</p>';
            return;
        }

        const { convertFileSrc } = window.__TAURI__.core;

        for (let index = 0; index < tubs.length; index++) {
            const tub = tubs[index];
            let urlImatge = '';
            
            if (tub.ruta_mostra && tub.ruta_mostra !== 'NULL') {
                const rutaValida = await obtenirRutaImatgeValida(tub.ruta_mostra);
                if (rutaValida) urlImatge = convertFileSrc(rutaValida);
            } else if (tub.ruta_foto && tub.ruta_foto !== 'NULL') {
                const rutaValida = await obtenirRutaImatgeValida(tub.ruta_foto);
                if (rutaValida) urlImatge = convertFileSrc(rutaValida);
            }

            const card = document.createElement('div');
            card.className = 'targeta-paleta';
            card.innerHTML = `
                <div class="posicio-badge">${tub.posicio}</div>
                <button class="btn-eliminar-paleta" data-id="${tub.id}" title="Treure de la paleta">X</button>
                ${urlImatge ? `<img src="${urlImatge}" class="imatge-principal">` : `<div style="height: 120px; background: #f3f4f6; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #9ca3af; margin-bottom: 10px;">Sense imatge</div>`}
                <h4>${tub.nom_color}</h4>
                <div class="marca-text">${tub.nom_marca}</div>
                <div class="controls-reordenar">
                    <button class="btn-moure btn-amunt" data-index="${index}" title="Moure amunt">▲</button>
                    <button class="btn-moure btn-avall" data-index="${index}" title="Moure avall">▼</button>
                </div>
            `;

            card.querySelector('.btn-eliminar-paleta').addEventListener('click', async (e) => {
                const tubId = e.target.getAttribute('data-id');
                const idiomaActual = localStorage.getItem('idioma') || 'ca'; // <-- AFEGEIX AIXÒ
                const confirmacio = await confirmarAccioPersonalitzada(
                    traduccions[idiomaActual]['missatge_esborrar_tub_paleta'] || "Segur que vols treure aquest tub de la paleta?",
                    traduccions[idiomaActual]['titol_esborrar_tub_paleta'] || "Eliminar tub paleta");
                if (confirmacio) {
                    const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
                    await db.execute('DELETE FROM tub_paleta WHERE tub_id = $1 AND paleta_id = $2', [tubId, paletaId]);
                    await reassignarPosicionsPaleta(paletaId);
                    await carregarTubsDePaleta(paletaId);
                }
            });

            card.querySelector('.btn-amunt').addEventListener('click', async (e) => {
                const idx = parseInt(e.target.getAttribute('data-index'));
                if (idx > 0) await moureTub(paletaId, idx, idx - 1);
            });

            card.querySelector('.btn-avall').addEventListener('click', async (e) => {
                const idx = parseInt(e.target.getAttribute('data-index'));
                if (idx < tubs.length - 1) await moureTub(paletaId, idx, idx + 1);
            });

            graella.appendChild(card);
        }
    } catch (error) {
        console.error("Error carregant tubs de la paleta:", error);
    }
}

async function reassignarPosicionsPaleta(paletaId) {
    const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
    const tubs = await db.select('SELECT tub_id FROM tub_paleta WHERE paleta_id = $1 ORDER BY posicio ASC', [paletaId]);
    for (let i = 0; i < tubs.length; i++) {
        await db.execute('UPDATE tub_paleta SET posicio = $1 WHERE tub_id = $2 AND paleta_id = $3', [i + 1, tubs[i].tub_id, paletaId]);
    }
}

async function moureTub(paletaId, indexActual, indexNou) {
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        let tubs = await db.select('SELECT tub_id FROM tub_paleta WHERE paleta_id = $1 ORDER BY posicio ASC', [paletaId]);
        const tubQueEsMou = tubs.splice(indexActual, 1)[0];
        tubs.splice(indexNou, 0, tubQueEsMou);
        for (let i = 0; i < tubs.length; i++) {
            await db.execute('UPDATE tub_paleta SET posicio = $1 WHERE tub_id = $2 AND paleta_id = $3', [i + 1, tubs[i].tub_id, paletaId]);
        }
        await carregarTubsDePaleta(paletaId);
    } catch (error) {
        console.error("Error movent el tub:", error);
    }
}

async function exportarPaletaPDF() {
    if (!paletaSeleccionadaId) return await mostrarMissatgePersonalitzat("No hi ha cap paleta seleccionada.");
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const paletaInfo = await db.select('SELECT nom FROM paletes WHERE id = $1', [paletaSeleccionadaId]);
        const nomPaleta = paletaInfo[0]?.nom || "Paleta";
        const tubs = await db.select(`
            SELECT t.nom_color, m.nom as marca, t.codi_comercial, t.transparencia, t.granula, t.ruta_mostra, t.ruta_foto
            FROM tub_paleta tp
            JOIN tubs t ON tp.tub_id = t.id
            JOIN marques m ON t.marca_id = m.id
            WHERE tp.paleta_id = $1
            ORDER BY tp.posicio ASC
        `, [paletaSeleccionadaId]);
        if (tubs.length === 0) return await mostrarMissatgePersonalitzat("La paleta està buida.");

        const path = window.__TAURI__.path;
        const { convertFileSrc } = window.__TAURI__.core;
        const carpetaImatges = await obtenirCarpetaImatges();
        const dataActual = new Date().toLocaleDateString('ca-ES', { year: 'numeric', month: 'long', day: 'numeric' });

        const contenidor = document.createElement('div');
        contenidor.style.cssText = 'position: fixed; left: -9999px; top: 0; width: 800px; background: white; padding: 20px; font-family: sans-serif;';
        document.body.appendChild(contenidor);

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = 210;
        const pageHeight = 297;
        const margin = 15;
        let currentY = margin;

        const capçalera = document.createElement('div');
        capçalera.innerHTML = `
            <div style="border-bottom: 3px solid #4338ca; padding-bottom: 5px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
                <h1 style="color: #4338ca; margin: 0; font-size: 24px;">Paleta: ${nomPaleta}</h1>
                <span style="color: #6b7280; font-size: 12px;">${dataActual}</span>
            </div>
        `;
        contenidor.innerHTML = '';
        contenidor.appendChild(capçalera);

        const canvasCapçalera = await html2canvas(capçalera, { scale: 2, useCORS: true, logging: false });
        const imgCapçalera = canvasCapçalera.toDataURL('image/jpeg', 0.95);
        const capçaleraHeight = (canvasCapçalera.height * (pageWidth - margin * 2)) / canvasCapçalera.width;
        pdf.addImage(imgCapçalera, 'JPEG', margin, margin, pageWidth - margin * 2, capçaleraHeight);
        currentY = margin + capçaleraHeight + 10;

        for (const tub of tubs) {
            let urlImatge = '';
            if (tub.ruta_mostra && tub.ruta_mostra !== 'NULL') {
                const rutaValida = await obtenirRutaImatgeValida(tub.ruta_mostra);
                if (rutaValida) urlImatge = convertFileSrc(rutaValida);
            } else if (tub.ruta_foto && tub.ruta_foto !== 'NULL') {
                const rutaValida = await obtenirRutaImatgeValida(tub.ruta_foto);
                if (rutaValida) urlImatge = convertFileSrc(rutaValida);
            }
            const neteja = (val) => (val && val !== 'NULL') ? val : '-';
            const divTub = document.createElement('div');
            divTub.style.cssText = 'display: flex; align-items: center; border-bottom: 1px solid #ddd; padding: 15px 0; page-break-inside: avoid; width: 100%;';
            divTub.innerHTML = `
                <div style="width: 120px; height: 120px; margin-right: 20px; background: #f3f4f6; border-radius: 8px; display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0;">
                    ${urlImatge ? `<img src="${urlImatge}" style="max-width: 100%; max-height: 100%; object-fit: contain;">` : '<span style="color: #9ca3af; font-size: 12px;">Sense imatge</span>'}
                </div>
                <div style="flex: 1;">
                    <h3 style="margin: 0 0 5px 0; color: #1f2937; font-size: 1.4rem;">${tub.nom_color}</h3>
                    <p style="margin: 0 0 5px 0; color: #4b5563; font-weight: bold;">${tub.marca}</p>
                    <p style="margin: 0; font-size: 0.9rem; color: #6b7280;">
                        <strong>Codi:</strong> ${neteja(tub.codi_comercial)} | 
                        <strong>Transparència:</strong> ${neteja(tub.transparencia)} | 
                        <strong>Granulació:</strong> ${neteja(tub.granula)}
                    </p>
                </div>
            `;
            contenidor.innerHTML = '';
            contenidor.appendChild(divTub);
            const canvasTub = await html2canvas(divTub, { scale: 2, useCORS: true, logging: false });
            const imgTub = canvasTub.toDataURL('image/jpeg', 0.95);
            const tubHeight = (canvasTub.height * (pageWidth - margin * 2)) / canvasTub.width;
            if (currentY + tubHeight > pageHeight - margin - 15) {
                pdf.addPage();
                currentY = margin; 
            }
            pdf.addImage(imgTub, 'JPEG', margin, currentY, pageWidth - margin * 2, tubHeight);
            currentY += tubHeight + 5;
        }

        document.body.removeChild(contenidor);

        const totalPagines = pdf.internal.getNumberOfPages();
        for (let i = 1; i <= totalPagines; i++) {
            pdf.setPage(i);
            pdf.setDrawColor(200, 200, 200);
            pdf.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
            pdf.setFontSize(10);
            pdf.setTextColor(150, 150, 150);
            pdf.text("Gestió de Tubs d'Aquarel·la", margin, pageHeight - 6);
            pdf.text(`Pàgina ${i} de ${totalPagines}`, pageWidth - margin, pageHeight - 6, { align: "right" });
        }

        const pdfBytes = pdf.output('arraybuffer');
        const { save } = window.__TAURI__.dialog;
        const { writeFile } = window.__TAURI__.fs;
        const rutaDesti = await save({
            filters: [{ name: 'PDF', extensions: ['pdf'] }],
            defaultPath: `${nomPaleta}.pdf`
        });
        if (rutaDesti) {
            await writeFile(rutaDesti, new Uint8Array(pdfBytes));
            const idiomaActual = localStorage.getItem('idioma') || 'ca';
            await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['pdf_exportat_ok'] || "PDF generat correctament!");
        }
    } catch (error) {
        console.error("Error exportant el PDF:", error);
        await mostrarMissatgePersonalitzat("Hi ha hagut un error al generar el PDF.");
    }
}

async function exportarTubsPDF() {
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const filtreMarca = document.getElementById('filtre-marca').value;
        const filtreTransp = document.getElementById('filtre-transparencia').value;
        const filtreGranula = document.getElementById('filtre-granula').value;
        const filtreEstat = document.getElementById('filtre-estat').value;
        const filtreCerca = document.getElementById('filtre-cerca').value.trim();
        const filtrePaleta = document.getElementById('filtre-paleta').value;

        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        let partsTitol = [];
        if (filtreMarca) partsTitol.push(document.getElementById('filtre-marca').options[document.getElementById('filtre-marca').selectedIndex].text);
        if (filtrePaleta) partsTitol.push(`Paleta: ${document.getElementById('filtre-paleta').options[document.getElementById('filtre-paleta').selectedIndex].text}`);
        if (filtreTransp) partsTitol.push(document.getElementById('filtre-transparencia').options[document.getElementById('filtre-transparencia').selectedIndex].text);
        if (filtreGranula) partsTitol.push(document.getElementById('filtre-granula').options[document.getElementById('filtre-granula').selectedIndex].text);
        if (filtreEstat) partsTitol.push(document.getElementById('filtre-estat').options[document.getElementById('filtre-estat').selectedIndex].text);
        if (filtreCerca) partsTitol.push(`"${filtreCerca}"`);

        let titolFinal = partsTitol.length === 0 ? (traduccions[idiomaActual]['pdf_tubs_titol_tots'] || "Tots els tubs") : `${traduccions[idiomaActual]['pdf_tubs_titol'] || "Llistat de Tubs"} (${partsTitol.join(', ')})`;

        let query = `SELECT DISTINCT t.*, m.nom as nom_marca FROM tubs t JOIN marques m ON t.marca_id = m.id`;
        if (filtrePaleta) query += ` JOIN tub_paleta tp ON t.id = tp.tub_id`;
        query += ` WHERE 1=1`;
        let params = [];
        if (filtreMarca) { query += ` AND m.id = $${params.length + 1}`; params.push(filtreMarca); }
        if (filtreTransp) { query += ` AND t.transparencia = $${params.length + 1}`; params.push(filtreTransp); }
        if (filtreGranula) { query += ` AND t.granula = $${params.length + 1}`; params.push(filtreGranula); }
        if (filtreEstat) { query += ` AND t.estat = $${params.length + 1}`; params.push(filtreEstat); }
        if (filtrePaleta) { query += ` AND tp.paleta_id = $${params.length + 1}`; params.push(filtrePaleta); }
        if (filtreCerca) { query += ` AND (t.nom_color LIKE $${params.length + 1} OR t.pigments LIKE $${params.length + 1} OR t.codi_comercial LIKE $${params.length + 1})`; params.push(`%${filtreCerca}%`); }
        query += ` ORDER BY m.nom, t.nom_color`;

        const tubs = await db.select(query, params);
        if (tubs.length === 0) return await mostrarMissatgePersonalitzat("No hi ha tubs per exportar amb els filtres actuals.");

        const { convertFileSrc } = window.__TAURI__.core;
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = 210, pageHeight = 297, margin = 15;
        let currentY = margin;
        const dataActual = new Date().toLocaleDateString(idiomaActual === 'ca' ? 'ca-ES' : (idiomaActual === 'es' ? 'es-ES' : 'en-GB'), { year: 'numeric', month: 'long', day: 'numeric' });

        const contenidor = document.createElement('div');
        contenidor.style.cssText = 'position: fixed; left: -9999px; top: 0; width: 800px; background: white; padding: 20px; font-family: sans-serif;';
        document.body.appendChild(contenidor);

        const capçalera = document.createElement('div');
        capçalera.innerHTML = `
            <div style="border-bottom: 3px solid #4338ca; padding-bottom: 5px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
                <h1 style="color: #4338ca; margin: 0; font-size: 24px;">${titolFinal}</h1>
                <span style="color: #6b7280; font-size: 12px;">${dataActual}</span>
            </div>
        `;
        contenidor.innerHTML = '';
        contenidor.appendChild(capçalera);

        const canvasCapçalera = await html2canvas(capçalera, { scale: 2, useCORS: true, logging: false });
        const imgCapçalera = canvasCapçalera.toDataURL('image/jpeg', 0.95);
        const capçaleraHeight = (canvasCapçalera.height * (pageWidth - margin * 2)) / canvasCapçalera.width;
        pdf.addImage(imgCapçalera, 'JPEG', margin, margin, pageWidth - margin * 2, capçaleraHeight);
        currentY = margin + capçaleraHeight + 10;

        const neteja = (val) => (val && val !== 'NULL') ? val : '-';

        for (const tub of tubs) {
            let urlImatge = '';
            if (tub.ruta_mostra && tub.ruta_mostra !== 'NULL') {
                const rutaValida = await obtenirRutaImatgeValida(tub.ruta_mostra);
                if (rutaValida) urlImatge = convertFileSrc(rutaValida);
            } else if (tub.ruta_foto && tub.ruta_foto !== 'NULL') {
                const rutaValida = await obtenirRutaImatgeValida(tub.ruta_foto);
                if (rutaValida) urlImatge = convertFileSrc(rutaValida);
            }
            const divTub = document.createElement('div');
            divTub.style.cssText = 'display: flex; align-items: center; border-bottom: 1px solid #ddd; padding: 10px 0; page-break-inside: avoid; width: 100%;';
            divTub.innerHTML = `
                <div style="width: 60px; height: 60px; margin-right: 15px; background: #f3f4f6; border-radius: 6px; display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0;">
                    ${urlImatge ? `<img src="${urlImatge}" style="max-width: 100%; max-height: 100%; object-fit: contain;">` : ''}
                </div>
                <div style="flex: 1;">
                    <h3 style="margin: 0 0 2px 0; color: #1f2937; font-size: 1.1rem;">${tub.nom_color}</h3>
                    <p style="margin: 0 0 2px 0; color: #4b5563; font-size: 0.9rem; font-weight: bold;">${tub.nom_marca}</p>
                    <p style="margin: 0; font-size: 0.8rem; color: #6b7280;">
                        <strong>Codi:</strong> ${neteja(tub.codi_comercial)} | 
                        <strong>Estat:</strong> ${neteja(tub.estat)} | 
                        <strong>Qtat:</strong> ${tub.quantitat_tubs || 1}
                    </p>
                </div>
            `;
            contenidor.innerHTML = '';
            contenidor.appendChild(divTub);
            const canvasTub = await html2canvas(divTub, { scale: 2, useCORS: true, logging: false });
            const imgTub = canvasTub.toDataURL('image/jpeg', 0.95);
            const tubHeight = (canvasTub.height * (pageWidth - margin * 2)) / canvasTub.width;
            if (currentY + tubHeight > pageHeight - margin - 15) {
                pdf.addPage();
                currentY = margin; 
            }
            pdf.addImage(imgTub, 'JPEG', margin, currentY, pageWidth - margin * 2, tubHeight);
            currentY += tubHeight + 5;
        }

        document.body.removeChild(contenidor);

        const totalPagines = pdf.internal.getNumberOfPages();
        for (let i = 1; i <= totalPagines; i++) {
            pdf.setPage(i);
            pdf.setDrawColor(200, 200, 200);
            pdf.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
            pdf.setFontSize(10);
            pdf.setTextColor(150, 150, 150);
            pdf.text("Gestió de Tubs d'Aquarel·la", margin, pageHeight - 6);
            pdf.text(`Pàgina ${i} de ${totalPagines}`, pageWidth - margin, pageHeight - 6, { align: "right" });
        }

        const pdfBytes = pdf.output('arraybuffer');
        const { save } = window.__TAURI__.dialog;
        const { writeFile } = window.__TAURI__.fs;
        const rutaDesti = await save({ filters: [{ name: 'PDF', extensions: ['pdf'] }], defaultPath: `Llistat_Tubs.pdf` });
        if (rutaDesti) {
            await writeFile(rutaDesti, new Uint8Array(pdfBytes));
            await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['pdf_exportat_ok'] || "PDF generat correctament!");
        }
    } catch (error) {
        console.error("Error exportant PDF de tubs:", error);
        await mostrarMissatgePersonalitzat("Error generant el PDF.");
    }
}

async function exportarTubsTXT() {
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const filtreMarca = document.getElementById('filtre-marca').value;
        const filtreTransp = document.getElementById('filtre-transparencia').value;
        const filtreGranula = document.getElementById('filtre-granula').value;
        const filtreEstat = document.getElementById('filtre-estat').value;
        const filtreCerca = document.getElementById('filtre-cerca').value.trim();
        const filtrePaleta = document.getElementById('filtre-paleta').value;

        let query = `SELECT DISTINCT t.*, m.nom as nom_marca FROM tubs t JOIN marques m ON t.marca_id = m.id`;
        if (filtrePaleta) query += ` JOIN tub_paleta tp ON t.id = tp.tub_id`;
        query += ` WHERE 1=1`;
        let params = [];
        if (filtreMarca) { query += ` AND m.id = $${params.length + 1}`; params.push(filtreMarca); }
        if (filtreTransp) { query += ` AND t.transparencia = $${params.length + 1}`; params.push(filtreTransp); }
        if (filtreGranula) { query += ` AND t.granula = $${params.length + 1}`; params.push(filtreGranula); }
        if (filtreEstat) { query += ` AND t.estat = $${params.length + 1}`; params.push(filtreEstat); }
        if (filtrePaleta) { query += ` AND tp.paleta_id = $${params.length + 1}`; params.push(filtrePaleta); }
        if (filtreCerca) { query += ` AND (t.nom_color LIKE $${params.length + 1} OR t.pigments LIKE $${params.length + 1} OR t.codi_comercial LIKE $${params.length + 1})`; params.push(`%${filtreCerca}%`); }
        query += ` ORDER BY m.nom, t.nom_color`;

        const tubs = await db.select(query, params);
        if (tubs.length === 0) return await mostrarMissatgePersonalitzat("No hi ha tubs per exportar.");

        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        const neteja = (val) => (val && val !== 'NULL') ? val : '-';
        let text = `${traduccions[idiomaActual]['txt_tubs_titol']}\n====================\n\n`;
        tubs.forEach(tub => {
            text += `Color: ${tub.nom_color}\nMarca: ${tub.nom_marca}\nPigments: ${neteja(tub.pigments)}\nCodi Com.: ${neteja(tub.codi_comercial)}\nCapacitat: ${tub.capacitat_ml || 15} ml\nQuantitat: ${tub.quantitat_tubs || 1}\nTransparència: ${neteja(tub.transparencia)}\nGranulació: ${neteja(tub.granula)}\nEstat: ${neteja(tub.estat)}\nTonalitat: ${neteja(tub.tonalitat)}\n--------------------\n`;
        });

        const { save } = window.__TAURI__.dialog;
        const { writeFile } = window.__TAURI__.fs;
        const rutaDesti = await save({ filters: [{ name: 'Text', extensions: ['txt'] }], defaultPath: `Llistat_Tubs.txt` });
        if (rutaDesti) {
            const encoder = new TextEncoder();
            const bytes = encoder.encode(text);
            await writeFile(rutaDesti, bytes);
            await mostrarMissatgePersonalitzat("TXT generat correctament!");
        }
    } catch (error) {
        console.error("Error exportant TXT:", error);
        await mostrarMissatgePersonalitzat("Error generant el TXT.");
    }
}

async function carregarCasellesPaletes(tubId = null) {
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        const paletes = await db.select('SELECT * FROM paletes ORDER BY nom');
        const contenidor = document.getElementById('llista-paletes-tub');
        contenidor.innerHTML = '';
        if (paletes.length === 0) {
            contenidor.innerHTML = `<span style="color: #6b7280; font-size: 0.9rem;">${traduccions[idiomaActual]['form_no_paletes']}</span>`;
            return;
        }
        let paletesDelTub = [];
        if (tubId) {
            const relacions = await db.select('SELECT paleta_id FROM tub_paleta WHERE tub_id = $1', [tubId]);
            paletesDelTub = relacions.map(r => r.paleta_id);
        }
        paletes.forEach(p => {
            const isChecked = paletesDelTub.includes(p.id) ? 'checked' : '';
            const div = document.createElement('div');
            div.style.display = 'flex';
            div.style.alignItems = 'center';
            div.style.gap = '5px';
            div.innerHTML = `
                <input type="checkbox" id="check-paleta-${p.id}" value="${p.id}" ${isChecked} style="width: 16px; height: 16px; cursor: pointer;">
                <label for="check-paleta-${p.id}" style="font-size: 0.95rem; cursor: pointer;">${p.nom}</label>
            `;
            contenidor.appendChild(div);
        });
    } catch (error) {
        console.error("Error carregant paletes al formulari:", error);
    }
}

async function carregarEstadistiques() {
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const resTotalTubs = await db.select('SELECT COUNT(*) as total FROM tubs');
        document.getElementById('est-total-tubs').textContent = resTotalTubs[0].total;
        const resTotalMarques = await db.select('SELECT COUNT(*) as total FROM marques');
        document.getElementById('est-total-marques').textContent = resTotalMarques[0].total;
        const resTotalPaletes = await db.select('SELECT COUNT(*) as total FROM paletes');
        document.getElementById('est-total-paletes').textContent = resTotalPaletes[0].total;
        const resEsgotats = await db.select("SELECT COUNT(*) as total FROM tubs WHERE estat = 'esgotat'");
        document.getElementById('est-total-esgotats').textContent = resEsgotats[0].total;
        const detallMarques = await db.select(`
            SELECT m.nom, COUNT(t.id) as referencies, SUM(t.quantitat_tubs) as quantitat_total 
            FROM marques m LEFT JOIN tubs t ON m.id = t.marca_id GROUP BY m.id ORDER BY referencies DESC
        `);
        const tbody = document.getElementById('cos-taula-estadistiques');
        tbody.innerHTML = '';
        detallMarques.forEach(marca => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>${marca.nom}</td><td>${marca.referencies || 0}</td><td>${marca.quantitat_total || 0}</td>`;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error("Error carregant estadístiques:", error);
    }
}

// ==========================================
// 4. MÒDUL DE BACKUP I RESTAURACIÓ
// ==========================================

async function exportarBackup() {
    const pantalla = document.getElementById('pantalla-carrega');
    const textCarrega = document.getElementById('text-carrega');
    const idiomaActual = localStorage.getItem('idioma') || 'ca';
    textCarrega.textContent = traduccions[idiomaActual]['backup_titol'] || "Creant la còpia de seguretat...";
    pantalla.style.display = 'flex';
    try {
        const path = window.__TAURI__.path;
        const fs = window.__TAURI__.fs;
        const appConfigDir = await path.appConfigDir();
        const rutaBdOriginal = await path.join(appConfigDir, 'tubs.db');
        const { save } = window.__TAURI__.dialog;
        const dataActual = new Date().toISOString().split('T')[0];
        const rutaDesti = await save({ filters: [{ name: 'Base de dades', extensions: ['db'] }], defaultPath: `Backup_Tubs_${dataActual}.db` });
        if (rutaDesti) {
            await fs.copyFile(rutaBdOriginal, rutaDesti);
            await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['backup_ok'] || "Còpia de seguretat creada correctament!");
        }
    } catch (error) {
        console.error("Error en el backup:", error);
        await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['backup_error'] || "Error al crear la còpia de seguretat.");
    } finally {
        pantalla.style.display = 'none';
    }
}

async function resetBaseDades() {
    const pantalla = document.getElementById('pantalla-carrega');
    const textCarrega = document.getElementById('text-carrega');
    const idiomaActual = localStorage.getItem('idioma') || 'ca';
    try {
        const confirmacio = await confirmarAccioPersonalitzada(traduccions[idiomaActual]['reset_confirm'], traduccions[idiomaActual]['reset_titol']);
        if (!confirmacio) return;
        textCarrega.textContent = "Esborrant dades...";
        pantalla.style.display = 'flex';
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        await db.execute('PRAGMA foreign_keys = OFF;');
        await db.execute('DELETE FROM tub_paleta;');
        await db.execute('DELETE FROM tubs;');
        await db.execute('DELETE FROM paletes;');
        await db.execute('DELETE FROM marques;');
        await db.execute('DELETE FROM mescles;');
        await db.execute('DELETE FROM sqlite_sequence;');
        await db.execute('PRAGMA foreign_keys = ON;');
        pantalla.style.display = 'none';
        await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['reset_ok'] || "Totes les dades han estat esborrades.");
        await carregarDesplegablesMarques();
        await carregarTubs();
        await carregarPaletes();
    } catch (error) {
        console.error("Error en el reset:", error);
        await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['reset_error'] || "Error al esborrar les dades.");
        pantalla.style.display = 'none';
    }
}

async function restaurarBackup() {
    const pantalla = document.getElementById('pantalla-carrega');
    const textCarrega = document.getElementById('text-carrega');
    const idiomaActual = localStorage.getItem('idioma') || 'ca';
    try {
        const { open } = window.__TAURI__.dialog;
        const path = window.__TAURI__.path;
        const fs = window.__TAURI__.fs;
        const confirmacio = await confirmarAccioPersonalitzada(traduccions[idiomaActual]['restaurar_confirm'] || "Segur que vols restaurar una còpia de seguretat? Les dades actuals es perdran.", traduccions[idiomaActual]['restaurar_titol'] || "Restaurar Còpia");
        if (!confirmacio) return;
        const rutaTriada = await open({ multiple: false, directory: false, filters: [{ name: 'Base de dades', extensions: ['db'] }] });
        if (!rutaTriada) return;
        textCarrega.textContent = traduccions[idiomaActual]['restaurar_carregant'] || "Restaurant dades...";
        pantalla.style.display = 'flex';
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        await db.close();
        const appConfigDir = await path.appConfigDir();
        const rutaBdDesti = await path.join(appConfigDir, 'tubs.db');
        await fs.copyFile(rutaTriada, rutaBdDesti);
        await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['restaurar_ok'] || "Còpia restaurada correctament! L'aplicació es reiniciarà.");
        const rutaConfig = await path.join(appConfigDir, 'config.json');
        if (!(await fs.exists(rutaConfig))) {
            const carpetaActual = await obtenirCarpetaImatges();
            await guardarCarpetaImatges(carpetaActual); 
        }
        window.location.reload();
    } catch (error) {
        console.error("Error restaurant el backup:", error);
        await mostrarMissatgePersonalitzat(traduccions[idiomaActual]['restaurar_error'] || "Error al restaurar la còpia de seguretat.");
    } finally {
        pantalla.style.display = 'none';
    }
}

// ==========================================
// 5. MÒDUL DE MESCLES
// ==========================================

async function carregarPaletesPerMescles() {
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const paletes = await db.select('SELECT * FROM paletes ORDER BY nom');
        const selector = document.getElementById('selector-paleta-mescles');
        
        // Guardem la paleta que estava seleccionada (si n'hi ha)
        const paletaActual = selector.value;

        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        selector.innerHTML = `<option value="">${traduccions[idiomaActual]['mescles_selecciona_paleta']}</option>`;        
        paletes.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            option.textContent = p.nom;
            selector.appendChild(option);
        });

        // Si hi havia una paleta seleccionada, la tornem a seleccionar
        if (paletaActual && paletes.find(p => p.id == paletaActual)) {
            selector.value = paletaActual;
            await carregarMostresPaleta(paletaActual);
            await carregarMescles(paletaActual);
        } else {
            // Si no hi havia cap paleta seleccionada, netegem la pantalla
            document.getElementById('tira-mostres-paleta').innerHTML = '';
            document.getElementById('selector-mescla').innerHTML = '';
            document.getElementById('imatge-mescla-gran').style.display = 'none';
        }
    } catch (error) {
        console.error("Error carregant paletes per mescles:", error);
    }
}

async function carregarMostresPaleta(paletaId) {
    const contenidor = document.getElementById('tira-mostres-paleta');
    contenidor.innerHTML = '';
    if (!paletaId) return;
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const tubs = await db.select(`
            SELECT t.ruta_mostra, t.ruta_foto
            FROM tub_paleta tp JOIN tubs t ON tp.tub_id = t.id
            WHERE tp.paleta_id = $1 ORDER BY tp.posicio ASC
        `, [paletaId]);
        const { convertFileSrc } = window.__TAURI__.core;
        for (const tub of tubs) {
            let nomFitxer = tub.ruta_mostra && tub.ruta_mostra !== 'NULL' ? tub.ruta_mostra : tub.ruta_foto;
            if (!nomFitxer || nomFitxer === 'NULL') continue;
            const rutaValida = await obtenirRutaImatgeValida(nomFitxer);
            if (rutaValida) {
                const img = document.createElement('img');
                img.src = convertFileSrc(rutaValida);
                img.style.cssText = 'height: 60px; width: auto; border-radius: 4px; border: 1px solid #ddd; flex-shrink: 0;';
                contenidor.appendChild(img);
            }
        }
    } catch (error) {
        console.error("Error carregant mostres:", error);
    }
}

async function carregarMescles(paletaId) {
    const selector = document.getElementById('selector-mescla');
    selector.innerHTML = '';
    document.getElementById('imatge-mescla-gran').style.display = 'none'; // <-- Afegeix això
    if (!paletaId) return;
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const mescles = await db.select('SELECT * FROM mescles WHERE paleta_id = $1 ORDER BY id DESC', [paletaId]);
        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        if (mescles.length === 0) {
            selector.innerHTML = `<option value="">${traduccions[idiomaActual]['mescles_sense_mescles']}</option>`;
            document.getElementById('imatge-mescla-gran').style.display = 'none';
            return;
        }
        mescles.forEach(m => {
            const option = document.createElement('option');
            option.value = m.id;
            option.textContent = m.nom_fitxer;
            selector.appendChild(option);
        });
        await mostrarMescla(mescles[0].nom_fitxer);
    } catch (error) {
        console.error("Error carregant mescles:", error);
    }
}

async function mostrarMescla(nomFitxer) {
    const img = document.getElementById('imatge-mescla-gran');
    const path = window.__TAURI__.path;
    const { convertFileSrc } = window.__TAURI__.core;
    const fs = window.__TAURI__.fs;

    try {
        const carpetaImatges = await obtenirCarpetaImatges();
        const carpetaMescles = await path.join(carpetaImatges, 'mescles');
        
        // 1. Provem la subcarpeta mescles de la carpeta configurada
        let rutaCandidata = await path.join(carpetaMescles, nomFitxer);
        if (await fs.exists(rutaCandidata)) {
            img.src = convertFileSrc(rutaCandidata);
            img.style.display = 'block';
            return;
        }

        // 2. Provem l'arrel de la carpeta configurada
        rutaCandidata = await path.join(carpetaImatges, nomFitxer);
        if (await fs.exists(rutaCandidata)) {
            img.src = convertFileSrc(rutaCandidata);
            img.style.display = 'block';
            return;
        }

        // 3. Provem la subcarpeta mescles de la carpeta per defecte (.config)
        const appConfigDir = await path.appConfigDir();
        const carpetaPerDefecte = await path.join(appConfigDir, 'imatges');
        rutaCandidata = await path.join(carpetaPerDefecte, 'mescles', nomFitxer);
        if (await fs.exists(rutaCandidata)) {
            img.src = convertFileSrc(rutaCandidata);
            img.style.display = 'block';
            return;
        }

        // 4. Provem l'arrel de la carpeta per defecte
        rutaCandidata = await path.join(carpetaPerDefecte, nomFitxer);
        if (await fs.exists(rutaCandidata)) {
            img.src = convertFileSrc(rutaCandidata);
            img.style.display = 'block';
            return;
        }

        // Si no es troba enlloc, amaguem la imatge
        img.style.display = 'none';

    } catch (error) {
        console.error("Error mostrant mescla:", error);
        img.style.display = 'none';
    }
}

async function afegirMescla() {
    const paletaId = document.getElementById('selector-paleta-mescles').value;
    if (!paletaId) {
        await mostarMissatgePersonalitzat("Primer tria una paleta.");
        return;
    }
    try {
        const imatgesDisponibles = await obtenirImatgesMescles();
        if (imatgesDisponibles.length === 0) {
            await mostarMissatgePersonalitzat("No hi ha cap imatge a la carpeta 'mescles'. Copia-hi les teves imatges de mescles primer.");
            return;
        }
        const dialog = document.getElementById('dialog-triar-mescla');
        const llista = document.getElementById('llista-imatges-mescles');
        llista.innerHTML = '';
        imatgesDisponibles.forEach(nom => {
            const div = document.createElement('div');
            div.className = 'tub-seleccio-item';
            div.innerHTML = `
                <input type="radio" name="mescla-seleccionada" value="${nom}" id="mescla-${nom}">
                <label for="mescla-${nom}">${nom}</label>
            `;
            llista.appendChild(div);
        });
        dialog.showModal();
        document.getElementById('btn-confirmar-mescla').onclick = async () => {
            const seleccionada = document.querySelector('input[name="mescla-seleccionada"]:checked');
            if (!seleccionada) return;
            const nomFitxer = seleccionada.value;
            try {
                const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
                const existeix = await db.select('SELECT id FROM mescles WHERE paleta_id = $1 AND nom_fitxer = $2', [paletaId, nomFitxer]);
                if (existeix.length > 0) {
                    await mostarMissatgePersonalitzat("Aquesta mescla ja està assignada a aquesta paleta.");
                    return;
                }
                await db.execute('INSERT INTO mescles (paleta_id, nom_fitxer) VALUES ($1, $2)', [paletaId, nomFitxer]);
                dialog.close();
                await carregarMescles(paletaId);
            } catch (error) {
                console.error("Error afegint mescla:", error);
                await mostarMissatgePersonalitzat("Error al afegir la mescla.");
            }
        };
    } catch (error) {
        console.error("Error afegint mescla:", error);
        await mostarMissatgePersonalitzat("Error al afegir la mescla.");
    }
}

async function eliminarMescla() {
    const mesclaId = document.getElementById('selector-mescla').value;
    const paletaId = document.getElementById('selector-paleta-mescles').value;
    if (!mesclaId) return;
    try {
        const idiomaActual = localStorage.getItem('idioma') || 'ca';
        const confirmacio = await confirmarAccioPersonalitzada(
            traduccions[idiomaActual]['mescles_confirm_eliminar'] || "Segur que vols eliminar aquesta mescla?",
            traduccions[idiomaActual]['titol_eliminar_mescla'] || 'Eliminar Mescla'
        );
        if (confirmacio) {
            const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
            await db.execute('DELETE FROM mescles WHERE id = $1', [mesclaId]);
            await carregarMescles(paletaId);
        }
    } catch (error) {
        console.error("Error eliminant mescla:", error);
        await mostarMissatgePersonalitzat("Error al eliminar la mescla.");
    }
}

async function exportarMesclesPDF() {
    const paletaId = document.getElementById('selector-paleta-mescles').value;
    if (!paletaId) {
        await mostarMissatgePersonalitzat("Primer tria una paleta.");
        return;
    }
    try {
        const db = await window.__TAURI__.sql.load('sqlite:tubs.db');
        const paletaInfo = await db.select('SELECT nom FROM paletes WHERE id = $1', [paletaId]);
        const nomPaleta = paletaInfo[0]?.nom || "Paleta";
        const tubs = await db.select(`
            SELECT t.ruta_mostra, t.ruta_foto FROM tub_paleta tp JOIN tubs t ON tp.tub_id = t.id
            WHERE tp.paleta_id = $1 ORDER BY tp.posicio ASC
        `, [paletaId]);
        const mesclaId = document.getElementById('selector-mescla').value;
        if (!mesclaId) {
            await mostarMissatgePersonalitzat("Selecciona una mescla abans d'exportar.");
            return;
        }
        const mesclaInfo = await db.select('SELECT nom_fitxer FROM mescles WHERE id = $1', [mesclaId]);
        if (mesclaInfo.length === 0) {
            await mostarMissatgePersonalitzat("La mescla seleccionada no existeix.");
            return;
        }
        const nomFitxerMescla = mesclaInfo[0].nom_fitxer;
        const path = window.__TAURI__.path;
        const { convertFileSrc } = window.__TAURI__.core;
        const carpetaImatges = await obtenirCarpetaImatges();
        const carpetaMescles = await path.join(carpetaImatges, 'mescles');
        const dataActual = new Date().toLocaleDateString('ca-ES', { year: 'numeric', month: 'long', day: 'numeric' });

        const contenidor = document.createElement('div');
        contenidor.style.cssText = 'position: fixed; left: -9999px; top: 0; width: 800px; background: white; padding: 40px; font-family: sans-serif;';
        document.body.appendChild(contenidor);

        let htmlMostres = '';
        for (const tub of tubs) {
            let nomFitxer = tub.ruta_mostra && tub.ruta_mostra !== 'NULL' ? tub.ruta_mostra : tub.ruta_foto;
            if (!nomFitxer || nomFitxer === 'NULL') continue;
            const rutaValida = await obtenirRutaImatgeValida(nomFitxer);
            if (rutaValida) {
                const url = convertFileSrc(rutaValida);
                htmlMostres += `<img src="${url}" style="height: 80px; width: auto; object-fit: contain; border: 1px solid #ddd; border-radius: 4px;">`;
            }
        }

        const rutaMescla = await path.join(carpetaMescles, nomFitxerMescla);
        let urlMescla = '';
        if (await window.__TAURI__.fs.exists(rutaMescla)) urlMescla = convertFileSrc(rutaMescla);

        contenidor.innerHTML = `
            <div style="border-bottom: 3px solid #4338ca; padding-bottom: 5px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
                <h1 style="color: #4338ca; margin: 0; font-size: 24px;">Mescles: ${nomPaleta}</h1>
                <span style="color: #6b7280; font-size: 12px;">${dataActual}</span>
            </div>
            <h3 style="color: #4b5563; margin-bottom: 10px;">Mostres de la paleta:</h3>
            <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 30px; background: #f9fafb; padding: 15px; border-radius: 8px;">
                ${htmlMostres || '<span style="color: #9ca3af;">Sense mostres</span>'}
            </div>
            <h3 style="color: #4b5563; margin-bottom: 10px;">Mescla seleccionada:</h3>
            <div style="text-align: center; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
                ${urlMescla ? `<img src="${urlMescla}" style="max-width: 100%; max-height: 600px; object-fit: contain;">` : '<span style="color: #9ca3af;">Sense imatge de mescla</span>'}
            </div>
            <p style="text-align: center; font-size: 0.8rem; color: #9ca3af; margin-top: 30px;">Generat amb Gestió de Tubs d'Aquarel·la</p>
        `;

        const canvas = await html2canvas(contenidor, { scale: 2, useCORS: true, logging: false });
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = 210, pageHeight = 297, imgWidth = pageWidth;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight, position = 0;

        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
        while (heightLeft >= 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }

        const totalPagines = pdf.internal.getNumberOfPages();
        for (let i = 1; i <= totalPagines; i++) {
            pdf.setPage(i);
            pdf.setDrawColor(200, 200, 200);
            pdf.line(15, pageHeight - 12, pageWidth - 15, pageHeight - 12);
            pdf.setFontSize(10);
            pdf.setTextColor(150, 150, 150);
            pdf.text("Gestió de Tubs d'Aquarel·la", 15, pageHeight - 6);
            pdf.text(`Pàgina ${i} de ${totalPagines}`, pageWidth - 15, pageHeight - 6, { align: "right" });
        }

        const pdfBytes = pdf.output('arraybuffer');
        const { save } = window.__TAURI__.dialog;
        const { writeFile } = window.__TAURI__.fs;
        const rutaDesti = await save({ filters: [{ name: 'PDF', extensions: ['pdf'] }], defaultPath: `Mescles_${nomPaleta}.pdf` });
        if (rutaDesti) {
            await writeFile(rutaDesti, new Uint8Array(pdfBytes));
            await mostarMissatgePersonalitzat("PDF exportat correctament!");
        }
        document.body.removeChild(contenidor);
    } catch (error) {
        console.error("Error exportant PDF de mescles:", error);
        await mostarMissatgePersonalitzat("Hi ha hagut un error al generar el PDF.");
    }
}