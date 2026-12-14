# Sesión de Claude Code — 2026-12-14

Transcripción depurada: se conservan los pedidos y las respuestas; de cada herramienta se indica solo su uso, sin la salida. Se reemplazaron datos personales, credenciales y rutas locales.

**Usuario:**

Buenas, en esta rama que se trabajó?

- _Herramienta: Bash — Inspect branch state, commits and diff_
- _Herramienta: Bash — Show each commit's message and changed files_
**Asistente:**

Estás en la rama **`feat/integraciónModeloLocal`**, sincronizada con `origin`. Tiene 4 commits por encima de `main` (que termina en el merge del PR #13):

**1. `78f3216` feat(analisis): SHD local en el informe integrado de ECG en PDF** (spec `013-modelo-shd-local`)
- Agrega el modelo de cardiopatía estructural (SHD) al análisis integrado del ECG en PDF.
- Backend: se crea el adaptador `http-shd-inference.ts` y se saca la lógica HTTP común a `raw-ecg-http.ts`. También se amplía el dominio `unified-report.ts` y el caso de uso `request-integrated-analysis`.
- UI: nueva `structural-heart-card.tsx` y cambios en `unified-report.tsx` y `analysis-heart.tsx`.
- Tests unitarios y de integración para todo lo anterior.

**2. `6d97e20` feat(estudios): trazado del PDF como imagen, historial de análisis y SHD con corazón** (spec `014-trazado-pdf-historial`)
- El trazado del PDF se muestra como imagen renderizada: el extractor Python (`runtime/pdf-e022/extractor.py`) la genera y la app la pide con `http-pdf-trace-renderer.ts` y el caso de uso `get-study-trace-image`. Reemplaza al viejo `pdf-study-viewer.tsx`.
- Agrega el historial de análisis integrados (`list-integrated-analyses` e `integrated-history.tsx`).
- Corrige `modal-dialog.tsx`.

**3. `aa3d318` feat(infra): preparar la lectura de PDF y SHD para producción** (spec `015-pdf-shd-produccion`)
- Terraform: el host de la demo levanta el extractor como servicio systemd (`medicia-extractor.service`). También hay cambios en los boundaries de IAM, en el rol de SageMaker y en las variables de `dev`, con sus tests `.tftest.hcl`.
- App: nuevo adaptador `sagemaker-shd-inference.ts`, con el contrato SHD separado en `shd-contract.ts`, así en producción el SHD corre en SageMaker.
- Guía nueva en `infra/DEPLOY-PDF-SHD.md`.

**4. `9359fdb` docs(deploy): ajustes a la documentación del deploy y a `build-demo-release.sh`**

**Cambio sin commitear:** en [src/app/layout.tsx](src/app/layout.tsx) se agregó un `<script>` que carga `http://localhost:3001/widget.js` con `data-site="prueba_local_1234567890"` y `data-role="admin"`, además de un cambio de formato en `description`. Parece una prueba local de un widget. No conviene commitearlo así: apunta a localhost por HTTP y en producción no va a funcionar o va a cargar algo que no corresponde.

**Usuario:**

okey, entonces agrega que el modelo de echonext pueda leer el pdf? o que?

- _Herramienta: Bash — Read SHD spec and EchoNext mentions_
- _Herramienta: Bash — Check which models run on PDF studies_
**Asistente:**

No, es otra cosa. **EchoNext-Mini sigue sin leer el PDF.** En esta rama se sumó un **modelo nuevo, SHD**, y ese modelo es el que analiza los PDF.

Cómo queda:

- **Lectura de PDF:** ya existía antes de esta rama. El extractor `runtime/pdf-e022` saca la señal y las mediciones del PDF, y con eso corría el modelo E022 en el análisis integrado.
- **SHD (lo nuevo):** es un modelo de cardiopatía estructural moderada o mayor. Combina la señal del ECG con seis variables de cabecera del PDF. Se agregó como un componente más del análisis integrado, al lado de E022.
- **EchoNext-Mini:** no cambia y sigue funcionando solo con estudios `ecg1`. En los PDF figura explícitamente como no disponible porque su preprocesamiento para PDF no está verificado ([create-raw-ecg-inference.ts:46](src/modules/analyses/infrastructure/adapters/create-raw-ecg-inference.ts#L46)).
- **Origen de SHD:** viene del ecosistema EchoNext (la spec cita sus métricas internas: AP 0,803 y AUROC 0,833). Por eso puede confundirse, pero es un modelo aparte, con su propio endpoint.

Además, la rama hace esto:

1. **Sección «Cardiopatía estructural» en el informe:** muestra el puntaje de SHD y, si lo hay, el indicador `shd` de EchoNext-Mini. Van al mismo nivel, cada uno con su modelo de origen, sin combinarse.
2. **Trazado del PDF:** se muestra como imagen renderizada por el extractor.
3. **Historial de análisis integrados** del estudio.
4. **Producción:**
   - SHD corre en SageMaker, igual que EchoNext-Mini.
   - El extractor de PDF corre como servicio en la EC2 de la demo.
   - Los cambios de Terraform vienen con su guía en `infra/DEPLOY-PDF-SHD.md`.

**Usuario:**

que hace shd local, no me queda claro

- _Herramienta: Bash — Read SHD local quickstart and contract_
**Asistente:**

"SHD local" es el nombre de la **primera etapa** de integración del modelo SHD (spec `013-modelo-shd-local`). El "local" no habla de lo que hace el modelo sino de **dónde corría** en esa etapa: en tu máquina, como un servicio aparte, sin SageMaker ni producción.

**Qué hace el modelo SHD**

Estima la probabilidad de una **posible cardiopatía estructural moderada o mayor** a partir de un ECG. Para eso usa dos cosas:
- la señal de las 12 derivaciones, a 500 Hz;
- seis datos de cabecera: edad, sexo, frecuencia ventricular, PR, QRS y QTc.

Devuelve un puntaje entre 0 y 1, que la app muestra como porcentaje con el corazón y la barra. Es un resultado de investigación: no está calibrado, no tiene umbral de alerta y no es un diagnóstico.

**Recorrido en local**

1. Subís un ECG en PDF y pedís el análisis integrado.
2. El extractor (`127.0.0.1:18081`) lee el PDF y saca la señal y las mediciones.
3. La app le manda eso al servicio SHD (`127.0.0.1:18082`, `POST /invocations`). Solo viajan números: no va el PDF ni datos que identifiquen al paciente o a la clínica.
4. El servicio responde con el puntaje, la lista de variables que faltaban y los hashes del modelo, que la app verifica.
5. El puntaje aparece en el informe, en la sección «Cardiopatía estructural».

El servicio SHD **no está en este repo**: viene del paquete `SHD-modelo-congelado-local`. En el repo está solo el adaptador que lo llama ([http-shd-inference.ts](src/modules/analyses/infrastructure/adapters/http-shd-inference.ts)).

**Cómo pasa a producción**

La etapa siguiente de la misma rama (spec 015) mueve ese mismo modelo a un endpoint de SageMaker. El código elige uno u otro según las variables de entorno ([create-raw-ecg-inference.ts:24](src/modules/analyses/infrastructure/adapters/create-raw-ecg-inference.ts#L24)):
- con `SHD_INFERENCE_ENDPOINT` usa el servicio local por HTTP;
- con `SHD_SAGEMAKER_ENDPOINT_NAME` usa SageMaker;
- si están las dos, no usa ninguna.

**Qué se probó**

Según el quickstart, el 2026-11-29 se probó con un solo PDF anonimizado del instituto y anduvo: tardó 4,6 s y el puntaje coincidió con el script original del modelo. Quedó sin probar con otros PDF del instituto, y SHD no tiene prueba e2e.

**Usuario:**

ya se, yo tengo en sagemaker el modelo de echonext-mini y el modelo de shd. que se diferencia uno del otro?

- _Herramienta: Bash — Find EchoNext-Mini docs and adapters_
- _Herramienta: Bash — Read EchoNext-Mini adapter, findings and spec_
**Asistente:**

Los dos miran cardiopatía estructural, pero difieren en qué devuelven, qué datos reciben y con qué tipo de estudio corren.

| | **EchoNext-Mini** | **SHD** |
|---|---|---|
| **Qué devuelve** | 12 probabilidades: 11 hallazgos puntuales más el compuesto `shd` (que al menos uno esté presente) | **Un solo puntaje**: posible cardiopatía estructural moderada o mayor |
| **Hallazgos** | FEVI ≤ 45 %, pared del VI ≥ 13 mm, estenosis aórtica, insuficiencias aórtica, mitral, tricuspídea y pulmonar, disfunción del VD, derrame pericárdico, PSAP ≥ 45, TR máx ≥ 3,2 y el compuesto `shd` ([findings.ts](src/modules/analyses/domain/findings.ts)) | No desglosa: es una sola respuesta global |
| **Señal de entrada** | 2.500 × 12: **250 Hz**, 10 s, ya filtrada y normalizada | 12 × 5.000: **500 Hz**, 10 s, en µV, con una máscara de muestras observadas |
| **Variables** | 7, estandarizadas: sexo, edad, frecuencia ventricular, **frecuencia auricular**, PR, QRS y QTc. No acepta faltantes | 6, sin estandarizar: edad, sexo, frecuencia ventricular, PR, QRS y QTc. **Acepta `null`** y devuelve cuáles faltaron |
| **Tipo de estudio** | Solo `ecg1`: el formato del dataset de PhysioNet, ya preprocesado | **Solo PDF**, con la señal y las mediciones que saca el extractor |
| **Cómo lo llama la app** | `sagemaker-model-inference.ts` (spec 005/006) | `sagemaker-shd-inference.ts`, como parte del análisis integrado (spec 013/015) |

**Por qué existen los dos**

- EchoNext-Mini necesita la entrada preprocesada igual que en su dataset. Su preprocesamiento desde un PDF no está verificado, por eso en el análisis integrado de un PDF figura como no disponible.
- SHD sí acepta lo que sale del PDF: trabaja a 500 Hz, tolera derivaciones incompletas y variables faltantes. Es el que hace posible un resultado de cardiopatía estructural sobre los PDF del instituto.

**Cómo se muestran juntos**

El `shd` compuesto de EchoNext-Mini y el puntaje de SHD van en la misma sección del informe, al mismo nivel y cada uno con su modelo de origen. No se combinan ni se comparan, porque son escalas distintas. En la práctica casi nunca aparecen los dos en el mismo estudio: uno corre con `ecg1` y el otro con PDF.

**Usuario:**

osea son dos modelos distintos, que predicen cardiopatia estructural ambos?

**Asistente:**

Sí, son dos modelos distintos y los dos predicen cardiopatía estructural, pero no de la misma manera:

- **EchoNext-Mini** estima 11 hallazgos puntuales (FEVI baja, valvulopatías, derrame pericárdico, etc.) y además un compuesto, `shd`, que significa "al menos uno de esos 11 está presente". La cardiopatía estructural es una de sus 12 salidas, pero el modelo da más detalle.
- **SHD** solo estima eso: un puntaje de posible cardiopatía estructural **moderada o mayor**, sin desglose.

Aunque los dos hablen de "cardiopatía estructural", el criterio no es exactamente el mismo: el compuesto de EchoNext-Mini se arma desde sus 11 hallazgos y SHD apunta a "moderada o mayor". Además usan entradas distintas (250 Hz preprocesado contra 500 Hz extraído del PDF). Por eso los dos números no son comparables entre sí y la app los muestra separados, cada uno con su origen.

**Usuario:** [imagen adjunta omitida]

**Usuario:**

me dice esto cuando quiero mergear:

**Asistente:**

Ese cartel es solo una **advertencia**, no bloquea el merge. Aparece porque el nombre de la rama tiene un carácter fuera de ASCII: la **ó** de `integración`, que GitHub muestra como `\u00f3`. GitHub avisa de esto porque a veces se usan caracteres Unicode parecidos para disfrazar nombres de ramas. Acá la ó la pusiste vos, así que no hay nada raro.

Podés mergear igual. El botón de merge está más abajo en la pestaña Conversation, y el cartel de "Try the Overview page" lo cerrás con "Not now".

Si no querés que aparezca más, renombrá la rama a algo sin tilde, como `feat/integracion-modelo-local`. La forma más simple es desde GitHub: **Code → Branches → ✏️ al lado de la rama**. Ese renombre actualiza el PR solo. Después, en tu máquina:

```
git branch -m feat/integracion-modelo-local
git fetch origin
git branch -u origin/feat/integracion-modelo-local
```

Para próximas ramas conviene usar solo ASCII, sin tildes ni ñ, porque algunas herramientas de CI o de terminal en Windows se llevan mal con esos caracteres.

Ojo con una cosa antes de mergear: el `<script>` de `localhost:3001/widget.js` en [src/app/layout.tsx](src/app/layout.tsx) no está commiteado, así que no va en el PR. Revisá que siga así.

**Usuario:**

esta bien que aparezca el id de mi cuenta ahi? 


```powershell
$cuenta = "[ID_CUENTA]"
$registro = "$cuenta.dkr.ecr.sa-east-1.amazonaws.com"
$ml = "C:\Facultad\MedicIA-ml\shd-local"
```

- _Herramienta: Bash — Find account ID occurrences and repo visibility_
**Asistente:**

No es grave. **El ID de una cuenta de AWS no es un secreto.** AWS lo aclara en su documentación: sin credenciales, con el ID solo no se puede entrar a la cuenta ni hacer nada en ella. Lo que nunca tiene que aparecer en el repo son las claves de acceso (`AKIA...`), los secret keys, los tokens o el `.env`.

Además, ese archivo no es el único lugar donde está. El ID ya figura en muchos archivos que están en `main`:
- [infra/README.md](infra/README.md), unas 20 veces;
- [infra/DEPLOY-DEMO.md](infra/DEPLOY-DEMO.md);
- `backend.tf` y `variables.tf` de bootstrap;
- varios tests `.tftest.hcl`, donde aparece decenas de veces.

Sacarlo solo de `DEPLOY-PDF-SHD.md` no cambia nada.

**Riesgo real, que es bajo:**
- Con el ID, alguien puede adivinar los nombres de tus buckets, porque terminan en `-[ID_CUENTA]`. Eso no importa si están privados y con el bloqueo de acceso público activo, que según el README es así.
- También le sirve a alguien para armar un phishing más creíble o para enumerar recursos o roles.

**Si el repo es público y preferís no exponerlo**, la limpieza sería esta:
- En la documentación, usar un placeholder como `<ACCOUNT_ID>`, o en PowerShell `$cuenta = (aws sts get-caller-identity --query Account --output text)`.
- En Terraform, tomarlo de `data "aws_caller_identity"` en vez de escribirlo a mano.
- Igual va a seguir en el historial de git. Borrarlo de ahí implica reescribir la historia, y por un dato que no es secreto no vale la pena.

No pude ver si el repo es público o privado porque `gh` no está instalado acá. Si es privado, dejalo como está.

**Usuario:**

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracion-modelo-local)
$ git fetch origin
From https://github.com/GMGonzaloMata/MedicIA
 * [new branch]      feat/integracionModeloLocal -> origin/feat/integracionModeloLocal

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracion-modelo-local)
$ git branch -u origin/feat/integracion-modelo-local
fatal: the requested upstream branch 'origin/feat/integracion-modelo-local' does not exist
hint:
hint: If you are planning on basing your work on an upstream
hint: branch that already exists at the remote, you may need to
hint: run "git fetch" to retrieve it.
hint:
hint: If you are planning to push out a new local branch that
hint: will track its remote counterpart, you may want to use
hint: "git push -u" to set the upstream config as you push.
hint: Disable this message with "git config set advice.setUpstreamFailure false"

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracion-modelo-local)
$

**Asistente:**

El error sale porque en GitHub renombraste la rama como **`feat/integracionModeloLocal`** (sin guiones, en camelCase), y localmente la renombraste como `feat/integracion-modelo-local`. Los nombres no coinciden, por eso git no encuentra `origin/feat/integracion-modelo-local`.

Lo más prolijo es que la rama local se llame igual que la remota:

```
git branch -m feat/integracionModeloLocal
git branch -u origin/feat/integracionModeloLocal
git fetch --prune
```

El `--prune` borra la referencia vieja `origin/feat/integraciónModeloLocal`, la que tenía tilde y ya no existe en GitHub.

Después corré `git status -sb`. Tendría que mostrar `## feat/integracionModeloLocal...origin/feat/integracionModeloLocal`, sin commits adelante ni atrás.

**Usuario:**

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracion-modelo-local)
$ git branch -m feat/integracionModeloLocal

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracionModeloLocal)
$ git branch -u origin/feat/integracionModeloLocal
branch 'feat/integracionModeloLocal' set up to track 'origin/feat/integracionModeloLocal'.

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracionModeloLocal)
$ git fetch --prune
From https://github.com/GMGonzaloMata/MedicIA
 - [deleted]         (none)     -> origin/feat/integraciónModeloLocal

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracionModeloLocal)
$

