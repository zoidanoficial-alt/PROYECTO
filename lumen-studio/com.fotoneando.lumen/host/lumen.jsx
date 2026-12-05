// LUMEN STUDIO · lado Photoshop (ExtendScript, Photoshop CC 2018 o posterior)
//
// Cada luz es un grupo «LUMEN · NOMBRE» con esta estructura (nada toca la foto original):
//
//   LUMEN · KEY LIGHT          ← grupo; su MÁSCARA es la PROTECCIÓN (negro = la luz no llega)
//     └── Pintura              ← grupo; su MÁSCARA es lo PINTADO con «Pintar luz» / «Borrar luz»
//           ├── Color          ← relleno de color sólido RECORTADO a la forma (el color de la luz)
//           └── Luz            ← OBJETO INTELIGENTE con la forma de la luz (blanco + transparencia).
//                                 Se mueve, escala y gira directamente en la foto (V o Ctrl+T).
//                                 modo de fusión = cómo actúa la luz; opacidad = intensidad.
//                                 En un grupo de recorte, Photoshop aplica el modo de la base a todo el grupo.
//                                 (Las luces pintadas y el Rim Light usan un relleno de color sólido.)
//
// Así mover o cambiar la forma de una luz no borra lo pintado, y la protección se respeta siempre.
//
// Los parámetros de la luz se guardan como metadatos XMP en el propio grupo, así que viajan con el PSD.
// Cada operación es un solo paso del historial (Ctrl+Z la deshace).

var LUMEN_PREFIX = "LUMEN · ";
var LUMEN_NS = "http://fotoneando.mx/lumen/1.0/";
var LUMEN_DB_NAME = "LUMEN · Dodge & Burn";
var LUMEN_PAINT = "Pintura";
var LUMEN_RELIGHT = "LUMEN · RELIGHT";          // grupo editable que contiene todas las luces
var LUMEN_DIM = "Atenuar escena";               // relleno negro Multiplicar al fondo del grupo Relight
var LUMEN_DETAIL = "LUMEN · Nitidez";            // paso alto (Superponer) sobre las luces: devuelve la textura
var LUMEN_MASKP = "LUMEN · MÁSCARA · ";        // grupo con máscara de capa + ajustes locales (editor › Máscaras)
var LUMEN_DEVELOP = "LUMEN · REVELADO";       // la foto revelada por el editor (estilo Lightroom), con sus ajustes en XMP
var LUMEN_TONES = { recover: "LUMEN · Recuperar luces", open: "LUMEN · Abrir sombras" };

function cTID(s) { return charIDToTypeID(s); }
function sTID(s) { return stringIDToTypeID(s); }

// ------------------------------------------------------------------ JSON mínimo (ExtendScript no trae JSON)
function lumenJSON(v) {
    if (v === null || v === undefined) return "null";
    var t = typeof v;
    if (t === "number") return isFinite(v) ? String(v) : "null";
    if (t === "boolean") return v ? "true" : "false";
    if (t === "string") {
        return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r")
            .replace(/\t/g, "\\t") + '"';
    }
    if (v instanceof Array) {
        var a = [];
        for (var i = 0; i < v.length; i++) a.push(lumenJSON(v[i]));
        return "[" + a.join(",") + "]";
    }
    var p = [];
    for (var k in v) if (v.hasOwnProperty(k)) p.push(lumenJSON(String(k)) + ":" + lumenJSON(v[k]));
    return "{" + p.join(",") + "}";
}
function lumenParse(s) { return eval("(" + s + ")"); }
// Ejecuta fn(args) como UN paso del historial. suspendHistory evalúa su código en el ámbito global,
// así que los argumentos y el resultado pasan por variables globales.
var LUMEN_A = null, LUMEN_R = null, LUMEN_E = null;
function hist(name, fn, args) {
    LUMEN_A = { fn: fn, args: args || [] }; LUMEN_R = null; LUMEN_E = null;
    var dlg = app.displayDialogs;
    app.displayDialogs = DialogModes.NO;          // sin preguntas: perfil que falta, avisos, etc.
    try {
        app.activeDocument.suspendHistory(name, "try { LUMEN_R = LUMEN_A.fn.apply(null, LUMEN_A.args); } catch (e) { LUMEN_E = e; }");
    } finally { app.displayDialogs = dlg; }
    if (LUMEN_E) throw LUMEN_E;
    return LUMEN_R;
}
// Abre un archivo sin que Photoshop pregunte por su perfil de color.
function openQuiet(f) {
    var dlg = app.displayDialogs, pol = null;
    app.displayDialogs = DialogModes.NO;
    try { return app.open(f); } finally { app.displayDialogs = dlg; }
}
function layerId(L) {
    try { if (L.id !== undefined) return L.id; } catch (e) {}
    app.activeDocument.activeLayer = L;
    return activeLayerId();
}
// Guarda un documento temporal (copia que luego se cierra) justo en «path». No se usa «guardar como copia»:
// algunas versiones de Photoshop le añaden « copy» al nombre y LUMEN no encontraba el archivo.
function saveTemp(dup, path, opts) {
    var f = new File(path);
    try { if (f.exists) f.remove(); } catch (e0) {}
    dup.saveAs(f, opts, false, Extension.LOWERCASE);
    if (new File(path).exists) return;
    var dot = path.lastIndexOf("."), alt = new File(path.slice(0, dot) + " copy" + path.slice(dot));
    if (alt.exists && alt.rename(f.name)) return;
    throw new Error("Photoshop no guardó el archivo temporal: " + path);
}
function ok(v) { return lumenJSON({ ok: true, data: v }); }
function fail(e) { return lumenJSON({ ok: false, error: (e && e.message) ? e.message + (e.line ? " (línea " + e.line + ")" : "") : String(e) }); }

// ------------------------------------------------------------------ utilidades de Photoshop
function hasDoc() { return app.documents.length > 0; }
function needDoc() { if (!hasDoc()) throw new Error("Abre una foto en Photoshop primero."); return app.activeDocument; }

function selectLayerById(id) {
    var r0 = new ActionReference();
    r0.putIdentifier(cTID("Lyr "), Number(id));
    try { executeActionGet(r0); }
    catch (e0) { throw new Error("Esa luz ya no existe en la foto (¿se borró o se deshizo?). Pulsa ↻ en el panel."); }
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putIdentifier(cTID("Lyr "), Number(id));
    d.putReference(cTID("null"), r);
    d.putBoolean(cTID("MkVs"), false);
    try { executeAction(cTID("slct"), d, DialogModes.NO); }
    catch (e) {
        throw new Error("Photoshop está ocupado: termina lo que tengas abierto (pulsa Enter para confirmar una transformación Ctrl+T, " +
            "o Esc) y vuelve a intentarlo.");
    }
    return app.activeDocument.activeLayer;
}
function activeLayerId() {
    var r = new ActionReference();
    r.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    return executeActionGet(r).getInteger(sTID("layerID"));
}
function hasUserMask() {
    var r = new ActionReference();
    r.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    var d = executeActionGet(r);
    return d.hasKey(sTID("hasUserMask")) && d.getBoolean(sTID("hasUserMask"));
}
function addRevealMask() {
    var d = new ActionDescriptor(), r = new ActionReference();
    d.putClass(cTID("Nw  "), cTID("Chnl"));
    r.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("Msk "));
    d.putReference(cTID("At  "), r);
    d.putEnumerated(cTID("Usng"), cTID("UsrM"), cTID("RvlA"));
    executeAction(cTID("Mk  "), d, DialogModes.NO);
}
function targetMask(view) {
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("Msk "));
    d.putReference(cTID("null"), r);
    d.putBoolean(cTID("MkVs"), !!view);
    executeAction(cTID("slct"), d, DialogModes.NO);
}
function targetComposite() {
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("RGB "));
    d.putReference(cTID("null"), r);
    d.putBoolean(cTID("MkVs"), false);
    try { executeAction(cTID("slct"), d, DialogModes.NO); } catch (e) {}
}
// Rellena el canal/capa activo (aquí: la máscara activa) con blanco o negro.
function fillActive(white) {
    var d = new ActionDescriptor();
    d.putEnumerated(cTID("Usng"), cTID("FlCn"), white ? cTID("Wht ") : cTID("Blck"));
    d.putUnitDouble(cTID("Opct"), cTID("#Prc"), 100);
    d.putEnumerated(cTID("Md  "), cTID("BlnM"), cTID("Nrml"));
    executeAction(cTID("Fl  "), d, DialogModes.NO);
}
function hasSelection(doc) {
    try { var b = doc.selection.bounds; return !!b; } catch (e) { return false; }
}
function rgbColor(hex) {
    var n = parseInt(String(hex).replace("#", ""), 16);
    var c = new SolidColor();
    c.rgb.red = (n >> 16) & 255; c.rgb.green = (n >> 8) & 255; c.rgb.blue = n & 255;
    return c;
}
function colorDesc(hex) {
    var n = parseInt(String(hex).replace("#", ""), 16), c = new ActionDescriptor();
    c.putDouble(cTID("Rd  "), (n >> 16) & 255);
    c.putDouble(cTID("Grn "), (n >> 8) & 255);
    c.putDouble(cTID("Bl  "), n & 255);
    return c;
}
var LUMEN_BLENDS = {
    colorDodge: BlendMode.COLORDODGE, linearDodge: BlendMode.LINEARDODGE, screen: BlendMode.SCREEN,
    softLight: BlendMode.SOFTLIGHT, color: BlendMode.COLORBLEND, multiply: BlendMode.MULTIPLY, overlay: BlendMode.OVERLAY
};

// ------------------------------------------------------------------ metadatos XMP en la capa
function loadXMPLib() {
    if (typeof XMPMeta === "undefined" || ExternalObject.AdobeXMPScript === undefined) {
        ExternalObject.AdobeXMPScript = new ExternalObject("lib:AdobeXMPScript");
    }
}
function setMeta(layer, json) {
    loadXMPLib();
    var x;
    try { x = new XMPMeta(layer.xmpMetadata.rawData); } catch (e) { x = new XMPMeta(); }
    XMPMeta.registerNamespace(LUMEN_NS, "lumen:");
    x.setProperty(LUMEN_NS, "params", json);
    layer.xmpMetadata.rawData = x.serialize();
}
function getMeta(layer) {
    try {
        loadXMPLib();
        var x = new XMPMeta(layer.xmpMetadata.rawData);
        var p = x.getProperty(LUMEN_NS, "params");
        return p ? String(p.value) : "";
    } catch (e) { return ""; }
}

