# Feature Specification: Modelo SHD de cardiopatía estructural (etapa local)

**Feature Branch**: `013-modelo-shd-local`

**Feature Directory**: `specs/013-modelo-shd-local`

**Created**: 2026-11-25

**Status**: Implementada (todas las tareas de tasks.md están completas)

**Input**: Integrar el modelo SHD (fusión de ECG y seis variables de cabecera; posible cardiopatía estructural moderada o mayor) como nuevo análisis de MedicIA. Primera etapa solo en el entorno local de desarrollo, sin cambios en producción ni en SageMaker. SHD analiza los estudios cargados como PDF, dentro del análisis integrado existente. EchoNext-Mini sigue sin cambios con el formato `ecg1`. Los resultados son posibles hallazgos de apoyo clínico, nunca diagnósticos.

## Clarifications

### Session 2026-11-29

- Q: ¿Esta etapa integra el modelo SHD solo para estudios cargados como PDF, dejando afuera el nuevo formato `.npz` con variables crudas? → A: Sí, solo PDF. El formato `.npz` nuevo y la preparación de esos archivos quedan fuera de esta etapa.
- Q: Si en un mismo informe aparecen el puntaje del modelo SHD y el indicador `shd` de EchoNext-Mini, ¿cómo se muestran? → A: Las dos al mismo nivel, juntas en una sección de cardiopatía estructural y cada una con su modelo de origen. No se combinan ni se promedian.
- Q: ¿El informe muestra solo el puntaje de SHD o también una alerta por umbral experimental? → A: Solo el puntaje, con la aclaración de que es un resultado de investigación.
- Q (2026-11-30): ¿Cómo se presenta el puntaje de SHD? → A: Igual que el compuesto de EchoNext-Mini: corazón, porcentaje y barra, con la aclaración de que no está calibrado.
- Q: Si el extractor de PDF actual no puede leer los PDF del instituto (3×4 con tira de V1), ¿adaptarlo es parte de esta etapa? → A: Sí. Primero se prueba el formato del instituto y, si falla, adaptar el extractor entra en esta etapa.
- Q: Si el PDF trae una medición fisiológicamente imposible, ¿qué hace SHD? → A: La trata como faltante y lo informa en el resultado; el análisis no se rechaza.

## User Scenarios & Testing *(mandatory)*

Los permisos no cambian: el paciente dueño y el médico con asignación vigente pueden cargar estudios y pedir análisis del paciente autorizado, siempre dentro de su clínica. La persona elige explícitamente el tipo de estudio y el análisis. En esta etapa todo el recorrido se prueba en el entorno local de desarrollo, no con datos reales de pacientes.

### User Story 1 - Ver SHD en el informe de un ECG cargado como PDF (Priority: P1)

Un médico o paciente carga un ECG en PDF, como ya puede hacerlo hoy, y pide el análisis integrado. Además de los resultados actuales, el informe incluye el puntaje de SHD calculado con la señal y las mediciones extraídas del PDF.

**Why this priority**: el PDF es el formato habitual en la práctica y es el único camino de SHD en esta etapa.

**Independent Test**: con PDFs sintéticos o de prueba autorizados y el servicio local en marcha, pedir el análisis integrado y comprobar que el informe muestra el resultado de SHD junto a los demás, con su procedencia.

**Acceptance Scenarios**:

1. **Given** un estudio PDF compatible, **When** el usuario pide el análisis integrado, **Then** el informe muestra el puntaje de SHD con el modelo y la versión que lo produjo, además de los resultados de los otros modelos disponibles.
2. **Given** un PDF cuyas mediciones no traen alguna de las seis variables, **When** se analiza, **Then** SHD se ejecuta igual e informa qué variables faltaban, sin inventar sus valores en la pantalla.
3. **Given** que SHD falla o no está disponible, **When** terminan los demás componentes, **Then** el informe se publica con cobertura parcial explícita y SHD figura como no disponible o fallido, sin puntaje.
4. **Given** el informe con el indicador `shd` de EchoNext y el puntaje de SHD, **When** el usuario lo lee, **Then** ve ambos en una sección de cardiopatía estructural, con igual jerarquía visual y su modelo de origen identificado.
5. **Given** un estudio `ecg1`, **When** el usuario lo consulta o lo analiza, **Then** todo funciona igual que antes y no se le ofrece SHD.

