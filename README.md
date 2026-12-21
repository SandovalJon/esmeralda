# Esmeralda · Estudio 08

[Explorar el modelo interactivo](https://sandovaljon.github.io/esmeralda/)

Puedes elegir la pose de referencia o la pose T, observar la respiración en reposo, caminar o saludar. Ajusta la velocidad y arrastra la barra de tiempo para estudiar una postura. Pulsa espacio para pausar o reanudar la animación.

Arrastra para girar la cámara. Usa la rueda o dos dedos para acercarte y haz doble clic para recuperar el encuadre. Las vistas de detalle permiten ajustar la sonrisa, las cejas y la flexión de los dedos. En la vista de los pies puedes ocultar las sandalias.

## Uso local

Desde el directorio del proyecto, ejecuta `python -m http.server 8080` y abre [localhost](http://localhost:8080). Utiliza un navegador actualizado con WebGL 2 y aceleración gráfica.

## Archivos

- `index.html` y `visor.js` contienen la interfaz y el visor.
- `estudio8.bin` contiene la versión web del modelo con compresión Meshopt y gzip.
- `vendor/` incluye Three.js y el decodificador de meshoptimizer con sus licencias MIT.
