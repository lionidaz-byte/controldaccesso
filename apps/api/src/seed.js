import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { User } from './models/User.js';
import { Credential } from './models/Credential.js';
import { AccessPoint } from './models/AccessPoint.js';
import { Permission } from './models/Permission.js';
export async function seedIfEmpty() {
  if (!config.seed) return;

  const existing = await User.countDocuments();
  if (existing > 0) return;

  const passwordHash = await bcrypt.hash('Vigia123!', 10);
  const lionidazHash = await bcrypt.hash('vigia123', 10);
  await User.create([
    { name: 'Ana Ríos', email: 'ana@vigia.local', passwordHash, role: 'admin' },
    { name: 'Luis Mora', email: 'luis@vigia.local', passwordHash, role: 'operador' },
    { name: 'Lionidaz', email: 'lionidaz@gmail.com', passwordHash: lionidazHash, role: 'admin' }
  ]);

  const [principal, estacion, servidor, posterior] = await AccessPoint.create([
    {
      name: 'Puerta principal',
      location: 'Recepción',
      type: 'puerta',
      status: 'en_linea',
      description: 'Ingreso de personal y visitas'
    },
    {
      name: 'Estacionamiento',
      location: 'Sótano 1',
      type: 'barrera',
      status: 'en_linea',
      description: 'Barrera vehicular'
    },
    {
      name: 'Sala de servidores',
      location: 'Piso 3',
      type: 'puerta',
      status: 'en_linea',
      description: 'Acceso restringido'
    },
    {
      name: 'Acceso posterior',
      location: 'Andén de carga',
      type: 'torniquete',
      status: 'mantenimiento',
      description: 'Fuera de servicio por mantenimiento'
    }
  ]);

  const until = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const [ana, luis, mensajeria, suspendida] = await Credential.create([
    { code: 'VIG-1001', holderName: 'Ana Ríos', holderDocument: 'ADM-01', type: 'tarjeta', notes: 'Dirección' },
    { code: 'VIG-1002', holderName: 'Luis Mora', holderDocument: 'OP-14', type: 'tarjeta', notes: 'Turno de operación' },
    {
      code: 'VIG-3001',
      holderName: 'Mensajería Norte',
      holderDocument: 'PROV-22',
      type: 'qr',
      validUntil: until,
      notes: 'Ventana de entrega temprano'
    },
    {
      code: 'VIG-9001',
      holderName: 'Credencial de prueba',
      holderDocument: 'TMP-00',
      type: 'pin',
      status: 'suspendida',
      notes: 'Sirve para ver un rechazo por estado'
    }
  ]);

  const allDays = [0, 1, 2, 3, 4, 5, 6];
  const weekdays = [1, 2, 3, 4, 5];
  await Permission.create([
    { credential: ana._id, accessPoint: principal._id, days: allDays, startTime: '00:00', endTime: '23:59' },
    { credential: ana._id, accessPoint: estacion._id, days: allDays, startTime: '00:00', endTime: '23:59' },
    { credential: ana._id, accessPoint: servidor._id, days: allDays, startTime: '00:00', endTime: '23:59' },
    { credential: ana._id, accessPoint: posterior._id, days: allDays, startTime: '00:00', endTime: '23:59' },
    { credential: luis._id, accessPoint: principal._id, days: weekdays, startTime: '07:00', endTime: '21:00' },
    { credential: luis._id, accessPoint: estacion._id, days: weekdays, startTime: '07:00', endTime: '21:00' },
    { credential: mensajeria._id, accessPoint: principal._id, days: weekdays, startTime: '06:00', endTime: '08:00' },
    { credential: suspendida._id, accessPoint: principal._id, days: allDays, startTime: '00:00', endTime: '23:59' }
  ]);

  console.log('Datos de demostración listos (sin geocercas ni posiciones falsas).');
  console.log('  Admin    ana@vigia.local   / Vigia123!');
  console.log('  Operador luis@vigia.local  / Vigia123!');
}
