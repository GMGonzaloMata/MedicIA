# Feature Specification: Corazón 3D con tres flechas, una por variable

**Feature Branch**: `018-corazon-tres-flechas`

**Created**: 2026-12-15

**Status**: Implementado y probado en la demo (2026-12-15)

**Feature Directory**: `specs/018-corazon-tres-flechas`

**Input**: El corazón 3D animado que ya existe se mantiene y de él salen tres flechas, una por variable, cada una apuntando a su valor. (1) Resultado de un archivo `.npz` (EchoNext-Mini): cardiopatía estructural, fracción de eyección del ventrículo izquierdo de 45 % o menos (FEVI) y engrosamiento de pared de 13 mm o más (HVI). (2) Informe integrado de un PDF: SHD, E022 y HVI, uno por modelo propio. Los valores de E022 y HVI son puntuaciones de investigación sin calibrar ni validar clínicamente: se muestran con una aclaración visible junto a la flecha. No se combinan resultados de distintos modelos ni se destaca uno con colores o umbrales. Quedan fuera que el informe integrado acepte `.npz`, adaptar entradas entre modelos y cualquier cambio de infraestructura. Después se prueba en la demo con los cuatro modelos encendidos.

## User Scenarios & Testing *(mandatory)*

Los permisos no cambian: el paciente dueño y el médico con asignación vigente, dentro de su clínica.

### User Story 1 - Ver las tres variables de EchoNext-Mini con un `.npz` (Priority: P1)

Un médico o paciente analiza un estudio cargado como `.npz` y ve el corazón animado con tres flechas que salen de él, cada una apuntando a su porcentaje: cardiopatía estructural, FEVI ≤45 % y engrosamiento de pared ≥13 mm.

**Why this priority**: hoy la pantalla del `.npz` muestra solo la cardiopatía estructural aunque el modelo devuelve las tres; es el caso que se quiere probar primero.

**Independent Test**: analizar un `.npz` de muestra y comprobar que aparecen las tres flechas, cada una con el mismo valor que el modelo devolvió para esa variable.

**Acceptance Scenarios**:

1. **Given** un análisis de `.npz` completado, **When** se abre el resultado, **Then** se ve el corazón con tres flechas, cada una con el nombre de su variable y su porcentaje.
2. **Given** ese resultado, **When** se lee con un lector de pantalla, **Then** cada variable y su valor están disponibles como texto, sin depender de la flecha ni de la animación.
3. **Given** el resultado, **When** se leen los tres valores, **Then** ninguno aparece con un color, tamaño o jerarquía que lo destaque sobre otro, y no se muestra una puntuación combinada.
4. **Given** el análisis sigue en curso o falló, **When** se abre el resultado, **Then** no se muestran flechas ni valores inventados y se mantiene el mensaje actual.
5. **Given** la pantalla actual, **When** se abre el resultado, **Then** se mantienen el aviso de que son posibles hallazgos de apoyo clínico y no un diagnóstico.

---

### User Story 2 - Ver SHD, E022 y HVI con un PDF en el informe integrado (Priority: P2)

Un médico o paciente pide el análisis integrado de un ECG en PDF y ve el mismo corazón con tres flechas, una por modelo propio (SHD, E022 y HVI), cada una apuntando a su valor.

**Why this priority**: es el caso de la demostración con modelos propios; depende de que cada modelo esté encendido.

**Independent Test**: con los tres modelos encendidos, analizar el PDF de prueba y comparar cada valor con el del informe actual.

**Acceptance Scenarios**:

1. **Given** SHD, E022 y HVI con resultado, **When** se abre el informe, **Then** se ve el corazón con tres flechas, cada una con el nombre del modelo, su variable y su valor.
2. **Given** el valor de E022 o HVI, **When** se muestra, **Then** lleva junto a la flecha la aclaración de que es una puntuación de investigación, sin calibrar ni validar clínicamente, que no es una probabilidad ni un diagnóstico.
3. **Given** el valor de SHD, **When** se muestra, **Then** conserva su aclaración actual.
4. **Given** un modelo apagado, fallido o no disponible, **When** se abre el informe, **Then** su flecha no muestra un valor: queda como no disponible, y las de los demás modelos se muestran igual.
5. **Given** el informe, **When** se leen las tres flechas, **Then** se indica que son indicadores independientes de modelos distintos y no se combinan.
6. **Given** el informe, **When** se consulta el detalle de un modelo, **Then** siguen disponibles su nombre, versión, preparación y fecha de ejecución.

---

### User Story 3 - Leer el resultado en cualquier pantalla y con movimiento reducido (Priority: P3)

Una persona con pantalla pequeña, lector de pantalla o preferencia de reducir movimiento puede leer las tres flechas y sus valores sin perder información.

**Why this priority**: la información clínica no puede depender de la animación ni del tamaño de la pantalla.

**Independent Test**: abrir ambos resultados en pantalla angosta, con movimiento reducido y con lector de pantalla.

**Acceptance Scenarios**:

