# Esmeralda · Estudio 13

[Explorar el modelo interactivo](https://sandovaljon.github.io/esmeralda/)

Puedes elegir la pose de referencia o la pose T, observar la respiración en reposo, caminar, trotar, saltar, saludar o hacer una reverencia. Activa Pista para ver el desplazamiento del suelo al caminar o trotar. Ajusta la velocidad y arrastra la barra de tiempo para estudiar una postura. Pulsa espacio para pausar o reanudar la animación.

Elige Victoria para ver el guiño y la señal de la V. Bailar alterna los brazos y cambia el peso de un pie al otro. Secuencia reproduce los ocho movimientos en bucle. La vista Plano medio sigue al personaje durante la animación y Perfil muestra el apoyo de los pies de lado.

Solo modelo oculta los controles. Pulsa ☰ o Escape para recuperarlos. PNG HD guarda una imagen transparente de 2560 píxeles en el lado largo.

En el móvil, elige la vista y el movimiento en los dos menús superiores. Toca el icono de encuadre de la derecha para recuperar la vista completa.

Arrastra para girar la cámara. Usa la rueda o dos dedos para acercarte y haz doble clic para recuperar el encuadre. Las vistas de detalle permiten ajustar la sonrisa, el guiño, los párpados, las cejas y la separación y flexión de los dedos. En la vista de los pies puedes ocultar las sandalias.

Usa las flechas para avanzar o retroceder un fotograma. Guardar PNG descarga la vista actual sin fondo ni controles.

## Uso local

Desde el directorio del proyecto, ejecuta `python -m http.server 8090` y abre [localhost](http://localhost:8090). Utiliza un navegador actualizado con WebGL 2 y aceleración gráfica.

## Archivos

- `index.html` y `visor.js` contienen la interfaz y el visor.
- `estudio13.bin` contiene la versión web del modelo con compresión Meshopt y gzip.
- `vendor/` incluye Three.js y el decodificador de meshoptimizer con sus licencias MIT.



