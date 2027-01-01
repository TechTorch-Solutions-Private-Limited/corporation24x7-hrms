const Conversation = require("../../Models/conversation.model");
const ChatMessage = require("../../Models/chatmessage.model");
const ChatStar = require("../../Models/chatstar.model");
const ChatReport = require("../../Models/chatreport.model");
const ChatScheduled = require("../../Models/chatscheduled.model");
const ChatFollowup = require("../../Models/chatfollowup.model");
const ChatPresence = require("../../Models/chatpresence.model");
const ChatSettings = require("../../Models/chatsettings.model");
const CallPreference = require("../../Models/callpreference.model");
const CallSession = require("../../Models/callsession.model");
const CallTranscript = require("../../Models/calltranscript.model");
const Meeting = require("../../Models/meeting.model");
const MeetingFeedback = require("../../Models/meetingfeedback.model");
const MeetingActionItem = require("../../Models/meetingactionitem.model");
const MeetingAnnouncement = require("../../Models/meetingannouncement.model");
const MeetingNote = require("../../Models/meetingnote.model");
const MeetingKudos = require("../../Models/meetingkudos.model");
const MeetingPoll = require("../../Models/meetingpoll.model");
const MeetingLive = require("../../Models/meetinglive.model");

const unique = (values) => [...new Set(values)];
const remapKey = (key, fromKey, toKey) => (key === fromKey ? toKey : key);
const remapKeys = (keys = [], fromKey, toKey) =>
  unique(keys.map((key) => remapKey(key, fromKey, toKey)));
const toDate = (value) => (value ? new Date(value).getTime() : 0);
const isSourcePerson = (id, model, fromKey) =>
  String(id) === String(fromKey.split(":")[1]) &&
  model === fromKey.split(":")[0];

const mergeParticipant = (source, target, fromKey, toKey, toId, toModel) => {
  const map = (participant) => {
    const sourcePerson =
      participant.key === fromKey ||
      isSourcePerson(participant.member, participant.memberModel, fromKey);
    return {
      ...participant,
      key: sourcePerson ? toKey : participant.key,
      member: sourcePerson ? toId : participant.member,
      memberModel: sourcePerson ? toModel : participant.memberModel,
    };
  };
  const oldParticipant = map(source);
  const newParticipant = map(target);
  const newerDraft =
    toDate(oldParticipant.draft?.updatedAt) >
    toDate(newParticipant.draft?.updatedAt)
      ? oldParticipant.draft
      : newParticipant.draft;
  return {
    ...oldParticipant,
    ...newParticipant,
    joinedAt:
      toDate(oldParticipant.joinedAt) < toDate(newParticipant.joinedAt)
        ? oldParticipant.joinedAt
        : newParticipant.joinedAt,
    lastReadAt:
      toDate(oldParticipant.lastReadAt) > toDate(newParticipant.lastReadAt)
        ? oldParticipant.lastReadAt
        : newParticipant.lastReadAt,
    unread: (oldParticipant.unread || 0) + (newParticipant.unread || 0),
    mentionUnread:
      (oldParticipant.mentionUnread || 0) +
      (newParticipant.mentionUnread || 0),
    muted: Boolean(oldParticipant.muted || newParticipant.muted),
    wallpaper: newParticipant.wallpaper || oldParticipant.wallpaper || "",
    pinned: Boolean(oldParticipant.pinned || newParticipant.pinned),
    archived: Boolean(oldParticipant.archived && newParticipant.archived),
    clearedAt:
      oldParticipant.clearedAt && newParticipant.clearedAt
        ? toDate(oldParticipant.clearedAt) <
          toDate(newParticipant.clearedAt)
          ? oldParticipant.clearedAt
          : newParticipant.clearedAt
        : null,
    favourite: Boolean(oldParticipant.favourite || newParticipant.favourite),
    draft: newerDraft || oldParticipant.draft || newParticipant.draft,
  };
};