- _Herramienta: Bash — Verify branch tracking status_
**Asistente:**

Listo, la rama quedó bien:

- La rama local `feat/integracionModeloLocal` sigue a `origin/feat/integracionModeloLocal`, sin commits adelante ni atrás.
- La referencia vieja con tilde se borró.
- El PR #14 ya apunta a la rama nueva, así que el aviso de caracteres ocultos no debería aparecer más.

Ya podés mergear. El cambio del widget en `layout.tsx` sigue sin commitear y no entra en el PR.

**Usuario:**

dame un mensaje para el commit

- _Herramienta: Bash — Show pending changes to commit_
- _Herramienta: Bash — Check if removed variables are still used_
**Asistente:**

```
docs(deploy): quitar el ID de la cuenta de AWS de la guía de PDF y SHD
```

Ojo: al borrar ese bloque, también se borró la definición de `$registro`, `$ml` y `$cuenta`, y la guía las sigue usando en las líneas 28 a 58. Si querés que siga funcionando sin dejar el ID escrito, reemplazá el bloque por `$cuenta = (aws sts get-caller-identity --query Account --output text)` y dejá las otras dos variables como estaban.

**Usuario:**

lo cambié a feat/integracion-modelo-local

- _Herramienta: Bash — Check branch rename and remote tracking_
**Asistente:**

