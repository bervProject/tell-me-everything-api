import { userAuditHook } from "@bervproject/feathers-advance-hook";
import * as feathersAuthentication from "@feathersjs/authentication";
import * as local from "@feathersjs/authentication-local";
import checkPermissions from "feathers-permissions";
import {
  iff,
  isProvider,
  required,
  preventChanges,
} from "feathers-hooks-common";
import { setField } from "feathers-authentication-hooks";

import messagesEncrypt from "../../hooks/messages-encrypt";
import gettingMessage from "../../hooks/getting-message";
import openMessage from "../../hooks/open-message";
import normalizeNullQuery from "../../hooks/normalize-null-query";
import messageSend from "../../hooks/message-send";
import { HookOptions } from "@feathersjs/feathers";
import { Application } from "../../declarations";
import { Message } from "./message.class";
// Don't remove this comment. It's needed to format import lines nicely.

const { authenticate } = feathersAuthentication.hooks;
const { protect } = local.hooks;

export default {
  before: {
    all: [authenticate("jwt")],
    find: [
      // allow `?openedAt=null` (unread count); the recipient scoping below still applies
      normalizeNullQuery("openedAt"),
      checkPermissions({
        roles: ["admin"],
        error: false,
      }),
      iff(
        (context) => !(context.params as any).permitted,
        setField({
          from: "params.user.email",
          as: "params.query.to",
        }),
      ),
    ],
    get: [
      checkPermissions({
        roles: ["admin"],
        error: false,
      }),
      iff(
        (context) => !(context.params as any).permitted,
        setField({
          from: "params.user.email",
          as: "params.query.to",
        }),
      ),
      gettingMessage(),
    ],
    create: [
      checkPermissions({
        roles: ["admin"],
      }),
      required("text", "messagePassword"),
      messagesEncrypt(),
      userAuditHook(),
    ],
    update: [
      checkPermissions({
        roles: ["admin"],
      }),
      required("text", "messagePassword"),
      messagesEncrypt(),
      userAuditHook(),
    ],
    patch: [
      // internal calls (no provider), e.g. marking openedAt, skip these checks
      iff(
        isProvider("external"),
        checkPermissions({
          roles: ["admin"],
        }),
        preventChanges(true, "text"),
        messagesEncrypt(),
        userAuditHook(),
      ),
    ],
    remove: [
      checkPermissions({
        roles: ["admin"],
      }),
      userAuditHook(),
    ],
  },

  after: {
    all: [protect("messagePassword")],
    find: [],
    get: [openMessage()],
    create: [messageSend()],
    update: [],
    patch: [],
    remove: [],
  },

  error: {
    all: [],
    find: [],
    get: [],
    create: [],
    update: [],
    patch: [],
    remove: [],
  },
} as HookOptions<Application, Message>;
