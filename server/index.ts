import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { startGame } from './game.ts';

const port = Number(process.env.PORT) || 3000;
try {
  await startGame(port, fileURLToPath(new URL('../dist/index.html', import.meta.url)));
} catch (e) {
  const busy = (e as NodeJS.ErrnoException).code === 'EADDRINUSE';
  console.error(busy ? `\n  Port ${port} is already in use. Is Stormdock already running in another window?\n` : e);
  process.exit(1);
}
const virtual = /vethernet|virtual|vmware|vbox|wsl|docker|tailscale|zerotier|br-/i;
const lan = Object.entries(networkInterfaces())
  .flatMap(([name, list]) => (list ?? []).filter(a => a.family === 'IPv4' && !a.internal).map(a => ({ name, ip: a.address })))
  .sort((a, b) => Number(virtual.test(a.name)) - Number(virtual.test(b.name)));
console.log(`\n  STORMDOCK is running\n\n  On this computer:      http://localhost:${port}`);
for (const { name, ip } of lan) console.log(`  Friends on your Wi-Fi: http://${ip}:${port}   (${name})`);
console.log('\n  Keep this window open while you play. Press Ctrl+C to stop.\n');
