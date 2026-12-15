# Quickstart: comprobar E022 en la demo

## Sin AWS (agente)

1. `npm run check` con la base de prueba levantada (`docker compose up -d --wait`).
2. `terraform fmt -check`, y `terraform validate` y `terraform test` en `infra/bootstrap`, `infra/environments/dev` e `infra/modules/demo-host`.

Esperado: todo en verde. El adaptador se prueba con un cliente falso: puntaje válido, rechazo, punto apagado, plazo vencido y respuesta inválida ([contrato](contracts/e022-inference.md)).

## En local con el modelo real (antes de desplegar)

Con la imagen verificada en `127.0.0.1` y la app configurada según `memory/architecture.md`: cargar un PDF compatible anonimizado, pedir el análisis y anotar el puntaje de E022. Es el valor de referencia para SC-001.

## En la demo (responsable)

Seguir `infra/DEPLOY-PDF-E022.md`. Después:

1. Con E022 apagado: el análisis publica SHD y E022 fallido (parcial).
2. Encendido: el puntaje difiere menos de 0,0001 del local y tarda menos de 2 minutos.
3. Apagado de nuevo: `aws sagemaker list-endpoints --region sa-east-1` no muestra `medicia-dev-e022`.