// «Fusionar si» (capa subyacente, canal gris): la capa se desvanece entre lo y hi y desaparece sobre hi.
// Así la luz no quema lo que ya es claro y se conserva la textura. a = 0 lo quita.
// b = proteger sombras: la luz se desvanece donde la foto es oscura (conserva las sombras originales).
function setBlendIf(layer, a, b) {
    a = Math.max(0, Math.min(100, Number(a) || 0)); b = Math.max(0, Math.min(100, Number(b) || 0));
    var lo = a > 0 ? Math.round(255 - a * 1.6) : 255, hi = a > 0 ? Math.round(255 - a * 0.6) : 255;
    var b0 = b > 0 ? Math.round(b * 0.6) : 0, b1 = b > 0 ? Math.round(b * 1.6) : 0;
    selectLayerById(layerId(layer));
    var d = new ActionDescriptor(), r = new ActionReference(), l = new ActionDescriptor(), list = new ActionList(), br = new ActionDescriptor();
    r.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    d.putReference(cTID("null"), r);
    br.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("Gry "));
    br.putInteger(cTID("SrcB"), 0); br.putInteger(cTID("Srcl"), 0); br.putInteger(cTID("SrcW"), 255); br.putInteger(cTID("Srcm"), 255);
    br.putInteger(cTID("DstB"), b0); br.putInteger(cTID("Dstl"), b1); br.putInteger(cTID("DstW"), lo); br.putInteger(cTID("Dstt"), hi);
    list.putObject(cTID("Blnd"), br);
    l.putList(cTID("Blnd"), list);
    d.putObject(cTID("T   "), cTID("Lyr "), l);
    executeAction(cTID("setd"), d, DialogModes.NO);
}
function protectFromParams(cfg) {
    if (cfg.protectHi !== undefined) return { hi: cfg.protectHi, lo: cfg.protectLo || 0 };
    try { var p = lumenParse(cfg.params); return p.protectHi === undefined && !p.protectLo ? undefined : { hi: p.protectHi || 0, lo: p.protectLo || 0 }; } catch (e) { return undefined; }
}

// ------------------------------------------------------------------ estructura de una luz
function isLight(layer) {
    return layer.typename === "LayerSet" && layer.name.indexOf(LUMEN_PREFIX) === 0 && layer.name !== LUMEN_DB_NAME && layer.name !== LUMEN_RELIGHT &&
        layer.name.indexOf(LUMEN_MASKP) !== 0;
}
function isMaskGroup(layer) { return layer.typename === "LayerSet" && layer.name.indexOf(LUMEN_MASKP) === 0; }
function allMasks(doc) {
    var out = [];
    for (var i = 0; i < doc.layers.length; i++) if (isMaskGroup(doc.layers[i])) out.push(doc.layers[i]);
    return out;
}
function isLumen(layer) { return layer.name.indexOf(LUMEN_PREFIX) === 0; }
function findRelight(doc) {
    for (var i = 0; i < doc.layerSets.length; i++) if (doc.layerSets[i].name === LUMEN_RELIGHT) return doc.layerSets[i];
    return null;
}
// Todas las luces: las del grupo Relight y las sueltas (documentos de versiones anteriores).
function allLights(doc) {
    var out = [], rl = findRelight(doc), i;
    if (rl) for (i = 0; i < rl.layers.length; i++) if (isLight(rl.layers[i])) out.push(rl.layers[i]);
    for (i = 0; i < doc.layers.length; i++) if (isLight(doc.layers[i])) out.push(doc.layers[i]);
    return out;
}
function findLight(id) {
    var g = selectLayerById(id);
    if (!isLight(g)) throw new Error("La capa seleccionada no es una luz de LUMEN.");
    return g;
}
function paintOf(group) {
    for (var i = 0; i < group.layerSets.length; i++) if (group.layerSets[i].name === LUMEN_PAINT) return group.layerSets[i];
    throw new Error("La luz «" + group.name + "» no tiene su grupo «" + LUMEN_PAINT + "» (¿se renombró o borró?).");
}
function fillOf(group) {
    var inner = paintOf(group), solid = null;
    for (var i = 0; i < inner.artLayers.length; i++) {
        var k = inner.artLayers[i].kind;
        if (k === LayerKind.SMARTOBJECT) return inner.artLayers[i];
        if (k === LayerKind.SOLIDFILL && !solid) solid = inner.artLayers[i];
    }
    if (solid) return solid;
    throw new Error("La luz «" + group.name + "» no tiene su capa de color (¿se borró?).");
}
// Capa que lleva el color: «Color» recortada sobre la forma, o el propio relleno en luces pintadas/rim.
function colorOf(group) {
    var inner = group.name === LUMEN_PAINT ? group : paintOf(group);
    for (var i = 0; i < inner.artLayers.length; i++) {
        var L = inner.artLayers[i];
        if (L.kind === LayerKind.SOLIDFILL && L.name === "Color") return L;
    }
    return null;
}
// Luz como EXPOSICIÓN (esquema de estudio): una copia de la foto recortada a la forma, teñida por «Color»
// en Multiplicar, y la forma en Sobreexposición lineal (Sumar) = se suma luz proporcional a lo que ya hay,
// como al encender un flash: la piel conserva textura y color.
function addExposurePhoto(doc, shapeLayer, colorLayer) {
    var photo = null;
    for (var i = 0; i < doc.layers.length; i++) {
        var L = doc.layers[i];
        if (!L.visible || isLumen(L) || L === shapeLayer || L === colorLayer || L.typename !== "ArtLayer") continue;
        photo = L; break;
    }
    if (!photo) throw new Error("No se encontró la capa de la foto para la luz de exposición.");
    var cp = photo.duplicate(shapeLayer, ElementPlacement.PLACEBEFORE);   // justo encima de la forma, debajo de «Color»
    cp.name = "Foto";
    try { if (cp.isBackgroundLayer) cp.isBackgroundLayer = false; } catch (e0) {}
    cp.blendMode = BlendMode.NORMAL; cp.opacity = 100; cp.fillOpacity = 100; cp.visible = true;
    doc.activeLayer = cp;
    cp.grouped = true;
    colorLayer.blendMode = BlendMode.MULTIPLY;
    try { colorLayer.grouped = true; } catch (e1) {}
    return cp;
}
// Añade a la selección de capas la capa inmediatamente superior (Alt+Mayús+.).
function addToSelectionAbove() {
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Frwr"));
    d.putReference(cTID("null"), r);
    d.putEnumerated(sTID("selectionModifier"), sTID("selectionModifierType"), sTID("addToSelection"));
    d.putBoolean(cTID("MkVs"), false);
    executeAction(cTID("slct"), d, DialogModes.NO);
}
// Ctrl+G sobre la capa activa: crea un grupo que la contiene y lo deja seleccionado.
function groupActive(name) {
    var g = new ActionDescriptor(), gr = new ActionReference(), from = new ActionReference(), gd = new ActionDescriptor();
    gr.putClass(sTID("layerSection"));
    g.putReference(cTID("null"), gr);
    from.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    g.putReference(cTID("From"), from);
    gd.putString(cTID("Nm  "), name);
    g.putObject(cTID("Usng"), sTID("layerSection"), gd);
    executeAction(cTID("Mk  "), g, DialogModes.NO);
    return app.activeDocument.activeLayer;
}
function setFillColor(hex) {
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putEnumerated(sTID("contentLayer"), cTID("Ordn"), cTID("Trgt"));
    d.putReference(cTID("null"), r);
    var sc = new ActionDescriptor();
    sc.putObject(cTID("Clr "), cTID("RGBC"), colorDesc(hex));
    d.putObject(cTID("T   "), sTID("solidColorLayer"), sc);
    executeAction(cTID("setd"), d, DialogModes.NO);
}

// Coloca la tesela (PNG con transparencia) como objeto inteligente, con su tamaño, centro y ángulo.
function placeTile(doc, pngPath, cx, cy, tw, th, angle) {
    var f = new File(pngPath);
    if (!f.exists) throw new Error("No se encontró la forma de la luz: " + pngPath);
    var d = new ActionDescriptor();
    d.putPath(cTID("null"), f);
    d.putEnumerated(cTID("FTcs"), cTID("QCSt"), cTID("Qcsa"));
    var o = new ActionDescriptor();
    o.putUnitDouble(cTID("Hrzn"), cTID("#Pxl"), 0);
    o.putUnitDouble(cTID("Vrtc"), cTID("#Pxl"), 0);
    d.putObject(cTID("Ofst"), cTID("Ofst"), o);
    executeAction(cTID("Plc "), d, DialogModes.NO);
    var L = doc.activeLayer;
    var b = L.bounds, bw = b[2].as("px") - b[0].as("px"), bh = b[3].as("px") - b[1].as("px");
    L.resize(Number(tw) / bw * 100, Number(th) / bh * 100, AnchorPosition.MIDDLECENTER);
    b = L.bounds;
    var mx = (b[0].as("px") + b[2].as("px")) / 2, my = (b[1].as("px") + b[3].as("px")) / 2;
    L.translate(UnitValue(Number(cx) - mx, "px"), UnitValue(Number(cy) - my, "px"));
    if (Number(angle)) L.rotate(Number(angle), AnchorPosition.MIDDLECENTER);
    try { f.remove(); } catch (e) {}
    return L;
}
// Color de la luz en un objeto inteligente: estilo de capa «Superposición de colores».
function setOverlay(hex) {
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putProperty(cTID("Prpr"), cTID("Lefx"));
    r.putEnumerated(cTID("Lyr "), cTID("Ordn"), cTID("Trgt"));
    d.putReference(cTID("null"), r);
    var fx = new ActionDescriptor(), so = new ActionDescriptor();
    fx.putUnitDouble(cTID("Scl "), cTID("#Prc"), 100);
    so.putBoolean(cTID("enab"), true);
    so.putEnumerated(cTID("Md  "), cTID("BlnM"), cTID("Nrml"));
    so.putObject(cTID("Clr "), cTID("RGBC"), colorDesc(hex));
    so.putUnitDouble(cTID("Opct"), cTID("#Prc"), 100);
    fx.putObject(cTID("SoFi"), cTID("SoFi"), so);
    d.putObject(cTID("T   "), cTID("Lefx"), fx);
    executeAction(cTID("setd"), d, DialogModes.NO);
}
function setLightColor(fill, hex) {
    if (fill.kind === LayerKind.SMARTOBJECT) {
        var c = null;
        try { c = colorOf(fill.parent); } catch (e) {}
        if (c) { selectLayerById(layerId(c)); setFillColor(hex); }
        else { selectLayerById(layerId(fill)); setOverlay(hex); }     // luces de la versión anterior
    } else { selectLayerById(layerId(fill)); setFillColor(hex); }
}
// Crea el relleno «Color» encima de la forma activa y lo recorta a ella (Crear máscara de recorte).
function addClippedColor(doc, shapeLayer, hex) {
    selectLayerById(layerId(shapeLayer));
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putClass(sTID("contentLayer"));
    d.putReference(cTID("null"), r);
    var ld = new ActionDescriptor(), sc = new ActionDescriptor();
    ld.putString(cTID("Nm  "), "Color");
    sc.putObject(cTID("Clr "), cTID("RGBC"), colorDesc(hex));
    ld.putObject(cTID("Type"), sTID("solidColorLayer"), sc);
    d.putObject(cTID("Usng"), sTID("contentLayer"), ld);
    executeAction(cTID("Mk  "), d, DialogModes.NO);
    var c = doc.activeLayer;
    c.grouped = true;                                   // máscara de recorte sobre la forma
    return c;
}
// Las 4 esquinas (x1,y1…x4,y4) del objeto inteligente, para saber dónde quedó la luz.
function cornersOf(fill) {
    try {
        if (fill.kind !== LayerKind.SMARTOBJECT) return null;
        var r = new ActionReference();
        r.putIdentifier(cTID("Lyr "), layerId(fill));
        var so = executeActionGet(r).getObjectValue(sTID("smartObjectMore"));
        var t = so.getList(sTID("transform")), out = [];
        for (var i = 0; i < t.count; i++) out.push(t.getDouble(i));
        return out;
    } catch (e) {
        try {
            var b = fill.bounds;
            var l = b[0].as("px"), tp = b[1].as("px"), rt = b[2].as("px"), bt = b[3].as("px");
            return [l, tp, rt, tp, rt, bt, l, bt];
        } catch (e2) { return null; }
    }
}
function selectMoveTool() {
    var t = new ActionDescriptor(), tr = new ActionReference();
    tr.putClass(cTID("Mv  "));
    t.putReference(cTID("null"), tr);
    try { executeAction(cTID("slct"), t, DialogModes.NO); } catch (e) {}
}

