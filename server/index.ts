import { fileURLToPath } from 'node:url';
import { startGame } from './game.ts';
import { lanAddresses } from './lan.ts';

const port = Number(process.env.PORT) || 3000, hosted = !!process.env.RENDER; // set by the hosting service
try {
  await startGame(port, fileURLToPath(new URL('../dist/index.html', import.meta.url)), undefined, { proxy: hosted });
} catch (e) {
  const busy = (e as NodeJS.ErrnoException).code === 'EADDRINUSE';
  console.error(busy ? `\n  Port ${port} is already in use. Is Stormdock already running in another window?\n` : e);
  process.exit(1);
}
if (hosted) console.log(`Stormdock is running at ${process.env.RENDER_EXTERNAL_URL ?? 'port ' + port}`);
else {
  const lan = lanAddresses();
  console.log(`\n  STORMDOCK is running\n\n  On this computer:      http://localhost:${port}`);
  for (const { name, ip } of lan) console.log(`  Friends on your Wi-Fi: http://${ip}:${port}   (${name})`);
  console.log('\n  Open it, press "Create a room" and share the code, the link or the QR code.');
  console.log('  Keep this window open while you play. Press Ctrl+C to stop.\n');
}
