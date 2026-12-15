# Registro de las sesiones con asistentes de IA

Esta carpeta reúne transcripciones de Claude Code y Codex y resúmenes de sesiones sobre el desarrollo y la investigación de MedicIA. Acompaña la declaración de uso de IA del informe final del PIF.

## Qué contiene cada archivo

Cada archivo corresponde a una sesión, salvo el resumen de la corrección del informe, que reúne varias. El nombre indica la fecha, la herramienta o tipo de asistencia y un identificador corto. En las transcripciones:

- Se conservan los pedidos del usuario y las respuestas del asistente.
- De cada herramienta que usó el asistente (leer o editar un archivo, ejecutar un comando) queda solo una línea con su nombre. Su salida no se incluye.
- Las imágenes adjuntas y los resúmenes automáticos de conversaciones largas no se incluyen.

## Depuración

Antes de publicarlas se reemplazaron:

- credenciales, secretos y tokens: `[CLAVE_AWS]`, `[SECRETO]`, `[TOKEN]`, `[OCULTO]`;
- correos, números de documento y teléfonos: `[correo]`, `[DNI]`, `[TELEFONO]`;
- el ID de la cuenta de AWS y los identificadores de Cognito y RDS: `[ID_CUENTA]`, `[USER_POOL]`, `[CLIENT_ID]`, `[rds]`;
- las direcciones IP y el nombre del equipo: `[IP]`, `[equipo]`;
- las rutas personales del sistema de archivos: `~`.

Los nombres de clínicas, médicos y pacientes que aparecen son datos ficticios de la demostración (`scripts/seed-demo-clinic.ts`).

## Alcance

- Las transcripciones corresponden a las sesiones conservadas por Gonzalo Mata. Los resúmenes de Luciano Aquino se basan en conversaciones recuperadas y registros técnicos del proyecto.
- Cuando una sesión se retomó varias veces, se publica solo la versión más completa.
- Se excluyó una sesión en la que se mostraron variables de entorno en la consola. El incidente está registrado en `odd/tasks/global-quality.md` (L17 y L20).
- Las conversaciones originales con ChatGPT no se publican, porque no se comprobó que se puedan abrir sin iniciar sesión. En su lugar se incluyen los resúmenes de Luciano Aquino.

| Archivo | Herramienta | Tema |
|---|---|---|
| 2026-11-16_claude-code_4cd763bb.md | Claude Code | Variables que estima el modelo |
| 2026-11-16_codex_29a2d1ce.md | Codex | Paquete del modelo en medicia-ml |
| 2026-11-16_codex_4bd48d7f.md | Codex | Ubicación del paquete del modelo |
| 2026-11-17_claude-code_b98b81d3.md | Claude Code | Actualización de Next.js |
| 2026-11-18_claude-code_1f24c965.md | Claude Code | Preparación del entorno local |
| 2026-11-18_claude-code_6e0212ee.md | Claude Code | Preparación del entorno de medicia-ml |
| 2026-11-20_claude-code_050c5990.md | Claude Code | Entorno local y entradas del modelo |
| 2026-11-20_codex_1e28a943.md | Codex | Datos de entrada de EchoNext-Mini |
| 2026-11-23_claude-code_d2926dbc.md | Claude Code | Desarrollo del portal e infraestructura |
| 2026-11-25_claude-code_36e68763.md | Claude Code | Despliegue en AWS |
| 2026-11-26_claude-code_392289e8.md | Claude Code | Costos de AWS |
| 2026-11-26_claude-code_d44e49ed.md | Claude Code | Costos de AWS (otra rama de la sesión) |
| 2026-11-29_claude-code_ab50aab5.md | Claude Code | Integración de PDF y SHD |
| 2026-12-14_claude-code_5b36de8a.md | Claude Code | Revisión de ramas |

## Corrección del informe

- Las instrucciones del harness de corrección y los extractos de las sesiones de Luciano Aquino con Codex están en el repositorio [harness-doc](https://github.com/luchoaquinopla/harness-doc).
- Las sesiones de Gonzalo Mata con Claude Code se presentan en un [resumen con extractos textuales](2026-12-15_claude-code_mata-correccion-informe.md). No se publica la transcripción completa porque incluye datos personales.

## Resúmenes de Luciano Aquino

Cada resumen describe el pedido, la asistencia, las decisiones del autor y la evidencia de comprobación. Se excluyen datos de pacientes, credenciales, rutas personales y salidas de herramientas.

| Archivo | Herramienta | Tema |
|---|---|---|
| [2026-10-21_asistente-codigo_aquino-anonimizacion.md](2026-10-21_asistente-codigo_aquino-anonimizacion.md) | Asistente de código | Carga individual de PDF en el proceso de anonimización |
| [2026-11-20_chatgpt_aquino-fevi.md](2026-11-20_chatgpt_aquino-fevi.md) | ChatGPT | FEVI, ECGFounder e interpretación de E022 |
| [2026-11-21_chatgpt_aquino-cardiopatia-estructural.md](2026-11-21_chatgpt_aquino-cardiopatia-estructural.md) | ChatGPT | Modelo propio, comparación y seguimiento con MLflow |
