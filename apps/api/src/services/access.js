import mongoose from 'mongoose';
import { Credential } from '../models/Credential.js';
import { AccessPoint } from '../models/AccessPoint.js';
import { Permission } from '../models/Permission.js';
import { AccessEvent } from '../models/AccessEvent.js';
import { publishAccess } from './hub.js';
import { withinSchedule } from './time.js';
import { config } from '../config.js';

const sources = new Set(['web', 'socket', 'movil']);

function plain(doc) {
  return JSON.parse(JSON.stringify(doc));
}

export async function validateAccess({ code, accessPointId, source, operator }) {
  const accessPoint =
    accessPointId && mongoose.isValidObjectId(accessPointId)
      ? await AccessPoint.findById(accessPointId)
      : null;
  const normalized = String(code || '').trim().toUpperCase();
  const channel = sources.has(source) ? source : 'web';

  async function record({ result, reason, credential, holderName }) {
    const event = await AccessEvent.create({
      credential: credential?._id || null,
      credentialCode: normalized || '—',
      holderName: holderName || 'Desconocido',
      accessPoint: accessPoint?._id || null,
      accessPointName: accessPoint?.name || 'Punto desconocido',
      result,
      reason,
      source: channel,
      operator: operator?.id || null,
      operatorName: operator?.name || 'Sistema'
    });
    const eventJson = plain(event);
    publishAccess(eventJson);
    return {
      ok: true,
      granted: result === 'concedido',
      reason,
      holderName: eventJson.holderName,
      accessPointName: eventJson.accessPointName,
      event: eventJson
    };
  }

  if (!accessPoint) {
    return record({ result: 'denegado', reason: 'Punto de acceso inexistente' });
  }
  if (accessPoint.status !== 'en_linea') {
    return record({ result: 'denegado', reason: 'El punto de acceso no está en línea' });
  }
  if (!normalized) {
    return record({ result: 'denegado', reason: 'Código vacío' });
  }

  const credential = await Credential.findOne({ code: normalized });
  if (!credential) {
    return record({ result: 'denegado', reason: 'Credencial no registrada' });
  }

  const holderName = credential.holderName;
  if (credential.status !== 'activa') {
    return record({
      result: 'denegado',
      reason: `Credencial ${credential.status}`,
      credential,
      holderName
    });
  }

  const now = new Date();
  if (credential.validFrom && now < credential.validFrom) {
    return record({ result: 'denegado', reason: 'Credencial aún no vigente', credential, holderName });
  }
  if (credential.validUntil && now > credential.validUntil) {
    return record({ result: 'denegado', reason: 'Credencial vencida', credential, holderName });
  }

  const permission = await Permission.findOne({
    credential: credential._id,
    accessPoint: accessPoint._id,
    active: true
  });
  if (!permission) {
    return record({ result: 'denegado', reason: 'Sin permiso para este punto', credential, holderName });
  }
  if (!withinSchedule(permission, now, config.timeZone)) {
    return record({ result: 'denegado', reason: 'Fuera del horario permitido', credential, holderName });
  }

  return record({ result: 'concedido', reason: 'Acceso concedido', credential, holderName });
}
