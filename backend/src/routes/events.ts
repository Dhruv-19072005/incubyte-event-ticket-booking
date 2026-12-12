import { Router, type RequestHandler } from 'express';
import { createEventSchema, idParamSchema, updateEventSchema } from '../schemas/event';
import type { EventService } from '../services/eventService';

export function eventRoutes(events: EventService, requireAuth: RequestHandler, requireAdmin: RequestHandler) {
  const router = Router();
  router.use(requireAuth);

  router.get('/', (_req, res) => {
    res.json({ events: events.listUpcoming() });
  });

  router.post('/', requireAdmin, (req, res) => {
    res.status(201).json({ event: events.create(createEventSchema.parse(req.body)) });
  });

  router.get('/:id', (req, res) => {
    res.json({ event: events.get(idParamSchema.parse(req.params.id)) });
  });

  router.put('/:id', requireAdmin, (req, res) => {
    const id = idParamSchema.parse(req.params.id);
    res.json({ event: events.update(id, updateEventSchema.parse(req.body)) });
  });

  router.delete('/:id', requireAdmin, (req, res) => {
    events.remove(idParamSchema.parse(req.params.id));
    res.status(204).end();
  });

  return router;
}
