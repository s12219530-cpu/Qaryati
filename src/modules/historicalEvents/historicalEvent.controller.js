import * as service from "./historicalEvent.service.js";

const listEvents = async (req, res) => {
  const { villageId } = req.validated.params;
  const { events, pagination } = await service.listEvents(
    villageId,
    req.validated.query,
  );

  return res.json({ data: events, pagination });
};

const getEvent = async (req, res) => {
  const { villageId, eventId } = req.validated.params;
  const event = await service.getEvent(villageId, eventId);

  return res.json({ data: event });
};

const createEvent = async (req, res) => {
  const { villageId } = req.validated.params;
  const event = await service.createEvent(
    villageId,
    req.validated.body,
    req.user.id,
  );

  return res
    .location(`${req.baseUrl}/${event.id}`)
    .status(201)
    .json({ data: event });
};

const updateEvent = async (req, res) => {
  const { villageId, eventId } = req.validated.params;
  const event = await service.updateEvent(
    villageId,
    eventId,
    req.validated.body,
    req.user.id,
  );

  return res.json({ data: event });
};

const deleteEvent = async (req, res) => {
  const { villageId, eventId } = req.validated.params;
  await service.deleteEvent(villageId, eventId, req.user.id);

  return res.status(204).end();
};

export { listEvents, getEvent, createEvent, updateEvent, deleteEvent };