---

### Edge Cases

- El servicio de inferencia local no está en marcha o no responde a tiempo: SHD termina como fallido con un mensaje claro y sin resultado clínico.
- El paquete del modelo no supera su verificación de integridad (pesos, preprocesamiento, protocolo o código alterados): el servicio no atiende pedidos y SHD falla sin resultado.
- Un PDF cuya señal no puede prepararse para SHD: SHD termina como fallido por entrada rechazada, sin puntaje, y no se puntúa una entrada supuesta.
- Una medición del PDF está fuera del rango fisiológico posible: SHD no la usa, la trata como faltante y la informa entre los datos no utilizados.
- Se pide el análisis dos veces sobre el mismo estudio: cada ejecución de SHD conserva su momento y versión de modelo.
- Un usuario de otra clínica intenta ver el estudio o su análisis: se rechaza como hoy.

## Requirements *(mandatory)*

### Functional Requirements

**Análisis SHD**

- **FR-001**: El análisis integrado de un estudio PDF DEBE incluir SHD como un componente más, con la señal y las mediciones extraídas del PDF, sin cambiar los componentes existentes.
- **FR-002**: SHD NO DEBE ofrecerse sobre estudios `ecg1`. El formato `ecg1`, su validación, sus estudios existentes y el análisis de EchoNext-Mini NO DEBEN cambiar.
- **FR-003**: El sistema DEBE enviar al modelo las variables en sus unidades reales y la señal adaptada con su máscara, en la forma que el modelo espera, y NO DEBE enviar valores supuestos en lugar de variables faltantes.
- **FR-004**: El resultado DEBE presentarse como un puntaje de investigación de posible cardiopatía estructural moderada o mayor, identificado con el modelo y su versión, indicando las variables faltantes, y NUNCA como diagnóstico. Se muestra solo el puntaje, en porcentaje con corazón y barra, aclarando que no está calibrado: NO DEBE mostrarse una alerta, categoría ni comparación con el umbral experimental del paquete.
- **FR-005**: Cada ejecución de SHD DEBE conservar su estudio, su resultado, el nombre y la versión exacta del modelo, las huellas del paquete del modelo y el momento de ejecución, y tener un estado explícito (pendiente, en proceso, completado o fallido).
- **FR-006**: Una ejecución de SHD fallida DEBE registrarse como fallida con su error y NO DEBE generar ni mostrar un resultado clínico.
- **FR-007**: El acceso a estudios y análisis SHD DEBE seguir las reglas actuales de autenticación, autorización y aislamiento por clínica.

**Validación de mediciones**

- **FR-013**: Antes de puntuar, cada medición DEBE comprobarse contra el rango fisiológico posible que define el paquete del modelo: edad mayor que 0 y hasta 120 años; frecuencia ventricular de 15 a 300 lpm; PR de 50 a 500 ms; QRS de 30 a 300 ms; QTc de 150 a 800 ms. Un valor fuera de rango DEBE tratarse como faltante e informarse, sin rechazar el análisis.

**Compatibilidad de PDF**

- **FR-012**: El análisis SHD DEBE funcionar con el formato de PDF del instituto (12 derivaciones en disposición 3×4 con tira de ritmo V1). La compatibilidad del extractor actual con ese formato DEBE comprobarse antes de construir el resto de la integración; si no lo lee, adaptarlo es parte de esta etapa, sin romper los PDF que ya acepta.

**Presentación conjunta**