// Lleva un mapa de emisión (PNG en grises) a la máscara de la capa de color de la luz.
function applyMapToMask(doc, fillLayer, pngPath) {
    var f = new File(pngPath);
    if (!f.exists) throw new Error("No se encontró el mapa de la luz: " + pngPath);
    var tmp = openQuiet(f);
    var tmpName = tmp.name;
    tmp.resizeImage(UnitValue(doc.width.as("px"), "px"), UnitValue(doc.height.as("px"), "px"), null,
        ResampleMethod.BICUBICSMOOTHER);
    if (tmp.mode !== DocumentMode.RGB) tmp.changeMode(ChangeMode.RGB);
    if (tmp.bitsPerChannel !== doc.bitsPerChannel) tmp.bitsPerChannel = doc.bitsPerChannel;
    var method = "";
    try {
        // 1) Aplicar imagen: no usa el portapapeles.
        app.activeDocument = doc;
        selectLayerById(layerId(fillLayer));
        targetMask(false);
        var desc = new ActionDescriptor(), calc = new ActionDescriptor(), ref = new ActionReference();
        ref.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("RGB "));
        ref.putName(cTID("Dcmn"), tmpName);
        calc.putReference(cTID("T   "), ref);
        desc.putObject(cTID("With"), cTID("Clcl"), calc);
        executeAction(cTID("AppI"), desc, DialogModes.NO);
        method = "aplicar imagen";
    } catch (e1) {
        // 2) Plan B: copiar y pegar dentro de la máscara visible.
        app.activeDocument = tmp;
        tmp.selection.selectAll();
        tmp.selection.copy();
        app.activeDocument = doc;
        selectLayerById(layerId(fillLayer));
        targetMask(true);
        doc.selection.selectAll();
        executeAction(cTID("past"), undefined, DialogModes.NO);
        doc.selection.deselect();
        method = "pegar";
    }
    tmp.close(SaveOptions.DONOTSAVECHANGES);
    app.activeDocument = doc;
    selectLayerById(layerId(fillLayer));
    targetComposite();
    try { f.remove(); } catch (e2) {}
    return method;
}

// La foto: la capa visible más alta que no es de LUMEN (no el «Fondo» blanco de debajo).
function selectPhotoLayer(doc) {
    for (var i = 0; i < doc.layers.length; i++) {
        var L = doc.layers[i];
        if (!L.visible || isLumen(L) || L.name === "Luz" || L.name === "Color") continue;
        doc.activeLayer = L;
        return L;
    }
    doc.activeLayer = doc.layers[doc.layers.length - 1];
    return doc.activeLayer;
}
function autoCutout(all) {
    var d = new ActionDescriptor();
    d.putBoolean(sTID("sampleAllLayers"), !!all);
    executeAction(sTID("autoCutout"), d, DialogModes.NO);
}
function selectSubject(doc) {
    var photo = selectPhotoLayer(doc);
    try {
        try { autoCutout(false); } catch (e0) { autoCutout(true); }
        if (!hasSelection(doc)) autoCutout(true);
    } catch (e) {
        throw new Error("«Seleccionar sujeto» no está disponible en esta versión de Photoshop (requiere CC 2018 19.1 o posterior). " +
            "Haz una selección a mano y usa «Desde la selección».");
    }
    if (!hasSelection(doc)) throw new Error("Photoshop no encontró un sujeto en la foto.");
}

// ------------------------------------------------------------------ API para el panel
function lumen_ping() { return ok({ version: "1.0.0", ps: app.version }); }

function lumen_doc() {
    try {
        if (!hasDoc()) return ok({ open: false });
        var d = app.activeDocument;
        return ok({ open: true, name: d.name, w: d.width.as("px"), h: d.height.as("px"), bits: String(d.bitsPerChannel),
            mode: String(d.mode), hasSelection: hasSelection(d) });
    } catch (e) { return fail(e); }
}

function lumen_list() {
    try {
        if (!hasDoc()) return ok({ open: false, lights: [] });
        var d = app.activeDocument, out = [], db = null, lights = allLights(d);
        for (var j = 0; j < d.artLayers.length; j++) if (d.artLayers[j].name === LUMEN_DB_NAME) db = layerId(d.artLayers[j]);
        for (var i = 0; i < lights.length; i++) {
            var L = lights[i];
            var op = 100, corners = null;
            try { var F = fillOf(L); op = F.opacity; corners = cornersOf(F); } catch (e) {}
            out.push({ id: layerId(L), name: L.name.substr(LUMEN_PREFIX.length), visible: L.visible, opacity: op,
                params: getMeta(L), corners: corners });
        }
        var masks = allMasks(d), mo = [];
        for (var m = 0; m < masks.length; m++) mo.push({ id: layerId(masks[m]), name: masks[m].name.substr(LUMEN_MASKP.length), visible: masks[m].visible, params: getMeta(masks[m]) });
        var dv = findDevelop(d), dev = dv ? { id: layerId(dv), visible: dv.visible, params: getMeta(dv) } : null;
        return ok({ open: true, lights: out, masks: mo, develop: dev, dodgeBurn: db, w: d.width.as("px"), h: d.height.as("px"), name: d.name, scene: sceneInfo(d) });
    } catch (e) { return fail(e); }
}

// cfg: { name, hex, blend, opacity, map: ruta PNG o "", painted: bool, params: JSON }
function lumen_create(cfgJSON) {
    try {
        var doc = needDoc(), cfg = lumenParse(cfgJSON);
        if (doc.mode !== DocumentMode.RGB) throw new Error("LUMEN trabaja en modo RGB: convierte la foto con Imagen › Modo › Color RGB.");
        return ok(hist("LUMEN · Nueva luz " + cfg.name, lumenCreateImpl, [doc, cfg]));
    } catch (e) { return fail(e); }
}
function lumenCreateImpl(doc, cfg) {
    var saved = null;
    if (hasSelection(doc)) {                            // se guarda y se recupera al final
        saved = doc.channels.add(); saved.name = "LUMEN selección";
        doc.selection.store(saved);
        doc.selection.deselect();
    }
    try {
        var res = lumenCreateInner(doc, cfg);
        if (cfg.relight !== false) {
            // la luz ya existe: si no se puede meter al grupo Relight se avisa, pero no se falla
            // (fallar aquí hacía que el panel la volviera a crear y quedaba duplicada)
            try { moveIntoRelight(doc, selectLayerById(res.id)); }
            catch (e) { res.warning = (res.warning ? res.warning + " · " : "") + "quedó fuera del grupo RELIGHT (" + e.message + ")"; }
            try { selectLayerById(res.id); } catch (e2) {}
        }
        return res;
    }
    finally {
        if (saved) { try { doc.selection.load(saved); } catch (e) {} try { saved.remove(); } catch (e2) {} }
    }
}
function lumenCreateInner(doc, cfg) {
    doc.activeLayer = doc.layers[0];                    // la luz se crea arriba de todo
    var fill;
    if (cfg.tile) {
        // 1) Forma de la luz como objeto inteligente, coloreado con un estilo de capa
        fill = placeTile(doc, cfg.tile, cfg.cx, cfg.cy, cfg.tw, cfg.th, cfg.angle);
        fill.name = "Luz";
        fill.blendMode = LUMEN_BLENDS[cfg.blend] || BlendMode.COLORDODGE;
        fill.opacity = cfg.opacity;
        var colL = addClippedColor(doc, fill, cfg.hex);
        if (cfg.exposure) addExposurePhoto(doc, fill, colL);
        selectLayerById(layerId(fill));
    } else {
        fill = makeSolidFill(doc, cfg);
    }
    var ph = protectFromParams(cfg);
    if (ph !== undefined && cfg.blend !== "multiply") try { setBlendIf(fill, ph.hi, ph.lo); } catch (eb) {}
    return groupLight(doc, fill, cfg);
}
function makeSolidFill(doc, cfg) {
    // Relleno de color sólido (luces pintadas y Rim Light)
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putClass(sTID("contentLayer"));
    d.putReference(cTID("null"), r);
    var ld = new ActionDescriptor(), sc = new ActionDescriptor();
    ld.putString(cTID("Nm  "), "Luz");
    sc.putObject(cTID("Clr "), cTID("RGBC"), colorDesc(cfg.hex));
    ld.putObject(cTID("Type"), sTID("solidColorLayer"), sc);
    d.putObject(cTID("Usng"), sTID("contentLayer"), ld);
    executeAction(cTID("Mk  "), d, DialogModes.NO);
    var fill = doc.activeLayer;
    if (!hasUserMask()) addRevealMask();
    fill.blendMode = LUMEN_BLENDS[cfg.blend] || BlendMode.COLORDODGE;
    fill.opacity = cfg.opacity;
    return fill;
}
function groupLight(doc, fill, cfg) {
    var method = "";
    // 3) Grupo «Pintura»: máscara de lo pintado. Las luces pintadas empiezan vacías (negro).
    selectLayerById(layerId(fill));
    if (fill.kind === LayerKind.SMARTOBJECT) addToSelectionAbove();   // forma + su capa «Color»
    var inner = groupActive(LUMEN_PAINT);
    if (!hasUserMask()) addRevealMask();
    if (cfg.painted) { targetMask(false); fillActive(false); }
    targetComposite();
    // 4) Grupo de la luz con la máscara de protección
    selectLayerById(layerId(inner));
    var group = groupActive(LUMEN_PREFIX + cfg.name);
    if (!hasUserMask()) addRevealMask();
    targetComposite();
    var warn = "";
    try { setMeta(group, cfg.params); } catch (e) { warn = "No se pudieron guardar los parámetros en el PSD (XMP): " + e.message; }
    return { id: layerId(group), fillId: layerId(fill), method: method, warning: warn };
}

