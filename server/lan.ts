import { networkInterfaces } from 'node:os';

const virtual = /vethernet|virtual|vmware|vbox|wsl|docker|tailscale|zerotier|br-/i;
/** Addresses of this computer that others on the same network can open, the most likely one first. */
export const lanAddresses = () => Object.entries(networkInterfaces())
  .flatMap(([name, list]) => (list ?? []).filter(a => a.family === 'IPv4' && !a.internal).map(a => ({ name, ip: a.address })))
  .sort((a, b) => Number(virtual.test(a.name)) - Number(virtual.test(b.name)));
