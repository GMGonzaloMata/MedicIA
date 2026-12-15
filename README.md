# MedicIA

Plataforma web para que una clínica cargue estudios de electrocardiograma (ECG), los consulte y solicite análisis con modelos de inteligencia artificial. Sus resultados son **posibles hallazgos de apoyo**: no son diagnósticos ni reemplazan la revisión de un profesional.

MedicIA es el producto del Proyecto Integrador Final de Ingeniería en Sistemas de Información (Universidad de la Cuenca del Plata) de Gonzalo Mata y Luciano Aquino.

## Qué hace

- Ingreso de usuarios, selección de la clínica y vínculos entre personal, médicos y pacientes según su rol (especificaciones 002 y 012).
- Carga y consulta de ECG digitales (`.npz`, guardados en el formato propio `ecg1`) y de ECG en PDF compatibles, con rechazo de los archivos no admitidos (006 y 010).
- Visualización del trazado del estudio autorizado (007 y 014).
- Solicitud de un análisis y consulta del informe integrado y del historial del estudio (008, 010 y 014).
- Resultado con un corazón 3D y tres flechas, una por variable, cada una apuntando a su valor: con un `.npz`, las de EchoNext-Mini (cardiopatía estructural, FEVI ≤ 45 % y pared ≥ 13 mm); con un PDF, las de SHD, E022 y HVI. Un modelo que no devolvió resultado figura como «No disponible» y no se inventa su valor (016, 017 y 018).

### Modelos

El informe integrado reúne, sin combinarlos, los aportes disponibles de cada modelo, con su nombre y su versión:

| Modelo | Qué estima | Dónde corre |
|---|---|---|
| EchoNext-Mini | Probabilidades de posibles hallazgos de cardiopatía estructural (doce salidas), sobre estudios `ecg1` | Punto de inferencia de Amazon SageMaker (apagado por defecto) |
| E022 | Indicador experimental de fracción de eyección del ventrículo izquierdo (FEVI) reducida | Servicio HTTP aparte o, en la demostración, SageMaker (probado en la demostración con PDF) |
| SHD | Puntaje de investigación de cardiopatía estructural moderada o mayor, sobre ECG en PDF | Servicio local de `medicia-ml` (`shd-local/`) o, en la demostración, SageMaker |
| HVI | Puntaje de investigación de posible hipertrofia (pared del ventrículo izquierdo ≥ 13 mm), sobre ECG en PDF; no es un diagnóstico ni una medida de masa indexada | Servicio local de `medicia-ml` (`hvi-local/`) o, en la demostración, SageMaker (probado en la demostración con PDF) |

Ningún modelo está validado clínicamente con datos del Instituto. Los modelos se entrenan y empaquetan fuera de este repositorio.

## Requisitos

- Node.js 24 y npm.
- Docker Desktop, para la base PostgreSQL local (`docker-compose.yml`).
- Para las pruebas E2E, los navegadores de Playwright (`npx playwright install`).

No hace falta una cuenta de AWS para correr la aplicación en local: cada servicio externo tiene un adaptador simulado.

## Correr en local con adaptadores simulados

1. Instalar las dependencias:

   ```bash
   npm ci
   ```

2. Levantar la base local (escucha en `127.0.0.1:5433`):

   ```bash
   docker compose up -d
   ```

3. Crear `.env.local` en la raíz con, al menos, estas variables. No se versiona: no subas credenciales al repositorio.

   ```dotenv
   DATABASE_URL=postgresql://medicia:medicia@127.0.0.1:5433/medicia
   APP_BASE_URL=http://localhost:3000
   IDENTITY_PROVIDER=fake
   STUDY_STORAGE=fake
   MODEL_INFERENCE=fake
   INVITATION_MAILER=fake
   FAKE_MAIL_OUTBOX_FILE=.tmp/outbox.jsonl
   ```

   Cada adaptador se elige con su variable (`cognito`/`fake`, `s3`/`fake`, `sagemaker`/`fake`, `smtp`/`fake`) y no tiene valor por defecto: si falta, la aplicación se detiene con un mensaje.

4. Generar el cliente de Prisma y aplicar las migraciones:

   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

