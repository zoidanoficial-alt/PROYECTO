from datetime import datetime, timezone

import pytest

from radar.almacen import Almacen
from radar.colectores.base import Colector, ErrorColector
from radar.modelo import Anonimizador, Publicacion
from radar.orquestador import Config, recolectar_todo


class ColectorFalso(Colector):
    def __init__(self, plataforma, falla_en=None):
        super().__init__(Anonimizador("s"))
        self.plataforma, self.falla_en, self.consultas = plataforma, falla_en, []

    def recolectar(self, consulta, desde, limite=1000):
        self.consultas.append(consulta)
        for i in range(2):
            yield Publicacion(plataforma=self.plataforma, id_externo=f"{consulta}-{i}", texto="t",
                              fecha=datetime.now(timezone.utc), autor_hash="h")
        if consulta == self.falla_en:
            raise ErrorColector("cuota agotada")


def test_config_carga_y_valida(tmp_path):
    ruta = tmp_path / "temas.yaml"
    ruta.write_text("temas: [INE, '']\ndias: 1\n", encoding="utf-8")
    c = Config.cargar(ruta)
    assert c.temas == ["INE"] and c.dias == 1 and c.plataformas == ["youtube", "bluesky", "threads"]
    ruta.write_text("temas: [INE]\nplataformas: [x]\n", encoding="utf-8")
    with pytest.raises(ValueError, match="no soportadas"):
        Config.cargar(ruta)
    ruta.write_text("dias: 1\n", encoding="utf-8")
    with pytest.raises(ValueError, match="al menos"):
        Config.cargar(ruta)


def test_recolectar_todo_omite_no_configuradas_y_aisla_errores(tmp_path):
    instancias = {}

    def fabrica(plataforma, anon, **kw):
        if plataforma == "threads":
            raise ErrorColector("falta THREADS_ACCESS_TOKEN")
        col = ColectorFalso(plataforma, falla_en="INE" if plataforma == "youtube" else None)
        instancias.setdefault(plataforma, []).append(col)
        return col

    avisos = []
    config = Config(temas=["INE", "reforma"], paginas_facebook=["123"])
    res = recolectar_todo(config, Almacen(str(tmp_path / "r.db")), Anonimizador("s"), fabrica, avisos.append)

    assert [(r.plataforma, r.consulta) for r in res] == [
        ("youtube", "INE"), ("youtube", "reforma"), ("bluesky", "INE"), ("bluesky", "reforma"),
        ("facebook", "123")]
    # un solo colector por plataforma (la cuota se comparte entre temas)
    assert len(instancias["youtube"]) == 1 and instancias["youtube"][0].consultas == ["INE", "reforma"]
    # el error de youtube/INE no frena lo demás y lo ya recibido se guarda
    yt_ine = res[0]
    assert yt_ine.error == "cuota agotada" and yt_ine.nuevas == 2
    assert all(r.error is None for r in res[1:])
    assert any("threads" in a and "se omite" in a for a in avisos)
