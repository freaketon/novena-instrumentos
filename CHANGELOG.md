# Cambios

## 2026-12-19: primer prototipo

Qué: app web instalable con once instrumentos en 3D, sonidos reales (VSCO-2 CE, CC0),
carrusel con miniaturas, portada, ícono, manifiesto y caché sin conexión.

Por qué: tener instrumentos para las novenas (16 al 24 de diciembre) que abran en
cualquier celular desde un enlace.

Validación hecha en computador, vista de celular 375 × 812:

- 15 pruebas automáticas de sacudida, raspado, resortes e inventario de sonidos: pasan.
- Los 84 sonidos cargan y decodifican. Los 84 se clasifican como grabación real (earshot).
- Cada instrumento suena al tocarlo. Centro y borde de los tambores dan sonidos distintos.
- Sacudida simulada a 3 Hz: 6 golpes por segundo en maracas, pandereta y cascabeles.
- Guacharaca: un raspado nuevo por cada cambio de dirección.
- Flautica: 8 notas, afinación medida (523, 660, 881 y 1048 Hz en las grabaciones base).
- Sin errores de consola.

Pendiente, solo se puede comprobar en celulares reales:

- Sensación de la sacudida con el sensor de verdad (exige HTTPS).
- Audio en iPhone, incluido el botón de silencio.
- Retraso entre toque y sonido en Android de gama media.
- Instalación en pantalla de inicio y uso sin conexión.
- Nadie ha escuchado todavía la mezcla: los niveles se ajustaron por medición.

Publicación: no publicado. Solo existe en local.
