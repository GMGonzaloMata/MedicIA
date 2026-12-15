# Feature Specification: Indicador de FEVI (E022) en la demo desplegada

**Feature Branch**: `016-e022-demo`

**Created**: 2026-12-14

**Status**: Implementado y probado en la demo (2026-12-15)

**Feature Directory**: `specs/016-e022-demo`

**Input**: Incorporar el modelo propio E022 de FEVI (objetivo «FEVI menor o igual a 45 %») para que, al analizar un ECG cargado en PDF en la demo desplegada, su resultado se calcule en el servicio de inferencia administrado y aparezca en el informe integrado junto a SHD, como posible hallazgo de apoyo clínico y sin combinar resultados. El indicador de E022 ya forma parte del informe integrado (especificación 010); falta que funcione en la demo, apagado por defecto, con permisos mínimos y guía de despliegue. Quedan fuera el modelo de HVI y la presentación de los resultados de FEVI e HVI de EchoNext-Mini.

## User Scenarios & Testing *(mandatory)*

Los permisos no cambian: el paciente dueño y el médico con asignación vigente, dentro de su clínica.

### User Story 1 - Ver el indicador de FEVI en el informe (Priority: P1)

Un médico o paciente pide el análisis de un ECG cargado en PDF en la demo y ve, en el mismo informe, el indicador de E022 junto al resultado de SHD.

**Why this priority**: es el valor que se quiere mostrar.

**Independent Test**: con el servicio de E022 encendido, analizar el PDF de prueba y comparar el valor con el que da el mismo modelo en el equipo local.

**Acceptance Scenarios**:

1. **Given** E022 encendido y un PDF compatible cargado, **When** se pide el análisis, **Then** el informe muestra el indicador de E022 con su objetivo, el significado de la puntuación, el modelo y su versión, sin presentarlo como valor de FEVI ni como diagnóstico.
2. **Given** E022 y SHD encendidos, **When** se pide el análisis, **Then** el informe muestra ambos resultados por separado, sin puntuación combinada.
3. **Given** E022 apagado o sin responder y SHD disponible, **When** se pide el análisis, **Then** E022 figura como fallido sin resultado clínico y el informe se publica parcial con SHD.
4. **Given** E022 sin configurar, **When** se consulta el análisis, **Then** figura como no disponible y no se simula.
5. **Given** un ECG cuya señal no se puede usar, **When** se pide el análisis, **Then** E022 termina como fallido, sin resultado clínico.
6. **Given** un resultado de E022, **When** se lee el informe, **Then** se advierte que el modelo completa internamente los datos ausentes.

---

### User Story 2 - Encender solo cuando se usa (Priority: P2)

El responsable enciende E022 antes de una demostración y lo apaga después, sin afectar a los otros modelos.

**Why this priority**: el servicio cobra por hora mientras está encendido.

**Independent Test**: encenderlo, analizar, apagarlo y comprobar que E022 no deja nada facturando por hora.

**Acceptance Scenarios**:

1. **Given** el despliegue por defecto, **When** se aplica, **Then** E022 no queda encendido.
2. **Given** E022 apagado, **When** el responsable sigue los pasos documentados, **Then** puede encenderlo y volver a apagarlo sin volver a desplegar la aplicación y sin cambiar el estado de los otros modelos.

---

### User Story 3 - Desplegar y volver atrás (Priority: P3)

El responsable publica el modelo y la versión nueva de la aplicación siguiendo una guía, y puede volver a la anterior.

**Why this priority**: sin una guía ordenada, el despliegue no es repetible ni reversible.

**Independent Test**: seguir la guía de principio a fin y luego la vuelta atrás.

**Acceptance Scenarios**:

1. **Given** la demo actual, **When** el responsable sigue la guía, **Then** E022 queda listo para encender y lo demás sigue funcionando.
2. **Given** E022 desplegado, **When** se vuelve a la versión anterior, **Then** la demo se comporta como antes y los informes ya publicados se siguen pudiendo consultar.

---

### Edge Cases

