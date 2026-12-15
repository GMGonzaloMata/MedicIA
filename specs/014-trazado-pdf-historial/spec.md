# Feature Specification: Imagen del trazado e historial de análisis en estudios PDF

**Feature Branch**: `014-trazado-pdf-historial`

**Created**: 2026-11-30

**Status**: Implementada (todas las tareas de tasks.md están completas)

**Feature Directory**: `specs/014-trazado-pdf-historial`

**Input**: En los estudios de ECG cargados como PDF: (1) mostrar, en lugar del gráfico de derivaciones, la imagen de la zona del trazado del PDF original, recortada, sin el encabezado ni los datos del paciente; los estudios `ecg1` siguen con el visor actual. (2) Mostrar junto al resultado un historial de análisis del informe integrado, como el que ya tiene el análisis de EchoNext-Mini. Se mantienen la autenticación, la autorización y el aislamiento por clínica. Los resultados son posibles hallazgos de apoyo clínico, nunca diagnósticos.

## User Scenarios & Testing *(mandatory)*

Los permisos no cambian: el paciente dueño y el médico con asignación vigente consultan el estudio, siempre dentro de su clínica.

### User Story 1 - Ver el trazado como en el PDF (Priority: P1)

Un médico o paciente abre un estudio cargado como PDF y ve la imagen del trazado tal como lo imprimió el equipo, en lugar del gráfico de derivaciones, que hoy se ve cortado.

**Why this priority**: el gráfico actual muestra tramos sueltos y huecos que dificultan la lectura; la imagen del equipo es la forma en que el profesional ya lee un ECG.

**Independent Test**: abrir un estudio PDF de prueba y comprobar que se ve la imagen del trazado, completa y legible, sin ningún dato identificatorio.

**Acceptance Scenarios**:

1. **Given** un estudio PDF compatible, **When** el usuario autorizado lo abre, **Then** ve la imagen de la zona del trazado, con las derivaciones y sus rótulos, y no ve el gráfico de derivaciones anterior.
2. **Given** un PDF cuyo original tiene nombre, documento, fecha de nacimiento u otros datos impresos fuera del trazado, **When** se muestra la imagen, **Then** ninguno de esos datos aparece en ella.
3. **Given** un estudio PDF cargado antes de este cambio, **When** se abre, **Then** también muestra la imagen, sin volver a cargarlo.
4. **Given** un teléfono, **When** el usuario necesita leer un detalle, **Then** puede ampliar la imagen sin que la página se desborde.
5. **Given** un estudio `ecg1`, **When** se abre, **Then** conserva el visor actual.

---

### User Story 2 - Volver a un análisis anterior (Priority: P2)

En un estudio PDF, el usuario ve junto al resultado la lista de los análisis pedidos y abre cualquiera de ellos.

**Why this priority**: hoy, sin el enlace de un pedido, no se puede volver a un resultado anterior desde la pantalla. La trazabilidad lo exige y la especificación 010 (FR-015) ya lo pedía.

**Independent Test**: pedir dos análisis del mismo estudio, recargar la pantalla y abrir cada uno desde el historial.

**Acceptance Scenarios**:

1. **Given** un estudio PDF con varios análisis, **When** se abre, **Then** se listan del más reciente al más antiguo, con fecha y hora, quién lo pidió y estado.
2. **Given** un análisis de la lista, **When** el usuario lo abre, **Then** ve ese informe con sus resultados y procedencia originales, y queda señalado en la lista.
3. **Given** un estudio abierto sin elegir un análisis, **When** tiene análisis previos, **Then** se muestra el más reciente.
4. **Given** un análisis fallido, **When** se mira el historial, **Then** figura como fallido, sin resultado clínico.
5. **Given** un estudio sin análisis, **When** se abre, **Then** el historial lo dice y se puede pedir el primero.
6. **Given** un nuevo pedido, **When** empieza y cuando termina, **Then** aparece en el historial y su estado se actualiza sin borrar los anteriores.

---

### Edge Cases

- No se puede obtener la imagen (original dañado o disposición no reconocida): se informa que el trazado no está disponible. El análisis y el historial siguen disponibles.
- No se puede garantizar que el recorte excluye los datos identificatorios: no se muestra ninguna imagen. Nunca se muestra la página completa como reemplazo.
- Un usuario de otra clínica, un paciente que no es el dueño o un médico sin asignación vigente pide la imagen o el historial, también con el enlace directo: se rechaza sin revelar si el estudio existe.
- Se pide un análisis que no pertenece al estudio abierto: se informa que no está disponible y no se muestra otro en su lugar sin avisar.
- Un análisis anterior a SHD: se lista y se abre como se veía, sin atribuirle modelos que no ejecutó.
- Un estudio se elimina: dejan de estar disponibles su imagen y su historial.
- No se puede leer el historial: se informa y se puede reintentar, sin impedir ver el trazado.

