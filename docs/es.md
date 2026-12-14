# Acaia

Báscula de café Acaia conectada: peso, temporizador, batería

## Instalación

1. En Gladys, abra **Integraciones** y la tienda de integraciones externas.
2. Busque **Acaia** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

La báscula se conecta por **Bluetooth** desde la máquina que ejecuta Gladys (acceso local, sin nube ni cuenta). Encienda la báscula y compruebe que ningún teléfono esté conectado: una báscula solo habla con un dispositivo a la vez.

- **Dirección Bluetooth**: opcional. Déjela vacía para usar la primera báscula Acaia encontrada.
- **Umbral de batería baja (%)**: nivel en el que se activa el disparador _Batería baja_ (15 por defecto).

## Dispositivos

Un dispositivo **Báscula Acaia** con: _Peso (g)_, _Temporizador_ (segundos), _Batería_ (%) y un botón _Tara_.

## Escenas y paneles

- **Disparadores**: _Báscula conectada_, _Báscula desconectada_, _Batería baja_ (variable `battery`, una vez por descarga).
- **Acciones**: _Tarar la báscula_, _Iniciar el temporizador_, _Detener el temporizador_, _Reiniciar el temporizador_. Cada una devuelve `sent`, falso si la báscula no está conectada.
- **Widget** _Báscula de café_: peso, temporizador y batería en vivo, estado del Bluetooth y botones de tara y temporizador.

## Límites

El protocolo Bluetooth sigue la biblioteca libre que usa Home Assistant y no se ha comprobado en todos los modelos. El contenedor necesita una pila Bluetooth y acceso al adaptador del anfitrión; sin ellos la integración queda _desconectada_ y explica el motivo en sus registros.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-acaia/issues).
