import json
import sqlite3
from datetime import datetime, timedelta, timezone

from radar.analisis.actores import Actor, CatalogoActores
from radar.analisis.dashboard import _json_seguro, datos, generar
from radar.analisis.pipeline import analizar
from radar.analisis.postura import ClasificadorLexico
from radar.analisis.psicologia import analizar_texto
from radar.analisis.tendencias import cusum_poisson, detectar, intervalo_sugerido
from radar.almacen import Almacen
from radar.modelo import Publicacion


# ---------- psicología ----------
def test_detecta_deshumanizacion_y_burla():
    p = analizar_texto("😂😂 PLAGA DE RATAS 😂😂")
    assert {"deshumanizacion", "burla"} <= set(p.tecnicas)


def test_culto_al_lider_y_afecto():
    p = analizar_texto("Nuestra presidenta. Gracias por todo")
    assert "culto_lider" in p.tecnicas and "afecto" in p.emociones


def test_miedo_catastrofico():
    p = analizar_texto("Esto ya es una dictadura comunista como Venezuela, tengo miedo")
    assert "miedo_catastrofe" in p.tecnicas and "miedo" in p.emociones


def test_titular_en_mayusculas_no_es_ira():
    assert analizar_texto("CLAUDIA SHEINBAUM ANUNCIA INVERSIÓN DE 500 MILLONES DE PESOS").emociones == []


def test_grito_con_insulto_si_es_ira():
    p = analizar_texto("QUE SE VAYAN TODOS ESOS CORRUPTOS YA BASTA!!!")
    assert "ira" in p.emociones and "ataque_personal" in p.tecnicas and p.intensidad > 0.5


def test_tema_no_es_ataque():
    assert analizar_texto("La corrupción es un problema grave").tecnicas == []
    assert analizar_texto("Más de 17 millones de personas salieron de la pobreza").tecnicas == []


def test_proyeccion_y_llamado():
    assert "proyeccion" in analizar_texto("¿Y Calderón qué? también robaron").tecnicas
    assert "llamado_accion" in analizar_texto("Salgamos a votar el domingo").tecnicas


# ---------- tendencias ----------
def test_cusum_detecta_aceleracion_sostenida():
    alarmas = cusum_poisson([5, 4, 6, 5, 5, 7, 8, 9, 12, 15])
    assert alarmas and alarmas[0][0] >= 6


def test_cusum_estable_no_alarma():
    assert cusum_poisson([5, 4, 6, 5, 5, 6, 4, 5, 5, 6]) == []


def test_cusum_normalizado_ignora_subida_de_volumen():
    # La serie triplica, pero el total también: su peso no cambió.
    serie = [2, 2, 2, 2, 6, 6, 6, 6]
    total = [20, 20, 20, 20, 60, 60, 60, 60]
    assert cusum_poisson(serie) != []
    assert cusum_poisson(serie, totales=total) == []


def test_detectar_e_intervalo():
    t0 = datetime(2026, 12, 1, tzinfo=timezone.utc)
    base = [t0 + timedelta(days=d, hours=h) for d in range(8) for h in range(3)]
    pico = [t0 + timedelta(days=7, hours=h) for h in range(15)]
    alertas = detectar({"x": base + pico}, "dia")
    assert alertas and alertas[0].serie == "x" and alertas[0].momento.day == 8
    assert intervalo_sugerido(base) == "dia" and intervalo_sugerido(base[:5]) == "hora"


# ---------- dashboard ----------
def _base(tmp_path):
    alm = Almacen(str(tmp_path / "r.db"))
    t0 = datetime(2026, 12, 5, 12, tzinfo=timezone.utc)
    pubs = [Publicacion("bluesky", f"p{i}", texto, t0 + timedelta(hours=i), f"a{i}", metricas={"likes": i})
            for i, texto in enumerate([
                "Sheinbaum es la mejor presidenta de México, gracias desde Jalisco",
                "Fuera Sheinbaum, esto es una dictadura como Venezuela, Morena destruye México",
                "Los prianistas son unas ratas corruptas, en Oaxaca lo sabemos",
                "</script><script>alert(1)</script> Sheinbaum en CDMX"])]
    cid = alm.iniciar_corrida("bluesky", "x")
    alm.guardar(pubs, cid)
    cat = CatalogoActores([Actor("sheinbaum", "Claudia Sheinbaum", ["sheinbaum"], [], "4T"),
                           Actor("oposicion", "Oposición", ["prianistas"], ["PRI"], "oposicion")])
    analizar(alm.con, cat, ClasificadorLexico(cat), narrativas=False, aviso=lambda *_: None)
    return alm, cat


def test_pipeline_guarda_psicologia(tmp_path):
    alm, _ = _base(tmp_path)
    filas = dict(alm.con.execute("SELECT id_externo, tecnicas FROM psicologia").fetchall())
    assert "deshumanizacion" in json.loads(filas["p2"])
    assert "miedo_catastrofe" in json.loads(filas["p1"])


def test_datos_del_dashboard(tmp_path):
    alm, cat = _base(tmp_path)
    d = datos(alm.con, cat)
    assert len(d["registros"]) == 4
    r = {x["x"][:10]: x for x in d["registros"]}
    assert r["Sheinbaum "]["po"].get("sheinbaum") == "f"
    assert all(isinstance(x["au"], int) for x in d["registros"])  # autores como índices, no hashes


def test_html_autocontenido_y_escapado(tmp_path):
    alm, cat = _base(tmp_path)
    html = generar(alm.con, cat, consulta="reforma</script>")
    assert "/*__DATOS__*/null" not in html and "__CONSULTA__" not in html
    assert html.count("</script>") == 1  # solo el cierre real: el texto del usuario va escapado
    assert "http://" not in html.replace("http://www.w3.org/2000/svg", "")  # nada externo
    assert "<\\/script>" in _json_seguro("</script>")
