import type { FindingKey } from "@/modules/analyses/domain/findings";

// Nombre en español de cada hallazgo, en el lenguaje de un posible hallazgo y no de un diagnóstico. Los umbrales
// salen de las propias claves del modelo (fracción de eyección ≤ 45 %, grosor de pared ≥ 13 mm, presión pulmonar
// sistólica ≥ 45 mmHg, velocidad máxima de la regurgitación tricuspídea ≥ 3,2 m/s). La severidad «moderada o mayor» de
// las válvulas y del derrame sigue la descripción de EchoNext y está pendiente de confirmar por el responsable
// (specs/008-analisis-estudio-ecg/research.md, «Resultados de la implementación»).
const FINDING_LABELS = new Map<FindingKey, string>([
  ["lvef_lte_45", "Fracción de eyección del ventrículo izquierdo de 45 % o menos"],
  ["lvwt_gte_13", "Engrosamiento de la pared del ventrículo izquierdo (13 mm o más)"],
  ["aortic_stenosis", "Estenosis de la válvula aórtica (moderada o mayor)"],
  ["aortic_regurgitation", "Regurgitación de la válvula aórtica (moderada o mayor)"],
  ["mitral_regurgitation", "Regurgitación de la válvula mitral (moderada o mayor)"],
  ["tricuspid_regurgitation", "Regurgitación de la válvula tricúspide (moderada o mayor)"],
  ["pulmonary_regurgitation", "Regurgitación de la válvula pulmonar (moderada o mayor)"],
  ["rv_systolic_dysfunction", "Función sistólica reducida del ventrículo derecho"],
  ["pericardial_effusion", "Derrame pericárdico (moderado o mayor)"],
  ["pasp_gte_45", "Presión sistólica de la arteria pulmonar de 45 mmHg o más"],
  ["tr_max_gte_32", "Velocidad máxima de la regurgitación tricuspídea de 3,2 m/s o más"],
  ["shd", "Cardiopatía estructural"],
]);

export function findingLabel(key: FindingKey): string {
  return FINDING_LABELS.get(key) ?? key;
}

// Nombres con que las flechas del corazón presentan las tres variables que se muestran: siempre como posible hallazgo.
const HEART_LABELS = new Map<FindingKey, string>([
  ["shd", "Cardiopatía estructural"],
  ["lvef_lte_45", "Fracción de eyección del ventrículo izquierdo de 45 % o menos"],
  ["lvwt_gte_13", "Engrosamiento de la pared del ventrículo izquierdo (13 mm o más)"],
]);

export function heartLabel(key: FindingKey): string {
  return HEART_LABELS.get(key) ?? findingLabel(key);
}

// Nombres de los modelos propios en el informe integrado y aclaraciones que van junto a cada flecha.
export const OWN_MODEL_LABELS = {
  shd: "Cardiopatía estructural moderada o mayor (SHD)",
  e022: "FEVI ≤45 % (E022)",
  hvi: "Hipertrofia, pared ≥ 13 mm (HVI)",
} as const;
export const RESEARCH_SCORE_NOTE =
  "Puntuación de investigación, sin calibrar ni validar clínicamente: no es una probabilidad ni un diagnóstico.";
export const SHD_SCORE_NOTE = "Puntuación de investigación sin calibrar: no es la probabilidad de tener la enfermedad.";

// Aclaración del hallazgo compuesto, que se muestra junto a su nombre cuando se listan los doce.
export const COMPOSITE_NOTE = "al menos uno de los otros once";

// Qué abarca el compuesto cuando es lo único que se muestra (pantalla del estudio): se nombran los grupos de
// hallazgos que el modelo estima, sin mostrar sus valores.
export const COMPOSITE_DESCRIPTION =
  "Sobre la cardiopatía estructural: probabilidad estimada de que haya al menos un posible hallazgo estructural del corazón: fracción de eyección del ventrículo izquierdo reducida, engrosamiento de su pared, alteraciones moderadas o mayores de las válvulas, derrame pericárdico, función reducida del ventrículo derecho o presión pulmonar elevada.";
