# Quickstart: comprobar HVI

## Sin AWS (agente)

1. `npm run check` con la base de prueba levantada (`docker compose up -d --wait`).
2. `terraform fmt -check`, y `terraform validate` y `terraform test` en `infra/bootstrap`, `infra/environments/dev` e `infra/modules/demo-host`.

Esperado: todo en verde. Dominio: un informe con y sin `hvi` se lee; el componente se publica sin mezclarse. Adaptador: puntaje válido, rechazo (incluido `missing_sex`), punto apagado, plazo vencido y respuesta inválida ([contrato](contracts/hvi-inference.md)). Vista: «posible hipertrofia (pared ≥ 13 mm)», sin porcentaje ni diagnóstico.

## En local con el modelo real (antes de desplegar)

Con `pfg-hvi-sagemaker:pilot-1` en `127.0.0.1` (artefactos de `ModeloHVI` montados en `/opt/ml/model`) y la app configurada con `HVI_INFERENCE_ENDPOINT`: cargar un PDF compatible anonimizado, pedir el análisis y anotar el puntaje. Es el valor de referencia para SC-001.

## En la demo (responsable)

Seguir `infra/DEPLOY-PDF-HVI.md`. Después:

1. Con HVI apagado: el análisis publica los demás y HVI fallido (parcial).
2. Encendido: el puntaje difiere menos de 0,0001 del local y tarda menos de 2 minutos.
3. Apagado de nuevo: `aws sagemaker list-endpoints --region sa-east-1` no muestra `medicia-dev-hvi`.
