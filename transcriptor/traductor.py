"""Traduce al español en esta computadora con NLLB-200. Solo usa internet para bajar el modelo."""

import re

import texto

REPO = "JustFrederik/nllb-200-distilled-600M-ct2-int8"
REVISION = "302d78f00e6fdb50a1064059df7c392b735e9d05"

# Código de Whisper/YouTube -> código de NLLB
CODIGOS = {
    "af": "afr_Latn", "ar": "arb_Arab", "bg": "bul_Cyrl", "bn": "ben_Beng", "ca": "cat_Latn",
    "cs": "ces_Latn", "da": "dan_Latn", "de": "deu_Latn", "el": "ell_Grek", "en": "eng_Latn",
    "et": "est_Latn", "eu": "eus_Latn", "fa": "pes_Arab", "fi": "fin_Latn", "fil": "tgl_Latn",
    "fr": "fra_Latn", "gl": "glg_Latn", "he": "heb_Hebr", "hi": "hin_Deva", "hr": "hrv_Latn",
    "ht": "hat_Latn", "hu": "hun_Latn", "id": "ind_Latn", "is": "isl_Latn", "it": "ita_Latn",
    "iw": "heb_Hebr", "ja": "jpn_Jpan", "ko": "kor_Hang", "lt": "lit_Latn", "lv": "lvs_Latn",
    "ms": "zsm_Latn", "nl": "nld_Latn", "no": "nob_Latn", "pl": "pol_Latn", "pt": "por_Latn",
    "ro": "ron_Latn", "ru": "rus_Cyrl", "sk": "slk_Latn", "sl": "slv_Latn", "sq": "als_Latn",
    "sr": "srp_Cyrl", "sv": "swe_Latn", "sw": "swh_Latn", "ta": "tam_Taml", "te": "tel_Telu",
    "th": "tha_Thai", "tl": "tgl_Latn", "tr": "tur_Latn", "uk": "ukr_Cyrl", "ur": "urd_Arab",
    "vi": "vie_Latn", "zh": "zho_Hans",
}
LOTE = 8

_cargado = None


class SinTraduccion(Exception):
    """Mensaje para mostrarse tal cual; la transcripción original se conserva."""


def _cargar():
    global _cargado
    if _cargado is None:
        import ctranslate2
        from huggingface_hub import snapshot_download
        from tokenizers import Tokenizer

        archivos = ["config.json", "model.bin", "shared_vocabulary.txt", "tokenizer.json"]
        try:
            ruta = snapshot_download(REPO, revision=REVISION, allow_patterns=archivos)
            _cargado = (
                ctranslate2.Translator(ruta, device="cpu", compute_type="int8"),
                Tokenizer.from_file(f"{ruta}/tokenizer.json"),
            )
        except Exception as e:
            raise SinTraduccion(
                "No pude cargar el traductor. La primera vez necesita internet y 700 MB libres."
            ) from e
    return _cargado


def _traducir_frases(frases, codigo):
    modelo, tok = _cargar()
    entradas = [
        [codigo, *tok.encode(f, add_special_tokens=False).tokens[:400], "</s>"] for f in frases
    ]
    resultados = modelo.translate_batch(
        entradas, target_prefix=[["spa_Latn"]] * len(frases), beam_size=4, max_decoding_length=400
    )
    return [
        tok.decode([tok.token_to_id(x) for x in r.hypotheses[0][1:]], skip_special_tokens=True).strip()
        for r in resultados
    ]


def traducir(segmentos, idioma, avisar, revisar, traducir_frases=None):
    """Devuelve los segmentos en español, con los mismos tiempos."""
    codigo = CODIGOS.get((idioma or "").split("-")[0])
    if not codigo:
        raise SinTraduccion("Todavía no sé traducir ese idioma. Te dejo el texto original.")
    if traducir_frases is None:
        avisar("Preparando el traductor (la primera vez se descarga)", None)
        _cargar()
        traducir_frases = _traducir_frases

    grupos = texto.oraciones(segmentos)
    frases = [(i, f) for i, g in enumerate(grupos) for f in texto.partir(" ".join(s["texto"] for s in g))]
    listas = [[] for _ in grupos]
    for desde in range(0, len(frases), LOTE):
        revisar()
        avisar("Traduciendo al español", desde / len(frases))
        lote = frases[desde:desde + LOTE]
        for (i, _), t in zip(lote, traducir_frases([f for _, f in lote], codigo)):
            listas[i].append(t)
    salida = []
    for grupo, partes in zip(grupos, listas):
        salida += texto.repartir(" ".join(p for p in partes if p), grupo)
    if not salida:
        raise SinTraduccion("No se pudo traducir. Te dejo el texto original.")
    return salida