// cfg: { name, hex, blend, opacity, visible, map (opcional), params }
function lumen_update(id, cfgJSON) {
    try {
        var doc = needDoc(), cfg = lumenParse(cfgJSON);
        return ok(hist("LUMEN · Ajustar luz", lumenUpdateImpl, [doc, id, cfg]));
    } catch (e) { return fail(e); }
}
function lumenUpdateImpl(doc, id, cfg) {
    var group = findLight(id), fill = fillOf(group), method = "";
    if (cfg.name) group.name = LUMEN_PREFIX + cfg.name;
    if (cfg.visible !== undefined) group.visible = !!cfg.visible;
    selectLayerById(layerId(fill));
    if (cfg.hex) setLightColor(fill, cfg.hex);
    if (cfg.blend) fill.blendMode = LUMEN_BLENDS[cfg.blend] || BlendMode.COLORDODGE;
    if (cfg.opacity !== undefined) fill.opacity = cfg.opacity;
    var ph = protectFromParams(cfg);
    if (ph !== undefined && cfg.params) try { setBlendIf(fill, ph.hi, ph.lo); } catch (eb) {}
    var warn = "";
    if (cfg.params) { try { setMeta(group, cfg.params); } catch (e) { warn = "XMP: " + e.message; } }
    selectLayerById(layerId(group));
    return { id: layerId(group), method: method, warning: warn };
}

// Selecciona la forma de la luz y la herramienta Mover: así se arrastra directamente sobre la foto.
function lumen_select(id) {
    try {
        needDoc();
        var g = findLight(id), F = fillOf(g), movable = F.kind === LayerKind.SMARTOBJECT;
        selectLayerById(layerId(movable ? F : g));
        if (movable) selectMoveTool();
        return ok({ id: layerId(g), movable: movable });
    } catch (e) { return fail(e); }
}
// Cambia la forma (suavidad, caída, modificador…) sustituyendo el objeto inteligente por uno nuevo
// con la misma posición, tamaño y ángulo. Lo pintado y la protección no se tocan.
function lumen_reshape(id, cfgJSON) {
    try {
        var doc = needDoc(), cfg = lumenParse(cfgJSON);
        return ok(hist("LUMEN · Forma de la luz", lumenReshapeImpl, [doc, id, cfg]));
    } catch (e) { return fail(e); }
}
function lumenReshapeImpl(doc, id, cfg) {
    var g = findLight(id), old = fillOf(g);
    if (old.kind !== LayerKind.SMARTOBJECT) throw new Error("Esta luz no tiene una forma que cambiar.");
    var vis = old.visible;
    selectLayerById(layerId(old));
    var L = placeTile(doc, cfg.tile, cfg.cx, cfg.cy, cfg.tw, cfg.th, cfg.angle);   // justo encima de la vieja: la capa «Color» se recorta a ella
    L.name = "Luz";
    try { L.grouped = false; } catch (e0) {}          // la forma nueva es la BASE del recorte, no una capa recortada
    var col = colorOf(g);
    if (col) { selectLayerById(layerId(col)); setFillColor(cfg.hex); selectLayerById(layerId(L)); }
    else setOverlay(cfg.hex);
    L.blendMode = LUMEN_BLENDS[cfg.blend] || BlendMode.COLORDODGE;
    L.opacity = cfg.opacity;
    L.visible = vis;
    var ph = protectFromParams(cfg);
    if (ph !== undefined) try { setBlendIf(L, ph.hi, ph.lo); } catch (eb) {}
    old.remove();
    try { setMeta(g, cfg.params); } catch (e) {}
    selectLayerById(layerId(L));
    return { id: layerId(g) };
}
// Mueve/escala/gira la luz respecto a donde está (desde el escenario o los deslizadores del panel).
function lumen_move(id, dx, dy, scale, dAngle) {
    try {
        var doc = needDoc();
        return ok(hist("LUMEN · Mover luz", function (i, x, y, sc, a) {
            var F = fillOf(findLight(i));
            if (F.kind !== LayerKind.SMARTOBJECT) throw new Error("Esta luz no se coloca: se pinta.");
            if (sc && Math.abs(sc - 100) > 0.01) F.resize(sc, sc, AnchorPosition.MIDDLECENTER);
            if (a && Math.abs(a) > 0.01) F.rotate(a, AnchorPosition.MIDDLECENTER);
            if (x || y) F.translate(UnitValue(x, "px"), UnitValue(y, "px"));
            selectLayerById(layerId(F));
            return { corners: cornersOf(F) };
        }, [id, Number(dx), Number(dy), Number(scale), Number(dAngle)]));
    } catch (e) { return fail(e); }
}
function lumen_visible(id, on) {
    try { needDoc(); var g = findLight(id); g.visible = on === "true"; return ok({ id: layerId(g) }); } catch (e) { return fail(e); }
}
function lumen_delete(id) {
    try {
        var doc = needDoc();
        hist("LUMEN · Borrar luz", function (i) { findLight(i).remove(); return {}; }, [id]);
        return ok({});
    } catch (e) { return fail(e); }
}
function lumen_duplicate(id, newName, paramsJSON) {
    try {
        var doc = needDoc();
        return ok(hist("LUMEN · Duplicar luz", lumenDupImpl, [doc, id, newName, paramsJSON]));
    } catch (e) { return fail(e); }
}
function lumenDupImpl(doc, id, newName, paramsJSON) {
    var g = findLight(id);
    var c = g.duplicate(g, ElementPlacement.PLACEBEFORE);
    c.name = LUMEN_PREFIX + newName;
    try { setMeta(c, paramsJSON); } catch (e) {}
    var cid = layerId(c);
    selectLayerById(cid);
    return { id: cid };
}

// Pinceles. tool: paint | erase | protect | unprotect | dodge | burn
function lumen_brush(id, tool, size, hardness, opacity, flow) {
    var res = null;
    try {
        var doc = needDoc();
        res = lumenBrushImpl(doc, id, tool);
        res.warnings = setBrush(Number(size), Number(hardness), Number(opacity), Number(flow));
        return ok(res);
    } catch (e) { return fail(e); }
}
function lumenBrushImpl(doc, id, tool) {
    var white = new SolidColor(), black = new SolidColor();
    white.rgb.red = white.rgb.green = white.rgb.blue = 255;
    black.rgb.red = black.rgb.green = black.rgb.blue = 0;
    if (tool === "dodge" || tool === "burn") {
        var db = ensureDodgeBurn(doc);
        selectLayerById(layerId(db));
        app.foregroundColor = tool === "dodge" ? white : black;
        app.backgroundColor = tool === "dodge" ? black : white;
        return { target: db.name };
    }
    var g = findLight(id);
    if (tool === "protect" || tool === "unprotect") {
        selectLayerById(layerId(g));
        targetMask(false);
        app.foregroundColor = tool === "protect" ? black : white;
        app.backgroundColor = tool === "protect" ? white : black;
        return { target: "máscara de protección de " + g.name };
    }
    var inner = paintOf(g);
    selectLayerById(layerId(inner));
    targetMask(false);
    app.foregroundColor = tool === "erase" ? black : white;
    app.backgroundColor = tool === "erase" ? white : black;
    return { target: "pintura de " + g.name };
}
// Elige el pincel y ajusta tamaño, dureza, opacidad y flujo. Devuelve avisos si algo no se pudo ajustar.
function setBrush(size, hardness, opacity, flow) {
    var warn = [];
    var t = new ActionDescriptor(), tr = new ActionReference();
    tr.putClass(cTID("PbTl"));
    t.putReference(cTID("null"), tr);
    executeAction(cTID("slct"), t, DialogModes.NO);
    try {
        var d = new ActionDescriptor(), r = new ActionReference(), b = new ActionDescriptor();
        r.putEnumerated(cTID("Brsh"), cTID("Ordn"), cTID("Trgt"));
        d.putReference(cTID("null"), r);
        b.putUnitDouble(sTID("masterDiameter"), cTID("#Pxl"), size);
        b.putUnitDouble(cTID("Hrdn"), cTID("#Prc"), hardness);
        d.putObject(cTID("T   "), cTID("Brsh"), b);
        executeAction(cTID("setd"), d, DialogModes.NO);
    } catch (e) { warn.push("tamaño/dureza (usa una punta redonda)"); }
    try {
        var gr = new ActionReference();
        gr.putProperty(cTID("Prpr"), sTID("currentToolOptions"));
        gr.putEnumerated(cTID("capp"), cTID("Ordn"), cTID("Trgt"));
        var opts = executeActionGet(gr).getObjectValue(sTID("currentToolOptions"));
        opts.putInteger(cTID("Opct"), Math.round(opacity));
        opts.putInteger(sTID("flow"), Math.round(flow));
        var sd = new ActionDescriptor(), sr = new ActionReference();
        sr.putClass(cTID("PbTl"));
        sd.putReference(cTID("null"), sr);
        sd.putObject(cTID("T   "), cTID("null"), opts);
        executeAction(cTID("setd"), sd, DialogModes.NO);
    } catch (e2) { warn.push("opacidad/flujo"); }
    return warn;
}
function ensureDodgeBurn(doc) {
    for (var i = 0; i < doc.layers.length; i++) if (doc.layers[i].name === LUMEN_DB_NAME) return doc.layers[i];
    return hist("LUMEN · Capa Dodge & Burn", lumenMakeDB, [doc]);
}
function lumenMakeDB(doc) {
    doc.activeLayer = doc.layers[0];
    var L = doc.artLayers.add();
    L.name = LUMEN_DB_NAME;
    var gray = new SolidColor();
    gray.rgb.red = gray.rgb.green = gray.rgb.blue = 128;
    doc.selection.selectAll();
    doc.selection.fill(gray);
    doc.selection.deselect();
    L.blendMode = BlendMode.SOFTLIGHT;
    L.move(doc, ElementPlacement.PLACEATBEGINNING);
    return L;
}