- El modelo publicado no coincide con las huellas fijadas: no se publica ningún resultado.
- El servicio tarda más que el plazo de espera o responde con un formato inesperado: E022 termina como fallido.
- Los informes anteriores a esta funcionalidad no cambian ni se presentan como si incluyeran E022.
- Un usuario de otra clínica, otro paciente o un médico sin asignación: se rechaza, como hoy.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La demo desplegada DEBE permitir obtener el indicador de E022 para un ECG cargado en PDF, dentro del informe integrado existente.
- **FR-002**: La inferencia de E022 DEBE ejecutarse en el servicio administrado de inferencia del proyecto, sin acceso público, invocable por la aplicación con el permiso mínimo.
- **FR-003**: A E022 solo DEBEN llegarle la señal, la máscara y las seis variables. Nunca el PDF, la identidad ni identificadores del estudio.
- **FR-004**: El modelo desplegado DEBE ser el paquete verificado en local, sin cambios en pesos ni preprocesamiento, y cada resultado DEBE conservar sus huellas y versión.
- **FR-005**: La puntuación de E022 DEBE presentarse como posible hallazgo sobre «FEVI menor o igual a 45 %», nunca como valor de FEVI, diagnóstico ni probabilidad calibrada, y sin umbral.
- **FR-005a**: El resultado de E022 DEBE mostrar el texto fijo «El modelo completa internamente los datos ausentes.».
- **FR-006**: Los resultados de E022, SHD y EchoNext-Mini NO DEBEN combinarse ni recalcularse entre sí.
- **FR-007**: E022 DEBE quedar apagado por defecto; encenderlo DEBE ser un cambio explícito del responsable, independiente de los otros modelos.
- **FR-008**: Ni el servidor ni el servicio de inferencia DEBEN registrar PDF, señal, mediciones, resultados ni identidad.
- **FR-009**: En local DEBE seguir siendo posible usar E022 como servicio aparte, como hoy.
- **FR-010**: Los estudios existentes, SHD, EchoNext-Mini y las demás funciones desplegadas NO DEBEN cambiar.
- **FR-011**: El procedimiento de despliegue DEBE estar documentado en orden, indicando qué pasos ejecuta solo el responsable y cómo volver a la versión anterior.
- **FR-012**: El modelo y sus pesos NO DEBEN versionarse en este repositorio.

### Key Entities

Sin entidades nuevas.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con el PDF de prueba, la demo muestra el mismo valor de E022 que el modelo en el equipo local (diferencia menor a 0,0001).
- **SC-002**: Desde que se pide el análisis hasta ver el informe pasan menos de 2 minutos, con los servicios ya encendidos.
- **SC-003**: El servicio de E022 no es accesible desde internet.
- **SC-004**: Con E022 apagado, el costo por hora que agrega es cero.
- **SC-005**: Los estudios e informes existentes siguen funcionando después del despliegue.

## Assumptions

- La demo es la desplegada en `medicia.duckdns.org`, con la base y el almacenamiento actuales. No hay migraciones de datos.
- El lector de PDF de la demo (especificación 015) ya entrega la señal y las variables que E022 necesita. Se verifica antes de desplegar.
- El paquete verificado es el entregado por el equipo, y la base ECGFounder tiene licencia MIT, cuyo aviso se conserva junto al modelo.
- El responsable confirma con quien armó el paquete que está autorizado desplegarlo.
- En este equipo se probó solo con señales sintéticas; quien armó el paquete declara paridad con un PDF real. Antes de desplegar se repite con un PDF compatible.
- **Pendiente**: el principio VI de la constitución exige definir los plazos de conservación y eliminación antes de operar con datos reales de pacientes.
- Es una demo académica, sin validación clínica.

## Out of Scope

- El modelo de HVI.
- Mostrar los resultados de FEVI e HVI de EchoNext-Mini para archivos `.npz`.
- Cambios en la presentación del informe, salvo el texto fijo de FR-005a. No se informa cuáles datos faltaron.
- Calibrar la puntuación o definir un umbral.
- Encendido automático o escalado, y alta disponibilidad.
