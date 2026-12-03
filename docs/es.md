# Ebeco

Termostatos de suelo radiante Ebeco: temperatura, consigna y modo. La integración usa la nube de Ebeco (Ebeco Connect), como la aplicación Ebeco Connect: no hay modo local.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Ebeco** y pulse **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración**, introduzca el **correo** y la **contraseña** de su cuenta Ebeco Connect (la de la aplicación Ebeco Connect) y guarde. El botón **Probar el inicio de sesión en Ebeco Connect** los comprueba. Elija el **tipo de consigna**: _Temperatura_ (5-35 °C) o _Potencia_ (0-100 %, de 5 en 5) si su EB-Therm 500 funciona como regulador de potencia. El intervalo de actualización es de un minuto como mínimo, la nube de Ebeco limita las peticiones.

## Uso

Abra la pestaña **Descubrimiento**: cada termostato de la cuenta aparece como un dispositivo, con el interruptor de calefacción, la consigna, el programa (manual, programa semanal, temporizador), las temperaturas del suelo y de la habitación, el relé, la potencia y la energía consumida hoy. Los programas se editan en la aplicación Ebeco Connect o en el termostato.

## Escenas y paneles

**Disparadores**: _Calefacción iniciada o detenida_ y _Programa cambiado_, filtrables por termostato. **Acciones**: ajustar la consigna, encender o apagar la calefacción, elegir el programa, actualizar los termostatos. **Widget**: _Termostatos Ebeco_ muestra la temperatura, el estado de calefacción, el programa y la consigna de cada termostato, con un botón para actualizar.
