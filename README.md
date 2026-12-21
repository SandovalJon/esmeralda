# Esmeralda · Estudio 07

[Explorar el modelo interactivo](https://sandovaljon.github.io/esmeralda/)

Visor 3D de Esmeralda con cuatro posturas, expresiones faciales, controles de manos y pies, y un ciclo de marcha con velocidad ajustable.

Arrastra para girar la cámara y usa la rueda para acercarte. En modo Caminar, pulsa espacio para pausar o reanudar.

## Uso local

Desde el directorio del proyecto, ejecuta `python -m http.server 8080` y abre [localhost](http://localhost:8080). Utiliza un navegador actualizado con WebGL 2 y aceleración gráfica.

## Archivos

- `index.html` y `visor.js` contienen la interfaz y el visor.
- `esmeralda.bin` contiene el modelo GLB V7 completo comprimido con gzip. Para extraerlo, ejecuta `gzip -dc esmeralda.bin > Esmeralda-V7.glb` en una terminal compatible.
- `vendor/` incluye Three.js y su licencia MIT.