En GitHub ya figura `origin/feat/integracion-modelo-local`, pero tu rama local todavía se llama `feat/integracionModeloLocal` y sigue a la remota vieja, que ya no existe. Para alinearla, corré:

```
git branch -m feat/integracion-modelo-local
git branch -u origin/feat/integracion-modelo-local
```

El `git fetch --prune` ya lo corrí yo, así que la referencia remota vieja está borrada. Después de los dos comandos, `git status -sb` tendría que mostrar `## feat/integracion-modelo-local...origin/feat/integracion-modelo-local`.

**Usuario:**

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracionModeloLocal)
$ git branch -m feat/integracion-modelo-local

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracion-modelo-local)
$ git branch -u origin/feat/integracion-modelo-local
branch 'feat/integracion-modelo-local' set up to track 'origin/feat/integracion-modelo-local'.

gonza@[equipo] MINGW64 /c/Facultad/MedicIA/medicia (feat/integracion-modelo-local)

- _Herramienta: Bash — Verify branch tracking status_
**Asistente:**

Listo: tu rama local se llama `feat/integracion-modelo-local`, sigue a `origin/feat/integracion-modelo-local` y no tiene commits adelante ni atrás.

Te queda pendiente el cambio en `infra/DEPLOY-PDF-SHD.md`. Si lo commiteás así, la guía queda rota: el bloque que borraste definía `$cuenta`, `$registro` y `$ml`, y los pasos siguientes los siguen usando.