// Operaciones de máscara. which: paint (lo pintado) | protect (protección). op: show | hide | invert | blur:R | selection | subject | notsubject
function lumen_mask(id, which, op) {
    try {
        var doc = needDoc();
        return ok(hist("LUMEN · Máscara", lumenMaskImpl, [doc, id, which, op]));
    } catch (e) { return fail(e); }
}
function lumenMaskImpl(doc, id, which, op) {
    var g = findLight(id);
    var target = which === "protect" ? g : paintOf(g);
    var sel = null;
    if (op === "subject" || op === "notsubject") {
        selectSubject(doc);
        sel = op;
    } else if (op === "selection" || op.indexOf("selection:") === 0) {
        if (!hasSelection(doc)) throw new Error("No hay ninguna selección activa en Photoshop.");
        var fr = op.indexOf(":") > 0 ? Number(op.split(":")[1]) : 0;
        if (fr > 0) doc.selection.feather(UnitValue(fr, "px"));
        sel = "selection";
    }
    var stored = null;
    if (sel) {
        stored = doc.channels.add();
        doc.selection.store(stored);
        doc.selection.deselect();
    }
    selectLayerById(layerId(target));
    targetMask(false);
    if (op === "show") fillActive(true);
    else if (op === "hide") fillActive(false);
    else if (op === "invert") executeAction(cTID("Invr"), undefined, DialogModes.NO);
    else if (op.indexOf("blur:") === 0) {
        var bd = new ActionDescriptor();
        bd.putUnitDouble(cTID("Rds "), cTID("#Pxl"), Number(op.substr(5)));
        executeAction(cTID("GsnB"), bd, DialogModes.NO);
    } else if (sel) {
        // dentro de la selección: blanco (o negro si «notsubject»); fuera: lo contrario
        var inside = sel !== "notsubject";
        fillActive(!inside);
        doc.selection.load(stored);
        fillActive(inside);
        doc.selection.deselect();
        stored.remove();
        selectLayerById(layerId(target));
    } else throw new Error("Operación de máscara desconocida: " + op);
    targetComposite();
    return { id: layerId(g) };
}

// Luz de contorno: el borde del sujeto del lado de donde viene la luz.
// angle: dirección de la luz (0 = derecha, 90 = arriba); width y feather en píxeles.
function lumen_rim(id, angle, width, feather) {
    try {
        var doc = needDoc();
        return ok(hist("LUMEN · Rim light", lumenRimImpl, [doc, id, Number(angle), Number(width), Number(feather)]));
    } catch (e) { return fail(e); }
}
function lumenRimImpl(doc, id, angle, width, feather) {
    var g = findLight(id), fill = fillOf(g);
    selectSubject(doc);
    var a = angle * Math.PI / 180;
    var dx = -width * Math.cos(a), dy = width * Math.sin(a);   // la silueta se aleja de la luz
    var subj = doc.channels.add();
    doc.selection.store(subj);
    doc.selection.translateBoundary(UnitValue(dx, "px"), UnitValue(dy, "px"));
    var moved = doc.channels.add();
    doc.selection.store(moved);
    doc.selection.load(subj);
    doc.selection.load(moved, SelectionType.DIMINISH);
    var empty = !hasSelection(doc);
    var keep = null;
    if (!empty) {
        if (feather > 0) doc.selection.feather(UnitValue(feather, "px"));
        keep = doc.channels.add();
        doc.selection.store(keep);
        doc.selection.deselect();
    }
    var fid = layerId(fill);
    selectLayerById(fid);
    targetMask(false);
    fillActive(false);
    if (keep) {
        doc.selection.load(keep);
        fillActive(true);
        doc.selection.deselect();
        keep.remove();
    }
    subj.remove();
    moved.remove();
    selectLayerById(fid);
    targetComposite();
    if (empty) throw new Error("El contorno quedó vacío: aumenta el «Ancho del contorno».");
    return { id: layerId(g) };
}

// Prepara el dibujo de una luz en la foto: quita la selección y elige el Marco elíptico (o el Lazo).
function lumen_tool(tool) {
    try {
        var doc = needDoc();
        if (hasSelection(doc)) doc.selection.deselect();
        var cls = tool === "lasso" ? sTID("lassoTool") : sTID("marqueeEllipTool");
        var t = new ActionDescriptor(), tr = new ActionReference();
        tr.putClass(cls);
        t.putReference(cTID("null"), tr);
        executeAction(cTID("slct"), t, DialogModes.NO);
        selectPhotoLayer(doc);
        return ok({ tool: tool });
    } catch (e) { return fail(e); }
}
// Límites de la selección activa (o sel: false).
function lumen_selinfo() {
    try {
        if (!hasDoc()) return ok({ sel: false });
        var doc = app.activeDocument;
        if (!hasSelection(doc)) return ok({ sel: false });
        var b = doc.selection.bounds;
        return ok({ sel: true, b: [b[0].as("px"), b[1].as("px"), b[2].as("px"), b[3].as("px")] });
    } catch (e) { return ok({ sel: false }); }
}
function lumen_deselect() {
    try { if (hasDoc() && hasSelection(app.activeDocument)) app.activeDocument.selection.deselect(); return ok({}); }
    catch (e) { return fail(e); }
}

// Miniatura de la foto para el panel (JPEG en la ruta indicada).
function lumen_preview(path, maxSide, hideLights) {
    try {
        var doc = needDoc(), dlg = app.displayDialogs;
        app.displayDialogs = DialogModes.NO;
        var dup = doc.duplicate("lumen_preview", false);     // la copia no toca el historial de la foto
        if (hideLights === "true") {
            for (var i = dup.layers.length - 1; i >= 0; i--) {
                var L = dup.layers[i];
                if (isLumen(L) || (L.typename === "ArtLayer" && L.name === "Luz" && L.kind === LayerKind.SOLIDFILL)) L.remove();
            }
        }
        dup.flatten();
        if (dup.bitsPerChannel !== BitsPerChannelType.EIGHT) dup.bitsPerChannel = BitsPerChannelType.EIGHT;
        if (dup.mode !== DocumentMode.RGB) dup.changeMode(ChangeMode.RGB);
        var w = dup.width.as("px"), h = dup.height.as("px"), k = Math.min(1, Number(maxSide) / Math.max(w, h));
        if (k < 1) dup.resizeImage(UnitValue(Math.round(w * k), "px"), UnitValue(Math.round(h * k), "px"), null, ResampleMethod.BICUBIC);
        var o = new JPEGSaveOptions();
        o.quality = 8;
        saveTemp(dup, path, o);
        var res = { w: dup.width.as("px"), h: dup.height.as("px") };
        dup.close(SaveOptions.DONOTSAVECHANGES);
        app.activeDocument = doc;
        app.displayDialogs = dlg;
        return ok(res);
    } catch (e) { return fail(e); }
}

// ================================================================== capa RELIGHT editable
// Un grupo «LUMEN · RELIGHT» (Pasar a través) con todas las luces dentro:
//   opacidad del grupo = intensidad general · ojo = antes/después · «Atenuar escena» = relleno negro
//   Multiplicar al fondo del grupo, para oscurecer la foto y que las luces nuevas manden.
function ensureRelight(doc) {
    var rl = findRelight(doc);
    if (rl) return rl;
    doc.activeLayer = doc.layers[0];
    rl = doc.layerSets.add();
    rl.name = LUMEN_RELIGHT;
    rl.blendMode = BlendMode.PASSTHROUGH;
    rl.move(doc, ElementPlacement.PLACEATBEGINNING);
    // las luces sueltas (creadas antes) entran al grupo conservando su orden
    var loose = [];
    for (var i = 0; i < doc.layers.length; i++) if (isLight(doc.layers[i])) loose.push(doc.layers[i]);
    for (var k = loose.length - 1; k >= 0; k--) moveIntoRelight(doc, loose[k]);
    return rl;
}
// Mete una capa/grupo arriba de todo dentro del grupo Relight.
function moveIntoRelight(doc, layer) {
    var rl = ensureRelight(doc);
    if (layerId(layer.parent) === layerId(rl)) return;
    if (rl.layers.length) layer.move(rl.layers[0], ElementPlacement.PLACEBEFORE);
    else layer.move(rl, ElementPlacement.INSIDE);
}
function dimOf(rl) {
    for (var i = 0; i < rl.artLayers.length; i++) if (rl.artLayers[i].name === LUMEN_DIM) return rl.artLayers[i];
    return null;
}
function toneOf(doc, kind) {
    for (var i = 0; i < doc.artLayers.length; i++) if (doc.artLayers[i].name === LUMEN_TONES[kind]) return doc.artLayers[i];
    return null;
}
function sceneInfo(doc) {
    var rl = findRelight(doc), out = { relight: false, tones: {} };
    if (rl) {
        var dim = dimOf(rl);
        out.relight = true; out.opacity = Math.round(rl.opacity); out.visible = rl.visible;
        out.dim = dim && dim.visible ? Math.round(dim.opacity) : 0;
    }
    var det = detailOf(doc);
    out.detail = det && det.visible ? Math.round(det.opacity) : 0;
    out.detailRadius = det ? (Number(getMeta(det)) || 3) : 3;
    for (var k in LUMEN_TONES) {
        var t = toneOf(doc, k);
        out.tones[k] = t && t.visible ? Math.round(t.opacity) : 0;
    }
    return out;
}
// op: create | opacity | visible | dim · value: número o "true"/"false"
function lumen_relight(op, value) {
    try {
        var doc = needDoc();
        return ok(hist("LUMEN · Relight", lumenRelightImpl, [doc, op, value]));
    } catch (e) { return fail(e); }
}
function lumenRelightImpl(doc, op, value) {
    var rl = ensureRelight(doc), v = Number(value);
    if (op === "opacity") rl.opacity = Math.max(0, Math.min(100, v));
    else if (op === "visible") rl.visible = String(value) === "true";
    else if (op === "dim") {
        var dim = dimOf(rl);
        if (v <= 0) { if (dim) dim.visible = false; }
        else {
            if (!dim) {
                if (hasSelection(doc)) doc.selection.deselect();
                // se crea encima de la última capa del grupo y se baja al fondo del grupo
                var last = rl.layers.length ? rl.layers[rl.layers.length - 1] : null;
                if (last) doc.activeLayer = last; else doc.activeLayer = rl;
                dim = makeSolidFill(doc, { hex: "#000000", blend: "multiply", opacity: v });
                dim.name = LUMEN_DIM;
                if (dim.parent !== rl) dim.move(rl, ElementPlacement.PLACEATEND);
                else if (last) dim.move(last, ElementPlacement.PLACEAFTER);
            }
            dim.visible = true;
            dim.opacity = Math.min(100, v);
        }
    } else if (op !== "create") throw new Error("Operación Relight desconocida: " + op);
    return sceneInfo(doc);
}

