/**
 * Configuración de Appwrite (almacenamiento / servicios backend).
 * Reemplace los valores con los de su proyecto Appwrite.
 * Consola: https://cloud.appwrite.io
 *
 * Se usa para almacenamiento de archivos (documentos/adjuntos de expedientes).
 * Si no se configura, los adjuntos se guardan como metadatos locales.
 */
window.APPWRITE_CONFIG = {
  endpoint: "https://cloud.appwrite.io/v1",
  projectId: "",
  bucketId: "" // ID del bucket de almacenamiento
};

window.appwriteConfigured = function () {
  const c = window.APPWRITE_CONFIG;
  return !!(c && c.endpoint && c.projectId && c.bucketId);
};
