import { Router } from 'express';
import auth from './auth.js';
import users from './users.js';
import credentials from './credentials.js';
import points from './points.js';
import permissions from './permissions.js';
import events from './events.js';
import access from './access.js';
import devices from './devices.js';
import geofences from './geofences.js';
import geofenceEvents from './geofenceEvents.js';

const router = Router();

router.use('/auth', auth);
router.use('/users', users);
router.use('/credentials', credentials);
router.use('/access-points', points);
router.use('/permissions', permissions);
router.use('/events', events);
router.use('/access', access);
router.use('/devices', devices);
router.use('/geofences', geofences);
router.use('/geofence-events', geofenceEvents);

export default router;