- **FR-011**: Cuando el informe tenga el puntaje de SHD y el indicador `shd` de EchoNext-Mini, ambos DEBEN mostrarse en una sección de cardiopatía estructural con igual jerarquía visual y su origen identificable. NO DEBEN combinarse, promediarse ni sugerir superioridad, equivalencia de escalas o concordancia clínica. El compuesto de EchoNext-Mini no se recalcula.

**Ejecución local**

- **FR-008**: En esta etapa la inferencia de SHD DEBE ejecutarse en un servicio local que use el paquete del modelo sin modificar sus pesos, preprocesamiento ni umbral, y que verifique su integridad antes de atender pedidos.
- **FR-009**: La aplicación DEBE comunicarse con ese servicio a través de un adaptador intercambiable, de modo que la etapa posterior en SageMaker no requiera cambiar las reglas de negocio ni la interfaz.
- **FR-010**: Mientras el servicio local no esté configurado, SHD DEBE figurar como no disponible y no DEBE simular resultados. Las pruebas automatizadas DEBEN poder usar una inferencia simulada explícita.

### Key Entities

- **Componente SHD del informe integrado**: resultado de SHD dentro del análisis integrado de un estudio PDF. Conserva el puntaje, las variables faltantes, el modelo, su versión, las huellas del paquete, los momentos de ejecución y su estado de ejecución (pendiente, en proceso, completado o fallido). Aparte, cada pedido registra si SHD estaba disponible; si no lo estaba, no hay componente.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Para el 100 % de los PDF de prueba, el puntaje que muestra la plataforma coincide con el del paquete del modelo ejecutado por fuera con la misma señal y las mismas mediciones extraídas (diferencia menor a 0,0001).
- **SC-002**: Un usuario autorizado puede cargar un PDF compatible, pedir el análisis y ver el resultado de SHD en menos de 1 minuto en el entorno local.
- **SC-003**: El 100 % de los PDF cuya señal no puede prepararse para SHD muestran el componente como fallido por entrada rechazada, sin puntaje.
- **SC-004**: Ningún análisis fallido muestra un puntaje o hallazgo.
- **SC-005**: Los estudios `ecg1` y los análisis EchoNext-Mini existentes siguen funcionando sin cambios: todas sus pruebas actuales pasan.
- **SC-006**: Ningún texto de la interfaz presenta el resultado de SHD como diagnóstico.
- **SC-007**: Un PDF de prueba con el formato del instituto se carga, se extrae y muestra un puntaje de SHD.

## Assumptions

- **Alcance de la etapa**: solo entorno local de desarrollo (aplicación local y base de datos local). El despliegue en SageMaker, la demo y producción quedan para una especificación posterior.
- **Fuera de alcance**: el formato `.npz` nuevo con variables crudas, la carga de ECG digitales para SHD y la generación de archivos de prueba en ese formato.
- **Código del modelo**: el código Python y PyTorch del modelo y del servicio que lo envuelve vive fuera de este repositorio, como exige la constitución. Este repositorio solo contiene el adaptador, el contrato y los scripts de apoyo que no incluyen el modelo.
- **Datos**: se usan PDF sintéticos o de prueba autorizados. No se usan datos reales de pacientes en esta etapa. El PDF de prueba con formato del instituto debe ser sintético o estar autorizado y anonimizado, y no se versiona.
- **Variables faltantes**: el modelo las completa internamente con su mediana de entrenamiento. La plataforma no las rellena y sí informa cuáles faltaban.
- **Evidencia**: la evaluación del modelo es interna en EchoNext (AP 0,803, AUROC 0,833) y no tiene validación clínica local; la interfaz no debe afirmar precisión ni validación clínica.
- **PDF**: se reutiliza la extracción de PDF existente (señal con máscara y mediciones). La preparación de esa señal para SHD usa el adaptador que acompaña al paquete del modelo.
- **Selección del análisis**: la persona pide explícitamente el análisis; no hay detección automática.
