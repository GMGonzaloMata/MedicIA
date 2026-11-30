# Contrato: presentación en el informe

## Sección «Resultado del análisis» (cardiopatía estructural)

Nueva, visible cuando el informe publicado tiene una contribución de `shd` o de EchoNext. Misma estructura visual que «Función ventricular».

- **SHD**: «Puntuación de investigación de posible cardiopatía estructural moderada o mayor», en porcentaje, con la tarjeta del corazón y la barra que usa el análisis de EchoNext-Mini (decidido el 2026-11-30; antes era un número entre 0 y 1).
- Mismo formato que el análisis de EchoNext-Mini: título, aviso, tarjeta y descripción.
- Procedencia: modelo, versión, preparación y fecha de ejecución, en el desplegable «Detalles del modelo».
- Si SHD es el único resultado, no se muestran los datos del pedido ni el aviso de modelos no disponibles (decidido el 2026-11-30); «Informe parcial» queda a la vista.
- Aclaración: es un resultado de investigación sin calibrar; el porcentaje no es la probabilidad de tener la enfermedad ni un diagnóstico.
- Variables faltantes, si hay: «Datos no utilizados (ausentes o fuera de rango): edad, sexo. El modelo los completa internamente.»
- **EchoNext-Mini** (`shd`), si contribuyó: al mismo nivel y con la misma tarjeta, con su origen y su nota de compuesto. Deja de listarse en «Otros posibles hallazgos».
- La frase «no se combinan» aparece solo cuando hay dos indicadores.
- Sin alerta, umbral, categoría, color de gravedad, promedio ni comparación entre ambos.

## Resto del informe

- «Función ventricular» muestra solo `echonext` y `e022`, y se oculta si no aporta ninguno.
- La línea de estado y el aviso de no disponibilidad incluyen `shd` con el nombre «SHD».
- Un informe anterior sin `shd` se ve como antes y no menciona SHD.
- Los textos que hoy nombran solo a E022 se generalizan.

## Accesibilidad y diseño

Tokens semánticos, modos claro y oscuro, móvil a escritorio sin desbordes, encabezados y grupos con nombre accesible.