**Usuario:** [imagen adjunta omitida]

**Usuario:**

este falló acá

- _Herramienta: Bash — Read CI workflow that runs terraform plan_
- _Herramienta: Bash — Inspect dev variables and main.tf changes_
- _Herramienta: Bash — Read model catalog and deploy docs on variables_
- _Herramienta: Bash — Check plan role permissions for SageMaker and ECR_
**Asistente:**

No hace falta preocuparse por las 29 destrucciones del plan: no destruye nada, es de solo lectura. Lo que importa es que la causa del `exit code 1` no aparece en la parte del log que mandaste.

**Por qué propone destruir 29 recursos**

El job corre `terraform plan` sin tu tfvars privado, que no está en el repo y el CI no lo tiene. Sin ese archivo, `var.demo.enabled` vale `false` por defecto y Terraform concluye que la demo entera (red, host, base, etc.) "no está en la configuración". Por eso aparece `because module.demo_network[0] is not in configuration`. La guía misma lo advierte: "sin el tfvars, el plan propone destruirla". Es una limitación del CI, no algo que vaya a pasar.

**La causa real del fallo**

Un plan que solo muestra destrucciones termina con código 0, así que tiene que haber un `Error:` en otra parte del log. Terraform lo escribe por stderr y en Actions suele quedar mezclado más arriba, en general antes del plan o junto a la frase "Terraform planned the following actions, but then encountered a problem". Buscá `Error` en el cuadro **Search logs** y pasame lo que aparezca, así vemos si es un permiso del rol de plan, una validación u otra cosa.

**Ojo con el costo**

En los outputs, el plan quita `"medicia-dev-shd"` de `enabled_endpoint_names`. Eso significa que en AWS **el endpoint de SHD está encendido**, mientras que el código commiteado dice `enabled = false`. Mientras siga prendido cobra 0,089 USD por hora. Si no lo estás usando, apagalo con el procedimiento de la guía (`enabled = false`, y después plan y apply con tu tfvars de la demo). Si lo dejaste prendido a propósito para la demo, está bien, pero tenelo en cuenta.

**Usuario:**

entonces no me preocupo porque el plan solo lectura falle?

**Asistente:**

Del todo no. El job tiene dos cosas distintas y solo una se puede ignorar:

- **Las 29 destrucciones**: esas sí, olvidate. El CI no tiene tu tfvars, así que siempre va a ver la demo como apagada, y el plan no aplica nada.
- **El `exit code 1`**: todavía no sabemos qué lo causa. Puede ser algo sin consecuencias, como un permiso de lectura que le falta al rol del CI para algún recurso nuevo (los repos de ECR de `shd` o `pdf-extractor`, el endpoint de SHD). También puede ser un error real en el Terraform de este PR, por ejemplo una validación que falla o una referencia rota. En ese segundo caso, el próximo `plan` que corras con tu tfvars también va a fallar.

Las comprobaciones estáticas pasaron, y ahí corren `validate`, `tflint` y los tests. Eso hace menos probable que el código esté roto, pero no lo descarta.

Antes de mergear, buscá `Error` en los logs de ese job, o corré localmente `terraform -chdir=infra/environments/dev plan -var-file='<demo.tfvars>'`. Si el plan local pasa limpio, el fallo es del entorno del CI y podés mergear tranquilo. Pasame la línea del error y te digo cuál de los dos casos es.

**Usuario:**

esto me dice copilot 


I’m tracing the failed step and the final error lines now.


Thought and used 4 tools
The plan produced a destroy diff but needs the exact command/exit cause. I’m checking the earlier Plan-step lines.


Thought and used 10 tools
The Plan step failed after terraform plan returned exit code 1. The plan shows a serious drift: “Plan: 0 to add, 0 to change, 29 to destroy.” It looks like a code/configuration problem rather than an infrastructure outage.

The likely fix is to review the configuration/state change causing those 29 deletions in infra.yml. I can work through the full fix if you’d like.

**Asistente:**

Copilot no encontró la causa: dice que el plan "returned exit code 1" pero no muestra ningún `Error:` concreto. Además se equivoca en una cosa importante: **`terraform plan` no falla por proponer destrucciones**. Este job lo corre sin `-detailed-exitcode`, así que un plan con 29 destrucciones termina con código 0. El 1 tiene que venir de un error aparte.

Tampoco hay ningún "drift serio". Esas 29 destrucciones son la demo vista sin tu tfvars, como hablamos antes. Si le pedís a Copilot que lo "arregle", lo más probable es que toque la configuración para que el plan del CI coincida con un estado sin demo. Eso sí sería peligroso: el próximo `apply` con ese código destruiría la demo de verdad. **No aceptes ese fix.**

Para encontrar la causa real, hacé una de estas dos cosas:

1. En el job, expandí también el paso **"Inicializar el entorno de desarrollo"** y buscá `Error` en **Search logs**. Si aparece una línea tipo `Error: ... AccessDenied ...` o `Error: Invalid value for variable`, pasámela.
2. O corré el plan en tu terminal con tu tfvars:
   ```
   terraform -chdir=infra/environments/dev plan -var-file='<demo.tfvars>'
   ```
   Si termina limpio y sin destrucciones de RDS, Cognito o buckets, el fallo es solo del entorno del CI (credenciales, permisos o falta de variables) y no del código del PR.

