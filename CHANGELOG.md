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

Pendiente, solo se puede comprobar en celulares reales:

- Sensación de la sacudida con el sensor de verdad (exige HTTPS).
- Audio en iPhone, incluido el botón de silencio. Safari no se ha probado en absoluto.
- Retraso entre toque y sonido en Android de gama media.
- Instalación en pantalla de inicio.
- Nadie ha escuchado todavía la mezcla: los niveles se ajustaron por medición.

Publicación: no publicado. Solo existe en local. `.github/workflows/pages.yml` queda listo
para publicar en GitHub Pages cuando el repositorio exista.
