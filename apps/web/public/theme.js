// Runs before the first paint, so a dark screen never flashes white.
try {
  const look = localStorage.getItem('look');
  if (look === 'light' || look === 'dark') document.documentElement.dataset.look = look;
} catch {
  // Storage is blocked: follow the device.
}