**Usuario:**

12s
Run terraform -chdir=infra/environments/dev init -input=false
Initializing modules...
- shd_registry in ../../modules/model-registry
- model_registry in ../../modules/model-registry
- identity in ../../modules/identity
- sagemaker_execution_role in ../../modules/sagemaker-execution-role
- study_storage in ../../modules/study-storage
- extractor_registry in ../../modules/model-registry
- model_artifacts in ../../modules/model-artifacts
- model_endpoints in ../../modules/model-endpoints
- demo_database in ../../modules/demo-database
- demo_network in ../../modules/demo-network
- demo_host in ../../modules/demo-host
Initializing provider plugins found in the configuration...
- Reusing previous version of hashicorp/aws from the dependency lock file
- Installing hashicorp/aws v6.72.0...
- Installed hashicorp/aws v6.72.0 (signed by HashiCorp)

Initializing the backend...

Successfully configured the backend "s3"! Terraform will automatically
use this backend unless the backend configuration changes.

Initializing provider plugins found in the state...
- Reusing previous version of hashicorp/aws
- Using previously-installed hashicorp/aws v6.72.0


Terraform has been successfully initialized!

You may now begin working with Terraform. Try running "terraform plan" to see
any changes that are required for your infrastructure. All Terraform commands
should now work.

If you ever set or change modules or backend configuration for Terraform,
rerun this command to reinitialize your working directory. If you forget, other
commands will detect it and remind you to do so if necessary.

**Asistente:**

El `init` está bien: se conectó al backend y bajó el provider sin problema, así que el fallo está en el paso **Plan**.

En ese paso el error no aparece al final porque Terraform lo escribe por stderr, y en Actions eso queda más arriba en el log. Expandí **Plan** y buscá:

- las primeras líneas del paso, justo después de `Run set -o pipefail`;
- o, con **Search logs**, el texto `Error:`, `encountered a problem` o `Warning:`.

Pasame ese bloque y vemos de qué se trata.

**Usuario:**

- "sagemaker:InvokeEndpoint",
                            ]
                          - Effect   = "Allow"

Error: reading RDS DB Instance (medicia-dev-demo): operation error RDS: DescribeDBInstances, https response error StatusCode: 403, RequestID: a204f915-86c6-42eb-bd88-5fe51df371f5, api error AccessDenied: User: arn:aws:sts::[ID_CUENTA]:assumed-role/medicia-dev-plan/GitHubActions is not authorized to perform: rds:DescribeDBInstances on resource: arn:aws:rds:sa-east-1:[ID_CUENTA]:db:* because no identity-based policy allows the rds:DescribeDBInstances action

  with module.demo_database[0].aws_db_instance.demo,
  on ../../modules/demo-database/main.tf line 33, in resource "aws_db_instance" "demo":
  33: resource "aws_db_instance" "demo" {


Error: Instance cannot be destroyed

  on ../../modules/demo-host/main.tf line 224:
 224: resource "aws_s3_bucket" "releases" {

Resource module.demo_host[0].aws_s3_bucket.releases has
lifecycle.prevent_destroy set, but the plan calls for this resource to be
destroyed. To avoid this error and continue with the plan, either disable
lifecycle.prevent_destroy or reduce the scope of the plan using the -target
option.
                          - Resource = [
                              - "arn:aws:sagemaker:sa-east-1:[ID_CUENTA]:endpoint/medicia-dev-echonext-mini",
                              - "arn:aws:sagemaker:sa-east-1:[ID_CUENTA]:endpoint/medicia-dev-shd",
                            ]
                          - Sid      = "InferenciaExacta"
                        },
                      - {
                          - Action   = [
                              - "ecr:BatchCheckLayerAvailability",
                              - "ecr:BatchGetImage",
                              - "ecr:GetDownloadUrlForLayer",
                            ]
                          - Effect   = "Allow"
                          - Resource = [
                              - "arn:aws:ecr:sa-east-1:[ID_CUENTA]:repository/medicia-dev-pdf-extractor",
                            ]
                          - Sid      = "ImagenDelExtractor"
                        },
                      - {
                          - Action   = [
                              - "ecr:GetAuthorizationToken",
                            ]
                          - Effect   = "Allow"
                          - Resource = [
                              - "*",
                            ]
                          - Sid      = "TokenDeEcr"
                        },
                    ]
                  - Version   = "2012-10-17"
                }
            ) -> null
        }
    }

**Asistente:**

Ahí están las dos causas. Ninguna es un error del código de este PR: las dos vienen de que el CI corre el plan sin tu tfvars de la demo.

**1. `AccessDenied` en `rds:DescribeDBInstances`**