const normalizeConversation = (
  conversation,
  fromKey,
  toKey,
  toId,
  toModel,
) => {
  const participants = new Map();
  for (const participant of conversation.participants || []) {
    const sourcePerson =
      participant.key === fromKey ||
      isSourcePerson(participant.member, participant.memberModel, fromKey);
    const key = sourcePerson ? toKey : participant.key;
    const mapped = {
      ...participant,
      key,
      member: sourcePerson ? toId : participant.member,
      memberModel: sourcePerson ? toModel : participant.memberModel,
    };
    const existing = participants.get(key);
    participants.set(
      key,
      existing
        ? mergeParticipant(participant, existing, fromKey, toKey, toId, toModel)
        : mapped,
    );
  }
  const lastMessage = { ...(conversation.lastMessage || {}) };
  if (lastMessage.senderKey) {
    lastMessage.senderKey = remapKey(lastMessage.senderKey, fromKey, toKey);
  }
  const pinnedMessages = (conversation.pinnedMessages || []).map((pin) => ({
    ...pin,
    pinnedByKey: remapKey(pin.pinnedByKey, fromKey, toKey),
  }));
  const directKey = conversation.directKey
    ? conversation.directKey
        .split("|")
        .map((key) => remapKey(key, fromKey, toKey))
        .sort()
        .join("|")
    : conversation.directKey;
  return {
    participants: [...participants.values()],
    participantKeys: [...participants.keys()],
    createdBy:
      String(conversation.createdBy) === String(fromKey.split(":")[1]) &&
      conversation.createdByModel === fromKey.split(":")[0]
        ? toId
        : conversation.createdBy,
    createdByModel:
      conversation.createdByModel === fromKey.split(":")[0] &&
      String(conversation.createdBy) === String(fromKey.split(":")[1])
        ? toModel
        : conversation.createdByModel,
    lastMessage,
    pinnedMessages,
    directKey,
    invite: {
      ...(conversation.invite || {}),
      createdByKey: remapKey(
        conversation.invite?.createdByKey,
        fromKey,
        toKey,
      ),
    },
  };
};

const mergeConversation = (
  target,
  source,
  fromKey,
  toKey,
  toId,
  toModel,
  directKey,
) => {
  const targetNormalized = normalizeConversation(
    target,
    fromKey,
    toKey,
    toId,
    toModel,
  );
  const sourceNormalized = normalizeConversation(
    source,
    fromKey,
    toKey,
    toId,
    toModel,
  );
  const participants = new Map(
    targetNormalized.participants.map((participant) => [
      participant.key,
      participant,
    ]),
  );
  for (const participant of sourceNormalized.participants) {
    const existing = participants.get(participant.key);
    participants.set(
      participant.key,
      existing
        ? mergeParticipant(
            participant,
            existing,
            fromKey,
            toKey,
            toId,
            toModel,
          )
        : participant,
    );
  }
  const targetLast = targetNormalized.lastMessage || {};
  const sourceLast = sourceNormalized.lastMessage || {};
  const latestMessage =
    toDate(sourceLast.at) > toDate(targetLast.at) ? sourceLast : targetLast;
  const pins = new Map();
  for (const pin of [
    ...targetNormalized.pinnedMessages,
    ...sourceNormalized.pinnedMessages,
  ]) {
    pins.set(String(pin.message), pin);
  }
  const pinnedMessages = [...pins.values()]
    .sort((a, b) => toDate(a.pinnedAt) - toDate(b.pinnedAt))
    .slice(-3);
  return {
    participants: [...participants.values()],
    participantKeys: [...participants.keys()],
    directKey,
    createdBy: targetNormalized.createdBy || sourceNormalized.createdBy,
    createdByModel:
      targetNormalized.createdByModel || sourceNormalized.createdByModel,
    lastMessage: latestMessage,
    lastMessageAt:
      toDate(source.lastMessageAt) > toDate(target.lastMessageAt)
        ? source.lastMessageAt
        : target.lastMessageAt,
    pinnedMessages,
    invite: {
      ...sourceNormalized.invite,
      ...targetNormalized.invite,
      createdByKey:
        targetNormalized.invite.createdByKey ||
        sourceNormalized.invite.createdByKey,
    },
  };
};

const remapKeyEntries = (entries = [], fromKey, toKey, preferLatest = false) => {
  const mapped = new Map();
  for (const entry of entries) {
    const key = remapKey(entry.key, fromKey, toKey);
    const current = { ...entry, key };
    const previous = mapped.get(key);
    if (
      !previous ||
      (preferLatest && toDate(current.at) > toDate(previous.at))
    ) {
      mapped.set(key, current);
    }
  }
  return [...mapped.values()];
};

