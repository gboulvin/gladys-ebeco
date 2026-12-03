# Ebeco

Thermostats de plancher chauffant Ebeco : température, consigne, mode. L'intégration passe par le cloud Ebeco (Ebeco Connect), comme l'application Ebeco Connect : il n'y a pas de mode local.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Ebeco** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte Ebeco Connect (celui de l'application Ebeco Connect), puis enregistrez. Le bouton **Tester la connexion à Ebeco Connect** les vérifie. Choisissez le **type de consigne** : _Température_ (5-35 °C), ou _Puissance_ (0-100 %, par pas de 5) si votre EB-Therm 500 fonctionne en régulateur de puissance. L'intervalle de rafraîchissement est d'une minute au minimum, le cloud Ebeco limite les requêtes.

## Utilisation

Ouvrez l'onglet **Découverte** : chaque thermostat du compte apparaît comme un appareil, avec l'interrupteur de chauffage, la consigne, le programme (manuel, programme semaine, minuterie), les températures du sol et de la pièce, le relais, la puissance et l'énergie consommée aujourd'hui. Les programmes se modifient dans l'application Ebeco Connect ou sur le thermostat.

## Scènes et tableaux de bord

**Déclencheurs** : _Chauffe démarrée ou arrêtée_ et _Programme modifié_, filtrables par thermostat. **Actions** : régler la consigne, allumer ou éteindre le chauffage, choisir le programme, rafraîchir les thermostats. **Widget** : _Thermostats Ebeco_ affiche la température, l'état de chauffe, le programme et la consigne de chaque thermostat, avec un bouton de rafraîchissement.
