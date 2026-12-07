"""Señales psicológicas en el lenguaje: emociones y técnicas retóricas.

Fuentes y adaptación
--------------------
Los conceptos vienen de dos libros de divulgación que aportó el usuario
("Psicología: 4 manuales en 1" y "Cómo analizar a las personas"), cruzados con
investigación revisada por pares sobre redes sociales:

  * Emociones: las del capítulo "Las emociones" (miedo, ira, amor, alegría,
    sorpresa, disgusto, tristeza, culpa). "Interés" se omite: no tiene
    marcadores verbales fiables en un comentario.
  * Técnicas: el capítulo de técnicas de manipulación (intimidación, castigo,
    refuerzo positivo, manipulación de hechos, proyección) y el de guerra
    psicológica/propaganda, más los mecanismos documentados para redes:
    - Brady et al. (2017, PNAS): cada palabra moral-emocional aumenta ~20 %
      la difusión de un mensaje político.
    - Rathje et al. (2021, PNAS): hablar del grupo rival es el predictor más
      fuerte de interacción (más que la emoción negativa en sí).
  * El lenguaje corporal y las microexpresiones del segundo libro no aplican:
    no existen en texto.

Alcance ético: todo se mide y se reporta AGREGADO (por grupo, actor,
narrativa y tiempo). No se construyen perfiles psicológicos de personas.
Es un detector por léxico: mide presencia de marcadores, no estados mentales,
y no entiende ironía. Sus porcentajes son comparables entre periodos y grupos;
como valores absolutos son aproximados.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from buscador.texto import tokenizar

# "_" une palabras de una expresión. \w* permite variantes (enojad[oa], enojados...).
EMOCIONES = {
    "ira": """enoj\\w* coraje rabia indign\\w* hart[ao]s? furi\\w* encabron\\w* emputad\\w* odio odi[ao]\\w*
        ya_basta poca_madre maldit\\w* chingad\\w* callate callense que_se_vayan""",
    "miedo": """miedo\\w* temor\\w* peligr\\w* amenaz\\w* insegur\\w* violencia asesin\\w* matan\\w* desaparec\\w*
        terror\\w* aterr\\w* preocup\\w* alarm\\w* panico crisis colaps\\w* que_va_a_pasar nos_van_a""",
    "asco": """asco\\w* guacala repugnan\\w* nausea\\w* vomit\\w* asquero\\w* porquer\\w* podrid\\w* cochin\\w*
        basura""",
    "tristeza": """triste\\w* lastima dolor\\w* llorando_de_tristeza deprim\\w* desilusion\\w* decepcion\\w* decepcionad\\w*
        sufr\\w* que_mal""",
    "alegria": """feliz\\w* felicidad alegr\\w* content[oa]s? que_bueno genial celebr\\w* fiesta por_fin
        que_gusto excelente""",
    "afecto": """amo la_amo lo_amo amor la_queremos lo_queremos te_queremos los_queremos orgull\\w* admir\\w*
        bendic\\w* bendiga gracias agradec\\w* carino""",
    "sorpresa": """increible\\w* no_puedo_creer wow sorprend\\w* sorpresa asombr\\w* en_serio impactante""",
    # "culpa" a secas casi siempre es culpar a otro (eso es una técnica, no la emoción)
    "culpa": """verguenza vergonzos\\w* me_siento_culpable perdonen arrepent\\w* nos_da_pena me_da_pena que_pena""",
}

TECNICAS = {
    # Castigo social / ataque a la persona en lugar de al argumento
    "ataque_personal": """pendej\\w* idiota\\w* imbecil\\w* estupid\\w* burr[ao]s? ignorante\\w* payas\\w* loc[ao]
        ridicul\\w* inutil\\w* mentiros\\w* cinic[oa]s? corrupt[oa]s? ladron\\w* rater[ao]s? piruja\\w* chacal\\w*
        tarad[ao]s?""",
    # Negar la humanidad del otro: antesala documentada de la violencia política
    "deshumanizacion": """ratas? plaga\\w* parasit\\w* cucaracha\\w* bestia\\w* hiena\\w* buitre\\w* jauria fauna
        borreg[ao]s? zombi\\w* chinicuil\\w* lacra\\w* escoria gusano\\w* sanguijuela\\w* cerd[ao]s? alimañas?""",
    # Identidades de grupo usadas como arma (Rathje et al.)
    "nosotros_vs_ellos": """chair[ao]s? fifis? derechair\\w* prianist\\w* morenac\\w* zurd\\w* conservador\\w*
        neoliberal\\w* derechang\\w* rojeli\\w* traidor\\w* vendepatria\\w* ustedes_los esos_de los_de_siempre""",
    # Intimidación (libro: técnica de manipulación)
    "intimidacion": """ya_veran se_les_va_a_acabar les_va_a_llegar pagaran la_van_a_pagar carcel al_bote
        a_la_carcel que_se_atenga\\w* sus_dias_estan_contados se_van_a_arrepentir""",
    # Guerra psicológica: miedo al futuro catastrófico
    "miedo_catastrofe": """dictadura\\w* comunis\\w* venezuela cuba narcoestado narcogobierno golpe_de_estado
        totalitar\\w* autoritar\\w* ruina quiebra se_acabo_mexico destruir_el_pais destruyendo_el_pais""",
    # Manipulación de los hechos / deslegitimar al otro como "falso"
    "deslegitimacion": """fake falso mentira\\w* no_es_cierto nunca_paso inventa\\w* montaje otros_datos
        manipul\\w* propaganda desinform\\w* bots? acarread\\w* paleros? pagad[oa]s chayoter\\w* vendid[oa]s""",
    # Proyección / "y tú más"
    "proyeccion": """y_calderon y_fox y_pena y_pena_nieto y_el_prian y_amlo y_los_de_antes antes_robaban
        tambien_robaron ustedes_tambien y_que_me_dices y_ellos peor_era peor_antes""",
    # Prueba social / efecto arrastre
    "consenso": """todo_el_pueblo todo_mexico todos_sabemos todo_el_mundo_sabe la_mayoria_de_los_mexicanos la_mayoria_del_pueblo somos_mas
        nadie_la_quiere nadie_lo_quiere nadie_los_quiere el_pueblo_ya el_pueblo_sabe el_pueblo_decidio""",
    # Movilización
    "llamado_accion": """salgamos vamos_a_votar a_votar voten votemos compartan comparte difundan difunde
        que_se_escuche organicemos no_voten boicot firmen denuncien a_las_calles""",
    # Refuerzo positivo / culto al líder
    "culto_lider": """la_mejor_presidenta el_mejor_presidente presidentaza nuestra_presidenta nuestro_presidente
        nuestra_gran_presidenta nuestro_lider es_un_honor dios_la_bendiga dios_lo_bendiga es_un_orgullo
        legado historic\\w*""",
    # Ridiculizar (castigo por burla)
    "burla": """ja(?:ja)+\\w* je(?:je)+ lol x+d+ lloron\\w* lloran lloraran berrinch\\w* chillid\\w*""",
}

EMOJIS = {
    "ira": "😡🤬👿💢", "asco": "🤮🤢", "tristeza": "😢😭💔😞", "alegria": "🎉🥳😁😃",
    "afecto": "❤🥰😍🙏💪", "sorpresa": "😱😮😲🤯", "burla": "😂🤣🤡",
}

ETIQUETAS = {
    "ira": "Ira", "miedo": "Miedo", "asco": "Asco / disgusto", "tristeza": "Tristeza", "alegria": "Alegría",
    "afecto": "Afecto / gratitud", "sorpresa": "Sorpresa", "culpa": "Vergüenza / culpa",
    "ataque_personal": "Ataque personal", "deshumanizacion": "Deshumanización",
    "nosotros_vs_ellos": "Nosotros contra ellos", "intimidacion": "Intimidación",
    "miedo_catastrofe": "Miedo catastrófico", "deslegitimacion": "Deslegitimación (\"es falso\", \"bots\")",
    "proyeccion": "Proyección (\"y los de antes\")", "consenso": "Prueba social (\"todo el pueblo\")",
    "llamado_accion": "Llamado a la acción", "culto_lider": "Culto al líder", "burla": "Burla",
}


def _compilar(listado: str) -> re.Pattern:
    partes = [p.replace("_", " ") for p in listado.split()]
    return re.compile(r"(?<![a-z0-9])(?:" + "|".join(partes) + r")(?![a-z0-9])")


_RE_EMO = {k: _compilar(v) for k, v in EMOCIONES.items()}
_RE_TEC = {k: _compilar(v) for k, v in TECNICAS.items()}


@dataclass
class Perfil:
    emociones: list[str] = field(default_factory=list)
    tecnicas: list[str] = field(default_factory=list)
    intensidad: float = 0.0  # 0-1: mayúsculas sostenidas, signos repetidos, acumulación de marcadores


def analizar_texto(texto: str) -> Perfil:
    norm = " ".join(tokenizar(texto))
    emociones = {k for k, r in _RE_EMO.items() if r.search(norm)}
    tecnicas = {k for k, r in _RE_TEC.items() if r.search(norm)}
    for k, simbolos in EMOJIS.items():
        if any(s in texto for s in simbolos):
            (tecnicas if k == "burla" else emociones).add(k)
    letras = [c for c in texto if c.isalpha()]
    mayus = sum(c.isupper() for c in letras) / len(letras) if len(letras) >= 15 else 0.0
    signos = len(re.findall(r"[!¡?¿]{2,}", texto))
    intensidad = min(1.0, 0.5 * (mayus > 0.6) + 0.15 * signos + 0.1 * (len(emociones) + len(tecnicas)))
    # Gritar: mayúsculas sostenidas + exclamaciones o insultos. Las mayúsculas
    # solas no bastan: muchos titulares de noticias van así.
    if mayus > 0.6 and (signos or tecnicas & {"ataque_personal", "deshumanizacion"}) \
            and not emociones & {"alegria", "afecto"}:
        emociones.add("ira")
    return Perfil(sorted(emociones), sorted(tecnicas), round(intensidad, 2))