const remapMessage = (message, fromKey, toKey, fromId, toId, fromModel, toModel) => {
  const update = {};
  const sourceSender =
    String(message.sender) === String(fromId) &&
    message.senderModel === fromModel;
  if (sourceSender) {
    update.sender = toId;
    update.senderModel = toModel;
  }
  if (message.senderKey === fromKey || sourceSender) update.senderKey = toKey;
  for (const field of ["deliveredTo", "deletedFor"]) {
    if ((message[field] || []).includes(fromKey)) {
      update[field] = remapKeys(message[field], fromKey, toKey);
    }
  }
  for (const field of ["deliveries", "readBy"]) {
    if ((message[field] || []).some((entry) => entry.key === fromKey)) {
      update[field] = remapKeyEntries(message[field], fromKey, toKey, true);
    }
  }
  if ((message.reactions || []).some((reaction) => reaction.key === fromKey)) {
    update.reactions = remapKeyEntries(
      message.reactions,
      fromKey,
      toKey,
      true,
    );
  }
  if ((message.mentions || []).some((mention) => mention.key === fromKey)) {
    update.mentions = remapKeyEntries(message.mentions, fromKey, toKey);
  }
  if (message.poll) {
    const poll = { ...message.poll };
    let changed = false;
    if (poll.closedByKey === fromKey) {
      poll.closedByKey = toKey;
      changed = true;
    }
    poll.options = (poll.options || []).map((option) => {
      if (!(option.votes || []).includes(fromKey)) return option;
      changed = true;
      return { ...option, votes: remapKeys(option.votes, fromKey, toKey) };
    });
    if (changed) update.poll = poll;
  }
  if (Array.isArray(message.meta?.participants)) {
    const participants = remapKeys(message.meta.participants, fromKey, toKey);
    if (participants.length !== message.meta.participants.length ||
      participants.some((key, index) => key !== message.meta.participants[index])) {
      update.meta = { ...message.meta, participants };
    }
  }
  return update;
};

const remapCallParticipants = (participants = [], fromKey, toKey, fromId, toId, fromModel, toModel) => {
  const merged = new Map();
  for (const participant of participants) {
    const sourcePerson =
      participant.key === fromKey ||
      isSourcePerson(participant.person, participant.personModel, fromKey);
    const key = sourcePerson ? toKey : participant.key;
    const mapped = {
      ...participant,
      key,
      person: sourcePerson ? toId : participant.person,
      personModel: sourcePerson ? toModel : participant.personModel,
    };
    const previous = merged.get(key);
    if (!previous) {
      merged.set(key, mapped);
      continue;
    }
    merged.set(key, {
      ...previous,
      ...mapped,
      joinedAt:
        toDate(previous.joinedAt) < toDate(mapped.joinedAt)
          ? previous.joinedAt
          : mapped.joinedAt,
      leftAt:
        !previous.leftAt || !mapped.leftAt
          ? null
          : toDate(previous.leftAt) > toDate(mapped.leftAt)
            ? previous.leftAt
            : mapped.leftAt,
    });
  }
  return [...merged.values()];
};

