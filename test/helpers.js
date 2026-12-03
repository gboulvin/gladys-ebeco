// A fake Ebeco cloud: the client and the device registry never touch the network.
import { setClientFactory, resetMemory } from '../src/devices/index.js';

export const RAW = {
  id: 4242,
  displayName: 'Bathroom',
  powerOn: true,
  relayOn: true,
  temperatureSet: 24,
  temperatureFloor: 23,
  temperatureFloorDecimals: 22.6,
  temperatureRoom: 21,
  selectedProgram: 'Manual',
  installedEffect: 800,
  todaysOnMinutes: 90,
};

/** Install a fake client; resolves its recorded calls. */
export function installFakeCloud(initial = RAW) {
  const cloud = { device: { ...initial }, updates: [], reads: 0 };
  resetMemory();
  setClientFactory(() => ({
    async testLogin() {},
    async listDevices() {
      return [{ id: cloud.device.id, displayName: cloud.device.displayName }];
    },
    async getDevice() {
      cloud.reads += 1;
      return { ...cloud.device };
    },
    async updateDevice(id, changes) {
      cloud.updates.push({ id, changes });
    },
  }));
  return cloud;
}
