# Esmeralda · Estudio 31

[Explorar el modelo interactivo](https://sandovaljon.github.io/esmeralda/)

## Instalar la aplicación

Abre [Instalar Esmeralda](https://sandovaljon.github.io/esmeralda/instalar.html) con conexión. Si el navegador no habilita la instalación directa, pulsa «Instalar paso a paso» para ver las instrucciones de tu dispositivo. En iPhone o iPad, usa Compartir en Safari y elige Añadir a pantalla de inicio. Espera a que aparezca «Listo para usar sin conexión» antes de cerrar la página. El navegador puede liberar la copia local si falta espacio o se borran los datos del sitio. Abre el visor con conexión para descargarla de nuevo. Se requiere WebGL 2 con aceleración gráfica.

## Controles

La versión 29 añade cinco expresiones rápidas en Rostro, conserva los ajustes manuales en Favoritas y mejora el manejo táctil. En Solo modelo, toca una vez para pausar o reanudar el movimiento. El modelo 3D de la versión 28 refina los ojos ámbar, los pómulos, el perfil de la nariz, los labios y el contorno de la mandíbula. En Rostro puedes probar la sonrisa, el parpadeo y el guiño.

Puedes elegir la pose de referencia o la pose T, observar la respiración en reposo, caminar, trotar, saltar, saludar o hacer una reverencia. Activa Pista para ver el desplazamiento del suelo al caminar o trotar. Ajusta la velocidad y arrastra la barra de tiempo para estudiar una postura. Pulsa espacio para pausar o reanudar la animación.

Elige Victoria para ver el guiño y la señal de la V. Bailar alterna los brazos y cambia el peso de un pie al otro. Estirar eleva los brazos e inclina el torso. Posar combina un giro de cabeza con una sonrisa de lado. Aloha es un saludo con el pulgar y el meñique extendidos. Equilibrio combina el apoyo en una pierna con una extensión de brazos. Secuencia reproduce los doce movimientos en bucle. La vista Plano medio sigue al personaje durante la animación y Perfil muestra el apoyo de los pies de lado.

En Rostro, usa Picardía para levantar una ceja y una comisura. Puedes combinarla con Sonrisa y Guiño. Los enlaces anteriores siguen funcionando.

Pulsa la estrella de Favoritas para guardar la pose actual con un nombre. Elige una pose de la lista para abrirla en pausa. Se guarda en este navegador y dispositivo. Para llevarla a otro, usa Copiar enlace.

Pulsa Luz para alternar entre día, noche, ocaso y neón. Copiar enlace guarda en el portapapeles una dirección que abre la pose en pausa con la cámara y la iluminación elegidas.

Solo modelo oculta los controles. Pulsa ☰ o Escape para recuperarlos. PNG HD guarda una imagen transparente de 2560 píxeles en el lado largo.

Desde arriba permite ver la coronilla, los hombros y el apoyo de los pies. El encuadre se adapta al movimiento elegido.

Para mover el encuadre, arrastra con dos dedos, con el botón derecho del ratón o con Mayús y el botón izquierdo. El zoom sigue el punto que señales y el enlace conserva el desplazamiento. Haz doble clic para centrar la vista.

En el móvil, elige la vista y el movimiento en los dos menús superiores. Toca el icono de encuadre de la derecha para recuperar la vista completa.

Arrastra para girar la cámara. Usa la rueda o dos dedos para acercarte y haz doble clic para recuperar el encuadre. Las vistas de detalle permiten ajustar la sonrisa, el guiño, los párpados, las cejas y la separación y flexión de los dedos. En la vista de los pies puedes ocultar las sandalias.

Usa las flechas para avanzar o retroceder un fotograma.

## Uso local

Desde el directorio del proyecto, ejecuta `python -m http.server 8090` y abre [localhost](http://localhost:8090). Utiliza un navegador actualizado con WebGL 2 y aceleración gráfica.

## Archivos

- `manifest.webmanifest`, los iconos PNG y `app.js` permiten instalar la aplicación.
- `sw.js` guarda la interfaz, las bibliotecas y el modelo. Al publicar cambios, actualiza la revisión de caché y la lista de recursos en ese archivo.

- `index.html` y `visor.js` contienen la interfaz y el visor.
- `estudio28.bin` contiene la versión web del modelo con compresión Meshopt y gzip.
- `vendor/` incluye Three.js y el decodificador de meshoptimizer con sus licencias MIT.