const remapMeetingPeople = (
  meeting,
  fromKey,
  toKey,
  fromId,
  toId,
  fromModel,
  toModel,
) => {
  const attendees = new Map();
  for (const attendee of meeting.attendees || []) {
    const sourcePerson =
      attendee.key === fromKey ||
      isSourcePerson(attendee.person, attendee.personModel, fromKey);
    const key = sourcePerson ? toKey : attendee.key;
    const mapped = {
      ...attendee,
      key,
      person: sourcePerson ? toId : attendee.person,
      personModel: sourcePerson ? toModel : attendee.personModel,
    };
    const previous = attendees.get(key);
    attendees.set(
      key,
      previous
        ? {
            ...previous,
            ...mapped,
            rsvp:
              previous.rsvp === "accepted" || mapped.rsvp === "accepted"
                ? "accepted"
                : mapped.rsvp,
            respondedAt:
              toDate(previous.respondedAt) > toDate(mapped.respondedAt)
                ? previous.respondedAt
                : mapped.respondedAt,
            reminderSent: Boolean(previous.reminderSent || mapped.reminderSent),
          }
        : mapped,
    );
  }
  const interested = new Map();
  for (const person of meeting.interested || []) {
    const sourcePerson =
      person.key === fromKey ||
      isSourcePerson(person.person, person.personModel, fromKey);
    const key = sourcePerson ? toKey : person.key;
    const mapped = {
      ...person,
      key,
      person: sourcePerson ? toId : person.person,
      personModel: sourcePerson ? toModel : person.personModel,
    };
    const previous = interested.get(key);
    interested.set(
      key,
      previous
        ? { ...previous, ...mapped, note: mapped.note || previous.note }
        : mapped,
    );
  }
  const sourceHost =
    String(meeting.host) === String(fromId) &&
    meeting.hostModel === fromModel;
  return {
    host: sourceHost ? toId : meeting.host,
    hostModel: sourceHost ? toModel : meeting.hostModel,
    hostKey:
      sourceHost || meeting.hostKey === fromKey ? toKey : meeting.hostKey,
    coHostKeys: remapKeys(meeting.coHostKeys, fromKey, toKey),
    attendees: [...attendees.values()],
    attendeeKeys: remapKeys(meeting.attendeeKeys, fromKey, toKey),
    interested: [...interested.values()],
    interestedKeys: remapKeys(meeting.interestedKeys, fromKey, toKey),
    guests: (meeting.guests || []).map((guest) => ({
      ...guest,
      invitedByKey: remapKey(guest.invitedByKey, fromKey, toKey),
    })),
  };
};

const bulkUpdate = async (Model, operations, session) => {
  if (!operations.length) return;
  await Model.bulkWrite(operations, {
    ordered: true,
    session,
    timestamps: false,
  });
};

