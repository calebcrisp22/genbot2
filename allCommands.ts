import type { BotCommand } from './commandRegistry.js';

import * as generate from './commands/generate.js';
import * as addstock from './commands/addstock.js';
import * as viewstock from './commands/viewstock.js';
import * as clearstock from './commands/clearstock.js';
import * as edit from './commands/edit.js';
import * as setsubscription from './commands/setsubscription.js';
import * as checksub from './commands/checksub.js';
import * as setchannel from './commands/setchannel.js';
import * as checkchannel from './commands/checkchannel.js';
import * as setcooldown from './commands/setcooldown.js';
import * as messages from './commands/messages.js';
import * as invites from './commands/invites.js';
import * as createinvite from './commands/createinvite.js';
import * as refreshinvites from './commands/refreshinvites.js';
import * as inviteleaderboard from './commands/inviteleaderboard.js';
import * as viewjoins from './commands/viewjoins.js';
import * as resetjoins from './commands/resetjoins.js';
import * as dropstart from './commands/dropstart.js';
import * as dropstop from './commands/dropstop.js';
import * as dropcooldown from './commands/dropcooldown.js';
import * as adddropstock from './commands/adddropstock.js';
import * as viewdropstock from './commands/viewdropstock.js';
import * as cleardropstock from './commands/cleardropstock.js';
import * as dropstatus from './commands/dropstatus.js';
import * as vouch from './commands/vouch.js';
import * as deletevouch from './commands/deletevouch.js';
import * as vouches from './commands/vouches.js';
import * as sync from './commands/sync.js';

export const allCommands: BotCommand[] = [
  generate,
  addstock,
  viewstock,
  clearstock,
  edit,
  setsubscription,
  checksub,
  setchannel,
  checkchannel,
  setcooldown,
  messages,
  invites,
  createinvite,
  refreshinvites,
  inviteleaderboard,
  viewjoins,
  resetjoins,
  dropstart,
  dropstop,
  dropcooldown,
  adddropstock,
  viewdropstock,
  cleardropstock,
  dropstatus,
  vouch,
  deletevouch,
  vouches,
  sync,
] as unknown as BotCommand[];
