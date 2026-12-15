# Estructura de carpetas del proyecto

## Objetivo

Organizar la plataforma como un **monolito modular con Next.js full-stack**, siguiendo principios de arquitectura hexagonal y separación de responsabilidades. Esta estructura sirve de guía para Spec Kit y los agentes; no es necesario crear carpetas vacías.

## Estructura general

```
/
├── src/
│   ├── proxy.ts                   # Comprobación optimista de sesión (no consulta la base)
│   ├── app/                       # Next.js App Router
│   │   ├── _lib/                  # Cookie de sesión y contexto de acceso para pantallas y acciones
│   │   ├── (auth)/                # Pantallas de acceso
│   │   ├── (dashboard)/           # Pantallas de la plataforma
│   │   │   ├── studies/           # «Mis estudios» (paciente) y el visor `studies/[studyId]`
│   │   │   ├── patients/          # «Mis pacientes» y estudios de un paciente (médico)
│   │   │   └── _studies/          # Acciones, componentes y textos compartidos de las pantallas de estudios
│   │   └── api/v1/               # API REST (Route Handlers)
│   │
│   ├── components/                # Componentes visuales reutilizables
│   ├── modules/                   # Funcionalidades del negocio
│   │   ├── tenants/              # Clínicas, personal, pacientes, invitaciones y asignaciones
│   │   ├── users/                # Usuarios y perfiles
│   │   ├── studies/              # Estudios y archivos
│   │   ├── analyses/             # Solicitudes, estados y resultados
│   │   └── models/               # Catálogo y versiones de modelos
│   │
│   ├── infrastructure/            # Adaptadores e integraciones comunes
│   │   ├── database/             # Cliente Prisma compartido
│   │   └── aws/
│   │       ├── cognito/
│   │       ├── s3/
│   │       └── sagemaker/
│   │
│   └── shared/                 # Tipos y utilidades transversales
│       ├── types/
│       ├── utils/
│       ├── constants/
│       └── ...
│
├── infra/                         # Terraform: recursos de AWS (estado remoto, nunca en git)
│   ├── bootstrap/                 # Bucket del estado, rol de plan de CI, política del operador y políticas límite
│   ├── modules/identity/          # Grupo de usuarios de Cognito, cliente y usuario de la aplicación
│   ├── modules/model-artifacts/   # Bucket privado de artefactos de modelos
│   ├── modules/sagemaker-execution-role/  # Rol de ejecución de SageMaker con su límite de permisos
│   ├── modules/model-registry/    # Repositorio ECR con la imagen de inferencia de un modelo
│   ├── modules/model-endpoints/   # Catálogo de modelos; los puntos de inferencia nacen apagados
│   ├── modules/study-storage/     # Bucket privado de los estudios de ECG (sin versionado)
│   ├── environments/dev/          # Entorno de desarrollo (usa los módulos y define el catálogo)
│   └── README.md                  # Guía de uso y operación
├── scripts/                       # Utilidades que corre el responsable: seed:demo y studies:reconcile
├── prisma/                        # Esquema y migraciones de PostgreSQL
├── prisma.config.ts               # Conexión y rutas de Prisma
├── generated/prisma/              # Cliente generado de Prisma (ignorado por git)
├── docker-compose.yml             # PostgreSQL local para probar y para las pruebas de integración
├── tests/                         # Pruebas unitarias, de integración y E2E
├── memory/                        # Contexto estable del proyecto
│   ├── platform-context.md
│   ├── architecture.md
│   ├── project-structure.md
│   ├── design-patterns.md
│   ├── design.md
│   └── coding-standards.md
├── specs/                         # Especificaciones por funcionalidad
├── .specify/                      # Configuración de Spec Kit
├── .claude/                       # Skills, subagentes, permisos y hooks de Claude Code
├── .agents/                       # Skills de Codex y criterios de los revisores
├── .codex/                        # Subagentes, reglas, permisos y hooks de Codex
├── .github/                       # Integración continua (workflows: ci.yml e infra.yml)
├── scripts/agent-hooks/           # Hooks compartidos por los agentes
└── AGENTS.md                      # Instrucciones generales para agentes
```

## Estructura interna de un módulo (arquitectura hexagonal)