## Requirements *(mandatory)*

### Functional Requirements

**Trazado**

- **FR-001**: En un estudio PDF, la sección de señal DEBE mostrar la imagen de la zona del trazado del PDF original en lugar del gráfico de derivaciones.
- **FR-002**: La imagen NO DEBE contener nombre, documento, fecha de nacimiento, institución, fecha del registro ni ningún otro dato identificatorio impreso en el documento.
- **FR-003**: La imagen DEBE mostrar el trazado sin redibujarlo, filtrarlo ni modificar sus proporciones, y la pantalla DEBE aclarar que es una vista del documento y no una interpretación.
- **FR-004**: La imagen DEBE poder obtenerse también para los estudios PDF ya cargados, sin reescribirlos ni pedir que se carguen de nuevo.
- **FR-005**: Si la imagen no puede obtenerse de forma segura, el sistema DEBE informar que el trazado no está disponible, sin mostrar el original ni una parte sin verificar.
- **FR-006**: El navegador NO DEBE recibir el PDF original.
- **FR-007**: El visor de los estudios `ecg1` NO DEBE cambiar.

**Historial**

- **FR-008**: La pantalla de un estudio PDF DEBE listar sus análisis integrados del más reciente al más antiguo, con fecha y hora, quién lo pidió y estado, y permitir abrir cada uno.
- **FR-009**: El estado de cada entrada DEBE distinguir con texto un análisis en curso, completo, parcial y fallido.
- **FR-010**: El historial NO DEBE mostrar puntuaciones, porcentajes ni hallazgos: los resultados se leen solo al abrir un análisis.
- **FR-011**: Sin un análisis elegido, la pantalla DEBE mostrar el más reciente. Consultar el historial NO DEBE pedir un análisis.
- **FR-012**: Abrir un análisis anterior NO DEBE modificarlo ni mezclarlo con otros pedidos.

**Acceso y presentación**

- **FR-013**: La imagen y el historial DEBEN exigir la misma autenticación, autorización y pertenencia a la clínica que el estudio.
- **FR-014**: Ni la imagen ni el historial DEBEN publicar claves de almacenamiento, detalles internos de errores o datos identificatorios en mensajes o registros operativos.
- **FR-015**: Las vistas DEBEN funcionar con teclado y foco visible, en claro y oscuro, a 375, 768 y 1280 px sin desplazamiento horizontal de la página, con mensajes en español con voseo.
- **FR-016**: La imagen DEBE tener una descripción accesible que indique qué es, sin afirmar nada sobre su contenido clínico.

### Key Entities

- **Imagen del trazado**: vista recortada del documento original de un estudio PDF, sin identificadores. Se obtiene a partir del original conservado y comparte sus permisos y su eliminación.
- **Entrada del historial**: resumen de un análisis integrado de un estudio: fecha y hora, solicitante y estado. No contiene resultados.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de los estudios PDF de prueba con el formato del instituto muestran la imagen del trazado con todas las derivaciones impresas.
- **SC-002**: Cero datos identificatorios visibles en las imágenes de los documentos de prueba.
- **SC-003**: La imagen se ve en menos de 3 segundos al abrir el estudio en el entorno local.
- **SC-004**: Un usuario abre un análisis anterior desde el estudio en dos acciones o menos, sin conocer su enlace.
- **SC-005**: El 100 % de los intentos de acceso no autorizados a la imagen o al historial son rechazados.
- **SC-006**: Ningún estudio `ecg1` cambia su visor ni su historial.

## Assumptions

- «Zona del trazado» es la cuadrícula con las derivaciones, sus rótulos y la tira de ritmo; quedan afuera el encabezado, las mediciones, la interpretación impresa por el equipo y el pie.
- Se reconoce solo el formato de PDF que MedicIA ya acepta hoy.
- Reemplazar el gráfico de derivaciones deja sin efecto, para los estudios PDF, la navegación por derivación y el acercamiento por ventana de tiempo; se reemplaza por la ampliación de la imagen.
- El original sigue conservado como hoy; esta funcionalidad no cambia plazos de conservación ni eliminación.
- Etapa académica: datos sintéticos o anonimizados, sin uso clínico real.

## Out of Scope

- Descargar o ver el PDF original.
- Cambiar los modelos, sus resultados o la presentación del informe.
- Eliminar o comparar análisis del historial.
- Desplegar en la nube los servicios locales de la especificación 013.