5. Cargar los datos de prueba (dos clínicas, personal, médicos y pacientes ficticios) y arrancar:

   ```bash
   npm run seed:demo
   npm run dev
   ```

   Con el proveedor de identidad simulado, cada cuenta de `scripts/seed-demo-clinic.ts` se registra en `http://localhost:3000` con su correo y el código de verificación `000000`.

### Límites del modo local

- Con `STUDY_STORAGE=fake` los estudios se guardan en memoria y se pierden al reiniciar.
- Con `MODEL_INFERENCE=fake` los resultados son simulados y deterministas: sirven para probar el recorrido, no para interpretar un ECG.
- La lectura de PDF necesita el extractor (`runtime/pdf-e022`, configurado con `PDF_EXTRACTION_ENDPOINT`), que se construye a partir de una imagen base de E022 que no está en este repositorio. Sin él, la carga de PDF no está disponible.
- SHD necesita el servicio local de `medicia-ml` (`SHD_INFERENCE_ENDPOINT`, con las huellas `SHD_MODEL_SHA256` y `SHD_PREPROCESSING_SHA256`). Ver `specs/013-modelo-shd-local/`.

## Comprobaciones

```bash
npm run check      # tipos, lint, pruebas unitarias y de integración con cobertura, y build
npm run test:e2e   # pruebas extremo a extremo en escritorio, tablet y móvil (Playwright)
```

Las pruebas de integración y E2E usan la base local y **vacían sus tablas**: no guardes ahí datos que quieras conservar. Las E2E arrancan su propio servidor con todos los adaptadores simulados; ninguna prueba usa AWS. La integración continua (`.github/workflows/ci.yml`) ejecuta las mismas comprobaciones en cada propuesta de cambio.

## Despliegue en AWS

La infraestructura se define con Terraform en `infra/`. Desplegar requiere **una cuenta de AWS propia**, un estado remoto propio y un archivo `tfvars` privado fuera del repositorio; los secretos se cargan a mano y nunca se versionan. Los puntos de inferencia de SageMaker cobran por hora mientras están encendidos.

- `infra/README.md`: organización, accesos y operación de la infraestructura.
- `infra/DEPLOY-DEMO.md`: despliegue de la aplicación en la EC2 de la demostración.
- `infra/DEPLOY-PDF-SHD.md`: incorporación de la lectura de PDF y de SHD a la demostración.
- `infra/DEPLOY-PDF-E022.md`: incorporación de E022 (posible FEVI reducida) a la demostración.
- `infra/DEPLOY-PDF-HVI.md`: incorporación de HVI (posible pared ≥ 13 mm) a la demostración.

Los comandos `terraform apply`, `destroy`, `import` y `state` los ejecuta solo el responsable del proyecto.

## Estructura

Monolito modular con Next.js, organizado con principios de arquitectura hexagonal:

```
src/app/            Pantallas, Server Actions y API (Next.js App Router)
src/modules/        Negocio por capacidad: tenants, users, studies, analyses y models
                    (cada uno con domain/, application/, infrastructure/ y composition.ts)
src/infrastructure/ Adaptadores comunes: base de datos, Cognito, S3 y SageMaker
prisma/             Esquema y migraciones de PostgreSQL
runtime/pdf-e022/   Extractor de la señal de un ECG en PDF
infra/              Terraform: módulos, entornos y guías de despliegue
tests/              Pruebas unitarias, de integración y E2E
specs/              Especificaciones por funcionalidad (Spec Kit)
memory/             Contexto, arquitectura, diseño y estándares del proyecto
odd/tasks/          Registros de trabajo y de calidad
```

El detalle está en `memory/architecture.md` y `memory/project-structure.md`.

## Repositorios complementarios

- [medicia-ml](https://github.com/GMGonzaloMata/medicia-ml): código de inferencia, imágenes y artefactos de los modelos (EchoNext-Mini, E022, SHD y HVI), y los servicios locales de E022, SHD y HVI.
- [Anonimizacion](https://github.com/luchoaquinopla/Anonimizacion): proceso de seudonimización de los estudios institucionales.
- [Prototipo-cardiol-gico-ECG](https://github.com/GMGonzaloMata/Prototipo-cardiol-gico-ECG): prototipo inicial (antecedente del producto).

## Licencia

Copyright (c) 2026 Gonzalo Mata y Luciano Aquino. Todos los derechos reservados. Ver [LICENSE](LICENSE).
