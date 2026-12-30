# Ruta

App web para registrar entrenamientos serie por serie, con el entrenador viéndolo en vivo.
Si se hace más de lo previsto, el plan baja o cambia ese ejercicio la próxima vez que sale.

Funciona gratis con GitHub Pages (la página) y Firebase Firestore en plan Spark (los datos).
Con `config.js` en `null` abre en modo de prueba, con datos inventados.

## Ponerla a funcionar

1. En https://console.firebase.google.com crea un proyecto **nuevo**, solo para esta app. No reutilices el de otra:
   la configuración queda pública en el repositorio y las reglas de un proyecto valen para todo lo que tenga adentro.
2. En **Firestore Database**, crea la base de datos en **modo producción**.
3. En la pestaña **Reglas**, reemplaza todo por el contenido de `firestore.rules` y publica.
4. En **Configuración del proyecto > Tus apps**, registra una app web (`</>`), sin Hosting, y copia `firebaseConfig`.
5. Pega ese objeto en `config.js`, en lugar de `null`.
6. Sube los archivos a un repositorio público y activa **Settings > Pages > main / (root)**.
7. Abre la página y toca **Crear una ruta nueva**. Sale un enlace para quien entrena y otro para quien arma el plan.
   La primera vez, cada persona pone su nombre, cómo tratarla y su color.

## Mientras entrena

- Al marcar una serie arranca el reloj de descanso. El tiempo se elige en Perfil.
- El entrenador manda mensajes rápidos que le saltan en pantalla a quien entrena, y ve cuándo los leyó.
- Al terminar, quien entrena dice cómo estuvo. También puede marcar molestias y dejar una nota.

## Quién puede ver los datos

El enlace es la llave. Lleva un código de 25 letras al azar y las reglas no permiten listar códigos,
así que solo entra quien tenga el enlace. Los dos enlaces dan los mismos permisos: cambia la vista, no el acceso.

## Cómo decide los ajustes (`js/motor.js`)

- Compara lo hecho con el plan, por ejercicio. Más peso del previsto cuenta como más repeticiones.
- Hasta 10 % por encima no cambia nada.
- Entre 10 % y 50 %: baja series o repeticiones la próxima vez que salga ese ejercicio.
- Desde 50 %: lo cambia por el reemplazo que dejó el entrenador o, si no dejó, por otro de su plan, del mismo tren y otra zona.
  Si no hay ninguno, lo baja a la mitad.
- Hacer menos nunca sube la carga.
- El entrenador cambia los porcentajes en Ajustes, y ahí mismo puede pedir que nada se aplique sin su visto bueno.

## Archivos

| Archivo | Qué hace |
|---|---|
| `js/catalogo.js` | Lista de ejercicios y zonas |
| `js/motor.js` | Lógica de ajustes, sin pantalla |
| `js/datos.js` | Guardado: Firebase o modo de prueba |
| `js/ella.js`, `js/entrenador.js`, `js/progreso.js` | Pantallas |
| `js/perfil.js` | Nombre, trato y color de cada persona |
| `js/vendor/` | Preact + htm y Firebase 13.5.1, incluidos para que abra sin señal |

No hay que compilar nada: se edita, se sube el número de `CAJA` en `sw.js` y se publica. Sin ese número nuevo, los celulares siguen con la versión anterior. Para probar en el computador: `python3 -m http.server`.
