# Cambios

## 2026-12-19: primer prototipo

Qué: app web instalable con once instrumentos en 3D, sonidos reales (VSCO-2 CE, CC0),
carrusel con miniaturas, portada, ícono, manifiesto y caché sin conexión.

Por qué: tener instrumentos para las novenas (16 al 24 de diciembre) que abran en
cualquier celular desde un enlace.

Validación hecha en computador:

- 15 pruebas automáticas de sacudida, raspado, resortes e inventario de sonidos: pasan.
- Los 84 sonidos cargan y decodifican. Los 84 se clasifican como grabación real (earshot).
- Cada instrumento suena al tocarlo. Centro y borde de los tambores dan sonidos distintos.
- Sacudida simulada a 3 Hz: 6 golpes por segundo en maracas, pandereta y cascabeles.
- Guacharaca: un raspado nuevo por cada cambio de dirección.
- Flautica: 8 notas, afinación medida (523, 660, 881 y 1048 Hz en las grabaciones base).
- Vistas revisadas en capturas: 375 × 812, 320 × 568, 812 × 375 (acostado) y 1280 × 800.
- Copia final (`dist`) en Edge sin interfaz, vista de celular: carga, guarda 91 archivos
  (los 84 sonidos) y vuelve a abrir sin conexión con los 84 sonidos, sin errores de consola.
  Probado en la raíz y bajo la subcarpeta `/novena-instrumentos/`.

Corregido durante la revisión:

- Sin conexión la app quedaba en blanco: el caché no encontraba el código por la cabecera
  `Vary`. Además la primera visita no guardaba nada; ahora la página entrega la lista completa.
- No había diseño para el celular acostado: el carrusel pasa al costado derecho.
- La pantalla se habría apagado al sacudir sin tocar: se pide mantenerla encendida.
- El caché ya no borra cachés de otras páginas del mismo dominio.

Revisión independiente del código (otro modelo, solo lectura), 2026-12-19. Corregido:

- Un sonido que fallaba al cargar no se podía volver a pedir sin recargar la página.
- Tras una llamada, alarma o bloqueo el audio no volvía con los toques. Ahora cualquier
  toque lo despierta y los golpes dados en pausa no se acumulan.
- El primer raspado de la guacharaca podía quedar mudo. Dos dedos a la vez la rompían.
- Si el sistema se tragaba el final de un toque, podían quedar notas o el raspado sonando.
- Una nota sostenida de la flautica se cortaba a los 3,2 s. Ahora se sostiene.
- Caché: ya no crece con cada versión, la página guardada abre a los 3 s con mala señal,
  y la app instalada abre sin conexión aunque la primera visita haya sido por otra ruta.
- Los sonidos se cargan de a seis y no los 84 a la vez.
- El encuadre se mide contra el título y el carrusel reales en vez de porcentajes fijos.
- El filtro de gravedad de la sacudida ya no depende del ritmo del sensor.

Validación de estas correcciones, copia final en Edge sin interfaz: cinco tamaños
(375 × 812, 320 × 568, 360 × 560, 390 × 844 y 812 × 375) con los once instrumentos dentro
del área libre; guacharaca, flautica, pausa de audio y uso sin conexión; sin errores de consola.

Hallazgos de la revisión que quedan abiertos:

- iPhone anterior a iOS 16.4: con el botón de silencio puesto no sonará.
- Sacudida: un golpe seco aislado (dejar el celular en la mesa) puede sonar una vez, y
  caminar con el celular en la mano puede disparar golpes. La fuerza de la sacudida cambia
  poco el volumen. Se ajusta con un celular real.
- Guacharaca: el raspado largo repite un tramo corto de grabación; puede oírse la unión.
- Arranque y batería en Android de gama baja: once miniaturas en 3D al abrir, y la escena
  se dibuja a toda velocidad aunque nadie toque. Sin plan B si el celular no tiene WebGL.
- En iPhone la app instalada no comparte el caché de Safari: para usarla sin conexión hay
  que abrirla instalada una vez con internet y esperar a que cargue.

Pendiente, solo se puede comprobar en celulares reales:

- Sensación de la sacudida con el sensor de verdad (exige HTTPS).
- Audio en iPhone, incluido el botón de silencio. Safari no se ha probado en absoluto.
- Retraso entre toque y sonido en Android de gama media.
- Instalación en pantalla de inicio.
- Nadie ha escuchado todavía la mezcla: los niveles se ajustaron por medición.

Publicación: publicado el 2026-12-19 en https://freaketon.github.io/novena-instrumentos/,
con autorización del dueño para hacer público el repositorio y activar GitHub Pages. El
despliegue sale del commit `9e53616`. Comprobado sobre el enlace público con Edge: carga,
84 sonidos, once instrumentos, cinco tamaños de pantalla, recarga sin conexión y ningún
error. Sigue pendiente la prueba en un celular real (lista de arriba).