```
src/modules/studies/
├── domain/                  # Entidades y reglas de negocio
├── application/
│   ├── use-cases/           # Casos de uso
│   └── ports/               # Interfaces de entrada y salida
│       ├── in/
│       └── out/
├── infrastructure/
│   ├── repositories/        # Implementaciones con Prisma
│   └── adapters/            # Integraciones con servicios externos
└── composition.ts           # Conecta los casos de uso con sus implementaciones
```

- **Domain:** contiene las entidades, objetos de valor y reglas de negocio.
- **Application:** define los casos de uso y los puertos de entrada y salida.
- **Infrastructure:** implementa los adaptadores que conectan la aplicación con tecnologías externas.
- **Composition:** entrega los casos de uso ya conectados con sus implementaciones; `app/` los obtiene desde este archivo.
- **Regla de dependencias:** el dominio no depende de las capas externas; los adaptadores dependen de los contratos definidos en el núcleo.

## Reglas de organización

- **`app/`** contiene rutas, layouts, Server Components, Server Actions y Route Handlers; no concentra lógica de negocio.
- **`modules/`** organiza el negocio por capacidades. Los casos de uso coordinan operaciones; el dominio no depende de Next.js, Prisma ni SDK de AWS.
- **`infrastructure/`** contiene integraciones compartidas. Los adaptadores específicos de un módulo pueden permanecer dentro de ese módulo.
- **Cookies y redirecciones** viven solo en `src/app/` (Server Actions, Route Handlers y `_lib/`). Los módulos no importan `next/*`: reciben y devuelven datos simples.
- **Prisma** se reutiliza mediante un cliente compartido por proceso; las consultas del negocio se encapsulan donde corresponda.
- **Multi-tenancy:** toda operación sensible valida la clínica autorizada. No se confía en el `tenant_id` enviado por el cliente.
- **Visor de la onda (007):** el caso de uso `get-study-waveform` y `domain/ecg-leads.ts` (nombres de las derivaciones y separación de la onda) viven en el módulo `studies`. La pantalla está en `src/app/(dashboard)/studies/[studyId]/`; sus componentes en `_studies/_components/viewer/` (`study-viewer` es el único componente con estado) y su lógica pura —ventana de zoom, trazo, teclas y reductor— en `_studies/_lib/`, para probarla sin DOM.
- **Análisis (008):** el módulo `src/modules/analyses/` tiene los casos de uso (pedir, listar, abrir y saber si hay uno en curso), el puerto `ModelInference` con los adaptadores `sagemaker-model-inference.ts` y `fake-model-inference.ts`, el adaptador `study-source.ts` que recibe las funciones de `studies` desde la composición, y el repositorio de Prisma. El cliente de SageMaker y su configuración están en `src/infrastructure/aws/sagemaker/`. La pantalla es la sección «Análisis» de `src/app/(dashboard)/studies/[studyId]/`, con sus componentes en `_studies/_components/analysis/`, la acción `request-analysis.ts` y los textos en `_lib/analysis-messages.ts` y `_lib/findings-labels.ts`. Variables de entorno: `MODEL_INFERENCE` (`sagemaker` o `fake`, sin valor por defecto), `SAGEMAKER_ENDPOINT_NAME` y `AWS_REGION` para el real, y `FAKE_MODEL_DELAY_MS` (por defecto 1500) para el simulado.
- **Administración de la clínica (012):** el módulo `src/modules/tenants/` tiene el dominio (normalización de correos y documentos, roles, invitaciones, código de vinculación, política de intentos, ciclo de vida de los miembros), los casos de uso (invitar, reenviar, anular, aceptar, listar personal; registrar, listar y asignar pacientes, regenerar el código, vincular la cuenta; desactivar, reactivar, terminar asignaciones y consultar la disponibilidad del médico), los puertos y los repositorios de Prisma, y los adaptadores de correo (`fake` y, pendiente, `smtp`) y de secretos. Las pantallas viven en `src/app/(dashboard)/clinic/` (`staff` y `patients`, con sus `_actions/`, `_components/` y `_lib/`), `invitation/[token]/` y `link-patient/`. El actor administrador se arma en `src/app/_lib/clinic-admin-actor.ts` (capa `app/`), y las acciones de administración pasan todas por `authorizeClinicAdmin()` en `clinic/_lib/action-support.ts`. Las pruebas están en `tests/unit/modules/tenants/`, `tests/integration/tenants/` y `tests/e2e/clinic-*.spec.ts`; los repositorios en memoria, en `tests/support/in-memory/`.
- **Estudios (006):** el módulo `src/modules/studies/` tiene los casos de uso (subir, listar, eliminar, conciliar), el lector de `.npz`, el formato guardado `ecg1` y los repositorios de Prisma. El mapeo del contexto de acceso al actor de estudios vive en `src/app/_lib/study-actor.ts` (capa `app/`), para que el módulo no importe tipos de `users`. `STUDY_STORAGE` (`s3` o `fake`, sin valor por defecto) elige el almacenamiento.
- **Informe integrado (010 y 013):** en `src/modules/analyses/infrastructure/adapters/`, `raw-ecg-http.ts` tiene el cuerpo y el transporte compartidos, `http-raw-ecg-inference.ts` (E022) y `http-shd-inference.ts` (SHD) sus adaptadores HTTP, `e022-contract.ts` y `shd-contract.ts` sus huellas y esquemas, y `create-raw-ecg-inference.ts` combina los configurados. Variables: `E022_*`, `SHD_INFERENCE_ENDPOINT`, `SHD_MODEL_SHA256`, `SHD_PREPROCESSING_SHA256` y, para HVI (017), `HVI_INFERENCE_ENDPOINT`, `HVI_MODEL_SHA256`, `HVI_PREPROCESSING_SHA256` (adaptadores `http-hvi-inference.ts` y `sagemaker-hvi-inference.ts`, contrato en `hvi-contract.ts`). Los servicios locales de SHD y HVI viven en `medicia-ml`, en `shd-local/` y `hvi-local/`.
- **Trazado e historial de PDF (014):** la imagen del trazado la genera el extractor (`runtime/pdf-e022`, `/render`) y la entrega `get-study-trace-image` (módulo `studies`) tras autorizar; reemplaza al gráfico de derivaciones y el original no llega al navegador. El historial del informe integrado sale de `list-integrated-analyses` (módulo `analyses`), sin resultados.
- **PDF y SHD desplegados (015):** en la demo, SHD se invoca con sagemaker-shd-inference.ts (SHD_SAGEMAKER_ENDPOINT_NAME) y el extractor corre en la EC2, solo en loopback (PDF_EXTRACTION_ALLOW_LOOPBACK). Guía: infra/DEPLOY-PDF-SHD.md. E022 usa el mismo camino con sagemaker-e022-inference.ts (E022_SAGEMAKER_ENDPOINT_NAME); lo común de ambos está en sagemaker-raw-ecg.ts y el contrato de respuesta de cada uno en e022-contract.ts y shd-contract.ts. Guía: infra/DEPLOY-PDF-E022.md. HVI usa el mismo camino con sagemaker-hvi-inference.ts (HVI_SAGEMAKER_ENDPOINT_NAME). Guía: infra/DEPLOY-PDF-HVI.md.
- **Corazón con tres flechas (018):** en `src/app/(dashboard)/_studies/_components/analysis/`, `analysis-heart.tsx` dibuja el corazón 3D y `structural-heart-card.tsx` lo rodea con una flecha por variable (con un `.npz`, las tres de EchoNext-Mini; con un PDF, SHD, E022 y HVI, desde `unified-report.tsx`). Las flechas aparecen desde 30 rem de ancho del contenedor. El aviso de modelo de investigación sin calibrar está una sola vez, arriba del bloque de modelos propios.
- **Modelos ML:** su entrenamiento y código Python/PyTorch viven en un proyecto o espacio de ML separado: el repositorio `medicia-ml` (GitHub `GMGonzaloMata/medicia-ml`), que construye la imagen de inferencia y arma el artefacto de cada modelo. Esta aplicación consume inferencia mediante el adaptador de SageMaker y referencia la imagen y el artefacto por versión.
- **Tests:** todas las pruebas viven en `tests/`: unitarias en `tests/unit/` (replicando la estructura de `src/`), de integración en `tests/integration/` y E2E en `tests/e2e/`. Los archivos de apoyo compartidos van en `tests/support/`. Excepción: las pruebas de Terraform (`.tftest.hcl`) viven en la carpeta `tests/` de su módulo o raíz dentro de `infra/`, porque `terraform test` solo lee pruebas dentro del directorio de su configuración.
- Evitar dependencias circulares, duplicación de lógica y nuevas abstracciones sin una necesidad concreta.

La estructura puede evolucionar, pero cualquier cambio relevante debe mantenerse coherente con `memory/architecture.md`.
