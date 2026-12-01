import swaggerJsdoc from "swagger-jsdoc";

const ERROR_SCHEMA = { $ref: "#/components/schemas/Error" };
const errorResponse = (description: string): object => ({
  description,
  content: { "application/json": { schema: ERROR_SCHEMA } },
});

export const openApiSpec = swaggerJsdoc({
  failOnErrors: true,
  apis: [],
  definition: {
    openapi: "3.0.3",
    info: { title: "Transferir a cuenta inscrita v2", version: "1.0.0" },
    components: {
      securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
      schemas: {
        Error: {
          type: "object",
          required: ["codigo", "mensaje"],
          properties: {
            codigo: { type: "string" },
            mensaje: { type: "string" },
            campos: { type: "object" },
            cupoDisponible: { type: "integer" },
          },
        },
        RespuestaTransferencia: {
          type: "object",
          properties: {
            id: { type: "string", example: "tr_9005" },
            estado: { type: "string", enum: ["PENDIENTE", "APLICADA", "RECHAZADA"] },
            monto: { type: "integer", example: 850000 },
            diaContable: { type: "string", format: "date" },
            cupoDisponible: { type: "integer" },
          },
        },
      },
    },
    security: [{ bearer: [] }],
    paths: {
      "/v1/cuentas-inscritas": {
        get: {
          summary: "Cuentas inscritas activas del cliente, cupo y día contable",
          responses: { "200": { description: "OK" }, "401": errorResponse("NO_AUTENTICADO") },
        },
      },
      "/v1/transferencias": {
        post: {
          summary: "Crea una transferencia PENDIENTE (idempotente por Idempotency-Key)",
          parameters: [
            { name: "Idempotency-Key", in: "header", required: true, schema: { type: "string", format: "uuid" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["cuentaInscritaId", "monto"],
                  properties: {
                    cuentaInscritaId: { type: "string" },
                    monto: { type: "integer", minimum: 1000 },
                    descripcion: { type: "string", maxLength: 100 },
                  },
                },
              },
            },
          },
          responses: {
            "201": {
              description: "Creada (o respuesta original si se repite la clave)",
              content: { "application/json": { schema: { $ref: "#/components/schemas/RespuestaTransferencia" } } },
            },
            "400": errorResponse("DATOS_INVALIDOS"),
            "401": errorResponse("NO_AUTENTICADO"),
            "404": errorResponse("CUENTA_NO_ENCONTRADA"),
            "409": errorResponse("CLAVE_REUTILIZADA"),
            "422": errorResponse("CUENTA_INACTIVA | CUPO_EXCEDIDO"),
          },
        },
      },
    },
  },
});