const migrateChatMeetingCallHistory = async ({
  organisation_id,
  fromModel,
  fromId,
  toModel,
  toId,
  session,
}) => {
  const fromKey = `${fromModel}:${String(fromId)}`;
  const toKey = `${toModel}:${String(toId)}`;
  const mergedConversationIds = new Map();

  const directConversations = await Conversation.find({
    organisation_id,
    type: "direct",
    "participants.key": fromKey,
  })
    .session(session)
    .lean();
  for (const source of directConversations) {
    const directKey = (source.directKey || "")
      .split("|")
      .map((key) => remapKey(key, fromKey, toKey))
      .sort()
      .join("|");
    if (!directKey) continue;
    const target = await Conversation.findOne({
      organisation_id,
      directKey,
      _id: { $ne: source._id },
    })
      .session(session)
      .lean();
    if (!target) continue;

    const targetClientIds = await ChatMessage.distinct("clientId", {
      conversation: target._id,
      clientId: { $type: "string" },
    }).session(session);
    const sourceClientIds = await ChatMessage.distinct("clientId", {
      conversation: source._id,
      clientId: { $type: "string" },
    }).session(session);
    if (sourceClientIds.some((clientId) => targetClientIds.includes(clientId))) {
      throw new Error(
        `Cannot merge direct chat ${source._id}: duplicate message clientId values exist`,
      );
    }

    const merged = mergeConversation(
      target,
      source,
      fromKey,
      toKey,
      toId,
      toModel,
      directKey,
    );
    await ChatMessage.updateMany(
      { organisation_id, conversation: source._id },
      { $set: { conversation: target._id } },
      { session, timestamps: false },
    );
    await CallSession.updateMany(
      { organisation_id, conversation: source._id },
      {
        $set: {
          conversation: target._id,
          roomKey: `conversation:${target._id}`,
        },
      },
      { session, timestamps: false },
    );
    await CallTranscript.updateMany(
      { organisation_id, conversation: source._id },
      { $set: { conversation: target._id } },
      { session, timestamps: false },
    );
    await ChatScheduled.updateMany(
      { organisation_id, conversation: source._id },
      { $set: { conversation: target._id } },
      { session, timestamps: false },
    );
    await ChatStar.updateMany(
      { organisation_id, conversation: source._id },
      { $set: { conversation: target._id } },
      { session, timestamps: false },
    );
    await ChatReport.updateMany(
      { organisation_id, conversation: source._id },
      { $set: { conversation: target._id } },
      { session, timestamps: false },
    );
    await Conversation.updateOne(
      { _id: target._id, organisation_id },
      { $set: merged },
      { session, timestamps: false },
    );
    await Conversation.deleteOne(
      { _id: source._id, organisation_id },
      { session },
    );
    mergedConversationIds.set(String(source._id), String(target._id));
  }

  const conversations = await Conversation.find({
    organisation_id,
    $or: [
      { participantKeys: fromKey },
      { "participants.key": fromKey },
      { directKey: new RegExp(fromKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) },
      { createdBy: fromId, createdByModel: fromModel },
      { "lastMessage.senderKey": fromKey },
      { "pinnedMessages.pinnedByKey": fromKey },
      { "invite.createdByKey": fromKey },
    ],
  })
    .session(session)
    .lean();
  await bulkUpdate(
    Conversation,
    conversations.map((conversation) => ({
      updateOne: {
        filter: { _id: conversation._id, organisation_id },
        update: {
          $set: normalizeConversation(
          conversation,
          fromKey,
          toKey,
          toId,
          toModel,
        ),
        },
      },
    })),
    session,
  );

  const messages = await ChatMessage.find({
    organisation_id,
    $or: [
      { sender: fromId, senderModel: fromModel },
      { senderKey: fromKey },
      { "reactions.key": fromKey },
      { deliveredTo: fromKey },
      { "deliveries.key": fromKey },
      { "readBy.key": fromKey },
      { deletedFor: fromKey },
      { "mentions.key": fromKey },
      { "poll.options.votes": fromKey },
      { "poll.closedByKey": fromKey },
    ],
  })
    .session(session)
    .lean();
  const messageWrites = [];
  for (const message of messages) {
    const update = remapMessage(
      message,
      fromKey,
      toKey,
      fromId,
      toId,
      fromModel,
      toModel,
    );
    if (Object.keys(update).length) {
      messageWrites.push({
        updateOne: {
          filter: { _id: message._id, organisation_id },
          update: { $set: update },
        },
      });
    }
  }
  await bulkUpdate(ChatMessage, messageWrites, session);

  const calls = await CallSession.find({
    organisation_id,
    $or: [
      { initiator: fromId, initiatorModel: fromModel },
      { initiatorKey: fromKey },
      { "participants.person": fromId, "participants.personModel": fromModel },
      { "participants.key": fromKey },
      { invitedKeys: fromKey },
      { declinedKeys: fromKey },
      { conversation: { $in: [...mergedConversationIds.keys()] } },
    ],
  })
    .session(session)
    .lean();
  const callWrites = [];
  for (const call of calls) {
    const update = {
      participants: remapCallParticipants(
        call.participants,
        fromKey,
        toKey,
        fromId,
        toId,
        fromModel,
        toModel,
      ),
      invitedKeys: remapKeys(call.invitedKeys, fromKey, toKey),
      declinedKeys: remapKeys(call.declinedKeys, fromKey, toKey),
    };
    const sourceInitiator =
      String(call.initiator) === String(fromId) &&
      call.initiatorModel === fromModel;
    if (sourceInitiator) {
      update.initiator = toId;
      update.initiatorModel = toModel;
    }
    if (sourceInitiator || call.initiatorKey === fromKey) {
      update.initiatorKey = toKey;
    }
    const targetConversation = mergedConversationIds.get(
      String(call.conversation),
    );
    if (targetConversation) {
      update.conversation = targetConversation;
      update.roomKey = `conversation:${targetConversation}`;
    }
    callWrites.push({
      updateOne: {
        filter: { _id: call._id, organisation_id },
        update: { $set: update },
      },
    });
  }
  await bulkUpdate(CallSession, callWrites, session);

  const transcripts = await CallTranscript.find({
    organisation_id,
    $or: [
      { "lines.k": fromKey },
      { conversation: { $in: [...mergedConversationIds.keys()] } },
    ],
  })
    .session(session)
    .lean();
  const transcriptWrites = [];
  for (const transcript of transcripts) {
    const update = {};
    if ((transcript.lines || []).some((line) => line.k === fromKey)) {
      update.lines = transcript.lines.map((line) => ({
        ...line,
        k: remapKey(line.k, fromKey, toKey),
      }));
    }
    const targetConversation = mergedConversationIds.get(
      String(transcript.conversation),
    );
    if (targetConversation) update.conversation = targetConversation;
    if (Object.keys(update).length) {
      transcriptWrites.push({
        updateOne: {
          filter: { _id: transcript._id, organisation_id },
          update: { $set: update },
        },
      });
    }
  }
  await bulkUpdate(CallTranscript, transcriptWrites, session);

  const meetings = await Meeting.find({
    organisation_id,
    $or: [
      { host: fromId, hostModel: fromModel },
      { hostKey: fromKey },
      { coHostKeys: fromKey },
      { "attendees.person": fromId, "attendees.personModel": fromModel },
      { "attendees.key": fromKey },
      { attendeeKeys: fromKey },
      { "interested.person": fromId, "interested.personModel": fromModel },
      { "interested.key": fromKey },
      { interestedKeys: fromKey },
      { "guests.invitedByKey": fromKey },
    ],
  })
    .session(session)
    .lean();
  await bulkUpdate(
    Meeting,
    meetings.map((meeting) => ({
      updateOne: {
        filter: { _id: meeting._id, organisation_id },
        update: {
          $set: remapMeetingPeople(
          meeting,
          fromKey,
          toKey,
          fromId,
          toId,
          fromModel,
          toModel,
        ),
        },
      },
    })),
    session,
  );

  const feedback = await MeetingFeedback.find({
    organisation_id,
    key: fromKey,
  })
    .session(session)
    .lean();
  const feedbackWrites = [];
  for (const source of feedback) {
    const target = await MeetingFeedback.findOne({
      organisation_id,
      meeting: source.meeting,
      key: toKey,
    })
      .session(session)
      .lean();
    if (target) {
      const latest = toDate(source.updatedAt) > toDate(target.updatedAt)
        ? source
        : target;
      feedbackWrites.push({
        updateOne: {
          filter: { _id: target._id, organisation_id },
          update: {
            $set: {
            rating: latest.rating,
            comment: latest.comment,
            anonymous: Boolean(source.anonymous || target.anonymous),
            tags: unique([...(source.tags || []), ...(target.tags || [])]),
            },
          },
        },
      });
      feedbackWrites.push({
        deleteOne: { filter: { _id: source._id, organisation_id } },
      });
    } else {
      feedbackWrites.push({
        updateOne: {
          filter: { _id: source._id, organisation_id },
          update: { $set: { key: toKey } },
        },
      });
    }
  }
  if (feedbackWrites.length) {
    await MeetingFeedback.bulkWrite(feedbackWrites, {
      ordered: true,
      session,
      timestamps: false,
    });
  }

  const actionItems = await MeetingActionItem.find({
    organisation_id,
    $or: [
      { assigneeKey: fromKey },
      { createdByKey: fromKey },
      { completedByKey: fromKey },
    ],
  })
    .session(session)
    .lean();
  const actionItemWrites = [];
  for (const item of actionItems) {
    const update = {};
    if (item.assigneeKey === fromKey) update.assigneeKey = toKey;
    if (item.createdByKey === fromKey) update.createdByKey = toKey;
    if (item.completedByKey === fromKey) update.completedByKey = toKey;
    if (Object.keys(update).length) {
      actionItemWrites.push({
        updateOne: {
          filter: { _id: item._id, organisation_id },
          update: { $set: update },
        },
      });
    }
  }
  await bulkUpdate(MeetingActionItem, actionItemWrites, session);
  await MeetingAnnouncement.updateMany(
    { organisation_id, authorKey: fromKey },
    { $set: { authorKey: toKey } },
    { session, timestamps: false },
  );
  const announcements = await MeetingAnnouncement.find({
    organisation_id,
    $or: [
      { recipientKeys: fromKey },
      { seenKeys: fromKey },
      { "seenBy.key": fromKey },
    ],
  })
    .session(session)
    .lean();
  const announcementWrites = [];
  for (const announcement of announcements) {
    const update = {};
    if ((announcement.recipientKeys || []).includes(fromKey)) {
      update.recipientKeys = remapKeys(
        announcement.recipientKeys,
        fromKey,
        toKey,
      );
    }
    if ((announcement.seenKeys || []).includes(fromKey)) {
      update.seenKeys = remapKeys(announcement.seenKeys, fromKey, toKey);
    }
    if ((announcement.seenBy || []).some((entry) => entry.key === fromKey)) {
      update.seenBy = remapKeyEntries(
        announcement.seenBy,
        fromKey,
        toKey,
        true,
      );
    }
    if (Object.keys(update).length) {
      announcementWrites.push({
        updateOne: {
          filter: { _id: announcement._id, organisation_id },
          update: { $set: update },
        },
      });
    }
  }
  await bulkUpdate(MeetingAnnouncement, announcementWrites, session);
  await MeetingNote.updateMany(
    { organisation_id, updatedByKey: fromKey },
    { $set: { updatedByKey: toKey } },
    { session, timestamps: false },
  );
  await MeetingKudos.updateMany(
    { organisation_id, fromKey },
    { $set: { fromKey: toKey } },
    { session, timestamps: false },
  );
  await MeetingKudos.updateMany(
    { organisation_id, toKey: fromKey },
    { $set: { toKey } },
    { session, timestamps: false },
  );
  const polls = await MeetingPoll.find({
    organisation_id,
    $or: [{ createdByKey: fromKey }, { "options.voterKeys": fromKey }],
  })
    .session(session)
    .lean();
  await bulkUpdate(
    MeetingPoll,
    polls.map((poll) => ({
      updateOne: {
        filter: { _id: poll._id, organisation_id },
        update: {
          $set: {
          createdByKey: remapKey(poll.createdByKey, fromKey, toKey),
          options: (poll.options || []).map((option) => ({
            ...option,
            voterKeys: remapKeys(option.voterKeys, fromKey, toKey),
          })),
          },
        },
      },
    })),
    session,
  );

  const liveRows = await MeetingLive.find({
    organisation_id,
    $or: [
      { [`talkMs.${fromKey}`]: { $exists: true } },
      { [`names.${fromKey}`]: { $exists: true } },
      { "transcript.k": fromKey },
      { "decisions.byKey": fromKey },
      { "wheelHistory.winnerKey": fromKey },
      { "wheelHistory.byKey": fromKey },
      { "recordingLog.byKey": fromKey },
      { "breakoutLog.byKey": fromKey },
    ],
  })
    .session(session)
    .lean();
  const liveWrites = [];
  for (const live of liveRows) {
    const talkMs = { ...(live.talkMs || {}) };
    if (Object.prototype.hasOwnProperty.call(talkMs, fromKey)) {
      talkMs[toKey] = (talkMs[toKey] || 0) + talkMs[fromKey];
      delete talkMs[fromKey];
    }
    const names = { ...(live.names || {}) };
    if (Object.prototype.hasOwnProperty.call(names, fromKey)) {
      names[toKey] = names[toKey] || names[fromKey];
      delete names[fromKey];
    }
    liveWrites.push({
      updateOne: {
        filter: { _id: live._id, organisation_id },
        update: {
          $set: {
          talkMs,
          names,
          transcript: (live.transcript || []).map((line) => ({
            ...line,
            k: remapKey(line.k, fromKey, toKey),
          })),
          decisions: (live.decisions || []).map((entry) => ({
            ...entry,
            byKey: remapKey(entry.byKey, fromKey, toKey),
          })),
          wheelHistory: (live.wheelHistory || []).map((entry) => ({
            ...entry,
            winnerKey: remapKey(entry.winnerKey, fromKey, toKey),
            byKey: remapKey(entry.byKey, fromKey, toKey),
          })),
          recordingLog: (live.recordingLog || []).map((entry) => ({
            ...entry,
            byKey: remapKey(entry.byKey, fromKey, toKey),
          })),
          breakoutLog: (live.breakoutLog || []).map((entry) => ({
            ...entry,
            byKey: remapKey(entry.byKey, fromKey, toKey),
          })),
          },
        },
      },
    });
  }
  await bulkUpdate(MeetingLive, liveWrites, session);

  const [oldStars, targetStarredMessages] = await Promise.all([
    ChatStar.find({ organisation_id, key: fromKey }).session(session).lean(),
    ChatStar.distinct("message", { organisation_id, key: toKey }).session(session),
  ]);
  const targetMessageIds = new Set(
    targetStarredMessages.map((message) => String(message)),
  );
  const starWrites = [];
  for (const star of oldStars) {
    if (targetMessageIds.has(String(star.message))) {
      starWrites.push({
        deleteOne: { filter: { _id: star._id, organisation_id } },
      });
    } else {
      starWrites.push({
        updateOne: {
          filter: { _id: star._id, organisation_id },
          update: { $set: { key: toKey } },
        },
      });
    }
  }
  if (starWrites.length) {
    await ChatStar.bulkWrite(starWrites, {
      ordered: true,
      session,
      timestamps: false,
    });
  }
  await ChatReport.updateMany(
    { organisation_id, reporterKey: fromKey },
    { $set: { reporterKey: toKey } },
    { session, timestamps: false },
  );
  await ChatReport.updateMany(
    { organisation_id, targetKey: fromKey },
    { $set: { targetKey: toKey } },
    { session, timestamps: false },
  );
  await ChatReport.updateMany(
    { organisation_id, reviewedByKey: fromKey },
    { $set: { reviewedByKey: toKey } },
    { session, timestamps: false },
  );
  const scheduled = await ChatScheduled.find({
    organisation_id,
    $or: [{ senderKey: fromKey }, { mentions: fromKey }],
  })
    .session(session)
    .lean();
  const scheduledWrites = [];
  for (const message of scheduled) {
    const update = {};
    if (message.senderKey === fromKey) update.senderKey = toKey;
    if ((message.mentions || []).includes(fromKey)) {
      update.mentions = remapKeys(message.mentions, fromKey, toKey);
    }
    if (Object.keys(update).length) {
      scheduledWrites.push({
        updateOne: {
          filter: { _id: message._id, organisation_id },
          update: { $set: update },
        },
      });
    }
  }
  await bulkUpdate(ChatScheduled, scheduledWrites, session);
  await ChatFollowup.updateMany(
    { organisation_id, ownerKey: fromKey },
    { $set: { ownerKey: toKey } },
    { session, timestamps: false },
  );

  const oldSettings = await ChatSettings.findOne({
    organisation_id,
    key: fromKey,
  })
    .session(session)
    .lean();
  if (oldSettings) {
    const targetSettings = await ChatSettings.findOne({
      organisation_id,
      key: toKey,
    })
      .session(session)
      .lean();
    if (targetSettings) {
      await ChatSettings.deleteOne(
        { _id: oldSettings._id, organisation_id },
        { session },
      );
    } else {
      await ChatSettings.updateOne(
        { _id: oldSettings._id, organisation_id },
        { $set: { key: toKey } },
        { session, timestamps: false },
      );
    }
  }

  const oldPresence = await ChatPresence.findOne({ key: fromKey })
    .session(session)
    .lean();
  if (oldPresence) {
    const targetPresence = await ChatPresence.findOne({ key: toKey })
      .session(session)
      .lean();
    if (targetPresence) {
      await ChatPresence.updateOne(
        { _id: targetPresence._id },
        {
          $set: {
            lastSeenAt:
              toDate(oldPresence.lastSeenAt) > toDate(targetPresence.lastSeenAt)
                ? oldPresence.lastSeenAt
                : targetPresence.lastSeenAt,
          },
        },
        { session, timestamps: false },
      );
      await ChatPresence.deleteOne({ _id: oldPresence._id }, { session });
    } else {
      await ChatPresence.updateOne(
        { _id: oldPresence._id },
        { $set: { key: toKey } },
        { session, timestamps: false },
      );
    }
  }

  const oldCallPreference = await CallPreference.findOne({
    organisation_id,
    key: fromKey,
  })
    .session(session)
    .lean();
  if (oldCallPreference) {
    const targetCallPreference = await CallPreference.findOne({
      organisation_id,
      key: toKey,
    })
      .session(session)
      .lean();
    if (targetCallPreference) {
      await CallPreference.deleteOne(
        { _id: oldCallPreference._id, organisation_id },
        { session },
      );
    } else {
      await CallPreference.updateOne(
        { _id: oldCallPreference._id, organisation_id },
        { $set: { key: toKey } },
        { session, timestamps: false },
      );
    }
  }
};

module.exports = { migrateChatMeetingCallHistory };