// ================================================================== clics y zonas en la foto
// «Clic para colocar»: se activa el Muestreador de color; cada clic deja una muestra que el panel
// lee (lumen_clickinfo) y borra enseguida. Así se sabe dónde hizo clic el usuario en la foto.
function lumen_clicktool() {
    try {
        var doc = needDoc();
        if (hasSelection(doc)) doc.selection.deselect();
        try { doc.colorSamplers.removeAll(); } catch (e0) {}
        var t = new ActionDescriptor(), tr = new ActionReference();
        tr.putClass(sTID("colorSamplerTool"));
        t.putReference(cTID("null"), tr);
        executeAction(cTID("slct"), t, DialogModes.NO);
        return ok({ tool: "colorSampler" });
    } catch (e) { return fail(e); }
}
function lumen_clickinfo() {
    try {
        if (!hasDoc()) return ok({ click: false });
        var doc = app.activeDocument, n = doc.colorSamplers.length;
        if (!n) return ok({ click: false });
        var pos = doc.colorSamplers[n - 1].position;
        var x = pos[0].as("px"), y = pos[1].as("px");
        doc.colorSamplers.removeAll();
        return ok({ click: true, x: x, y: y, w: doc.width.as("px"), h: doc.height.as("px") });
    } catch (e) { return ok({ click: false, error: e.message }); }
}
// «Elegir zonas con el mouse»: Selección rápida sobre la foto (se pinta sobre lo que quieres bañar de luz).
function lumen_quicktool() {
    try {
        var doc = needDoc();
        if (hasSelection(doc)) doc.selection.deselect();
        var t = new ActionDescriptor(), tr = new ActionReference();
        tr.putClass(sTID("quickSelectTool"));
        t.putReference(cTID("null"), tr);
        executeAction(cTID("slct"), t, DialogModes.NO);
        selectPhotoLayer(doc);
        return ok({ tool: "quickSelect" });
    } catch (e) { return fail(e); }
}

// ================================================================== máscaras de luminosidad
// range: lights | darks | mids · level: 1..3 (más alto = más restringido)
// target: selection (deja la selección activa) | protect | paint (aplica a la máscara de una luz)
function lumen_lumsel(range, level, target, id) {
    try {
        var doc = needDoc();
        if (target === "selection") { buildLumSelection(doc, range, Number(level)); return ok({ sel: hasSelection(doc) }); }
        return ok(hist("LUMEN · Máscara de luminosidad", function (d, r, l, t, i) {
            buildLumSelection(d, r, l);
            if (!hasSelection(d)) throw new Error("Esa máscara de luminosidad quedó vacía en esta foto.");
            return lumenMaskImpl(d, i, t, "selection");
        }, [doc, range, Number(level), target, id]));
    } catch (e) { return fail(e); }
}
// La luminosidad se lee de la foto sin luces ni ajustes de LUMEN (se ocultan un momento).
function buildLumSelection(doc, range, level) {
    var hidden = [], i;
    for (i = 0; i < doc.layers.length; i++) {
        var L = doc.layers[i];
        if (L.visible && isLumen(L)) { L.visible = false; hidden.push(L); }
    }
    var lum = null, tmp = null;
    try {
        if (hasSelection(doc)) doc.selection.deselect();
        var d = new ActionDescriptor(), r = new ActionReference(), r2 = new ActionReference();
        r.putProperty(cTID("Chnl"), cTID("fsel"));
        d.putReference(cTID("null"), r);
        r2.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID("RGB "));
        d.putReference(cTID("T   "), r2);
        executeAction(cTID("setd"), d, DialogModes.NO);           // Ctrl+clic en RGB = luces 1
        lum = doc.channels.add(); lum.name = "LUMEN lum";
        doc.selection.store(lum);
        if (range === "darks" || range === "mids") {
            doc.selection.selectAll();
            doc.selection.load(lum, SelectionType.DIMINISH);      // sombras 1 = 1 − luces 1
        }
        if (range === "mids") {
            // medios = todo − luces 2 − sombras 2
            var dk = doc.channels.add(); doc.selection.store(dk);
            doc.selection.load(dk, SelectionType.INTERSECT);
            tmp = doc.channels.add(); doc.selection.store(tmp);   // sombras 2
            doc.selection.load(lum); doc.selection.load(lum, SelectionType.INTERSECT);
            var l2 = doc.channels.add(); doc.selection.store(l2); // luces 2
            doc.selection.selectAll();
            doc.selection.load(l2, SelectionType.DIMINISH);
            doc.selection.load(tmp, SelectionType.DIMINISH);
            dk.remove(); l2.remove();
        } else {
            var base = doc.channels.add(); doc.selection.store(base);
            for (var k = 1; k < Math.max(1, Math.min(3, level)); k++) doc.selection.load(base, SelectionType.INTERSECT);
            base.remove();
        }
    } finally {
        if (tmp) try { tmp.remove(); } catch (e1) {}
        if (lum) try { lum.remove(); } catch (e2) {}
        for (i = 0; i < hidden.length; i++) hidden[i].visible = true;
    }
}

// ================================================================== control selectivo de luces y sombras
// recover: relleno negro Multiplicar limitado a las luces (máscara luces 2) → recupera altas luces.
// open:    relleno blanco Trama limitado a las sombras (máscara sombras 2) → abre sombras.
// opacity 0 = apagado. refresh = "true" recalcula la máscara con la foto actual.
function lumen_tone(kind, opacity, refresh) {
    try {
        var doc = needDoc();
        if (!LUMEN_TONES[kind]) throw new Error("Ajuste desconocido: " + kind);
        return ok(hist("LUMEN · " + (kind === "recover" ? "Recuperar luces" : "Abrir sombras"), lumenToneImpl, [doc, kind, Number(opacity), String(refresh) === "true"]));
    } catch (e) { return fail(e); }
}
function lumenToneImpl(doc, kind, opacity, refresh) {
    var L = toneOf(doc, kind);
    if (L && refresh) { L.remove(); L = null; }
    if (!L) {
        if (opacity <= 0) return sceneInfo(doc);
        buildLumSelection(doc, kind === "recover" ? "lights" : "darks", 2);
        selectPhotoLayer(doc);                               // justo encima de la foto, debajo de las luces
        L = makeSolidFill(doc, { hex: kind === "recover" ? "#000000" : "#FFFFFF", blend: kind === "recover" ? "multiply" : "screen", opacity: opacity });
        if (hasSelection(doc)) doc.selection.deselect();
        L.name = LUMEN_TONES[kind];
    }
    L.visible = opacity > 0;
    if (opacity > 0) L.opacity = Math.min(100, opacity);
    return sceneInfo(doc);
}

// ================================================================== hornear: una sola capa con la foto iluminada
// Combina la foto (y lo que está debajo) con todas las luces visibles en UNA capa nueva, clon de la foto,
// justo encima de ella; después borra los grupos de luces y el grupo RELIGHT. Lo que está encima de la foto
// (tus capas de ajuste, Dodge & Burn, controles de TONES) no entra en el clon y se queda como estaba.
function lumen_bake() {
    try {
        var doc = needDoc();
        return ok(hist("LUMEN · Aplicar luz como capa", lumenBakeImpl, [doc]));
    } catch (e) { return fail(e); }
}
function lumenBakeImpl(doc) {
    var lights = allLights(doc), masks = allMasks(doc), rl = findRelight(doc), i;
    if (!lights.length && !masks.length) throw new Error("No hay luces ni máscaras que aplicar.");
    if (hasSelection(doc)) doc.selection.deselect();
    var photo = selectPhotoLayer(doc), photoName = photo.name;
    var photoIndex = -1;
    for (i = 0; i < doc.layers.length; i++) if (layerId(doc.layers[i]) === layerId(photo)) photoIndex = i;
    if (photoIndex < 0) throw new Error("La foto está dentro de un grupo: sácala del grupo para aplicar la luz como capa.");
    // se ocultan un momento las capas de encima de la foto que no son luces
    var hidden = [];
    for (i = 0; i < photoIndex; i++) {
        var L = doc.layers[i];
        if (!L.visible || isLight(L) || isMaskGroup(L) || (rl && layerId(L) === layerId(rl)) || L.name === LUMEN_DETAIL || L.name === LUMEN_DEVELOP) continue;
        L.visible = false; hidden.push(L);
    }
    var baked;
    try {
        selectLayerById(layerId(photo));
        var d = new ActionDescriptor();
        d.putBoolean(cTID("Dplc"), true);                 // Ctrl+Alt+Mayús+E: sellar lo visible en una capa nueva
        executeAction(cTID("MrgV"), d, DialogModes.NO);
        baked = doc.activeLayer;
    } finally {
        for (i = 0; i < hidden.length; i++) hidden[i].visible = true;
    }
    baked.name = photoName.replace(/ · iluminada( \d+)?$/, "") + " · iluminada";
    if (layerId(baked.parent) !== layerId(doc)) baked.move(photo, ElementPlacement.PLACEBEFORE);
    var dvl = findDevelop(doc);
    if (dvl) baked.move(dvl, ElementPlacement.PLACEBEFORE);       // la foto revelada queda debajo, ya incluida
    // fuera las capas de luz
    for (i = 0; i < lights.length; i++) try { lights[i].remove(); } catch (e1) {}
    for (i = 0; i < masks.length; i++) try { masks[i].remove(); } catch (e4) {}
    rl = findRelight(doc);
    if (rl) try { rl.remove(); } catch (e2) {}
    var det = detailOf(doc);
    if (det) try { det.remove(); } catch (e3) {}
    selectLayerById(layerId(baked));
    return { id: layerId(baked), name: baked.name };
}

// ================================================================== nitidez / detalle
// Copia de la foto → píxeles → desaturar → Paso alto(radio) → Superponer, encima de las luces.
// amount 0 = apagada. radius cambia sólo al recalcular (refresh = "true" o radio distinto).
function detailOf(doc) {
    for (var i = 0; i < doc.artLayers.length; i++) if (doc.artLayers[i].name === LUMEN_DETAIL) return doc.artLayers[i];
    return null;
}
function lumen_detail(amount, radius) {
    try {
        var doc = needDoc();
        return ok(hist("LUMEN · Nitidez", lumenDetailImpl, [doc, Number(amount), Number(radius)]));
    } catch (e) { return fail(e); }
}
function lumenDetailImpl(doc, amount, radius) {
    radius = Math.max(0.5, Math.min(60, radius || 3));
    var L = detailOf(doc);
    if (L && getMeta(L) !== String(radius) && amount > 0) { L.remove(); L = null; }
    if (!L) {
        if (amount <= 0) return { amount: 0, radius: radius };
        if (hasSelection(doc)) doc.selection.deselect();
        var photo = selectPhotoLayer(doc);
        L = photo.duplicate();
        L.name = LUMEN_DETAIL;
        try { L.rasterize(RasterizeType.ENTIRELAYER); } catch (e0) {}
        doc.activeLayer = L;
        try { L.desaturate(); } catch (e1) {}
        L.applyHighPass(radius);
        L.blendMode = BlendMode.OVERLAY;
        L.move(doc, ElementPlacement.PLACEATBEGINNING);   // arriba de todo: también sobre las luces
        try { setMeta(L, String(radius)); } catch (e2) {}
    }
    L.visible = amount > 0;
    if (amount > 0) L.opacity = Math.min(100, amount);
    return { amount: amount, radius: radius };
}

