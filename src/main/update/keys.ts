/**
 * Claves PÚBLICAS de firma de GOD'S FAM UPDATE (Ed25519). Solo sirven para comprobar firmas: no permiten firmar.
 * La clave privada correspondiente NO está aquí ni en el repositorio: vive fuera (PC del responsable) y en el
 * secreto GF_UPDATE_KEY de GitHub Actions. Para cambiar de clave, se añade la nueva aquí, se publica una versión
 * firmada con la antigua, y a partir de la siguiente se firma con la nueva.
 */
export const UPDATE_PUBLIC_KEYS: string[] = [
  `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEADUljVX3+d0tFaAkPyWAQAZOzV6mTAUDsyq37PdJdPmk=
-----END PUBLIC KEY-----`
]
