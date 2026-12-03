# Ebeco

Ebeco underfloor heating thermostats: temperature, setpoint, mode. The integration uses the Ebeco cloud (Ebeco Connect), like the Ebeco Connect app: there is no local mode.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Ebeco** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **e-mail** and **password** of your Ebeco Connect account (the one of the Ebeco Connect app), then save. The **Test the Ebeco Connect login** button checks them. Choose the **setpoint type**: _Temperature_ (5-35 °C), or _Power_ (0-100 %, in steps of 5) if your EB-Therm 500 runs as a power regulator. The refresh interval is one minute at least, the Ebeco cloud limits the requests.

## Usage

Open the **Discovery** tab: each thermostat of the account appears as a device, with the heating switch, the setpoint, the program (manual, week program, timer), the floor and room temperatures, the relay, the power and the energy used today. Programs themselves are edited in the Ebeco Connect app or on the thermostat.

## Scenes and dashboards

**Triggers**: _Heating started or stopped_ and _Program changed_, filtered by thermostat. **Actions**: set the setpoint, switch the heating on or off, choose the program, refresh the thermostats. **Widget**: _Ebeco thermostats_ shows the room temperature, the heating state, the program and the setpoint of each thermostat, with a refresh button.