// ================================================================== silueta del sujeto (para el Esquema de estudio)
// En una copia de la foto (sin capas de LUMEN): Seleccionar sujeto → blanco dentro, negro fuera → PNG.
function lumen_subjectmap(path, maxSide) {
    var doc = null, dup = null, dlg = app.displayDialogs;
    try {
        doc = needDoc();
        app.displayDialogs = DialogModes.NO;
        dup = doc.duplicate("lumen_sujeto", false);
        for (var i = dup.layers.length - 1; i >= 0; i--) {
            var L = dup.layers[i];
            if (isLumen(L) || (L.typename === "ArtLayer" && L.name === "Luz" && L.kind === LayerKind.SOLIDFILL)) L.remove();
        }
        dup.flatten();
        if (dup.bitsPerChannel !== BitsPerChannelType.EIGHT) dup.bitsPerChannel = BitsPerChannelType.EIGHT;
        if (dup.mode !== DocumentMode.RGB) dup.changeMode(ChangeMode.RGB);
        var w = dup.width.as("px"), h = dup.height.as("px"), k = Math.min(1, Number(maxSide) / Math.max(w, h));
        if (k < 1) dup.resizeImage(UnitValue(Math.round(w * k), "px"), UnitValue(Math.round(h * k), "px"), null, ResampleMethod.BICUBIC);
        try {
            try { autoCutout(false); } catch (e0) { autoCutout(true); }
        } catch (e1) {
            throw new Error("«Seleccionar sujeto» no está disponible en esta versión de Photoshop (requiere CC 2018 19.1 o posterior).");
        }
        if (!hasSelection(dup)) throw new Error("Photoshop no encontró un sujeto en la foto.");
        var sel = dup.channels.add();
        dup.selection.store(sel);
        var black = new SolidColor(), white = new SolidColor();
        black.rgb.red = black.rgb.green = black.rgb.blue = 0;
        white.rgb.red = white.rgb.green = white.rgb.blue = 255;
        dup.selection.selectAll();
        dup.selection.fill(black);
        dup.selection.load(sel);
        dup.selection.fill(white);
        dup.selection.deselect();
        var o = new PNGSaveOptions();
        saveTemp(dup, path, o);
        var res = { w: dup.width.as("px"), h: dup.height.as("px") };
        dup.close(SaveOptions.DONOTSAVECHANGES); dup = null;
        app.activeDocument = doc;
        return ok(res);
    } catch (e) {
        if (dup) try { dup.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {}
        if (doc) try { app.activeDocument = doc; } catch (e3) {}
        return fail(e);
    } finally { app.displayDialogs = dlg; }
}


// ================================================================== máscaras con ajustes locales (estilo Lightroom)
// Grupo «LUMEN · MÁSCARA · NOMBRE» justo encima de la foto, con máscara de capa (PNG del editor) y dentro,
// de abajo arriba: Curvas (exposición + tono + temperatura/matiz, tabla por canal), Intensidad,
// Claridad y Textura (copia de la foto en Paso alto, Superponer; invertida = suavizar).
// cfg: { name, mask: PNG gris, visible, curves: {r,g,b} | null, vibrance, saturation, texture, clarity, rTexture, rClarity, params }
function lumen_mask_apply(cfgJSON, replaceId) {
    try {
        var doc = needDoc(), cfg = lumenParse(cfgJSON);
        return ok(hist("LUMEN · Máscara " + cfg.name, lumenMaskApplyImpl, [doc, cfg, replaceId]));
    } catch (e) { return fail(e); }
}
function makeAdjLayer(typeID, name) {
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putClass(cTID("AdjL"));
    d.putReference(cTID("null"), r);
    var u = new ActionDescriptor(), t = new ActionDescriptor();
    u.putString(cTID("Nm  "), name);
    u.putObject(cTID("Type"), typeID, t);
    d.putObject(cTID("Usng"), cTID("AdjL"), u);
    executeAction(cTID("Mk  "), d, DialogModes.NO);
    return app.activeDocument.activeLayer;
}
function setAdj(typeID, t) {
    var d = new ActionDescriptor(), r = new ActionReference();
    r.putEnumerated(cTID("AdjL"), cTID("Ordn"), cTID("Trgt"));
    d.putReference(cTID("null"), r);
    d.putObject(cTID("T   "), typeID, t);
    executeAction(cTID("setd"), d, DialogModes.NO);
}
// Curvas por canal. Primero con la tabla exacta de 256 valores («Mpng»); si esta versión no la acepta,
// con 16 puntos tomados de la misma tabla.
function setCurvesMaps(maps) {
    var chans = [["Rd  ", "r"], ["Grn ", "g"], ["Bl  ", "b"]];
    function build(usePoints) {
        var t = new ActionDescriptor(), list = new ActionList();
        t.putEnumerated(sTID("presetKind"), sTID("presetKindType"), sTID("presetKindCustom"));
        for (var c = 0; c < chans.length; c++) {
            var a = new ActionDescriptor(), cr = new ActionReference(), arr = maps[chans[c][1]], i;
            cr.putEnumerated(cTID("Chnl"), cTID("Chnl"), cTID(chans[c][0]));
            a.putReference(cTID("Chnl"), cr);
            if (!usePoints) {
                var ml = new ActionList();
                for (i = 0; i < 256; i++) ml.putInteger(arr[i]);
                a.putList(cTID("Mpng"), ml);
            } else {
                var pl = new ActionList();
                for (i = 0; i < 16; i++) {
                    var x = Math.round(i * 255 / 15), p = new ActionDescriptor();
                    p.putDouble(cTID("Hrzn"), x); p.putDouble(cTID("Vrtc"), arr[x]);
                    pl.putObject(cTID("Pnt "), p);
                }
                a.putList(cTID("Crv "), pl);
            }
            list.putObject(cTID("CrvA"), a);
        }
        t.putList(cTID("Adjs"), list);
        return t;
    }
    try { setAdj(cTID("Crvs"), build(false)); return "tabla"; }
    catch (e) { setAdj(cTID("Crvs"), build(true)); return "puntos"; }
}
function highPassLayer(doc, photo, above, radius, amount, name) {
    var L = photo.duplicate(above, ElementPlacement.PLACEBEFORE);
    L.name = name;
    try { if (L.isBackgroundLayer) L.isBackgroundLayer = false; } catch (e0) {}
    try { L.rasterize(RasterizeType.ENTIRELAYER); } catch (e1) {}
    doc.activeLayer = L;
    L.visible = true;
    try { L.desaturate(); } catch (e2) {}
    L.applyHighPass(radius);
    if (amount < 0) L.invert();                         // paso alto invertido = suaviza (piel)
    L.blendMode = BlendMode.OVERLAY;
    L.opacity = Math.min(100, Math.abs(amount));
    L.fillOpacity = 100;
    return L;
}
function lumenMaskApplyImpl(doc, cfg, replaceId) {
    if (hasSelection(doc)) doc.selection.deselect();
    var old = null, warn = [];
    if (replaceId) {
        old = selectLayerById(replaceId);
        if (!isMaskGroup(old)) throw new Error("La capa a reemplazar no es una máscara de LUMEN.");
    }
    var photo = selectPhotoLayer(doc), anchor = photo, made = [];
    function last() { return made.length ? made[made.length - 1] : anchor; }
    // 0) Reducción de ruido: copia de la foto desenfocada en modo Luminosidad, debajo de todo
    if (cfg.noise) {
        var nz = photo.duplicate(anchor, ElementPlacement.PLACEBEFORE);
        nz.name = "Reducción de ruido";
        try { if (nz.isBackgroundLayer) nz.isBackgroundLayer = false; } catch (en0) {}
        try { nz.rasterize(RasterizeType.ENTIRELAYER); } catch (en1) {}
        nz.visible = true;
        nz.applyGaussianBlur(cfg.rNoise);
        nz.blendMode = BlendMode.LUMINOSITY;
        nz.opacity = Math.min(100, cfg.noise * 0.85);
        made.push(nz);
    }
    // 1) Curvas
    if (cfg.curves) {
        selectLayerById(layerId(last()));
        var cv = makeAdjLayer(cTID("Crvs"), "Luz y color");
        var how = setCurvesMaps(cfg.curves);
        if (how === "puntos") warn.push("Curvas con 16 puntos (aproximadas)");
        made.push(cv);
    }
    // 2) Intensidad / saturación
    if (cfg.vibrance || cfg.saturation) {
        selectLayerById(layerId(last()));
        try {
            var vb = makeAdjLayer(sTID("vibrance"), "Intensidad");
            var vt = new ActionDescriptor();
            vt.putInteger(sTID("vibrance"), Math.round(cfg.vibrance || 0));
            vt.putInteger(cTID("Strt"), Math.round(cfg.saturation || 0));
            setAdj(sTID("vibrance"), vt);
            made.push(vb);
        } catch (ev) { warn.push("No se pudo crear la capa Intensidad: " + ev.message); }
    }
    // 3) Claridad y 4) Textura
    if (cfg.clarity) made.push(highPassLayer(doc, photo, last(), cfg.rClarity, cfg.clarity, "Claridad"));
    if (cfg.texture) made.push(highPassLayer(doc, photo, last(), cfg.rTexture, cfg.texture, "Textura"));
    if (cfg.sharpness) made.push(highPassLayer(doc, photo, last(), cfg.rSharp, cfg.sharpness, "Nitidez"));
    if (!made.length) {                                   // sin ajustes todavía: Curvas neutras (la máscara queda guardada)
        selectLayerById(layerId(last()));
        made.push(makeAdjLayer(cTID("Crvs"), "Luz y color"));
    }
    // agrupar lo creado (son capas consecutivas)
    selectLayerById(layerId(made[0]));
    for (var i = 1; i < made.length; i++) addToSelectionAbove();
    var g = groupActive(LUMEN_MASKP + cfg.name);
    if (!hasUserMask()) addRevealMask();
    targetComposite();
    var method = applyMapToMask(doc, g, cfg.mask);
    g.visible = cfg.visible !== false;
    try { setMeta(g, cfg.params); } catch (em) { warn.push("No se pudieron guardar los parámetros (XMP)"); }
    if (old) { try { g.move(old, ElementPlacement.PLACEBEFORE); } catch (emv) {} old.remove(); }
    selectLayerById(layerId(g));
    return { id: layerId(g), method: method, warning: warn.join(" · ") };
}
function lumen_mask_delete(id) {
    try {
        needDoc();
        hist("LUMEN · Borrar máscara", function (i) { var g = selectLayerById(i); if (!isMaskGroup(g)) throw new Error("No es una máscara de LUMEN."); g.remove(); return {}; }, [id]);
        return ok({});
    } catch (e) { return fail(e); }
}
function lumen_mask_visible(id, on) {
    try { needDoc(); var g = selectLayerById(id); if (!isMaskGroup(g)) throw new Error("No es una máscara de LUMEN."); g.visible = on === "true"; return ok({ id: layerId(g) }); }
    catch (e) { return fail(e); }
}


// ================================================================== revelado (estilo Lightroom)
// El editor calcula la foto revelada a resolución completa y la deja como UNA capa de píxeles
// «LUMEN · REVELADO» justo encima de la foto (o en un documento nuevo). Los ajustes viajan en su XMP:
// al reabrir el editor vuelven las máscaras y se puede volver a exportar sobre la misma capa.
function findDevelop(doc) {
    for (var i = 0; i < doc.artLayers.length; i++) if (doc.artLayers[i].name === LUMEN_DEVELOP) return doc.artLayers[i];
    return null;
}
// La foto tal cual, sin capas de LUMEN, a resolución completa: PNG de 8 bits RGB, sin convertir el perfil.
function lumen_develop_source(path) {
    var doc = null, dup = null, dlg = app.displayDialogs, ru = app.preferences.rulerUnits;
    try {
        doc = needDoc();
        app.displayDialogs = DialogModes.NO;
        app.preferences.rulerUnits = Units.PIXELS;              // con reglas en cm/pulgadas las medidas en px salen mal
        dup = doc.duplicate("lumen_revelado", false);
        for (var i = dup.layers.length - 1; i >= 0; i--) {
            var L = dup.layers[i];
            if (isLumen(L) || (L.typename === "ArtLayer" && L.name === "Luz" && L.kind === LayerKind.SOLIDFILL)) L.remove();
        }
        dup.flatten();
        var bits = String(doc.bitsPerChannel);
        if (dup.bitsPerChannel !== BitsPerChannelType.EIGHT) dup.bitsPerChannel = BitsPerChannelType.EIGHT;
        if (dup.mode !== DocumentMode.RGB) dup.changeMode(ChangeMode.RGB);
        var o = new PNGSaveOptions();
        try { o.compression = 1; } catch (e0) {}
        saveTemp(dup, path, o);
        var res = { w: dup.width.as("px"), h: dup.height.as("px"), bits: bits };
        dup.close(SaveOptions.DONOTSAVECHANGES); dup = null;
        app.activeDocument = doc;
        return ok(res);
    } catch (e) {
        if (dup) try { dup.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {}
        if (doc) try { app.activeDocument = doc; } catch (e3) {}
        return fail(e);
    } finally { app.displayDialogs = dlg; app.preferences.rulerUnits = ru; }
}
// cfg: { mode: "devlayer" | "devdoc", params: JSON de los ajustes, replaceId }
function lumen_develop_place(pngPath, cfgJSON) {
    var dlg = app.displayDialogs, ru = app.preferences.rulerUnits;
    try {
        var doc = needDoc(), cfg = lumenParse(cfgJSON);
        app.preferences.rulerUnits = Units.PIXELS;              // con reglas en cm/pulgadas las medidas en px salen mal
        if (!new File(pngPath).exists) throw new Error("No se encontró la foto revelada: " + pngPath);
        var target = doc, rid = cfg.replaceId || "";
        if (cfg.mode === "devdoc") {
            app.displayDialogs = DialogModes.NO;
            var base = doc.name.replace(/\.[^.]+$/, "");
            target = doc.duplicate(base + " revelado", false);     // documento aparte: la foto original no se toca
            app.activeDocument = target;
            var old = findDevelop(target);
            rid = old ? layerId(old) : "";
        }
        var r = placeDevelop(target, pngPath, cfg, rid);
        if (cfg.mode === "devdoc") r.doc = target.name;
        try { new File(pngPath).remove(); } catch (e3) {}
        return ok(r);
    } catch (e) { return fail(e); }
    finally { app.displayDialogs = dlg; app.preferences.rulerUnits = ru; }
}
// 1º copiar y pegar (un solo paso de historial). Si Photoshop no lo deja (portapapeles ocupado, memoria…),
// 2º copiar la capa directamente de un documento a otro, sin portapapeles.
function placeDevelop(doc, pngPath, cfg, rid) {
    var e1 = null;
    try {
        copyDevelop(doc, pngPath);
        return hist("LUMEN · Revelado", developPlaceImpl, [doc, cfg, rid, null]);
    } catch (e) { e1 = e; }
    try { app.activeDocument = doc; } catch (e0) {}
    var lid;
    try { lid = duplicateDevelop(doc, pngPath); }
    catch (e2) { throw new Error("No se pudo poner la foto revelada en Photoshop: " + (e1 && e1.message ? e1.message : e1) + " / " + (e2 && e2.message ? e2.message : e2)); }
    return hist("LUMEN · Revelado", developPlaceImpl, [doc, cfg, rid, lid]);
}
function checkSize(tmp, doc) {
    if (Math.round(tmp.width.as("px")) !== Math.round(doc.width.as("px")) || Math.round(tmp.height.as("px")) !== Math.round(doc.height.as("px")))
        throw new Error("La foto revelada (" + Math.round(tmp.width.as("px")) + "×" + Math.round(tmp.height.as("px")) + ") no mide lo mismo que el documento (" +
            Math.round(doc.width.as("px")) + "×" + Math.round(doc.height.as("px")) + "). Pulsa ↻ en el editor y vuelve a exportar.");
}
// Abre el PNG revelado, le ASIGNA el perfil de la foto (no lo convierte: los números son los de la foto)
// y lo copia al portapapeles. Se hace fuera del paso de historial porque abre otro documento.
function copyDevelop(doc, pngPath) {
    var f = new File(pngPath), tmp = openQuiet(f);
    try {
        checkSize(tmp, doc);
        try { if (doc.colorProfileType !== ColorProfileType.NONE) tmp.colorProfileName = doc.colorProfileName; } catch (e1) {}
        tmp.selection.selectAll();
        tmp.selection.copy();
    } finally { tmp.close(SaveOptions.DONOTSAVECHANGES); app.activeDocument = doc; }
}
// Sin portapapeles: duplica la capa del PNG dentro del documento. Devuelve el id de la capa nueva.
function duplicateDevelop(doc, pngPath) {
    var tmp = openQuiet(new File(pngPath)), id;
    try {
        checkSize(tmp, doc);
        try { if (doc.colorProfileType !== ColorProfileType.NONE) tmp.colorProfileName = doc.colorProfileName; } catch (e1) {}
        app.activeDocument = tmp;
        var L = tmp.artLayers[0].duplicate(doc, ElementPlacement.PLACEATBEGINNING);
        app.activeDocument = doc;
        id = layerId(L);
    } finally { try { tmp.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} app.activeDocument = doc; }
    return id;
}
function developPlaceImpl(doc, cfg, replaceId, placedId) {
    if (hasSelection(doc)) doc.selection.deselect();
    var old = null, L;
    if (replaceId) { try { old = selectLayerById(Number(replaceId)); } catch (e0) { old = null; } }
    if (!old) old = findDevelop(doc);
    var photo = selectPhotoLayer(doc);
    if (placedId) L = selectLayerById(placedId);           // ya copiada sin portapapeles
    else L = doc.paste();                                   // mismo tamaño que el lienzo: queda alineada
    var b = L.bounds;
    if (b[0].as("px") !== 0 || b[1].as("px") !== 0) L.translate(UnitValue(-b[0].as("px"), "px"), UnitValue(-b[1].as("px"), "px"));
    if (L !== photo) try { L.move(photo, ElementPlacement.PLACEBEFORE); } catch (e1) {}
    L.name = LUMEN_DEVELOP;
    var metaOk = true;
    try { setMeta(L, cfg.params); } catch (e4) { metaOk = false; }   // sin los ajustes guardados la foto igual queda
    if (old) try { old.remove(); } catch (e2) {}
    selectLayerById(layerId(L));
    return { id: layerId(L), name: L.name, meta: metaOk, via: placedId ? "duplicar" : "pegar" };
}
// Recortar o girar el documento (un paso de historial) y guardar los parámetros de máscaras ya reubicados.
function lumen_geom(cfgJSON) {
    try {
        var doc = needDoc(), c = lumenParse(cfgJSON);
        var r = hist(c.op === "crop" ? "LUMEN · Recortar" : "LUMEN · Girar", geomImpl, [c]);
        return ok(r);
    } catch (e) { return fail(e); }
}
function geomImpl(c) {
    var doc = app.activeDocument, ru = app.preferences.rulerUnits;
    app.preferences.rulerUnits = Units.PIXELS;
    try {
        if (c.op === "rotate") doc.rotateCanvas(c.dir === "cw" ? 90 : -90);
        else doc.crop([UnitValue(c.l, "px"), UnitValue(c.t, "px"), UnitValue(c.r, "px"), UnitValue(c.b, "px")]);
        for (var i = 0; i < (c.metas || []).length; i++) {
            try { setMeta(selectLayerById(Number(c.metas[i].id)), c.metas[i].params); } catch (e) { /* capa ya no existe */ }
        }
        return { w: Math.round(doc.width.as("px")), h: Math.round(doc.height.as("px")) };
    } finally { app.preferences.rulerUnits = ru; }
}
function lumen_develop_delete(id) {
    try {
        needDoc();
        return ok(hist("LUMEN · Quitar revelado", function (i) { selectLayerById(i).remove(); return {}; }, [Number(id)]));
    } catch (e) { return fail(e); }
}

// ------------------------------------------------------------------ medidas siempre en píxeles
// Photoshop en español trae las reglas en centímetros: con fotos a 300 ppp, «ancho en px» sale mal y la foto
// revelada «no mide lo mismo». Cada llamada de LUMEN trabaja en píxeles y deja las reglas del usuario como estaban.
var LUMEN_ENTRY = ["lumen_bake","lumen_brush","lumen_clickinfo","lumen_clicktool","lumen_create","lumen_delete","lumen_deselect","lumen_detail","lumen_develop_delete","lumen_develop_place","lumen_develop_source","lumen_doc","lumen_duplicate","lumen_geom","lumen_list","lumen_lumsel","lumen_mask","lumen_mask_apply","lumen_mask_delete","lumen_mask_visible","lumen_move","lumen_ping","lumen_preview","lumen_quicktool","lumen_relight","lumen_reshape","lumen_rim","lumen_select","lumen_selinfo","lumen_subjectmap","lumen_tone","lumen_tool","lumen_update","lumen_visible"];
(function () {
    for (var i = 0; i < LUMEN_ENTRY.length; i++) (function (n) {
        var f = $.global[n];
        if (typeof f !== "function" || f.lumenPx) return;
        var w = function () {
            var ru = null;
            try { ru = app.preferences.rulerUnits; if (ru !== Units.PIXELS) app.preferences.rulerUnits = Units.PIXELS; } catch (e0) { ru = null; }
            try { return f.apply(this, arguments); }
            finally { try { if (ru !== null && app.preferences.rulerUnits !== ru) app.preferences.rulerUnits = ru; } catch (e1) {} }
        };
        w.lumenPx = true;
        $.global[n] = w;
    })(LUMEN_ENTRY[i]);
})();
