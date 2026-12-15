# Tareas

## Código (agente)

- [x] T001 `medicia-ml/shd/`: servidor con contrato de SageMaker, Dockerfile, script de empaquetado y pruebas
- [x] T002 Probar la imagen de SHD en local y comparar el puntaje con el actual
- [x] T003 App: adaptador de SHD por SageMaker y su selección, con pruebas
- [x] T004 App: `PDF_EXTRACTION_ALLOW_LOOPBACK` para extractor y trazado, con pruebas
- [x] T005 Terraform: repositorios ECR, rol y límites de SageMaker, entrada `shd` apagada, con pruebas
- [x] T006 Terraform: Docker y servicio del extractor en el host, permisos y variables; comprobar el tope de `user_data`
- [x] T007 Guía de despliegue en orden, con vuelta atrás
- [x] T008 `npm run check`, `terraform fmt`/`validate`/`test` y revisiones

## Despliegue (humanos)

- [X] T009 [Administrador] Aplicar `bootstrap`
- [X] T010 [Responsable] Crear los repositorios y el rol (`environments/dev`)
- [X] T011 [Responsable] Construir y subir las dos imágenes y `model.tar.gz`
- [X] T012 [Responsable] Construir el release de la app, subirlo y aplicar el plan del host
- [X] T013 [Responsable] Definir el plazo de conservación. Cerrada para la demo: solo usa datos sintéticos o anonimizados. El plazo se define antes de operar con pacientes reales (principio VI).
- [X] T014 [Responsable] Encender SHD, probar con el PDF y apagar
