/**
 * Lista CERRADA de canales IPC. El preload solo deja pasar estos nombres.
 * Sin dependencias para que el preload (sandbox) sea mínimo.
 */
export const INVOKE_CHANNELS = [
  'app:info',
  'app:openDataFolder',
  'app:quit',
  'app:toggleFullscreen',
  'app:toggleDevTools',
  'app:reload',
  'app:logError',
  'db:status',
  'backup:now',
  'backup:list',
  'settings:get',
  'settings:update',
  'displays:list',
  'songs:list',
  'songs:get',
  'songs:create',
  'songs:update',
  'songs:remove',
  'songs:setFavorite',
  'services:current',
  'services:list',
  'services:create',
  'services:open',
  'services:rename',
  'services:duplicate',
  'services:remove',
  'services:addItem',
  'services:removeItem',
  'services:moveItem',
  'services:duplicateItem',
  'bibles:list',
  'bibles:import',
  'bibles:remove',
  'bibles:books',
  'bibles:chapter',
  'bibles:passage',
  'bibles:search',
  'bibles:marks',
  'bibles:addMark',
  'bibles:removeMark',
  'output:open',
  'output:close',
  'output:status',
  'output:update',
  'output:get',
  'media:list',
  'media:add',
  'media:remove',
  'media:setLoop',
  'media:setLibrary',
  'media:update'
] as const

export const EVENT_CHANNELS = ['displays:changed', 'app:notice', 'output:status', 'output:state'] as const

export type InvokeChannel = (typeof INVOKE_CHANNELS)[number]
export type EventChannel = (typeof EVENT_CHANNELS)[number]
