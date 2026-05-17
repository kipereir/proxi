import os from 'os'
import crypto from 'crypto'
import qrcode from 'qrcode'

export function getLocalIP() {
  const interfaces = os.networkInterfaces()
  const privateRanges = [/^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./]

  for (const addrs of Object.values(interfaces)) {
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal && privateRanges.some(r => r.test(addr.address))) {
        return addr.address
      }
    }
  }
  // Fall back to any non-internal IPv4 (e.g. VPN, bridged interfaces)
  for (const addrs of Object.values(interfaces)) {
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) return addr.address
    }
  }
  return '127.0.0.1'
}

export function generateToken() {
  return crypto.randomBytes(16).toString('hex')
}

export async function printPairingInfo(url) {
  const qr = await qrcode.toString(url, { type: 'terminal', small: true })
  console.log('\n' + qr)
  console.log(`  Pairing URL: ${url}`)
  console.log('  Scan the QR code or open the URL on your mobile device.\n')
}
