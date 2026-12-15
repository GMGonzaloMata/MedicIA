# Feature Specification: Indicador de HVI (pared ≥ 13 mm) en la demo desplegada

**Feature Branch**: `017-hvi-demo`

**Created**: 2026-12-15

**Status**: Implementado en código e infraestructura; despliegue y prueba en AWS pendientes

**Feature Directory**: `specs/017-hvi-demo`

**Input**: Incorporar el modelo propio de HVI (E-018 combinado; objetivo «espesor de pared del ventrículo izquierdo de 13 mm o más») para que, al analizar un ECG cargado en PDF en la demo desplegada, su resultado se calcule en el servicio de inferencia administrado y aparezca en el informe integrado junto a SHD y E022, como posible hallazgo de apoyo clínico y sin combinar resultados. El informe integrado todavía no tiene un componente de HVI: hay que agregarlo y dejarlo apagado por defecto, con permisos mínimos y guía de despliegue, como se hizo con E022 (especificación 016). Quedan fuera la presentación de los resultados de FEVI e HVI de EchoNext-Mini para archivos `.npz`, el arreglo del control «Plan de solo lectura» de la integración continua y el empaquetado del modelo, que ya está hecho en el repositorio `medicia-ml`.

## User Scenarios & Testing *(mandatory)*

Los permisos no cambian: el paciente dueño y el médico con asignación vigente, dentro de su clínica.

### User Story 1 - Ver el indicador de HVI en el informe (Priority: P1)

Un médico o paciente pide el análisis de un ECG cargado en PDF en la demo y ve, en el mismo informe, el indicador de HVI junto a los de SHD y E022.

**Why this priority**: es el valor que se quiere mostrar.

**Independent Test**: con el servicio de HVI encendido, analizar el PDF de prueba y comparar el valor con el que da el mismo modelo en el equipo local.

**Acceptance Scenarios**:

1. **Given** HVI encendido y un PDF compatible cargado, **When** se pide el análisis, **Then** el informe muestra el indicador de HVI como «posible hipertrofia (pared ≥ 13 mm)», con el significado de la puntuación, el modelo y su versión, sin presentarlo como diagnóstico de hipertrofia ventricular, como masa indexada ni como probabilidad.
2. **Given** HVI, E022 y SHD encendidos, **When** se pide el análisis, **Then** el informe muestra los tres resultados por separado, sin puntuación combinada.
3. **Given** HVI apagado o sin responder y los demás disponibles, **When** se pide el análisis, **Then** HVI figura como fallido sin resultado clínico y el informe se publica parcial con los demás.
4. **Given** HVI sin configurar, **When** se consulta el análisis, **Then** figura como no disponible y no se simula.
5. **Given** un ECG cuya señal no se puede usar, **When** se pide el análisis, **Then** HVI termina como fallido, sin resultado clínico.
6. **Given** un PDF en el que no se reconoce el sexo, **When** se pide el análisis, **Then** HVI termina como fallido, sin resultado clínico y sin suponer un valor; los demás indicadores se publican igual.
7. **Given** un resultado de HVI, **When** se lee el informe, **Then** se advierte que es una puntuación exploratoria, no calibrada ni validada clínicamente, y que el modelo completa internamente los datos ausentes que admite.

---

### User Story 2 - Encender solo cuando se usa (Priority: P2)

El responsable enciende HVI antes de una demostración y lo apaga después, sin afectar a los otros modelos.

**Why this priority**: el servicio cobra por hora mientras está encendido.

**Independent Test**: encenderlo, analizar, apagarlo y comprobar que HVI no deja nada facturando por hora.

**Acceptance Scenarios**:

1. **Given** el despliegue por defecto, **When** se aplica, **Then** HVI no queda encendido.
2. **Given** HVI apagado, **When** el responsable sigue los pasos documentados, **Then** puede encenderlo y volver a apagarlo sin volver a desplegar la aplicación y sin cambiar el estado de SHD ni de E022.
3. **Given** SHD, E022 y HVI, **When** el responsable decide cuáles encender, **Then** cada uno se enciende y se apaga por separado.

---

### User Story 3 - Desplegar y volver atrás (Priority: P3)

El responsable publica el modelo y la versión nueva de la aplicación siguiendo una guía, y puede volver a la anterior.

**Why this priority**: sin una guía ordenada, el despliegue no es repetible ni reversible.

**Independent Test**: seguir la guía de principio a fin y luego la vuelta atrás.

**Acceptance Scenarios**:

1. **Given** la demo actual, **When** el responsable sigue la guía, **Then** HVI queda listo para encender y lo demás sigue funcionando.
2. **Given** HVI desplegado, **When** se vuelve a la versión anterior, **Then** la demo se comporta como antes y los informes ya publicados se siguen pudiendo consultar.

---

### Edge Cases