El rol del CI (`medicia-dev-plan`) no tiene permiso para leer la instancia RDS de la demo. Cuando se agregó la demo (PR #13) no se le sumaron permisos de lectura de RDS ni de otros recursos de la demo. Es un permiso que falta en `infra/bootstrap/github-oidc.tf`, no algo de esta rama.

**2. `Instance cannot be destroyed` en el bucket `releases`**

Como el CI ve la demo apagada, el plan quiere destruirla entera, y el bucket de releases tiene `prevent_destroy = true`. Terraform corta el plan con error. Es el mismo problema de las 29 destrucciones: el bucket está protegido y por eso Terraform corta ahí.

**En resumen:** el plan de solo lectura va a fallar en cualquier PR que toque `infra/` mientras la demo esté desplegada. Seguramente ya fallaba en el PR #13. No indica nada roto en esta rama.

**Qué hacer:**
- **Para mergear este PR:** si querés estar seguro, corré el plan localmente con tu tfvars. Si no propone destruir RDS, Cognito ni buckets, mergeá.
- **Para arreglar el CI**, en otra tarea:
  - Darle al rol `medicia-dev-plan` permisos de solo lectura sobre los recursos de la demo (`rds:Describe*` y lo que vaya apareciendo después). Esto requiere un `apply` de bootstrap, que hacés vos.
  - Pasarle al CI la configuración no sensible de la demo, por ejemplo con `TF_VAR_demo` desde una variable del repo, para que el plan la vea encendida.
  - Mientras tanto, otra opción es saltear el plan en el CI cuando la demo está activa.

Si querés, armo ese arreglo del CI en una rama aparte.

**Usuario:**

dale, armá el arreglo del CI en otra rama

- _Herramienta: Skill_
- _Herramienta: Bash — Read plan role policy, demo variable and CI contract_
- _Herramienta: Bash — Find existing demo plan read statements_
- _Herramienta: Bash — Inspect RDS ARNs scope and tests_
- _Herramienta: AskUserQuestion_
**Asistente:**

Un "release" es cada vez que desplegás una versión nueva de la app en la demo. Según la guía, el proceso es:

1. Armás el paquete (`build-demo-release.sh` genera, por ejemplo, `demo-v4.tar.gz`) y lo subís al bucket de releases.
2. En tu tfvars privado cambiás `release_key` (por ejemplo, de `releases/demo-v4.tar.gz` a `releases/demo-v5.tar.gz`) y `release_sha256` (el hash del paquete nuevo).
3. Corrés plan y apply, y se reemplaza la EC2 con la versión nueva.

Con la opción **"Variable del repo"**, en el paso 2 también tendrías que copiar esos dos valores, y cualquier otro que cambie (AMI, imagen del extractor), a la variable de GitHub. Si te olvidás, el plan del CI no se cae, pero queda desactualizado: muestra que quiere reemplazar la EC2 para volver al release viejo, y eso confunde al revisar un PR.

Con la opción **"Plan sin la demo"** no tenés que mantener nada más. La contra es que los cambios de Terraform de la demo no los revisa el CI, solo tu plan local.

Mi recomendación, considerando que despliegues la demo seguido: **"Plan sin la demo"**. Es más simple y no se desactualiza. Igual los cambios de la demo ya los revisás con tu plan local antes de cada apply.

¿Con cuál opción armo el arreglo del CI: la variable del repo, el plan sin la demo o solo el permiso de RDS?

**Usuario:**

la variable si ves que es lo más practico

- _Herramienta: Bash — Check terraform version and -exclude support_
- _Herramienta: Bash — List targeting options in plan help_
- _Herramienta: Bash — List top-level modules and resources in dev root_
**Usuario:**

[Request interrupted by user]

**Usuario:**

tienes razón, plan sin la demo. Mas practico, total yo ya hago el plan  antes de hacer el apply

- _Herramienta: Bash — Create worktree branch from main and find docs about CI plan_
- _Herramienta: Bash — Unset upstream and locate Plan step_
- _Herramienta: Read — medicia-fix-ci\.github\workflows\infra.yml_
- _Herramienta: Edit — medicia-fix-ci\.github\workflows\infra.yml_
- _Herramienta: Bash — Test target extraction, apply guard and YAML syntax_
- _Herramienta: Edit — medicia-fix-ci\specs\003-infra-base-cognito\contracts\ci-and-access.md_
**Asistente:**

Ya armé el cambio. Ahora reviso cómo quedó la rama:

- _Herramienta: Bash — Show branch status and diff summary_
**Asistente:**

Armé el arreglo en la rama **`fix/ci-plan-sin-demo`**, creada desde `main`, que ya incluye el merge del PR #15. Está en una carpeta aparte, `C:\Facultad\MedicIA\medicia-fix-ci`, así no se mezcla con lo que tenés pendiente en tu rama. No está commiteada ni pusheada.

**Qué cambié**
- **[.github/workflows/infra.yml](../medicia-fix-ci/.github/workflows/infra.yml)**: el paso "Plan" ahora corre `terraform plan` con `-target` sobre todos los módulos y recursos de `environments/dev`, menos los `demo_*`. La lista se arma leyendo los `.tf`, así un módulo nuevo entra solo, y si la lista sale vacía el paso falla. Hoy los módulos que entran son `identity`, `study_storage`, `model_artifacts`, `model_registry`, `shd_registry`, `extractor_registry`, `sagemaker_execution_role` y `model_endpoints`.
- **[ci-and-access.md](../medicia-fix-ci/specs/003-infra-base-cognito/contracts/ci-and-access.md)**: actualicé el contrato del CI para explicar por qué la demo queda afuera.

Con la demo excluida desaparecen los dos errores: Terraform ya no lee la base de datos de la demo (era el `AccessDenied` de RDS) ni propone destruir el bucket de releases. Por eso no hizo falta tocar permisos de IAM.

**Qué comprobé**
- Corrí la extracción de objetivos con bash sobre el código real y salen los 8 módulos esperados, sin los `demo_*`.
- Ningún módulo fuera de la demo depende de un `demo_*`, así que `-target` no vuelve a meter la demo en el plan.
- El YAML es válido y la guarda de "no aplicar" del propio workflow sigue pasando.

**Qué no pude comprobar**
- El plan real en GitHub Actions, que necesita las credenciales del CI. Se va a ver en cuanto abras el PR.
- No corrí `npm run check`: el worktree no tiene `node_modules` y el cambio no toca código de la app.

**Qué esperar del plan**
- Terraform va a mostrar el aviso "Resource targeting is in effect". Es normal y no hace fallar el paso.
- Si el endpoint de SHD sigue encendido en AWS, el plan va a proponer destruirlo, porque el código commiteado dice `enabled = false`. Esa diferencia es real y conviene resolverla, ya sea apagándolo o encendiéndolo a propósito.

**Para subirlo**
```
cd C:\Facultad\MedicIA\medicia-fix-ci
git add .github/workflows/infra.yml specs/003-infra-base-cognito/contracts/ci-and-access.md
git commit -m "fix(ci): el plan de solo lectura excluye los módulos de la demo"
git push -u origin fix/ci-plan-sin-demo
```

Cuando termines, borrás la carpeta con `git worktree remove ../medicia-fix-ci`, ejecutado desde `medicia`.

**Usuario:**

pq no lo hiciste desde esta carpeta?

**Asistente:**

Porque en esta carpeta tenías un cambio sin commitear en `infra/DEPLOY-PDF-SHD.md` (el bloque con el ID de la cuenta que borraste). Para crear la rama acá tenía dos opciones, y ninguna me convencía:

- **Cambiar de rama con ese cambio encima:** git lo habría llevado a `fix/ci-plan-sin-demo`, y el PR del CI terminaba mezclado con un cambio de documentación que no tiene nada que ver.
- **Guardarlo con `git stash` y cambiar de rama:** funciona, pero implica mover tu trabajo sin commitear sin que me lo pidas, y si después te olvidás del stash, el cambio queda escondido.

El worktree evita las dos cosas: es la misma copia del repo, con el mismo `.git` y el mismo remoto, pero con otra rama en otra carpeta. Tu carpeta quedó tal cual estaba.

Si preferís trabajar todo desde acá, se puede pasar sin problema:
```
git worktree remove --force ../medicia-fix-ci
git stash
git switch fix/ci-plan-sin-demo
```
Ojo: si la quitás antes de commitear, el `--force` descarta lo que hice en esa carpeta y tendría que rehacer los dos cambios. Lo más simple es commitear y pushear desde `medicia-fix-ci` y después quitarla.

**Usuario:**

no tengo nada sin comittear

- _Herramienta: Bash — Check current folder status_
**Asistente:**

Tenés razón: ahora está limpia. Cuando creé la rama, `DEPLOY-PDF-SHD.md` todavía figuraba como modificado; ya no. Paso el arreglo a esta carpeta y borro la otra:

- _Herramienta: Bash — Move the fix from the worktree into this folder_
**Asistente:**

Listo, ya está todo en esta carpeta:

- Estás en la rama `fix/ci-plan-sin-demo`, que parte de `main`.
- Los dos cambios están sin commitear: `.github/workflows/infra.yml` y el contrato del CI.
- La carpeta `medicia-fix-ci` ya no existe.

Para subirlo:
```
git add .github/workflows/infra.yml specs/003-infra-base-cognito/contracts/ci-and-access.md
git commit -m "fix(ci): el plan de solo lectura excluye los módulos de la demo"
git push -u origin fix/ci-plan-sin-demo
```

Si querés volver a la rama anterior: `git switch feat/integracion-modelo-local`. Aunque ya está mergeada en `main` con el PR #15, así que podés seguir desde `main`.

**Usuario:**

✓  integration  tests/integration/study-storage/study-waveform-access.test.ts (6 tests) 476ms
 ✓  integration  tests/integration/study-storage/delete-study.test.ts (4 tests) 367ms
 ✓  integration  tests/integration/access-model/accounts-and-memberships.test.ts (13 tests) 614ms
 ✓  integration  tests/integration/access-model/identification-uniqueness.test.ts (9 tests) 506ms
 ✓  integration  tests/integration/session-access/session-storage.test.ts (10 tests) 494ms
 ✓  integration  tests/integration/access-model/query-performance.test.ts (3 tests) 3099ms
 ✓  integration  tests/integration/access-model/tenant-isolation.test.ts (5 tests) 376ms
 ✓  integration  tests/integration/analyses/analysis-access.test.ts (5 tests) 512ms
 ✓  integration  tests/integration/tenants/deactivation-access.test.ts (2 tests) 254ms
 ✓  integration  tests/integration/analyses/request-analysis-concurrency.test.ts (4 tests) 494ms
 ✓  integration  tests/integration/study-storage/seed-demo-clinic.test.ts (3 tests) 297ms
 ✓  integration  tests/integration/analyses/delete-with-analysis.test.ts (3 tests) 352ms
 ✓  integration  tests/integration/access-model/prisma-client.test.ts (3 tests) 136ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯

 FAIL   unit  tests/unit/infra/demo-ci.test.ts > CI demo EC2/RDS (S13, T011) > conserva backend protegido, plan solo lectura y guarda no-apply
AssertionError: expected 'set -o pipefail\ntargets=()\nwhile re…' to be 'set -o pipefail\nterraform -chdir=inf…' // Object.is equality

- Expected
+ Received

  set -o pipefail
- terraform -chdir=infra/environments/dev plan -lock=false -input=false -no-color | tee "$RUNNER_TEMP/plan.txt"
+ targets=()
+ while read -r tipo nombre; do
+   case "$tipo" in
+     module) [[ "$nombre" == demo_* ]] || targets+=("-target=module.$nombre") ;;
+     resource) targets+=("-target=$nombre") ;;
+   esac
+ done < <(sed -nE 's/^module "([a-z0-9_]+)".*/module \1/p; s/^resource "([a-z0-9_]+)" "([a-z0-9_]+)".*/resource \1.\2/p' infra/environments/dev/*.tf)
+ if [ "${#targets[@]}" -eq 0 ]; then
+   echo "::error::No se encontró ningún módulo ni recurso para planificar en infra/environments/dev."
+   exit 1
+ fi
+ printf 'Objetivos del plan: %s\n' "${targets[*]}"
+ terraform -chdir=infra/environments/dev plan -lock=false -input=false -no-color "${targets[@]}" | tee "$RUNNER_TEMP/plan.txt"


 ❯ tests/unit/infra/demo-ci.test.ts:148:47
    146|     expect(text(step(planSteps, "Inicializar el entorno de desarrollo"…
    147|       .toBe("terraform -chdir=infra/environments/dev init -input=false…
    148|     expect(text(step(planSteps, "Plan").run)).toBe(
       |                                               ^
    149|       'set -o pipefail\nterraform -chdir=infra/environments/dev plan -…
    150|     );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/4]⎯

 FAIL   unit  tests/unit/infra/demo-ci.test.ts > CI demo EC2/RDS (S13, T011) > mantiene idénticos todos los bytes ajenos a las cuatro listas salvo LF/CRLF
AssertionError: expected 'e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d030…' to be '108450fb5bb20c0d4d9a3cde3b0ae632e7f33…' // Object.is equality

Expected: "108450fb5bb20c0d4d9a3cde3b0ae632e7f3311b90e90d1067ea439c6e09a743"
Received: "e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d03084d2ad8e563d242f093f4cdb47b"

 ❯ tests/unit/infra/demo-ci.test.ts:163:43
    161|
    162|   it("mantiene idénticos todos los bytes ajenos a las cuatro listas sa…
    163|     expect(preservedWorkflowHash(source)).toBe(expectedWorkflowHash);
       |                                           ^
    164|   });
    165|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/4]⎯

 FAIL   unit  tests/unit/infra/demo-ci.test.ts > CI demo EC2/RDS (S13, T011) > acepta el workflow autorizado con LF
AssertionError: LF: expected 'e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d030…' to be '108450fb5bb20c0d4d9a3cde3b0ae632e7f33…' // Object.is equality

Expected: "108450fb5bb20c0d4d9a3cde3b0ae632e7f3311b90e90d1067ea439c6e09a743"
Received: "e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d03084d2ad8e563d242f093f4cdb47b"

 ❯ tests/unit/infra/demo-ci.test.ts:168:48
    166|   it.each([["LF", "\n"], ["CRLF", "\r\n"]])("acepta el workflow autori…
    167|     const input = source.replace(/\r?\n/g, eol);
    168|     expect(preservedWorkflowHash(input), name).toBe(expectedWorkflowHa…
       |                                                ^
    169|   });
    170|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/4]⎯

 FAIL   unit  tests/unit/infra/demo-ci.test.ts > CI demo EC2/RDS (S13, T011) > acepta el workflow autorizado con CRLF
AssertionError: CRLF: expected 'e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d030…' to be '108450fb5bb20c0d4d9a3cde3b0ae632e7f33…' // Object.is equality

Expected: "108450fb5bb20c0d4d9a3cde3b0ae632e7f3311b90e90d1067ea439c6e09a743"
Received: "e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d03084d2ad8e563d242f093f4cdb47b"

 ❯ tests/unit/infra/demo-ci.test.ts:168:48
    166|   it.each([["LF", "\n"], ["CRLF", "\r\n"]])("acepta el workflow autori…
    167|     const input = source.replace(/\r?\n/g, eol);
    168|     expect(preservedWorkflowHash(input), name).toBe(expectedWorkflowHa…
       |                                                ^
    169|   });
    170|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/4]⎯


 Test Files  1 failed | 161 passed | 1 skipped (163)
      Tests  4 failed | 2218 passed | 93 skipped (2315)
   Start at  02:44:52
   Duration  89.03s (tests 56%, environment 30%, setup 6%, import 4%, worker 3%, transform 2%)


Error: AssertionError: expected 'set -o pipefail\ntargets=()\nwhile re…' to be 'set -o pipefail\nterraform -chdir=inf…' // Object.is equality

- Expected
+ Received

  set -o pipefail
- terraform -chdir=infra/environments/dev plan -lock=false -input=false -no-color | tee "$RUNNER_TEMP/plan.txt"
+ targets=()
+ while read -r tipo nombre; do
+   case "$tipo" in
+     module) [[ "$nombre" == demo_* ]] || targets+=("-target=module.$nombre") ;;
+     resource) targets+=("-target=$nombre") ;;
+   esac
+ done < <(sed -nE 's/^module "([a-z0-9_]+)".*/module \1/p; s/^resource "([a-z0-9_]+)" "([a-z0-9_]+)".*/resource \1.\2/p' infra/environments/dev/*.tf)
+ if [ "${#targets[@]}" -eq 0 ]; then
+   echo "::error::No se encontró ningún módulo ni recurso para planificar en infra/environments/dev."
+   exit 1
+ fi
+ printf 'Objetivos del plan: %s\n' "${targets[*]}"
+ terraform -chdir=infra/environments/dev plan -lock=false -input=false -no-color "${targets[@]}" | tee "$RUNNER_TEMP/plan.txt"


 ❯ tests/unit/infra/demo-ci.test.ts:148:47



Error: AssertionError: expected 'e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d030…' to be '108450fb5bb20c0d4d9a3cde3b0ae632e7f33…' // Object.is equality

Expected: "108450fb5bb20c0d4d9a3cde3b0ae632e7f3311b90e90d1067ea439c6e09a743"
Received: "e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d03084d2ad8e563d242f093f4cdb47b"

 ❯ tests/unit/infra/demo-ci.test.ts:163:43



Error: AssertionError: LF: expected 'e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d030…' to be '108450fb5bb20c0d4d9a3cde3b0ae632e7f33…' // Object.is equality

Expected: "108450fb5bb20c0d4d9a3cde3b0ae632e7f3311b90e90d1067ea439c6e09a743"
Received: "e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d03084d2ad8e563d242f093f4cdb47b"

 ❯ tests/unit/infra/demo-ci.test.ts:168:48



Error: AssertionError: CRLF: expected 'e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d030…' to be '108450fb5bb20c0d4d9a3cde3b0ae632e7f33…' // Object.is equality

Expected: "108450fb5bb20c0d4d9a3cde3b0ae632e7f3311b90e90d1067ea439c6e09a743"
Received: "e27ecb[ID_CUENTA]fcfbaa8cc3f28b8d03084d2ad8e563d242f093f4cdb47b"

 ❯ tests/unit/infra/demo-ci.test.ts:168:48


Error: Process completed with exit code 1.

**Asistente:**

Tendría que haber corrido `npm run check` antes de darte el cambio. Hay un test que fija el workflow byte a byte y por eso falla. Lo reviso:

- _Herramienta: Bash — Read the failing CI workflow test_
- _Herramienta: Bash — Compute new workflow hash and Plan step text_
- _Herramienta: Bash — Update test expectations and run it_
- _Herramienta: Edit — medicia\tests\unit\infra\demo-ci.test.ts_
- _Herramienta: Edit — medicia\tests\unit\infra\demo-ci.test.ts_
- _Herramienta: Bash — Run the updated CI workflow test_
**Asistente:**

Pasa ese test. Ahora corro `npm run check` completo:

- _Herramienta: Bash — Run the full project check_
- _Herramienta: Bash — List check-related npm scripts_
- _Herramienta: Bash — Run typecheck, lint and unit tests_
**Usuario:**

[Request interrupted by user for tool use]

**Usuario:**

dejemoslo asi nomas, borro esta rama, no voy a poner el cambio

**Asistente:**

Dale. Los cambios no están commiteados, así que para borrar la rama primero hay que descartarlos y salir de ella:

```
git restore .github/workflows/infra.yml specs/003-infra-base-cognito/contracts/ci-and-access.md tests/unit/infra/demo-ci.test.ts
git switch main
git pull
git branch -D fix/ci-plan-sin-demo
```

Sin este cambio, el "Plan de solo lectura" va a seguir fallando en cada PR que toque `infra/` mientras la demo esté desplegada, por los mismos dos errores: el permiso de RDS y `prevent_destroy`. Podés ignorarlo siempre que antes de cada apply corras tu plan local con el tfvars.

