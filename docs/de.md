# Ebeco

Ebeco-Fußbodenheizung: Temperatur, Sollwert und Betriebsmodus. Die Integration nutzt die Ebeco-Cloud (Ebeco Connect), wie die App Ebeco Connect: Es gibt keinen lokalen Modus.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Ebeco** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration**, geben Sie **E-Mail** und **Passwort** Ihres Ebeco-Connect-Kontos ein (wie in der Ebeco-Connect-App) und speichern Sie. Die Schaltfläche **Ebeco-Connect-Anmeldung testen** prüft die Angaben. Wählen Sie die **Sollwert-Art**: _Temperatur_ (5-35 °C) oder _Leistung_ (0-100 %, in 5er-Schritten), wenn Ihr EB-Therm 500 als Leistungsregler läuft. Das Aktualisierungsintervall beträgt mindestens eine Minute, die Ebeco-Cloud begrenzt Anfragen.

## Verwendung

Öffnen Sie den Tab **Entdeckung**: Jedes Thermostat des Kontos erscheint als Gerät, mit Heizschalter, Sollwert, Programm (manuell, Wochenprogramm, Timer), Boden- und Raumtemperatur, Relais, Leistung und heutigem Energieverbrauch. Die Programme selbst werden in der Ebeco-Connect-App oder am Thermostat bearbeitet.

## Szenen und Dashboards

**Auslöser**: _Heizung gestartet oder gestoppt_ und _Programm geändert_, pro Thermostat filterbar. **Aktionen**: Sollwert einstellen, Heizung ein- oder ausschalten, Programm wählen, Thermostate aktualisieren. **Widget**: _Ebeco-Thermostate_ zeigt Raumtemperatur, Heizstatus, Programm und Sollwert jedes Thermostats mit einer Schaltfläche zum Aktualisieren.
