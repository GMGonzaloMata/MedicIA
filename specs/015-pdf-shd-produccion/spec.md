# Feature Specification: Análisis de ECG en PDF con SHD en la demo desplegada

**Feature Branch**: `015-pdf-shd-produccion`

**Created**: 2026-11-30

**Status**: Implementado y probado en la demo (2026-12-15)

**Feature Directory**: `specs/015-pdf-shd-produccion`

**Input**: Llevar a la demo desplegada lo hecho en las especificaciones 013 y 014: carga de ECG en PDF, imagen del trazado, análisis SHD e historial. SHD corre como servicio de inferencia administrado, igual que EchoNext-Mini. El extractor de PDF corre en el mismo servidor que la aplicación. El PDF original se sigue guardando como hoy. El modelo y el lector de PDF son del equipo. Los resultados son posibles hallazgos de apoyo clínico, nunca diagnósticos.

## User Scenarios & Testing *(mandatory)*

Los permisos no cambian: el paciente dueño y el médico con asignación vigente, dentro de su clínica.

### User Story 1 - Cargar un PDF en la demo (Priority: P1)

Un médico o paciente carga un ECG en PDF en la aplicación desplegada, ve el estudio y la imagen del trazado.

**Why this priority**: sin la carga no funciona nada más; hoy el despliegue no incluye el lector de PDF.

**Independent Test**: con el servicio de SHD apagado, cargar un PDF compatible y ver el trazado.

**Acceptance Scenarios**:

1. **Given** la demo desplegada, **When** un usuario autorizado carga un PDF compatible, **Then** el estudio queda guardado y muestra la imagen del trazado sin datos del paciente.
2. **Given** un PDF incompatible, **When** se carga, **Then** se rechaza con el motivo y no se guarda nada.
3. **Given** el lector de PDF no responde, **When** se carga, **Then** se informa que no se pudo leer y no se guarda nada.

---

### User Story 2 - Analizar con SHD en la demo (Priority: P1)

El usuario pide el análisis de ese estudio y ve el resultado de SHD y su historial.

**Why this priority**: es el valor que se quiere mostrar.

**Independent Test**: con el servicio de SHD encendido, pedir el análisis y comparar el valor con el del entorno local.

**Acceptance Scenarios**:

1. **Given** SHD encendido, **When** se pide el análisis, **Then** se ve el resultado con su modelo y versión, y aparece en el historial.
2. **Given** SHD apagado o sin responder, **When** se pide el análisis, **Then** SHD termina como fallido, sin resultado clínico.
3. **Given** SHD sin configurar, **When** se consulta el análisis, **Then** figura como no disponible y no se simula.

---

### User Story 3 - Encender solo cuando se usa (Priority: P2)

El responsable enciende SHD antes de una demostración y lo apaga después.

**Why this priority**: el servicio cobra por hora mientras está encendido.

**Independent Test**: encenderlo, analizar, apagarlo y comprobar que no queda nada facturando por hora.

**Acceptance Scenarios**:

1. **Given** el despliegue por defecto, **When** se aplica, **Then** SHD no queda encendido.
2. **Given** SHD apagado, **When** el responsable sigue los pasos documentados, **Then** puede encenderlo y volver a apagarlo sin volver a desplegar la aplicación.

---

### Edge Cases

- El servidor se reinicia: el lector de PDF vuelve a estar disponible sin intervención.
- El lector de PDF falla o consume demasiada memoria: la aplicación sigue atendiendo y los estudios `ecg1` siguen funcionando.
- El modelo publicado no coincide con las huellas fijadas: no se publica ningún resultado.
- Un usuario de otra clínica, otro paciente o un médico sin asignación: se rechaza, como en local.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La demo desplegada DEBE permitir cargar PDF compatibles, ver la imagen del trazado, pedir el análisis y consultar el historial, con el mismo comportamiento que en local.
- **FR-002**: El lector de PDF DEBE ser accesible solo para la aplicación del mismo servidor, nunca desde la red.
- **FR-003**: La inferencia de SHD DEBE ejecutarse en el servicio administrado de inferencia del proyecto, sin acceso público, invocable por la aplicación con el permiso mínimo.
- **FR-004**: A SHD solo DEBEN llegarle la señal, la máscara y las seis variables. Nunca el PDF, la identidad ni identificadores del estudio.
- **FR-005**: El modelo desplegado DEBE ser el mismo paquete verificado en local, sin cambios en pesos ni preprocesamiento, y cada resultado DEBE conservar sus huellas y versión.
- **FR-006**: SHD DEBE quedar apagado por defecto; encenderlo DEBE ser un cambio explícito del responsable.
- **FR-007**: Fuera del entorno local, la aplicación NO DEBE aceptar conexiones sin cifrar, salvo la conexión con el lector de PDF dentro del mismo servidor.
- **FR-008**: Ni el servidor ni el servicio de inferencia DEBEN registrar PDF, señal, mediciones, resultados ni identidad.
- **FR-009**: Los estudios `ecg1`, EchoNext-Mini y las demás funciones desplegadas NO DEBEN cambiar.
- **FR-010**: El procedimiento de despliegue DEBE estar documentado en orden, indicando qué pasos ejecuta solo el responsable y cómo volver a la versión anterior.
- **FR-011**: El modelo, sus pesos y las fuentes del lector NO DEBEN versionarse en este repositorio.

### Key Entities

Sin entidades nuevas.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con el PDF de prueba, la demo muestra el mismo valor que el entorno local (diferencia menor a 0,0001).
- **SC-002**: Desde la carga hasta ver el resultado pasan menos de 2 minutos, con SHD ya encendido.
- **SC-003**: El lector de PDF y SHD no son accesibles desde internet.
- **SC-004**: Con SHD apagado, el costo por hora agregado es cero.
- **SC-005**: Los estudios existentes siguen funcionando después del despliegue.

## Assumptions

- La demo es la desplegada en `medicia.duckdns.org`, con la base y el almacenamiento actuales. No hay migraciones de datos.
- El responsable declara que el modelo y el lector de PDF son del equipo y que tiene permiso para usar los PDF que cargue.
- El PDF original se conserva cifrado y privado hasta que se elimine el estudio.
- **Pendiente**: el principio VI de la constitución exige definir los plazos de conservación y eliminación antes de operar con datos reales de pacientes.
- Es una demo académica, sin validación clínica.

## Out of Scope

- E022 en la demo.
- Anonimizar o dejar de guardar el PDF original.
- Encendido automático o escalado del servicio de SHD.
- Alta disponibilidad.
