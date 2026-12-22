"""Genera el PDF de una transcripción."""

import html
import io

import texto

# Sin line-height: en PyMuPDF rompe el paginado y se pierde el texto tras la página 2.
CSS = """
body { font-family: sans-serif; font-size: 11pt; color: #161616; }
h1 { font-size: 20pt; margin: 0 0 6pt 0; }
.datos { font-size: 9pt; color: #5d5d58; margin: 0 0 14pt 0; }
p { margin: 0 0 9pt 0; }
.t { font-size: 9pt; color: #5d5d58; }
"""


def crear(titulo, datos, segmentos, tiempos):
    import pymupdf

    e = html.escape
    cuerpo = "".join(
        "<p>" + (f'<span class="t">{texto.reloj(p["inicio"])}</span>&nbsp; ' if tiempos else "")
        + e(p["texto"]) + "</p>"
        for p in texto.parrafos(segmentos)
    )
    lineas = "<br/>".join(e(d) for d in datos if d)
    historia = pymupdf.Story(f'<h1>{e(titulo)}</h1><p class="datos">{lineas}</p>{cuerpo}', user_css=CSS)
    hoja = pymupdf.paper_rect("letter")
    salida = io.BytesIO()
    escritor = pymupdf.DocumentWriter(salida)
    sigue = True
    while sigue:
        pagina = escritor.begin_page(hoja)
        sigue, _ = historia.place(hoja + (60, 60, -60, -60))
        historia.draw(pagina)
        escritor.end_page()
    escritor.close()
    doc = pymupdf.open(stream=salida.getvalue(), filetype="pdf")
    doc.set_metadata({"title": titulo})
    return doc.tobytes(garbage=3, deflate=True)
