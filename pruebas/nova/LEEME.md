# Pruebas de NOVA en la pantalla Ordenar

Revisan el ciclo completo de NOVA (saluda, toma la orden, anota las notas, repasa, manda a cocina y avisa)
sin tocar la base de datos real: Firebase va en memoria y el micrófono y la voz son simulados.
**No crean pedidos en la cocina.**

Hace falta Node con Playwright (`npm i playwright` y su Chromium).

    node pruebas/nova/ciclos.js          # 15 órdenes distintas, cada una en una página limpia (-v muestra la plática)
    node pruebas/nova/seguidas.js        # 10 órdenes seguidas en el teléfono de un cliente, sin recargar
    node pruebas/nova/seguidas.js --staff  # 10 seguidas con un empleado en mostrador
    node pruebas/nova/voz.js             # el micrófono y la voz cuando algo falla (sin señal, voz que no avisa, silencio…)

Cada una termina con código 0 si todo salió bien. La voz real (qué tan natural suena, qué tan bien entiende)
no se puede probar aquí: esa prueba es en un teléfono, hablando.