1. **Given** una pantalla angosta, **When** se abre el resultado, **Then** los nombres y valores no se superponen ni se cortan y las flechas siguen asociadas a su valor.
2. **Given** la preferencia de reducir movimiento, **When** se abre el resultado, **Then** el corazón y las flechas quedan quietos con la misma información.
3. **Given** el tema claro u oscuro, **When** se abre el resultado, **Then** el contraste de textos y flechas es legible.

### Edge Cases

- ¿Qué pasa si el modelo devuelve un valor en el límite (0 % o 100 %)? Se muestra tal cual, sin recortar la flecha ni el texto.
- ¿Qué pasa si dos valores son casi iguales? Las flechas no se superponen ni se confunden: cada una se mantiene unida a su texto.
- ¿Qué pasa si el informe integrado tiene solo uno o dos modelos con resultado? Se muestran solo esas flechas y las demás figuran como no disponibles.
- ¿Qué pasa con un informe integrado anterior que incluía EchoNext-Mini? Se sigue viendo como antes, sin romperse.
- ¿Qué pasa si hay más de un corazón en la misma página? Cada uno funciona de forma independiente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El resultado de un análisis de `.npz` MUST mostrar el corazón animado existente con tres flechas, una por cada variable: cardiopatía estructural, FEVI ≤45 % y engrosamiento de pared ≥13 mm.
- **FR-002**: El informe integrado de un PDF MUST mostrar el mismo corazón con tres flechas, una por SHD, E022 y HVI.
- **FR-003**: Cada flecha MUST apuntar al valor de su variable y mostrar junto a él el nombre de la variable.
- **FR-004**: Cada valor mostrado MUST ser exactamente el devuelto por su modelo; no se recalcula ni se combina con otro.
- **FR-005**: Los valores de E022 y HVI MUST mostrarse con una aclaración visible, junto a la flecha, de que son puntuaciones de investigación sin calibrar ni validar clínicamente, que no son una probabilidad ni un diagnóstico.
- **FR-006**: El valor de SHD MUST conservar su aclaración actual.
- **FR-007**: Ningún valor MUST destacarse sobre otro con colores, tamaños, umbrales ni etiquetas de gravedad.
- **FR-008**: Si un modelo no devolvió resultado (apagado, fallido o no disponible), su flecha MUST indicar que no está disponible, sin mostrar un valor ni sustituirlo por cero.
- **FR-009**: Cada variable y su valor MUST estar disponible como texto para tecnologías de apoyo, sin depender de las flechas ni de la animación.
- **FR-010**: Con la preferencia de reducir movimiento, el corazón y las flechas MUST quedar quietos con la misma información.
- **FR-011**: La disposición MUST ser legible en pantallas angostas y anchas, y en tema claro y oscuro.
- **FR-012**: Se MUST mantener el aviso de que son posibles hallazgos de apoyo clínico, no un diagnóstico, y el detalle de cada modelo (nombre, versión, preparación, fecha).
- **FR-013**: Los permisos de acceso a los resultados MUST permanecer sin cambios.
- **FR-014**: El informe integrado MUST seguir aceptando solo estudios en PDF; esta funcionalidad no cambia qué formatos admite.

### Key Entities *(include if feature involves data)*

- **Variable mostrada**: nombre, valor y modelo de origen de cada flecha; para `.npz` son las tres variables de EchoNext-Mini y para PDF una por modelo propio.
- **Resultado de análisis de `.npz`**: las probabilidades que devuelve EchoNext-Mini; hoy se guardan completas y solo una se muestra.
- **Informe integrado**: contribuciones independientes de EchoNext-Mini, E022, SHD y HVI, nunca combinadas.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En el 100 % de los análisis de `.npz` completados, el resultado muestra las tres flechas con valores idénticos a los del modelo.
- **SC-002**: En el 100 % de los informes integrados con SHD, E022 y HVI, se muestran las tres flechas y E022 y HVI llevan su aclaración visible.
- **SC-003**: Cuando falta un modelo, el 100 % de los informes muestra su flecha como no disponible y ninguno muestra un valor inventado.
- **SC-004**: Una persona puede identificar, en menos de 10 segundos, qué valor corresponde a cada variable en ambos resultados.
- **SC-005**: El resultado se lee completo con lector de pantalla, con movimiento reducido y en pantallas desde 360 px de ancho, sin información cortada ni superpuesta.
- **SC-006**: En la prueba en la demo con los cuatro modelos encendidos, se obtienen las tres flechas con un `.npz` y las tres con un PDF.

## Assumptions

- Las tres variables de EchoNext-Mini son cardiopatía estructural (compuesto), FEVI ≤45 % y engrosamiento de pared ≥13 mm; el modelo ya las devuelve y se guardan con el análisis.
- Los valores de EchoNext-Mini se muestran como porcentaje con el texto actual de «probabilidad estimada»; los de E022 y HVI, como porcentaje con la aclaración de puntuación sin calibrar.
- El informe integrado sigue mostrando, además, sus secciones actuales y el detalle de cada modelo; esta funcionalidad cambia la forma de presentar los valores principales, no los datos que se calculan.
- El corazón animado, su movimiento y su estilo visual se mantienen.
- No hay cambios de datos, contratos de modelos ni infraestructura.
- Con un solo modelo con resultado (por ejemplo, solo SHD), se muestran igualmente las tres flechas, con las otras en «no disponible».