- El modelo publicado no coincide con las huellas fijadas: no se publica ningún resultado.
- El servicio tarda más que el plazo de espera o responde con un formato inesperado: HVI termina como fallido.
- Los informes anteriores a esta funcionalidad no cambian ni se presentan como si incluyeran HVI.
- Los resultados de HVI de EchoNext-Mini (archivos `.npz`) y el de este modelo no se confunden: son indicadores distintos, con nombre y objetivo propios.
- Un usuario de otra clínica, otro paciente o un médico sin asignación: se rechaza, como hoy.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La demo desplegada DEBE permitir obtener el indicador de HVI para un ECG cargado en PDF, dentro del informe integrado existente, como un componente más junto a SHD y E022.
- **FR-002**: La inferencia de HVI DEBE ejecutarse en el servicio administrado de inferencia del proyecto, sin acceso público, invocable por la aplicación con el permiso mínimo.
- **FR-003**: A HVI solo DEBEN llegarle la señal, la máscara y las seis variables. Nunca el PDF, la identidad ni identificadores del estudio.
- **FR-004**: El modelo desplegado DEBE ser el paquete verificado en `medicia-ml`, sin cambios en pesos ni preprocesamiento, y cada resultado DEBE conservar sus huellas y versión.
- **FR-005**: La puntuación de HVI DEBE presentarse como «posible hipertrofia (pared ≥ 13 mm)», nunca como diagnóstico de hipertrofia ventricular, como masa indexada, como probabilidad calibrada ni con umbral.
- **FR-005a**: El resultado de HVI DEBE advertir que la puntuación es exploratoria y que no constituye validación clínica.
- **FR-006**: Los resultados de HVI, E022, SHD y EchoNext-Mini NO DEBEN combinarse ni recalcularse entre sí.
- **FR-007**: HVI DEBE quedar apagado por defecto; encenderlo DEBE ser un cambio explícito del responsable, independiente de los otros modelos.
- **FR-008**: Ni el servidor ni el servicio de inferencia DEBEN registrar PDF, señal, mediciones, resultados ni identidad.
- **FR-009**: Cuando el sexo no se reconoce en el PDF, HVI NO DEBE suponer un valor: DEBE terminar sin resultado clínico, sin afectar a los demás indicadores.
- **FR-010**: En local DEBE ser posible usar HVI como servicio aparte, sin la infraestructura desplegada.
- **FR-011**: Los estudios existentes, SHD, E022, EchoNext-Mini y las demás funciones desplegadas NO DEBEN cambiar.
- **FR-012**: El procedimiento de despliegue DEBE estar documentado en orden, indicando qué pasos ejecuta solo el responsable y cómo volver a la versión anterior.
- **FR-013**: El modelo y sus pesos NO DEBEN versionarse en este repositorio.

### Key Entities

- **Indicador de HVI**: resultado de un solo modelo, con su objetivo («pared ≥ 13 mm»), puntuación sin calibrar, modelo, versión y huellas. No se deriva de otros indicadores.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con el PDF de prueba, la demo muestra el mismo valor de HVI que el modelo en el equipo local (diferencia menor a 0,0001).
- **SC-002**: Desde que se pide el análisis hasta ver el informe pasan menos de 2 minutos, con los servicios ya encendidos.
- **SC-003**: El servicio de HVI no es accesible desde internet.
- **SC-004**: Con HVI apagado, el costo por hora que agrega es cero.
- **SC-005**: Los estudios e informes existentes siguen funcionando después del despliegue.
- **SC-006**: En ninguna pantalla del informe el indicador de HVI se lee como diagnóstico, probabilidad ni masa indexada.

## Assumptions

- La demo es la desplegada en `medicia.duckdns.org`, con la base y el almacenamiento actuales. No hay migraciones de datos; los informes ya guardados se siguen leyendo igual.
- El lector de PDF de la demo (especificación 015) entrega la señal y las variables que HVI necesita; es el mismo contrato de entrada que E022. En local se probó con un PDF real y respondió.
- La especificación 016 (E022 en la demo) está integrada: HVI reutiliza su forma de invocar el servicio y su guía de despliegue.
- El paquete verificado de HVI está en `medicia-ml` (`hvi-local`); su base ECGFounder tiene licencia MIT, cuyo aviso se conserva junto al modelo. El responsable confirma que está autorizado desplegarlo, incluidos los términos de los datos con los que se entrenó.
- Los tres modelos administrados (SHD, E022 y HVI) pueden estar encendidos a la vez; el plan define cómo ajustar los permisos y el catálogo sin que desplegar HVI obligue a rehacer lo ya desplegado.
- **Pendiente**: el principio VI de la constitución exige definir los plazos de conservación y eliminación antes de operar con datos reales de pacientes.
- Es una demo académica, sin validación clínica. El modelo es exploratorio: AUROC 0,74 en validación interna, sin calibración, con limitaciones declaradas en su documentación.

## Out of Scope

- Mostrar los resultados de FEVI e HVI de EchoNext-Mini para archivos `.npz`.
- Arreglar el control «Plan de solo lectura» de la integración continua.
- Construir, empaquetar o reentrenar el modelo (ya hecho en `medicia-ml`).
- Calibrar la puntuación o definir un umbral.
- Imputar el sexo cuando no se reconoce.
- Encendido automático o escalado, y alta disponibilidad.
