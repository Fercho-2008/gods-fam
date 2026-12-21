declare const __APP_VERSION__: string

/** Versión del programa (semver), incrustada al compilar desde package.json. */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0-dev'
